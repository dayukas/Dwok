mod adblock;
mod commands;
mod models;
mod state;
mod storage;
mod tabs;
mod url_utils;
mod vault;
mod win_chrome;
mod win_webview2;

use tauri::webview::WebviewBuilder;
use tauri::window::WindowBuilder;
use tauri::{LogicalPosition, LogicalSize, Manager, WebviewUrl, WindowEvent};

use crate::state::AppState;
use crate::storage::load_store;
use crate::tabs::{handle_window_resized, persist_session_tabs, restore_session_tabs_impl};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let store = load_store(app.handle());
            app.manage(AppState::new(store));

            let initial_width = 1280.0;
            let initial_height = 800.0;

            let handle = app.handle().clone();
            std::thread::spawn(move || {
                // `shadow(true)` restores Windows 11 rounded corners and 1px frame border
                // on frameless windows; `min_inner_size <= 500` lets Snap Layouts bind all zones.
                let Ok(window) = WindowBuilder::new(&handle, "main")
                    .title("Dwok")
                    .inner_size(initial_width, initial_height)
                    .min_inner_size(480.0, 480.0)
                    .decorations(false)
                    .shadow(true)
                    .resizable(true)
                    .center()
                    .build()
                else {
                    return;
                };

                // Trusted shell webview fills the entire main window and owns all IPC capabilities.
                let shell_builder =
                    WebviewBuilder::new("shell", WebviewUrl::App("index.html".into()))
                        .auto_resize();
                let _ = window.add_child(
                    shell_builder,
                    LogicalPosition::new(0.0, 0.0),
                    LogicalSize::new(initial_width, initial_height),
                );

                let app_for_events = handle.clone();
                window.on_window_event(move |event| match event {
                    WindowEvent::Resized(size) => {
                        let _ = handle_window_resized(&app_for_events, *size);
                    }
                    WindowEvent::CloseRequested { .. } => {
                        persist_session_tabs(&app_for_events);
                    }
                    _ => {}
                });

                // Restore open tabs like Brave when startup behavior is "restore".
                restore_session_tabs_impl(&handle);
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_bootstrap_state,
            commands::create_tab,
            commands::close_tab,
            commands::restore_closed_tab,
            commands::switch_tab,
            commands::toggle_pin_tab,
            commands::toggle_mute_tab,
            commands::set_tab_zoom,
            commands::navigate_tab,
            commands::tab_go_back,
            commands::tab_go_forward,
            commands::tab_reload,
            commands::tab_print,
            commands::tab_go_home,
            commands::find_in_page,
            commands::apply_reader_mode,
            commands::sync_content_bounds,
            commands::sync_maximize_button_rect,
            commands::set_overlay_open,
            commands::add_bookmark,
            commands::remove_bookmark,
            commands::delete_history_entry,
            commands::clear_history,
            commands::clear_browsing_data,
            commands::update_site_permission,
            commands::remove_site_permission,
            commands::resolve_permission_request,
            commands::save_pinned_site,
            commands::remove_pinned_site,
            commands::update_settings,
            commands::clear_downloads,
            commands::win_minimize,
            commands::win_toggle_maximize,
            commands::win_close,
            commands::add_unpacked_extension,
            commands::toggle_extension,
            commands::toggle_extension_pin,
            commands::remove_extension,
            commands::remove_download,
            commands::update_download_status,
            commands::install_chrome_extension,
            commands::vault_status,
            commands::vault_list_metadata,
            commands::vault_save_entry,
            commands::vault_delete_entry,
            commands::vault_reveal_password,
            commands::vault_import_csv,
            commands::vault_wipe,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Dwok browser");
}
