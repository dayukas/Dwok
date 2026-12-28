use std::fs;
use std::path::PathBuf;

use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, WebviewBuilder};
use tauri::{
    AppHandle, Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, PhysicalSize,
    WebviewUrl,
};
use url::Url;
use uuid::Uuid;

use crate::adblock::blocked_domain_for_url;
use crate::models::{
    BlockedEvent, BlockedRequestLog, ClosedTabEntry, ContentBounds, DownloadItem, HistoryEntry,
    SessionTabEntry, TabMeta, TabsChangedEvent, NEWTAB_URL,
};
use crate::state::{now_millis, AppState};
use crate::storage::save_store;
use crate::url_utils::{favicon_url_for, is_safe_web_url, resolve_omnibox_input};
use crate::win_chrome::sync_maximize_overlay;
use crate::win_webview2::{
    attach_tab_webview2_hooks, build_cookie_banner_init_script, build_fingerprint_init_script,
    set_webview_memory_low, set_webview_muted,
};

const MAX_HISTORY_ENTRIES: usize = 500;
const MAX_CLOSED_TABS: usize = 20;
const MAX_BLOCKED_LOGS: usize = 150;
const SHELL_LABEL: &str = "shell";
const MAIN_WINDOW_LABEL: &str = "main";

/// Shared Chromium flags applied identically to every external tab WebView2.
/// All tabs sharing a `data_directory` MUST receive the exact same arguments to
/// avoid WebView2 `HRESULT(0x8007134f)` initialization failures.
/// NOTE: `--disable-extensions` was intentionally removed so unpacked Chromium
/// extensions can run inside WebView2 when `AreBrowserExtensionsEnabled` is enabled.
const TAB_BROWSER_ARGS: &str = "--disable-component-update";

pub fn sanitize_space_id(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .take(32)
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "personal".to_string()
    } else {
        trimmed.to_string()
    }
}

fn tabs_profile_dir(app: &AppHandle, is_private: bool, space_id: &str) -> Option<PathBuf> {
    let base = app.path().app_local_data_dir().ok()?;
    let dir = if is_private {
        base.join("incognito_profile")
    } else {
        let safe_space = sanitize_space_id(space_id);
        if safe_space == "personal" {
            // Preserve existing user session directory for the default Space.
            base.join("tabs_profile")
        } else {
            // Real per-Space cookie/storage isolation on Windows WebView2.
            base.join("spaces").join(safe_space)
        }
    };
    let _ = fs::create_dir_all(&dir);
    Some(dir)
}

fn maybe_upgrade_https(raw: String, https_upgrade: bool) -> String {
    if !https_upgrade || !raw.starts_with("http://") {
        return raw;
    }
    if let Ok(mut parsed) = Url::parse(&raw) {
        let host = parsed.host_str().unwrap_or_default().to_ascii_lowercase();
        if host != "localhost" && host != "127.0.0.1" && !host.starts_with("192.168.") {
            let _ = parsed.set_scheme("https");
            return parsed.to_string();
        }
    }
    raw
}

pub fn emit_tabs_changed(app: &AppHandle) {
    let payload = {
        let state = app.state::<AppState>();
        let Ok(guard) = state.inner.lock() else {
            return;
        };
        TabsChangedEvent {
            tabs: guard.tabs.clone(),
            active_tab_id: guard.active_tab_id.clone(),
            recently_closed: guard.recently_closed.clone(),
        }
    };
    let _ = app.emit_to(
        EventTarget::webview(SHELL_LABEL),
        "diynosk://tabs-changed",
        payload,
    );
}

