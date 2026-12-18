package com.oad.quests.capsule

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import androidx.core.graphics.ColorUtils
import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.sin

internal data class IslandDialSegment(val kind: String, val from: Long, val to: Long)
internal data class IslandDialMark(val at: Long, val color: Int, val done: Boolean, val next: Boolean, val lane: Int)

/** The panel's mini dial: now −2 h to now +4 h, from the engine's view.dial. */
internal data class IslandDial(val from: Long, val to: Long, val now: Long, val segments: List<IslandDialSegment>, val marks: List<IslandDialMark>) {
    companion object {
        fun from(o: JSONObject?): IslandDial? {
            if (o == null) return null
            val segs = o.optJSONArray("segments")
            val marks = o.optJSONArray("marks")
            fun color(hex: String): Int = try { Color.parseColor(hex) } catch (_: Throwable) { 0xFF6B7785.toInt() }
            return IslandDial(
                from = o.optLong("from"), to = o.optLong("to"), now = o.optLong("now"),
                segments = if (segs == null) emptyList() else (0 until segs.length()).mapNotNull { segs.optJSONObject(it) }
                    .map { IslandDialSegment(it.optString("kind"), it.optLong("from"), it.optLong("to")) },
                marks = if (marks == null) emptyList() else (0 until marks.length()).mapNotNull { marks.optJSONObject(it) }
                    .map { IslandDialMark(it.optLong("at"), color(it.optString("color")), it.optBoolean("done"), it.optBoolean("next"), it.optInt("lane")) },
            ).takeIf { it.to > it.from }
        }
    }
}

/** A shallow arc across the panel, like the Today header in the app. */
internal class DialView(context: Context, private val palette: IslandPalette) : View(context) {
    private var dial: IslandDial? = null
    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val box = RectF()
    private val density = resources.displayMetrics.density

    fun set(d: IslandDial?) {
        dial = d
        visibility = if (d == null) GONE else VISIBLE
        contentDescription = d?.let { dd ->
            val next = dd.marks.firstOrNull { it.next }
            "Your next 6 hours, ${dd.marks.size} timed tasks" + if (next != null) ", next task at ${java.text.SimpleDateFormat("HH:mm", java.util.Locale.getDefault()).format(java.util.Date(next.at))}" else ""
        }
        invalidate()
    }

    private fun dp(v: Float) = v * density

    override fun onDraw(canvas: Canvas) {
        val d = dial ?: return
        val w = width.toFloat()
        val theta = Math.toRadians(30.0)
        val pad = dp(12f)
        val r = ((w / 2 - pad) / sin(theta)).toFloat()
        val cx = w / 2
        val cy = dp(12f) + r
        val span = (d.to - d.from).toDouble()
        fun ang(ms: Long) = -theta + (ms - d.from) / span * 2 * theta
        fun deg(a: Double) = Math.toDegrees(a).toFloat() - 90f
        box.set(cx - r, cy - r, cx + r, cy + r)
        fun arc(a0: Double, a1: Double, color: Int, width: Float) {
            stroke.color = color
            stroke.strokeWidth = width
            canvas.drawArc(box, deg(a0), Math.toDegrees(a1 - a0).toFloat(), false, stroke)
        }
        stroke.strokeCap = Paint.Cap.ROUND
        arc(-theta, theta, palette.raised, dp(6f))
        stroke.strokeCap = Paint.Cap.BUTT
        for (s in d.segments) {
            val c = when (s.kind) {
                "sleep" -> ColorUtils.setAlphaComponent(palette.accent, 90)
                "winddown" -> ColorUtils.setAlphaComponent(palette.muted, 70)
                "morning" -> 0xC8E0B04A.toInt()
                else -> 0xC8A98BE0.toInt()
            }
            arc(ang(s.from), ang(s.to), c, dp(6f))
        }
        stroke.strokeCap = Paint.Cap.ROUND
        arc(-theta, ang(d.now), ColorUtils.setAlphaComponent(palette.accent, 70), dp(6f))
        // Now tick
        val an = ang(d.now)
        stroke.color = palette.accent
        stroke.strokeWidth = dp(2f)
        canvas.drawLine(
            cx + (r + dp(7f)) * sin(an).toFloat(), cy - (r + dp(7f)) * cos(an).toFloat(),
            cx + (r - dp(7f)) * sin(an).toFloat(), cy - (r - dp(7f)) * cos(an).toFloat(), stroke,
        )
        for (m in d.marks) {
            val a = ang(m.at)
            val rr = r - m.lane * dp(9f)
            val x = cx + rr * sin(a).toFloat()
            val y = cy - rr * cos(a).toFloat()
            val dot = if (m.next) dp(4.5f) else dp(3.5f)
            fill.color = if (m.done) m.color else palette.panel
            canvas.drawCircle(x, y, dot, fill)
            stroke.color = m.color
            stroke.strokeWidth = dp(1.8f)
            canvas.drawCircle(x, y, dot, stroke)
            if (m.next) {
                stroke.color = ColorUtils.setAlphaComponent(m.color, 110)
                canvas.drawCircle(x, y, dot + dp(3f), stroke)
            }
        }
    }
}
