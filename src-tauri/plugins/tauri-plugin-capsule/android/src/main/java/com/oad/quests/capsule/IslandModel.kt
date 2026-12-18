package com.oad.quests.capsule

import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject

internal data class IslandSub(val id: String, val title: String, val done: Boolean)

internal data class IslandTask(
    val id: String,
    val title: String,
    val notes: String,
    val listId: String?,
    val listName: String,
    val color: Int,
    val date: String?,
    val dateLabel: String,
    val time: String?,
    /** When it is due on the day shown, for the countdown. */
    val dueAt: Long?,
    val repeat: JSONObject?,
    val repeatLabel: String,
    val subtasks: List<IslandSub>,
    val done: Boolean,
    val overdue: Boolean,
)

internal data class IslandList(val id: String, val name: String, val color: Int, val count: Int)

internal data class IslandDay(val day: String, val label: String, val tasks: List<IslandTask>)

/** The island's colours, from the app's palette. Defaults are the Quests palette. */
internal data class IslandPalette(
    val panel: Int, val raised: Int, val text: Int, val muted: Int,
    val accent: Int, val success: Int, val late: Int, val tint: Int,
) {
    companion object {
        val DEFAULT = IslandPalette(
            0xFF112940.toInt(), 0xFF1B3350.toInt(), 0xFFF4EEE1.toInt(), 0xFFD3C8B2.toInt(),
            0xFF8EB8FF.toInt(), 0xFF8FD18F.toInt(), 0xFFFFA494.toInt(), 0xFF285DCB.toInt(),
        )

        fun from(o: JSONObject?): IslandPalette {
            if (o == null) return DEFAULT
            fun c(key: String, fallback: Int): Int = try { Color.parseColor(o.optString(key)) } catch (_: Throwable) { fallback }
            val d = DEFAULT
            return IslandPalette(
                c("panel", d.panel), c("raised", d.raised), c("text", d.text), c("muted", d.muted),
                c("accent", d.accent), c("success", d.success), c("late", d.late), c("tint", d.tint),
            )
        }
    }
}

/** The island's own settings, from the app. */
internal data class IslandPrefs(val alerts: Boolean, val hideFullscreen: Boolean, val hideWhenDone: Boolean, val bubble: Boolean, val colors: IslandPalette = IslandPalette.DEFAULT) {
    companion object {
        fun from(o: JSONObject?) = IslandPrefs(
            alerts = o?.optBoolean("alerts", true) ?: true,
            hideFullscreen = o?.optBoolean("hideFullscreen", true) ?: true,
            hideWhenDone = o?.optBoolean("hideWhenDone", false) ?: false,
            bubble = o?.optString("style") == "bubble",
            colors = IslandPalette.from(o?.optJSONObject("colors")),
        )
    }
}

/**
 * What the island shows. [full] means it came from the engine, so editing works; otherwise it was
 * read from the capsule's agenda (old WebView, or the app hasn't synced its state yet).
 */
