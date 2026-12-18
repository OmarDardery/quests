package com.oad.quests.capsule

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import org.json.JSONObject

/**
 * "Quests" in the share sheet: shared text or a link becomes a task without opening the app.
 * The first line is the title (quick-add grammar works); long text and links go to the notes.
 */
class ShareActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val text = intent?.takeIf { it.action == Intent.ACTION_SEND }
            ?.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val subject = intent?.getStringExtra(Intent.EXTRA_SUBJECT)?.trim().orEmpty()
        if (text.isEmpty() && subject.isEmpty()) {
            Toast.makeText(applicationContext, "Nothing to add", Toast.LENGTH_SHORT).show()
            finish()
            return
        }
        val action = JSONObject().put("type", "share").put("text", text.ifEmpty { subject })
        if (subject.isNotEmpty() && text.isNotEmpty()) action.put("subject", subject)
        val title = subject.ifEmpty { text.lineSequence().first() }
        Inbox.add(this, action, title)
        Toast.makeText(applicationContext, "Added to Quests", Toast.LENGTH_SHORT).show()
        finish()
    }
}
