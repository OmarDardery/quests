package com.oad.quests.capsule

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

class FocusTimerService : Service() {

    companion object {
        const val ACTION_START = "com.oad.quests.capsule.FOCUS_START"
        const val ACTION_PAUSE = "com.oad.quests.capsule.FOCUS_PAUSE"
        const val ACTION_RESUME = "com.oad.quests.capsule.FOCUS_RESUME"
        const val ACTION_STOP = "com.oad.quests.capsule.FOCUS_STOP"
        const val ACTION_COMPLETE = "com.oad.quests.capsule.FOCUS_COMPLETE"

        const val EXTRA_QUEST_ID = "quest_id"
        const val EXTRA_TITLE = "title"
        const val EXTRA_SUBTITLE = "subtitle"
        const val EXTRA_TOTAL_SECONDS = "total_seconds"
        const val EXTRA_REMAINING_SECONDS = "remaining_seconds"
        const val EXTRA_COMPLETED_STEPS = "completed_steps"
        const val EXTRA_TOTAL_STEPS = "total_steps"
    }

    private val handler = Handler(Looper.getMainLooper())
    private var isRunning = false
    private var isPaused = false

    private var questId: String = ""
    private var title: String = "Quest Focus"
    private var subtitle: String = ""
    private var totalSeconds: Int = 1500
    private var remainingSeconds: Int = 1500
    private var completedSteps: Int = 0
    private var totalSteps: Int = 0

    private val tickRunnable = object : Runnable {
        override fun run() {
            if (!isRunning || isPaused) return

            if (remainingSeconds > 0) {
                remainingSeconds -= 1
                updateNotification()
                CapsulePlugin.emitAction("tick", questId, remainingSeconds)
                handler.postDelayed(this, 1000L)
            } else {
                isRunning = false
                CapsulePlugin.emitAction("complete", questId, 0)
                stopSelfCleanly()
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                questId = intent.getStringExtra(EXTRA_QUEST_ID) ?: ""
                title = intent.getStringExtra(EXTRA_TITLE) ?: "Quest Focus"
                subtitle = intent.getStringExtra(EXTRA_SUBTITLE) ?: ""
                totalSeconds = intent.getIntExtra(EXTRA_TOTAL_SECONDS, 1500).coerceAtLeast(1)
                remainingSeconds = intent.getIntExtra(EXTRA_REMAINING_SECONDS, totalSeconds).coerceAtLeast(0)
                completedSteps = intent.getIntExtra(EXTRA_COMPLETED_STEPS, 0)
                totalSteps = intent.getIntExtra(EXTRA_TOTAL_STEPS, 0)
                isRunning = true
                isPaused = false

                val notification = buildCurrentNotification()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    startForeground(
                        CapsuleNotificationBuilder.NOTIFICATION_ID_FOCUS,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                    )
                } else {
                    startForeground(CapsuleNotificationBuilder.NOTIFICATION_ID_FOCUS, notification)
                }

                handler.removeCallbacks(tickRunnable)
                handler.postDelayed(tickRunnable, 1000L)
            }

            ACTION_PAUSE -> {
                if (isRunning && !isPaused) {
                    isPaused = true
                    handler.removeCallbacks(tickRunnable)
                    updateNotification()
                }
            }

            ACTION_RESUME -> {
                if (isRunning && isPaused) {
                    isPaused = false
                    updateNotification()
                    handler.removeCallbacks(tickRunnable)
                    handler.postDelayed(tickRunnable, 1000L)
                }
            }

            ACTION_COMPLETE -> {
                isRunning = false
                handler.removeCallbacks(tickRunnable)
                stopSelfCleanly()
            }

            ACTION_STOP -> {
                isRunning = false
                handler.removeCallbacks(tickRunnable)
                stopSelfCleanly()
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(tickRunnable)
        super.onDestroy()
    }

    private fun buildCurrentNotification() = CapsuleNotificationBuilder.buildFocusNotification(
        context = this,
        questId = questId,
        title = title,
        subtitle = subtitle,
        totalSeconds = totalSeconds,
        remainingSeconds = remainingSeconds,
        completedSteps = completedSteps,
        totalSteps = totalSteps,
        isPaused = isPaused
    )

    private fun updateNotification() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_FOCUS, buildCurrentNotification())
    }

    private fun stopSelfCleanly() {
        stopForeground(STOP_FOREGROUND_REMOVE)
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(CapsuleNotificationBuilder.NOTIFICATION_ID_FOCUS)
        stopSelf()
    }
}
