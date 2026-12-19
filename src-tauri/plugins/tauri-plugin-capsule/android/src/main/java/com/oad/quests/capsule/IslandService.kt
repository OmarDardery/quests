package com.oad.quests.capsule

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.text.Editable
import android.text.InputType
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextUtils
import android.text.TextWatcher
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.Chronometer
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.view.ViewCompat
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.text.SimpleDateFormat
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.TemporalAdjusters
import java.util.Date
import java.util.Locale
import kotlin.math.abs

/**
 * The floating island: a pill under the status bar, drawn over other apps.
 *
 *  - Pill: tap or swipe down to open, swipe right to finish the task it shows, left for the next one,
 *    up to hide for an hour, long-press to hide for the day.
 *  - Panel: today with overdue, check-off, subtasks, quick add with live chips, undo.
 *  - Editor: everything about a task (title, date, time, repeat, list, subtasks, delete).
 *
 * Edits run through the app's own engine ([IslandEngine]) on the island's copy of the state, which
 * the app takes back when it next opens. Without the engine the island falls back to 1.1 behaviour:
 * done and add go through the notification queue.
 */
class IslandService : Service() {

    companion object {
        @Volatile
        private var instance: WeakReference<IslandService>? = null

        @Volatile
        private var appVisible = false

        /** The Live Update's panel activity, when open: the island draws its panel into it. */
        @Volatile
        private var host: WeakReference<PanelActivity>? = null

        /** "plan": open the panel on Plan tomorrow (the Live Update's Plan button, the evening check). */
        @Volatile
        private var pendingOpen: String? = null

        fun attachHost(activity: PanelActivity) {
            host = WeakReference(activity)
            pendingOpen = activity.intent?.getStringExtra(LiveStore.EXTRA_OPEN)
            val svc = instance?.get()
            if (svc == null) {
                try {
                    ContextCompat.startForegroundService(activity, Intent(activity, IslandService::class.java))
                } catch (_: Throwable) {
                    activity.close()
                }
                return
            }
            Handler(Looper.getMainLooper()).post { svc.showInHost() }
        }

        fun detachHost(activity: PanelActivity) {
            if (host?.get() === activity) host = null
            instance?.get()?.let { svc -> Handler(Looper.getMainLooper()).post { svc.hostGone() } }
        }

        private const val HOUR = 60L * 60 * 1000
        private const val NOTE_LINES = 12
        private const val DEFAULT_FOCUS_MIN = 25
        private val FOCUS_MODE_LABELS = mapOf(
            "dnd" to "Do Not Disturb", "study" to "Study", "work" to "Work", "workout" to "Workout", "drive" to "Driving",
        )
        private val CHECK_LINE = Regex("""^- \[( |x|X)\] ?(.*)$""")
        private const val SNACK_MS = 5000L
        /** Bubble (46 dp) plus its 6 dp margin on each side. */
        private const val BUBBLE_BOX = 58f

        val running: Boolean get() = instance?.get() != null

        fun canDraw(context: Context): Boolean = Settings.canDrawOverlays(context)

        /** Start, stop or refresh the island to match settings. Safe from any thread. */
        fun sync(context: Context) {
            val app = context.applicationContext
            val want = (LiveStore.islandEnabled(app) && canDraw(app) && LiveStore.load(app) != null) || host?.get() != null
            val svc = instance?.get()
            when {
                want && svc == null -> try {
                    ContextCompat.startForegroundService(app, Intent(app, IslandService::class.java))
                } catch (_: Throwable) {
                    // Not allowed from the background right now; the watchdog or the app retries.
                }
                !want && svc != null -> svc.stopSelf()
                else -> svc?.postRefresh()
            }
        }

        /**
         * A reminder (or end-of-day nudge) is due: show it as an island alert if the island can,
         * and return true; false means post the notification instead.
         */
        fun showAlert(notice: JSONObject, body: String): Boolean {
            val svc = instance?.get() ?: return false
            if (!svc.canAlert()) return false
            Handler(Looper.getMainLooper()).post { svc.alert(notice, body) }
            return true
        }

        /** The island's current model, if it's running (read-only use from other threads). */
        internal fun snapshot(): IslandModel? = instance?.get()?.model

        /** Open the island's panel (Quick Settings tile). False when the island isn't running. */
        fun openPanel(): Boolean {
            val svc = instance?.get() ?: return false
            if (!canDraw(svc)) return false
            Handler(Looper.getMainLooper()).post { svc.openFromOutside() }
            return true
        }

        /** Add a task from speech or a share, through the island when it runs. */
        fun addText(text: String): Boolean {
            val svc = instance?.get() ?: return false
            Handler(Looper.getMainLooper()).post { svc.addFromOutside(text) }
            return true
        }

        /** The Quests app is on screen: hide the island so it doesn't cover the app's own header. */
        fun setAppVisible(visible: Boolean) {
            appVisible = visible
            instance?.get()?.postRefresh()
        }
    }

    private enum class Mode { PILL, PANEL, EDITOR, ALERT }
    private enum class Tab(val label: String) { TODAY("Today"), UPCOMING("Upcoming"), LISTS("Lists"), SEARCH("Search"), PLAN("Plan tomorrow") }

    /** Views reached from the header or a card, not from the tab bar. */
    private val Tab.inBar: Boolean get() = this != Tab.SEARCH && this != Tab.PLAN

    private fun isOpen(m: Mode) = m == Mode.PANEL || m == Mode.EDITOR

    // ---- Colours: the app's palette, dark-surfaced in both themes -----------------------------
    private val palette: IslandPalette get() = model?.prefs?.colors ?: LiveStore.islandPrefs(this).colors
    private val navy: Int get() = palette.panel
    private val navyRaised: Int get() = palette.raised
    private val cream: Int get() = palette.text
    private val creamMuted: Int get() = palette.muted
    private val accent: Int get() = palette.accent
    private val success: Int get() = palette.success
    private val late: Int get() = palette.late

    /** Haunt tier colour: hot in the late colour, warm amber, calm muted. */
    private fun hauntColor(h: IslandHaunt): Int = when (h.tier) {
        "hot" -> late
        "warm" -> 0xFFFFC46B.toInt()
        else -> creamMuted
    }

    private val main = Handler(Looper.getMainLooper())
    private lateinit var wm: WindowManager
    private var alive = false
    private var root: IslandRoot? = null
    private var mode = Mode.PILL
    @Volatile
    private var model: IslandModel? = null

    private var busy = false
    private var pendingRender = false
    private var showDone = false

    // Quick add
    private var draft = ""
    private var chips: JSONObject? = null
    private var parseSeq = 0

    // Undo + message
    private var undoState: String? = null
    private var snack: String? = null
    private val clearSnack = Runnable { snack = null; undoState = null; refreshSnack() }

    // Editor
    private var editor: EditDraft? = null

    // Browsing
    private var tab = Tab.TODAY
    private var selectedList: String? = null
    private var query = ""

    // Alerts and the bubble's refresh
    private var alertNotice: JSONObject? = null
    private var alertBody = ""
    private val endAlert = Runnable { if (mode == Mode.ALERT) switchMode(Mode.PILL) }
    private val tick = Runnable { if (mode == Mode.PILL) render() }
    /** Reload through the engine when the day planner's phase ends (wake, wind-down, bed). */
    private val phaseReload = Runnable { load() }
    private var disruptOpen = false
    /** The task whose long-press actions are showing. */
    private var actionsFor: String? = null
    private var sleepSeq = 0

    // Full-screen detection
    private var probe: View? = null
    private var fullscreen = false

