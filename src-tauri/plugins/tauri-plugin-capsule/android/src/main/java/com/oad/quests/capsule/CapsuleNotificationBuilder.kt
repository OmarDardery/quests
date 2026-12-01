package com.oad.quests.capsule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

internal object CapsuleNotificationBuilder {
    const val CHANNEL_FOCUS = "quests_focus_capsule"
    const val CHANNEL_DAILY = "quests_daily_capsule"
    const val NOTIFICATION_ID_FOCUS = 2001
    const val NOTIFICATION_ID_DAILY = 2002

    private const val COLOR_GOLD = 0xFF2563EB.toInt()
    private const val COLOR_CYAN = 0xFF0D9488.toInt()
    private const val COLOR_SLATE = 0xFFCBD5E1.toInt()

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val focusChannel = NotificationChannel(
            CHANNEL_FOCUS,
            "Focus Timer Capsule",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Live countdown capsule for active Quest focus sessions"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }

        val dailyChannel = NotificationChannel(
            CHANNEL_DAILY,
            "Daily Activity Capsule",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Persistent progress capsule for Daily Commissions and Chests"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }

        manager.createNotificationChannel(focusChannel)
        manager.createNotificationChannel(dailyChannel)
    }

    fun formatCountdown(seconds: Int): String {
        val clamped = seconds.coerceAtLeast(0)
        val mins = clamped / 60
        val secs = clamped % 60
        return if (mins >= 60) {
            val hours = mins / 60
            val remMins = mins % 60
            String.format("%dh%02dm", hours, remMins)
        } else {
            String.format("%02d:%02d", mins, secs)
        }
    }

    fun buildFocusNotification(
        context: Context,
        questId: String,
        title: String,
        subtitle: String,
        totalSeconds: Int,
        remainingSeconds: Int,
        completedSteps: Int,
        totalSteps: Int,
        isPaused: Boolean
    ): Notification {
        ensureChannels(context)

        val safeTotal = totalSeconds.coerceAtLeast(1)
        val elapsed = (safeTotal - remainingSeconds).coerceIn(0, safeTotal)
        val elapsedPercent = ((elapsed.toDouble() / safeTotal.toDouble()) * 100.0)
            .toInt()
            .coerceIn(0, 100)

        val chipText = if (isPaused) "PAUSED" else formatCountdown(remainingSeconds)
        val statusLine = buildString {
            if (isPaused) append("Paused • ")
            append(formatCountdown(remainingSeconds))
            append(" left")
            if (totalSteps > 1) {
                append(" • Step ")
                append(completedSteps.coerceAtMost(totalSteps))
                append("/")
                append(totalSteps)
            } else if (subtitle.isNotBlank()) {
                append(" • ")
                append(subtitle)
            }
        }

        val builder = NotificationCompat.Builder(context, CHANNEL_FOCUS)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle(title.ifBlank { "Quest Focus" })
            .setContentText(statusLine)
            .setSubText(if (isPaused) "Focus Paused" else "Focus Timer")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(createLaunchPendingIntent(context))
            .setRequestPromotedOngoing(true)
            .setShortCriticalText(chipText)

        if (Build.VERSION.SDK_INT >= 36) {
            val completedSegment = elapsedPercent.coerceAtLeast(1)
            val remainingSegment = (100 - elapsedPercent).coerceAtLeast(1)
            val progressStyle = NotificationCompat.ProgressStyle()
                .setProgress(elapsedPercent)
                .setProgressSegments(
                    listOf(
                        NotificationCompat.ProgressStyle.Segment(completedSegment)
                            .setColor(if (isPaused) COLOR_CYAN else COLOR_GOLD),
                        NotificationCompat.ProgressStyle.Segment(remainingSegment)
                            .setColor(COLOR_SLATE)
                    )
                )

            if (totalSteps > 1) {
                val points = (1 until totalSteps).map { step ->
                    val pos = ((step.toDouble() / totalSteps.toDouble()) * 100.0).toInt().coerceIn(1, 99)
                    NotificationCompat.ProgressStyle.Point(pos).setColor(COLOR_CYAN)
                }
                progressStyle.setProgressPoints(points)
            }

            builder.setStyle(progressStyle)
        } else {
            builder.setProgress(100, elapsedPercent, false)
        }

        val toggleAction = if (isPaused) {
            NotificationCompat.Action.Builder(
                0,
                "Resume",
                createActionPendingIntent(
                    context,
                    CapsuleActionReceiver.ACTION_RESUME,
                    questId,
                    remainingSeconds,
                    101
                )
            ).build()
        } else {
            NotificationCompat.Action.Builder(
                0,
                "Pause",
                createActionPendingIntent(
                    context,
                    CapsuleActionReceiver.ACTION_PAUSE,
                    questId,
                    remainingSeconds,
                    102
                )
            ).build()
        }

        val completeAction = NotificationCompat.Action.Builder(
            0,
            "Complete",
            createActionPendingIntent(
                context,
                CapsuleActionReceiver.ACTION_COMPLETE,
                questId,
                remainingSeconds,
                103
            )
        ).build()

        val stopAction = NotificationCompat.Action.Builder(
            0,
            "Stop",
            createActionPendingIntent(
                context,
                CapsuleActionReceiver.ACTION_STOP,
                questId,
                remainingSeconds,
                104
            )
        ).build()

        builder.addAction(toggleAction)
        builder.addAction(completeAction)
        builder.addAction(stopAction)

        return builder.build()
    }

    fun buildDailyActivityNotification(
        context: Context,
        points: Int,
        maxPoints: Int,
        nextChestPoints: Int?,
        resetText: String,
        streakDays: Int
    ): Notification {
        ensureChannels(context)

        val safeMax = maxPoints.coerceAtLeast(100)
        val clampedPoints = points.coerceIn(0, safeMax)
        val chipText = "$clampedPoints/$safeMax"

        val summaryText = buildString {
            if (nextChestPoints != null) {
                val needed = (nextChestPoints - clampedPoints).coerceAtLeast(0)
                append("Next chest: $needed pts")
            } else {
                append("All daily chests unlocked")
            }
            if (resetText.isNotBlank()) {
                append(" • ")
                append(resetText)
            }
        }

        val builder = NotificationCompat.Builder(context, CHANNEL_DAILY)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle("Daily Progress • $clampedPoints/$safeMax")
            .setContentText(summaryText)
            .setSubText("Streak ${streakDays}d")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(createLaunchPendingIntent(context))
            .setRequestPromotedOngoing(true)
            .setShortCriticalText(chipText)

        if (Build.VERSION.SDK_INT >= 36) {
            val segSize = (safeMax / 5).coerceAtLeast(1)
            val segments = (0 until 5).map { idx ->
                val segEnd = (idx + 1) * segSize
                val segStart = idx * segSize
                val color = when {
                    clampedPoints >= segEnd -> COLOR_GOLD
                    clampedPoints > segStart -> COLOR_CYAN
                    else -> COLOR_SLATE
                }
                NotificationCompat.ProgressStyle.Segment(segSize).setColor(color)
            }

            val pointsList = listOf(20, 40, 60, 80).map { threshold ->
                val color = if (clampedPoints >= threshold) COLOR_GOLD else COLOR_CYAN
                NotificationCompat.ProgressStyle.Point(threshold).setColor(color)
            }

            val progressStyle = NotificationCompat.ProgressStyle()
                .setProgress(clampedPoints)
                .setProgressSegments(segments)
                .setProgressPoints(pointsList)

            builder.setStyle(progressStyle)
        } else {
            builder.setProgress(safeMax, clampedPoints, false)
        }

        return builder.build()
    }

    private fun createLaunchPendingIntent(context: Context): PendingIntent? {
        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?.apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            } ?: return null

        return PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun createActionPendingIntent(
        context: Context,
        action: String,
        questId: String,
        remainingSeconds: Int,
        requestCode: Int
    ): PendingIntent {
        val intent = Intent(context, CapsuleActionReceiver::class.java).apply {
            this.action = action
            putExtra(CapsuleActionReceiver.EXTRA_QUEST_ID, questId)
            putExtra(CapsuleActionReceiver.EXTRA_REMAINING_SECONDS, remainingSeconds)
        }
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