/// Persists all non-private open tabs and the active tab index atomically so
/// Dwok reopens exactly where you left off (Brave-style session restore).
pub fn persist_session_tabs(app: &AppHandle) {
    let snapshot = {
        let state = app.state::<AppState>();
        let Ok(mut guard) = state.inner.lock() else {
            return;
        };
        if guard.tabs.is_empty() {
            return;
        }
        let mut session_tabs = Vec::new();
        let mut active_index: Option<usize> = None;
        let active_id = guard.active_tab_id.clone();

        for tab in guard.tabs.iter() {
            if tab.is_private {
                continue;
            }
            if active_id.as_deref() == Some(tab.id.as_str()) {
                active_index = Some(session_tabs.len());
            }
            session_tabs.push(SessionTabEntry {
                url: tab.url.clone(),
                title: tab.title.clone(),
                is_pinned: tab.is_pinned,
                space_id: tab.space_id.clone(),
                zoom_level: tab.zoom_level,
            });
        }

        guard.store.session_tabs = session_tabs;
        guard.store.session_active_index = active_index;
        guard.store.clone()
    };
    let _ = save_store(app, &snapshot);
}

/// Reopens saved session tabs on startup when `startup_behavior` is `"restore"`,
/// or opens the configured homepage / New Tab page otherwise.
pub fn restore_session_tabs_impl(app: &AppHandle) {
    let (startup_behavior, homepage, saved_tabs, saved_active_index) = {
        let state = app.state::<AppState>();
        let Ok(guard) = state.inner.lock() else {
            let _ = create_tab_impl(app, Some(NEWTAB_URL.to_string()), false, None);
            return;
        };
        (
            guard.store.settings.startup_behavior.clone(),
            guard.store.settings.homepage.clone(),
            guard.store.session_tabs.clone(),
            guard.store.session_active_index,
        )
    };

    if startup_behavior == "restore" && !saved_tabs.is_empty() {
        let mut created_ids: Vec<String> = Vec::with_capacity(saved_tabs.len());
        for entry in saved_tabs {
            let target_url = if entry.url.trim().is_empty() {
                NEWTAB_URL.to_string()
            } else {
                entry.url
            };
            if let Ok(tab) = create_tab_impl(
                app,
                Some(target_url),
                false,
                Some(entry.space_id),
            ) {
                {
                    let state = app.state::<AppState>();
                    if let Ok(mut guard) = state.inner.lock() {
                        if let Some(t) = guard.tabs.iter_mut().find(|t| t.id == tab.id) {
                            t.is_pinned = entry.is_pinned;
                            t.zoom_level = entry.zoom_level.clamp(0.5, 2.0);
                            if !entry.title.trim().is_empty() && !t.is_internal {
                                t.title = entry.title;
                            }
                        }
                    }
                }
                created_ids.push(tab.id);
            }
        }
        if !created_ids.is_empty() {
            let idx = saved_active_index
                .unwrap_or(created_ids.len() - 1)
                .min(created_ids.len() - 1);
            let _ = switch_tab_impl(app, &created_ids[idx]);
            return;
        }
    }

    let initial_url = if startup_behavior == "homepage" && !homepage.trim().is_empty() {
        homepage
    } else {
        NEWTAB_URL.to_string()
    };
    let _ = create_tab_impl(app, Some(initial_url), false, None);
}

pub fn emit_downloads_changed(app: &AppHandle) {
    let downloads = {
        let state = app.state::<AppState>();
        let Ok(guard) = state.inner.lock() else {
            return;
        };
        guard.downloads.clone()
    };
    let _ = app.emit_to(
        EventTarget::webview(SHELL_LABEL),
        "diynosk://downloads-changed",
        downloads,
    );
}

