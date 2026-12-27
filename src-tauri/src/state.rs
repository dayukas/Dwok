use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::adblock::AdblockRuntime;
use crate::models::{
    BlockedRequestLog, BrowserStore, ButtonRect, ClosedTabEntry, ContentBounds, DownloadItem,
    TabMeta,
};

pub struct RuntimeState {
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
    pub store: BrowserStore,
    pub downloads: Vec<DownloadItem>,
    pub recently_closed: Vec<ClosedTabEntry>,
    pub blocked_logs: Vec<BlockedRequestLog>,
    pub content_bounds: ContentBounds,
    pub max_button_rect: Option<ButtonRect>,
    pub overlay_open: bool,
    /// Ephemeral per-origin permission decisions ("Until I close this site").
    /// Never written to disk; automatically cleared when the last tab for an origin closes.
    pub session_permissions: HashMap<String, HashMap<String, String>>,
}

pub struct AppState {
    pub inner: Mutex<RuntimeState>,
    pub adblock: AdblockRuntime,
}

impl AppState {
    pub fn new(store: BrowserStore) -> Self {
        let adblock = AdblockRuntime::new(
            store.settings.adblock_enabled,
            store.settings.block_scripts,
            &store.settings.custom_blocked_domains,
        );
        Self {
            inner: Mutex::new(RuntimeState {
                tabs: Vec::new(),
                active_tab_id: None,
                store,
                downloads: Vec::new(),
                recently_closed: Vec::new(),
                blocked_logs: Vec::new(),
                content_bounds: ContentBounds::default(),
                max_button_rect: None,
                overlay_open: false,
                session_permissions: HashMap::new(),
            }),
            adblock,
        }
    }
}

pub fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
