package com.oad.quests.capsule

import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject

internal data class IslandSub(val id: String, val title: String, val done: Boolean)

/** How long an undated task has been haunting: [tier] is "calm", "warm" or "hot". */
internal data class IslandHaunt(val age: Int, val tier: String)

/** A note linked to a task; "- [ ]" lines are checklist items. */
internal data class IslandNote(val id: String, val title: String, val body: String)

internal data class IslandTask(
    val id: String,
    val title: String,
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
    val notes: List<IslandNote>,
    val haunt: IslandHaunt?,
    val done: Boolean,
    val overdue: Boolean,
    /** Focus length set on the task (minutes), 0 if none, and its phone mode. */
    val focusMinutes: Int = 0,
    val focusMode: String = "none",
)

/** Plan tomorrow for the panel. [due] once the evening check time has come and it isn't planned yet. */
internal data class IslandPlan(
    val tomorrow: String,
    val label: String,
    val due: Boolean,
    val planned: List<IslandTask>,
    val leftover: List<IslandTask>,
    val haunting: List<IslandTask>,
)

/** The running or paused focus session. [endsAt] null = paused with [pausedLeft] ms left. */
internal data class IslandFocus(
    val taskId: String,
    val title: String,
    val minutes: Int,
    val mode: String,
    val endsAt: Long?,
    val pausedLeft: Long?,
) {
    val paused: Boolean get() = endsAt == null

    companion object {
        fun from(o: JSONObject?): IslandFocus? = o?.let {
            IslandFocus(
                taskId = it.optString("taskId"),
                title = it.optString("title"),
                minutes = it.optInt("minutes"),
                mode = it.optString("mode", "none"),
                endsAt = if (it.isNull("endsAt")) null else it.optLong("endsAt"),
                pausedLeft = if (it.isNull("pausedLeft")) null else it.optLong("pausedLeft"),
            )
        }
    }
}

/** Where the day is, from the day planner: "day", "routine", "winddown" or "sleep". */
internal data class IslandPhase(
    val kind: String,
    val label: String,
    val untilMs: Long?,
    val routineId: String?,
    val stepId: String?,
    val stepTitle: String?,
    val done: Int,
    val total: Int,
) {
    /** Asleep right now (the phase may be a little stale between reloads). */
    fun asleep(now: Long = System.currentTimeMillis()): Boolean = kind == "sleep" && (untilMs == null || now < untilMs)

    companion object {
        private fun str(o: JSONObject, key: String): String? = if (o.isNull(key)) null else o.optString(key).takeIf { it.isNotEmpty() }

        fun from(o: JSONObject?): IslandPhase? = o?.let {
            IslandPhase(
                kind = it.optString("kind", "day"),
                label = it.optString("label"),
                untilMs = if (it.isNull("untilMs") || !it.has("untilMs")) null else it.optLong("untilMs"),
                routineId = str(it, "routineId"),
                stepId = str(it, "stepId"),
                stepTitle = str(it, "stepTitle"),
                done = it.optInt("done"),
                total = it.optInt("total"),
            )
        }
    }
}

