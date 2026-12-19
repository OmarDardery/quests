package com.oad.quests.capsule

import android.Manifest
import android.app.Activity
import android.app.Application
import android.content.ClipData
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import app.tauri.annotation.ActivityCallback
import java.io.File
import android.os.Bundle
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import org.json.JSONObject
import androidx.core.app.NotificationManagerCompat
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.lang.ref.WeakReference

@InvokeArg
class HapticArgs {
    var kind: String = "light"
}

@InvokeArg
class ShareBackupArgs {
    var json: String = ""
    var fileName: String = "quests-backup.json"
    /** Binary content (the Claude skill zip) instead of [json]. */
    var base64: String? = null
    var mime: String? = null
    var title: String? = null
}

@InvokeArg
class PickAlarmSoundArgs {
    var current: String? = null
}

@InvokeArg
class OpenUrlArgs {
    var url: String = ""
}

@InvokeArg
class SendTextArgs {
    var text: String = ""
    var pkg: String? = null
}

@TauriPlugin(
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "postNotifications"
        ),
        Permission(
            strings = [Manifest.permission.READ_CALENDAR],
            alias = "calendar"
        )
    ]
)
class CapsulePlugin(private val activity: Activity) : Plugin(activity) {

    companion object {
        /** Claude, ChatGPT and Gemini (also listed under <queries> in the manifest). */
        private val AI_PACKAGES = listOf("com.anthropic.claude", "com.openai.chatgpt", "com.google.android.apps.bard")

        @Volatile
        private var activeInstance: WeakReference<CapsulePlugin>? = null

        /** Tell a running app that the notification queue changed, so it can drain it now. */
        fun notifyQueueChanged() {
            val instance = activeInstance?.get() ?: return
            try {
                instance.trigger("queue-changed", JSObject())
            } catch (_: Throwable) {
                // The WebView may be gone; the app drains on next open anyway.
            }
        }
    }

    /** A screen the app was asked to open (from a notification), handed over by drainQueue. */
    private var pendingOpen: String? = null

    private fun takeOpen(intent: Intent?) {
        val open = intent?.getStringExtra(LiveStore.EXTRA_OPEN) ?: return
        intent.removeExtra(LiveStore.EXTRA_OPEN)
        pendingOpen = open
    }

    override fun onNewIntent(intent: Intent) {
        takeOpen(intent)
        if (pendingOpen != null) notifyQueueChanged()
    }

    override fun load(webView: WebView) {
        super.load(webView)
        activeInstance = WeakReference(this)
        takeOpen(activity.intent)
        CapsuleNotificationBuilder.ensureChannels(activity)
        // Hide the floating island while Quests itself is on screen, and pick up a newly granted
        // "Display over other apps" permission when the user comes back from Settings.
        activity.application.registerActivityLifecycleCallbacks(object : Application.ActivityLifecycleCallbacks {
            override fun onActivityResumed(a: Activity) {
                if (a !== activity) return
                LiveStore.clearIslandHidden(activity)
                IslandService.setAppVisible(true)
                IslandService.sync(activity)
            }
            override fun onActivityPaused(a: Activity) {
                if (a !== activity) return
                IslandService.setAppVisible(false)
                IslandService.sync(activity)
            }
            override fun onActivityCreated(a: Activity, b: Bundle?) {}
            override fun onActivityStarted(a: Activity) {}
            override fun onActivityStopped(a: Activity) {}
            override fun onActivitySaveInstanceState(a: Activity, b: Bundle) {}
            override fun onActivityDestroyed(a: Activity) {}
        })
        IslandService.setAppVisible(true)
    }

