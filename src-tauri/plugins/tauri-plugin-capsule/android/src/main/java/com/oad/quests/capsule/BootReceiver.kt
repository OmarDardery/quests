package com.oad.quests.capsule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restores the capsule and re-arms reminders after a reboot or app update. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != "android.intent.action.QUICKBOOT_POWERON"
        ) return
        LiveStore.postCapsule(context)
        LiveStore.arm(context)
    }
}
