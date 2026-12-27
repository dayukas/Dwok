use std::sync::{Arc, RwLock};

use adblock::engine::Engine;
use adblock::lists::{FilterSet, ParseOptions};
use adblock::request::Request;
use url::Url;

/// Compact built-in tracker and advertising host list compiled into Brave's
/// FlatBuffers-backed `adblock-rust` engine for low-RAM sub-resource blocking.
const BUILTIN_BLOCKED_DOMAINS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagmanager.com",
    "google-analytics.com",
    "adservice.google.com",
    "pagead2.googlesyndication.com",
    "ads.pubmatic.com",
    "adnxs.com",
    "criteo.com",
    "criteo.net",
    "outbrain.com",
    "taboola.com",
    "scorecardresearch.com",
    "quantserve.com",
    "hotjar.com",
    "fullstory.com",
    "mixpanel.com",
    "segment.io",
    "amplitude.com",
    "bat.bing.com",
    "analytics.tiktok.com",
    "ads-twitter.com",
    "pixel.facebook.com",
    "connect.facebook.net",
    "amazon-adsystem.com",
    "rubiconproject.com",
    "openx.net",
    "casalemedia.com",
    "pubmatic.com",
];

fn normalize_domain(raw: &str) -> String {
    raw.trim()
        .trim_start_matches("||")
        .trim_end_matches('^')
        .trim_end_matches('.')
        .to_ascii_lowercase()
}

fn build_filter_rules(custom_domains: &[String]) -> Vec<String> {
    let mut rules = Vec::with_capacity(BUILTIN_BLOCKED_DOMAINS.len() + custom_domains.len());
    for domain in BUILTIN_BLOCKED_DOMAINS {
        rules.push(format!("||{domain}^"));
    }
    for raw in custom_domains {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        // Preserve full ABP rules (e.g. `||example.com^`, `@@allowlist`) as-is.
        if trimmed.starts_with("||") || trimmed.starts_with("@@") || trimmed.contains('/') {
            rules.push(trimmed.to_string());
        } else {
            let clean = normalize_domain(trimmed);
            if !clean.is_empty() {
                rules.push(format!("||{clean}^"));
            }
        }
    }
    rules
}

fn compile_engine(custom_domains: &[String]) -> Engine {
    let raw_list = build_filter_rules(custom_domains).join("\n");
    let mut filter_set = FilterSet::new(true);
    filter_set.add_filter_list(&raw_list, ParseOptions::default());
    Engine::new_with_filter_set(filter_set)
}

struct AdblockSnapshot {
    enabled: bool,
    block_scripts: bool,
    custom_signature: Vec<String>,
    engine: Arc<Engine>,
}

/// Thread-safe, read-optimized wrapper around Brave's `adblock-rust` `Engine`.
/// Recompiles only when custom rules change—never on individual network requests.
#[derive(Clone)]
pub struct AdblockRuntime {
    inner: Arc<RwLock<AdblockSnapshot>>,
}

impl AdblockRuntime {
    pub fn new(enabled: bool, block_scripts: bool, custom_domains: &[String]) -> Self {
        Self {
            inner: Arc::new(RwLock::new(AdblockSnapshot {
                enabled,
                block_scripts,
                custom_signature: custom_domains.to_vec(),
                engine: Arc::new(compile_engine(custom_domains)),
            })),
        }
    }

    pub fn update(&self, enabled: bool, block_scripts: bool, custom_domains: &[String]) {
        let needs_rebuild = {
            let Ok(guard) = self.inner.read() else {
                return;
            };
            guard.custom_signature != custom_domains
        };

        if needs_rebuild {
            let next_engine = Arc::new(compile_engine(custom_domains));
            if let Ok(mut guard) = self.inner.write() {
                guard.enabled = enabled;
                guard.block_scripts = block_scripts;
                guard.custom_signature = custom_domains.to_vec();
                guard.engine = next_engine;
            }
        } else if let Ok(mut guard) = self.inner.write() {
            guard.enabled = enabled;
            guard.block_scripts = block_scripts;
        }
    }

