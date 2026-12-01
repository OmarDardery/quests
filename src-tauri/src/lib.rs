use std::sync::Mutex;
use tauri::Manager;

pub mod catalog;
pub mod commands;
pub mod engine;
pub mod models;
pub mod storage;

use commands::AppStore;
use storage::load_or_init_state;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_capsule::init())
        .setup(|app| {
            let initial = load_or_init_state(app.handle());
            app.manage(AppStore(Mutex::new(initial)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::get_cosmetic_catalog,
            commands::upsert_quest_cmd,
            commands::delete_quest_cmd,
            commands::toggle_quest_step_cmd,
            commands::toggle_sub_objective_cmd,
            commands::redeem_encounter_point_cmd,
            commands::claim_quest_cmd,
            commands::claim_chest_cmd,
            commands::claim_all_cmd,
            commands::claim_check_in_cmd,
            commands::claim_season_tier_cmd,
            commands::upsert_campaign_cmd,
            commands::delete_campaign_cmd,
            commands::claim_campaign_bonus_cmd,
            commands::upsert_irl_reward_cmd,
            commands::delete_irl_reward_cmd,
            commands::redeem_irl_reward_cmd,
            commands::convert_shards_to_tickets_cmd,
            commands::perform_warp_cmd,
            commands::equip_cosmetic_cmd,
            commands::buy_dust_item_cmd,
            commands::complete_focus_session_cmd,
            commands::update_settings_cmd,
            commands::export_state_json,
            commands::import_state_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Quests Tauri application");
}