    /** Writes the backup to a file and opens the share sheet, where "Save to Drive" lives. */
    @Command
    fun shareBackup(invoke: Invoke) {
        val args = invoke.parseArgs(ShareBackupArgs::class.java)
        try {
            val dir = File(activity.cacheDir, "backups")
            dir.mkdirs()
            dir.listFiles()?.forEach { it.delete() }
            val name = args.fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").ifEmpty { "quests-backup.json" }
            val file = File(dir, name)
            val bytes = args.base64?.let { android.util.Base64.decode(it, android.util.Base64.DEFAULT) }
            if (bytes != null) file.writeBytes(bytes) else file.writeText(args.json)
            val uri = FileProvider.getUriForFile(activity, activity.packageName + ".quests.backups", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = args.mime ?: "application/json"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_TITLE, name)
                clipData = ClipData.newRawUri(name, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            activity.startActivity(Intent.createChooser(send, args.title ?: "Save Quests backup"))
            invoke.resolve()
        } catch (e: Throwable) {
            invoke.reject("Couldn't share the file: ${e.message}")
        }
    }

    /** Opens an AI app (or the share sheet) with the brain dump prompt typed in. */
    @Command
    fun sendText(invoke: Invoke) {
        val args = invoke.parseArgs(SendTextArgs::class.java)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, args.text)
        }
        try {
            val pkg = args.pkg
            if (pkg != null) activity.startActivity(send.setPackage(pkg))
            else activity.startActivity(Intent.createChooser(send, "Send to"))
            invoke.resolve()
        } catch (e: Throwable) {
            invoke.reject("Couldn't open that app")
        }
    }

    @Command
    fun openUrl(invoke: Invoke) {
        val url = invoke.parseArgs(OpenUrlArgs::class.java).url
        val mail = url.startsWith("mailto:")
        if (!mail && !url.startsWith("https://") && !url.startsWith("http://")) return invoke.reject("Not a link")
        try {
            activity.startActivity(Intent(if (mail) Intent.ACTION_SENDTO else Intent.ACTION_VIEW, android.net.Uri.parse(url)))
            invoke.resolve()
        } catch (e: Throwable) {
            invoke.reject(if (mail) "No email app found" else "No app can open that link")
        }
    }

    private fun aiApps(): JSArray {
        val out = JSArray()
        for (pkg in AI_PACKAGES) {
            val probe = Intent(Intent.ACTION_SEND).setType("text/plain").setPackage(pkg)
            val found = try { activity.packageManager.queryIntentActivities(probe, 0).isNotEmpty() } catch (_: Throwable) { false }
            if (found) out.put(pkg)
        }
        return out
    }

    /** Lets the user pick a backup file (from Drive, Downloads, anywhere) and returns its text. */
    @Command
    fun pickBackup(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        startActivityForResult(invoke, intent, "backupPicked")
    }

    @ActivityCallback
    private fun backupPicked(invoke: Invoke, result: ActivityResult) {
        val out = JSObject()
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            out.put("text", JSONObject.NULL)
            invoke.resolve(out)
            return
        }
        try {
            val bytes = activity.contentResolver.openInputStream(uri)?.use { input ->
                val buf = input.readBytes()
                if (buf.size > 20 * 1024 * 1024) throw IllegalStateException("That file is too large to be a Quests backup")
                buf
            } ?: throw IllegalStateException("Couldn't open that file")
            out.put("text", String(bytes, Charsets.UTF_8))
            invoke.resolve(out)
        } catch (e: Throwable) {
            invoke.reject(e.message ?: "Couldn't read that file")
        }
    }

    /** The system alarm-sound picker. Resolves { picked, uri, title }; uri null = the default alarm sound. */
    @Command
    fun pickAlarmSound(invoke: Invoke) {
        val args = invoke.parseArgs(PickAlarmSoundArgs::class.java)
        val current = args.current?.let { Uri.parse(it) } ?: Settings.System.DEFAULT_ALARM_ALERT_URI
        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Wake alarm sound")
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, current)
        }
        try {
            startActivityForResult(invoke, intent, "alarmSoundPicked")
        } catch (e: Throwable) {
            invoke.reject("No sound picker on this phone")
        }
    }

    @ActivityCallback
    private fun alarmSoundPicked(invoke: Invoke, result: ActivityResult) {
        val out = JSObject()
        if (result.resultCode != Activity.RESULT_OK) {
            out.put("picked", false)
            invoke.resolve(out)
            return
        }
        val uri: Uri? = if (Build.VERSION.SDK_INT >= 33) {
            result.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java)
        } else {
            @Suppress("DEPRECATION")
            result.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
        }
        out.put("picked", true)
        if (uri == null || uri == Settings.System.DEFAULT_ALARM_ALERT_URI) {
            out.put("uri", JSONObject.NULL)
            out.put("title", "Default alarm sound")
        } else {
            out.put("uri", uri.toString())
            out.put("title", try { RingtoneManager.getRingtone(activity, uri)?.getTitle(activity) ?: "Alarm sound" } catch (_: Throwable) { "Alarm sound" })
        }
        invoke.resolve(out)
    }

    /** Android 14+: the "Full-screen notifications" switch for Quests, needed for the ring screen. */
    @Command
    fun openFullScreenSettings(invoke: Invoke) {
        try {
            val intent = if (Build.VERSION.SDK_INT >= 34) {
                Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + activity.packageName))
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.packageName))
            }
            activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) { }
        invoke.resolve()
    }

    /** Opens "Display over other apps" for Quests, which the floating island needs. */
    @Command
    fun openOverlaySettings(invoke: Invoke) {
        val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + activity.packageName)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            activity.startActivity(intent)
        } catch (_: Throwable) {
            try {
                activity.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: Throwable) { }
        }
        invoke.resolve()
    }

    /** The system page that lets Quests turn on Do Not Disturb (focus modes). */
    @Command
    fun openDndSettings(invoke: Invoke) {
        try { activity.startActivity(FocusModes.accessIntent()) } catch (_: Throwable) { }
        invoke.resolve()
    }

    @Command
    fun getCapsuleStatus(invoke: Invoke) {
        invoke.resolve(buildStatusObject())
    }

    @Command
    fun requestCapsulePermissions(invoke: Invoke) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasPostNotificationPermission()) {
            requestPermissionForAlias("postNotifications", invoke, "notificationsPermissionCallback")
        } else {
            invoke.resolve(buildStatusObject())
        }
    }

    @PermissionCallback
    private fun notificationsPermissionCallback(invoke: Invoke) {
        // Resolve with the current status either way so the UI reflects what was granted,
        // and post the capsule now if the user just allowed notifications.
        if (getPermissionState("postNotifications") == PermissionState.GRANTED) {
            LiveStore.postCapsule(activity)
        }
        invoke.resolve(buildStatusObject())
    }

    /** Calendar on the Live Update's timeline: asks once, then resolves with the status either way. */
    @Command
    fun requestCalendar(invoke: Invoke) {
        if (CalendarReader.allowed(activity)) {
            LiveStore.postCapsule(activity)
            invoke.resolve(buildStatusObject())
        } else {
            requestPermissionForAlias("calendar", invoke, "calendarPermissionCallback")
        }
    }

    @PermissionCallback
    private fun calendarPermissionCallback(invoke: Invoke) {
        if (CalendarReader.allowed(activity)) LiveStore.postCapsule(activity)
        invoke.resolve(buildStatusObject())
    }

    @Command
    fun openLiveUpdateSettings(invoke: Invoke) {
        val intent = Intent().apply {
            when {
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> {
                    action = Settings.ACTION_APP_NOTIFICATION_SETTINGS
                    putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
                }
                else -> {
                    action = Settings.ACTION_APPLICATION_DETAILS_SETTINGS
                    data = Uri.fromParts("package", activity.packageName, null)
                }
            }
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        activity.startActivity(intent)
        invoke.resolve()
    }

    /**
     * Receives the engine's 7-day agenda and notices, plus the app state for the island: posts the
     * capsule and arms all alarms. If the island has edits the app hasn't taken yet, they win: the
     * app is told to drain, and syncs again with them applied.
     */
    @Command
    fun syncSchedule(invoke: Invoke) {
        val payload = JSONObject(invoke.getArgs().toString())
        if (LiveStore.saveFromApp(activity, payload)) {
            LiveStore.postCapsule(activity)
            LiveStore.arm(activity)
        } else {
            notifyQueueChanged()
        }
        invoke.resolve()
    }

    /** Everything done from notifications and the island since the last call (and the island's state, if it changed); clears it. */
    @Command
    fun drainQueue(invoke: Invoke) {
        val (actions, state) = LiveStore.drainForApp(activity)
        val result = JSObject()
        result.put("actions", org.json.JSONArray(actions.toString()))
        result.put("state", if (state != null) JSONObject(state) else JSONObject.NULL)
        result.put("open", pendingOpen ?: JSONObject.NULL)
        pendingOpen = null
        invoke.resolve(result)
    }

    /** Asks to run without battery limits, so Android doesn't stop the island. */
    @Command
    fun requestBatteryExemption(invoke: Invoke) {
        if (!batteryUnrestricted()) {
            // App info, where the user sets Battery to Unrestricted. (Asking directly needs a
            // permission Play only allows for a few kinds of app.)
            val info = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.packageName))
            try {
                activity.startActivity(info)
            } catch (_: Throwable) {
                try { activity.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (_: Throwable) { }
            }
        }
        invoke.resolve()
    }

    private fun batteryUnrestricted(): Boolean {
        val pm = activity.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        return try { pm.isIgnoringBatteryOptimizations(activity.packageName) } catch (_: Throwable) { false }
    }

    @Command
    fun haptic(invoke: Invoke) {
        val args = invoke.parseArgs(HapticArgs::class.java)
        activity.runOnUiThread {
            try {
                Haptics.perform(activity.window.decorView, args.kind)
            } catch (_: Throwable) {
                // ignore
            }
        }
        invoke.resolve()
    }

    @Command
    fun openExactAlarmSettings(invoke: Invoke) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                data = Uri.fromParts("package", activity.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                activity.startActivity(intent)
            } catch (_: Throwable) {
                // Some OEM builds lack this screen; nothing else to open.
            }
        }
        invoke.resolve()
    }

    private fun hasPostNotificationPermission(): Boolean = Permissions.canPost(activity)

    private fun canPostPromoted(): Boolean {
        if (Build.VERSION.SDK_INT < 36) return false
        val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try {
            manager.canPostPromotedNotifications()
        } catch (_: Throwable) {
            false
        }
    }

    private fun buildStatusObject(): JSObject {
        return JSObject().apply {
            put("supported", true)
            put("sdkInt", Build.VERSION.SDK_INT)
            put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
            put("notificationsEnabled", hasPostNotificationPermission())
            put("promotedNotificationsEnabled", canPostPromoted())
            put("exactAlarmsAllowed", LiveStore.canScheduleExact(activity))
            put("overlayAllowed", IslandService.canDraw(activity))
            put("batteryUnrestricted", batteryUnrestricted())
            put("aiApps", aiApps())
            put("calendarAllowed", CalendarReader.allowed(activity))
            put("dndAllowed", FocusModes.allowed(activity))
            systemColors()?.let { put("systemColors", it) }
            if (Build.VERSION.SDK_INT >= 34) {
                val nm = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                put("fullScreenAllowed", try { nm.canUseFullScreenIntent() } catch (_: Throwable) { true })
            }
            put("platform", "android")
        }
    }

    /** Wallpaper colours (Android 12+): Material tonal palettes, tone → "#rrggbb". */
    private fun systemColors(): JSObject? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
        val ids = mapOf(
            "accent1" to intArrayOf(
                android.R.color.system_accent1_0, android.R.color.system_accent1_10, android.R.color.system_accent1_50,
                android.R.color.system_accent1_100, android.R.color.system_accent1_200, android.R.color.system_accent1_300,
                android.R.color.system_accent1_400, android.R.color.system_accent1_500, android.R.color.system_accent1_600,
                android.R.color.system_accent1_700, android.R.color.system_accent1_800, android.R.color.system_accent1_900,
                android.R.color.system_accent1_1000,
            ),
            "accent2" to intArrayOf(
                android.R.color.system_accent2_0, android.R.color.system_accent2_10, android.R.color.system_accent2_50,
                android.R.color.system_accent2_100, android.R.color.system_accent2_200, android.R.color.system_accent2_300,
                android.R.color.system_accent2_400, android.R.color.system_accent2_500, android.R.color.system_accent2_600,
                android.R.color.system_accent2_700, android.R.color.system_accent2_800, android.R.color.system_accent2_900,
                android.R.color.system_accent2_1000,
            ),
            "neutral1" to intArrayOf(
                android.R.color.system_neutral1_0, android.R.color.system_neutral1_10, android.R.color.system_neutral1_50,
                android.R.color.system_neutral1_100, android.R.color.system_neutral1_200, android.R.color.system_neutral1_300,
                android.R.color.system_neutral1_400, android.R.color.system_neutral1_500, android.R.color.system_neutral1_600,
                android.R.color.system_neutral1_700, android.R.color.system_neutral1_800, android.R.color.system_neutral1_900,
                android.R.color.system_neutral1_1000,
            ),
            "neutral2" to intArrayOf(
                android.R.color.system_neutral2_0, android.R.color.system_neutral2_10, android.R.color.system_neutral2_50,
                android.R.color.system_neutral2_100, android.R.color.system_neutral2_200, android.R.color.system_neutral2_300,
                android.R.color.system_neutral2_400, android.R.color.system_neutral2_500, android.R.color.system_neutral2_600,
                android.R.color.system_neutral2_700, android.R.color.system_neutral2_800, android.R.color.system_neutral2_900,
                android.R.color.system_neutral2_1000,
            ),
        )
        val tones = intArrayOf(0, 10, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000)
        return try {
            JSObject().apply {
                for ((name, res) in ids) {
                    put(name, JSObject().apply {
                        tones.forEachIndexed { i, tone -> put(tone.toString(), String.format("#%06x", activity.getColor(res[i]) and 0xFFFFFF)) }
                    })
                }
            }
        } catch (_: Throwable) {
            null
        }
    }
}
