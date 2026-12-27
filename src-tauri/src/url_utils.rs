use url::Url;

use crate::models::NEWTAB_URL;

const BLOCKED_SCHEMES: &[&str] = &["javascript:", "data:", "vbscript:", "file:"];

pub fn is_safe_web_url(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
}

/// Checks whether a parsed URL targets loopback, RFC1918 private subnets,
/// link-local addresses, or cloud instance metadata endpoints (SSRF guard).
pub fn is_private_or_metadata_host(url: &Url) -> bool {
    let Some(host) = url.host_str() else {
        return false;
    };
    let clean = host
        .trim_matches(|c| c == '[' || c == ']')
        .trim_end_matches('.')
        .to_ascii_lowercase();

    if clean == "localhost"
        || clean.ends_with(".localhost")
        || clean == "metadata.google.internal"
        || clean == "metadata.azure.internal"
        || clean == "metadata"
    {
        return true;
    }

    if let Ok(ip) = clean.parse::<std::net::IpAddr>() {
        return match ip {
            std::net::IpAddr::V4(v4) => {
                v4.is_loopback()
                    || v4.is_private()
                    || v4.is_link_local()
                    || v4.is_unspecified()
            }
            std::net::IpAddr::V6(v6) => {
                let seg0 = v6.segments()[0];
                v6.is_loopback()
                    || v6.is_unspecified()
                    || (seg0 & 0xfe00) == 0xfc00
                    || (seg0 & 0xffc0) == 0xfe80
            }
        };
    }

    false
}

pub fn build_search_url(query: &str, search_engine: &str) -> String {
    let base = match search_engine {
        "google" => "https://www.google.com/search?q=",
        "duckduckgo" => "https://duckduckgo.com/?q=",
        "kagi" => "https://kagi.com/search?q=",
        _ => "https://search.brave.com/search?q=",
    };
    let encoded: String = url::form_urlencoded::byte_serialize(query.trim().as_bytes()).collect();
    format!("{base}{encoded}")
}

pub fn resolve_omnibox_input(raw: &str, search_engine: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case(NEWTAB_URL) {
        return NEWTAB_URL.to_string();
    }

    let lower = trimmed.to_ascii_lowercase();
    if BLOCKED_SCHEMES.iter().any(|scheme| lower.starts_with(scheme)) {
        return NEWTAB_URL.to_string();
    }

    if lower.starts_with("http://") || lower.starts_with("https://") {
        return match Url::parse(trimmed) {
            Ok(parsed) if is_safe_web_url(&parsed) => parsed.to_string(),
            _ => NEWTAB_URL.to_string(),
        };
    }

    let has_whitespace = trimmed.chars().any(char::is_whitespace);
    let looks_like_localhost = lower == "localhost"
        || lower.starts_with("localhost:")
        || lower.starts_with("localhost/")
        || lower.starts_with("127.0.0.1");

    if !has_whitespace && looks_like_localhost {
        if let Ok(parsed) = Url::parse(&format!("http://{trimmed}")) {
            if is_safe_web_url(&parsed) {
                return parsed.to_string();
            }
        }
    }

    let looks_like_domain = !has_whitespace
        && trimmed.contains('.')
        && !trimmed.starts_with('.')
        && !trimmed.ends_with('.');

    if looks_like_domain {
        if let Ok(parsed) = Url::parse(&format!("https://{trimmed}")) {
            if parsed.host_str().is_some_and(|h| h.contains('.')) {
                return parsed.to_string();
            }
        }
    }

    build_search_url(trimmed, search_engine)
}

pub fn favicon_url_for(url: &Url) -> Option<String> {
    if !is_safe_web_url(url) {
        return None;
    }
    let host = url.host_str()?;
    let scheme = url.scheme();
    Some(format!("{scheme}://{host}/favicon.ico"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_dangerous_schemes() {
        assert_eq!(resolve_omnibox_input("javascript:alert(1)", "duckduckgo"), NEWTAB_URL);
        assert_eq!(resolve_omnibox_input("data:text/html,hi", "duckduckgo"), NEWTAB_URL);
        assert_eq!(resolve_omnibox_input("file:///C:/Windows/System32", "duckduckgo"), NEWTAB_URL);
    }

    #[test]
    fn resolves_domains_localhost_and_queries() {
        assert_eq!(
            resolve_omnibox_input("rust-lang.org", "duckduckgo"),
            "https://rust-lang.org/"
        );
        assert_eq!(
            resolve_omnibox_input("localhost:3000", "duckduckgo"),
            "http://localhost:3000/"
        );
        assert!(resolve_omnibox_input("tauri v2 webview2", "brave")
            .starts_with("https://search.brave.com/search?q="));
    }

    #[test]
    fn detects_private_and_metadata_hosts() {
        assert!(is_private_or_metadata_host(
            &Url::parse("http://127.0.0.1:8080/").unwrap()
        ));
        assert!(is_private_or_metadata_host(
            &Url::parse("http://169.254.169.254/latest/meta-data/").unwrap()
        ));
        assert!(is_private_or_metadata_host(
            &Url::parse("http://10.0.0.1/").unwrap()
        ));
        assert!(is_private_or_metadata_host(
            &Url::parse("http://metadata.google.internal/").unwrap()
        ));
        assert!(is_private_or_metadata_host(
            &Url::parse("http://[::1]:3000/").unwrap()
        ));
        assert!(!is_private_or_metadata_host(
            &Url::parse("https://www.rust-lang.org/").unwrap()
        ));
    }
}