/// Records a blocked tracker hit, appends to live inspector ring buffer, persists counters, and notifies the shell UI.
pub fn record_blocked_event(
    app: &AppHandle,
    tab_id: &str,
    domain: String,
    resource_type: String,
) {
    let log = BlockedRequestLog {
        id: format!("blk-{}", Uuid::new_v4().simple()),
        tab_id: tab_id.to_string(),
        domain: domain.clone(),
        resource_type,
        timestamp: now_millis(),
    };

    let (total_blocked, snapshot) = {
        let state = app.state::<AppState>();
        let Ok(mut guard) = state.inner.lock() else {
            return;
        };
        guard.store.total_blocked += 1;
        if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
            tab.blocked_count += 1;
        }
        guard.blocked_logs.insert(0, log.clone());
        if guard.blocked_logs.len() > MAX_BLOCKED_LOGS {
            guard.blocked_logs.truncate(MAX_BLOCKED_LOGS);
        }
        (guard.store.total_blocked, guard.store.clone())
    };
    let _ = save_store(app, &snapshot);
    let _ = app.emit_to(
        EventTarget::webview(SHELL_LABEL),
        "diynosk://blocked",
        BlockedEvent {
            tab_id: tab_id.to_string(),
            domain,
            total_blocked,
            log,
        },
    );
    emit_tabs_changed(app);
}

fn push_history_entry(app: &AppHandle, title: String, url: String, is_private: bool) {
    if is_private || url == NEWTAB_URL || url.starts_with("about:") {
        return;
    }
    let snapshot = {
        let state = app.state::<AppState>();
        let Ok(mut guard) = state.inner.lock() else {
            return;
        };
        if let Some(first) = guard.store.history.first_mut() {
            if first.url == url {
                if !title.is_empty() && title != url {
                    first.title = title;
                }
                first.visited_at = now_millis();
                return;
            }
        }
        guard.store.history.insert(
            0,
            HistoryEntry {
                id: format!("hist-{}", Uuid::new_v4().simple()),
                title: if title.is_empty() { url.clone() } else { title },
                url,
                visited_at: now_millis(),
            },
        );
        if guard.store.history.len() > MAX_HISTORY_ENTRIES {
            guard.store.history.truncate(MAX_HISTORY_ENTRIES);
        }
        guard.store.clone()
    };
    let _ = save_store(app, &snapshot);
}

/// Ensures the active external tab webview matches `content_bounds`, visibility state,
/// and WebView2 memory target level (`LOW` for background tabs, `NORMAL` for active).
/// All MutexGuards are dropped before calling any WebView2 APIs.
pub fn sync_webview_visibility(app: &AppHandle) {
    let (tabs, active_id, bounds, overlay_open) = {
        let state = app.state::<AppState>();
        let Ok(guard) = state.inner.lock() else {
            return;
        };
        (
            guard.tabs.clone(),
            guard.active_tab_id.clone(),
            guard.content_bounds,
            guard.overlay_open,
        )
    };

    for tab in tabs {
        if tab.is_internal {
            continue;
        }
        if let Some(webview) = app.get_webview(&tab.webview_label) {
            let is_active = active_id.as_deref() == Some(tab.id.as_str());
            let should_show = !overlay_open && is_active;
            if should_show && bounds.width > 10.0 && bounds.height > 10.0 {
                let _ = webview.set_position(LogicalPosition::new(bounds.x, bounds.y));
                let _ = webview.set_size(LogicalSize::new(bounds.width, bounds.height));
                let _ = webview.show();
                set_webview_memory_low(&webview, false);
            } else {
                let _ = webview.hide();
                set_webview_memory_low(&webview, !is_active);
            }
        }
    }
}

pub fn handle_window_resized(
    app: &AppHandle,
    physical_size: PhysicalSize<u32>,
) -> Result<(), String> {
    let Some(window) = app.get_window(MAIN_WINDOW_LABEL) else {
        return Ok(());
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let logical = physical_size.to_logical::<f64>(scale);

    if let Some(shell) = app.get_webview(SHELL_LABEL) {
        let _ = shell.set_position(LogicalPosition::new(0.0, 0.0));
        let _ = shell.set_size(LogicalSize::new(logical.width, logical.height));
    }

    let max_btn_rect = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let max_w = (logical.width - guard.content_bounds.x).max(0.0);
        let max_h = (logical.height - guard.content_bounds.y).max(0.0);
        guard.content_bounds.width = max_w;
        guard.content_bounds.height = max_h;
        guard.max_button_rect
    };

    sync_webview_visibility(app);
    sync_maximize_overlay(app, max_btn_rect);
    Ok(())
}

