pub mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_capsule::init())
        .invoke_handler(tauri::generate_handler![
            storage::load_state_raw,
            storage::save_state_raw,
            storage::load_history_raw,
            storage::save_history_raw,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Quests");
}
