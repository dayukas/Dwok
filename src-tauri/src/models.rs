use serde::{Deserialize, Serialize};

pub const NEWTAB_URL: &str = "diynosk://newtab";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TabMeta {
    pub id: String,
    pub webview_label: String,
    pub title: String,
    pub url: String,
    pub favicon: Option<String>,
    pub is_loading: bool,
    pub is_internal: bool,
    pub blocked_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bookmark {
    pub id: String,
    pub title: String,
    pub url: String,
    pub created_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: String,
    pub title: String,
    pub url: String,
    pub visited_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedSite {
    pub id: String,
    pub title: String,
    pub url: String,
    pub accent: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadItem {
    pub id: String,
    pub file_name: String,
    pub url: String,
    pub path: Option<String>,
    pub status: String,
    pub started_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserSettings {
    pub search_engine: String,
    pub theme: String,
    pub accent_color: String,
    pub tab_layout: String,
    pub homepage: String,
    pub adblock_enabled: bool,
    pub custom_blocked_domains: Vec<String>,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            search_engine: "duckduckgo".to_string(),
            theme: "obsidian".to_string(),
            accent_color: "#D9531E".to_string(),
            tab_layout: "sidebar".to_string(),
            homepage: NEWTAB_URL.to_string(),
            adblock_enabled: true,
            custom_blocked_domains: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserStore {
    pub bookmarks: Vec<Bookmark>,
    pub history: Vec<HistoryEntry>,
    pub pinned_sites: Vec<PinnedSite>,
    pub settings: BrowserSettings,
    pub total_blocked: u64,
}

impl Default for BrowserStore {
    fn default() -> Self {
        Self {
            bookmarks: vec![
                Bookmark {
                    id: "bm-rust".to_string(),
                    title: "Rust Language".to_string(),
                    url: "https://www.rust-lang.org/".to_string(),
                    created_at: 1735200000000,
                },
                Bookmark {
                    id: "bm-tauri".to_string(),
                    title: "Tauri v2 Docs".to_string(),
                    url: "https://v2.tauri.app/".to_string(),
                    created_at: 1735200001000,
                },
            ],
            history: Vec::new(),
            pinned_sites: vec![
                PinnedSite {
                    id: "pin-github".to_string(),
                    title: "GitHub".to_string(),
                    url: "https://github.com/".to_string(),
                    accent: "#6E7681".to_string(),
                },
                PinnedSite {
                    id: "pin-rust".to_string(),
                    title: "Rust".to_string(),
                    url: "https://www.rust-lang.org/".to_string(),
                    accent: "#D9531E".to_string(),
                },
                PinnedSite {
                    id: "pin-tauri".to_string(),
                    title: "Tauri".to_string(),
                    url: "https://v2.tauri.app/".to_string(),
                    accent: "#24C8DB".to_string(),
                },
                PinnedSite {
                    id: "pin-mdn".to_string(),
                    title: "MDN Docs".to_string(),
                    url: "https://developer.mozilla.org/".to_string(),
                    accent: "#3B82F6".to_string(),
                },
                PinnedSite {
                    id: "pin-crates".to_string(),
                    title: "Crates.io".to_string(),
                    url: "https://crates.io/".to_string(),
                    accent: "#F59E0B".to_string(),
                },
                PinnedSite {
                    id: "pin-wiki".to_string(),
                    title: "Wikipedia".to_string(),
                    url: "https://www.wikipedia.org/".to_string(),
                    accent: "#8B5CF6".to_string(),
                },
            ],
            settings: BrowserSettings::default(),
            total_blocked: 0,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Default for ContentBounds {
    fn default() -> Self {
        Self {
            x: 236.0,
            y: 84.0,
            width: 1044.0,
            height: 716.0,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ButtonRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPayload {
    pub version: String,
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
    pub store: BrowserStore,
    pub downloads: Vec<DownloadItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabsChangedEvent {
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockedEvent {
    pub tab_id: String,
    pub domain: String,
    pub total_blocked: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutEvent {
    pub action: String,
}