    /// Evaluates a sub-resource or document request via `adblock-rust`.
    /// Returns `Some(label)` (matched host or filter) when the request should be blocked.
    pub fn check_network_request(
        &self,
        url: &str,
        source_url: &str,
        request_type: &str,
    ) -> Option<String> {
        let (enabled, block_scripts, engine) = {
            let Ok(guard) = self.inner.read() else {
                return None;
            };
            (guard.enabled, guard.block_scripts, Arc::clone(&guard.engine))
        };

        if block_scripts && request_type == "script" {
            let host = Url::parse(url)
                .ok()
                .and_then(|u| u.host_str().map(str::to_string))
                .unwrap_or_else(|| "script".to_string());
            return Some(format!("{host} (script shield)"));
        }

        if !enabled {
            return None;
        }

        let Ok(request) = Request::new(url, source_url, request_type, "GET") else {
            return None;
        };
        let result = engine.check_network_request(&request);
        if result.filter.is_some() && result.exception.is_none() {
            let label = Url::parse(url)
                .ok()
                .and_then(|u| u.host_str().map(str::to_string))
                .or_else(|| result.filter.as_ref().and_then(|info| info.raw_line.clone()))
                .unwrap_or_else(|| "tracker".to_string());
            return Some(label);
        }
        None
    }
}

fn matches_domain(host: &str, rule: &str) -> bool {
    let h = normalize_domain(host);
    let r = normalize_domain(rule);
    if r.is_empty() {
        return false;
    }
    if h == r {
        return true;
    }
    if let Some(prefix_len) = h.len().checked_sub(r.len()) {
        if prefix_len > 0 && h.ends_with(&r) {
            return h.as_bytes()[prefix_len - 1] == b'.';
        }
    }
    false
}

/// Fast domain check used for top-level navigation and popup filtering.
pub fn blocked_domain_for_url(
    url: &Url,
    enabled: bool,
    custom_domains: &[String],
) -> Option<String> {
    if !enabled {
        return None;
    }
    let host = url.host_str()?;

    for rule in BUILTIN_BLOCKED_DOMAINS {
        if matches_domain(host, rule) {
            return Some((*rule).to_string());
        }
    }

    for rule in custom_domains {
        if rule.trim().starts_with("@@") {
            continue;
        }
        if matches_domain(host, rule) {
            return Some(normalize_domain(rule));
        }
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_exact_and_subdomains() {
        let u = Url::parse("https://stats.g.doubleclick.net/r/collect").unwrap();
        assert_eq!(
            blocked_domain_for_url(&u, true, &[]),
            Some("doubleclick.net".to_string())
        );
    }

    #[test]
    fn avoids_false_positive_suffixes() {
        let u = Url::parse("https://mydoubleclick.net/page").unwrap();
        assert_eq!(blocked_domain_for_url(&u, true, &[]), None);
    }

    #[test]
    fn respects_disabled_flag_and_custom_rules() {
        let u = Url::parse("https://ads.example.com/script.js").unwrap();
        let custom = vec!["example.com".to_string()];
        assert_eq!(blocked_domain_for_url(&u, false, &custom), None);
        assert_eq!(
            blocked_domain_for_url(&u, true, &custom),
            Some("example.com".to_string())
        );
    }

    #[test]
    fn adblock_engine_blocks_subresource_requests() {
        let runtime = AdblockRuntime::new(true, false, &["tracker.example".to_string()]);
        assert!(runtime
            .check_network_request(
                "https://stats.doubleclick.net/collect.js",
                "https://www.rust-lang.org/",
                "script"
            )
            .is_some());
        assert!(runtime
            .check_network_request(
                "https://cdn.tracker.example/pixel.png",
                "https://www.rust-lang.org/",
                "image"
            )
            .is_some());
        assert!(runtime
            .check_network_request(
                "https://www.rust-lang.org/static/styles/app.css",
                "https://www.rust-lang.org/",
                "stylesheet"
            )
            .is_none());

        runtime.update(false, true, &["tracker.example".to_string()]);
        assert!(runtime
            .check_network_request(
                "https://www.rust-lang.org/bundle.js",
                "https://www.rust-lang.org/",
                "script"
            )
            .is_some());
    }
}
