package com.oad.quests.capsule

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Quick Settings tile: "Quests · 3 left". Tap opens the island's panel, or the app. */
class QuestsTileService : TileService() {
    companion object {
        fun refresh(context: Context) {
            try {
                TileService.requestListeningState(context, ComponentName(context, QuestsTileService::class.java))
            } catch (_: Throwable) { }
        }
    }

    override fun onStartListening() {
        super.onStartListening()
        update()
    }

    private fun update() {
        val tile = qsTile ?: return
        val m = IslandService.snapshot()
        val left = m?.queue?.size ?: LiveStore.dayView(this)?.open?.size
        val sub = when {
            left == null -> "Open"
            left == 0 -> "All done"
            else -> "$left left"
        }
        tile.icon = Icon.createWithResource(this, R.drawable.ic_quest_capsule)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.label = "Quests"
            tile.subtitle = sub
        } else {
            tile.label = "Quests · $sub"
        }
        tile.state = if ((left ?: 0) > 0) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.updateTile()
    }

    override fun onClick() {
        super.onClick()
        if (isLocked) unlockAndRun { launch() } else launch()
    }

    private fun launch() {
        val intent = Intent(this, TileActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 7, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(intent)
        }
    }
}
