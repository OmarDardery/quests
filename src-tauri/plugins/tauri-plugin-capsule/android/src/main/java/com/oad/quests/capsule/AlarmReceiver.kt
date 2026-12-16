package com.oad.quests.capsule

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires mission reminders, the end-of-day warning, and the daily-reset capsule refresh. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ScheduleStore.ACTION_NOTICE -> {
                if (!Permissions.canPost(context)) return
                val id = intent.getStringExtra(ScheduleStore.EXTRA_ID) ?: return
                val title = intent.getStringExtra(ScheduleStore.EXTRA_TITLE) ?: return
                val body = intent.getStringExtra(ScheduleStore.EXTRA_BODY) ?: ""
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.notify(
                    id.hashCode(),
                    CapsuleNotificationBuilder.buildReminderNotification(context, title, body, id.startsWith("eod@"))
                )
            }

            ScheduleStore.ACTION_RESET -> {
                ScheduleStore.promoteNextDay(context)
                ScheduleStore.postCapsule(context)
                ScheduleStore.arm(context)
            }
        }
    }
}
