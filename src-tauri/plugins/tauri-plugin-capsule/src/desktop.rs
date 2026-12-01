use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::{CapsuleStatus, DailyActivityCapsuleArgs, StartFocusCapsuleArgs};

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<Capsule<R>> {
    Ok(Capsule(app.clone()))
}

pub struct Capsule<R: Runtime>(#[allow(dead_code)] AppHandle<R>);

impl<R: Runtime> Capsule<R> {
    pub fn get_capsule_status(&self) -> crate::Result<CapsuleStatus> {
        Ok(CapsuleStatus {
            supported: false,
            sdk_int: 0,
            notifications_enabled: false,
            promoted_notifications_enabled: false,
            platform: "desktop".to_string(),
        })
    }

    pub fn request_capsule_permissions(&self) -> crate::Result<CapsuleStatus> {
        self.get_capsule_status()
    }

    pub fn open_live_update_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn start_focus_capsule(&self, _args: StartFocusCapsuleArgs) -> crate::Result<()> {
        Ok(())
    }

    pub fn pause_focus_capsule(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn resume_focus_capsule(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn stop_focus_capsule(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn update_daily_activity_capsule(
        &self,
        _args: DailyActivityCapsuleArgs,
    ) -> crate::Result<()> {
        Ok(())
    }

    pub fn clear_daily_activity_capsule(&self) -> crate::Result<()> {
        Ok(())
    }
}