/** Today's Disrupt today choice, if any. */
internal data class IslandDisruption(val kind: String, val label: String)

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
internal data class IslandPrefs(
    val alerts: Boolean, val hideFullscreen: Boolean, val hideWhenDone: Boolean,
    val colors: IslandPalette = IslandPalette.DEFAULT,
    /** Hide the island while asleep instead of showing the dim moon. */
    val sleepHidden: Boolean = false,
    /** The day planner is on: the panel offers Disrupt today. */
    val planner: Boolean = false,
) {
    companion object {
        fun from(o: JSONObject?) = IslandPrefs(
            alerts = o?.optBoolean("alerts", true) ?: true,
            hideFullscreen = o?.optBoolean("hideFullscreen", true) ?: true,
            hideWhenDone = o?.optBoolean("hideWhenDone", false) ?: false,
            colors = IslandPalette.from(o?.optJSONObject("colors")),
            sleepHidden = o?.optString("sleepIsland") == "hidden",
            planner = o?.optBoolean("planner", false) ?: false,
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
    val overdue: List<IslandTask>,
    val open: List<IslandTask>,
    val finished: List<IslandTask>,
    val lists: List<IslandList>,
    val upcoming: List<IslandDay>,
    val undated: List<IslandTask>,
    val all: List<IslandTask>,
    val prefs: IslandPrefs,
    val full: Boolean,
    val phase: IslandPhase? = null,
    val disruption: IslandDisruption? = null,
    val dial: IslandDial? = null,
    val haunting: List<IslandTask> = emptyList(),
    /** The engine's pill order (ids); null when the model didn't come from the engine. */
    val queueIds: List<String>? = null,
    val focus: IslandFocus? = null,
    /** "Out till" time for Disrupt today. */
    val outUntil: String = "18:00",
    val plan: IslandPlan? = null,
) {
    /** Can be ticked off now: one-offs any time, repeating tasks only when due today. */
    fun checkable(t: IslandTask): Boolean = !t.done && (t.repeat == null || open.any { it.id == t.id } || overdue.any { it.id == t.id })

    /** Nothing left to do today. */
    val clear: Boolean get() = open.isEmpty() && overdue.isEmpty()

    /** Tasks the pill cycles through, in the engine's order (fallback: today's open ones, then overdue). */
    val queue: List<IslandTask> by lazy {
        val ids = queueIds ?: return@lazy open + overdue
        val byId = (open + overdue + haunting).associateBy { it.id }
        ids.mapNotNull { byId[it] }
    }

    fun find(id: String): IslandTask? = (open + overdue + finished).firstOrNull { it.id == id }

    companion object {
        private fun color(hex: String?): Int = try { Color.parseColor(hex ?: "") } catch (_: Throwable) { 0xFF6B7785.toInt() }

        private fun str(o: JSONObject, key: String): String? = if (o.isNull(key)) null else o.optString(key)

        private fun tasks(arr: JSONArray?, overdue: Boolean): List<IslandTask> {
            if (arr == null) return emptyList()
            return (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }.map { o ->
                val subs = o.optJSONArray("subtasks") ?: JSONArray()
                val notes = o.optJSONArray("notes") ?: JSONArray()
                IslandTask(
                    id = o.optString("id"),
                    title = o.optString("title"),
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
                    notes = (0 until notes.length()).mapNotNull { notes.optJSONObject(it) }
                        .map { IslandNote(it.optString("id"), it.optString("title"), it.optString("body")) },
                    haunt = o.optJSONObject("haunt")?.let { IslandHaunt(it.optInt("age"), it.optString("tier")) },
                    done = o.optBoolean("done"),
                    overdue = overdue,
                    focusMinutes = o.optJSONObject("focus")?.optInt("minutes") ?: 0,
                    focusMode = o.optJSONObject("focus")?.optString("mode", "none") ?: "none",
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
                phase = IslandPhase.from(v.optJSONObject("phase")),
                dial = IslandDial.from(v.optJSONObject("dial")),
                disruption = v.optJSONObject("disruption")?.let { IslandDisruption(it.optString("kind"), it.optString("label")) },
                haunting = tasks(v.optJSONArray("haunting"), false),
                queueIds = v.optJSONArray("queue")?.let { arr -> (0 until arr.length()).map { arr.optString(it) } },
                focus = IslandFocus.from(v.optJSONObject("focus")),
                outUntil = v.optString("outUntil", "18:00"),
                plan = v.optJSONObject("plan")?.let {
                    IslandPlan(
                        tomorrow = it.optString("tomorrow"),
                        label = it.optString("label"),
                        due = it.optBoolean("due"),
                        planned = tasks(it.optJSONArray("planned"), false),
                        leftover = tasks(it.optJSONArray("leftover"), false),
                        haunting = tasks(it.optJSONArray("haunting"), false),
                    )
                },
            )
        }

        fun fromAgenda(view: DayView, dateLabel: String, prefs: IslandPrefs): IslandModel {
            fun shape(t: AgendaTask) = IslandTask(
                t.id, t.title, null, t.listName, t.color, view.day, "Today", t.time, null, null, "", emptyList(), emptyList(), null, t.done, false
            )
            return IslandModel(
                day = view.day,
                dateLabel = dateLabel,
                done = view.doneCount,
                total = view.items.size,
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
        .put("listId", listId ?: JSONObject.NULL)
        .put("date", date ?: JSONObject.NULL)
        .put("time", time ?: JSONObject.NULL)
        .put("repeat", repeat ?: JSONObject.NULL)
        .put("subtasks", JSONArray(subtasks))

    companion object {
        fun of(t: IslandTask) = EditDraft(
            t.id, t.title, t.listId, t.date, t.time, t.repeat?.let { JSONObject(it.toString()) },
            t.repeatLabel.takeIf { it.isNotEmpty() }, t.subtasks.map { it.title }.toMutableList()
        )
    }
}
