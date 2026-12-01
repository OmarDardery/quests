use std::sync::Mutex;

use chrono::Local;
use tauri::{AppHandle, Runtime, State};

use crate::catalog::cosmetic_catalog;
use crate::engine::{
    apply_resets_if_needed, buy_dust_item, claim_all, claim_campaign_bonus, claim_check_in,
    claim_chest, claim_quest, claim_season_tier, complete_focus_session, convert_shards_to_tickets,
    delete_campaign, delete_irl_reward, delete_quest, equip_cosmetic, perform_warp,
    redeem_encounter_point, redeem_irl_reward, toggle_quest_step, toggle_sub_objective,
    upsert_campaign, upsert_irl_reward, upsert_quest,
};
use crate::models::{
    ActionResponse, AppSettings, AppState, CosmeticItem, UpsertCampaignPayload,
    UpsertIrlRewardPayload, UpsertQuestPayload, WarpPullResponse,
};
use crate::storage::save_state;

pub struct AppStore(pub Mutex<AppState>);

#[tauri::command]
pub fn get_state<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    if apply_resets_if_needed(&mut state, Local::now()) {
        save_state(&app, &state)?;
    }
    Ok(state.clone())
}

#[tauri::command]
pub fn get_cosmetic_catalog() -> Vec<CosmeticItem> {
    cosmetic_catalog()
}

#[tauri::command]
pub fn upsert_quest_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    payload: UpsertQuestPayload,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = upsert_quest(&mut state, payload, Local::now())?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn delete_quest_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    quest_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = delete_quest(&mut state, &quest_id);
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn toggle_quest_step_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    quest_id: String,
    delta: i32,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let now = Local::now();
    apply_resets_if_needed(&mut state, now);
    let next = toggle_quest_step(&mut state, &quest_id, delta, now)?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn toggle_sub_objective_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    quest_id: String,
    sub_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let now = Local::now();
    apply_resets_if_needed(&mut state, now);
    let next = toggle_sub_objective(&mut state, &quest_id, &sub_id, now)?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn redeem_encounter_point_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    apply_resets_if_needed(&mut state, Local::now());
    let resp = redeem_encounter_point(&mut state)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn claim_quest_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    quest_id: String,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let now = Local::now();
    apply_resets_if_needed(&mut state, now);
    let resp = claim_quest(&mut state, &quest_id, now)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn claim_chest_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    is_weekly: bool,
    threshold: u32,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    apply_resets_if_needed(&mut state, Local::now());
    let resp = claim_chest(&mut state, is_weekly, threshold)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn claim_all_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let now = Local::now();
    apply_resets_if_needed(&mut state, now);
    let resp = claim_all(&mut state, now);
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn claim_check_in_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    apply_resets_if_needed(&mut state, Local::now());
    let resp = claim_check_in(&mut state)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn claim_season_tier_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    level: u32,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let resp = claim_season_tier(&mut state, level)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn upsert_campaign_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    payload: UpsertCampaignPayload,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = upsert_campaign(&mut state, payload, Local::now())?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn delete_campaign_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    campaign_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = delete_campaign(&mut state, &campaign_id);
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn claim_campaign_bonus_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    campaign_id: String,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let resp = claim_campaign_bonus(&mut state, &campaign_id)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn upsert_irl_reward_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    payload: UpsertIrlRewardPayload,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = upsert_irl_reward(&mut state, payload)?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn delete_irl_reward_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    reward_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = delete_irl_reward(&mut state, &reward_id);
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn redeem_irl_reward_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    reward_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = redeem_irl_reward(&mut state, &reward_id, Local::now())?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn convert_shards_to_tickets_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    count: u32,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = convert_shards_to_tickets(&mut state, count)?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn perform_warp_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    count: u8,
) -> Result<WarpPullResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let mut rng = rand::rng();
    let resp = perform_warp(&mut state, count, &mut rng)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn equip_cosmetic_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    item_id: String,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let next = equip_cosmetic(&mut state, &item_id)?;
    save_state(&app, &next)?;
    Ok(next)
}

#[tauri::command]
pub fn buy_dust_item_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    sku: String,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let resp = buy_dust_item(&mut state, &sku)?;
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn complete_focus_session_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    quest_id: Option<String>,
    minutes: u32,
) -> Result<ActionResponse, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    let now = Local::now();
    apply_resets_if_needed(&mut state, now);
    let resp = complete_focus_session(&mut state, quest_id, minutes, now);
    save_state(&app, &resp.state)?;
    Ok(resp)
}

#[tauri::command]
pub fn update_settings_cmd<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    settings: AppSettings,
    commander_name: Option<String>,
) -> Result<AppState, String> {
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    state.settings = AppSettings {
        daily_reset_hour: settings.daily_reset_hour.min(23),
        weekly_reset_weekday: settings.weekly_reset_weekday.min(6),
        daily_capsule_enabled: settings.daily_capsule_enabled,
        focus_capsule_enabled: settings.focus_capsule_enabled,
    };
    if let Some(name) = commander_name {
        let trimmed = name.trim();
        if !trimmed.is_empty() {
            state.profile.commander_name = trimmed.to_string();
        }
    }
    save_state(&app, &state)?;
    Ok(state.clone())
}

#[tauri::command]
pub fn export_state_json(store: State<'_, AppStore>) -> Result<String, String> {
    let state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    serde_json::to_string_pretty(&*state).map_err(|e| format!("Export error: {e}"))
}

#[tauri::command]
pub fn import_state_json<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, AppStore>,
    json: String,
) -> Result<AppState, String> {
    let mut parsed: AppState =
        serde_json::from_str(&json).map_err(|e| format!("Invalid backup JSON: {e}"))?;
    apply_resets_if_needed(&mut parsed, Local::now());
    let mut state = store.0.lock().map_err(|_| "State lock poisoned".to_string())?;
    *state = parsed.clone();
    save_state(&app, &parsed)?;
    Ok(parsed)
}
