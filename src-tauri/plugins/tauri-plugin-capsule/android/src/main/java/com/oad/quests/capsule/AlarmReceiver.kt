package com.oad.quests.capsule

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires task reminders, the end-of-day warning, and the capsule refresh when a new day starts. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            LiveStore.ACTION_NOTICE -> {
                val id = intent.getStringExtra(LiveStore.EXTRA_ID) ?: return
                val notice = LiveStore.notice(context, id) ?: return
                val day = notice.optString("day")
                var body = notice.optString("body")
                val kind = notice.optString("kind")
                if (kind == "check" && LiveStore.plannedOn(context, day)) return
                if (kind == "brief" || kind == "check") {
                    body = summary(context, kind, day) ?: return
                } else if (kind == "eod") {
                    val view = LiveStore.dayView(context)?.takeIf { it.day == day } ?: return
                    val left = view.open.size
                    if (left == 0) return
                    body = "$left task${if (left == 1) "" else "s"} left"
                } else if (kind == "winddown") {
                    // "Bed at 23:00 · evening routine": the body is ready as built.
                } else if (LiveStore.isDone(context, notice.optString("taskId"), day)) {
                    return
                }
                // The floating island shows it if it can; otherwise a notification.
                if (IslandService.showAlert(notice, body)) return
                if (!Permissions.canPost(context)) return
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.notify(id.hashCode(), CapsuleNotificationBuilder.buildReminder(context, notice, body))
            }
            LiveStore.ACTION_WATCHDOG, LiveStore.ACTION_ISLAND_RETURN -> IslandService.sync(context)
            LiveUpdate.ACTION_REFRESH -> {
                val pending = goAsync()
                LiveUpdate.refresh(context) { pending.finish() }
            }
            LiveStore.ACTION_WAKE -> AlarmRingService.start(context)
            AlarmRingService.ACTION_SNOOZE -> AlarmRingService.snooze(context)
            AlarmRingService.ACTION_DISMISS -> AlarmRingService.dismiss(context)
            LiveStore.ACTION_RESET -> {
                LiveStore.setCursor(context, 0)
                LiveStore.postCapsule(context)
                LiveStore.arm(context)
                IslandService.sync(context)
            }
        }
    }

    /**
     * Morning brief: "3 today · first: 09:00 Gym · 1 overdue". Plan tomorrow: "2 left today · 3 on tomorrow". Uses the island's model when it has one, for overdue.
     */
    companion object {
        /** The morning brief's text for today, for the island after the alarm. */
        fun morningSummary(context: Context): String? {
            val day = IslandService.snapshot()?.day ?: LiveStore.dayView(context)?.day ?: return null
            return AlarmReceiver().summary(context, "brief", day)
        }
    }

    internal fun summary(context: Context, kind: String, day: String): String? {
        val m = IslandService.snapshot()?.takeIf { it.day == day }
        val open: List<Pair<String, String?>>
        val overdue: Int
        if (m != null) {
            open = m.open.map { it.title to it.time }
            overdue = m.overdue.size
        } else {
            val view = LiveStore.dayView(context)?.takeIf { it.day == day } ?: return null
            open = view.open.map { it.title to it.time }
            overdue = 0
        }
        val late = if (overdue > 0) " · $overdue overdue" else ""
        if (kind == "check") {
            // Plan tomorrow: always worth a look, even when today is done.
            val next = java.time.LocalDate.parse(day).plusDays(1).toString()
            val planned = m?.upcoming?.firstOrNull { it.day == next }?.tasks?.size ?: LiveStore.countOn(context, next)
            val left = if (open.isEmpty() && overdue == 0) "Today's done" else "${open.size} left today$late"
            val tomorrow = when (planned) {
                null -> ""
                0 -> " · nothing on tomorrow yet"
                else -> " · $planned on tomorrow"
            }
            return left + tomorrow
        }
        if (open.isEmpty()) return (if (overdue > 0) "Nothing due today" else "Nothing planned today") + late
        val (title, time) = open.first()
        return "${open.size} today · first: ${time?.let { "$it " }.orEmpty()}$title$late"
    }
}
