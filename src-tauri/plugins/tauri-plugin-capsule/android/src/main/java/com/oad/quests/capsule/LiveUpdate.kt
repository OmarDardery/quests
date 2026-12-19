package com.oad.quests.capsule

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import androidx.core.graphics.drawable.IconCompat
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.time.LocalTime

/**
 * The engine's Live Update progress bar: [segments] are (length, colour or null for the accent), [points] (at, colour);
 * [tracker] travels along it, [start] and [end] sit at its ends.
 */
internal data class LiveBar(
    val max: Int,
    val progress: Int,
    val segments: List<Pair<Int, Int?>>,
    val points: List<Pair<Int, Int>>,
    val tracker: String?,
    val start: String?,
    val end: String?,
)

/** The user's Live Update settings, read from the saved state. */
internal data class LiveOptions(val lockScreen: String, val style: String, val calendar: Boolean) {
    companion object {
        fun from(state: String?): LiveOptions {
            val live = try { state?.let { JSONObject(it).optJSONObject("settings")?.optJSONObject("live") } } catch (_: Throwable) { null }
            return LiveOptions(
                lockScreen = live?.optString("lockScreen", "full") ?: "full",
                style = live?.optString("style", "timeline") ?: "timeline",
                calendar = live?.optBoolean("calendar", false) ?: false,
            )
        }
    }
}

/** What the Live Update shows, decided by the engine (src/island/live.ts). */
internal data class LiveSpec(
    val kind: String,
    val icon: String,
    val taskId: String?,
    val stepId: String?,
    val title: String,
    val text: String,
    val chip: String,
    val countdownTo: Long?,
    val bar: LiveBar?,
    val next: List<String>,
    val actions: List<String>,
    val refreshAt: Long?,
    val promoted: Boolean,
    val summary: String,
    val metrics: List<JSONObject>,
    val critical: Int,
    val labels: Map<String, String>,
    val suggestions: List<String>,
) {
    companion object {
        private fun color(hex: String?): Int? = hex?.takeIf { it.isNotEmpty() && it != "null" }?.let {
            try { Color.parseColor(it) } catch (_: Throwable) { null }
        }

        private fun strings(a: JSONArray?): List<String> = (0 until (a?.length() ?: 0)).map { a!!.optString(it) }

        private fun longOrNull(o: JSONObject, key: String): Long? = if (o.isNull(key) || !o.has(key)) null else o.optLong(key)

        private fun stringOrNull(o: JSONObject, key: String): String? = if (o.isNull(key) || !o.has(key)) null else o.optString(key)

        fun from(o: JSONObject?): LiveSpec? {
            if (o == null) return null
            val b = o.optJSONObject("bar")
            val bar = b?.let {
                val seg = it.optJSONArray("segments") ?: JSONArray()
                val pts = it.optJSONArray("points") ?: JSONArray()
                LiveBar(
                    max = it.optInt("max"),
                    progress = it.optInt("progress"),
                    segments = (0 until seg.length()).map { i -> seg.getJSONObject(i).let { s -> s.optInt("length") to color(s.optString("color")) } },
                    points = (0 until pts.length()).map { i -> pts.getJSONObject(i).let { p -> p.optInt("at") to (color(p.optString("color")) ?: Color.WHITE) } },
                    tracker = stringOrNull(it, "tracker"),
                    start = stringOrNull(it, "start"),
                    end = stringOrNull(it, "end"),
                )
            }
            val m = o.optJSONArray("metrics") ?: JSONArray()
            val l = o.optJSONObject("actionLabels")
            return LiveSpec(
                kind = o.optString("kind"),
                icon = o.optString("icon"),
                taskId = o.optString("taskId").takeIf { !o.isNull("taskId") && it.isNotEmpty() },
                stepId = o.optString("stepId").takeIf { !o.isNull("stepId") && it.isNotEmpty() },
                title = o.optString("title"),
                text = o.optString("text"),
                chip = o.optString("chip"),
                countdownTo = longOrNull(o, "countdownTo"),
                bar = bar,
                next = strings(o.optJSONArray("next")),
                actions = strings(o.optJSONArray("actions")),
                refreshAt = longOrNull(o, "refreshAt"),
                promoted = o.optBoolean("promoted", true),
                summary = o.optString("summary"),
                metrics = (0 until m.length()).mapNotNull { m.optJSONObject(it) },
                critical = o.optInt("critical", 0),
                labels = l?.keys()?.asSequence()?.associateWith { l.optString(it) } ?: emptyMap(),
                suggestions = strings(o.optJSONArray("suggestions")),
            )
        }
    }
}

