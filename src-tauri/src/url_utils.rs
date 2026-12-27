use url::Url;

use crate::models::NEWTAB_URL;

/// Schemes allowed to load inside Diynosk child WebView2 tabs.
/// Explicitly blocks javascript:, file:, data:, vbscript:, and OS protocol handlers.
pub fn is_safe_web_url(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
}

/// Resolves an omnibox input into either an internal New Tab URL, a safe
/// http/https URL, or a search query URL for the user's configured search engine.
pub fn resolve_omnibox_input(raw: &str, search_engine: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case(NEWTAB_URL) {
        return NEWTAB_URL.to_string();
    }

    let lower = trimmed.to_ascii_lowercase();
    for blocked in ["javascript:", "data:", "vbscript:", "file:"] {
        if lower.starts_with(blocked) {
            return NEWTAB_URL.to_string();
        }
    }

    if lower.starts_with("http://") || lower.starts_with("https://") {
        if let Ok(parsed) = Url::parse(trimmed) {
            if is_safe_web_url(&parsed) {
                return parsed.to_string();
            }
        }
    }

    let has_no_spaces = !trimmed.contains(char::is_whitespace);
    let looks_like_localhost = lower == "localhost"
        || lower.starts_with("localhost:")
        || lower.starts_with("localhost/")
        || lower.starts_with("127.0.0.1");

    if has_no_spaces && looks_like_localhost {
        let candidate = format!("http://{trimmed}");
        if let Ok(parsed) = Url::parse(&candidate) {
            if is_safe_web_url(&parsed) {
                return parsed.to_string();
            }
        }
    }

    let looks_like_domain = has_no_spaces
        && trimmed.contains('.')
        && !trimmed.starts_with('.')
        && !trimmed.ends_with('.');

    if looks_like_domain {
        let candidate = format!("https://{trimmed}");
        if let Ok(parsed) = Url::parse(&candidate) {
            if parsed.host_str().is_some() && is_safe_web_url(&parsed) {
                return parsed.to_string();
            }
        }
    }

    build_search_url(trimmed, search_engine)
}

pub fn build_search_url(query: &str, search_engine: &str) -> String {
    let encoded: String = url::form_urlencoded::byte_serialize(query.as_bytes()).collect();
    match search_engine {
        "google" => format!("https://www.google.com/search?q={encoded}"),
        "brave" => format!("https://search.brave.com/search?q={encoded}"),
        "kagi" => format!("https://kagi.com/search?q={encoded}"),
        _ => format!("https://duckduckgo.com/?q={encoded}"),
    }
}

pub fn favicon_url_for(url: &Url) -> Option<String> {
    if !is_safe_web_url(url) {
        return None;
    }
    let host = url.host_str()?;
    Some(format!(
        "https://www.google.com/s2/favicons?sz=64&domain={host}"
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_bare_domain_to_https() {
        assert_eq!(
            resolve_omnibox_input("rust-lang.org", "duckduckgo"),
            "https://rust-lang.org/"
        );
    }

    #[test]
    fn rejects_dangerous_schemes() {
        assert_eq!(
            resolve_omnibox_input("javascript:alert(1)", "duckduckgo"),
            NEWTAB_URL
        );
        assert_eq!(
            resolve_omnibox_input("file:///C:/Windows/System32", "google"),
            NEWTAB_URL
        );
    }

    #[test]
    fn turns_phrases_into_search_queries() {
        assert_eq!(
            resolve_omnibox_input("tauri v2 multi webview", "duckduckgo"),
            "https://duckduckgo.com/?q=tauri+v2+multi+webview"
        );
    }
}
