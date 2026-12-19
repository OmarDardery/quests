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
import org.json.JSONArray
import org.json.JSONObject

/** The engine's Live Update progress bar: [segments] are (length, colour or null for the accent), [points] (at, colour). */
internal data class LiveBar(val max: Int, val progress: Int, val segments: List<Pair<Int, Int?>>, val points: List<Pair<Int, Int>>)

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
) {
    companion object {
        private fun color(hex: String?): Int? = hex?.takeIf { it.isNotEmpty() && it != "null" }?.let {
            try { Color.parseColor(it) } catch (_: Throwable) { null }
        }

        private fun strings(a: JSONArray?): List<String> = (0 until (a?.length() ?: 0)).map { a!!.optString(it) }

        private fun longOrNull(o: JSONObject, key: String): Long? = if (o.isNull(key) || !o.has(key)) null else o.optLong(key)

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
                )
            }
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
            val v = state?.let { IslandEngine.view(app, it, cursor = LiveStore.cursor(app)) }
            val spec = LiveSpec.from(v?.optJSONObject("live"))
            IslandEngine.onMain {
                if (v == null || spec == null) LiveStore.postQuickCapsule(app) else post(app, spec, v.optString("day"))
                then?.invoke()
            }
        }
    }

    private fun post(context: Context, spec: LiveSpec, day: String) {
        if (!Permissions.canPost(context) || !LiveStore.capsuleEnabled(context)) {
            LiveStore.postQuickCapsule(context)
            return
        }
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, build(context, spec, day, undoActive(context)))
        armRefresh(context, spec.refreshAt)
    }

    // ---- Drawing -----------------------------------------------------------------------------

    private fun icon(name: String): Int = when (name) {
        "clock" -> R.drawable.ic_live_clock
        "late" -> R.drawable.ic_live_late
        "ghost" -> R.drawable.ic_live_ghost
        "sunrise" -> R.drawable.ic_live_sun
        "moon" -> R.drawable.ic_live_moon
        "check" -> R.drawable.ic_live_check
        else -> R.drawable.ic_quest_capsule
    }

    fun build(context: Context, s: LiveSpec, day: String, undo: Boolean): Notification {
        CapsuleNotificationBuilder.ensureChannels(context)
        val accent = LiveStore.islandPrefs(context).colors.tint
        val ongoing = s.kind != "empty" && s.kind != "done"
        val b = NotificationCompat.Builder(context, CapsuleNotificationBuilder.CHANNEL_DAILY)
            .setSmallIcon(icon(s.icon))
            .setContentTitle(s.title)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(if (s.kind == "late") COLOR_LATE else accent)
            .setOngoing(ongoing)
            .setContentIntent(openIntent(context))
        if (s.text.isNotEmpty()) b.setContentText(s.text)
        if (ongoing) b.setRequestPromotedOngoing(true)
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
        if (bar != null && bar.max > 0 && Build.VERSION.SDK_INT >= 36) {
            b.setStyle(
                NotificationCompat.ProgressStyle()
                    .setProgressSegments(bar.segments.map { (len, c) -> NotificationCompat.ProgressStyle.Segment(len).setColor(c ?: accent) })
                    .setProgressPoints(bar.points.map { (at, c) -> NotificationCompat.ProgressStyle.Point(at).setColor(c) })
                    .setProgress(bar.progress)
            )
        } else {
            if (bar != null && bar.max > 0) b.setProgress(bar.max, bar.progress, false)
            if (s.next.isNotEmpty()) {
                val body = listOf(s.text).filter { it.isNotEmpty() } + ("Next: " + s.next.joinToString(", "))
                b.setStyle(NotificationCompat.BigTextStyle().bigText(body.joinToString("\n")))
            }
        }

        val actions = (if (undo) listOf("undo") else emptyList()) + s.actions
        actions.take(3).forEachIndexed { i, a -> action(context, a, s, day, i)?.let { b.addAction(it) } }
        return b.build()
    }

    private fun action(context: Context, type: String, s: LiveSpec, day: String, slot: Int): NotificationCompat.Action? {
        val label = when (type) {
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
                .addRemoteInput(RemoteInput.Builder(KEY_TEXT).setLabel("New task: “Gym at 7pm”").build())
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