internal data class IslandModel(
    val day: String,
    val dateLabel: String,
    val done: Int,
    val total: Int,
    val streak: Int,
    val overdue: List<IslandTask>,
    val open: List<IslandTask>,
    val finished: List<IslandTask>,
    val lists: List<IslandList>,
    val upcoming: List<IslandDay>,
    val undated: List<IslandTask>,
    val all: List<IslandTask>,
    val prefs: IslandPrefs,
    val full: Boolean,
) {
    /** Can be ticked off now: one-offs any time, repeating tasks only when due today. */
    fun checkable(t: IslandTask): Boolean = !t.done && (t.repeat == null || open.any { it.id == t.id } || overdue.any { it.id == t.id })

    /** Nothing left to do today. */
    val clear: Boolean get() = open.isEmpty() && overdue.isEmpty()

    /** Tasks the pill cycles through: today's open ones, then overdue. */
    val queue: List<IslandTask> get() = open + overdue

    fun current(cursor: Int): IslandTask? = queue.takeIf { it.isNotEmpty() }?.let { it[Math.floorMod(cursor, it.size)] }

    fun find(id: String): IslandTask? = (open + overdue + finished).firstOrNull { it.id == id }

    companion object {
        private fun color(hex: String?): Int = try { Color.parseColor(hex ?: "") } catch (_: Throwable) { 0xFF6B7785.toInt() }

        private fun str(o: JSONObject, key: String): String? = if (o.isNull(key)) null else o.optString(key)

        private fun tasks(arr: JSONArray?, overdue: Boolean): List<IslandTask> {
            if (arr == null) return emptyList()
            return (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }.map { o ->
                val subs = o.optJSONArray("subtasks") ?: JSONArray()
                IslandTask(
                    id = o.optString("id"),
                    title = o.optString("title"),
                    notes = o.optString("notes"),
                    listId = str(o, "listId"),
                    listName = o.optString("listName"),
                    color = color(o.optString("color")),
                    date = str(o, "date"),
                    dateLabel = o.optString("dateLabel"),
                    time = str(o, "time"),
                    dueAt = if (o.isNull("dueAt") || !o.has("dueAt")) null else o.optLong("dueAt"),
                    repeat = o.optJSONObject("repeat"),
                    repeatLabel = o.optString("repeatLabel"),
                    subtasks = (0 until subs.length()).mapNotNull { subs.optJSONObject(it) }
                        .map { IslandSub(it.optString("id"), it.optString("title"), it.optBoolean("done")) },
                    done = o.optBoolean("done"),
                    overdue = overdue,
                )
            }
        }

        fun fromEngine(v: JSONObject): IslandModel {
            val p = v.optJSONObject("progress") ?: JSONObject()
            val lists = v.optJSONArray("lists") ?: JSONArray()
            return IslandModel(
                day = v.optString("day"),
                dateLabel = v.optString("dateLabel"),
                done = p.optInt("done"),
                total = p.optInt("total"),
                streak = v.optInt("streak"),
                overdue = tasks(v.optJSONArray("overdue"), true),
                open = tasks(v.optJSONArray("open"), false),
                finished = tasks(v.optJSONArray("done"), false),
                lists = (0 until lists.length()).mapNotNull { lists.optJSONObject(it) }
                    .map { IslandList(it.optString("id"), it.optString("name"), color(it.optString("color")), it.optInt("count")) },
                upcoming = (v.optJSONArray("upcoming") ?: JSONArray()).let { arr ->
                    (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        .map { IslandDay(it.optString("day"), it.optString("label"), tasks(it.optJSONArray("tasks"), false)) }
                },
                undated = tasks(v.optJSONArray("undated"), false),
                all = tasks(v.optJSONArray("all"), false),
                prefs = IslandPrefs.from(v.optJSONObject("settings")),
                full = true,
            )
        }

        fun fromAgenda(view: DayView, streak: Int, dateLabel: String, prefs: IslandPrefs): IslandModel {
            fun shape(t: AgendaTask) = IslandTask(
                t.id, t.title, "", null, t.listName, t.color, view.day, "Today", t.time, null, null, "", emptyList(), t.done, false
            )
            return IslandModel(
                day = view.day,
                dateLabel = dateLabel,
                done = view.doneCount,
                total = view.items.size,
                streak = streak,
                overdue = emptyList(),
                open = view.open.map(::shape),
                finished = view.items.filter { it.done }.map(::shape),
                lists = emptyList(),
                upcoming = emptyList(),
                undated = emptyList(),
                all = emptyList(),
                prefs = prefs,
                full = false,
            )
        }
    }
}

/** The task being edited in the island. id null = new task. */
internal class EditDraft(
    val id: String?,
    var title: String,
    var notes: String,
    var listId: String?,
    var date: String?,
    var time: String?,
    var repeat: JSONObject?,
    /** Label for a repeat the presets don't cover, kept as-is unless changed. */
    val customRepeatLabel: String?,
    val subtasks: MutableList<String>,
) {
    var deleteArmed = false

    fun payload(): JSONObject = JSONObject()
        .put("id", id ?: JSONObject.NULL)
        .put("title", title)
        .put("notes", notes)
        .put("listId", listId ?: JSONObject.NULL)
        .put("date", date ?: JSONObject.NULL)
        .put("time", time ?: JSONObject.NULL)
        .put("repeat", repeat ?: JSONObject.NULL)
        .put("subtasks", JSONArray(subtasks))

    companion object {
        fun of(t: IslandTask) = EditDraft(
            t.id, t.title, t.notes, t.listId, t.date, t.time, t.repeat?.let { JSONObject(it.toString()) },
            t.repeatLabel.takeIf { it.isNotEmpty() }, t.subtasks.map { it.title }.toMutableList()
        )

        fun blank(day: String) = EditDraft(null, "", "", null, day, null, null, null, mutableListOf())
    }
}
