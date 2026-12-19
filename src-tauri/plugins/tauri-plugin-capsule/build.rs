const COMMANDS: &[&str] = &[
    "get_capsule_status",
    "request_capsule_permissions",
    "open_live_update_settings",
    "request_calendar",
    "sync_schedule",
    "open_exact_alarm_settings",
    "open_overlay_settings",
    "open_dnd_settings",
    "pick_alarm_sound",
    "open_full_screen_settings",
    "request_battery_exemption",
    "share_backup",
    "send_text",
    "open_url",
    "pick_backup",
    "drain_queue",
    "haptic",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
