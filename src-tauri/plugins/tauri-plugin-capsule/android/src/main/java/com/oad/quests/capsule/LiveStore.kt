package com.oad.quests.capsule

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/** One task in a day of the agenda, with anything done from notifications applied. */
internal data class AgendaTask(
    val id: String,
    val title: String,
    val color: Int,
    val listName: String,
    val time: String?,
    val done: Boolean
)

internal data class DayView(val day: String, val endMillis: Long, val items: List<AgendaTask>) {
    val open: List<AgendaTask> get() = items.filter { !it.done }
    val doneCount: Int get() = items.count { it.done }
}

/**
 * Holds the 7-day agenda sent by the app and a queue of what the user did from notifications.
 * The app drains the queue and applies it through its engine on next open; until then the
 * capsule shows the agenda with the queue applied, so it stays right for a week without the app.
 */
internal object LiveStore {
    private const val PREFS = "quests_live"
    private const val KEY_SCHEDULE = "schedule"
    private const val KEY_QUEUE = "queue"
    private const val KEY_CURSOR = "cursor"
    private const val KEY_ARMED = "armed_ids"
    private const val KEY_SNOOZED = "snoozed"
    private const val KEY_ISLAND_HIDDEN = "island_hidden_day"
    private const val KEY_ISLAND_HIDDEN_UNTIL = "island_hidden_until"
    private const val KEY_BUBBLE_RIGHT = "bubble_right"
    private const val KEY_BUBBLE_Y = "bubble_y"
    private const val KEY_STATE = "state"
    private const val KEY_DIRTY = "state_dirty"

    const val ACTION_NOTICE = "com.oad.quests.capsule.ALARM_NOTICE"
    const val ACTION_RESET = "com.oad.quests.capsule.ALARM_RESET"
    const val ACTION_ISLAND_RETURN = "com.oad.quests.capsule.ALARM_ISLAND_RETURN"
    const val ACTION_WATCHDOG = "com.oad.quests.capsule.ALARM_WATCHDOG"
    const val ACTION_WAKE = "com.oad.quests.capsule.ALARM_WAKE"
    const val EXTRA_ID = "notice_id"
    /** On the app's launch intent: a screen to open ("plan"). */
    const val EXTRA_OPEN = "quests_open"
    private const val KEY_WAKE = "wake_alarm"
    private const val KEY_WAKE_SNOOZE = "wake_snooze_until"
    private const val WAKE_REQUEST_CODE = 0x5E5E9

    private const val RESET_REQUEST_CODE = 0x5E5E7
    private const val WATCHDOG_REQUEST_CODE = 0x5E5E8
    private const val ISLAND_RETURN_REQUEST_CODE = 0x5E5EA
    private const val SNOOZE_MS = 60L * 60 * 1000
    private val lock = Any()

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun save(context: Context, schedule: JSONObject) {
        prefs(context).edit().putString(KEY_SCHEDULE, schedule.toString()).commit()
    }

    // ---- The island's copy of the app state ----------------------------------------------
    //
    // The app sends its whole state with each schedule. The island edits its copy through the
    // engine and marks it dirty; while dirty, the copy is newer than the app's, so syncs from the
    // app are ignored until the app takes the copy back with drainForApp().

    fun islandState(context: Context): String? = prefs(context).getString(KEY_STATE, null)
    fun isDirty(context: Context): Boolean = prefs(context).getBoolean(KEY_DIRTY, false)

    /** Schedule (and state, if sent) from the app. Returns false if the island holds newer edits. */
    fun saveFromApp(context: Context, payload: JSONObject): Boolean {
        synchronized(lock) {
            if (isDirty(context)) return false
            val state = payload.opt("state")
            val schedule = JSONObject(payload.toString()).apply { remove("state") }
            val edit = prefs(context).edit().putString(KEY_SCHEDULE, schedule.toString())
            if (state is JSONObject) edit.putString(KEY_STATE, state.toString())
            edit.commit()
            return true
        }
    }

    /** An edit made in the island: new state and the schedule the engine built from it. */
    fun saveFromIsland(context: Context, state: JSONObject, schedule: JSONObject) {
        synchronized(lock) {
            prefs(context).edit()
                .putString(KEY_STATE, state.toString())
                .putString(KEY_SCHEDULE, schedule.toString())
                .putBoolean(KEY_DIRTY, true)
                .commit()
        }
    }