#[allow(clippy::too_many_arguments)]
fn spawn_child_webview(
    app: &AppHandle,
    tab_id: &str,
    webview_label: &str,
    parsed_url: Url,
    bounds: ContentBounds,
    is_private: bool,
    space_id: &str,
    zoom_level: f64,
    is_muted: bool,
) -> Result<(), String> {
    let Some(window) = app.get_window(MAIN_WINDOW_LABEL) else {
        return Err("Main browser window is unavailable".to_string());
    };

    let (fingerprint_mode, adblock_enabled, cookie_banner_auto_reject) = {
        let state = app.state::<AppState>();
        let guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        (
            guard.store.settings.fingerprint_protection.clone(),
            guard.store.settings.adblock_enabled,
            guard.store.settings.cookie_banner_auto_reject,
        )
    };

    let safe_space_id = sanitize_space_id(space_id);
    let nav_app = app.clone();
    let nav_tab_id = tab_id.to_string();
    let popup_app = app.clone();
    let popup_tab_id = tab_id.to_string();
    let popup_space_id = safe_space_id.clone();
    let load_app = app.clone();
    let load_tab_id = tab_id.to_string();
    let title_app = app.clone();
    let title_tab_id = tab_id.to_string();
    let dl_app = app.clone();

    let mut builder =
        WebviewBuilder::new(webview_label.to_string(), WebviewUrl::External(parsed_url))
            .additional_browser_args(TAB_BROWSER_ARGS);

    if is_private {
        builder = builder.incognito(true);
    }

    if let Some(profile_dir) = tabs_profile_dir(app, is_private, &safe_space_id) {
        builder = builder.data_directory(profile_dir);
    }

    if let Some(script) = build_fingerprint_init_script(&fingerprint_mode) {
        builder = builder.initialization_script(script);
    }

    if adblock_enabled && cookie_banner_auto_reject {
        builder = builder.initialization_script(build_cookie_banner_init_script());
    }

    builder = builder
        .on_navigation(move |url| {
            // Strict protocol safety: only allow http and https inside content tabs
            if !is_safe_web_url(url) {
                return false;
            }

            let (enabled, custom_rules) = {
                let state = nav_app.state::<AppState>();
                let Ok(guard) = state.inner.lock() else {
                    return true;
                };
                (
                    guard.store.settings.adblock_enabled,
                    guard.store.settings.custom_blocked_domains.clone(),
                )
            };

            if let Some(domain) = blocked_domain_for_url(url, enabled, &custom_rules) {
                let stats_app = nav_app.clone();
                let stats_tab = nav_tab_id.clone();
                std::thread::spawn(move || {
                    record_blocked_event(&stats_app, &stats_tab, domain, "document".to_string());
                });
                return false;
            }

            true
        })
        .on_new_window(move |url, _features| {
            // Route `target="_blank"` / `window.open()` safely into a new Dwok tab.
            if !is_safe_web_url(&url) {
                return NewWindowResponse::Deny;
            }

            let (enabled, custom_rules) = {
                let state = popup_app.state::<AppState>();
                let Ok(guard) = state.inner.lock() else {
                    return NewWindowResponse::Deny;
                };
                (
                    guard.store.settings.adblock_enabled,
                    guard.store.settings.custom_blocked_domains.clone(),
                )
            };

            if let Some(domain) = blocked_domain_for_url(&url, enabled, &custom_rules) {
                let stats_app = popup_app.clone();
                let stats_tab = popup_tab_id.clone();
                std::thread::spawn(move || {
                    record_blocked_event(&stats_app, &stats_tab, domain, "popup".to_string());
                });
                return NewWindowResponse::Deny;
            }

            // Spawn on a worker thread to avoid blocking the WebView2 COM STA callback.
            let next_app = popup_app.clone();
            let next_space = popup_space_id.clone();
            let target_url = url.to_string();
            std::thread::spawn(move || {
                let _ = create_tab_impl(&next_app, Some(target_url), is_private, Some(next_space));
            });
            NewWindowResponse::Deny
        })
        .on_document_title_changed(move |_webview, title| {
            let clean = title.trim().to_string();
            if clean.is_empty() {
                return;
            }
            let updated = {
                let state = title_app.state::<AppState>();
                let Ok(mut guard) = state.inner.lock() else {
                    return;
                };
                let mut found = None;
                if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == title_tab_id) {
                    tab.title = clean.clone();
                    found = Some((tab.url.clone(), tab.is_private));
                }
                found
            };
            if let Some((url, private_mode)) = updated {
                push_history_entry(&title_app, clean, url, private_mode);
            }
            emit_tabs_changed(&title_app);
        })
        .on_page_load(move |_webview, payload| {
            let url = payload.url().clone();
            let is_loading = matches!(payload.event(), PageLoadEvent::Started);
            let url_str = url.to_string();
            let favicon = favicon_url_for(&url);

            let loaded_info = {
                let state = load_app.state::<AppState>();
                let Ok(mut guard) = state.inner.lock() else {
                    return;
                };
                let mut out_info = None;
                if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == load_tab_id) {
                    tab.url = url_str.clone();
                    tab.favicon = favicon;
                    tab.is_loading = is_loading;
                    tab.is_internal = false;
                    if tab.title.is_empty() || tab.title == "New Tab" || tab.title == "Private Tab"
                    {
                        tab.title = url.host_str().unwrap_or("Loading").to_string();
                    }
                    out_info = Some((tab.title.clone(), tab.is_private));
                }
                out_info
            };

            if !is_loading {
                if let Some((tab_title, private_mode)) = loaded_info {
                    push_history_entry(&load_app, tab_title, url_str, private_mode);
                }
            }
            emit_tabs_changed(&load_app);
        })
        .on_download(move |_webview, event| {
            match event {
                DownloadEvent::Requested { url, destination } => {
                    let file_name = destination
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("download")
                        .to_string();
                    let path_str = destination.to_string_lossy().to_string();
                    {
                        let state = dl_app.state::<AppState>();
                        if let Ok(mut guard) = state.inner.lock() {
                            guard.downloads.insert(
                                0,
                                DownloadItem {
                                    id: format!("dl-{}", Uuid::new_v4().simple()),
                                    file_name,
                                    url: url.to_string(),
                                    path: Some(path_str),
                                    status: "downloading".to_string(),
                                    started_at: now_millis(),
                                    completed_at: None,
                                    total_bytes: None,
                                    received_bytes: Some(0),
                                    speed_bytes_per_sec: Some(0),
                                    mime_type: None,
                                    source_label: Some("WebView2".to_string()),
                                    error: None,
                                },
                            );
                        };
                    }
                    emit_downloads_changed(&dl_app);
                }
                DownloadEvent::Finished { url, path, success } => {
                    {
                        let state = dl_app.state::<AppState>();
                        if let Ok(mut guard) = state.inner.lock() {
                            if let Some(item) =
                                guard.downloads.iter_mut().find(|d| d.url == url.as_str())
                            {
                                item.status = if success {
                                    "completed".to_string()
                                } else {
                                    "failed".to_string()
                                };
                                item.speed_bytes_per_sec = Some(0);
                                item.completed_at = Some(now_millis());
                                if let Some(final_path) = path {
                                    item.path = Some(final_path.to_string_lossy().to_string());
                                }
                            }
                        };
                    }
                    emit_downloads_changed(&dl_app);
                }
                _ => {}
            }
            true
        });

    let child_webview = window
        .add_child(
            builder,
            LogicalPosition::new(bounds.x, bounds.y),
            LogicalSize::new(bounds.width.max(320.0), bounds.height.max(200.0)),
        )
        .map_err(|e| format!("Failed to create tab webview: {e}"))?;

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    if (zoom_level - 1.0).abs() > 0.001 {
        let _ = child_webview.set_zoom(zoom_level);
    }

    if is_muted {
        set_webview_muted(&child_webview, true);
    }

    // Bind Windows WebView2 shortcut forwarding + sub-resource adblock interception.
    attach_tab_webview2_hooks(app, &child_webview, tab_id);

    Ok(())
}

