use serde::{Deserialize, Serialize};

pub const NEWTAB_URL: &str = "diynosk://newtab";

fn default_true() -> bool {
    true
}

fn default_deny() -> String {
    "deny".to_string()
}

fn default_zoom() -> f64 {
    1.0
}

fn default_fingerprint_mode() -> String {
    "standard".to_string()
}

fn default_profile() -> String {
    "Default".to_string()
}

fn default_theme() -> String {
    "diynosk-crimson".to_string()
}

fn default_manifest_version() -> u8 {
    3
}

fn default_ext_source() -> String {
    "unpacked".to_string()
}

fn default_ext_accent() -> String {
    "#C81E45".to_string()
}

fn default_tab_layout() -> String {
    "topbar".to_string()
}

fn default_space_id() -> String {
    "personal".to_string()
}

fn default_startup_behavior() -> String {
    "restore".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionTabEntry {
    pub url: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default = "default_space_id")]
    pub space_id: String,
    #[serde(default = "default_zoom")]
    pub zoom_level: f64,
}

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
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default)]
    pub is_muted: bool,
    #[serde(default)]
    pub is_private: bool,
    #[serde(default = "default_zoom")]
    pub zoom_level: f64,
    #[serde(default = "default_space_id")]
    pub space_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClosedTabEntry {
    pub title: String,
    pub url: String,
    pub is_private: bool,
    pub closed_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockedRequestLog {
    pub id: String,
    pub tab_id: String,
    pub domain: String,
    pub resource_type: String,
    pub timestamp: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SitePermissionRule {
    pub origin: String,
    #[serde(default = "default_deny")]
    pub camera: String,
    #[serde(default = "default_deny")]
    pub microphone: String,
    #[serde(default = "default_deny")]
    pub location: String,
    #[serde(default = "default_deny")]
    pub notifications: String,
    #[serde(default = "default_deny")]
    pub clipboard: String,
    #[serde(default = "default_deny")]
    pub screen: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionRequestEvent {
    pub id: String,
    pub tab_id: String,
    pub origin: String,
    pub kind: String,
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
    #[serde(default)]
    pub completed_at: Option<u64>,
    #[serde(default)]
    pub total_bytes: Option<u64>,
    #[serde(default)]
    pub received_bytes: Option<u64>,
    #[serde(default)]
    pub speed_bytes_per_sec: Option<u64>,
    #[serde(default)]
    pub mime_type: Option<String>,
    #[serde(default)]
    pub source_label: Option<String>,
    #[serde(default)]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserExtension {
    pub id: String,
    pub name: String,
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_manifest_version")]
    pub manifest_version: u8,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default = "default_ext_source")]
    pub source: String,
    #[serde(default)]
    pub permissions: Vec<String>,
    #[serde(default)]
    pub host_permissions: Vec<String>,
    #[serde(default)]
    pub install_path: Option<String>,
    #[serde(default)]
    pub store_id: Option<String>,
    #[serde(default)]
    pub store_url: Option<String>,
    #[serde(default = "default_ext_accent")]
    pub accent: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserSettings {
    pub search_engine: String,
    #[serde(default = "default_theme")]
    pub theme: String,
    pub accent_color: String,
    #[serde(default = "default_tab_layout")]
    pub tab_layout: String,
    pub homepage: String,
    pub adblock_enabled: bool,
    pub custom_blocked_domains: Vec<String>,
    #[serde(default = "default_true")]
    pub bookmarks_bar_visible: bool,
    #[serde(default = "default_fingerprint_mode")]
    pub fingerprint_protection: String,
    #[serde(default = "default_true")]
    pub https_upgrade: bool,
    #[serde(default)]
    pub block_scripts: bool,
    #[serde(default = "default_profile")]
    pub active_profile: String,
    #[serde(default)]
    pub extension_developer_mode: bool,
    #[serde(default = "default_space_id")]
    pub active_space_id: String,
    #[serde(default = "default_true")]
    pub cookie_banner_auto_reject: bool,
    #[serde(default = "default_startup_behavior")]
    pub startup_behavior: String,
    #[serde(default = "default_true")]
    pub close_window_on_last_tab: bool,
    #[serde(default)]
    pub forgetful_browsing: bool,
    #[serde(default)]
    pub forgetful_hosts: Vec<String>,
    #[serde(default = "default_true")]
    pub de_amp_enabled: bool,
    #[serde(default)]
    pub speedreader_auto_enabled: bool,
    #[serde(default)]
    pub speedreader_excluded_hosts: Vec<String>,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            search_engine: "brave".to_string(),
            theme: default_theme(),
            accent_color: "#C81E45".to_string(),
            tab_layout: default_tab_layout(),
            homepage: NEWTAB_URL.to_string(),
            adblock_enabled: true,
            custom_blocked_domains: Vec::new(),
            bookmarks_bar_visible: true,
            fingerprint_protection: default_fingerprint_mode(),
            https_upgrade: true,
            block_scripts: false,
            active_profile: default_profile(),
            extension_developer_mode: false,
            active_space_id: default_space_id(),
            cookie_banner_auto_reject: true,
            startup_behavior: default_startup_behavior(),
            close_window_on_last_tab: true,
            forgetful_browsing: false,
            forgetful_hosts: Vec::new(),
            de_amp_enabled: true,
            speedreader_auto_enabled: false,
            speedreader_excluded_hosts: Vec::new(),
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
    #[serde(default)]
    pub site_permissions: Vec<SitePermissionRule>,
    #[serde(default)]
    pub extensions: Vec<BrowserExtension>,
    #[serde(default)]
    pub session_tabs: Vec<SessionTabEntry>,
    #[serde(default)]
    pub session_active_index: Option<usize>,
}

impl Default for BrowserStore {
    fn default() -> Self {
        Self {
            bookmarks: Vec::new(),
            history: Vec::new(),
            pinned_sites: Vec::new(),
            settings: BrowserSettings::default(),
            total_blocked: 0,
            site_permissions: Vec::new(),
            extensions: Vec::new(),
            session_tabs: Vec::new(),
            session_active_index: None,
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
            x: 0.0,
            y: 120.0,
            width: 1280.0,
            height: 680.0,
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
    pub recently_closed: Vec<ClosedTabEntry>,
    pub blocked_logs: Vec<BlockedRequestLog>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabsChangedEvent {
    pub tabs: Vec<TabMeta>,
    pub active_tab_id: Option<String>,
    pub recently_closed: Vec<ClosedTabEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockedEvent {
    pub tab_id: String,
    pub domain: String,
    pub total_blocked: u64,
    pub log: BlockedRequestLog,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutEvent {
    pub action: String,
}