    /** Queue plus, if the island changed anything, its state. Clears both. */
    fun drainForApp(context: Context): Pair<JSONArray, String?> {
        synchronized(lock) {
            val q = readArray(context, KEY_QUEUE)
            val state = if (isDirty(context)) islandState(context) else null
            prefs(context).edit().remove(KEY_QUEUE).putBoolean(KEY_DIRTY, false).commit()
            return q to state
        }
    }

    fun peekQueue(context: Context): JSONArray = readArray(context, KEY_QUEUE)

    /** The island applied [processed] (a peek of the queue) to its state: drop those and save the result. */
    fun commitConsumed(context: Context, processed: JSONArray, state: JSONObject, schedule: JSONObject) {
        synchronized(lock) {
            val key = { o: JSONObject -> o.optString("type") + "|" + o.optString("taskId") + "|" + o.optLong("atMillis") }
            val done = (0 until processed.length()).mapNotNull { processed.optJSONObject(it)?.let(key) }.toMutableList()
            val left = JSONArray()
            val q = readArray(context, KEY_QUEUE)
            for (i in 0 until q.length()) {
                val o = q.optJSONObject(i) ?: continue
                if (!done.remove(key(o))) left.put(o)
            }
            prefs(context).edit()
                .putString(KEY_QUEUE, left.toString())
                .putString(KEY_STATE, state.toString())
                .putString(KEY_SCHEDULE, schedule.toString())
                .putBoolean(KEY_DIRTY, true)
                .commit()
        }
    }

    fun load(context: Context): JSONObject? {
        val raw = prefs(context).getString(KEY_SCHEDULE, null) ?: return null
        return try { JSONObject(raw) } catch (_: Throwable) { null }
    }

    private fun readArray(context: Context, key: String): JSONArray {
        val raw = prefs(context).getString(key, null) ?: return JSONArray()
        return try { JSONArray(raw) } catch (_: Throwable) { JSONArray() }
    }

    // ---- Queue -------------------------------------------------------------------------

    fun enqueue(context: Context, type: String, taskId: String, day: String, title: String) {
        synchronized(lock) {
            val q = readArray(context, KEY_QUEUE)
            q.put(JSONObject().apply {
                put("type", type)
                put("taskId", taskId)
                put("day", day)
                put("title", title)
                put("atMillis", System.currentTimeMillis())
            })
            prefs(context).edit().putString(KEY_QUEUE, q.toString()).commit()
        }
    }

    /** Returns and clears everything queued. */
    fun drain(context: Context): JSONArray {
        synchronized(lock) {
            val q = readArray(context, KEY_QUEUE)
            prefs(context).edit().remove(KEY_QUEUE).commit()
            return q
        }
    }

    // ---- Agenda ------------------------------------------------------------------------

    private fun parseColor(hex: String): Int = try { Color.parseColor(hex) } catch (_: Throwable) { Color.GRAY }

    /** How many tasks the last synced agenda has on [day], or null if it doesn't cover it. */
    fun countOn(context: Context, day: String): Int? {
        val agenda = load(context)?.optJSONArray("agenda") ?: return null
        for (i in 0 until agenda.length()) {
            val d = agenda.optJSONObject(i) ?: continue
            if (d.optString("day") == day) return d.optJSONArray("items")?.length() ?: 0
        }
        return null
    }

