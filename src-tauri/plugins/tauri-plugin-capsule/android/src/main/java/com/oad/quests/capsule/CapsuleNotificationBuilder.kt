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
    const val CHANNEL_REMINDERS = "quests_reminders"
    const val NOTIFICATION_ID_FOCUS = 2001
    const val NOTIFICATION_ID_DAILY = 2002

    // Night Ops palette: signal orange progress, green for cleared, steel for the remaining track.
    private const val COLOR_GOLD = 0xFFFF8A1F.toInt()
    private const val COLOR_CYAN = 0xFFFFC53D.toInt()
    private const val COLOR_SLATE = 0xFF5D6676.toInt()
    private const val COLOR_CLEAR = 0xFF3DDC84.toInt()

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val focusChannel = NotificationChannel(
            CHANNEL_FOCUS,
            "Focus timer",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Live countdown while a focus session runs"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }

        val dailyChannel = NotificationChannel(
            CHANNEL_DAILY,
            "Today's progress",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Live capsule showing today's missions until reset"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }

        val reminderChannel = NotificationChannel(
            CHANNEL_REMINDERS,
            "Mission reminders",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Reminders at a mission's set time and before the day resets"
        }

        manager.createNotificationChannel(focusChannel)
        manager.createNotificationChannel(dailyChannel)
        manager.createNotificationChannel(reminderChannel)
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
            .setContentTitle(title.ifBlank { "Focus" })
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

    fun buildDailyActivityNotification(context: Context, capsule: CapsuleData): Notification {
        ensureChannels(context)

        val percent = capsule.percent.coerceIn(0, 100)
        val cleared = percent >= 100 && capsule.total > 0

        val builder = NotificationCompat.Builder(context, CHANNEL_DAILY)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle(capsule.title)
            .setContentText(capsule.body)
            .setSubText(if (capsule.streakDays > 0) "Streak ${capsule.streakDays}d" else "Quests")
            .setColor(if (cleared) COLOR_CLEAR else COLOR_GOLD)
            .setOngoing(!cleared)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(createLaunchPendingIntent(context))
            .setRequestPromotedOngoing(!cleared)
            .setShortCriticalText(capsule.chipText)

        if (capsule.total == 0) {
            return builder.build()
        }

        if (Build.VERSION.SDK_INT >= 36) {
            // Five equal segments, one per crate (20/40/60/80/100%).
            val segments = (0 until 5).map { idx ->
                val segEnd = (idx + 1) * 20
                val segStart = idx * 20
                val color = when {
                    cleared -> COLOR_CLEAR
                    percent >= segEnd -> COLOR_GOLD
                    percent > segStart -> COLOR_CYAN
                    else -> COLOR_SLATE
                }
                NotificationCompat.ProgressStyle.Segment(20).setColor(color)
            }
            val points = listOf(20, 40, 60, 80).map { threshold ->
                NotificationCompat.ProgressStyle.Point(threshold)
                    .setColor(if (percent >= threshold) COLOR_GOLD else COLOR_SLATE)
            }
            builder.setStyle(
                NotificationCompat.ProgressStyle()
                    .setProgress(percent)
                    .setProgressSegments(segments)
                    .setProgressPoints(points)
            )
        } else {
            builder.setProgress(100, percent, false)
        }

        return builder.build()
    }

    fun buildReminderNotification(context: Context, title: String, body: String, isWarning: Boolean): Notification {
        ensureChannels(context)
        return NotificationCompat.Builder(context, CHANNEL_REMINDERS)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setColor(if (isWarning) 0xFFFF4D5E.toInt() else COLOR_GOLD)
            .setAutoCancel(true)
            .setCategory(if (isWarning) NotificationCompat.CATEGORY_REMINDER else NotificationCompat.CATEGORY_EVENT)
            .setContentIntent(createLaunchPendingIntent(context))
            .build()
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
