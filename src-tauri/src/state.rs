use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::models::{BrowserStore, ContentBounds, DownloadItem, TabMeta};

pub struct RuntimeState {
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
    pub store: BrowserStore,
    pub downloads: Vec<DownloadItem>,
    pub content_bounds: ContentBounds,
    pub overlay_open: bool,
}

pub struct AppState {
    pub inner: Mutex<RuntimeState>,
}

impl AppState {
    pub fn new(store: BrowserStore) -> Self {
        Self {
            inner: Mutex::new(RuntimeState {
                tabs: Vec::new(),
                active_tab_id: None,
                store,
                downloads: Vec::new(),
                content_bounds: ContentBounds::default(),
                overlay_open: false,
            }),
        }
    }
}

pub fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
