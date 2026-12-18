package com.oad.quests.capsule

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.lang.ref.WeakReference

/**
 * Rings the wake alarm: alarm-stream sound (looping, optionally rising), vibration, and a full-screen
 * notification that opens [AlarmActivity] over the lock screen. Runs as a systemExempted foreground
 * service, which Android allows for alarm apps holding the exact-alarm permission.
 */
class AlarmRingService : Service() {
    companion object {
        const val CHANNEL = "quests_alarm"
        const val NOTIFICATION_ID = 2077
        const val ACTION_SNOOZE = "com.oad.quests.capsule.WAKE_SNOOZE"
        const val ACTION_DISMISS = "com.oad.quests.capsule.WAKE_DISMISS"
        private const val MAX_RING_MS = 10L * 60 * 1000
        private const val RAMP_MS = 30_000L

        private var instance: WeakReference<AlarmRingService>? = null

        /** The ring screen closes itself when the alarm stops. */
        @Volatile internal var onStop: (() -> Unit)? = null

        val ringing: Boolean get() = instance?.get() != null

        fun start(context: Context) {
            try {
                ContextCompat.startForegroundService(context, Intent(context, AlarmRingService::class.java))
            } catch (_: Throwable) {
                // Alarms set with setAlarmClock may start this service from the background; an inexact
                // fallback alarm may not. Then ring again in a minute, when the phone may allow it.
                LiveStore.snoozeWake(context, 1)
            }
        }

        fun snooze(context: Context) {
            val minutes = LiveStore.wakeAlarm(context)?.optJSONObject("settings")?.optInt("snoozeMinutes", 9) ?: 9
            stop(context)
            LiveStore.snoozeWake(context, minutes.coerceIn(1, 60))
        }

        fun dismiss(context: Context) {
            stop(context)
            LiveStore.dismissWake(context)
            // Good morning: the island drops open with today (the morning routine is first on the list).
            val day = IslandService.snapshot()?.day ?: LiveStore.dayView(context)?.day ?: return
            val body = AlarmReceiver.morningSummary(context) ?: return
            val notice = JSONObject().put("id", "wake@$day").put("kind", "brief").put("title", "Good morning").put("day", day).put("taskId", "")
            IslandService.showAlert(context, notice, body)
        }

        private fun stop(context: Context) {
            instance?.get()?.halt()
            onStop?.invoke()
            (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
        }

        fun snoozeMinutes(context: Context): Int = LiveStore.wakeAlarm(context)?.optJSONObject("settings")?.optInt("snoozeMinutes", 9) ?: 9

        fun label(context: Context): String = LiveStore.wakeAlarm(context)?.optString("label").orEmpty()
    }

    private val main = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var started = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (instance?.get() === this && player != null) return START_NOT_STICKY
        instance = WeakReference(this)
        val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED else 0
        try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(), type)
        } catch (_: Throwable) {
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(NOTIFICATION_ID, notification())
        }
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "quests:wake").apply { acquire(MAX_RING_MS + 5_000L) }
        ring()
        main.postDelayed({ snooze(this) }, MAX_RING_MS)
        return START_NOT_STICKY
    }

    private fun settings(): JSONObject = LiveStore.wakeAlarm(this)?.optJSONObject("settings") ?: JSONObject()

    private fun ring() {
        val s = settings()
        val chosen = s.optString("sound").takeIf { it.isNotEmpty() && it != "null" }?.let { Uri.parse(it) }
        val fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        for (uri in listOfNotNull(chosen, fallback)) {
            try {
                player = MediaPlayer().apply {
                    setAudioAttributes(attrs)
                    setDataSource(this@AlarmRingService, uri)
                    isLooping = true
                    prepare()
                    if (s.optBoolean("gradual", true)) setVolume(0.1f, 0.1f)
                    start()
                }
                break
            } catch (_: Throwable) {
                player?.release()
                player = null
            }
        }
        started = System.currentTimeMillis()
        if (s.optBoolean("gradual", true)) ramp()
        if (s.optBoolean("vibrate", true)) {
            @Suppress("DEPRECATION")
            vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            try {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 700, 500), 0), attrs)
            } catch (_: Throwable) { }
        }
    }

    private fun ramp() {
        val p = player ?: return
        val f = ((System.currentTimeMillis() - started).toFloat() / RAMP_MS).coerceIn(0f, 1f)
        val v = 0.1f + 0.9f * f
        try { p.setVolume(v, v) } catch (_: Throwable) { return }
        if (f < 1f) main.postDelayed({ ramp() }, 1_000L)
    }

    private fun notification(): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Wake alarm", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "The day planner's wake alarm"
                setSound(null, null)
                enableVibration(false)
                setBypassDnd(true)
            })
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val screen = PendingIntent.getActivity(this, 0x4A1, Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION), flags)
        fun action(a: String, code: Int) = PendingIntent.getBroadcast(this, code, Intent(this, AlarmReceiver::class.java).setAction(a), flags)
        val label = label(this)
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_quest_capsule)
            .setContentTitle("Good morning")
            .setContentText(if (label.isNotEmpty()) "Wake alarm · $label" else "Wake alarm")
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setColor(LiveStore.islandPrefs(this).colors.tint)
            .setContentIntent(screen)
            .setFullScreenIntent(screen, true)
            .addAction(0, "Snooze ${snoozeMinutes(this)} min", action(ACTION_SNOOZE, 0x4A2))
            .addAction(0, "Dismiss", action(ACTION_DISMISS, 0x4A3))
            .build()
    }

    /** Stops sound, vibration and the service. */
    internal fun halt() {
        main.removeCallbacksAndMessages(null)
        try { player?.stop() } catch (_: Throwable) { }
        player?.release()
        player = null
        vibrator?.cancel()
        vibrator = null
        if (wakeLock?.isHeld == true) wakeLock?.release()
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
        if (instance?.get() === this) instance = null
    }

    override fun onDestroy() {
        if (player != null) halt()
        super.onDestroy()
    }
}
