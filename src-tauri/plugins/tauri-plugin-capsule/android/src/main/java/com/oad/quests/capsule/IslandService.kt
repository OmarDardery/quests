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
import android.provider.Settings
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextUtils
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import java.lang.ref.WeakReference
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The floating island: a pill under the status bar, drawn over other apps, that springs open
 * into a panel with today's tasks, quick add and a way into the app. Works with the app closed:
 * it reads the same agenda as the capsule and writes to the same action queue.
 */
class IslandService : Service() {

    companion object {
        @Volatile
        private var instance: WeakReference<IslandService>? = null

        @Volatile
        private var appVisible = false

        val running: Boolean get() = instance?.get() != null

        fun canDraw(context: Context): Boolean = Settings.canDrawOverlays(context)

        /** Start, stop or refresh the island to match settings. Safe from any thread. */
        fun sync(context: Context) {
            val app = context.applicationContext
            val want = LiveStore.islandEnabled(app) && canDraw(app) && LiveStore.load(app) != null
            val svc = instance?.get()
            when {
                want && svc == null -> try {
                    ContextCompat.startForegroundService(app, Intent(app, IslandService::class.java))
                } catch (_: Throwable) {
                    // Not allowed from the background right now; the next sync from the app starts it.
                }
                !want && svc != null -> svc.stopSelf()
                else -> svc?.postRefresh()
            }
        }

        /** The Quests app is on screen: hide the island so it doesn't cover the app's own header. */
        fun setAppVisible(visible: Boolean) {
            appVisible = visible
            instance?.get()?.postRefresh()
        }
    }

    // ---- Brand colours (navy panel in both themes, like the status bar island) ----------
    private val navy = 0xFF112940.toInt()
    private val navyRaised = 0xFF1B3350.toInt()
    private val cream = 0xFFF4EEE1.toInt()
    private val creamMuted = 0xFFD3C8B2.toInt()
    private val accent = 0xFF8EB8FF.toInt()
    private val success = 0xFF8FD18F.toInt()

