use std::fs;
use std::path::Path;

use tauri::{AppHandle, Manager};
use uuid::Uuid;

use crate::models::{
    Bookmark, BootstrapPayload, BrowserExtension, BrowserSettings, BrowserStore, ButtonRect,
    ContentBounds, DownloadItem, PinnedSite, SitePermissionRule, TabMeta, NEWTAB_URL,
};
use crate::state::{now_millis, AppState};
use crate::storage::save_store;
use crate::tabs::{
    close_tab_impl, create_tab_impl, emit_downloads_changed, emit_tabs_changed, navigate_tab_impl,
    restore_closed_tab_impl, set_tab_zoom_impl, switch_tab_impl, sync_webview_visibility,
    toggle_mute_tab_impl, toggle_pin_tab_impl,
};
use crate::url_utils::resolve_omnibox_input;
use crate::win_chrome::sync_maximize_overlay;

fn active_webview_label(app: &AppHandle, tab_id: &str) -> Option<(String, bool)> {
    let state = app.state::<AppState>();
    let guard = state.inner.lock().ok()?;
    let tab = guard.tabs.iter().find(|t| t.id == tab_id)?;
    Some((tab.webview_label.clone(), tab.is_internal))
}

#[tauri::command]
pub fn get_bootstrap_state(app: AppHandle) -> Result<BootstrapPayload, String> {
    let version = app.package_info().version.to_string();
    let state = app.state::<AppState>();
    let guard = state
        .inner
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;
    Ok(BootstrapPayload {
        version,
        tabs: guard.tabs.clone(),
        active_tab_id: guard.active_tab_id.clone(),
        store: guard.store.clone(),
        downloads: guard.downloads.clone(),
        recently_closed: guard.recently_closed.clone(),
        blocked_logs: guard.blocked_logs.clone(),
    })
}

#[tauri::command]
pub async fn create_tab(
    app: AppHandle,
    url: Option<String>,
    is_private: Option<bool>,
    space_id: Option<String>,
) -> Result<TabMeta, String> {
    create_tab_impl(&app, url, is_private.unwrap_or(false), space_id)
}

#[tauri::command]
pub async fn close_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    close_tab_impl(&app, &tab_id)
}

#[tauri::command]
pub async fn restore_closed_tab(
    app: AppHandle,
    index: Option<usize>,
) -> Result<Option<TabMeta>, String> {
    restore_closed_tab_impl(&app, index)
}

#[tauri::command]
pub async fn switch_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    switch_tab_impl(&app, &tab_id)
}

#[tauri::command]
pub fn toggle_pin_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    toggle_pin_tab_impl(&app, &tab_id)
}

#[tauri::command]
pub fn toggle_mute_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    toggle_mute_tab_impl(&app, &tab_id)
}

#[tauri::command]
pub fn set_tab_zoom(app: AppHandle, tab_id: String, zoom_level: f64) -> Result<(), String> {
    set_tab_zoom_impl(&app, &tab_id, zoom_level)
}

#[tauri::command]
pub async fn navigate_tab(app: AppHandle, tab_id: String, input: String) -> Result<(), String> {
    navigate_tab_impl(&app, &tab_id, &input)
}

#[tauri::command]
pub fn tab_go_back(app: AppHandle, tab_id: String) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.eval("window.history.back()");
        }
    }
    Ok(())
}

#[tauri::command]
pub fn tab_go_forward(app: AppHandle, tab_id: String) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.eval("window.history.forward()");
        }
    }
    Ok(())
}

#[tauri::command]
pub fn tab_reload(app: AppHandle, tab_id: String) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.eval("window.location.reload()");
        }
    }
    Ok(())
}

#[tauri::command]
pub fn tab_print(app: AppHandle, tab_id: String) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.eval("window.print()");
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn tab_go_home(app: AppHandle, tab_id: String) -> Result<(), String> {
    let homepage = {
        let state = app.state::<AppState>();
        let guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.settings.homepage.clone()
    };
    let target = if homepage.trim().is_empty() {
        NEWTAB_URL.to_string()
    } else {
        homepage
    };
    navigate_tab_impl(&app, &tab_id, &target)
}

