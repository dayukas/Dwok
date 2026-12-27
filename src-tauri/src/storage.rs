use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

use crate::models::BrowserStore;

const STORE_FILENAME: &str = "diynosk_store.json";

pub fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;
    if !dir.exists() {
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create app data directory: {e}"))?;
    }
    Ok(dir.join(STORE_FILENAME))
}

pub fn load_store(app: &AppHandle) -> BrowserStore {
    let Ok(path) = store_path(app) else {
        return BrowserStore::default();
    };
    load_store_from_path(&path)
}

fn load_store_from_path(path: &Path) -> BrowserStore {
    let Ok(raw) = fs::read_to_string(path) else {
        return BrowserStore::default();
    };
    serde_json::from_str::<BrowserStore>(&raw).unwrap_or_default()
}

/// Atomically writes browser store JSON via a sibling temporary file + rename
/// so crashes or power loss cannot corrupt bookmarks/history/settings.
pub fn save_store(app: &AppHandle, store: &BrowserStore) -> Result<(), String> {
    let path = store_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let serialized = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Failed to serialize browser store: {e}"))?;

    fs::write(&tmp_path, serialized)
        .map_err(|e| format!("Failed to write temporary store file: {e}"))?;
    fs::rename(&tmp_path, &path)
        .map_err(|e| format!("Failed to commit store file: {e}"))?;
    Ok(())
}