pub fn create_tab_impl(
    app: &AppHandle,
    raw_url: Option<String>,
    is_private: bool,
    space_id: Option<String>,
) -> Result<TabMeta, String> {
    let (search_engine, https_upgrade, default_space, bounds) = {
        let state = app.state::<AppState>();
        let guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        (
            guard.store.settings.search_engine.clone(),
            guard.store.settings.https_upgrade,
            guard.store.settings.active_space_id.clone(),
            guard.content_bounds,
        )
    };

    let safe_space_id = sanitize_space_id(space_id.as_deref().unwrap_or(&default_space));
    let resolved = maybe_upgrade_https(
        resolve_omnibox_input(raw_url.as_deref().unwrap_or(NEWTAB_URL), &search_engine),
        https_upgrade,
    );
    let is_internal = resolved == NEWTAB_URL;
    let id = Uuid::new_v4().simple().to_string();
    let webview_label = format!("tab-{}", &id[..12]);

    let title = if is_internal {
        if is_private {
            "Private Tab".to_string()
        } else {
            "New Tab".to_string()
        }
    } else {
        Url::parse(&resolved)
            .ok()
            .and_then(|u| u.host_str().map(str::to_string))
            .unwrap_or_else(|| "Loading...".to_string())
    };

    let favicon = if is_internal {
        None
    } else {
        Url::parse(&resolved).ok().and_then(|u| favicon_url_for(&u))
    };

    let tab = TabMeta {
        id: id.clone(),
        webview_label: webview_label.clone(),
        title,
        url: resolved.clone(),
        favicon,
        is_loading: !is_internal,
        is_internal,
        blocked_count: 0,
        is_pinned: false,
        is_muted: false,
        is_private,
        zoom_level: 1.0,
        space_id: safe_space_id.clone(),
    };

    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        guard.tabs.push(tab.clone());
        guard.active_tab_id = Some(id.clone());
    }

    if !is_internal {
        let parsed = Url::parse(&resolved).map_err(|e| format!("Invalid URL: {e}"))?;
        spawn_child_webview(
            app,
            &id,
            &webview_label,
            parsed,
            bounds,
            is_private,
            &safe_space_id,
            1.0,
            false,
        )?;
    }

    sync_webview_visibility(app);
    emit_tabs_changed(app);
    persist_session_tabs(app);
    Ok(tab)
}

