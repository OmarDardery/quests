package com.oad.quests.capsule

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.service.notification.Condition
import org.json.JSONObject

/**
 * A task's focus can turn on a phone mode while it runs. Apps can't switch the system's own Bedtime or
 * Driving modes, so Quests keeps its own modes (Settings → Modes on Android 15+), one per kind, and turns
 * the right one on while a focus session runs and off when it ends, pauses or stops.
 * Needs Do Not Disturb access; without it this does nothing.
 */
object FocusModes {
    private const val PREFS = "quests_focus_modes"
    private const val KEY_LEGACY = "legacy_on"

    private data class Mode(val name: String, val type: Int, val says: String)

    // AutomaticZenRule.TYPE_* (API 35); plain ints so older SDKs compile and run.
    private val MODES = mapOf(
        "dnd" to Mode("Quests focus", 0, "During a Quests focus session"),
        "study" to Mode("Study", 5, "While you study in Quests"),
        "work" to Mode("Work", 5, "While you work in Quests"),
        "workout" to Mode("Workout", 0, "While you work out in Quests"),
        "drive" to Mode("Driving", 4, "While you drive, from Quests"),
    )

    fun allowed(context: Context): Boolean =
        context.getSystemService(NotificationManager::class.java)?.isNotificationPolicyAccessGranted == true

    /** The system page where the user lets Quests turn on Do Not Disturb. */
    fun accessIntent(): Intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /** The mode that should be on for this state right now, or null. */
    fun wanted(state: String?, now: Long = System.currentTimeMillis()): String? {
        val f = try { state?.let { JSONObject(it).optJSONObject("focus") } } catch (_: Throwable) { null } ?: return null
        val mode = f.optString("mode", "none")
        if (mode !in MODES) return null
        val ends = if (f.isNull("endsAt")) 0L else f.optLong("endsAt")
        return if (ends > now) mode else null
    }

    /** Turn on the wanted mode and every other Quests mode off. */
    fun sync(context: Context, state: String?) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        if (!nm.isNotificationPolicyAccessGranted) return
        val want = wanted(state)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                for (key in MODES.keys) {
                    val id = ruleId(context, nm, key, create = key == want) ?: continue
                    val on = key == want
                    nm.setAutomaticZenRuleState(id, Condition(uri(key), MODES.getValue(key).name, if (on) Condition.STATE_TRUE else Condition.STATE_FALSE))
                }
            } else {
                // Before Android 10: plain Do Not Disturb, and only undo what Quests turned on.
                val p = prefs(context)
                if (want != null && !p.getBoolean(KEY_LEGACY, false)) {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                    p.edit().putBoolean(KEY_LEGACY, true).apply()
                } else if (want == null && p.getBoolean(KEY_LEGACY, false)) {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
                    p.edit().putBoolean(KEY_LEGACY, false).apply()
                }
            }
        } catch (_: Throwable) {
            // Access was revoked mid-way, or the system refused the rule: leave the phone as it is.
        }
    }

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun uri(key: String): Uri = Uri.parse("condition://com.oad.quests/focus/$key")

    /** The saved rule for [key], re-made if the user deleted it; null if none and [create] is false. */
    private fun ruleId(context: Context, nm: NotificationManager, key: String, create: Boolean): String? {
        val p = prefs(context)
        val saved = p.getString(key, null)
        if (saved != null && nm.getAutomaticZenRule(saved) != null) return saved
        if (!create) return null
        val mode = MODES.getValue(key)
        val config = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component
            ?: ComponentName(context, PanelActivity::class.java)
        val rule = if (Build.VERSION.SDK_INT >= 35) {
            AutomaticZenRule.Builder(mode.name, uri(key))
                .setType(mode.type)
                .setConfigurationActivity(config)
                .setTriggerDescription(mode.says)
                .setIconResId(R.drawable.ic_live_timer)
                .setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                .setManualInvocationAllowed(false)
                .build()
        } else {
            @Suppress("DEPRECATION")
            AutomaticZenRule(mode.name, null, config, uri(key), null, NotificationManager.INTERRUPTION_FILTER_PRIORITY, true)
        }
        val id = nm.addAutomaticZenRule(rule) ?: return null
        p.edit().putString(key, id).apply()
        return id
    }
}