    // Live panel views, updated in place so typing isn't interrupted.
    private var panelRing: RingView? = null
    private var panelDial: DialView? = null
    private var panelTitle: TextView? = null
    private var panelSub: TextView? = null
    private var panelList: LinearLayout? = null
    private var panelSnack: LinearLayout? = null
    private var panelChips: LinearLayout? = null
    private var panelTabs: LinearLayout? = null
    private var panelSearch: View? = null
    private var panelSearchIcon: View? = null
    private var panelAdd: View? = null
    private var editorMsg: TextView? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        alive = true
        instance = WeakReference(this)
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        val n = LiveStore.foregroundNotification(this)
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, n)
        }
        addProbe()
        postRefresh()
        // The foreground notification above is the plain capsule: put the engine's Live Update back.
        LiveStore.postCapsule(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        postRefresh()
        return START_STICKY
    }

    override fun onDestroy() {
        alive = false
        instance = null
        main.removeCallbacksAndMessages(null)
        removeWindow()
        removeProbe()
        // Keep the capsule notification (if enabled) after the island goes away.
        stopForeground(STOP_FOREGROUND_DETACH)
        LiveStore.postCapsule(this)
        super.onDestroy()
    }

    fun postRefresh() {
        main.post { load() }
    }

    // ---- Loading -----------------------------------------------------------------------------

    /** Rebuilds the model: through the engine when the app has shared its state, else from the agenda. */
    private fun load() {
        if (!alive) return
        if (LiveStore.islandState(this) == null) {
            model = agendaModel()
            render()
            return
        }
        val ctx = this
        IslandEngine.post {
            val consumed = consumeQueue()
            val v = LiveStore.islandState(ctx)?.let { IslandEngine.view(ctx, it) }
            IslandEngine.onMain {
                if (!alive) return@onMain
                model = v?.let { IslandModel.fromEngine(it) } ?: agendaModel()
                schedulePhase()
                render()
                if (consumed) changed()
            }
        }
    }

    private fun schedulePhase() {
        main.removeCallbacks(phaseReload)
        val until = model?.phase?.untilMs ?: return
        main.postDelayed(phaseReload, (until - System.currentTimeMillis()).coerceAtLeast(0L) + 1000L)
    }

    private fun agendaModel(): IslandModel? {
        val view = LiveStore.dayView(this) ?: return null
        val label = SimpleDateFormat("EEEE, MMM d", Locale.getDefault()).format(Date())
        return IslandModel.fromAgenda(view, label, LiveStore.islandPrefs(this))
    }

    /** Engine thread: fold Done/Add taps from notifications into the island's state. */
    private fun consumeQueue(): Boolean {
        if (appVisible) return false // the app drains them itself
        val q = LiveStore.peekQueue(this)
        if (q.length() == 0) return false
        val state = LiveStore.islandState(this) ?: return false
        val r = IslandEngine.act(this, state, JSONObject().put("type", "queue").put("queue", q)) ?: return false
        if (r.has("error")) return false
        LiveStore.commitConsumed(this, q, r.getJSONObject("state"), r.getJSONObject("schedule"))
        return true
    }

    // ---- Actions -----------------------------------------------------------------------------

    /** Runs an engine action on the island's state. [undoable] keeps the previous state for 5 seconds. */
    private fun perform(action: JSONObject, undoable: Boolean = false, onSuccess: (() -> Unit)? = null) {
        if (model?.full != true) {
            fallback(action)
            return
        }
        val ctx = this
        IslandEngine.post {
            val state = LiveStore.islandState(ctx)
            val r = state?.let { IslandEngine.act(ctx, it, action) }
            IslandEngine.onMain {
                if (!alive) return@onMain
                if (r == null) {
                    fallback(action)
                    return@onMain
                }
                if (r.has("error")) {
                    root?.let { Haptics.perform(it, "error") }
                    showSnack(r.optString("error"), withUndo = false)
                    return@onMain
                }
                LiveStore.saveFromIsland(ctx, r.getJSONObject("state"), r.getJSONObject("schedule"))
                undoState = if (undoable) state else null
                val msg = r.optString("message")
                if (msg.isNotEmpty()) showSnack(msg, undoable)
                onSuccess?.invoke()
                changed()
            }
        }
    }

    /** Without the engine: done and add go through the notification queue, the rest opens the app. */
    private fun fallback(action: JSONObject) {
        val day = model?.day ?: LiveStore.dayView(this)?.day ?: return
        when (action.optString("type")) {
            "complete" -> {
                val id = action.optString("id")
                if (!LiveStore.isDone(this, id, day)) LiveStore.enqueue(this, "done", id, day, "")
            }
            "add" -> {
                val value = action.optString("text").trim()
                if (value.isNotEmpty()) LiveStore.enqueue(this, "add", "n-" + System.currentTimeMillis().toString(36), day, value.take(120))
            }
            else -> {
                openApp()
                return
            }
        }
        changed()
    }

    private fun undo() {
        val prev = undoState ?: return
        undoState = null
        snack = null
        main.removeCallbacks(clearSnack)
        root?.let { Haptics.perform(it, "light") }
        val ctx = this
        IslandEngine.post {
            val r = IslandEngine.act(ctx, prev, JSONObject().put("type", "refresh"))
            IslandEngine.onMain {
                if (!alive || r == null || r.has("error")) return@onMain
                LiveStore.saveFromIsland(ctx, r.getJSONObject("state"), r.getJSONObject("schedule"))
                changed()
            }
        }
        refreshSnack()
    }

    private fun changed() {
        LiveStore.postCapsule(this)
        LiveStore.arm(this)
        CapsulePlugin.notifyQueueChanged()
    }

    private fun showSnack(message: String, withUndo: Boolean) {
        snack = message
        if (!withUndo) undoState = null
        main.removeCallbacks(clearSnack)
        main.postDelayed(clearSnack, SNACK_MS)
        refreshSnack()
    }

    private fun refreshSnack() {
        when (mode) {
            Mode.PILL -> render()
            Mode.ALERT -> Unit
            Mode.PANEL -> fillSnack()
            Mode.EDITOR -> editorMsg?.let {
                it.text = snack.orEmpty()
                it.visibility = if (snack == null) View.GONE else View.VISIBLE
            }
        }
    }

    private fun openApp(open: String? = null) {
        val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        if (open != null) launch.putExtra(LiveStore.EXTRA_OPEN, open)
        root?.let { hideKeyboard(it) }
        try { startActivity(launch) } catch (_: Throwable) { }
        if (hosted) closeHost() else switchMode(Mode.PILL)
    }

    // ---- Window ------------------------------------------------------------------------------

    private fun dp(v: Float): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        return if (id > 0) resources.getDimensionPixelSize(id) else dp(24f)
    }

    private val bubbleMode: Boolean get() = mode == Mode.PILL

    private fun bubbleX(right: Boolean): Int = if (right) resources.displayMetrics.widthPixels - dp(BUBBLE_BOX) else 0

    private fun bubbleY(y: Int): Int {
        val h = resources.displayMetrics.heightPixels
        val want = if (y < 0) (h * 0.3f).toInt() else y
        return want.coerceIn(statusBarHeight(), (h - dp(BUBBLE_BOX) - dp(48f)).coerceAtLeast(statusBarHeight()))
    }

    private fun params(open: Boolean): WindowManager.LayoutParams {
        if (!open && bubbleMode) {
            return WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.START
                x = bubbleX(LiveStore.bubbleRight(this@IslandService))
                y = bubbleY(LiveStore.bubbleY(this@IslandService))
                title = "Quests island"
            }
        }
        var flags = WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
        flags = if (open) {
            flags or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or WindowManager.LayoutParams.FLAG_DIM_BEHIND
        } else {
            flags or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        return WindowManager.LayoutParams(
            if (open) WindowManager.LayoutParams.MATCH_PARENT else WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, flags, PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = statusBarHeight() + dp(2f)
            dimAmount = 0.28f
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING or WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
            title = "Quests island"
        }
    }

    /** The panel activity, if the panel is shown there instead of over other apps. */
    private val hostActivity: PanelActivity? get() = host?.get()?.takeIf { !it.isFinishing && !it.isDestroyed }
    private var hosted = false

    /** Open the panel in the panel activity (Live Update tap, Quick Settings tile). */
    private fun showInHost() {
        if (!alive || hostActivity == null) return
        if (!hosted) removeWindow()
        showDone = false
        tab = Tab.TODAY
        selectedList = null
        alertNotice = null
        main.removeCallbacks(endAlert)
        mode = Mode.PANEL
        root?.removeAllViews()
        clearPanelRefs()
        if (model == null) postRefresh() else render()
        actionsFor = null
        root?.getChildAt(0)?.let { panel ->
            panel.alpha = 0f
            panel.post {
                panel.translationY = panel.height.toFloat()
                panel.alpha = 1f
                panel.animate().translationY(0f).setInterpolator(DecelerateInterpolator(2.2f)).setDuration(300).start()
            }
        }
    }

    /** The panel activity closed: back to the bubble, or stop. */
    private fun hostGone() {
        if (!hosted) return
        root = null
        hosted = false
        clearPanelRefs()
        mode = Mode.PILL
        editor = null
        if (LiveStore.islandEnabled(this)) render() else stopSelf()
    }

    private fun closeHost() {
        root?.let { hideKeyboard(it) }
        hostActivity?.close()
    }

    private fun ensureWindow(): IslandRoot? {
        root?.let { return it }
        hostActivity?.let { a ->
            val r = IslandRoot(this)
            a.container.addView(r, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM))
            root = r
            hosted = true
            return r
        }
        val r = IslandRoot(this)
        try {
            wm.addView(r, params(isOpen(mode)))
        } catch (_: Throwable) {
            // Permission revoked between checks.
            stopSelf()
            return null
        }
        root = r
        return r
    }

    private fun removeWindow() {
        root?.let { r ->
            hideKeyboard(r)
            if (hosted) (r.parent as? ViewGroup)?.removeView(r)
            else try { wm.removeViewImmediate(r) } catch (_: Throwable) { }
        }
        root = null
        hosted = false
        clearPanelRefs()
    }

    /** Move the window when the mode changes where it sits (bubble on the edge, alert at the top). */
    private fun syncParams(r: View) {
        if (hosted) return
        val cur = r.layoutParams as? WindowManager.LayoutParams ?: return
        val want = params(isOpen(mode))
        if (cur.gravity != want.gravity || cur.x != want.x || cur.y != want.y || cur.width != want.width || cur.flags != want.flags) {
            try { wm.updateViewLayout(r, want) } catch (_: Throwable) { }
        }
    }

    private fun setWindowOpen(open: Boolean) {
        if (hosted) return
        val r = root ?: return
        try { wm.updateViewLayout(r, params(open)) } catch (_: Throwable) { }
    }

    private fun clearPanelRefs() {
        panelRing = null
        panelDial = null
        panelTitle = null
        panelSub = null
        panelList = null
        panelSnack = null
        panelChips = null
        panelTabs = null
        panelSearch = null
        panelSearchIcon = null
        panelAdd = null
        picker = null
        editorMsg = null
    }

    private fun hideKeyboard(v: View) {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(v.windowToken, 0)
    }

    private fun showKeyboard(v: View) {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.showSoftInput(v, InputMethodManager.SHOW_IMPLICIT)
    }

    // ---- Rendering ---------------------------------------------------------------------------

    private fun render() {
        if (!alive) return
        if (busy) {
            pendingRender = true
            return
        }
        pendingRender = false
        val m = model
        val now = System.currentTimeMillis()
        main.removeCallbacks(tick)
        // The handler doesn't run in deep sleep: catch up if the phase ended meanwhile.
        if (m?.full == true && m.phase?.untilMs?.let { now >= it } == true) {
            main.removeCallbacks(phaseReload)
            main.post(phaseReload)
        }
        val asleep = m?.phase?.asleep(now) == true
        val hidden = m != null && mode == Mode.PILL && (
            (asleep && m.prefs.sleepHidden) ||
            LiveStore.islandHiddenDay(this) == m.day ||
                LiveStore.islandHiddenUntil(this) > now ||
                (m.prefs.hideFullscreen && fullscreen) ||
                (m.prefs.hideWhenDone && m.clear && snack == null)
            )
        val hosting = hostActivity != null
        if (!hosting && (appVisible || m == null || hidden || !canDraw(this))) {
            mode = Mode.PILL
            editor = null
            removeWindow()
            return
        }
        if (m == null) return
        if (hosting && !isOpen(mode)) mode = Mode.PANEL
        val r = ensureWindow() ?: return
        syncParams(r)
        when (mode) {
            Mode.PILL -> {
                r.removeAllViews()
                clearPanelRefs()
                r.addView(buildBubble(m).apply { if (asleep) alpha = 0.55f })
                scheduleTick(m)
            }
            Mode.ALERT -> if (r.childCount == 0) {
                val n = alertNotice
                if (n != null) r.addView(buildAlert(n, m)) else switchMode(Mode.PILL)
            }
            Mode.PANEL -> if (panelList == null || r.childCount == 0) {
                r.removeAllViews()
                clearPanelRefs()
                r.addView(buildPanel(m))
            } else {
                fillPanel(m)
            }
            Mode.EDITOR -> if (r.childCount == 0) {
                val d = editor
                if (d != null) r.addView(buildEditor(d, m)) else switchMode(Mode.PANEL)
            }
        }
    }

    private fun finishBusy() {
        busy = false
        if (pendingRender) render()
    }

    /** Swap what the island shows, with a short fade for panel and editor. */
    private fun switchMode(to: Mode) {
        val r = root
        if (to == mode && r != null && r.childCount > 0) return
        val wasOpen = isOpen(mode)
        mode = to
        if (to != Mode.EDITOR) editor = null
        if (to != Mode.ALERT) {
            alertNotice = null
            main.removeCallbacks(endAlert)
        }
        r?.let {
            hideKeyboard(it)
            it.removeAllViews()
        }
        clearPanelRefs()
        if (wasOpen != isOpen(to)) setWindowOpen(isOpen(to))
        render()
        if (isOpen(to)) root?.getChildAt(0)?.let { v ->
            v.alpha = 0f
            v.translationY = dp(6f).toFloat()
            v.animate().alpha(1f).translationY(0f).setDuration(180).setInterpolator(DecelerateInterpolator()).start()
        }
    }

    private fun expand() {
        if (isOpen(mode)) return
        val r = root ?: return
        Haptics.perform(r, "light")
        showDone = false
        tab = Tab.TODAY
        selectedList = null
        actionsFor = null
        alertNotice = null
        main.removeCallbacks(endAlert)
        mode = Mode.PANEL
        r.removeAllViews()
        clearPanelRefs()
        setWindowOpen(true)
        render()
        val panel = r.getChildAt(0) ?: return
        panel.pivotY = 0f
        panel.post {
            panel.pivotX = panel.width / 2f
            panel.scaleX = 0.35f
            panel.scaleY = 0.12f
            panel.alpha = 0f
            panel.animate().scaleX(1f).scaleY(1f).alpha(1f)
                .setInterpolator(OvershootInterpolator(0.7f)).setDuration(420).start()
        }
    }

    private fun collapse() {
        if (!isOpen(mode)) return
        if (hosted) {
            dismissSheet()
            return
        }
        val r = root ?: return
        hideKeyboard(r)
        val panel = r.getChildAt(0)
        busy = true
        val finish = {
            busy = false
            mode = Mode.PILL
            editor = null
            r.removeAllViews()
            clearPanelRefs()
            setWindowOpen(false)
            render()
            root?.getChildAt(0)?.let { pill ->
                pill.scaleX = 0.85f
                pill.scaleY = 0.85f
                pill.animate().scaleX(1f).scaleY(1f).setInterpolator(OvershootInterpolator(2f)).setDuration(260).start()
            }
        }
        if (panel == null) {
            finish()
            return
        }
        panel.pivotY = 0f
        panel.pivotX = panel.width / 2f
        panel.animate().scaleX(0.35f).scaleY(0.12f).alpha(0f)
            .setInterpolator(AccelerateInterpolator(1.4f)).setDuration(200)
            .setListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    panel.animate().setListener(null)
                    finish()
                }
            }).start()
    }


    private fun hideForToday(day: String) {
        LiveStore.setIslandHiddenDay(this, day)
        Toast.makeText(this, "Bubble hidden for today. Open Quests to bring it back.", Toast.LENGTH_LONG).show()
        render()
    }

    // ---- From outside (tile, voice, share) ---------------------------------------------------

    /** Show the panel even when the pill is hidden (swiped away, full screen, bubble). */
    private fun openFromOutside() {
        if (!alive || isOpen(mode)) return
        val r = root
        if (r != null && r.childCount > 0) {
            expand()
            return
        }
        showDone = false
        tab = Tab.TODAY
        selectedList = null
        alertNotice = null
        main.removeCallbacks(endAlert)
        clearPanelRefs()
        mode = Mode.PANEL
        render()
    }

    private fun addFromOutside(text: String) {
        if (!alive) return
        val value = text.trim()
        if (value.isEmpty()) return
        val add = JSONObject().put("type", "add").put("text", value)
        if (tab == Tab.PLAN) model?.plan?.let { add.put("date", it.tomorrow) }
        perform(add, undoable = true)
        if (model?.full != true) showSnack("Added", withUndo = false)
    }

    /** Speech goes through the system's voice typing screen: no microphone permission for Quests. */
    private fun voiceAvailable(): Boolean =
        VoiceActivity.recognizer().resolveActivity(packageManager) != null

    private fun startVoice() {
        root?.let { Haptics.perform(it, "light") }
        if (isOpen(mode)) {
            // The panel would sit over the voice screen; fold it first.
            draft = ""
            collapse()
        }
        try {
            startActivity(Intent(this, VoiceActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) {
            showSnack("Voice typing isn't available", withUndo = false)
        }
    }

    // ---- Pill --------------------------------------------------------------------------------

    @SuppressLint("ClickableViewAccessibility")

    /** Swipe right on the routine pill: tick the current step. */
    // ---- Edge bubble -------------------------------------------------------------------------

    private fun buildBubble(m: IslandModel): View {
        val allDone = m.open.isEmpty() && m.total > 0
        val bubble = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(navy)
            }
            elevation = dp(6f).toFloat()
        }
        bubble.addView(RingView(this, progressOf(m), if (allDone) success else accent),
            FrameLayout.LayoutParams(dp(34f), dp(34f), Gravity.CENTER))
        val left = m.queue.size
        val label = when {
            snack != null && undoState != null -> "↶"
            left > 0 -> left.toString()
            else -> "✓"
        }
        bubble.addView(text(label, 12f, if (m.open.isEmpty() && m.overdue.isNotEmpty()) late else cream, bold = true).apply {
            gravity = Gravity.CENTER
        }, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        bubble.contentDescription = buildString {
            append(if (left > 0) "$left left" else "All done")
            snack?.let { append(". $it") }
            append(". Tap to open, drag to move, long-press to hide for today.")
        }
        bubble.setOnTouchListener(BubbleGestures(m))
        ViewCompat.addAccessibilityAction(bubble, "Hide for today") { _, _ -> hideForToday(m.day); true }
        val pad = dp((BUBBLE_BOX - 46f) / 2f)
        return FrameLayout(this).apply {
            setPadding(pad, pad, pad, pad)
            clipToPadding = false
            addView(bubble, FrameLayout.LayoutParams(dp(46f), dp(46f)))
        }
    }

    /** Tap to open, drag anywhere (snaps to the nearest side), long-press to hide for today. */
    private inner class BubbleGestures(private val m: IslandModel) : View.OnTouchListener {
        private val slop = ViewConfiguration.get(this@IslandService).scaledTouchSlop
        private var downX = 0f
        private var downY = 0f
        private var startX = 0
        private var startY = 0
        private var moved = false
        private var longFired = false
        private var target: View? = null
        private val longPress = Runnable {
            longFired = true
            target?.let { v ->
                Haptics.perform(v, "heavy")
                v.animate().scaleX(0.2f).scaleY(0.2f).alpha(0f).setDuration(180).withEndAction { hideForToday(m.day) }.start()
            }
        }

        @SuppressLint("ClickableViewAccessibility")
        override fun onTouch(v: View, e: MotionEvent): Boolean {
            val r = root ?: return false
            val lp = r.layoutParams as? WindowManager.LayoutParams ?: return false
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    target = v
                    downX = e.rawX
                    downY = e.rawY
                    startX = lp.x
                    startY = lp.y
                    moved = false
                    longFired = false
                    v.postDelayed(longPress, ViewConfiguration.getLongPressTimeout().toLong())
                    v.animate().scaleX(0.92f).scaleY(0.92f).setDuration(80).start()
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX
                    val dy = e.rawY - downY
                    if (!moved && (abs(dx) > slop || abs(dy) > slop)) {
                        moved = true
                        v.removeCallbacks(longPress)
                    }
                    if (moved && !longFired) {
                        lp.x = startX + dx.toInt()
                        lp.y = startY + dy.toInt()
                        try { wm.updateViewLayout(r, lp) } catch (_: Throwable) { }
                    }
                }
                MotionEvent.ACTION_UP -> {
                    v.removeCallbacks(longPress)
                    if (longFired) return true
                    v.animate().scaleX(1f).scaleY(1f).setDuration(140).start()
                    if (!moved) {
                        if (snack != null && undoState != null) undo() else expand()
                    } else {
                        snap(r, lp)
                    }
                }
                MotionEvent.ACTION_CANCEL -> {
                    v.removeCallbacks(longPress)
                    v.animate().scaleX(1f).scaleY(1f).setDuration(140).start()
                    if (moved) snap(r, lp)
                }
            }
            return true
        }

        private fun snap(r: View, lp: WindowManager.LayoutParams) {
            val right = lp.x + dp(BUBBLE_BOX) / 2 > resources.displayMetrics.widthPixels / 2
            val y = bubbleY(lp.y)
            LiveStore.setBubble(this@IslandService, right, y)
            Haptics.perform(r, "light")
            val fromX = lp.x
            val fromY = lp.y
            val toX = bubbleX(right)
            ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 220
                interpolator = DecelerateInterpolator()
                addUpdateListener { a ->
                    val f = a.animatedValue as Float
                    if (root !== r) return@addUpdateListener
                    lp.x = (fromX + (toX - fromX) * f).toInt()
                    lp.y = (fromY + (y - fromY) * f).toInt()
                    try { wm.updateViewLayout(r, lp) } catch (_: Throwable) { }
                }
                start()
            }
        }
    }

    private fun progressOf(m: IslandModel): Float = if (m.total == 0) 0f else m.done / m.total.toFloat()

    /** Re-render the pill at the next minute while a countdown could change. */
    private fun scheduleTick(m: IslandModel) {
        val now = System.currentTimeMillis()
        if (m.full && m.phase?.kind == "winddown") {
            // "bed in 25 min" comes from the engine: reload each minute.
            main.removeCallbacks(phaseReload)
            main.postDelayed(phaseReload, 60_000L - now % 60_000L + 250)
            return
        }
        val soon = m.queue.any { t -> t.dueAt?.let { it - now in -3 * HOUR..HOUR + 60_000 } == true }
        if (!soon) return
        main.postDelayed(tick, 60_000L - now % 60_000L + 250)
    }

    // ---- Alerts ------------------------------------------------------------------------------

    /** Alerts need a visible, unlocked screen, the app in the background and the island allowed. */
    fun canAlert(): Boolean {
        val m = model
        val prefs = m?.prefs ?: LiveStore.islandPrefs(this)
        if (!alive || appVisible || hosted || !prefs.alerts || !canDraw(this)) return false
        if (prefs.hideFullscreen && fullscreen) return false
        if (m != null && LiveStore.islandHiddenDay(this) == m.day) return false
        if (m?.phase?.asleep() == true) return false // quiet while asleep; the alarm has its own screen
        if (isOpen(mode)) return false // the user is in the island already: a notification won't interrupt
        val power = getSystemService(POWER_SERVICE) as android.os.PowerManager
        val keyguard = getSystemService(KEYGUARD_SERVICE) as android.app.KeyguardManager
        return power.isInteractive && !keyguard.isKeyguardLocked
    }

    private fun alert(notice: JSONObject, body: String) {
        if (!alive) return
        alertNotice = notice
        alertBody = body
        root?.let { r ->
            r.removeAllViews()
            clearPanelRefs()
        }
        mode = Mode.ALERT
        render()
        main.removeCallbacks(endAlert)
        main.postDelayed(endAlert, 12_000L)
        root?.let { r ->
            Haptics.perform(r, "heavy")
            r.getChildAt(0)?.let { v ->
                v.translationY = -dp(40f).toFloat()
                v.alpha = 0f
                v.animate().translationY(0f).alpha(1f).setInterpolator(OvershootInterpolator(1.2f)).setDuration(360).start()
            }
        }
        playSound()
    }

    /** The default notification sound, only when the ringer is on. */
    private fun playSound() {
        try {
            val audio = getSystemService(AUDIO_SERVICE) as android.media.AudioManager
            if (audio.ringerMode != android.media.AudioManager.RINGER_MODE_NORMAL) return
            val uri = android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)
            android.media.RingtoneManager.getRingtone(this, uri)?.play()
        } catch (_: Throwable) { }
    }

    private fun buildAlert(n: JSONObject, m: IslandModel): View {
        val card = card().apply { setPadding(dp(16f), dp(14f), dp(16f), dp(14f)) }
        val kind = n.optString("kind")
        val eod = kind == "eod" || kind == "brief" || kind == "check" // a summary, not one task
        val taskId = n.optString("taskId")
        val task = if (eod) null else m.find(taskId)
        val heading = when (kind) {
            "brief" -> n.optString("title").ifEmpty { "Good morning" }
            "check" -> n.optString("title").ifEmpty { "Plan tomorrow" }
            "eod" -> "Before the day ends"
            else -> "Reminder" + (task?.time?.let { " · $it" } ?: "")
        }

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(RingView(this, progressOf(m), accent), LinearLayout.LayoutParams(dp(22f), dp(22f)).apply { marginEnd = dp(10f) })
        top.addView(text(heading, 12f, accent, bold = true),
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(text("✕", 15f, creamMuted).apply {
            setPadding(dp(10f), dp(2f), dp(4f), dp(2f))
            contentDescription = "Dismiss"
            setOnClickListener { v ->
                Haptics.perform(v, "light")
                switchMode(Mode.PILL)
            }
        })
        card.addView(top)

        val title = if (eod) alertBody else n.optString("title").ifEmpty { task?.title.orEmpty() }
        card.addView(text(title, 19f, cream, bold = true, serif = true).apply {
            isSingleLine = false
            maxLines = 3
            setPadding(0, dp(8f), 0, 0)
        })
        val sub = if (eod) "" else n.optString("body").ifEmpty { task?.listName.orEmpty() }
        if (sub.isNotEmpty() && sub != title) card.addView(text(sub, 13f, creamMuted).apply { isSingleLine = false; maxLines = 2 })

        val buttons = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        if (!eod && taskId.isNotEmpty() && task?.done != true) {
            buttons.addView(chip("Done", selected = true, big = true) {
                switchMode(Mode.PILL)
                root?.let { Haptics.perform(it, "success") }
                perform(JSONObject().put("type", "complete").put("id", taskId), undoable = true)
            })
            buttons.addView(chip("Snooze 1 h", big = true) {
                LiveStore.snooze(this, n)
                switchMode(Mode.PILL)
                showSnack("Snoozed for an hour", withUndo = false)
            })
        }
        if (kind == "check") {
            buttons.addView(chip("Plan", selected = true, big = true) {
                pendingOpen = "plan"
                switchMode(Mode.PANEL)
            })
            if (m.full && (m.open.isNotEmpty() || m.overdue.isNotEmpty())) buttons.addView(chip("Move all to tomorrow", big = true) {
                switchMode(Mode.PILL)
                root?.let { Haptics.perform(it, "success") }
                perform(JSONObject().put("type", "postpone"), undoable = true)
            })
        } else buttons.addView(chip(if (eod) "See today" else "Open", big = true) { expand() })
        card.addView(buttons, fullWidth(top = 12f))
        card.setOnClickListener { main.removeCallbacks(endAlert) } // touching it keeps it up

        return FrameLayout(this).apply {
            setPadding(dp(10f), dp(4f), dp(10f), dp(16f))
            clipToPadding = false
            val w = minOf(resources.displayMetrics.widthPixels - dp(20f), dp(440f))
            addView(card, FrameLayout.LayoutParams(w, FrameLayout.LayoutParams.WRAP_CONTENT))
        }
    }

    // ---- Full-screen detection ----------------------------------------------------------------

    /**
     * A 1-pixel, untouchable window that only listens to the system bars: when the status bar is
     * hidden, a full-screen app (video, game) is showing and the pill steps aside.
     */
    @Suppress("DEPRECATION")
    private fun addProbe() {
        if (probe != null || !canDraw(this)) return
        val v = View(this)
        val lp = WindowManager.LayoutParams(
            1, 1, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSPARENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            title = "Quests island probe"
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            v.setOnApplyWindowInsetsListener { _, insets ->
                setFullscreen(!insets.isVisible(android.view.WindowInsets.Type.statusBars()))
                insets
            }
        } else {
            v.setOnSystemUiVisibilityChangeListener { vis ->
                setFullscreen(vis and View.SYSTEM_UI_FLAG_FULLSCREEN != 0)
            }
        }
        try {
            wm.addView(v, lp)
            probe = v
        } catch (_: Throwable) { }
    }

    private fun removeProbe() {
        probe?.let { try { wm.removeViewImmediate(it) } catch (_: Throwable) { } }
        probe = null
    }

    private fun setFullscreen(value: Boolean) {
        if (value == fullscreen) return
        fullscreen = value
        if (mode == Mode.PILL) main.post { render() }
    }

    // ---- Panel -------------------------------------------------------------------------------

    /** Shown in the panel activity: a full-width bottom sheet. Otherwise a card over other apps (bubble). */
    private val sheet: Boolean get() = hostActivity != null

    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        if (sheet) {
            setPadding(dp(18f), dp(4f), dp(18f), dp(12f))
            val r = dp(28f).toFloat()
            background = GradientDrawable().apply {
                setColor(navy)
                cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f)
            }
            addView(grip(this))
        } else {
            setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
            background = rounded(navy, dp(28f).toFloat())
        }
        elevation = dp(12f).toFloat()
        isClickable = true // swallow taps so they don't count as outside
    }

    private fun frame(card: View): View = FrameLayout(this).apply {
        if (sheet) {
            val w = minOf(resources.displayMetrics.widthPixels, dp(640f))
            addView(card, FrameLayout.LayoutParams(w, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL or Gravity.BOTTOM))
            return@apply
        }
        setPadding(dp(10f), dp(4f), dp(10f), dp(16f))
        clipToPadding = false
        val w = minOf(resources.displayMetrics.widthPixels - dp(20f), dp(480f))
        addView(card, FrameLayout.LayoutParams(w, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL))
    }

    /** The sheet's drag handle. Dragging it (or the header) down closes the sheet. */
    private fun grip(card: View): View = FrameLayout(this).apply {
        setPadding(0, dp(8f), 0, dp(10f))
        addView(View(this@IslandService).apply {
            background = rounded(ColorUtils.setAlphaComponent(cream, 70), dp(2f).toFloat())
        }, FrameLayout.LayoutParams(dp(36f), dp(4f), Gravity.CENTER_HORIZONTAL))
        contentDescription = "Drag down to close"
        setOnTouchListener(SheetDrag(card))
    }

    /** Drag a sheet down; let go past a third of its height (or flick) to close, else it springs back. */
    @SuppressLint("ClickableViewAccessibility")
    private inner class SheetDrag(private val card: View) : View.OnTouchListener {
        private var y0 = 0f
        private var t0 = 0L
        private var dragging = false

        override fun onTouch(v: View, e: MotionEvent): Boolean {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    y0 = e.rawY
                    t0 = e.eventTime
                    dragging = false
                    return true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dy = (e.rawY - y0).coerceAtLeast(0f)
                    if (!dragging && dy > ViewConfiguration.get(this@IslandService).scaledTouchSlop) {
                        dragging = true
                        Haptics.perform(v, "drag")
                    }
                    if (dragging) card.translationY = dy
                    return true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    val dy = (e.rawY - y0).coerceAtLeast(0f)
                    val speed = dy / ((e.eventTime - t0).coerceAtLeast(1L))
                    if (dragging && (dy > card.height / 3f || speed > 1.2f)) {
                        dismissSheet()
                    } else {
                        card.animate().translationY(0f).setInterpolator(OvershootInterpolator(1.2f)).setDuration(240).start()
                        if (!dragging && e.actionMasked == MotionEvent.ACTION_UP) v.performClick()
                    }
                    dragging = false
                    return true
                }
            }
            return false
        }
    }

    /** Slide the sheet down, then close the panel activity. */
    private fun dismissSheet() {
        val r = root
        val card = (r?.getChildAt(0) as? ViewGroup)?.getChildAt(0)
        if (r == null || card == null || busy) {
            closeHost()
            return
        }
        hideKeyboard(r)
        busy = true
        card.animate().translationY(card.height.toFloat() + dp(24f)).setInterpolator(AccelerateInterpolator(1.4f)).setDuration(200)
            .withEndAction {
                busy = false
                closeHost()
            }.start()
    }

    private fun buildPanel(m: IslandModel): View {
        if (pendingOpen == "plan" && m.full) tab = Tab.PLAN
        pendingOpen = null
        val card = card()

        val head = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val ring = RingView(this, 0f, accent)
        head.addView(ring, LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(12f) })
        val titles = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val title = text("", 20f, cream, bold = true, serif = true)
        val sub = text("", 12f, creamMuted)
        titles.addView(title)
        titles.addView(sub)
        head.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val searchIcon = iconButton(R.drawable.ic_island_search, "Search") {
            tab = if (tab == Tab.SEARCH) Tab.TODAY else Tab.SEARCH
            selectedList = null
            actionsFor = null
            model?.let { mm -> fillTabs(); fillList(mm) }
            if (tab == Tab.SEARCH) panelSearch?.let { s -> s.requestFocus(); showKeyboard(s) } else root?.let { r -> hideKeyboard(r) }
        }
        if (m.full) head.addView(searchIcon)
        head.addView(iconButton(R.drawable.ic_island_open, "Open Quests") { openApp() }, LinearLayout.LayoutParams(dp(36f), dp(36f)).apply { marginStart = dp(6f) })
        if (sheet) head.setOnTouchListener(SheetDrag(card))
        card.addView(head)

        val dial = DialView(this, palette)
        card.addView(dial, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40f)).apply { topMargin = dp(6f) })

        val tabs = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(3f), dp(3f), dp(3f), dp(3f))
            background = rounded(navyRaised, dp(18f).toFloat())
            visibility = if (m.full) View.VISIBLE else View.GONE
        }
        card.addView(tabs, fullWidth(top = 12f))

        val search = field("Search all tasks", query, sp = 15f).apply {
            imeOptions = EditorInfo.IME_ACTION_SEARCH
            addTextChangedListener(watcher {
                query = it
                model?.let { mm -> fillList(mm) }
            })
        }
        card.addView(search, fullWidth(top = 10f))

        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val h = resources.displayMetrics.heightPixels
        val maxList = if (sheet) (h * 0.85f).toInt() - dp(250f) else (h * 0.42f).toInt()
        val scroll = MaxHeightScrollView(this, maxList.coerceAtLeast(dp(160f))).apply {
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(list)
        }
        card.addView(scroll, fullWidth(top = 6f))

        val snackRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(8f), dp(8f), dp(8f))
            background = rounded(ColorUtils.setAlphaComponent(accent, 40), dp(16f).toFloat())
            visibility = View.GONE
        }
        card.addView(snackRow, fullWidth(top = 8f))

        val add = addRow(m)
        card.addView(add, fullWidth(top = 10f))
        val chipsRow = chipRow(card)

        panelRing = ring
        panelDial = dial
        panelTitle = title
        panelSub = sub
        panelList = list
        panelSnack = snackRow
        panelChips = chipsRow
        panelTabs = tabs
        panelSearch = search
        panelSearchIcon = searchIcon
        panelAdd = add
        fillPanel(m)
        fillChips()
        return frame(card)
    }

    private fun fillPanel(m: IslandModel) {
        val allDone = m.open.isEmpty() && m.total > 0
        panelRing?.set(progressOf(m), if (allDone) success else accent)
        panelDial?.set(m.dial)
        panelTitle?.text = when {
            m.open.isNotEmpty() -> "${m.open.size} left today"
            m.total == 0 -> "Nothing due today"
            else -> "All done"
        }
        panelSub?.text = buildString {
            append(m.dateLabel)
            if (m.total > 0) append(" · ${m.done} of ${m.total} done")
        }
        fillTabs()
        fillList(m)
        fillSnack()
    }

    private fun fillTabs() {
        val tabs = panelTabs ?: return
        tabs.removeAllViews()
        tabs.visibility = if (tab == Tab.PLAN || model?.full != true) View.GONE else View.VISIBLE
        addInput()?.hint = when {
            tab == Tab.PLAN -> "Add for tomorrow · “Gym 7am”"
            model?.full == true -> "Add · “Call mum tomorrow 6pm”"
            else -> "Add a task for today"
        }
        Tab.values().filter { it.inBar }.forEach { t ->
            val on = t == tab
            tabs.addView(text(t.label, 13f, if (on) navy else cream, bold = true).apply {
                gravity = Gravity.CENTER
                setPadding(0, dp(7f), 0, dp(7f))
                background = if (on) rounded(accent, dp(15f).toFloat()) else null
                contentDescription = "${t.label} tab" + if (on) ", selected" else ""
                setOnClickListener {
                    if (tab == t) return@setOnClickListener
                    Haptics.perform(it, "selection")
                    tab = t
                    selectedList = null
                    actionsFor = null
                    model?.let { mm -> fillTabs(); fillList(mm) }
                    root?.let { r -> hideKeyboard(r) }
                }
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        val search = tab == Tab.SEARCH
        (panelSearchIcon as? ImageView)?.let { icon ->
            (icon.background as? GradientDrawable)?.setColor(if (search) accent else ColorUtils.setAlphaComponent(cream, 26))
            icon.imageTintList = ColorStateList.valueOf(if (search) navy else cream)
            icon.contentDescription = if (search) "Close search" else "Search"
        }
        panelSearch?.visibility = if (search) View.VISIBLE else View.GONE
        panelAdd?.visibility = if (search) View.GONE else View.VISIBLE
        if (search) panelChips?.visibility = View.GONE else fillChips()
    }

    private fun fillList(m: IslandModel) {
        val list = panelList ?: return
        list.removeAllViews()
        when (tab) {
            Tab.TODAY -> fillToday(m, list)
            Tab.UPCOMING -> fillUpcoming(m, list)
            Tab.LISTS -> fillLists(m, list)
            Tab.SEARCH -> fillSearch(m, list)
            Tab.PLAN -> fillPlan(m, list)
        }
    }

    private fun empty(list: LinearLayout, message: String) {
        list.addView(text(message, 14f, creamMuted).apply {
            isSingleLine = false
            setPadding(0, dp(14f), 0, dp(6f))
        })
    }

    private fun fillUpcoming(m: IslandModel, list: LinearLayout) {
        if (m.plan != null) chipRow(list).addView(chip("Plan tomorrow ›", selected = true) { openPlan() })
        var any = false
        m.upcoming.forEach { d ->
            val open = d.tasks.filter { !it.done }
            if (open.isEmpty()) return@forEach
            any = true
            list.addView(sectionLabel(d.label, creamMuted))
            open.forEach { list.addView(taskRow(m, it, checkable = m.checkable(it))) }
        }
        if (m.undated.isNotEmpty()) {
            any = true
            list.addView(sectionLabel("No date", creamMuted))
            m.undated.forEach { list.addView(taskRow(m, it, checkable = true)) }
        }
        if (!any) empty(list, "Nothing planned for the next 7 days.")
    }

    private fun fillLists(m: IslandModel, list: LinearLayout) {
        val sel = selectedList
        if (sel == null) {
            if (m.lists.isEmpty()) {
                empty(list, "No lists yet. Make them in the app.")
                return
            }
            val noList = m.all.count { it.listId == null && !it.done }
            val rows: List<Triple<String, IslandList?, Int>> = m.lists.map { Triple(it.id, it, it.count) } + listOf(Triple("", null, noList))
            rows.forEach { (id, l, count) ->
                if (l == null && count == 0) return@forEach
                list.addView(LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(2f), dp(12f), dp(2f), dp(12f))
                    addView(View(this@IslandService).apply {
                        background = GradientDrawable().apply {
                            shape = GradientDrawable.OVAL
                            setColor(l?.color ?: creamMuted)
                        }
                    }, LinearLayout.LayoutParams(dp(12f), dp(12f)).apply { marginEnd = dp(12f) })
                    addView(text(l?.name ?: "No list", 15f, cream), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                    addView(text(if (count == 0) "" else "$count  ›", 13f, creamMuted))
                    contentDescription = "${l?.name ?: "No list"}, $count open"
                    setOnClickListener {
                        Haptics.perform(it, "selection")
                        selectedList = id
                        model?.let { mm -> fillList(mm) }
                    }
                })
            }
            return
        }
        val l = m.lists.firstOrNull { it.id == sel }
        list.addView(text("‹  ${l?.name ?: "No list"}", 15f, accent, bold = true).apply {
            setPadding(0, dp(10f), 0, dp(6f))
            contentDescription = "Back to all lists"
            setOnClickListener {
                Haptics.perform(it, "selection")
                selectedList = null
                model?.let { mm -> fillList(mm) }
            }
        })
        val tasks = m.all.filter { (it.listId ?: "") == sel && !it.done }
        if (tasks.isEmpty()) empty(list, "Nothing open in this list.")
        tasks.forEach { list.addView(taskRow(m, it, checkable = m.checkable(it), showDate = true)) }
    }

    private fun fillSearch(m: IslandModel, list: LinearLayout) {
        val q = query.trim().lowercase(Locale.getDefault())
        if (q.isEmpty()) {
            empty(list, "Search titles, lists and notes.")
            return
        }
        val hits = m.all.filter {
            it.title.lowercase(Locale.getDefault()).contains(q) ||
                it.listName.lowercase(Locale.getDefault()).contains(q) ||
                it.notes.any { n -> n.title.lowercase(Locale.getDefault()).contains(q) || n.body.lowercase(Locale.getDefault()).contains(q) }
        }.sortedBy { it.done }.take(40)
        if (hits.isEmpty()) empty(list, "No tasks match “${query.trim()}”.")
        hits.forEach { list.addView(taskRow(m, it, checkable = m.checkable(it), showDate = true, subtasks = false)) }
    }

    private fun fillToday(m: IslandModel, list: LinearLayout) {
        val allDone = m.open.isEmpty() && m.total > 0
        m.focus?.let { list.addView(focusCard(m, it), fullWidth(top = 6f)) }
        m.plan?.takeIf { it.due }?.let { p ->
            val left = m.open.size + m.overdue.size
            list.addView(linkCard(
                "Plan tomorrow",
                listOf(if (left > 0) "$left left today" else "Today's done", if (p.planned.isEmpty()) "nothing on tomorrow yet" else "${p.planned.size} on tomorrow").joinToString(" · "),
            ) { openPlan() }, fullWidth(top = 6f))
        }
        if (m.overdue.isNotEmpty()) {
            list.addView(sectionLabel("Overdue", late))
            m.overdue.forEach { list.addView(taskRow(m, it)) }
        }
        if (m.haunting.isNotEmpty()) {
            list.addView(sectionLabel("Haunting", creamMuted))
            m.haunting.forEach { list.addView(taskRow(m, it, showDate = false)) }
        }
        if (m.open.isNotEmpty() && (m.overdue.isNotEmpty() || m.haunting.isNotEmpty())) list.addView(sectionLabel("Today", creamMuted))
        m.open.forEach { list.addView(taskRow(m, it)) }
        if (allDone && m.overdue.isEmpty()) {
            list.addView(text("All clear for today.", 14f, creamMuted).apply { setPadding(0, dp(12f), 0, dp(4f)) })
        }
        if (m.finished.isNotEmpty()) {
            list.addView(text(if (showDone) "Hide done · ${m.finished.size}" else "Done · ${m.finished.size}", 13f, creamMuted, bold = true).apply {
                setPadding(0, dp(10f), 0, dp(6f))
                setOnClickListener {
                    Haptics.perform(it, "selection")
                    showDone = !showDone
                    model?.let { mm -> fillList(mm) }
                }
            })
            if (showDone) m.finished.forEach { list.addView(taskRow(m, it)) }
        }
        if (m.full) addDisruptRow(m, list)
    }

    /** Today's disruption with Undo, or (planner on) a folded Disrupt today row. */
    private fun addDisruptRow(m: IslandModel, list: LinearLayout) {
        val d = m.disruption
        if (d != null) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12f), dp(8f), dp(6f), dp(8f))
                background = rounded(navyRaised, dp(14f).toFloat())
            }
            row.addView(text(d.label, 13f, creamMuted), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            row.addView(chip("Undo") { perform(JSONObject().put("type", "undisrupt")) })
            list.addView(row, fullWidth(top = 12f))
            return
        }
        if (!m.prefs.planner) return
        list.addView(text(if (disruptOpen) "Disrupt today ‹" else "Disrupt today ›", 13f, creamMuted, bold = true).apply {
            setPadding(0, dp(12f), 0, dp(2f))
            setOnClickListener {
                Haptics.perform(it, "selection")
                disruptOpen = !disruptOpen
                model?.let { mm -> fillList(mm) }
            }
        })
        if (!disruptOpen) return
        val row = chipRow(list)
        fun go(action: JSONObject) {
            disruptOpen = false
            perform(action.put("type", "disrupt"))
        }
        row.addView(chip("Slept in") { go(JSONObject().put("kind", "slept-in")) })
        row.addView(chip("Late night +2 h") { go(JSONObject().put("kind", "late-night").put("lateBy", 2)) })
        row.addView(chip("Out till ${m.outUntil}") { go(JSONObject().put("kind", "out").put("at", m.outUntil)) })
        row.addView(chip("Off day") { go(JSONObject().put("kind", "off")) })
    }

    /** The running or paused focus session: countdown, Pause/Resume, Done, Stop. */
    private fun focusCard(m: IslandModel, f: IslandFocus): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14f), dp(12f), dp(14f), dp(10f))
        background = rounded(ColorUtils.setAlphaComponent(accent, 44), dp(18f).toFloat())
        val mode = FOCUS_MODE_LABELS[f.mode]
        addView(text(listOfNotNull(if (f.paused) "Paused" else "Focus", mode).joinToString(" · ").uppercase(Locale.getDefault()), 11f, accent, bold = true).apply {
            letterSpacing = 0.08f
        })
        val row = LinearLayout(this@IslandService).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(2f), 0, dp(6f))
        }
        row.addView(text(f.title, 16f, cream, bold = true).apply {
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val clock = Chronometer(this@IslandService).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
            setTextColor(cream)
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            fontFeatureSettings = "tnum"
        }
        val left = f.endsAt?.let { it - System.currentTimeMillis() } ?: (f.pausedLeft ?: 0L)
        clock.base = SystemClock.elapsedRealtime() + left.coerceAtLeast(0L)
        clock.isCountDown = true
        if (f.paused || left <= 0) {
            val s = (left.coerceAtLeast(0L) / 1000).toInt()
            clock.text = String.format(Locale.getDefault(), "%d:%02d", s / 60, s % 60)
        } else {
            clock.setOnChronometerTickListener { c -> if (c.base <= SystemClock.elapsedRealtime()) { c.stop(); c.text = "0:00" } }
            clock.start()
        }
        row.addView(clock)
        addView(row)
        val buttons = LinearLayout(this@IslandService).apply { orientation = LinearLayout.HORIZONTAL }
        buttons.addView(chip(if (f.paused) "Resume" else "Pause") { perform(JSONObject().put("type", if (f.paused) "focusResume" else "focusPause")) })
        buttons.addView(chip("Done", selected = true) {
            perform(JSONObject().put("type", "complete").put("id", f.taskId), undoable = true)
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(8f) })
        buttons.addView(chip("Stop") { perform(JSONObject().put("type", "focusStop")) },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(8f) })
        addView(buttons)
        contentDescription = "Focus on ${f.title}"
    }

    /** Long-press actions under a task: focus, snooze, tomorrow, edit. */
    private fun taskActions(m: IslandModel, task: IslandTask): View {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(38f), 0, 0, dp(8f))
        }
        val row = chipRow(wrap)
        fun go(action: JSONObject) {
            actionsFor = null
            perform(action)
        }
        val minutes = task.focusMinutes.takeIf { it > 0 } ?: DEFAULT_FOCUS_MIN
        val mode = FOCUS_MODE_LABELS[task.focusMode]
        if (m.focus?.taskId != task.id) row.addView(chip("Focus $minutes min" + (mode?.let { " · $it" } ?: ""), selected = true) {
            go(JSONObject().put("type", "focus").put("id", task.id).put("minutes", minutes))
        })
        if (task.time != null || task.date != null) row.addView(chip("Snooze 15 min") { go(JSONObject().put("type", "snooze").put("id", task.id).put("minutes", 15)) })
        if (task.repeat == null) row.addView(chip("Tomorrow") { go(JSONObject().put("type", "tomorrow").put("id", task.id)) })
        row.addView(chip("Edit") {
            actionsFor = null
            if (m.full) openEditor(EditDraft.of(task)) else openApp()
        })
        wrap.alpha = 0f
        wrap.translationY = -dp(4f).toFloat()
        wrap.post { wrap.animate().alpha(1f).translationY(0f).setDuration(160).start() }
        return wrap
    }

    private fun openPlan() {
        Haptics.perform(root ?: return, "selection")
        tab = Tab.PLAN
        actionsFor = null
        root?.let { hideKeyboard(it) }
        model?.let { fillTabs(); fillList(it) }
    }

    /** Looked over tomorrow: tell the engine (the prompt stops for tonight) and go back to Today. */
    private fun finishPlan() {
        root?.let { Haptics.perform(it, "success") }
        tab = Tab.TODAY
        model?.let { fillTabs(); fillList(it) }
        perform(JSONObject().put("type", "planned"))
    }

    /** A raised row with a title, a line under it and a chevron. */
    private fun linkCard(title: String, sub: String, onTap: () -> Unit): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(14f), dp(10f), dp(12f), dp(10f))
        background = rounded(navyRaised, dp(16f).toFloat())
        val col = LinearLayout(this@IslandService).apply { orientation = LinearLayout.VERTICAL }
        col.addView(text(title, 15f, cream, bold = true))
        col.addView(text(sub, 12f, creamMuted))
        addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        addView(text("›", 22f, creamMuted))
        contentDescription = "$title. $sub"
        setOnClickListener { onTap() }
    }

    /** One line of Plan tomorrow: title (and a note under it), then its controls. */
    private fun planRow(title: String, sub: String?, subColor: Int, vararg controls: View): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(8f), 0, dp(8f))
        val col = LinearLayout(this@IslandService).apply { orientation = LinearLayout.VERTICAL }
        col.addView(text(title, 15f, cream).apply {
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
        })
        if (!sub.isNullOrEmpty()) col.addView(text(sub, 12f, subColor))
        addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        controls.forEach { addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6f) }) }
    }

    /** Plan tomorrow, like the app's sheet: tomorrow with times, what's left today, what's haunting. */
    private fun fillPlan(m: IslandModel, list: LinearLayout) {
        val p = m.plan ?: run { empty(list, "Open Quests to plan tomorrow."); return }
        val head = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6f), 0, dp(2f))
        }
        head.addView(chip("‹ Today") {
            tab = Tab.TODAY
            model?.let { mm -> fillTabs(); fillList(mm) }
        })
        head.addView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), 0, 0, 0)
            addView(text("Plan tomorrow", 17f, cream, bold = true, serif = true))
            addView(text(p.label, 12f, creamMuted))
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        head.addView(chip("Done", selected = true) { finishPlan() })
        list.addView(head)

        list.addView(sectionLabel("Tomorrow", creamMuted))
        if (p.planned.isEmpty()) empty(list, "Nothing on tomorrow yet. Add something below.")
        p.planned.forEach { t ->
            val time = chip(t.time ?: "Add time", selected = t.time != null) {
                pickTime("Time for ${t.title}", t.time, listOf("08:00", "09:00", "12:00", "18:00"), clearable = true) { v ->
                    perform(JSONObject().put("type", "setTime").put("id", t.id).put("time", v ?: JSONObject.NULL))
                }
            }
            list.addView(planRow(t.title, t.listName.takeIf { it.isNotEmpty() }, creamMuted, time))
        }

        if (p.leftover.isNotEmpty()) {
            list.addView(sectionLabel("Left from today", creamMuted))
            p.leftover.forEach { t ->
                val lateDay = t.dateLabel != "Today"
                list.addView(planRow(
                    t.title, t.dateLabel, if (lateDay) late else creamMuted,
                    chip("Later") { perform(JSONObject().put("type", "later").put("id", t.id)) },
                    chip("Tomorrow", selected = true) { perform(JSONObject().put("type", "tomorrow").put("id", t.id)) },
                ))
            }
            list.addView(text("Later keeps it with no date. Repeating tasks come back on their own.", 12f, creamMuted).apply { setPadding(0, dp(4f), 0, dp(4f)) })
        }

        if (p.haunting.isNotEmpty()) {
            list.addView(sectionLabel("Haunting", creamMuted))
            p.haunting.forEach { t ->
                list.addView(planRow(
                    t.title, t.haunt?.let { "${it.age} d" }, t.haunt?.let { hauntColor(it) } ?: creamMuted,
                    chip("Tomorrow", selected = true) { perform(JSONObject().put("type", "tomorrow").put("id", t.id)) },
                ))
            }
        }
    }

    /** The open time wheel, if any (Back closes it first). */
    private var picker: View? = null

    private fun closePicker() {
        val v = picker ?: return
        picker = null
        val card = (v as? ViewGroup)?.getChildAt(0)
        v.animate().alpha(0f).setDuration(160).withEndAction { (v.parent as? ViewGroup)?.removeView(v) }.start()
        card?.animate()?.translationY(card.height.toFloat())?.setDuration(180)?.start()
    }

    /**
     * The panel's time wheel, matching the app's: quick picks over an hour and a minute wheel
     * (every 5 minutes, plus the saved minute), Cancel and Done. [onPick] gets null for "No time".
     */
    private fun pickTime(title: String, current: String?, quick: List<String>, clearable: Boolean = false, onPick: (String?) -> Unit) {
        val r = root ?: return
        hideKeyboard(r)
        closePicker()
        val parts = (current ?: "09:00").split(":")
        val h0 = parts.getOrNull(0)?.toIntOrNull()?.coerceIn(0, 23) ?: 9
        val m0 = parts.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 59) ?: 0
        val minutes = ((0..55 step 5).toList() + m0).distinct().sorted()

        val scrim = FrameLayout(this).apply {
            setBackgroundColor(ColorUtils.setAlphaComponent(Color.BLACK, 110))
            isClickable = true
            setOnClickListener { closePicker() }
        }
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(16f))
            val rad = dp(24f).toFloat()
            background = GradientDrawable().apply {
                setColor(navyRaised)
                cornerRadii = floatArrayOf(rad, rad, rad, rad, 0f, 0f, 0f, 0f)
            }
            isClickable = true
        }
        fun wheel(values: List<Int>, start: Int, label: String) = android.widget.NumberPicker(this).apply {
            minValue = 0
            maxValue = values.size - 1
            displayedValues = values.map { String.format(Locale.getDefault(), "%02d", it) }.toTypedArray()
            value = values.indexOf(start).coerceAtLeast(0)
            wrapSelectorWheel = true
            descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
            contentDescription = label
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                setTextColor(cream)
                textSize = dp(24f).toFloat()
                selectionDividerHeight = 0
            }
            setOnValueChangedListener { v, _, _ -> Haptics.perform(v, "selection") }
        }
        val hours = wheel((0..23).toList(), h0, "Hour")
        val mins = wheel(minutes, m0, "Minute")
        fun chosen() = String.format(Locale.getDefault(), "%02d:%02d", hours.value, minutes[mins.value])

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(chip("Cancel") { closePicker() })
        top.addView(text(title, 15f, cream, bold = true).apply {
            gravity = Gravity.CENTER
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(chip("Done", selected = true) {
            Haptics.perform(card, "success")
            val v = chosen()
            closePicker()
            onPick(v)
        })
        card.addView(top)

        if (quick.isNotEmpty()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                setPadding(0, dp(12f), 0, dp(4f))
            }
            quick.take(4).forEach { q ->
                row.addView(chip(q) {
                    val (qh, qm) = q.split(":").map { it.toInt() }
                    hours.value = qh
                    mins.value = minutes.indexOf(qm).coerceAtLeast(0)
                    Haptics.perform(row, "selection")
                })
            }
            card.addView(row, fullWidth())
        }

        val wheels = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            background = null
        }
        wheels.addView(hours, LinearLayout.LayoutParams(dp(84f), ViewGroup.LayoutParams.WRAP_CONTENT))
        wheels.addView(text(":", 24f, cream, bold = true).apply { setPadding(dp(8f), 0, dp(8f), 0) })
        wheels.addView(mins, LinearLayout.LayoutParams(dp(84f), ViewGroup.LayoutParams.WRAP_CONTENT))
        card.addView(wheels, fullWidth(top = 6f))

        if (clearable && current != null) {
            card.addView(text("No time", 15f, late, bold = true).apply {
                gravity = Gravity.CENTER
                setPadding(0, dp(10f), 0, 0)
                setOnClickListener {
                    closePicker()
                    onPick(null)
                }
            }, fullWidth())
        }

        scrim.addView(card, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM))
        r.addView(scrim, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        picker = scrim
        Haptics.perform(r, "light")
        scrim.alpha = 0f
        scrim.animate().alpha(1f).setDuration(160).start()
        card.post {
            card.translationY = card.height.toFloat()
            card.animate().translationY(0f).setInterpolator(DecelerateInterpolator(2f)).setDuration(240).start()
        }
    }

    private fun sectionLabel(value: String, color: Int) = text(value.uppercase(Locale.getDefault()), 11f, color, bold = true).apply {
        letterSpacing = 0.08f
        setPadding(0, dp(10f), 0, dp(2f))
    }

    private fun fillSnack() {
        val row = panelSnack ?: return
        row.removeAllViews()
        val message = snack
        if (message == null) {
            row.visibility = View.GONE
            return
        }
        row.visibility = View.VISIBLE
        row.addView(text(message, 14f, cream, bold = true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        if (undoState != null) row.addView(text("Undo", 14f, accent, bold = true).apply {
            setPadding(dp(12f), dp(4f), dp(8f), dp(4f))
            setOnClickListener { undo() }
        })
    }

    private fun taskRow(m: IslandModel, task: IslandTask, checkable: Boolean = true, showDate: Boolean = false, subtasks: Boolean = true): View {
        val outer = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(9f), 0, dp(9f))
            alpha = if (task.done) 0.55f else 1f
        }
        val check = CheckView(this, ColorUtils.blendARGB(task.color, cream, 0.45f), accent, navy, task.done)
        row.addView(check, LinearLayout.LayoutParams(dp(26f), dp(26f)).apply { marginEnd = dp(12f) })
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.addView(text(task.title, 15f, cream).apply {
            isSingleLine = false
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            if (task.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
        })
        val meta = SpannableStringBuilder()
        fun sep() {
            if (meta.isNotEmpty()) meta.append("  ")
        }
        if (task.overdue) {
            val start = meta.length
            meta.append(task.dateLabel)
            meta.setSpan(ForegroundColorSpan(late), start, meta.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        } else if (showDate && task.repeat == null && task.dateLabel.isNotEmpty()) {
            meta.append(task.dateLabel)
        }
        task.time?.let {
            sep()
            meta.append(it)
        }
        if (task.listName.isNotEmpty()) {
            sep()
            val start = meta.length
            meta.append("● ")
            meta.setSpan(ForegroundColorSpan(ColorUtils.blendARGB(task.color, cream, 0.3f)), start, start + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            meta.append(task.listName)
        }
        if (task.repeatLabel.isNotEmpty()) {
            sep()
            meta.append("↻ ").append(task.repeatLabel)
        }
        task.haunt?.let { h ->
            sep()
            val start = meta.length
            meta.append("${h.age} d")
            meta.setSpan(ForegroundColorSpan(hauntColor(h)), start, meta.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            meta.setSpan(android.text.style.StyleSpan(android.graphics.Typeface.BOLD), start, meta.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        if (task.subtasks.isNotEmpty()) {
            sep()
            meta.append("${task.subtasks.count { it.done }}/${task.subtasks.size}")
        }
        if (meta.isNotEmpty()) col.addView(TextView(this).apply {
            text = meta
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(creamMuted)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        })
        row.addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        outer.addView(row)

        if (task.done) {
            check.setOnClickListener {
                Haptics.perform(it, "light")
                perform(JSONObject().put("type", "uncomplete").put("id", task.id))
            }
            check.contentDescription = "Mark ${task.title} not done"
        } else if (!checkable) {
            // A repeating task that isn't due today: edit it, but there's nothing to tick yet.
            check.visibility = View.INVISIBLE
        } else {
            check.setOnClickListener {
                if (check.checked) return@setOnClickListener
                Haptics.perform(it, "success")
                busy = true
                check.animateChecked {
                    outer.animate().alpha(0f).translationX(dp(24f).toFloat()).setDuration(220).withEndAction {
                        perform(JSONObject().put("type", "complete").put("id", task.id), undoable = true)
                        finishBusy()
                    }.start()
                }
            }
            check.contentDescription = "Complete ${task.title}"
            if (subtasks) task.subtasks.take(8).forEach { s -> outer.addView(subRow(task, s)) }
            if (m.full) {
                if (actionsFor == task.id) outer.addView(taskActions(m, task))
                row.setOnLongClickListener {
                    Haptics.perform(it, "heavy")
                    actionsFor = if (actionsFor == task.id) null else task.id
                    model?.let { mm -> fillList(mm) }
                    true
                }
            }
        }
        row.setOnClickListener {
            Haptics.perform(it, "selection")
            if (m.full) openEditor(EditDraft.of(task)) else openApp()
        }
        row.contentDescription = if (m.full) "${task.title}. Tap to edit, long-press for more" else task.title
        return outer
    }

    private fun noteCard(n: IslandNote): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14f), dp(10f), dp(14f), dp(10f))
        background = rounded(navyRaised, dp(16f).toFloat())
        addView(text(n.title, 15f, cream, bold = true).apply { setPadding(0, 0, 0, dp(4f)) })
        val lines = n.body.split("\n")
        lines.withIndex().filter { it.value.isNotBlank() }.take(NOTE_LINES).forEach { (i, line) ->
            val m = CHECK_LINE.matchEntire(line)
            if (m == null) {
                addView(text(line, 14f, cream).apply { setPadding(0, dp(2f), 0, dp(2f)) })
                return@forEach
            }
            val done = m.groupValues[1] != " "
            addView(LinearLayout(this@IslandService).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(4f), 0, dp(4f))
                val box = CheckView(this@IslandService, ColorUtils.setAlphaComponent(cream, 120), accent, navy, done)
                addView(box, LinearLayout.LayoutParams(dp(18f), dp(18f)).apply { marginEnd = dp(10f) })
                val label = text(m.groupValues[2], 14f, if (done) creamMuted else cream).apply {
                    if (done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                }
                addView(label, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                contentDescription = "${m.groupValues[2]}, ${if (done) "done" else "not done"}"
                setOnClickListener {
                    Haptics.perform(it, "selection")
                    if (!done) box.animateChecked { }
                    perform(JSONObject().put("type", "noteTick").put("noteId", n.id).put("line", i))
                }
            })
        }
        if (lines.count { it.isNotBlank() } > NOTE_LINES) {
            addView(text("Open in Quests", 13f, accent, bold = true).apply {
                setPadding(0, dp(8f), 0, 0)
                setOnClickListener { openApp() }
            })
        }
    }

    private fun subRow(task: IslandTask, s: IslandSub): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(38f), 0, 0, dp(6f))
        val box = CheckView(this@IslandService, ColorUtils.setAlphaComponent(cream, 120), accent, navy, s.done)
        addView(box, LinearLayout.LayoutParams(dp(18f), dp(18f)).apply { marginEnd = dp(10f) })
        addView(text(s.title, 13f, if (s.done) creamMuted else cream).apply {
            if (s.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        contentDescription = "${s.title}, ${if (s.done) "done" else "not done"}"
        setOnClickListener {
            Haptics.perform(it, "selection")
            if (!s.done) box.animateChecked { }
            perform(JSONObject().put("type", "subtask").put("id", task.id).put("itemId", s.id))
        }
    }

    private fun addRow(m: IslandModel): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(4f), dp(5f), dp(4f))
            background = rounded(navyRaised, dp(22f).toFloat())
        }
        val input = EditText(this).apply {
            hint = if (m.full) "Add · “Call mum tomorrow 6pm”" else "Add a task for today"
            setHintTextColor(ColorUtils.setAlphaComponent(creamMuted, 150))
            setTextColor(cream)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            background = null
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            imeOptions = EditorInfo.IME_ACTION_DONE
            setText(draft)
            setSelection(draft.length)
            addTextChangedListener(watcher {
                draft = it
                requestParse()
            })
        }
        val send = iconButton(R.drawable.ic_island_send, "Add", fill = accent, tint = navy) { submit(input) }
        input.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                submit(input)
                true
            } else false
        }
        row.addView(input, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        if (voiceAvailable()) {
            row.addView(iconButton(R.drawable.ic_island_mic, "Add by voice") { startVoice() },
                LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(6f) })
        }
        row.addView(send, LinearLayout.LayoutParams(dp(34f), dp(34f)))
        return row
    }

    private fun submit(input: EditText) {
        val value = input.text.toString().trim()
        if (value.isEmpty()) {
            Haptics.perform(input, "error")
            return
        }
        Haptics.perform(input, "success")
        draft = ""
        chips = null
        input.setText("")
        fillChips()
        perform(JSONObject().put("type", "add").put("text", value), undoable = true)
    }

    private val parseNow = Runnable {
        val value = draft
        val seq = ++parseSeq
        val state = LiveStore.islandState(this)
        if (model?.full != true || value.isBlank() || state == null) {
            chips = null
            fillChips()
        } else {
            val ctx = this
            IslandEngine.post {
                val r = IslandEngine.parse(ctx, value, state)
                IslandEngine.onMain {
                    if (!alive || seq != parseSeq) return@onMain
                    chips = r
                    fillChips()
                }
            }
        }
    }

    private fun requestParse() {
        main.removeCallbacks(parseNow)
        main.postDelayed(parseNow, 140)
    }

    /** Live preview of what quick add understood, plus a way into the full editor. */
    private fun fillChips() {
        val row = panelChips ?: return
        row.removeAllViews()
        val c = chips
        if (c == null || draft.isBlank()) {
            row.visibility = View.GONE
            return
        }
        row.visibility = View.VISIBLE
        fun s(key: String): String? = if (c.isNull(key)) null else c.optString(key).takeIf { it.isNotEmpty() }
        s("dateLabel")?.let { row.addView(infoChip(it, null)) }
        s("time")?.let { row.addView(infoChip(it, null)) }
        s("repeatLabel")?.let { row.addView(infoChip("↻ $it", null)) }
        s("listName")?.let { name ->
            val dot = s("listColor")?.let { hex -> try { Color.parseColor(hex) } catch (_: Throwable) { null } }
            row.addView(infoChip(name, dot))
        }
        c.optJSONObject("sleep")?.let { sl ->
            val move = sl.optJSONObject("suggest")
            row.addView(chip("During sleep (${sl.optString("from")}–${sl.optString("to")}) · Move to morning") {
                if (move == null) return@chip
                val d = EditDraft(
                    null, s("title") ?: draft.trim(), s("listId"), move.optString("date"), move.optString("time"),
                    c.optJSONObject("repeat"), s("repeatLabel"), mutableListOf()
                )
                draft = ""
                chips = null
                addInput()?.setText("")
                fillChips()
                save(d)
            })
        }
        row.addView(chip("Details ›", selected = true) {
            val d = EditDraft(
                null, s("title") ?: draft.trim(), s("listId"), s("date"), s("time"),
                c.optJSONObject("repeat"), s("repeatLabel"), mutableListOf()
            )
            draft = ""
            chips = null
            openEditor(d)
        })
    }

    /** The quick add field in the panel. */
    private fun addInput(): EditText? {
        fun find(v: View?): EditText? = when (v) {
            is EditText -> v
            is ViewGroup -> (0 until v.childCount).firstNotNullOfOrNull { find(v.getChildAt(it)) }
            else -> null
        }
        return find(panelAdd)
    }

    // ---- Editor ------------------------------------------------------------------------------

    private fun openEditor(d: EditDraft) {
        editor = d
        switchMode(Mode.EDITOR)
    }

    private fun buildEditor(d: EditDraft, m: IslandModel): View {
        val card = card()

        // Top bar: back, title, save
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(iconButton(R.drawable.ic_island_back, "Back") { switchMode(Mode.PANEL) })
        top.addView(text(if (d.id == null) "New task" else "Edit task", 18f, cream, bold = true, serif = true).apply {
            setPadding(dp(12f), 0, 0, 0)
        }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(chip("Save", selected = true, big = true) { save(d) })
        card.addView(top)

        val msg = text("", 13f, late).apply {
            visibility = View.GONE
            setPadding(dp(4f), dp(6f), 0, 0)
        }
        editorMsg = msg
        card.addView(msg)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(6f), 0, dp(4f))
        }

        val title = field("Title", d.title, sp = 18f, serif = true).apply {
            addTextChangedListener(watcher { d.title = it })
            imeOptions = EditorInfo.IME_ACTION_NEXT
        }
        body.addView(title, fullWidth(top = 8f))

        val today = try { LocalDate.parse(m.day) } catch (_: Throwable) { LocalDate.now() }

        // "During sleep (23:00–07:00) · Move to morning", from the engine, under the time.
        val sleepWarn = text("", 13f, late, bold = true).apply {
            visibility = View.GONE
            setPadding(dp(4f), dp(8f), 0, 0)
        }
        var onSleepMove: () -> Unit = {}
        fun checkSleep() {
            val t = d.time
            val state = LiveStore.islandState(this)
            val seq = ++sleepSeq
            if (t == null || !m.full || state == null) {
                sleepWarn.visibility = View.GONE
                return
            }
            val ctx = this
            val date = d.date ?: m.day
            IslandEngine.post {
                val sl = IslandEngine.conflict(ctx, state, date, t)?.optJSONObject("sleep")
                IslandEngine.onMain {
                    if (!alive || seq != sleepSeq || editor !== d) return@onMain
                    val move = sl?.optJSONObject("suggest")
                    if (sl == null || move == null) {
                        sleepWarn.visibility = View.GONE
                        return@onMain
                    }
                    sleepWarn.text = "During sleep (${sl.optString("from")}–${sl.optString("to")}) · Move to morning"
                    sleepWarn.visibility = View.VISIBLE
                    sleepWarn.setOnClickListener {
                        Haptics.perform(it, "selection")
                        d.date = move.optString("date")
                        d.time = move.optString("time")
                        onSleepMove()
                    }
                }
            }
        }

        // Date
        body.addView(sectionLabel("Date", creamMuted))
        val dateRow = chipRow(body)
        fun fillDate() {
            checkSleep()
            dateRow.removeAllViews()
            val weekend = if (today.dayOfWeek == DayOfWeek.SATURDAY || today.dayOfWeek == DayOfWeek.SUNDAY) today
            else today.with(TemporalAdjusters.next(DayOfWeek.SATURDAY))
            val options = listOf(
                "Today" to today.toString(),
                "Tomorrow" to today.plusDays(1).toString(),
                "Weekend" to weekend.toString(),
                "Next week" to today.with(TemporalAdjusters.next(DayOfWeek.MONDAY)).toString(),
                "No date" to null,
            )
            val current = d.date
            val known = options.any { it.second == current }
            if (!known && current != null) dateRow.addView(chip(prettyDate(current), selected = true) { })
            options.forEach { (label, value) ->
                dateRow.addView(chip(label, selected = known && current == value) {
                    d.date = value
                    fillDate()
                })
            }
        }
        fillDate()

        // Time
        body.addView(sectionLabel("Time", creamMuted))
        val timeBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        body.addView(timeBox)
        fun fillTime() {
            checkSleep()
            timeBox.removeAllViews()
            val row = chipRow(timeBox)
            val presets = listOf("09:00", "12:00", "18:00", "21:00")
            val current = d.time
            row.addView(chip("None", selected = current == null) {
                d.time = null
                fillTime()
            })
            presets.forEach { t ->
                row.addView(chip(t, selected = current == t) {
                    d.time = t
                    fillTime()
                })
            }
            // Any other time: the wheel, same as in the app.
            row.addView(chip(if (current != null && current !in presets) current else "Other…", selected = current != null && current !in presets) {
                pickTime("Time", current, presets) { v ->
                    d.time = v
                    fillTime()
                }
            })
        }
        fillTime()
        body.addView(sleepWarn)
        onSleepMove = {
            fillDate()
            fillTime()
        }

        // Repeat
        body.addView(sectionLabel("Repeat", creamMuted))
        val repeatRow = chipRow(body)
        fun fillRepeat() {
            repeatRow.removeAllViews()
            val presets = listOf(
                "Never" to null,
                "Daily" to repeatOf("day"),
                "Weekdays" to repeatOf("week", 0, 1, 2, 3, 4),
                "Weekly" to repeatOf("week"),
                "Monthly" to repeatOf("month"),
                "Yearly" to repeatOf("year"),
            )
            val match = presets.firstOrNull { sameRepeat(it.second, d.repeat) }
            if (match == null) repeatRow.addView(chip(d.customRepeatLabel ?: "Custom", selected = true) { })
            presets.forEach { (label, value) ->
                repeatRow.addView(chip(label, selected = match?.first == label) {
                    d.repeat = value?.let { JSONObject(it.toString()) }
                    fillRepeat()
                })
            }
        }
        fillRepeat()

        // List
        if (m.lists.isNotEmpty()) {
            body.addView(sectionLabel("List", creamMuted))
            val listRow = chipRow(body)
            fun fillLists() {
                listRow.removeAllViews()
                listRow.addView(chip("None", selected = d.listId == null) {
                    d.listId = null
                    fillLists()
                })
                m.lists.forEach { l ->
                    listRow.addView(chip(l.name, selected = d.listId == l.id, dot = l.color) {
                        d.listId = l.id
                        fillLists()
                    })
                }
            }
            fillLists()
        }

        // Subtasks
        body.addView(sectionLabel("Subtasks", creamMuted))
        val subs = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        body.addView(subs)
        fun fillSubs() {
            subs.removeAllViews()
            d.subtasks.forEachIndexed { i, s ->
                subs.addView(LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(4f), dp(2f), 0, dp(2f))
                    addView(text("◦  $s", 14f, cream), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                    addView(text("✕", 15f, creamMuted).apply {
                        setPadding(dp(12f), dp(6f), dp(8f), dp(6f))
                        contentDescription = "Remove $s"
                        setOnClickListener { v ->
                            Haptics.perform(v, "light")
                            if (i < d.subtasks.size) d.subtasks.removeAt(i)
                            fillSubs()
                        }
                    })
                })
            }
        }
        fillSubs()
        val subInput = field("Add a subtask", "", sp = 14f).apply { imeOptions = EditorInfo.IME_ACTION_DONE }
        subInput.setOnEditorActionListener { v, actionId, _ ->
            if (actionId != EditorInfo.IME_ACTION_DONE) return@setOnEditorActionListener false
            val s = v.text.toString().trim()
            if (s.isNotEmpty()) {
                d.subtasks.add(s.take(120))
                v.text = ""
                fillSubs()
            }
            true
        }
        body.addView(subInput, fullWidth(top = 4f))

        // Linked notes: read and tick here, edit in the app.
        val notes = d.id?.let { tid -> m.all.firstOrNull { it.id == tid }?.notes }.orEmpty()
        if (notes.isNotEmpty()) {
            body.addView(sectionLabel("Notes", creamMuted))
            notes.forEach { body.addView(noteCard(it), fullWidth(top = 4f)) }
        }

        // Delete (two taps)
        val id = d.id
        if (id != null) {
            val del = text("Delete task", 14f, late, bold = true).apply {
                gravity = Gravity.CENTER
                setPadding(0, dp(12f), 0, dp(12f))
                background = rounded(ColorUtils.setAlphaComponent(late, 30), dp(18f).toFloat())
            }
            val disarm = Runnable {
                d.deleteArmed = false
                del.text = "Delete task"
            }
            del.setOnClickListener {
                if (!d.deleteArmed) {
                    Haptics.perform(it, "heavy")
                    d.deleteArmed = true
                    del.text = "Tap again to delete"
                    main.removeCallbacks(disarm)
                    main.postDelayed(disarm, 3000)
                } else {
                    main.removeCallbacks(disarm)
                    perform(JSONObject().put("type", "delete").put("id", id), undoable = true) { switchMode(Mode.PANEL) }
                }
            }
            body.addView(del, fullWidth(top = 16f))
        }

        val scroll = MaxHeightScrollView(this, (resources.displayMetrics.heightPixels * 0.52f).toInt()).apply {
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(body)
        }
        card.addView(scroll, fullWidth())
        if (id == null && d.title.isEmpty()) title.post {
            title.requestFocus()
            showKeyboard(title)
        }
        return frame(card)
    }

    private fun save(d: EditDraft) {
        if (d.title.isBlank()) {
            root?.let { Haptics.perform(it, "error") }
            showSnack("Give the task a name", withUndo = false)
            return
        }
        root?.let { Haptics.perform(it, "success") }
        perform(JSONObject().put("type", "update").put("task", d.payload()), undoable = true) { switchMode(Mode.PANEL) }
    }

    private fun repeatOf(unit: String, vararg weekdays: Int): JSONObject =
        JSONObject().put("every", 1).put("unit", unit).put("weekdays", JSONArray(weekdays.toList()))

    private fun sameRepeat(a: JSONObject?, b: JSONObject?): Boolean {
        if (a == null || b == null) return a == null && b == null
        fun days(o: JSONObject): List<Int> {
            val arr = o.optJSONArray("weekdays") ?: return emptyList()
            return (0 until arr.length()).map { arr.optInt(it) }.sorted()
        }
        return a.optString("unit") == b.optString("unit") && a.optInt("every", 1) == b.optInt("every", 1) && days(a) == days(b)
    }


    private fun prettyDate(day: String): String = try {
        LocalDate.parse(day).format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.getDefault()))
    } catch (_: Throwable) {
        day
    }

    // ---- Small builders ----------------------------------------------------------------------

    private fun watcher(onChange: (String) -> Unit) = object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
        override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
        override fun afterTextChanged(s: Editable?) {
            onChange(s?.toString().orEmpty())
        }
    }

    private fun fullWidth(top: Float = 0f) =
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }

    private fun field(hintText: String, value: String, sp: Float, serif: Boolean = false) = EditText(this).apply {
        hint = hintText
        setHintTextColor(ColorUtils.setAlphaComponent(creamMuted, 140))
        setTextColor(cream)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        if (serif) typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        isSingleLine = true
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
        setPadding(dp(14f), dp(10f), dp(14f), dp(10f))
        background = rounded(navyRaised, dp(14f).toFloat())
        setText(value)
        setSelection(value.length)
    }

    /** A horizontally scrolling row of chips, added to [parent]; returns the row to fill. */
    private fun chipRow(parent: LinearLayout): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        parent.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(row)
        }, fullWidth(top = 4f))
        return row
    }

    private fun chip(label: String, selected: Boolean = false, big: Boolean = false, dot: Int? = null, onTap: () -> Unit): View =
        TextView(this).apply {
            val value = SpannableStringBuilder()
            if (dot != null) {
                value.append("● ")
                value.setSpan(ForegroundColorSpan(ColorUtils.blendARGB(dot, cream, if (selected) 0f else 0.3f)), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            value.append(label)
            text = value
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (big) 14f else 13f)
            setTextColor(if (selected) navy else cream)
            typeface = Typeface.DEFAULT_BOLD
            isSingleLine = true
            val h = dp(if (big) 16f else 12f)
            val v = dp(if (big) 8f else 6f)
            setPadding(h, v, h, v)
            background = rounded(if (selected) accent else navyRaised, dp(16f).toFloat())
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
            setOnClickListener {
                Haptics.perform(it, "selection")
                onTap()
            }
        }

    private fun infoChip(label: String, dot: Int?): View = TextView(this).apply {
        val value = SpannableStringBuilder()
        if (dot != null) {
            value.append("● ")
            value.setSpan(ForegroundColorSpan(ColorUtils.blendARGB(dot, cream, 0.3f)), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        value.append(label)
        text = value
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(cream)
        isSingleLine = true
        setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
        background = GradientDrawable().apply {
            cornerRadius = dp(14f).toFloat()
            setStroke(dp(1f), ColorUtils.setAlphaComponent(cream, 60))
        }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
    }

    private fun rounded(color: Int, radius: Float) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius
    }

    private fun text(value: String, sp: Float, color: Int, bold: Boolean = false, serif: Boolean = false) = TextView(this).apply {
        text = value
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        setTextColor(color)
        isSingleLine = !serif && sp <= 13f
        typeface = when {
            serif -> Typeface.create(Typeface.SERIF, Typeface.BOLD)
            bold -> Typeface.DEFAULT_BOLD
            else -> Typeface.DEFAULT
        }
    }

    private fun iconButton(icon: Int, label: String, fill: Int = ColorUtils.setAlphaComponent(cream, 26), tint: Int = cream, onTap: () -> Unit): View =
        ImageView(this).apply {
            setImageResource(icon)
            imageTintList = ColorStateList.valueOf(tint)
            scaleType = ImageView.ScaleType.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(fill)
            }
            contentDescription = label
            layoutParams = LinearLayout.LayoutParams(dp(36f), dp(36f))
            setOnClickListener {
                Haptics.perform(it, "light")
                it.animate().scaleX(0.88f).scaleY(0.88f).setDuration(70).withEndAction {
                    it.animate().scaleX(1f).scaleY(1f).setDuration(120).start()
                    onTap()
                }.start()
            }
        }

    /** Root of the overlay window: Back steps out of the editor, then closes; outside touches close. */
    @SuppressLint("ViewConstructor")
    private inner class IslandRoot(context: Context) : FrameLayout(context) {
        override fun dispatchKeyEvent(event: KeyEvent): Boolean {
            if (isOpen(mode) && event.keyCode == KeyEvent.KEYCODE_BACK) {
                if (event.action == KeyEvent.ACTION_UP) {
                    if (picker != null) closePicker()
                    else if (tab == Tab.PLAN && mode == Mode.PANEL) { tab = Tab.TODAY; model?.let { fillTabs(); fillList(it) } }
                    else if (mode == Mode.EDITOR) switchMode(Mode.PANEL) else collapse()
                }
                return true
            }
            return super.dispatchKeyEvent(event)
        }

        @SuppressLint("ClickableViewAccessibility")
        override fun onTouchEvent(event: MotionEvent): Boolean {
            if (isOpen(mode) && (event.action == MotionEvent.ACTION_OUTSIDE || event.action == MotionEvent.ACTION_DOWN)) {
                collapse()
                return true
            }
            return super.onTouchEvent(event)
        }
    }

    private class MaxHeightScrollView(context: Context, private val maxHeight: Int) : ScrollView(context) {
        override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
            super.onMeasure(widthMeasureSpec, MeasureSpec.makeMeasureSpec(maxHeight, MeasureSpec.AT_MOST))
        }
    }

    /** Progress ring; [set] animates to a new value. */
    private class RingView(context: Context, private var value: Float, private var color: Int) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        private val box = RectF()

        fun set(target: Float, c: Int) {
            color = c
            if (target == value) {
                invalidate()
                return
            }
            ValueAnimator.ofFloat(value, target).apply {
                duration = 360
                interpolator = DecelerateInterpolator()
                addUpdateListener {
                    value = it.animatedValue as Float
                    invalidate()
                }
                start()
            }
        }

        override fun onDraw(canvas: Canvas) {
            val s = minOf(width, height).toFloat()
            val stroke = s * 0.15f
            paint.strokeWidth = stroke
            box.set(stroke / 2, stroke / 2, s - stroke / 2, s - stroke / 2)
            paint.color = Color.argb(46, 244, 238, 225)
            canvas.drawArc(box, 0f, 360f, false, paint)
            if (value > 0f) {
                paint.color = color
                canvas.drawArc(box, -90f, 360f * value.coerceIn(0f, 1f), false, paint)
            }
        }
    }

    /** Round check box that fills and draws its tick when completed. */
    private class CheckView(context: Context, private val ring: Int, private val fill: Int, tickColor: Int, done: Boolean) : View(context) {
        var checked = done
            private set
        private var progress = if (done) 1f else 0f
        private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val solid = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val tick = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            color = tickColor
        }
        private val path = Path()
        private val part = Path()

        fun animateChecked(onEnd: () -> Unit) {
            checked = true
            ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 320
                interpolator = DecelerateInterpolator()
                addUpdateListener {
                    progress = it.animatedValue as Float
                    invalidate()
                }
                addListener(object : AnimatorListenerAdapter() {
                    override fun onAnimationEnd(animation: Animator) {
                        postDelayed({ onEnd() }, 140)
                    }
                })
                start()
            }
            animate().scaleX(1.18f).scaleY(1.18f).setDuration(120).withEndAction {
                animate().scaleX(1f).scaleY(1f).setInterpolator(OvershootInterpolator(3f)).setDuration(220).start()
            }.start()
        }

        override fun onDraw(canvas: Canvas) {
            val s = minOf(width, height).toFloat()
            val r = s / 2f
            val sw = s * 0.08f
            stroke.strokeWidth = sw
            stroke.color = ring
            canvas.drawCircle(r, r, r - sw / 2, stroke)
            if (progress > 0f) {
                solid.color = fill
                canvas.drawCircle(r, r, (r - sw / 2) * progress.coerceAtMost(1f), solid)
                tick.strokeWidth = s * 0.11f
                path.reset()
                path.moveTo(s * 0.29f, s * 0.52f)
                path.lineTo(s * 0.44f, s * 0.67f)
                path.lineTo(s * 0.72f, s * 0.36f)
                val pm = PathMeasure(path, false)
                part.reset()
                pm.getSegment(0f, pm.length * progress, part, true)
                canvas.drawPath(part, tick)
            }
        }
    }
}
