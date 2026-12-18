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
                if (notice.optString("kind") == "eod") {
                    val view = LiveStore.dayView(context)?.takeIf { it.day == day } ?: return
                    val left = view.open.size
                    if (left == 0) return
                    val streak = LiveStore.streakDays(context)
                    body = "$left task${if (left == 1) "" else "s"} left" + if (streak > 0) " · $streak-day streak" else ""
                } else if (LiveStore.isDone(context, notice.optString("taskId"), day)) {
                    return
                }
                // The floating island shows it if it can; otherwise a notification.
                if (IslandService.showAlert(context, notice, body)) return
                if (!Permissions.canPost(context)) return
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.notify(id.hashCode(), CapsuleNotificationBuilder.buildReminder(context, notice, body))
            }
            LiveStore.ACTION_WATCHDOG -> IslandService.sync(context)
            LiveStore.ACTION_RESET -> {
                LiveStore.setCursor(context, 0)
                LiveStore.postCapsule(context)
                LiveStore.arm(context)
            }
        }
    }
}
