package com.oad.quests.capsule

import android.content.Context
import android.widget.Toast
import org.json.JSONObject
import java.time.LocalDate

/**
 * Adds tasks from outside the app (share, voice) without opening it: through the engine on the
 * island's copy of the state when there is one, else queued for the app to apply when it opens.
 * Shows a toast with what was added.
 */
internal object Inbox {
    /** [queueType] "add" (one quick-add line) or "share" (any shared text, AI replies included). */
    fun add(context: Context, action: JSONObject, queueType: String, text: String) {
        val app = context.applicationContext
        val state = LiveStore.islandState(app)
        if (state == null) {
            enqueue(app, queueType, text)
            return
        }
        IslandEngine.post {
            val r = IslandEngine.act(app, state, action)
            IslandEngine.onMain {
                if (r == null || r.has("error")) {
                    enqueue(app, queueType, text)
                    return@onMain
                }
                LiveStore.saveFromIsland(app, r.getJSONObject("state"), r.getJSONObject("schedule"))
                changed(app)
                val msg = r.optString("message").ifEmpty { "Added" }
                Toast.makeText(app, "$msg to Quests", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun enqueue(app: Context, type: String, text: String) {
        val value = text.trim().let { if (type == "share") it.take(20_000) else it.take(120) }
        if (value.isEmpty()) return
        val day = LiveStore.dayView(app)?.day ?: LocalDate.now().toString()
        LiveStore.enqueue(app, type, "n-" + System.currentTimeMillis().toString(36), day, value)
        changed(app)
        Toast.makeText(app, "Added to Quests", Toast.LENGTH_SHORT).show()
    }

    private fun changed(app: Context) {
        LiveStore.postCapsule(app)
        LiveStore.arm(app)
        CapsulePlugin.notifyQueueChanged()
    }
}
