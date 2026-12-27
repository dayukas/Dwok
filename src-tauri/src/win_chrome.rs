use tauri::AppHandle;

use crate::models::ButtonRect;

#[cfg(windows)]
mod imp {
    use std::sync::{Mutex, OnceLock};

    use tauri::{AppHandle, Emitter, EventTarget, Manager};
    use windows::core::w;
    use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        TrackMouseEvent, TME_LEAVE, TME_NONCLIENT, TRACKMOUSEEVENT,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, RegisterClassW, SetLayeredWindowAttributes, SetWindowPos,
        ShowWindow, HTMAXBUTTON, HWND_TOP, LWA_ALPHA, SWP_NOACTIVATE, SW_HIDE, SW_SHOWNA,
        WM_NCHITTEST, WM_NCLBUTTONDOWN, WM_NCLBUTTONUP, WM_NCMOUSELEAVE, WM_NCMOUSEMOVE, WNDCLASSW,
        WS_CHILD, WS_EX_LAYERED, WS_VISIBLE,
    };

    use crate::models::ButtonRect;

    const OVERLAY_CLASS_NAME: windows::core::PCWSTR = w!("DiynoskMaxBtnSnapOverlay");
    const SHELL_LABEL: &str = "shell";
    const MAIN_WINDOW_LABEL: &str = "main";

    struct OverlayState {
        hwnd: isize,
        app: AppHandle,
        hovering: bool,
    }

    static OVERLAY: OnceLock<Mutex<Option<OverlayState>>> = OnceLock::new();
    static CLASS_REGISTERED: OnceLock<bool> = OnceLock::new();

    fn overlay_store() -> &'static Mutex<Option<OverlayState>> {
        OVERLAY.get_or_init(|| Mutex::new(None))
    }

    fn emit_hover(app: &AppHandle, hovered: bool) {
        let _ = app.emit_to(
            EventTarget::webview(SHELL_LABEL),
            "diynosk://max-btn-hover",
            hovered,
        );
    }

    unsafe extern "system" fn overlay_wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_NCHITTEST => LRESULT(HTMAXBUTTON as isize),
            WM_NCMOUSEMOVE => {
                let mut tme = TRACKMOUSEEVENT {
                    cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32,
                    dwFlags: TME_NONCLIENT | TME_LEAVE,
                    hwndTrack: hwnd,
                    dwHoverTime: 0,
                };
                let _ = TrackMouseEvent(&mut tme);

                let notify = {
                    let Ok(mut guard) = overlay_store().lock() else {
                        return LRESULT(0);
                    };
                    if let Some(state) = guard.as_mut() {
                        if !state.hovering {
                            state.hovering = true;
                            Some(state.app.clone())
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                };
                if let Some(app) = notify {
                    emit_hover(&app, true);
                }
                LRESULT(0)
            }
            WM_NCMOUSELEAVE => {
                let notify = {
                    let Ok(mut guard) = overlay_store().lock() else {
                        return LRESULT(0);
                    };
                    if let Some(state) = guard.as_mut() {
                        if state.hovering {
                            state.hovering = false;
                            Some(state.app.clone())
                        } else {
                            None
                        }
                    } else {
                        None
                    }
                };
                if let Some(app) = notify {
                    emit_hover(&app, false);
                }
                LRESULT(0)
            }
            WM_NCLBUTTONDOWN => LRESULT(0),
            WM_NCLBUTTONUP => {
                if wparam.0 == HTMAXBUTTON as usize {
                    let app_opt = overlay_store()
                        .lock()
                        .ok()
                        .and_then(|g| g.as_ref().map(|s| s.app.clone()));
                    if let Some(app) = app_opt {
                        if let Some(window) = app.get_window(MAIN_WINDOW_LABEL) {
                            if window.is_maximized().unwrap_or(false) {
                                let _ = window.unmaximize();
                            } else {
                                let _ = window.maximize();
                            }
                        }
                    }
                }
                LRESULT(0)
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    fn ensure_class_registered() {
        let _ = CLASS_REGISTERED.get_or_init(|| unsafe {
            let hinstance = GetModuleHandleW(None).unwrap_or_default();
            let wc = WNDCLASSW {
                lpfnWndProc: Some(overlay_wnd_proc),
                hInstance: hinstance.into(),
                lpszClassName: OVERLAY_CLASS_NAME,
                ..Default::default()
            };
            RegisterClassW(&wc) != 0
        });
    }

    /// Positions a visually transparent native child HWND over the custom maximize
    /// button so Windows 11 returns `HTMAXBUTTON` and opens native Snap Layouts on hover.
    pub fn sync_maximize_overlay(app: &AppHandle, rect: Option<ButtonRect>) {
        let Some(window) = app.get_window(MAIN_WINDOW_LABEL) else {
            return;
        };
        let Ok(parent_raw) = window.hwnd() else {
            return;
        };
        let parent_hwnd = HWND(parent_raw.0);
        let scale = window.scale_factor().unwrap_or(1.0);

        let Some(rect) = rect else {
            let existing = overlay_store()
                .lock()
                .ok()
                .and_then(|g| g.as_ref().map(|s| s.hwnd));
            if let Some(raw_hwnd) = existing {
                unsafe {
                    let _ = ShowWindow(HWND(raw_hwnd as *mut _), SW_HIDE);
                }
            }
            return;
        };

        let x = (rect.x * scale).round() as i32;
        let y = (rect.y * scale).round() as i32;
        let w = (rect.width * scale).round().max(1.0) as i32;
        let h = (rect.height * scale).round().max(1.0) as i32;

        let existing = overlay_store()
            .lock()
            .ok()
            .and_then(|g| g.as_ref().map(|s| s.hwnd));

        let overlay_hwnd = if let Some(raw_hwnd) = existing {
            HWND(raw_hwnd as *mut _)
        } else {
            ensure_class_registered();
            let created = unsafe {
                let hinstance = GetModuleHandleW(None).unwrap_or_default();
                CreateWindowExW(
                    WS_EX_LAYERED,
                    OVERLAY_CLASS_NAME,
                    w!(""),
                    WS_CHILD | WS_VISIBLE,
                    x,
                    y,
                    w,
                    h,
                    Some(parent_hwnd),
                    None,
                    Some(hinstance.into()),
                    None,
                )
            };
            let Ok(hwnd) = created else {
                return;
            };
            unsafe {
                // Alpha 1/255 keeps the overlay invisible while still receiving WM_NCHITTEST.
                let _ = SetLayeredWindowAttributes(hwnd, COLORREF(0), 1, LWA_ALPHA);
            }
            if let Ok(mut guard) = overlay_store().lock() {
                *guard = Some(OverlayState {
                    hwnd: hwnd.0 as isize,
                    app: app.clone(),
                    hovering: false,
                });
            }
            hwnd
        };

        unsafe {
            let _ = SetWindowPos(
                overlay_hwnd,
                Some(HWND_TOP),
                x,
                y,
                w,
                h,
                SWP_NOACTIVATE,
            );
            let _ = ShowWindow(overlay_hwnd, SW_SHOWNA);
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::AppHandle;

    use crate::models::ButtonRect;

    pub fn sync_maximize_overlay(_app: &AppHandle, _rect: Option<ButtonRect>) {}
}

pub use imp::sync_maximize_overlay;