pub fn navigate_tab_impl(app: &AppHandle, tab_id: &str, raw_input: &str) -> Result<(), String> {
    let (
        search_engine,
        https_upgrade,
        bounds,
        existing_label,
        was_internal,
        is_private,
        space_id,
        zoom_level,
        is_muted,
    ) = {
        let state = app.state::<AppState>();
        let guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let Some(tab) = guard.tabs.iter().find(|t| t.id == tab_id) else {
            return Err("Tab not found".to_string());
        };
        (
            guard.store.settings.search_engine.clone(),
            guard.store.settings.https_upgrade,
            guard.content_bounds,
            tab.webview_label.clone(),
            tab.is_internal,
            tab.is_private,
            tab.space_id.clone(),
            tab.zoom_level,
            tab.is_muted,
        )
    };

    let resolved = maybe_upgrade_https(
        resolve_omnibox_input(raw_input, &search_engine),
        https_upgrade,
    );
    let target_internal = resolved == NEWTAB_URL;

    if target_internal {
        {
            let state = app.state::<AppState>();
            if let Ok(mut guard) = state.inner.lock() {
                if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
                    tab.url = NEWTAB_URL.to_string();
                    tab.title = if tab.is_private {
                        "Private Tab".to_string()
                    } else {
                        "New Tab".to_string()
                    };
                    tab.favicon = None;
                    tab.is_loading = false;
                    tab.is_internal = true;
                }
            };
        }
        if let Some(wv) = app.get_webview(&existing_label) {
            let _ = wv.hide();
        }
        sync_webview_visibility(app);
        emit_tabs_changed(app);
        persist_session_tabs(app);
        return Ok(());
    }

    let parsed = Url::parse(&resolved).map_err(|e| format!("Invalid URL: {e}"))?;
    let host_title = parsed.host_str().unwrap_or("Loading").to_string();
    let favicon = favicon_url_for(&parsed);

    {
        let state = app.state::<AppState>();
        if let Ok(mut guard) = state.inner.lock() {
            if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
                tab.url = resolved.clone();
                tab.title = host_title;
                tab.favicon = favicon;
                tab.is_loading = true;
                tab.is_internal = false;
            }
        };
    }

    if was_internal || app.get_webview(&existing_label).is_none() {
        spawn_child_webview(
            app,
            tab_id,
            &existing_label,
            parsed,
            bounds,
            is_private,
            &space_id,
            zoom_level,
            is_muted,
        )?;
    } else if let Some(wv) = app.get_webview(&existing_label) {
        wv.navigate(parsed)
            .map_err(|e| format!("Navigation failed: {e}"))?;
    }

    sync_webview_visibility(app);
    emit_tabs_changed(app);
    persist_session_tabs(app);
    Ok(())
}

