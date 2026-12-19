//! Raw, atomic persistence of the app's JSON files. All rules live in the TypeScript engine.

use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager, Runtime};

/// Main file, temp file and backup for `name` ("state" or "history") in the app data dir.
fn paths<R: Runtime>(app: &AppHandle<R>, name: &str) -> Result<(PathBuf, PathBuf, PathBuf), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok((
        dir.join(format!("{name}.json")),
        dir.join(format!("{name}.json.tmp")),
        dir.join(format!("{name}.bak.json")),
    ))
}

fn is_object(raw: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(raw).is_ok_and(|v| v.is_object())
}

fn is_array(raw: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(raw).is_ok_and(|v| v.is_array())
}

/// Returns the file's JSON, falling back to the backup if the main file is unreadable.
fn load<R: Runtime>(app: &AppHandle<R>, name: &str, valid: fn(&str) -> bool) -> Result<Option<String>, String> {
    let (main_path, _, bak_path) = paths(app, name)?;
    for candidate in [&main_path, &bak_path] {
        if let Ok(raw) = fs::read_to_string(candidate) {
            if valid(&raw) {
                return Ok(Some(raw));
            }
        }
    }
    Ok(None)
}

/// Writes atomically: temp file, keep the previous as backup, then rename.
fn save<R: Runtime>(app: &AppHandle<R>, name: &str, json: &str, valid: fn(&str) -> bool) -> Result<(), String> {
    if !valid(json) {
        return Err(format!("Refusing to save invalid {name}"));
    }
    let (main_path, tmp_path, bak_path) = paths(app, name)?;
    fs::write(&tmp_path, json).map_err(|e| format!("Write temp {name} error: {e}"))?;
    if main_path.exists() {
        let _ = fs::copy(&main_path, &bak_path);
    }
    fs::rename(&tmp_path, &main_path).map_err(|e| format!("Commit {name} error: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn load_state_raw<R: Runtime>(app: AppHandle<R>) -> Result<Option<String>, String> {
    load(&app, "state", is_object)
}

#[tauri::command]
pub fn save_state_raw<R: Runtime>(app: AppHandle<R>, json: String) -> Result<(), String> {
    save(&app, "state", &json, is_object)
}

/// History of finished tasks: a JSON array, kept apart from the state the island reads.
#[tauri::command]
pub fn load_history_raw<R: Runtime>(app: AppHandle<R>) -> Result<Option<String>, String> {
    load(&app, "history", is_array)
}

#[tauri::command]
pub fn save_history_raw<R: Runtime>(app: AppHandle<R>, json: String) -> Result<(), String> {
    save(&app, "history", &json, is_array)
}
