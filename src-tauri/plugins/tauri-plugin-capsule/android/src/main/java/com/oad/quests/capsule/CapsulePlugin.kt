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
        // Resolve with the current status either way so the UI reflects what was granted,
        // and post the capsule now if the user just allowed notifications.
        if (getPermissionState("postNotifications") == PermissionState.GRANTED) {
            ScheduleStore.postCapsule(activity)
        }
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

    /** Receives the engine's notification schedule: posts the day capsule and arms all alarms. */
    @Command
    fun syncSchedule(invoke: Invoke) {
        val schedule = invoke.getArgs()
        ScheduleStore.save(activity, schedule)
        ScheduleStore.postCapsule(activity)
        ScheduleStore.arm(activity)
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
            put("notificationsEnabled", hasPostNotificationPermission())
            put("promotedNotificationsEnabled", canPostPromoted())
            put("exactAlarmsAllowed", ScheduleStore.canScheduleExact(activity))
            put("platform", "android")
        }
    }
}
