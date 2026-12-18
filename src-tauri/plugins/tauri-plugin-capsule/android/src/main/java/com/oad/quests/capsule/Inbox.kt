package com.oad.quests.capsule

import android.content.Context
import org.json.JSONObject
import java.time.LocalDate

/**
 * Adds a task from outside the app (share, voice) without opening it: through the engine on the
 * island's copy of the state when there is one, else as a queued add the app picks up on open.
 */
internal object Inbox {
    fun add(context: Context, action: JSONObject, fallbackTitle: String) {
        val app = context.applicationContext
        val state = LiveStore.islandState(app)
        if (state == null) {
            enqueue(app, fallbackTitle)
            return
        }
        IslandEngine.post {
            val r = IslandEngine.act(app, state, action)
            IslandEngine.onMain {
                if (r == null || r.has("error")) {
                    enqueue(app, fallbackTitle)
                    return@onMain
                }
                LiveStore.saveFromIsland(app, r.getJSONObject("state"), r.getJSONObject("schedule"))
                changed(app)
            }
        }
    }

    private fun enqueue(app: Context, title: String) {
        val value = title.trim().take(120)
        if (value.isEmpty()) return
        val day = LiveStore.dayView(app)?.day ?: LocalDate.now().toString()
        LiveStore.enqueue(app, "add", "n-" + System.currentTimeMillis().toString(36), day, value)
        changed(app)
    }

    private fun changed(app: Context) {
        LiveStore.postCapsule(app)
        LiveStore.arm(app)
        CapsulePlugin.notifyQueueChanged()
    }
}
