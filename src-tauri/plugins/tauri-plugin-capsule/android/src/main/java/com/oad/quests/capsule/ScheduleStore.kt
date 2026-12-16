package com.oad.quests.capsule

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/** The day-capsule content computed by the app's engine. */
internal data class CapsuleData(
    val percent: Int,
    val remaining: Int,
    val total: Int,
    val chipText: String,
    val title: String,
    val body: String,
    val streakDays: Int,
    val nextChestPercent: Int?
) {
    companion object {
        fun from(obj: JSONObject?): CapsuleData? {
            if (obj == null) return null
            return CapsuleData(
                percent = obj.optInt("percent", 0),
                remaining = obj.optInt("remaining", 0),
                total = obj.optInt("total", 0),
                chipText = obj.optString("chipText", ""),
                title = obj.optString("title", "Today"),
                body = obj.optString("body", ""),
                streakDays = obj.optInt("streakDays", 0),
                nextChestPercent = if (obj.isNull("nextChestPercent")) null else obj.optInt("nextChestPercent")
            )
        }
    }
}

internal data class Notice(val id: String, val atMillis: Long, val title: String, val body: String) {
    companion object {
        fun from(obj: JSONObject?): Notice? {
            if (obj == null) return null
            return Notice(
                obj.optString("id"),
                obj.optLong("atMillis"),
                obj.optString("title"),
                obj.optString("body")
            )
        }
    }
}

/**
 * Persists the latest schedule from the app and (re)arms AlarmManager so reminders,
 * the end-of-day warning and the reset-time capsule refresh work while the app is closed.
 */
internal object ScheduleStore {
    private const val PREFS = "quests_schedule"
    private const val KEY_SCHEDULE = "schedule"
    private const val KEY_ARMED = "armed_ids"

    const val ACTION_NOTICE = "com.oad.quests.capsule.ALARM_NOTICE"
    const val ACTION_RESET = "com.oad.quests.capsule.ALARM_RESET"
    const val EXTRA_ID = "notice_id"
    const val EXTRA_TITLE = "notice_title"
    const val EXTRA_BODY = "notice_body"

    private const val RESET_REQUEST_CODE = 0x5E5E7

    fun save(context: Context, schedule: JSONObject) {
        prefs(context).edit().putString(KEY_SCHEDULE, schedule.toString()).apply()
    }

    fun load(context: Context): JSONObject? {
        val raw = prefs(context).getString(KEY_SCHEDULE, null) ?: return null
        return try {
            JSONObject(raw)
        } catch (_: Throwable) {
            null
        }
    }

    /** Replace the current capsule with the next-day one (used when the reset alarm fires). */
    fun promoteNextDay(context: Context): CapsuleData? {
        val schedule = load(context) ?: return null
        val next = schedule.optJSONObject("nextDayCapsule") ?: return null
        schedule.put("capsule", next)
        schedule.put("resetAtMillis", schedule.optLong("resetAtMillis") + 24L * 60 * 60 * 1000)
        save(context, schedule)
        return CapsuleData.from(next)
    }

    fun notices(schedule: JSONObject): List<Notice> {
        val list = mutableListOf<Notice>()
        val arr: JSONArray = schedule.optJSONArray("reminders") ?: JSONArray()
        for (i in 0 until arr.length()) Notice.from(arr.optJSONObject(i))?.let { list.add(it) }
        Notice.from(schedule.optJSONObject("eodWarning"))?.let { list.add(it) }
        return list
    }

    fun canScheduleExact(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return try {
            am.canScheduleExactAlarms()
        } catch (_: Throwable) {
            false
        }
    }

    /** Cancel previously armed alarms and arm everything in the stored schedule that is still in the future. */
    fun arm(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val prefs = prefs(context)
        prefs.getStringSet(KEY_ARMED, emptySet())?.forEach { id ->
            am.cancel(noticeIntent(context, id, "", ""))
        }
        am.cancel(resetIntent(context))

        val schedule = load(context) ?: return
        val now = System.currentTimeMillis()
        val armed = mutableSetOf<String>()
        for (n in notices(schedule)) {
            if (n.atMillis <= now) continue
            setAlarm(context, am, n.atMillis, noticeIntent(context, n.id, n.title, n.body))
            armed.add(n.id)
        }
        val reset = schedule.optLong("resetAtMillis", 0L)
        if (reset > now && schedule.has("nextDayCapsule") && !schedule.isNull("nextDayCapsule")) {
            setAlarm(context, am, reset + 5_000L, resetIntent(context))
        }
        prefs.edit().putStringSet(KEY_ARMED, armed).apply()
    }

    /** Post (or clear) the day capsule from the stored schedule. */
    fun postCapsule(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val schedule = load(context)
        val capsule = CapsuleData.from(schedule?.optJSONObject("capsule"))
        if (capsule == null || !Permissions.canPost(context)) {
            manager.cancel(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY)
            return
        }
        manager.notify(
            CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY,
            CapsuleNotificationBuilder.buildDailyActivityNotification(context, capsule)
        )
    }

    private fun setAlarm(context: Context, am: AlarmManager, at: Long, pi: PendingIntent) {
        try {
            if (canScheduleExact(context)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    private fun noticeIntent(context: Context, id: String, title: String, body: String): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            action = ACTION_NOTICE
            putExtra(EXTRA_ID, id)
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_BODY, body)
        }
        return PendingIntent.getBroadcast(
            context,
            id.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun resetIntent(context: Context): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_RESET }
        return PendingIntent.getBroadcast(
            context,
            RESET_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
