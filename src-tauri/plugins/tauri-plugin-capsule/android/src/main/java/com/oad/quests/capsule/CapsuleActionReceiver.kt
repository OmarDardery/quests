package com.oad.quests.capsule

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.RemoteInput

/** Buttons on the Today capsule and on reminders. Works with the app closed. */
class CapsuleActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_DONE = "com.oad.quests.capsule.ACTION_DONE"
        const val ACTION_NEXT = "com.oad.quests.capsule.ACTION_NEXT"
        const val ACTION_ADD = "com.oad.quests.capsule.ACTION_ADD"
        const val ACTION_REMINDER_DONE = "com.oad.quests.capsule.ACTION_REMINDER_DONE"
        const val ACTION_SNOOZE = "com.oad.quests.capsule.ACTION_SNOOZE"

        const val EXTRA_TASK_ID = "task_id"
        const val EXTRA_DAY = "day"
        const val EXTRA_NOTICE_ID = "notice_id"
        const val KEY_TITLE = "title"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        when (intent.action) {
            LiveUpdate.ACTION_LIVE -> {
                val pending = goAsync()
                LiveUpdate.handle(context, intent) { pending.finish() }
            }
            ACTION_DONE -> {
                val id = intent.getStringExtra(EXTRA_TASK_ID) ?: return
                val day = intent.getStringExtra(EXTRA_DAY) ?: return
                if (!LiveStore.isDone(context, id, day)) LiveStore.enqueue(context, "done", id, day, "")
                Haptics.confirm(context)
                changed(context)
            }
            ACTION_NEXT -> {
                LiveStore.setCursor(context, LiveStore.cursor(context) + 1)
                LiveStore.postCapsule(context)
            }
            ACTION_ADD -> {
                val day = intent.getStringExtra(EXTRA_DAY) ?: LiveStore.dayView(context)?.day ?: return
                val title = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(KEY_TITLE)?.toString()?.trim().orEmpty()
                if (title.isNotEmpty()) {
                    LiveStore.enqueue(context, "add", "n-" + System.currentTimeMillis().toString(36), day, title.take(120))
                }
                // Re-posting also clears the "sending" state of the inline reply.
                changed(context)
            }
            ACTION_REMINDER_DONE -> {
                val noticeId = intent.getStringExtra(EXTRA_NOTICE_ID) ?: return
                manager.cancel(noticeId.hashCode())
                val notice = LiveStore.notice(context, noticeId) ?: return
                val taskId = notice.optString("taskId")
                val day = notice.optString("day")
                if (taskId.isNotEmpty() && !LiveStore.isDone(context, taskId, day)) LiveStore.enqueue(context, "done", taskId, day, "")
                changed(context)
            }
            ACTION_SNOOZE -> {
                val noticeId = intent.getStringExtra(EXTRA_NOTICE_ID) ?: return
                manager.cancel(noticeId.hashCode())
                LiveStore.notice(context, noticeId)?.let { LiveStore.snooze(context, it) }
            }
        }
    }

    private fun changed(context: Context) {
        LiveStore.postCapsule(context)
        CapsulePlugin.notifyQueueChanged()
    }
}