pub fn close_tab_impl(app: &AppHandle, tab_id: &str) -> Result<(), String> {
    let (removed_label, need_fallback, close_on_last, cleared_snapshot) = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        let Some(pos) = guard.tabs.iter().position(|t| t.id == tab_id) else {
            return Ok(());
        };
        let removed = guard.tabs.remove(pos);

        if !removed.is_private && removed.url != NEWTAB_URL {
            guard.recently_closed.insert(
                0,
                ClosedTabEntry {
                    title: removed.title.clone(),
                    url: removed.url.clone(),
                    is_private: removed.is_private,
                    closed_at: now_millis(),
                },
            );
            if guard.recently_closed.len() > MAX_CLOSED_TABS {
                guard.recently_closed.truncate(MAX_CLOSED_TABS);
            }
        }

        let mut store_dirty = false;
        if !removed.is_private && removed.url != NEWTAB_URL {
            if let Ok(parsed) = Url::parse(&removed.url) {
                let closed_origin = parsed.origin().ascii_serialization();
                let closed_host = parsed
                    .host_str()
                    .unwrap_or("")
                    .trim_start_matches("www.")
                    .to_ascii_lowercase();
                let still_open = guard.tabs.iter().any(|t| {
                    Url::parse(&t.url)
                        .map(|u| u.origin().ascii_serialization() == closed_origin)
                        .unwrap_or(false)
                });
                if !still_open && !closed_origin.is_empty() && closed_origin != "null" {
                    guard.session_permissions.remove(&closed_origin);
                    let forget_all = guard.store.settings.forgetful_browsing;
                    let forget_host = !closed_host.is_empty()
                        && guard.store.settings.forgetful_hosts.iter().any(|h| {
                            h.trim().trim_start_matches("www.").eq_ignore_ascii_case(&closed_host)
                        });
                    if forget_all || forget_host {
                        guard.store.history.retain(|entry| {
                            Url::parse(&entry.url)
                                .ok()
                                .and_then(|u| u.host_str().map(|s| s.trim_start_matches("www.").to_ascii_lowercase()))
                                .as_deref()
                                != Some(closed_host.as_str())
                        });
                        store_dirty = true;
                    }
                }
            }
        }

        if guard.active_tab_id.as_deref() == Some(tab_id) {
            if guard.tabs.is_empty() {
                guard.active_tab_id = None;
            } else {
                let next_idx = pos.min(guard.tabs.len() - 1);
                guard.active_tab_id = Some(guard.tabs[next_idx].id.clone());
            }
        }

        let is_empty = guard.tabs.is_empty();
        let close_window = guard.store.settings.close_window_on_last_tab;
        let cleared = if is_empty && close_window {
            guard.store.session_tabs.clear();
            guard.store.session_active_index = None;
            Some(guard.store.clone())
        } else if store_dirty {
            Some(guard.store.clone())
        } else {
            None
        };

        (removed.webview_label, is_empty, close_window, cleared)
    };

    if let Some(wv) = app.get_webview(&removed_label) {
        let _ = wv.close();
    }

    if let Some(snapshot) = cleared_snapshot {
        let _ = save_store(app, &snapshot);
    }

    if need_fallback {
        if close_on_last {
            if let Some(window) = app.get_window(MAIN_WINDOW_LABEL) {
                let _ = window.close();
            }
            return Ok(());
        }
        let _ = create_tab_impl(app, Some(NEWTAB_URL.to_string()), false, None);
        return Ok(());
    }

    sync_webview_visibility(app);
    emit_tabs_changed(app);
    persist_session_tabs(app);
    Ok(())
}