/**
 * The Live Update: the status-bar chip and promoted notification, drawn from the engine so it shows what the
 * app would, with buttons that act through the engine too. Works with the app closed and no bubble.
 */
internal object LiveUpdate {
    const val ACTION_LIVE = "com.oad.quests.capsule.ACTION_LIVE"
    const val ACTION_REFRESH = "com.oad.quests.capsule.LIVE_REFRESH"
    private const val EXTRA_TYPE = "live_type"
    private const val EXTRA_ID = "live_id"
    private const val EXTRA_ITEM = "live_item"
    private const val KEY_TEXT = "live_text"

    private const val PREFS = "quests_live"
    private const val KEY_UNDO = "undo_state"
    private const val KEY_UNDO_UNTIL = "undo_until"
    private const val KEY_LAST_KIND = "last_kind"
    private const val ALERT_ID = 2010
    private const val FOCUS_ADD_MIN = 5
    private const val UNDO_MS = 5000L
    private const val SNOOZE_MIN = 15
    private const val REQ_REFRESH = 0x5E5EB
    private const val COLOR_LATE = 0xFFB3261E.toInt()

    private val main = Handler(Looper.getMainLooper())

    /**
     * Rebuild through the engine and post. Without saved state or a working engine, falls back to the
     * agenda-based capsule ([LiveStore.postQuickCapsule]).
     */
    fun refresh(context: Context, then: (() -> Unit)? = null) {
        val app = context.applicationContext
        IslandEngine.post {
            val state = LiveStore.islandState(app)
            val opts = LiveOptions.from(state)
            val events = if (opts.calendar) CalendarReader.events(app) else null
            val v = state?.let { IslandEngine.view(app, it, cursor = LiveStore.cursor(app), events = events) }
            val spec = LiveSpec.from(v?.optJSONObject("live"))
            IslandEngine.onMain {
                if (v == null || spec == null) LiveStore.postQuickCapsule(app) else post(app, spec, v.optString("day"), opts)
                then?.invoke()
            }
        }
    }