    fun dayView(context: Context, now: Long = System.currentTimeMillis()): DayView? {
        val schedule = load(context) ?: return null
        val agenda = schedule.optJSONArray("agenda") ?: return null
        var dayObj: JSONObject? = null
        for (i in 0 until agenda.length()) {
            val d = agenda.optJSONObject(i) ?: continue
            if (now >= d.optLong("startMillis") && now < d.optLong("endMillis")) { dayObj = d; break }
        }
        val d = dayObj ?: return null
        val day = d.optString("day")
        val queue = readArray(context, KEY_QUEUE)
        val doneIds = mutableSetOf<String>()
        val added = mutableListOf<AgendaTask>()
        for (i in 0 until queue.length()) {
            val a = queue.optJSONObject(i) ?: continue
            if (a.optString("day") != day) continue
            when (a.optString("type")) {
                "done" -> doneIds.add(a.optString("taskId"))
                "add" -> added.add(AgendaTask(a.optString("taskId"), a.optString("title"), Color.GRAY, "", null, false))
            }
        }
        val items = mutableListOf<AgendaTask>()
        val arr = d.optJSONArray("items") ?: JSONArray()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val id = o.optString("id")
            items.add(
                AgendaTask(
                    id = id,
                    title = o.optString("title"),
                    color = parseColor(o.optString("color", "#6B7785")),
                    listName = o.optString("listName", ""),
                    time = if (o.isNull("time")) null else o.optString("time"),
                    done = o.optBoolean("done") || doneIds.contains(id)
                )
            )
        }
        added.forEach { a -> items.add(a.copy(done = doneIds.contains(a.id))) }
        return DayView(day, d.optLong("endMillis"), items)
    }

    fun isDone(context: Context, taskId: String, day: String): Boolean {
        val view = dayView(context) ?: return false
        if (view.day != day) {
            // A different day: only the queue can tell.
            val q = readArray(context, KEY_QUEUE)
            for (i in 0 until q.length()) {
                val a = q.optJSONObject(i) ?: continue
                if (a.optString("type") == "done" && a.optString("taskId") == taskId && a.optString("day") == day) return true
            }
            return false
        }
        return view.items.any { it.id == taskId && it.done }
    }

    fun cursor(context: Context): Int = prefs(context).getInt(KEY_CURSOR, 0)
    fun setCursor(context: Context, value: Int) { prefs(context).edit().putInt(KEY_CURSOR, value.coerceIn(-999, 999)).apply() }

    fun islandPrefs(context: Context): IslandPrefs = IslandPrefs.from(load(context)?.optJSONObject("island"))

    fun capsuleEnabled(context: Context): Boolean = load(context)?.optBoolean("capsuleEnabled", true) ?: false
    /** The floating bubble. A save from before 2.1 with the top pill counts as off (the pill is gone). */
    fun islandEnabled(context: Context): Boolean {
        val s = load(context) ?: return false
        return s.optBoolean("islandEnabled", false) && s.optJSONObject("island")?.optString("style", "bubble") != "pill"
    }

    /** The day the user long-pressed the island away; it comes back the next day. */
    fun islandHiddenDay(context: Context): String? = prefs(context).getString(KEY_ISLAND_HIDDEN, null)
    fun setIslandHiddenDay(context: Context, day: String?) { prefs(context).edit().putString(KEY_ISLAND_HIDDEN, day).apply() }

    /** Swiped up: hidden until this instant. */
    fun islandHiddenUntil(context: Context): Long = prefs(context).getLong(KEY_ISLAND_HIDDEN_UNTIL, 0L)
    /** Hides the pill until [at], with an alarm to bring it back then (a Handler stops in deep sleep). */
    fun setIslandHiddenUntil(context: Context, at: Long) {
        prefs(context).edit().putLong(KEY_ISLAND_HIDDEN_UNTIL, at).apply()
        val am = context.getSystemService(AlarmManager::class.java) ?: return
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, islandReturnIntent(context))
    }

    /** Shows the pill again: opening Quests undoes "hide for an hour" and "hide for today". */
    fun clearIslandHidden(context: Context) {
        val p = prefs(context)
        if (p.getString(KEY_ISLAND_HIDDEN, null) == null && p.getLong(KEY_ISLAND_HIDDEN_UNTIL, 0L) == 0L) return
        p.edit().remove(KEY_ISLAND_HIDDEN).remove(KEY_ISLAND_HIDDEN_UNTIL).apply()
        context.getSystemService(AlarmManager::class.java)?.cancel(islandReturnIntent(context))
    }

    private fun islandReturnIntent(context: Context): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_ISLAND_RETURN }
        return PendingIntent.getBroadcast(context, ISLAND_RETURN_REQUEST_CODE, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    /** Edge bubble position: which side, and its top in pixels (-1: not moved yet). */
    fun bubbleRight(context: Context): Boolean = prefs(context).getBoolean(KEY_BUBBLE_RIGHT, true)
    fun bubbleY(context: Context): Int = prefs(context).getInt(KEY_BUBBLE_Y, -1)
    fun setBubble(context: Context, right: Boolean, y: Int) {
        prefs(context).edit().putBoolean(KEY_BUBBLE_RIGHT, right).putInt(KEY_BUBBLE_Y, y).apply()
    }

    // ---- Notices -----------------------------------------------------------------------

    private fun allNotices(context: Context): List<JSONObject> {
        val out = mutableListOf<JSONObject>()
        load(context)?.optJSONArray("notices")?.let { arr ->
            for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { out.add(it) }
        }
        val snoozed = readArray(context, KEY_SNOOZED)
        for (i in 0 until snoozed.length()) snoozed.optJSONObject(i)?.let { out.add(it) }
        return out
    }

    fun notice(context: Context, id: String): JSONObject? = allNotices(context).lastOrNull { it.optString("id") == id }

    fun snooze(context: Context, notice: JSONObject) {
        val now = System.currentTimeMillis()
        val keep = JSONArray()
        val snoozed = readArray(context, KEY_SNOOZED)
        for (i in 0 until snoozed.length()) {
            val o = snoozed.optJSONObject(i) ?: continue
            if (o.optLong("atMillis") > now && o.optString("id") != "snooze:" + notice.optString("id").removePrefix("snooze:")) keep.put(o)
        }
        val copy = JSONObject(notice.toString())
        copy.put("id", "snooze:" + notice.optString("id").removePrefix("snooze:"))
        copy.put("atMillis", now + SNOOZE_MS)
        keep.put(copy)
        prefs(context).edit().putString(KEY_SNOOZED, keep.toString()).apply()
        arm(context)
    }

    fun canScheduleExact(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return try { am.canScheduleExactAlarms() } catch (_: Throwable) { false }
    }

    /** Cancel what was armed and arm every future notice, plus the end-of-day capsule refresh. */
    fun arm(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val p = prefs(context)
        p.getStringSet(KEY_ARMED, emptySet())?.forEach { id -> am.cancel(noticeIntent(context, id)) }
        am.cancel(resetIntent(context))

        val now = System.currentTimeMillis()
        val armed = mutableSetOf<String>()
        for (n in allNotices(context)) {
            val at = n.optLong("atMillis")
            if (at <= now) continue
            val id = n.optString("id")
            setAlarm(context, am, at, noticeIntent(context, id))
            armed.add(id)
        }
        val view = dayView(context, now)
        if (view != null) setAlarm(context, am, view.endMillis + 2_000L, resetIntent(context))
        p.edit().putStringSet(KEY_ARMED, armed).apply()
        armWatchdog(context, am)
        armWakeAlarm(context)
    }

    /**
     * The next wake alarm: a pending snooze, else the soonest alarm in the schedule. Stored here with its
     * settings so it rings even if the schedule can't be read. Uses setAlarmClock (shows the alarm icon,
     * survives Doze) when exact alarms are allowed, else the closest inexact alarm.
     */
    fun armWakeAlarm(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = wakeIntent(context)
        am.cancel(pi)
        val p = prefs(context)
        val now = System.currentTimeMillis()
        val schedule = load(context)
        val planner = schedule?.optJSONObject("planner")
        val settings = planner?.optJSONObject("alarm") ?: JSONObject()
        val snooze = p.getLong(KEY_WAKE_SNOOZE, 0L)
        var next: JSONObject? = null
        if (snooze > now) {
            next = JSONObject(p.getString(KEY_WAKE, null) ?: "{}").put("atMillis", snooze)
        } else if (planner?.optBoolean("enabled") == true && settings.optBoolean("enabled", true)) {
            val alarms = schedule.optJSONArray("alarms") ?: JSONArray()
            for (i in 0 until alarms.length()) {
                val a = alarms.optJSONObject(i) ?: continue
                if (a.optLong("atMillis") > now) { next = JSONObject(a.toString()); break }
            }
            next?.put("settings", settings)
        }
        if (next == null) {
            p.edit().remove(KEY_WAKE).apply()
            return
        }
        p.edit().putString(KEY_WAKE, next.toString()).apply()
        val at = next.optLong("atMillis")
        try {
            if (canScheduleExact(context)) {
                val show = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
                    PendingIntent.getActivity(context, WAKE_REQUEST_CODE, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                }
                am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    /** The alarm that is ringing or next to ring, with its settings. */
    fun wakeAlarm(context: Context): JSONObject? = prefs(context).getString(KEY_WAKE, null)?.let { try { JSONObject(it) } catch (_: Throwable) { null } }

    /** Snooze: ring again in [minutes]. */
    fun snoozeWake(context: Context, minutes: Int) {
        prefs(context).edit().putLong(KEY_WAKE_SNOOZE, System.currentTimeMillis() + minutes * 60_000L).apply()
        armWakeAlarm(context)
    }

    /** Dismissed: clear any snooze and arm the next day's alarm. */
    fun dismissWake(context: Context) {
        prefs(context).edit().remove(KEY_WAKE_SNOOZE).apply()
        armWakeAlarm(context)
    }

    private fun wakeIntent(context: Context): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_WAKE }
        return PendingIntent.getBroadcast(context, WAKE_REQUEST_CODE, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** Hourly check that brings the island back if the system stopped it. */
    private fun armWatchdog(context: Context, am: AlarmManager) {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_WATCHDOG }
        val pi = PendingIntent.getBroadcast(
            context, WATCHDOG_REQUEST_CODE, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        if (!islandEnabled(context)) { am.cancel(pi); return }
        am.setInexactRepeating(
            AlarmManager.ELAPSED_REALTIME_WAKEUP,
            android.os.SystemClock.elapsedRealtime() + AlarmManager.INTERVAL_HOUR,
            AlarmManager.INTERVAL_HOUR, pi
        )
    }

    /** The capsule if it's on, else nothing. */
    private fun capsuleNotification(context: Context): android.app.Notification? {
        val view = dayView(context) ?: return null
        if (!capsuleEnabled(context)) return null
        val open = view.open
        val cursor = if (open.isEmpty()) 0 else cursor(context) % open.size
        return CapsuleNotificationBuilder.buildDay(context, view, cursor)
    }

    /** What the island's foreground service shows: the capsule, or a quiet placeholder. */
    fun foregroundNotification(context: Context): android.app.Notification =
        capsuleNotification(context) ?: CapsuleNotificationBuilder.buildIslandAnchor(context)

    /**
     * Post, refresh or clear the Live Update, then bring the floating bubble in line. With the app's state
     * saved, the engine draws it ([LiveUpdate]); otherwise the agenda-based capsule.
     */
    /** Tomorrow was planned today (cycle day [day]): the evening check is done for tonight. */
    fun plannedOn(context: Context, day: String): Boolean = try {
        islandState(context)?.let { JSONObject(it).optString("plannedOn") == day } ?: false
    } catch (_: Throwable) { false }

    fun postCapsule(context: Context) {
        // A task's phone mode follows its focus even with the Live Update off.
        FocusModes.sync(context, islandState(context))
        // Planned already: take tonight's "Plan tomorrow" notification away.
        dayView(context)?.day?.let { d ->
            if (plannedOn(context, d)) (context.getSystemService(Context.NOTIFICATION_SERVICE) as? android.app.NotificationManager)?.cancel("check@$d".hashCode())
        }
        if (Permissions.canPost(context) && capsuleEnabled(context) && islandState(context) != null) {
            LiveUpdate.refresh(context)
            IslandService.sync(context)
            QuestsTileService.refresh(context)
            return
        }
        postQuickCapsule(context)
        IslandService.sync(context)
        QuestsTileService.refresh(context)
    }

    /** The capsule from the agenda alone (no engine), or the bubble's placeholder, or nothing. */
    fun postQuickCapsule(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val capsule = if (Permissions.canPost(context)) capsuleNotification(context) else null
        when {
            capsule != null -> manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, capsule)
            // The island's service owns this notification while it runs; swap in the placeholder.
            IslandService.running && Permissions.canPost(context) ->
                manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, CapsuleNotificationBuilder.buildIslandAnchor(context))
            else -> manager.cancel(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY)
        }
    }

    fun setAlarm(context: Context, am: AlarmManager, at: Long, pi: PendingIntent) {
        try {
            if (canScheduleExact(context)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    private fun noticeIntent(context: Context, id: String): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            action = ACTION_NOTICE
            putExtra(EXTRA_ID, id)
        }
        return PendingIntent.getBroadcast(
            context, id.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun resetIntent(context: Context): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_RESET }
        return PendingIntent.getBroadcast(
            context, RESET_REQUEST_CODE, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