#[tauri::command]
pub fn find_in_page(
    app: AppHandle,
    tab_id: String,
    query: String,
    backwards: Option<bool>,
) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal && !query.trim().is_empty() {
        if let Some(wv) = app.get_webview(&label) {
            let serialized = serde_json::to_string(&query).unwrap_or_else(|_| "\"\"".to_string());
            let dir = if backwards.unwrap_or(false) {
                "true"
            } else {
                "false"
            };
            let script = format!("window.find({serialized}, false, {dir}, true, false, true, false)");
            let _ = wv.eval(&script);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn apply_reader_mode(app: AppHandle, tab_id: String, enabled: bool) -> Result<(), String> {
    let Some((label, is_internal)) = active_webview_label(&app, &tab_id) else {
        return Ok(());
    };
    if !is_internal {
        if let Some(wv) = app.get_webview(&label) {
            let script = if enabled {
                r#"(function(){
                    let st = document.getElementById('diynosk-reader-style');
                    if (!st) {
                      st = document.createElement('style');
                      st.id = 'diynosk-reader-style';
                      st.textContent = 'html,body{background:#16181D!important;color:#E8EAED!important;font-family:Georgia,serif!important;line-height:1.75!important;} body{max-width:740px!important;margin:40px auto!important;padding:0 24px!important;} nav,aside,header,footer,.ad,[class*="banner"]{display:none!important;} a{color:#60A5FA!important;}';
                      document.head.appendChild(st);
                    }
                })();"#
            } else {
                r#"(function(){ const st = document.getElementById('diynosk-reader-style'); if (st) st.remove(); })();"#
            };
            let _ = wv.eval(script);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn sync_content_bounds(app: AppHandle, bounds: ContentBounds) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.content_bounds = bounds;
    }
    sync_webview_visibility(&app);
    Ok(())
}

#[tauri::command]
pub fn sync_maximize_button_rect(
    app: AppHandle,
    rect: Option<ButtonRect>,
) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.max_button_rect = rect;
    }
    sync_maximize_overlay(&app, rect);
    Ok(())
}

#[tauri::command]
pub fn set_overlay_open(app: AppHandle, open: bool) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.overlay_open = open;
    }
    sync_webview_visibility(&app);
    Ok(())
}