    private val main = Handler(Looper.getMainLooper())
    private lateinit var wm: WindowManager
    private var root: IslandRoot? = null
    private var expanded = false
    private var showDone = false
    private var draft = ""
    private var busy = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = WeakReference(this)
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        val n = LiveStore.foregroundNotification(this)
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, n)
        }
        postRefresh()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        postRefresh()
        return START_STICKY
    }

    override fun onDestroy() {
        instance = null
        main.removeCallbacksAndMessages(null)
        removeWindow()
        // Keep the capsule notification (if enabled) after the island goes away.
        stopForeground(STOP_FOREGROUND_DETACH)
        LiveStore.postCapsule(this)
        super.onDestroy()
    }

    fun postRefresh() {
        main.post { if (!busy) render() }
    }

    // ---- Window ----------------------------------------------------------------------------

    private fun dp(v: Float): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        return if (id > 0) resources.getDimensionPixelSize(id) else dp(24f)
    }

    private fun params(open: Boolean): WindowManager.LayoutParams {
        val type = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        var flags = WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
        flags = if (open) {
            flags or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or WindowManager.LayoutParams.FLAG_DIM_BEHIND
        } else {
            flags or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        return WindowManager.LayoutParams(
            if (open) WindowManager.LayoutParams.MATCH_PARENT else WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type, flags, PixelFormat.TRANSLUCENT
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

    private fun ensureWindow(): IslandRoot {
        root?.let { return it }
        val r = IslandRoot(this)
        try {
            wm.addView(r, params(expanded))
        } catch (_: Throwable) {
            // Permission revoked between checks.
            stopSelf()
        }
        root = r
        return r
    }

    private fun removeWindow() {
        root?.let { r ->
            hideKeyboard(r)
            try { wm.removeViewImmediate(r) } catch (_: Throwable) { }
        }
        root = null
    }

    private fun setWindowOpen(open: Boolean) {
        val r = root ?: return
        try { wm.updateViewLayout(r, params(open)) } catch (_: Throwable) { }
    }

    // ---- State -----------------------------------------------------------------------------

    private fun render() {
        val view = LiveStore.dayView(this)
        val hidden = view != null && LiveStore.islandHiddenDay(this) == view.day
        if (appVisible || view == null || hidden || !canDraw(this)) {
            if (expanded) expanded = false
            removeWindow()
            return
        }
        val r = ensureWindow()
        r.removeAllViews()
        if (expanded) r.addView(buildPanel(view)) else r.addView(buildPill(view))
    }

    private fun expand() {
        if (expanded) return
        val r = root ?: return
        Haptics.perform(r, "light")
        expanded = true
        showDone = false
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
        if (!expanded) return
        val r = root ?: return
        hideKeyboard(r)
        val panel = r.getChildAt(0)
        busy = true
        val finish = {
            busy = false
            expanded = false
            setWindowOpen(false)
            render()
            root?.getChildAt(0)?.let { pill ->
                pill.scaleX = 0.85f; pill.scaleY = 0.85f
                pill.animate().scaleX(1f).scaleY(1f).setInterpolator(OvershootInterpolator(2f)).setDuration(260).start()
            }
        }
        if (panel == null) { finish(); return }
        panel.pivotY = 0f
        panel.pivotX = panel.width / 2f
        panel.animate().scaleX(0.35f).scaleY(0.12f).alpha(0f)
            .setInterpolator(AccelerateInterpolator(1.4f)).setDuration(200)
            .setListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) { panel.animate().setListener(null); finish() }
            }).start()
    }

    private fun changed() {
        LiveStore.postCapsule(this)
        CapsulePlugin.notifyQueueChanged()
    }

    private fun openApp() {
        val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        expanded = false
        try { startActivity(launch) } catch (_: Throwable) { }
        setWindowOpen(false)
        render()
    }

    private fun hideKeyboard(v: View) {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(v.windowToken, 0)
    }

    // ---- Pill ------------------------------------------------------------------------------

    @SuppressLint("ClickableViewAccessibility")
    private fun buildPill(view: DayView): View {
        val total = view.items.size
        val open = view.open
        val pill = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(6f), dp(14f), dp(6f))
            background = rounded(navy, dp(20f).toFloat())
            elevation = dp(6f).toFloat()
            minimumHeight = dp(34f)
        }
        val ring = RingView(this, if (total == 0) 0f else view.doneCount / total.toFloat(), if (open.isEmpty() && total > 0) success else accent)
        pill.addView(ring, LinearLayout.LayoutParams(dp(20f), dp(20f)).apply { marginEnd = dp(8f) })

        val label = when {
            total == 0 -> "Nothing due"
            open.isEmpty() -> "All done"
            else -> "${open.size} left"
        }
        pill.addView(text(label, 13f, cream, bold = true))
        val next = open.firstOrNull()
        if (next != null) {
            pill.addView(text("  ·  ", 13f, creamMuted))
            pill.addView(text(next.title, 13f, creamMuted).apply {
                maxWidth = dp(170f)
                ellipsize = TextUtils.TruncateAt.END
            })
        }

        pill.setOnClickListener { expand() }
        pill.setOnLongClickListener {
            Haptics.perform(it, "heavy")
            LiveStore.setIslandHiddenDay(this, view.day)
            it.animate().scaleX(0.2f).scaleY(0.2f).alpha(0f).setDuration(180).withEndAction { render() }.start()
            true
        }
        pill.contentDescription = "$label. Tap to open, long-press to hide for today"

        return FrameLayout(this).apply {
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
            clipToPadding = false
            addView(pill, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT))
        }
    }

    // ---- Panel -----------------------------------------------------------------------------

    private fun buildPanel(view: DayView): View {
        val total = view.items.size
        val open = view.open
        val streak = LiveStore.streakDays(this)

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
            background = rounded(navy, dp(28f).toFloat())
            elevation = dp(12f).toFloat()
            isClickable = true // swallow taps so they don't count as outside
        }

        // Header
        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(
            RingView(this, if (total == 0) 0f else view.doneCount / total.toFloat(), if (open.isEmpty() && total > 0) success else accent),
            LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(12f) }
        )
        val titles = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val title = when {
            total == 0 -> "Nothing due today"
            open.isEmpty() -> "All done"
            else -> "${open.size} left today"
        }
        titles.addView(text(title, 20f, cream, bold = true, serif = true))
        val date = SimpleDateFormat("EEEE d MMM", Locale.getDefault()).format(Date())
        val sub = buildString {
            append(date)
            if (total > 0) append(" · ${view.doneCount} of $total done")
            if (streak > 0) append(" · $streak-day streak")
        }
        titles.addView(text(sub, 12f, creamMuted))
        head.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        head.addView(iconButton(R.drawable.ic_island_open, "Open Quests") { openApp() })
        head.addView(iconButton(R.drawable.ic_island_up, "Close") { collapse() }, LinearLayout.LayoutParams(dp(36f), dp(36f)).apply { marginStart = dp(6f) })
        card.addView(head)

        // Tasks
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        open.forEach { list.addView(taskRow(view.day, it)) }
        val done = view.items.filter { it.done }
        if (done.isNotEmpty()) {
            val toggle = text(if (showDone) "Hide done · ${done.size}" else "Done · ${done.size}", 13f, creamMuted, bold = true).apply {
                setPadding(0, dp(10f), 0, dp(6f))
                setOnClickListener {
                    Haptics.perform(it, "selection")
                    showDone = !showDone
                    render()
                }
            }
            list.addView(toggle)
            if (showDone) done.forEach { list.addView(taskRow(view.day, it)) }
        }
        if (open.isEmpty() && total > 0) {
            list.addView(text("Everything due today is done. Nice.", 14f, creamMuted).apply { setPadding(0, dp(12f), 0, dp(4f)) }, 0)
        }
        val scroll = MaxHeightScrollView(this, (resources.displayMetrics.heightPixels * 0.42f).toInt()).apply {
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(list)
        }
        card.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(6f) })

        // Quick add
        card.addView(addRow(view.day), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12f) })

        return FrameLayout(this).apply {
            setPadding(dp(10f), dp(4f), dp(10f), dp(16f))
            clipToPadding = false
            val maxW = dp(480f)
            val w = minOf(resources.displayMetrics.widthPixels - dp(20f), maxW)
            addView(card, FrameLayout.LayoutParams(w, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL))
        }
    }

    private fun taskRow(day: String, task: AgendaTask): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(9f), 0, dp(9f))
            alpha = if (task.done) 0.55f else 1f
        }
        val check = CheckView(this, ColorUtils.blendARGB(task.color, cream, 0.45f), accent, task.done)
        row.addView(check, LinearLayout.LayoutParams(dp(26f), dp(26f)).apply { marginEnd = dp(12f) })
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.addView(text(task.title, 15f, cream).apply {
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            if (task.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
        })
        val meta = SpannableStringBuilder()
        task.time?.let { meta.append(it) }
        if (task.listName.isNotEmpty()) {
            if (meta.isNotEmpty()) meta.append("  ")
            val start = meta.length
            meta.append("● ")
            meta.setSpan(ForegroundColorSpan(ColorUtils.blendARGB(task.color, cream, 0.3f)), start, start + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            meta.append(task.listName)
        }
        if (meta.isNotEmpty()) col.addView(TextView(this).apply {
            setText(meta)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(creamMuted)
        })
        row.addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        if (!task.done) {
            check.setOnClickListener {
                if (check.checked) return@setOnClickListener
                Haptics.perform(it, "success")
                busy = true
                check.animateChecked {
                    row.animate().alpha(0f).translationX(dp(24f).toFloat()).setDuration(220).withEndAction {
                        if (!LiveStore.isDone(this, task.id, day)) LiveStore.enqueue(this, "done", task.id, day, "")
                        busy = false
                        changed()
                    }.start()
                }
            }
            check.contentDescription = "Complete ${task.title}"
            row.setOnClickListener { openApp() }
        }
        return row
    }

    private fun addRow(day: String): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(4f), dp(5f), dp(4f))
            background = rounded(navyRaised, dp(22f).toFloat())
        }
        val input = EditText(this).apply {
            hint = "Add a task for today"
            setHintTextColor(ColorUtils.setAlphaComponent(creamMuted, 150))
            setTextColor(cream)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            background = null
            isSingleLine = true
            imeOptions = EditorInfo.IME_ACTION_DONE
            setText(draft)
            setSelection(draft.length)
            addTextChangedListener(object : android.text.TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
                override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {}
                override fun afterTextChanged(s: android.text.Editable?) { draft = s?.toString().orEmpty() }
            })
        }
        val send = iconButton(R.drawable.ic_island_send, "Add", fill = accent, tint = navy) {
            submit(day, input)
        }
        input.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) { submit(day, input); true } else false
        }
        row.addView(input, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        row.addView(send, LinearLayout.LayoutParams(dp(34f), dp(34f)))
        return row
    }

    private fun submit(day: String, input: EditText) {
        val title = input.text.toString().trim()
        if (title.isEmpty()) {
            Haptics.perform(input, "error")
            return
        }
        Haptics.perform(input, "success")
        LiveStore.enqueue(this, "add", "n-" + System.currentTimeMillis().toString(36), day, title.take(120))
        draft = ""
        input.setText("")
        changed()
    }

    // ---- Small builders --------------------------------------------------------------------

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
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(fill) }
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

    /** Root of the overlay window: closes the panel on Back and on touches outside it. */
    @SuppressLint("ViewConstructor")
    private inner class IslandRoot(context: Context) : FrameLayout(context) {
        override fun dispatchKeyEvent(event: KeyEvent): Boolean {
            if (expanded && event.keyCode == KeyEvent.KEYCODE_BACK) {
                if (event.action == KeyEvent.ACTION_UP) collapse()
                return true
            }
            return super.dispatchKeyEvent(event)
        }

        @SuppressLint("ClickableViewAccessibility")
        override fun onTouchEvent(event: MotionEvent): Boolean {
            if (expanded && (event.action == MotionEvent.ACTION_OUTSIDE || event.action == MotionEvent.ACTION_DOWN)) {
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

    /** Progress ring. */
    private class RingView(context: Context, private val value: Float, private val color: Int) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
        private val box = RectF()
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
    private class CheckView(context: Context, private val ring: Int, private val fill: Int, done: Boolean) : View(context) {
        var checked = done
            private set
        private var progress = if (done) 1f else 0f
        private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val solid = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val tick = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND; color = 0xFF112940.toInt()
        }
        private val path = Path()
        private val part = Path()

        fun animateChecked(onEnd: () -> Unit) {
            checked = true
            ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 320
                interpolator = DecelerateInterpolator()
                addUpdateListener { progress = it.animatedValue as Float; invalidate() }
                addListener(object : AnimatorListenerAdapter() {
                    override fun onAnimationEnd(animation: Animator) { postDelayed({ onEnd() }, 140) }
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
