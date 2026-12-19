package com.oad.quests.capsule

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.javascriptengine.JavaScriptIsolate
import androidx.javascriptengine.JavaScriptSandbox
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Runs the app's own engine (assets/island-engine.js, built from src/island) in a JavaScript sandbox,
 * so the island completes, adds, edits and rolls days over by exactly the app's rules.
 *
 * Everything runs on one background thread. When the sandbox isn't available (old WebView), or its
 * clock disagrees with the phone's time zone, [ready] stays false and the island falls back to the
 * notification queue, as in 1.1.
 */
internal object IslandEngine {
    private const val ASSET = "island-engine.js"
    private const val TIMEOUT_S = 8L

    private val worker = Executors.newSingleThreadExecutor { r -> Thread(r, "quests-island-engine").apply { isDaemon = true } }
    private val main = Handler(Looper.getMainLooper())

    private var sandbox: JavaScriptSandbox? = null
    private var isolate: JavaScriptIsolate? = null

    /** null = not tried yet. */
    @Volatile
    private var usable: Boolean? = null

    val ready: Boolean get() = usable == true

    /** Run [block] on the engine thread. */
    fun post(block: () -> Unit) {
        worker.execute {
            try { block() } catch (_: Throwable) { }
        }
    }

    fun onMain(block: () -> Unit) { main.post(block) }

    /**
     * Calls QuestsIsland.call(request) and returns the parsed reply, or null if the engine can't run.
     * Engine thread only.
     */
    fun call(context: Context, request: JSONObject): JSONObject? {
        if (!start(context)) return null
        for (attempt in 0..1) {
            try {
                val iso = isolate ?: return null
                val script = "QuestsIsland.call(" + JSONObject.quote(request.toString()) + ")"
                val raw = iso.evaluateJavaScriptAsync(script).get(TIMEOUT_S, TimeUnit.SECONDS)
                return JSONObject(raw)
            } catch (_: Throwable) {
                // The sandbox process can be killed at any time; start a fresh one once.
                shutdown()
                if (attempt == 0 && !start(context)) return null
            }
        }
        return null
    }

    fun view(context: Context, state: String, now: Long = System.currentTimeMillis(), cursor: Int = 0, events: JSONArray? = null): JSONObject? =
        call(context, JSONObject().put("fn", "view").put("state", JSONObject(state)).put("now", now).put("cursor", cursor).put("events", events ?: JSONArray()))
            ?.takeIf { !it.has("error") }

    fun parse(context: Context, text: String, state: String, now: Long = System.currentTimeMillis()): JSONObject? =
        call(context, JSONObject().put("fn", "parse").put("text", text).put("state", JSONObject(state)).put("now", now))
            ?.takeIf { !it.has("error") || it.has("title") }

    /** { sleep: { from, to, suggest: { date, time } } | null } for a task at [date] [time]. */
    fun conflict(context: Context, state: String, date: String, time: String): JSONObject? =
        call(context, JSONObject().put("fn", "conflict").put("state", JSONObject(state)).put("date", date).put("time", time))
            ?.takeIf { it.has("sleep") }

    /** { state, schedule, message?, error? } */
    fun act(context: Context, state: String, action: JSONObject, now: Long = System.currentTimeMillis()): JSONObject? =
        call(context, JSONObject().put("fn", "act").put("state", JSONObject(state)).put("now", now).put("action", action))
            ?.takeIf { it.has("state") }

    private fun start(context: Context): Boolean {
        if (usable == false) return false
        if (isolate != null) return true
        return try {
            if (!JavaScriptSandbox.isSupported()) { usable = false; return false }
            val app = context.applicationContext
            val code = app.assets.open(ASSET).bufferedReader().use { it.readText() }
            val sb = JavaScriptSandbox.createConnectedInstanceAsync(app).get(TIMEOUT_S, TimeUnit.SECONDS)
            val iso = sb.createIsolate()
            iso.evaluateJavaScriptAsync(code).get(TIMEOUT_S, TimeUnit.SECONDS)
            sandbox = sb
            isolate = iso
            if (usable == null) {
                usable = clockAgrees()
                if (usable == false) shutdown()
            }
            usable == true
        } catch (_: Throwable) {
            shutdown()
            // A missing asset or unsupported WebView won't fix itself; a crash might.
            if (usable == null) usable = false
            false
        }
    }

    /** The engine works in local time: make sure the sandbox's zone matches the phone's for this year. */
    private fun clockAgrees(): Boolean {
        val iso = isolate ?: return false
        val cal = Calendar.getInstance()
        val probes = mutableListOf(System.currentTimeMillis())
        for (month in listOf(Calendar.JANUARY, Calendar.JULY)) {
            cal.set(cal.get(Calendar.YEAR), month, 1, 12, 0, 0)
            probes.add(cal.timeInMillis)
        }
        val req = JSONObject().put("fn", "tz").put("probes", JSONArray(probes))
        return try {
            val raw = iso.evaluateJavaScriptAsync("QuestsIsland.call(" + JSONObject.quote(req.toString()) + ")").get(TIMEOUT_S, TimeUnit.SECONDS)
            val got = JSONArray(raw)
            val zone = TimeZone.getDefault()
            probes.indices.all { i -> got.optInt(i, Int.MIN_VALUE) == -zone.getOffset(probes[i]) / 60_000 }
        } catch (_: Throwable) {
            false
        }
    }

    /** The phone's time zone changed: check the sandbox again on next use. Engine thread. */
    fun reset() {
        shutdown()
        usable = null
    }

    private fun shutdown() {
        try { isolate?.close() } catch (_: Throwable) { }
        try { sandbox?.close() } catch (_: Throwable) { }
        isolate = null
        sandbox = null
    }
}
