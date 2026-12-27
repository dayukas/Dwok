use tauri::{AppHandle, Webview};

/// `RustChrome` / `obscura`-inspired pre-parse anti-fingerprinting script injected
/// exclusively into external child webviews when fingerprint protection is enabled.
pub fn build_fingerprint_init_script(mode: &str) -> Option<&'static str> {
    match mode {
        "standard" => Some(
            r#"(function() {
  try {
    const seed = (window.__diynoskSeed || 0x5f3759df) >>> 0;
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    const perturb = (canvas) => {
      const ctx = canvas && canvas.getContext && canvas.getContext('2d');
      if (!ctx || !canvas.width || !canvas.height) return;
      try {
        const w = Math.min(canvas.width, 8);
        const h = Math.min(canvas.height, 8);
        const img = ctx.getImageData(0, 0, w, h);
        const idx = (seed % Math.max(1, img.data.length / 4)) * 4;
        img.data[idx] = img.data[idx] ^ 1;
        ctx.putImageData(img, 0, 0);
      } catch (_) {}
    };
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    if (origToDataURL) {
      HTMLCanvasElement.prototype.toDataURL = function() {
        const clone = document.createElement('canvas');
        clone.width = this.width;
        clone.height = this.height;
        const cctx = clone.getContext && clone.getContext('2d');
        if (cctx) {
          cctx.drawImage(this, 0, 0);
          perturb(clone);
          return origToDataURL.apply(clone, arguments);
        }
        return origToDataURL.apply(this, arguments);
      };
    }
  } catch (_) {}
})();"#,
        ),
        "strict" => Some(
            r#"(function() {
  try {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 4 });
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    const origGetParameter = WebGLRenderingContext && WebGLRenderingContext.prototype.getParameter;
    if (origGetParameter) {
      WebGLRenderingContext.prototype.getParameter = function(param) {
        if (param === 37445) return 'Diynosk Shielded Vendor';
        if (param === 37446) return 'Diynosk Angle Renderer';
        return origGetParameter.apply(this, arguments);
      };
    }
    const origGetImageData = CanvasRenderingContext2D && CanvasRenderingContext2D.prototype.getImageData;
    if (origGetImageData) {
      CanvasRenderingContext2D.prototype.getImageData = function(x, y, w, h) {
        const img = origGetImageData.call(this, x, y, w, h);
        if (img && img.data && img.data.length > 4) {
          img.data[0] = img.data[0] ^ 1;
        }
        return img;
      };
    }
    if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
      const origDTF = Intl.DateTimeFormat;
      const origResolved = origDTF.prototype.resolvedOptions;
      origDTF.prototype.resolvedOptions = function() {
        const opts = origResolved.call(this);
        return Object.assign({}, opts, { timeZone: 'UTC' });
      };
    }
    if (Date && Date.prototype) {
      Date.prototype.getTimezoneOffset = () => 0;
    }
    if (typeof window.devicePixelRatio === 'number') {
      Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 });
    }
  } catch (_) {}
})();"#,
        ),
        _ => None,
    }
}

#[cfg(windows)]
mod imp {
    use tauri::{AppHandle, Emitter, EventTarget, Manager, Webview};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, ICoreWebView2_2, ICoreWebView2_8, COREWEBVIEW2_KEY_EVENT_KIND,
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
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetKeyState, VK_CONTROL, VK_DELETE, VK_F12, VK_F5, VK_OEM_5, VK_OEM_COMMA,
        VK_OEM_MINUS, VK_OEM_PLUS, VK_SHIFT, VK_TAB,
    };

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
        if virtual_key == u32::from(VK_F12.0) {
            return Some("toggle-devtools");
        }
        if virtual_key == u32::from(VK_F5.0) {
            return Some("reload");
        }
        if !ctrl {
            return None;
        }
        match virtual_key {
            x if x == u32::from(b'T') => Some(if shift { "restore-tab" } else { "new-tab" }),
            x if x == u32::from(b'N') && shift => Some("new-private-tab"),
            x if x == u32::from(b'A') && shift => Some("tab-search"),
            x if x == u32::from(b'K') => Some("tab-search"),
            x if x == u32::from(b'B') => {
                Some(if shift { "toggle-bookmarks-bar" } else { "toggle-sidebar" })
            }
            x if x == u32::from(b'W') => Some("close-tab"),
            x if x == u32::from(b'L') => Some("focus-omnibox"),
            x if x == u32::from(b'R') => Some("reload"),
            x if x == u32::from(b'H') => Some("toggle-history"),
            x if x == u32::from(b'J') => Some("toggle-downloads"),
            x if x == u32::from(b'D') => {
                Some(if shift { "bookmark-all" } else { "toggle-bookmark" })
            }
            x if x == u32::from(b'F') => Some("find-in-page"),
            x if x == u32::from(b'P') => Some("print-page"),
            x if x == u32::from(b'C') && shift => Some("copy-clean-url"),
            x if x == u32::from(VK_DELETE.0) && shift => Some("clear-data"),
            x if x == u32::from(VK_OEM_PLUS.0) => Some("zoom-in"),
            x if x == u32::from(VK_OEM_MINUS.0) => Some("zoom-out"),
            x if x == u32::from(b'0') => Some("zoom-reset"),
            x if x == u32::from(VK_OEM_5.0) => Some("toggle-split"),
            x if x == u32::from(VK_OEM_COMMA.0) => Some("open-settings"),
            x if x == u32::from(VK_TAB.0) => Some(if shift { "prev-tab" } else { "next-tab" }),
            _ => None,
        }
    }

    /// Attaches WebView2 COM hooks for:
    /// 1) Keyboard shortcut forwarding from focused child tabs to the shell webview.
    /// 2) Sub-resource ad/tracker & script-shield blocking via Brave's `adblock-rust` engine.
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
                        let req_kind = req_type.to_string();
                        std::thread::spawn(move || {
                            record_blocked_event(&stats_app, &stats_tab, blocked_label, req_kind);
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

    /// Mutes or unmutes audio playback inside a tab's WebView2 instance via `ICoreWebView2_8`.
    pub fn set_webview_muted(webview: &Webview, muted: bool) {
        let _ = webview.with_webview(move |platform_webview| unsafe {
            let controller = platform_webview.controller();
            let Ok(core) = controller.CoreWebView2() else {
                return;
            };
            if let Ok(core_8) = core.cast::<ICoreWebView2_8>() {
                let _ = core_8.SetIsMuted(muted);
            }
        });
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::{AppHandle, Webview};

    pub fn attach_tab_webview2_hooks(_app: &AppHandle, _webview: &Webview, _tab_id: &str) {}
    pub fn set_webview_memory_low(_webview: &Webview, _low: bool) {}
    pub fn set_webview_muted(_webview: &Webview, _muted: bool) {}
}

pub use imp::{attach_tab_webview2_hooks, set_webview_memory_low, set_webview_muted};
