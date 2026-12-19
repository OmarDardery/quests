package com.oad.quests.capsule

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/** Invisible step between the Quick Settings tile and the panel (the tile can only start activities). */
class TileActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!IslandService.openPanel()) {
            try { startActivity(PanelActivity.intent(this)) } catch (_: Throwable) { }
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }
}