#[tauri::command]
pub fn add_bookmark(app: AppHandle, title: String, url: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let resolved = resolve_omnibox_input(&url, &guard.store.settings.search_engine);
        if resolved != NEWTAB_URL && !guard.store.bookmarks.iter().any(|b| b.url == resolved) {
            guard.store.bookmarks.insert(
                0,
                Bookmark {
                    id: format!("bm-{}", Uuid::new_v4().simple()),
                    title: if title.trim().is_empty() {
                        resolved.clone()
                    } else {
                        title.trim().to_string()
                    },
                    url: resolved,
                    created_at: now_millis(),
                },
            );
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn remove_site_permission(app: AppHandle, origin: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.site_permissions.retain(|r| r.origin != origin);
        guard.session_permissions.remove(&origin);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

fn set_rule_field(rule: &mut SitePermissionRule, kind: &str, value: String) -> bool {
    match kind {
        "camera" => {
            rule.camera = value;
            true
        }
        "microphone" => {
            rule.microphone = value;
            true
        }
        "location" => {
            rule.location = value;
            true
        }
        "notifications" => {
            rule.notifications = value;
            true
        }
        "clipboard" => {
            rule.clipboard = value;
            true
        }
        "screen" => {
            rule.screen = value;
            true
        }
        _ => false,
    }
}

#[tauri::command]
pub fn resolve_permission_request(
    app: AppHandle,
    origin: String,
    kind: String,
    allow: bool,
    remember: String,
) -> Result<BrowserStore, String> {
    let valid_kind = matches!(
        kind.as_str(),
        "camera" | "microphone" | "location" | "notifications" | "clipboard" | "screen"
    );
    if !valid_kind {
        return Err("Unsupported permission type.".to_string());
    }
    let clean_origin = origin.trim().to_string();
    if clean_origin.is_empty() || clean_origin == "null" {
        return Err("Invalid origin.".to_string());
    }
    let decision = if allow { "allow" } else { "deny" }.to_string();

    let (snapshot, should_save) = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let mut save = false;
        match remember.as_str() {
            "session" => {
                guard
                    .session_permissions
                    .entry(clean_origin)
                    .or_default()
                    .insert(kind, decision);
            }
            "always" => {
                if let Some(map) = guard.session_permissions.get_mut(&clean_origin) {
                    map.remove(&kind);
                }
                if let Some(existing) = guard
                    .store
                    .site_permissions
                    .iter_mut()
                    .find(|r| r.origin == clean_origin)
                {
                    set_rule_field(existing, &kind, decision);
                } else {
                    let mut rule = SitePermissionRule {
                        origin: clean_origin,
                        camera: "deny".to_string(),
                        microphone: "deny".to_string(),
                        location: "deny".to_string(),
                        notifications: "deny".to_string(),
                        clipboard: "deny".to_string(),
                        screen: "deny".to_string(),
                    };
                    set_rule_field(&mut rule, &kind, decision);
                    guard.store.site_permissions.push(rule);
                }
                save = true;
            }
            _ => {
                // "once" / Ask every time: keep zero persistent allow rule
                if let Some(map) = guard.session_permissions.get_mut(&clean_origin) {
                    map.remove(&kind);
                }
            }
        }
        (guard.store.clone(), save)
    };
    if should_save {
        save_store(&app, &snapshot)?;
    }
    Ok(snapshot)
}

#[tauri::command]
pub fn remove_bookmark(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.bookmarks.retain(|b| b.id != id);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn delete_history_entry(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.history.retain(|h| h.id != id);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn clear_history(app: AppHandle) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.history.clear();
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn clear_browsing_data(
    app: AppHandle,
    clear_history: bool,
    clear_downloads: bool,
    clear_permissions: bool,
    clear_closed_tabs: bool,
) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if clear_history {
            guard.store.history.clear();
        }
        if clear_downloads {
            guard.downloads.clear();
        }
        if clear_permissions {
            guard.store.site_permissions.clear();
            guard.session_permissions.clear();
        }
        if clear_closed_tabs {
            guard.recently_closed.clear();
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    if clear_downloads {
        emit_downloads_changed(&app);
    }
    emit_tabs_changed(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn update_site_permission(
    app: AppHandle,
    rule: SitePermissionRule,
) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard
            .store
            .site_permissions
            .retain(|existing| existing.origin != rule.origin);
        guard.store.site_permissions.push(rule);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn save_pinned_site(
    app: AppHandle,
    title: String,
    url: String,
    accent: String,
) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let resolved = resolve_omnibox_input(&url, &guard.store.settings.search_engine);
        if resolved != NEWTAB_URL {
            guard.store.pinned_sites.push(PinnedSite {
                id: format!("pin-{}", Uuid::new_v4().simple()),
                title: title.trim().to_string(),
                url: resolved,
                accent,
            });
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn remove_pinned_site(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.pinned_sites.retain(|p| p.id != id);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn update_settings(app: AppHandle, settings: BrowserSettings) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.store.settings = settings;
        guard.store.clone()
    };
    app.state::<AppState>().adblock.update(
        snapshot.settings.adblock_enabled,
        snapshot.settings.block_scripts,
        &snapshot.settings.custom_blocked_domains,
    );
    save_store(&app, &snapshot)?;
    emit_tabs_changed(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn clear_downloads(app: AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut guard = state
        .inner
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;
    guard.downloads.clear();
    drop(guard);
    emit_downloads_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn win_minimize(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_window("main") {
        let _ = window.minimize();
    }
    Ok(())
}

#[tauri::command]
pub fn win_toggle_maximize(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_window("main") {
        if window.is_maximized().unwrap_or(false) {
            let _ = window.unmaximize();
        } else {
            let _ = window.maximize();
        }
    }
    Ok(())
}

#[tauri::command]
pub fn win_close(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_window("main") {
        let _ = window.close();
    }
    Ok(())
}

fn read_str_array(val: Option<&serde_json::Value>) -> Vec<String> {
    val.and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| item.as_str())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty() && s.len() <= 120)
                .take(24)
                .collect()
        })
        .unwrap_or_default()
}

/// Validates and registers an unpacked MV2/MV3 Chromium extension directory
/// strictly by parsing `manifest.json` as data (never executing JS in the shell).
#[tauri::command]
pub fn add_unpacked_extension(
    app: AppHandle,
    folder_path: String,
) -> Result<BrowserStore, String> {
    let trimmed = folder_path.trim();
    if trimmed.is_empty() {
        return Err("Extension folder path is required.".to_string());
    }
    let manifest_path = Path::new(trimmed).join("manifest.json");
    if !manifest_path.is_file() {
        return Err("No manifest.json found in the selected folder.".to_string());
    }

    let raw = fs::read_to_string(&manifest_path)
        .map_err(|e| format!("Failed to read manifest.json: {e}"))?;
    let parsed: serde_json::Value =
        serde_json::from_str(&raw).map_err(|_| "manifest.json contains invalid JSON.".to_string())?;
    let obj = parsed
        .as_object()
        .ok_or_else(|| "manifest.json must be a JSON object.".to_string())?;

    let mv = obj
        .get("manifest_version")
        .and_then(|v| v.as_u64())
        .ok_or_else(|| "Missing manifest_version field.".to_string())?;
    if mv != 2 && mv != 3 {
        return Err("Unsupported manifest_version. Expected 2 or 3.".to_string());
    }

    let name = obj
        .get("name")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing a valid name.".to_string())?;
    let version = obj
        .get("version")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing a valid version.".to_string())?;
    let description = obj
        .get("description")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Unpacked Chromium extension loaded locally.".to_string());

    let raw_perms = read_str_array(obj.get("permissions"));
    let raw_hosts = read_str_array(obj.get("host_permissions"));

    let (permissions, host_permissions) = if mv == 2 {
        let mut perms = Vec::new();
        let mut hosts = raw_hosts;
        for p in raw_perms {
            if p.contains("://") || p == "<all_urls>" {
                hosts.push(p);
            } else {
                perms.push(p);
            }
        }
        (perms, hosts)
    } else {
        (raw_perms, raw_hosts)
    };

    let ext = BrowserExtension {
        id: format!("ext-unpacked-{}", Uuid::new_v4().simple()),
        name,
        version,
        description,
        manifest_version: mv as u8,
        enabled: true,
        pinned: true,
        source: "unpacked".to_string(),
        permissions,
        host_permissions,
        install_path: Some(trimmed.to_string()),
        store_id: None,
        store_url: None,
        accent: "#C81E45".to_string(),
    };

    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard
            .store
            .extensions
            .retain(|existing| existing.install_path.as_deref() != Some(trimmed));
        guard.store.extensions.push(ext);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn toggle_extension(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if let Some(ext) = guard.store.extensions.iter_mut().find(|e| e.id == id) {
            ext.enabled = !ext.enabled;
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn toggle_extension_pin(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if let Some(ext) = guard.store.extensions.iter_mut().find(|e| e.id == id) {
            ext.pinned = !ext.pinned;
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

#[tauri::command]
pub fn remove_extension(app: AppHandle, id: String) -> Result<BrowserStore, String> {
    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard
            .store
            .extensions
            .retain(|ext| ext.id != id || ext.source == "builtin");
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    Ok(snapshot)
}

fn is_valid_chrome_store_id(candidate: &str) -> bool {
    candidate.len() == 32 && candidate.bytes().all(|b| (b'a'..=b'p').contains(&b))
}

fn extract_chrome_store_id(raw: &str) -> Option<String> {
    let lower = raw.trim().to_ascii_lowercase();
    if is_valid_chrome_store_id(&lower) {
        return Some(lower);
    }
    let parsed = url::Url::parse(&lower).ok()?;
    let host = parsed.host_str()?.trim_start_matches("www.");
    if host != "chromewebstore.google.com" && host != "chrome.google.com" {
        return None;
    }
    parsed
        .path_segments()?
        .rev()
        .find(|seg| is_valid_chrome_store_id(seg))
        .map(str::to_string)
}

#[tauri::command]
pub fn remove_download(app: AppHandle, id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut guard = state
        .inner
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;
    guard.downloads.retain(|d| d.id != id);
    drop(guard);
    emit_downloads_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn update_download_status(
    app: AppHandle,
    id: String,
    status: String,
) -> Result<(), String> {
    let allowed = matches!(
        status.as_str(),
        "downloading" | "paused" | "completed" | "failed" | "canceled"
    );
    if !allowed {
        return Err("Unsupported download status.".to_string());
    }
    let state = app.state::<AppState>();
    let mut guard = state
        .inner
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;
    if let Some(item) = guard.downloads.iter_mut().find(|d| d.id == id) {
        item.status = status.clone();
        if status != "downloading" {
            item.speed_bytes_per_sec = Some(0);
        }
        if status == "completed" {
            item.completed_at = Some(now_millis());
        }
    }
    drop(guard);
    emit_downloads_changed(&app);
    Ok(())
}

/// Validates a Chrome Web Store URL/ID, builds the official CRX3 download URL,
/// records a tracked download item, and registers the extension inside `store.extensions`.
#[tauri::command]
pub fn install_chrome_extension(
    app: AppHandle,
    input: String,
    display_name: Option<String>,
) -> Result<BrowserStore, String> {
    let store_id = extract_chrome_store_id(&input)
        .ok_or_else(|| "Enter a valid Chrome Web Store URL or 32-character extension ID.".to_string())?;
    let name = display_name
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| format!("Chrome Extension ({})", &store_id[..8]));
    let crx_url = format!(
        "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=131.0.0.0&acceptformat=crx2,crx3&x=id%3D{store_id}%26installsource%3Dondemand%26uc"
    );
    let file_name = format!("extension-{}.crx", &store_id[..8]);
    let store_url = format!("https://chromewebstore.google.com/detail/{store_id}");

    let ext = BrowserExtension {
        id: format!("ext-cws-{store_id}"),
        name: name.clone(),
        version: "Latest".to_string(),
        description: "Chrome Web Store package queued via official CRX3 update endpoint.".to_string(),
        manifest_version: 3,
        enabled: true,
        pinned: true,
        source: "webstore".to_string(),
        permissions: vec!["storage".to_string()],
        host_permissions: vec!["<all_urls>".to_string()],
        install_path: Some(format!("Downloads/{file_name}")),
        store_id: Some(store_id.clone()),
        store_url: Some(store_url),
        accent: "#C81E45".to_string(),
    };

    let snapshot = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.downloads.insert(
            0,
            DownloadItem {
                id: format!("dl-{}", Uuid::new_v4().simple()),
                file_name: file_name.clone(),
                url: crx_url,
                path: Some(format!("Downloads/{file_name}")),
                status: "downloading".to_string(),
                started_at: now_millis(),
                completed_at: None,
                total_bytes: None,
                received_bytes: Some(0),
                speed_bytes_per_sec: Some(0),
                mime_type: Some("application/x-chrome-extension".to_string()),
                source_label: Some("Chrome Web Store".to_string()),
                error: None,
            },
        );
        guard.store.extensions.retain(|existing| existing.id != ext.id);
        guard.store.extensions.push(ext);
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
    emit_downloads_changed(&app);
    Ok(snapshot)
}

#[tauri::command]
pub fn vault_status(app: AppHandle) -> crate::vault::VaultStatus {
    crate::vault::get_vault_status(&app)
}

#[tauri::command]
pub fn vault_list_metadata(
    app: AppHandle,
    query: Option<String>,
    match_url: Option<String>,
) -> Result<Vec<crate::vault::VaultEntryMetadata>, String> {
    crate::vault::list_vault_metadata(&app, query, match_url)
}

#[tauri::command]
pub fn vault_save_entry(
    app: AppHandle,
    entry: crate::vault::VaultEntryInput,
) -> Result<crate::vault::VaultEntryMetadata, String> {
    crate::vault::save_vault_entry(&app, entry)
}

#[tauri::command]
pub fn vault_delete_entry(app: AppHandle, id: String) -> Result<bool, String> {
    crate::vault::delete_vault_entry(&app, &id)
}

#[tauri::command]
pub fn vault_reveal_password(app: AppHandle, id: String) -> Result<String, String> {
    crate::vault::reveal_vault_password(&app, &id)
}

#[tauri::command]
pub fn vault_import_csv(
    app: AppHandle,
    raw_csv: String,
) -> Result<crate::vault::VaultImportResult, String> {
    crate::vault::import_vault_csv(&app, raw_csv)
}

#[tauri::command]
pub fn vault_wipe(app: AppHandle) -> Result<(), String> {
    crate::vault::wipe_vault(&app)
}

