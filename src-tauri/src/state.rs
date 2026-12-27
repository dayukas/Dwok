use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::adblock::AdblockRuntime;
use crate::models::{BrowserStore, ButtonRect, ContentBounds, DownloadItem, TabMeta};

pub struct RuntimeState {
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
    pub store: BrowserStore,
    pub downloads: Vec<DownloadItem>,
    pub content_bounds: ContentBounds,
    pub max_button_rect: Option<ButtonRect>,
    pub overlay_open: bool,
}

pub struct AppState {
    pub inner: Mutex<RuntimeState>,
    pub adblock: AdblockRuntime,
}

impl AppState {
    pub fn new(store: BrowserStore) -> Self {
        let adblock = AdblockRuntime::new(
            store.settings.adblock_enabled,
            &store.settings.custom_blocked_domains,
        );
        Self {
            inner: Mutex::new(RuntimeState {
                tabs: Vec::new(),
                active_tab_id: None,
                store,
                downloads: Vec::new(),
                content_bounds: ContentBounds::default(),
                max_button_rect: None,
                overlay_open: false,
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