    private fun post(context: Context, spec: LiveSpec, day: String, opts: LiveOptions) {
        if (!Permissions.canPost(context) || !LiveStore.capsuleEnabled(context)) {
            LiveStore.postQuickCapsule(context)
            return
        }
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, build(context, spec, day, undoActive(context), opts))
        val last = prefs(context).getString(KEY_LAST_KIND, null)
        if (spec.kind == "focusEnd" && last != "focusEnd") alertFocusEnd(context, spec, manager)
        if (spec.kind != "focusEnd") manager.cancel(ALERT_ID)
        prefs(context).edit().putString(KEY_LAST_KIND, spec.kind).apply()
        armRefresh(context, spec.refreshAt)
    }

    /** A focus session ran out: a heads-up with a buzz, on the reminders channel (the Live Update itself is silent). */
    private fun alertFocusEnd(context: Context, s: LiveSpec, manager: NotificationManager) {
        Haptics.confirm(context)
        val n = NotificationCompat.Builder(context, CapsuleNotificationBuilder.CHANNEL_REMINDERS)
            .setSmallIcon(R.drawable.ic_live_timer)
            .setContentTitle("Time's up")
            .setContentText(s.text)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setTimeoutAfter(60_000)
            .setColor(LiveStore.islandPrefs(context).colors.tint)
            .setContentIntent(openIntent(context))
            .build()
        try { manager.notify(ALERT_ID, n) } catch (_: Throwable) { }
    }

    // ---- Drawing -----------------------------------------------------------------------------

    private fun icon(name: String): Int = when (name) {
        "clock" -> R.drawable.ic_live_clock
        "late" -> R.drawable.ic_live_late
        "ghost" -> R.drawable.ic_live_ghost
        "sunrise" -> R.drawable.ic_live_sun
        "moon" -> R.drawable.ic_live_moon
        "check" -> R.drawable.ic_live_check
        "timer" -> R.drawable.ic_live_timer
        "calendar" -> R.drawable.ic_live_calendar
        else -> R.drawable.ic_quest_capsule
    }

    /** Bar marker and end icons. */
    private fun barIcon(context: Context, name: String?, tint: Int): IconCompat? {
        val res = when (name) {
            "sun", "sunrise" -> R.drawable.ic_live_sun
            "moon" -> R.drawable.ic_live_moon
            "clock" -> R.drawable.ic_live_clock
            "timer" -> R.drawable.ic_live_timer
            else -> return null
        }
        return IconCompat.createWithResource(context, res).setTint(tint)
    }

    /**
     * Android 17's metric view (Notification.MetricStyle), through reflection so the app builds against SDK 36
     * and older phones never touch it. Null when unavailable or nothing to show.
     */
    private fun metricStyle(metrics: List<JSONObject>, critical: Int): Notification.Style? {
        if (Build.VERSION.SDK_INT < 37 || metrics.isEmpty()) return null
        return try {
            val metricCls = Class.forName("android.app.Notification\$Metric")
            val valueCls = Class.forName("android.app.Notification\$Metric\$MetricValue")
            val styleCls = Class.forName("android.app.Notification\$MetricStyle")
            val timeCls = Class.forName("android.app.Notification\$Metric\$TimeDifference")
            val chronometer = timeCls.getField("FORMAT_CHRONOMETER").getInt(null)
            val style = styleCls.getConstructor().newInstance()
            val add = styleCls.getMethod("addMetric", metricCls)
            val make = metricCls.getConstructor(valueCls, CharSequence::class.java)
            var count = 0
            for (m in metrics) {
                val v: Any = when (m.optString("kind")) {
                    "int" -> Class.forName("android.app.Notification\$Metric\$FixedInt").getConstructor(Int::class.javaPrimitiveType).newInstance(m.optInt("value"))
                    "text" -> Class.forName("android.app.Notification\$Metric\$FixedText").getConstructor(CharSequence::class.java).newInstance(m.optString("value"))
                    "time" -> Class.forName("android.app.Notification\$Metric\$FixedTime").getConstructor(LocalTime::class.java)
                        .newInstance(LocalTime.parse(m.optString("value")))
                    "timer" -> timeCls.getMethod("forTimer", Instant::class.java, Int::class.javaPrimitiveType)
                        .invoke(null, Instant.ofEpochMilli(m.optLong("value")), chronometer)!!
                    "paused" -> timeCls.getMethod("forPausedTimer", Duration::class.java, Int::class.javaPrimitiveType)
                        .invoke(null, Duration.ofMillis(m.optLong("value")), chronometer)!!
                    else -> continue
                }
                add.invoke(style, make.newInstance(v, m.optString("label")))
                count += 1
            }
            if (count == 0) return null
            styleCls.getMethod("setCriticalMetric", Int::class.javaPrimitiveType).invoke(style, critical.coerceIn(0, count - 1))
            style as Notification.Style
        } catch (_: Throwable) {
            null
        }
    }

    fun build(context: Context, s: LiveSpec, day: String, undo: Boolean, opts: LiveOptions = LiveOptions("full", "timeline", false)): Notification {
        CapsuleNotificationBuilder.ensureChannels(context)
        val accent = LiveStore.islandPrefs(context).colors.tint
        val ongoing = s.kind != "empty" && s.kind != "done"
        val b = NotificationCompat.Builder(context, CapsuleNotificationBuilder.CHANNEL_DAILY)
            .setSmallIcon(icon(s.icon))
            .setContentTitle(s.title)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setColor(if (s.kind == "late") COLOR_LATE else accent)
            .setOngoing(ongoing)
            .setContentIntent(openIntent(context))
        when (opts.lockScreen) {
            "hidden" -> b.setVisibility(NotificationCompat.VISIBILITY_SECRET)
            "count" -> b.setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(
                NotificationCompat.Builder(context, CapsuleNotificationBuilder.CHANNEL_DAILY)
                    .setSmallIcon(R.drawable.ic_quest_capsule)
                    .setContentTitle("Quests")
                    .setContentText(s.summary)
                    .setColor(accent)
                    .build()
            )
            else -> b.setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        }
        if (s.text.isNotEmpty()) b.setContentText(s.text)
        if (ongoing && s.promoted) b.setRequestPromotedOngoing(true)
        s.next.firstOrNull()?.let { b.setSubText("Next $it") }

        val now = System.currentTimeMillis()
        val until = s.countdownTo
        if (until != null && until > now) {
            b.setWhen(until).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
        } else {
            b.setShowWhen(false)
            if (s.chip.isNotEmpty()) b.setShortCriticalText(s.chip)
        }

        val bar = s.bar
        val numbers = (opts.style == "numbers" || s.kind.startsWith("focus")) && Build.VERSION.SDK_INT >= 37
        val metric = if (numbers) metricStyle(s.metrics, s.critical) else null
        if (metric == null && bar != null && bar.max > 0 && Build.VERSION.SDK_INT >= 36) {
            val style = NotificationCompat.ProgressStyle()
                .setProgressSegments(bar.segments.map { (len, c) -> NotificationCompat.ProgressStyle.Segment(len).setColor(c ?: accent) })
                .setProgressPoints(bar.points.map { (at, c) -> NotificationCompat.ProgressStyle.Point(at).setColor(c) })
                .setProgress(bar.progress)
            barIcon(context, bar.tracker, accent)?.let { style.setProgressTrackerIcon(it) }
            barIcon(context, bar.start, accent)?.let { style.setProgressStartIcon(it) }
            barIcon(context, bar.end, accent)?.let { style.setProgressEndIcon(it) }
            b.setStyle(style)
        } else if (metric == null) {
            if (bar != null && bar.max > 0) b.setProgress(bar.max, bar.progress, false)
            if (s.next.isNotEmpty()) {
                val body = listOf(s.text).filter { it.isNotEmpty() } + ("Next: " + s.next.joinToString(", "))
                b.setStyle(NotificationCompat.BigTextStyle().bigText(body.joinToString("\n")))
            }
        }

        val actions = (if (undo) listOf("undo") else emptyList()) + s.actions
        actions.take(3).forEachIndexed { i, a -> action(context, a, s, day, i)?.let { b.addAction(it) } }
        val n = b.build()
        if (metric == null) return n
        return try {
            Notification.Builder.recoverBuilder(context, n).setStyle(metric).build()
        } catch (_: Throwable) {
            n
        }
    }

    private fun action(context: Context, type: String, s: LiveSpec, day: String, slot: Int): NotificationCompat.Action? {
        val label = s.labels[type]?.takeIf { it.isNotEmpty() } ?: when (type) {
            "focus" -> "Focus"
            "pause" -> "Pause"
            "resume" -> "Resume"
            "plus5" -> "+$FOCUS_ADD_MIN min"
            "stop" -> "Stop"
            "done" -> "Done"
            "next" -> "Next"
            "snooze" -> "Snooze $SNOOZE_MIN min"
            "step" -> "Step done"
            "tomorrow" -> "Tomorrow"
            "moveAll" -> "Move all"
            "undo" -> "Undo"
            "plan" -> "Plan"
            "add" -> "Add"
            else -> return null
        }
        if (type == "plan") {
            return NotificationCompat.Action.Builder(0, label, appIntent(context, "plan")).build()
        }
        val intent = Intent(context, CapsuleActionReceiver::class.java).apply {
            action = ACTION_LIVE
            putExtra(EXTRA_TYPE, type)
            s.taskId?.let { putExtra(EXTRA_ID, it) }
            s.stepId?.let { putExtra(EXTRA_ITEM, it) }
            putExtra(CapsuleActionReceiver.EXTRA_DAY, day)
        }
        val code = 400 + slot
        val b = if (type == "add") {
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
            NotificationCompat.Action.Builder(0, label, PendingIntent.getBroadcast(context, code, intent, flags))
                .addRemoteInput(
                    RemoteInput.Builder(KEY_TEXT).setLabel("New task: “Gym at 7pm”")
                        .apply { if (s.suggestions.isNotEmpty()) setChoices(s.suggestions.toTypedArray()) }
                        .build()
                )
                .setAllowGeneratedReplies(false)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
        } else {
            val pi = PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            NotificationCompat.Action.Builder(0, label, pi)
                .setAuthenticationRequired(false)
                .apply { if (type == "done") setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ) }
        }
        return b.setShowsUserInterface(false).build()
    }

    /** Tapping the Live Update opens the panel over the current app. */
    fun openIntent(context: Context): PendingIntent =
        PendingIntent.getActivity(context, 12, PanelActivity.intent(context), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun appIntent(context: Context, open: String?): PendingIntent {
        val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (open != null) putExtra(LiveStore.EXTRA_OPEN, open)
        } ?: Intent()
        return PendingIntent.getActivity(context, if (open != null) 11 else 10, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    // ---- Buttons -----------------------------------------------------------------------------

    /** A Live Update button: runs it through the engine, saves, re-posts. Calls [finish] when done. */
    fun handle(context: Context, intent: Intent, finish: () -> Unit) {
        val app = context.applicationContext
        val type = intent.getStringExtra(EXTRA_TYPE)
        if (type == null) { finish(); return }
        if (type == "next") {
            LiveStore.setCursor(app, LiveStore.cursor(app) + 1)
            refresh(app, finish)
            return
        }
        val id = intent.getStringExtra(EXTRA_ID)
        val action: JSONObject? = when (type) {
            "done" -> id?.let { JSONObject().put("type", "complete").put("id", it) }
            "snooze" -> id?.let { JSONObject().put("type", "snooze").put("id", it).put("minutes", SNOOZE_MIN) }
            "step" -> id?.let { tid -> intent.getStringExtra(EXTRA_ITEM)?.let { JSONObject().put("type", "subtask").put("id", tid).put("itemId", it) } }
            "tomorrow" -> id?.let { JSONObject().put("type", "tomorrow").put("id", it) }
            "moveAll" -> JSONObject().put("type", "postpone")
            "focus" -> id?.let { JSONObject().put("type", "focus").put("id", it).apply { intent.getStringExtra(EXTRA_ITEM)?.let { st -> put("stepId", st) } } }
            "pause" -> JSONObject().put("type", "focusPause")
            "resume" -> JSONObject().put("type", "focusResume")
            "plus5" -> JSONObject().put("type", "focusAdd").put("minutes", FOCUS_ADD_MIN)
            "stop" -> JSONObject().put("type", "focusStop")
            "add" -> RemoteInput.getResultsFromIntent(intent)?.getCharSequence(KEY_TEXT)?.toString()?.trim()
                ?.takeIf { it.isNotEmpty() }?.let { JSONObject().put("type", "add").put("text", it.take(200)) }
            else -> null
        }
        if (type != "undo" && action == null) { refresh(app, finish); return }
        IslandEngine.post {
            val state = LiveStore.islandState(app)
            val r = when {
                type == "undo" -> undoState(app)?.let { IslandEngine.act(app, it, JSONObject().put("type", "refresh")) }
                state != null -> IslandEngine.act(app, state, action!!)
                else -> null
            }
            val ok = r != null && !r.has("error")
            if (ok) {
                LiveStore.saveFromIsland(app, r!!.getJSONObject("state"), r.getJSONObject("schedule"))
                if (type == "done" || type == "step") setUndo(app, state) else clearUndo(app)
                if (type == "done") LiveStore.setCursor(app, 0)
            }
            IslandEngine.onMain {
                if (ok) {
                    if (type == "done" || type == "step") Haptics.confirm(app)
                    LiveStore.arm(app)
                    CapsulePlugin.notifyQueueChanged()
                    IslandService.sync(app)
                    QuestsTileService.refresh(app)
                }
                val undo = ok && (type == "done" || type == "step")
                refresh(app) {
                    if (undo) main.postDelayed({ clearUndo(app); refresh(app, finish) }, UNDO_MS) else finish()
                }
            }
        }
    }

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun setUndo(context: Context, state: String?) {
        if (state == null) return
        prefs(context).edit().putString(KEY_UNDO, state).putLong(KEY_UNDO_UNTIL, System.currentTimeMillis() + UNDO_MS).apply()
    }

    private fun clearUndo(context: Context) {
        prefs(context).edit().remove(KEY_UNDO).remove(KEY_UNDO_UNTIL).apply()
    }

    private fun undoActive(context: Context): Boolean = prefs(context).getLong(KEY_UNDO_UNTIL, 0L) > System.currentTimeMillis()

    private fun undoState(context: Context): String? = if (undoActive(context)) prefs(context).getString(KEY_UNDO, null) else null

    // ---- Keeping it current ------------------------------------------------------------------

    /** Re-post when what's shown changes next (a task comes within the hour, a phase ends, the evening check). */
    private fun armRefresh(context: Context, at: Long?) {
        val am = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_REFRESH }
        val pi = PendingIntent.getBroadcast(context, REQ_REFRESH, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        if (at == null || at <= System.currentTimeMillis()) { am.cancel(pi); return }
        LiveStore.setAlarm(context, am, at, pi)
    }
}