pub fn restore_closed_tab_impl(
    app: &AppHandle,
    index: Option<usize>,
) -> Result<Option<TabMeta>, String> {
    let next = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if guard.recently_closed.is_empty() {
            None
        } else {
            let idx = index.unwrap_or(0).min(guard.recently_closed.len() - 1);
            Some(guard.recently_closed.remove(idx))
        }
    };

    let Some(entry) = next else {
        return Ok(None);
    };
    let tab = create_tab_impl(app, Some(entry.url), entry.is_private, None)?;
    Ok(Some(tab))
}

pub fn toggle_pin_tab_impl(app: &AppHandle, tab_id: &str) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
            tab.is_pinned = !tab.is_pinned;
        }
        // Keep pinned tabs neatly ordered before unpinned tabs
        guard.tabs.sort_by_key(|t| !t.is_pinned);
    }
    emit_tabs_changed(app);
    Ok(())
}

pub fn toggle_mute_tab_impl(app: &AppHandle, tab_id: &str) -> Result<(), String> {
    let target = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
            tab.is_muted = !tab.is_muted;
            Some((tab.webview_label.clone(), tab.is_muted, tab.is_internal))
        } else {
            None
        }
    };

    if let Some((label, muted, is_internal)) = target {
        if !is_internal {
            if let Some(wv) = app.get_webview(&label) {
                set_webview_muted(&wv, muted);
            }
        }
    }
    emit_tabs_changed(app);
    Ok(())
}

pub fn set_tab_zoom_impl(app: &AppHandle, tab_id: &str, zoom_level: f64) -> Result<(), String> {
    let clamped = zoom_level.clamp(0.5, 2.0);
    let target = {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if let Some(tab) = guard.tabs.iter_mut().find(|t| t.id == tab_id) {
            tab.zoom_level = clamped;
            Some((tab.webview_label.clone(), tab.is_internal))
        } else {
            None
        }
    };

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    if let Some((label, is_internal)) = target {
        if !is_internal {
            if let Some(wv) = app.get_webview(&label) {
                let _ = wv.set_zoom(clamped);
            }
        }
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let _ = target;

    emit_tabs_changed(app);
    Ok(())
}

pub fn switch_tab_impl(app: &AppHandle, tab_id: &str) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "State lock poisoned".to_string())?;
        if !guard.tabs.iter().any(|t| t.id == tab_id) {
            return Err("Tab not found".to_string());
        }
        guard.active_tab_id = Some(tab_id.to_string());
    }
    sync_webview_visibility(app);
    emit_tabs_changed(app);
    persist_session_tabs(app);
    Ok(())
}
