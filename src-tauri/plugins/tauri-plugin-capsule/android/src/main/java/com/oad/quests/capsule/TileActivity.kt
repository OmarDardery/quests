package com.oad.quests.capsule

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/** Invisible step between the Quick Settings tile and the island (the tile can only start activities). */
class TileActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!IslandService.openPanel()) {
            packageManager.getLaunchIntentForPackage(packageName)?.let {
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                try { startActivity(it) } catch (_: Throwable) { }
            }
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }
}
