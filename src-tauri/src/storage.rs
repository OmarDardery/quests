use std::fs;
use std::path::PathBuf;

use chrono::Local;
use tauri::{AppHandle, Manager, Runtime};

use crate::catalog::create_initial_state;
use crate::engine::apply_resets_if_needed;
use crate::models::AppState;

fn state_paths<R: Runtime>(app: &AppHandle<R>) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok((
        dir.join("state.json"),
        dir.join("state.json.tmp"),
        dir.join("state.bak.json"),
    ))
}

pub fn load_or_init_state<R: Runtime>(app: &AppHandle<R>) -> AppState {
    let now = Local::now();
    if let Ok((main_path, _, bak_path)) = state_paths(app) {
        for candidate in [&main_path, &bak_path] {
            if let Ok(raw) = fs::read_to_string(candidate) {
                if let Ok(mut parsed) = serde_json::from_str::<AppState>(&raw) {
                    if apply_resets_if_needed(&mut parsed, now) {
                        let _ = save_state(app, &parsed);
                    }
                    return parsed;
                }
            }
        }
    }

    let initial = create_initial_state(now);
    let _ = save_state(app, &initial);
    initial
}

pub fn save_state<R: Runtime>(app: &AppHandle<R>, state: &AppState) -> Result<(), String> {
    let (main_path, tmp_path, bak_path) = state_paths(app)?;
    let serialized =
        serde_json::to_string_pretty(state).map_err(|e| format!("Serialize error: {e}"))?;

    fs::write(&tmp_path, &serialized).map_err(|e| format!("Write temp state error: {e}"))?;
    if main_path.exists() {
        let _ = fs::copy(&main_path, &bak_path);
    }
    fs::rename(&tmp_path, &main_path).map_err(|e| format!("Commit state error: {e}"))?;
    Ok(())
}
