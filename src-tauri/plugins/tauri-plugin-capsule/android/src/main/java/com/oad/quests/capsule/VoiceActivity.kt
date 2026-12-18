package com.oad.quests.capsule

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast
import org.json.JSONObject

/**
 * Invisible screen that opens the system's voice typing and adds what was said as a task, with
 * the quick-add grammar ("Call mum tomorrow 6pm"). The system recognizer records, so Quests needs
 * no microphone permission.
 */
class VoiceActivity : Activity() {
    companion object {
        private const val REQUEST = 41

        fun recognizer(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Say a task, like “Call mum tomorrow 6pm”")
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return // recreated while the recognizer is up
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(recognizer(), REQUEST)
        } catch (_: Throwable) {
            Toast.makeText(applicationContext, "Voice typing isn't available", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    @Deprecated("Activity result API needs AndroidX activity; this screen has no UI of its own.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST && resultCode == RESULT_OK) {
            val text = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim().orEmpty()
            if (text.isNotEmpty() && !IslandService.addText(this, text)) {
                Inbox.add(this, JSONObject().put("type", "add").put("text", text), text)
                Toast.makeText(applicationContext, "Added to Quests", Toast.LENGTH_SHORT).show()
            }
        }
        finish()
    }
}
