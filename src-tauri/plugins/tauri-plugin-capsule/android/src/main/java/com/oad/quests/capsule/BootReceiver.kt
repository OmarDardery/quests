package com.oad.quests.capsule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restores the capsule and island and re-arms reminders after a reboot, app update or clock change. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action == Intent.ACTION_TIMEZONE_CHANGED || action == Intent.ACTION_TIME_CHANGED) {
            // The engine's sandbox works in local time; re-check it, then redraw for the new zone.
            IslandEngine.post { IslandEngine.reset() }
            LiveStore.postCapsule(context)
            LiveStore.arm(context)
            return
        }
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != "android.intent.action.QUICKBOOT_POWERON"
        ) return
        LiveStore.postCapsule(context)
        LiveStore.arm(context)
    }
}
