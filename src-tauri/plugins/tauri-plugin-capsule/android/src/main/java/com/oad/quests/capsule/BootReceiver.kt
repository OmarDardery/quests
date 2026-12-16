package com.oad.quests.capsule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restores the day capsule and re-arms reminders after a reboot or app update. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != "android.intent.action.QUICKBOOT_POWERON"
        ) return

        val schedule = ScheduleStore.load(context) ?: return
        val reset = schedule.optLong("resetAtMillis", 0L)
        if (reset in 1 until System.currentTimeMillis()) {
            ScheduleStore.promoteNextDay(context)
        }
        ScheduleStore.postCapsule(context)
        ScheduleStore.arm(context)
    }
}
