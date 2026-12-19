package com.oad.quests.capsule

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Today's calendar events for the Live Update's timeline. Read on the phone each time it's drawn, never
 * saved or sent anywhere. Declined events and hidden calendars are left out.
 */
internal object CalendarReader {
    private const val HOUR = 3_600_000L

    fun allowed(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED

    /** Events from 12 h ago to 24 h ahead, as the engine's CalEvent list. Empty without permission. */
    fun events(context: Context, now: Long = System.currentTimeMillis()): JSONArray {
        val out = JSONArray()
        if (!allowed(context)) return out
        val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().also {
            ContentUris.appendId(it, now - 12 * HOUR)
            ContentUris.appendId(it, now + 24 * HOUR)
        }.build()
        val cols = arrayOf(
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
        )
        val where = "${CalendarContract.Instances.VISIBLE} = 1 AND ${CalendarContract.Instances.SELF_ATTENDEE_STATUS} != ${CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED}"
        try {
            context.contentResolver.query(uri, cols, where, null, "${CalendarContract.Instances.BEGIN} ASC")?.use { c ->
                while (c.moveToNext() && out.length() < 40) {
                    out.put(
                        JSONObject()
                            .put("title", c.getString(0) ?: "")
                            .put("start", c.getLong(1))
                            .put("end", c.getLong(2))
                            .put("allDay", c.getInt(3) == 1)
                    )
                }
            }
        } catch (_: Throwable) { }
        return out
    }
}
