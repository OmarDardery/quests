const COMMANDS: &[&str] = &[
    "get_capsule_status",
    "request_capsule_permissions",
    "open_live_update_settings",
    "start_focus_capsule",
    "pause_focus_capsule",
    "resume_focus_capsule",
    "stop_focus_capsule",
    "sync_schedule",
    "open_exact_alarm_settings",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
