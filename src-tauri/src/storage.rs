use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::models::BrowserStore;

const STORE_FILE_NAME: &str = "browser_store.json";

fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve local data directory: {e}"))?;
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create local data directory: {e}"))?;
    Ok(dir.join(STORE_FILE_NAME))
}

pub fn load_store(app: &AppHandle) -> BrowserStore {
    let Ok(path) = store_path(app) else {
        return BrowserStore::default();
    };
    let Ok(raw) = fs::read_to_string(&path) else {
        return BrowserStore::default();
    };
    serde_json::from_str::<BrowserStore>(&raw).unwrap_or_default()
}

pub fn save_store(app: &AppHandle, store: &BrowserStore) -> Result<(), String> {
    let path = store_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let serialized = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Failed to serialize browser store: {e}"))?;
    fs::write(&tmp_path, serialized)
        .map_err(|e| format!("Failed to write browser store temp file: {e}"))?;
    fs::rename(&tmp_path, &path)
        .map_err(|e| format!("Failed to atomically replace browser store: {e}"))?;
    Ok(())
}
