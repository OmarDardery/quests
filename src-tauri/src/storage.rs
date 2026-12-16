//! Raw, atomic persistence of the game state JSON. All game rules live in the TypeScript engine.

use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager, Runtime};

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

fn is_valid_json(raw: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(raw)
        .map(|v| v.is_object())
        .unwrap_or(false)
}

/// Returns the saved state JSON, falling back to the backup if the main file is unreadable.
#[tauri::command]
pub fn load_state_raw<R: Runtime>(app: AppHandle<R>) -> Result<Option<String>, String> {
    let (main_path, _, bak_path) = state_paths(&app)?;
    for candidate in [&main_path, &bak_path] {
        if let Ok(raw) = fs::read_to_string(candidate) {
            if is_valid_json(&raw) {
                return Ok(Some(raw));
            }
        }
    }
    Ok(None)
}

/// Writes the state atomically: temp file, keep previous as backup, then rename.
#[tauri::command]
pub fn save_state_raw<R: Runtime>(app: AppHandle<R>, json: String) -> Result<(), String> {
    if !is_valid_json(&json) {
        return Err("Refusing to save invalid state".into());
    }
    let (main_path, tmp_path, bak_path) = state_paths(&app)?;
    fs::write(&tmp_path, &json).map_err(|e| format!("Write temp state error: {e}"))?;
    if main_path.exists() {
        let _ = fs::copy(&main_path, &bak_path);
    }
    fs::rename(&tmp_path, &main_path).map_err(|e| format!("Commit state error: {e}"))?;
    Ok(())
}
