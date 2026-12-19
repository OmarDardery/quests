use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

pub use models::*;

#[cfg(desktop)]
mod desktop;
#[cfg(mobile)]
mod mobile;

mod commands;
mod error;
mod models;

pub use error::{Error, Result};

#[cfg(desktop)]
use desktop::Capsule;
#[cfg(mobile)]
use mobile::Capsule;

pub trait CapsuleExt<R: Runtime> {
    fn capsule(&self) -> &Capsule<R>;
}

impl<R: Runtime, T: Manager<R>> CapsuleExt<R> for T {
    fn capsule(&self) -> &Capsule<R> {
        self.state::<Capsule<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("capsule")
        .invoke_handler(tauri::generate_handler![
            commands::get_capsule_status,
            commands::request_capsule_permissions,
            commands::open_live_update_settings,
            commands::request_calendar,
            commands::sync_schedule,
            commands::open_exact_alarm_settings,
            commands::open_overlay_settings,
            commands::open_dnd_settings,
            commands::pick_alarm_sound,
            commands::open_full_screen_settings,
            commands::request_battery_exemption,
            commands::share_backup,
            commands::send_text,
            commands::open_url,
            commands::pick_backup,
            commands::drain_queue,
            commands::haptic,
        ])
        .setup(|app, api| {
            #[cfg(mobile)]
            let capsule = mobile::init(app, api)?;
            #[cfg(desktop)]
            let capsule = desktop::init(app, api)?;
            app.manage(capsule);
            Ok(())
        })
        .build()
}
