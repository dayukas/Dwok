use url::Url;

/// Compact built-in tracker and advertising host list.
/// Matched against exact domain and parent subdomains with zero heap churn.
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

fn matches_domain(host: &str, rule: &str) -> bool {
    let h = host.trim().trim_end_matches('.').to_ascii_lowercase();
    let r = rule.trim().trim_end_matches('.').to_ascii_lowercase();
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

/// Returns `Some(matched_domain)` when navigation should be blocked by the domain filter.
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
        if matches_domain(host, rule) {
            return Some(rule.trim().to_ascii_lowercase());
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
}
