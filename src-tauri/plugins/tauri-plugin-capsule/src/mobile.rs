use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::{
    CapsuleStatus, DailyActivityCapsuleArgs, EmptyArgs, StartFocusCapsuleArgs,
};

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<Capsule<R>> {
    let handle = api.register_android_plugin("com.oad.quests.capsule", "CapsulePlugin")?;
    Ok(Capsule(handle))
}

pub struct Capsule<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Capsule<R> {
    pub fn get_capsule_status(&self) -> crate::Result<CapsuleStatus> {
        self.0
            .run_mobile_plugin("getCapsuleStatus", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn request_capsule_permissions(&self) -> crate::Result<CapsuleStatus> {
        self.0
            .run_mobile_plugin("requestCapsulePermissions", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn open_live_update_settings(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("openLiveUpdateSettings", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn start_focus_capsule(&self, args: StartFocusCapsuleArgs) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("startFocusCapsule", args)
            .map_err(Into::into)
    }

    pub fn pause_focus_capsule(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("pauseFocusCapsule", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn resume_focus_capsule(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("resumeFocusCapsule", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn stop_focus_capsule(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("stopFocusCapsule", EmptyArgs {})
            .map_err(Into::into)
    }

    pub fn update_daily_activity_capsule(
        &self,
        args: DailyActivityCapsuleArgs,
    ) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("updateDailyActivityCapsule", args)
            .map_err(Into::into)
    }

    pub fn clear_daily_activity_capsule(&self) -> crate::Result<()> {
        self.0
            .run_mobile_plugin("clearDailyActivityCapsule", EmptyArgs {})
            .map_err(Into::into)
    }
}
