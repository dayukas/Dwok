use tauri::{AppHandle, Manager};
use uuid::Uuid;

use crate::models::{
    Bookmark, BootstrapPayload, BrowserSettings, BrowserStore, ButtonRect, ContentBounds,
    PinnedSite, SitePermissionRule, TabMeta, NEWTAB_URL,
};
use crate::state::{now_millis, AppState};
use crate::storage::save_store;
use crate::tabs::{
    close_tab_impl, create_tab_impl, emit_tabs_changed, navigate_tab_impl,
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
) -> Result<TabMeta, String> {
    create_tab_impl(&app, url, is_private.unwrap_or(false))
}

#[tauri::command]
pub async fn close_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    close_tab_impl(&app, &tab_id)
}

#[tauri::command]
pub async fn restore_closed_tab(app: AppHandle) -> Result<Option<TabMeta>, String> {
    restore_closed_tab_impl(&app)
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
        }
        if clear_closed_tabs {
            guard.recently_closed.clear();
        }
        guard.store.clone()
    };
    save_store(&app, &snapshot)?;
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
