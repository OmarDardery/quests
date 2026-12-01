package com.oad.quests.capsule

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.lang.ref.WeakReference

@InvokeArg
class StartFocusCapsuleArgs {
    var questId: String = ""
    var title: String = "Quest Focus"
    var subtitle: String = ""
    var totalSeconds: Int = 1500
    var remainingSeconds: Int = 1500
    var completedSteps: Int = 0
    var totalSteps: Int = 0
}

@InvokeArg
class DailyActivityCapsuleArgs {
    var points: Int = 0
    var maxPoints: Int = 100
    var nextChestPoints: Int? = null
    var resetText: String = ""
    var streakDays: Int = 0
}

@TauriPlugin(
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "postNotifications"
        )
    ]
)
class CapsulePlugin(private val activity: Activity) : Plugin(activity) {

    companion object {
        @Volatile
        private var activeInstance: WeakReference<CapsulePlugin>? = null

        fun emitAction(action: String, questId: String, remainingSeconds: Int) {
            val instance = activeInstance?.get() ?: return
            val payload = JSObject().apply {
                put("action", action)
                put("questId", questId)
                put("remainingSeconds", remainingSeconds)
            }
            instance.trigger("capsule-action", payload)
        }
    }

    override fun load(webView: WebView) {
        super.load(webView)
        activeInstance = WeakReference(this)
        CapsuleNotificationBuilder.ensureChannels(activity)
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
        // Resolve with current status regardless so UI reflects exact granted state
        val _granted = getPermissionState("postNotifications") == PermissionState.GRANTED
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

    @Command
    fun startFocusCapsule(invoke: Invoke) {
        val args = invoke.parseArgs(StartFocusCapsuleArgs::class.java)
        val intent = Intent(activity, FocusTimerService::class.java).apply {
            action = FocusTimerService.ACTION_START
            putExtra(FocusTimerService.EXTRA_QUEST_ID, args.questId)
            putExtra(FocusTimerService.EXTRA_TITLE, args.title)
            putExtra(FocusTimerService.EXTRA_SUBTITLE, args.subtitle)
            putExtra(FocusTimerService.EXTRA_TOTAL_SECONDS, args.totalSeconds)
            putExtra(FocusTimerService.EXTRA_REMAINING_SECONDS, args.remainingSeconds)
            putExtra(FocusTimerService.EXTRA_COMPLETED_STEPS, args.completedSteps)
            putExtra(FocusTimerService.EXTRA_TOTAL_STEPS, args.totalSteps)
        }
        ContextCompat.startForegroundService(activity, intent)
        invoke.resolve()
    }

    @Command
    fun pauseFocusCapsule(invoke: Invoke) {
        activity.startService(
            Intent(activity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_PAUSE
            }
        )
        invoke.resolve()
    }

    @Command
    fun resumeFocusCapsule(invoke: Invoke) {
        activity.startService(
            Intent(activity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_RESUME
            }
        )
        invoke.resolve()
    }

    @Command
    fun stopFocusCapsule(invoke: Invoke) {
        activity.startService(
            Intent(activity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_STOP
            }
        )
        invoke.resolve()
    }

    @Command
    fun updateDailyActivityCapsule(invoke: Invoke) {
        val args = invoke.parseArgs(DailyActivityCapsuleArgs::class.java)
        if (!hasPostNotificationPermission()) {
            invoke.resolve()
            return
        }

        val notification = CapsuleNotificationBuilder.buildDailyActivityNotification(
            context = activity,
            points = args.points,
            maxPoints = args.maxPoints,
            nextChestPoints = args.nextChestPoints,
            resetText = args.resetText,
            streakDays = args.streakDays
        )
        val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY, notification)
        invoke.resolve()
    }

    @Command
    fun clearDailyActivityCapsule(invoke: Invoke) {
        val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(CapsuleNotificationBuilder.NOTIFICATION_ID_DAILY)
        invoke.resolve()
    }

    private fun hasPostNotificationPermission(): Boolean {
        val runtimeOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        return runtimeOk && NotificationManagerCompat.from(activity).areNotificationsEnabled()
    }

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
            put("notificationsEnabled", hasPostNotificationPermission())
            put("promotedNotificationsEnabled", canPostPromoted())
            put("platform", "android")
        }
    }
}
