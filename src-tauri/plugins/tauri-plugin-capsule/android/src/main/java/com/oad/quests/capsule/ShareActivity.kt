package com.oad.quests.capsule

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import org.json.JSONObject

/**
 * "Add to Quests" in the share sheet, without opening the app. An AI reply with a tasks block
 * (the brain dump) adds every task; other text is one task: the first line is the title
 * (quick-add words work), long text and links go to the notes.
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
        Inbox.add(this, action, "share", if (subject.isNotEmpty() && text.isNotEmpty()) "$subject\n$text" else text.ifEmpty { subject })
        finish()
    }
}
