use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::{CapsuleStatus, HapticArgs, NotificationSchedule, PickAlarmSoundArgs, PickedBackup, PickedSound, QueueResult, ShareBackupArgs, SendTextArgs, OpenUrlArgs};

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
            device_model: String::new(),
            notifications_enabled: false,
            promoted_notifications_enabled: false,
            exact_alarms_allowed: false,
            overlay_allowed: false,
            battery_unrestricted: false,
            ai_apps: Vec::new(),
            system_colors: None,
            full_screen_allowed: None,
            calendar_allowed: false,
            dnd_allowed: false,
            platform: "desktop".to_string(),
        })
    }

    pub fn request_capsule_permissions(&self) -> crate::Result<CapsuleStatus> {
        self.get_capsule_status()
    }

    pub fn request_calendar(&self) -> crate::Result<CapsuleStatus> {
        self.get_capsule_status()
    }

    pub fn open_live_update_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn sync_schedule(&self, _args: NotificationSchedule) -> crate::Result<()> {
        Ok(())
    }

    pub fn open_exact_alarm_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn share_backup(&self, _args: ShareBackupArgs) -> crate::Result<()> {
        Ok(())
    }

    pub fn send_text(&self, _args: SendTextArgs) -> crate::Result<()> {
        Ok(())
    }

    pub fn open_url(&self, _args: OpenUrlArgs) -> crate::Result<()> {
        Ok(())
    }

    pub fn pick_backup(&self) -> crate::Result<PickedBackup> {
        Ok(PickedBackup::default())
    }

    pub fn pick_alarm_sound(&self, _args: PickAlarmSoundArgs) -> crate::Result<PickedSound> {
        Ok(PickedSound::default())
    }

    pub fn open_full_screen_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn open_dnd_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn open_overlay_settings(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn request_battery_exemption(&self) -> crate::Result<()> {
        Ok(())
    }

    pub fn drain_queue(&self) -> crate::Result<QueueResult> {
        Ok(QueueResult::default())
    }

    pub fn haptic(&self, _args: HapticArgs) -> crate::Result<()> {
        Ok(())
    }
}
