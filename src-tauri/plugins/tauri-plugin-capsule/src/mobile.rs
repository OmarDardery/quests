use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::{CapsuleStatus, EmptyArgs, HapticArgs, NotificationSchedule, PickAlarmSoundArgs, PickedBackup, PickedSound, QueueResult, ShareBackupArgs, SendTextArgs, OpenUrlArgs};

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
        self.0.run_mobile_plugin("getCapsuleStatus", EmptyArgs {}).map_err(Into::into)
    }

    pub fn request_capsule_permissions(&self) -> crate::Result<CapsuleStatus> {
        self.0.run_mobile_plugin("requestCapsulePermissions", EmptyArgs {}).map_err(Into::into)
    }

    pub fn request_calendar(&self) -> crate::Result<CapsuleStatus> {
        self.0.run_mobile_plugin("requestCalendar", EmptyArgs {}).map_err(Into::into)
    }

    pub fn open_live_update_settings(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("openLiveUpdateSettings", EmptyArgs {}).map_err(Into::into)
    }

    pub fn sync_schedule(&self, args: NotificationSchedule) -> crate::Result<()> {
        self.0.run_mobile_plugin("syncSchedule", args).map_err(Into::into)
    }

    pub fn open_exact_alarm_settings(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("openExactAlarmSettings", EmptyArgs {}).map_err(Into::into)
    }

    pub fn share_backup(&self, args: ShareBackupArgs) -> crate::Result<()> {
        self.0.run_mobile_plugin("shareBackup", args).map_err(Into::into)
    }

    pub fn open_url(&self, args: OpenUrlArgs) -> crate::Result<()> {
        self.0.run_mobile_plugin("openUrl", args).map_err(Into::into)
    }

    pub fn send_text(&self, args: SendTextArgs) -> crate::Result<()> {
        self.0.run_mobile_plugin("sendText", args).map_err(Into::into)
    }

    pub fn pick_backup(&self) -> crate::Result<PickedBackup> {
        self.0.run_mobile_plugin("pickBackup", EmptyArgs {}).map_err(Into::into)
    }

    pub fn pick_alarm_sound(&self, args: PickAlarmSoundArgs) -> crate::Result<PickedSound> {
        self.0.run_mobile_plugin("pickAlarmSound", args).map_err(Into::into)
    }

    pub fn open_full_screen_settings(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("openFullScreenSettings", EmptyArgs {}).map_err(Into::into)
    }

    pub fn open_dnd_settings(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("openDndSettings", EmptyArgs {}).map_err(Into::into)
    }

    pub fn open_overlay_settings(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("openOverlaySettings", EmptyArgs {}).map_err(Into::into)
    }

    pub fn request_battery_exemption(&self) -> crate::Result<()> {
        self.0.run_mobile_plugin("requestBatteryExemption", EmptyArgs {}).map_err(Into::into)
    }

    pub fn drain_queue(&self) -> crate::Result<QueueResult> {
        self.0.run_mobile_plugin("drainQueue", EmptyArgs {}).map_err(Into::into)
    }

    pub fn haptic(&self, args: HapticArgs) -> crate::Result<()> {
        self.0.run_mobile_plugin("haptic", args).map_err(Into::into)
    }
}
