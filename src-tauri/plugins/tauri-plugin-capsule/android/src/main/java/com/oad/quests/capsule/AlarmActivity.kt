package com.oad.quests.capsule

import android.animation.ValueAnimator
import android.app.Activity
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** The ring screen: over the lock screen, the time, Good morning, Snooze, and slide to dismiss. */
class AlarmActivity : Activity() {
    private val main = Handler(Looper.getMainLooper())
    private lateinit var clock: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= 33) {
            // Back does nothing here: the alarm is dismissed by sliding, or snoozed.
            onBackInvokedDispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT) { }
        }
        if (!AlarmRingService.active(this)) { finish(); return }
        AlarmRingService.onStop = { runOnUiThread { finish() } }
        setContentView(build())
        tick()
    }

    private fun dp(v: Float): Int = (v * resources.displayMetrics.density).toInt()

    private fun build(): View {
        val c = LiveStore.islandPrefs(this).colors
        @Suppress("DEPRECATION") // still how bar colours are set before Android 15
        run {
            window.statusBarColor = c.panel
            window.navigationBarColor = c.panel
        }
        val root = FrameLayout(this).apply { setBackgroundColor(c.panel) }
        val center = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }
        clock = TextView(this).apply {
            textSize = 84f
            setTextColor(c.text)
            typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
            letterSpacing = -0.03f
        }
        center.addView(clock)
        center.addView(TextView(this).apply {
            text = "Good morning"
            textSize = 26f
            setTextColor(c.muted)
            typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
        })
        root.addView(center, FrameLayout.LayoutParams(-1, -2, Gravity.TOP).apply { topMargin = dp(140f) })

        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24f), 0, dp(24f), dp(48f))
        }
        val snooze = TextView(this).apply {
            text = "Snooze ${AlarmRingService.snoozeMinutes(this@AlarmActivity)} min"
            textSize = 18f
            setTextColor(c.accent)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = GradientDrawable().apply { cornerRadius = dp(28f).toFloat(); setColor(c.raised) }
            setOnClickListener { AlarmRingService.snooze(this@AlarmActivity); finish() }
        }
        bottom.addView(snooze, LinearLayout.LayoutParams(-1, dp(56f)).apply { bottomMargin = dp(16f) })
        bottom.addView(slider(c), LinearLayout.LayoutParams(-1, dp(64f)))
        root.addView(bottom, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
        return root
    }

    /** A track with a round thumb: drag it to the end to dismiss. */
    private fun slider(c: IslandPalette): View {
        val track = FrameLayout(this).apply {
            background = GradientDrawable().apply { cornerRadius = dp(32f).toFloat(); setColor(c.raised) }
        }
        track.addView(TextView(this).apply {
            text = "Slide to dismiss"
            textSize = 16f
            setTextColor(c.muted)
            gravity = Gravity.CENTER
        }, FrameLayout.LayoutParams(-1, -1))
        val size = dp(56f)
        val thumb = TextView(this).apply {
            text = "→"
            textSize = 22f
            gravity = Gravity.CENTER
            setTextColor(c.panel)
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(c.accent) }
        }
        track.addView(thumb, FrameLayout.LayoutParams(size, size, Gravity.CENTER_VERTICAL or Gravity.START).apply { leftMargin = dp(4f) })
        var downX = 0f
        thumb.setOnTouchListener { v, e ->
            val max = (track.width - size - dp(8f)).toFloat().coerceAtLeast(1f)
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX - v.translationX; true }
                MotionEvent.ACTION_MOVE -> { v.translationX = (e.rawX - downX).coerceIn(0f, max); true }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (v.translationX >= max * 0.85f) {
                        v.translationX = max
                        AlarmRingService.dismiss(this)
                        finish()
                    } else {
                        ValueAnimator.ofFloat(v.translationX, 0f).apply {
                            duration = 220
                            addUpdateListener { a -> v.translationX = a.animatedValue as Float }
                        }.start()
                    }
                    true
                }
                else -> false
            }
        }
        return track
    }

    private fun tick() {
        clock.text = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
        main.postDelayed({ tick() }, 10_000L)
    }

    @Deprecated("Back is ignored while the alarm rings")
    override fun onBackPressed() { }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        if (AlarmRingService.onStop != null && isFinishing) AlarmRingService.onStop = null
        super.onDestroy()
    }
}
