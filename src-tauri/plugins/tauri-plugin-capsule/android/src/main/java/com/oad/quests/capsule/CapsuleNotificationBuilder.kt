package com.oad.quests.capsule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput
import org.json.JSONObject

internal object CapsuleNotificationBuilder {
    const val CHANNEL_DAILY = "quests_daily_capsule"
    const val CHANNEL_REMINDERS = "quests_reminders"
    const val CHANNEL_ISLAND = "quests_island"
    const val NOTIFICATION_ID_DAILY = 2002

    /** The palette's accent, synced from the app. */
    private fun accent(context: Context): Int = LiveStore.islandPrefs(context).colors.tint

    private const val COLOR_DONE = 0xFF2F6B3A.toInt()
    private const val COLOR_WARNING = 0xFFC8651B.toInt()
    private const val MAX_SEGMENTS = 24

    private const val REQ_DONE = 301
    private const val REQ_NEXT = 302
    private const val REQ_ADD = 303

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_DAILY, "Today", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "What's left today, with buttons to tick tasks off and add new ones"
                setSound(null, null)
                enableVibration(false)
                setShowBadge(false)
            }
        )
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_REMINDERS, "Reminders", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "At a task's time, and before the day ends"
            }
        )
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ISLAND, "Floating bubble", NotificationManager.IMPORTANCE_MIN).apply {
                description = "Keeps the floating bubble running. You can hide this one"
                setSound(null, null)
                enableVibration(false)
                setShowBadge(false)
            }
        )
        // Channel from the focus-timer era; no longer used.
        manager.deleteNotificationChannel("quests_focus_capsule")
    }

    // ---- Today capsule -------------------------------------------------------------------

    fun buildDay(context: Context, view: DayView, cursor: Int): Notification {
        ensureChannels(context)
        val open = view.open
        val total = view.items.size
        val done = view.doneCount
        val builder = NotificationCompat.Builder(context, CHANNEL_DAILY)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(false)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(launchIntent(context))

        when {
            total == 0 -> {
                builder.setContentTitle("Nothing due today")
                    .setContentText("Tap Add to jot something down")
                    .setColor(accent(context))
                    .setOngoing(false)
            }
            open.isEmpty() -> {
                builder.setContentTitle("All done")
                    .setContentText("$total of $total")
                    .setColor(COLOR_DONE)
                    .setOngoing(false)
                    .setShortCriticalText("Done")
                applyProgress(builder, view, accent(context))
            }
            else -> {
                val cur = open[cursor.coerceIn(0, open.size - 1)]
                val detail = buildString {
                    append("${open.size} left")
                    if (cur.listName.isNotBlank()) append(" · ").append(cur.listName)
                    if (cur.time != null) append(" · ").append(cur.time)
                }
                builder.setContentTitle(cur.title)
                    .setContentText(detail)
                    .setSubText("$done/$total")
                    .setColor(cur.color)
                    .setOngoing(true)
                    .setRequestPromotedOngoing(true)
                    .setShortCriticalText("${open.size} left")
                applyProgress(builder, view, accent(context))
                if (Build.VERSION.SDK_INT < 36 && open.size > 1) {
                    val next = open.filter { it.id != cur.id }.take(4).joinToString(", ") { it.title }
                    builder.setStyle(NotificationCompat.BigTextStyle().bigText("$detail\nNext: $next"))
                }
                builder.addAction(
                    NotificationCompat.Action.Builder(0, "Done", taskIntent(context, CapsuleActionReceiver.ACTION_DONE, cur.id, view.day, REQ_DONE))
                        .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
                        .setShowsUserInterface(false)
                        .build()
                )
                if (open.size > 1) {
                    builder.addAction(
                        NotificationCompat.Action.Builder(0, "Next", taskIntent(context, CapsuleActionReceiver.ACTION_NEXT, cur.id, view.day, REQ_NEXT))
                            .setShowsUserInterface(false)
                            .build()
                    )
                }
            }
        }
        builder.addAction(addAction(context, view.day))
        return builder.build()
    }

    /** One segment per task in its list colour, done ones first, so the bar reads as the day's mix. */
    private fun applyProgress(builder: NotificationCompat.Builder, view: DayView, tint: Int) {
        val total = view.items.size
        val done = view.doneCount
        if (total == 0) return
        if (Build.VERSION.SDK_INT >= 36) {
            val ordered = view.items.filter { it.done } + view.items.filter { !it.done }
            val segments = if (total <= MAX_SEGMENTS) {
                ordered.map { NotificationCompat.ProgressStyle.Segment(1).setColor(it.color) }
            } else {
                listOf(NotificationCompat.ProgressStyle.Segment(total).setColor(tint))
            }
            builder.setStyle(
                NotificationCompat.ProgressStyle()
                    .setProgressSegments(segments)
                    .setProgress(done)
            )
        } else {
            builder.setProgress(total, done, false)
        }
    }

    private fun addAction(context: Context, day: String): NotificationCompat.Action {
        val input = RemoteInput.Builder(CapsuleActionReceiver.KEY_TITLE).setLabel("New task for today").build()
        val intent = Intent(context, CapsuleActionReceiver::class.java).apply {
            action = CapsuleActionReceiver.ACTION_ADD
            putExtra(CapsuleActionReceiver.EXTRA_DAY, day)
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or
            (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
        val pi = PendingIntent.getBroadcast(context, REQ_ADD, intent, flags)
        return NotificationCompat.Action.Builder(0, "Add", pi)
            .addRemoteInput(input)
            .setAllowGeneratedReplies(false)
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
            .setShowsUserInterface(false)
            .build()
    }

    // ---- Reminders -----------------------------------------------------------------------

    fun buildReminder(context: Context, notice: JSONObject, body: String): Notification {
        ensureChannels(context)
        val id = notice.optString("id")
        val kind = notice.optString("kind")
        val isEod = kind == "eod"
        val summary = kind == "brief" || kind == "check"
        val builder = NotificationCompat.Builder(context, CHANNEL_REMINDERS)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle(notice.optString("title"))
            .setContentText(body)
            .setColor(if (isEod) COLOR_WARNING else accent(context))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(if (kind == "check") PanelActivity.planIntent(context) else launchIntent(context, null))
        val code = id.hashCode()
        if (summary) return builder.build() // tap opens the app
        if (!isEod) {
            builder.addAction(
                NotificationCompat.Action.Builder(
                    0, "Done",
                    noticeIntent(context, CapsuleActionReceiver.ACTION_REMINDER_DONE, id, code * 31 + 1)
                ).setShowsUserInterface(false).build()
            )
        }
        builder.addAction(
            NotificationCompat.Action.Builder(
                0, "Snooze 1 h",
                noticeIntent(context, CapsuleActionReceiver.ACTION_SNOOZE, id, code * 31 + 2)
            ).setShowsUserInterface(false).build()
        )
        return builder.build()
    }

    // ---- Intents -------------------------------------------------------------------------

    /** Shown by the island's service when the capsule notification is turned off. */
    fun buildIslandAnchor(context: Context): Notification {
        ensureChannels(context)
        return NotificationCompat.Builder(context, CHANNEL_ISLAND)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle("Floating bubble is on")
            .setContentText("Tap the bubble to see today")
            .setOngoing(true)
            .setSilent(true)
            .setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setColor(accent(context))
            .setContentIntent(launchIntent(context))
            .build()
    }

    /** Opens the app; [open] names a screen to show ("plan"). */
    private fun launchIntent(context: Context, open: String? = null): PendingIntent? {
        val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?.apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                if (open != null) putExtra(LiveStore.EXTRA_OPEN, open)
            } ?: return null
        return PendingIntent.getActivity(context, if (open != null) 1 else 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun taskIntent(context: Context, action: String, taskId: String, day: String, code: Int): PendingIntent {
        val intent = Intent(context, CapsuleActionReceiver::class.java).apply {
            this.action = action
            putExtra(CapsuleActionReceiver.EXTRA_TASK_ID, taskId)
            putExtra(CapsuleActionReceiver.EXTRA_DAY, day)
        }
        return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun noticeIntent(context: Context, action: String, noticeId: String, code: Int): PendingIntent {
        val intent = Intent(context, CapsuleActionReceiver::class.java).apply {
            this.action = action
            putExtra(CapsuleActionReceiver.EXTRA_NOTICE_ID, noticeId)
        }
        return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
}
