package com.oad.quests.capsule

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class CapsuleActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_PAUSE = "com.oad.quests.capsule.ACTION_PAUSE"
        const val ACTION_RESUME = "com.oad.quests.capsule.ACTION_RESUME"
        const val ACTION_COMPLETE = "com.oad.quests.capsule.ACTION_COMPLETE"
        const val ACTION_STOP = "com.oad.quests.capsule.ACTION_STOP"

        const val EXTRA_QUEST_ID = "quest_id"
        const val EXTRA_REMAINING_SECONDS = "remaining_seconds"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val questId = intent.getStringExtra(EXTRA_QUEST_ID) ?: ""
        val remainingSeconds = intent.getIntExtra(EXTRA_REMAINING_SECONDS, 0)

        when (intent.action) {
            ACTION_PAUSE -> {
                context.startService(
                    Intent(context, FocusTimerService::class.java).apply {
                        action = FocusTimerService.ACTION_PAUSE
                    }
                )
                CapsulePlugin.emitAction("pause", questId, remainingSeconds)
            }

            ACTION_RESUME -> {
                context.startService(
                    Intent(context, FocusTimerService::class.java).apply {
                        action = FocusTimerService.ACTION_RESUME
                    }
                )
                CapsulePlugin.emitAction("resume", questId, remainingSeconds)
            }

            ACTION_COMPLETE -> {
                context.startService(
                    Intent(context, FocusTimerService::class.java).apply {
                        action = FocusTimerService.ACTION_COMPLETE
                    }
                )
                CapsulePlugin.emitAction("complete", questId, remainingSeconds)
            }

            ACTION_STOP -> {
                context.startService(
                    Intent(context, FocusTimerService::class.java).apply {
                        action = FocusTimerService.ACTION_STOP
                    }
                )
                CapsulePlugin.emitAction("stop", questId, remainingSeconds)
            }
        }
    }
}
