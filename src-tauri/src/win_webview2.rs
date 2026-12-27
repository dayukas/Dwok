use tauri::{AppHandle, Webview};

#[cfg(windows)]
mod imp {
    use tauri::{AppHandle, Emitter, EventTarget, Manager, Webview};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, ICoreWebView2_2, COREWEBVIEW2_KEY_EVENT_KIND,
        COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN, COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_MEDIA,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
    };
    use webview2_com::{AcceleratorKeyPressedEventHandler, WebResourceRequestedEventHandler};
    use windows::core::{w, Interface, PWSTR};
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_SHIFT, VK_TAB};

    use crate::models::ShortcutEvent;
    use crate::state::AppState;
    use crate::tabs::record_blocked_event;

    const SHELL_LABEL: &str = "shell";

    fn resource_context_to_adblock_type(ctx: COREWEBVIEW2_WEB_RESOURCE_CONTEXT) -> &'static str {
        if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT {
            "script"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE {
            "image"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET {
            "stylesheet"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST {
            "xmlhttprequest"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT {
            "font"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_MEDIA {
            "media"
        } else if ctx == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT {
            "document"
        } else {
            "other"
        }
    }

    fn key_is_down(vk: i32) -> bool {
        unsafe { (GetKeyState(vk) as u16 & 0x8000) != 0 }
    }

    fn pwstr_to_string(ptr: PWSTR) -> String {
        if ptr.is_null() {
            return String::new();
        }
        unsafe { ptr.to_string().unwrap_or_default() }
    }

    fn map_shortcut_action(virtual_key: u32, ctrl: bool, shift: bool) -> Option<&'static str> {
        if !ctrl {
            return None;
        }
        match virtual_key {
            x if x == u32::from(b'T') => Some("new-tab"),
            x if x == u32::from(b'W') => Some("close-tab"),
            x if x == u32::from(b'L') => Some("focus-omnibox"),
            x if x == u32::from(b'R') => Some("reload"),
            x if x == u32::from(b'B') => Some("toggle-sidebar"),
            x if x == u32::from(b'H') => Some("toggle-history"),
            x if x == u32::from(b'D') => Some("toggle-bookmark"),
            x if x == u32::from(VK_TAB.0) => {
                if shift {
                    Some("prev-tab")
                } else {
                    Some("next-tab")
                }
            }
            _ => None,
        }
    }

    /// Attaches WebView2 COM hooks for:
    /// 1) Keyboard shortcut forwarding from focused child tabs to the shell webview.
    /// 2) Sub-resource ad/tracker blocking via Brave's `adblock-rust` engine.
    pub fn attach_tab_webview2_hooks(app: &AppHandle, webview: &Webview, tab_id: &str) {
        let key_app = app.clone();
        let req_app = app.clone();
        let req_tab_id = tab_id.to_string();

        let _ = webview.with_webview(move |platform_webview| unsafe {
            let controller = platform_webview.controller();

            // 1. Forward browser shortcuts even when an external website tab owns Win32 focus.
            let mut key_token = 0i64;
            let key_handler =
                AcceleratorKeyPressedEventHandler::create(Box::new(move |_sender, args| {
                    let Some(args) = args else {
                        return Ok(());
                    };
                    let mut kind = COREWEBVIEW2_KEY_EVENT_KIND::default();
                    if args.KeyEventKind(&mut kind).is_err() {
                        return Ok(());
                    }
                    if kind != COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN
                        && kind != COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN
                    {
                        return Ok(());
                    }

                    let mut vk = 0u32;
                    if args.VirtualKey(&mut vk).is_err() {
                        return Ok(());
                    }
                    let ctrl = key_is_down(i32::from(VK_CONTROL.0));
                    let shift = key_is_down(i32::from(VK_SHIFT.0));

                    if let Some(action) = map_shortcut_action(vk, ctrl, shift) {
                        let _ = args.SetHandled(true);
                        let _ = key_app.emit_to(
                            EventTarget::webview(SHELL_LABEL),
                            "diynosk://shortcut",
                            ShortcutEvent {
                                action: action.to_string(),
                            },
                        );
                    }
                    Ok(())
                }));
            let _ = controller.add_AcceleratorKeyPressed(&key_handler, &mut key_token);

            // 2. Intercept sub-resource requests and block trackers using `adblock-rust`.
            let Ok(core) = controller.CoreWebView2() else {
                return;
            };
            let _ = core.AddWebResourceRequestedFilter(
                w!("*"),
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
            );

            let env = core
                .cast::<ICoreWebView2_2>()
                .ok()
                .and_then(|c2| c2.Environment().ok());

            let adblock = req_app.state::<AppState>().adblock.clone();
            let mut req_token = 0i64;
            let req_handler =
                WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                    let Some(args) = args else {
                        return Ok(());
                    };
                    let Ok(request) = args.Request() else {
                        return Ok(());
                    };

                    let mut uri_ptr = PWSTR::null();
                    if request.Uri(&mut uri_ptr).is_err() {
                        return Ok(());
                    }
                    let target_url = pwstr_to_string(uri_ptr);
                    if !target_url.starts_with("http://") && !target_url.starts_with("https://") {
                        return Ok(());
                    }

                    let mut source_url = target_url.clone();
                    if let Some(core_wv) = sender {
                        let mut src_ptr = PWSTR::null();
                        if core_wv.Source(&mut src_ptr).is_ok() {
                            let parsed_src = pwstr_to_string(src_ptr);
                            if !parsed_src.is_empty() {
                                source_url = parsed_src;
                            }
                        }
                    }

                    let mut ctx = COREWEBVIEW2_WEB_RESOURCE_CONTEXT::default();
                    let _ = args.ResourceContext(&mut ctx);
                    let req_type = resource_context_to_adblock_type(ctx);

                    if let Some(blocked_label) =
                        adblock.check_network_request(&target_url, &source_url, req_type)
                    {
                        if let Some(ref environment) = env {
                            if let Ok(response) = environment.CreateWebResourceResponse(
                                None,
                                403,
                                w!("Blocked"),
                                w!("Content-Type: text/plain\r\n"),
                            ) {
                                let _ = args.SetResponse(&response);
                            }
                        }

                        // Record stats off the WebView2 network callback thread.
                        let stats_app = req_app.clone();
                        let stats_tab = req_tab_id.clone();
                        std::thread::spawn(move || {
                            record_blocked_event(&stats_app, &stats_tab, blocked_label);
                        });
                    }
                    Ok(())
                }));
            let _ = core.add_WebResourceRequested(&req_handler, &mut req_token);
        });
    }

    /// Lowers or restores WebView2 memory target level for background/active tabs.
    /// Intentionally does NOT mix `TrySuspend`/`Resume` on the same webview instance.
    pub fn set_webview_memory_low(webview: &Webview, low: bool) {
        let _ = webview.with_webview(move |platform_webview| unsafe {
            let controller = platform_webview.controller();
            let Ok(core) = controller.CoreWebView2() else {
                return;
            };
            if let Ok(core_19) = core.cast::<ICoreWebView2_19>() {
                let target = if low {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                };
                let _ = core_19.SetMemoryUsageTargetLevel(target);
            }
        });
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::{AppHandle, Webview};

    pub fn attach_tab_webview2_hooks(_app: &AppHandle, _webview: &Webview, _tab_id: &str) {}
    pub fn set_webview_memory_low(_webview: &Webview, _low: bool) {}
}

pub use imp::{attach_tab_webview2_hooks, set_webview_memory_low};
