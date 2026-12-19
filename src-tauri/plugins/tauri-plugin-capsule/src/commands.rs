use tauri::{command, AppHandle, Runtime};

use crate::models::{CapsuleStatus, HapticArgs, NotificationSchedule, PickAlarmSoundArgs, PickedBackup, PickedSound, QueueResult, ShareBackupArgs, SendTextArgs, OpenUrlArgs};
use crate::{CapsuleExt, Result};

#[command]
pub(crate) async fn get_capsule_status<R: Runtime>(app: AppHandle<R>) -> Result<CapsuleStatus> {
    app.capsule().get_capsule_status()
}

#[command]
pub(crate) async fn request_capsule_permissions<R: Runtime>(
    app: AppHandle<R>,
) -> Result<CapsuleStatus> {
    app.capsule().request_capsule_permissions()
}

#[command]
pub(crate) async fn request_calendar<R: Runtime>(app: AppHandle<R>) -> Result<CapsuleStatus> {
    app.capsule().request_calendar()
}

#[command]
pub(crate) async fn open_live_update_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_live_update_settings()
}

#[command]
pub(crate) async fn sync_schedule<R: Runtime>(
    app: AppHandle<R>,
    args: NotificationSchedule,
) -> Result<()> {
    app.capsule().sync_schedule(args)
}

#[command]
pub(crate) async fn open_exact_alarm_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_exact_alarm_settings()
}

#[command]
pub(crate) async fn share_backup<R: Runtime>(app: AppHandle<R>, args: ShareBackupArgs) -> Result<()> {
    app.capsule().share_backup(args)
}

#[command]
pub(crate) async fn send_text<R: Runtime>(app: AppHandle<R>, args: SendTextArgs) -> Result<()> {
    app.capsule().send_text(args)
}

#[command]
pub(crate) async fn open_url<R: Runtime>(app: AppHandle<R>, args: OpenUrlArgs) -> Result<()> {
    app.capsule().open_url(args)
}

#[command]
pub(crate) async fn pick_backup<R: Runtime>(app: AppHandle<R>) -> Result<PickedBackup> {
    app.capsule().pick_backup()
}

#[command]
pub(crate) async fn pick_alarm_sound<R: Runtime>(app: AppHandle<R>, args: PickAlarmSoundArgs) -> Result<PickedSound> {
    app.capsule().pick_alarm_sound(args)
}

#[command]
pub(crate) async fn open_full_screen_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_full_screen_settings()
}

#[command]
pub(crate) async fn open_dnd_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_dnd_settings()
}

#[command]
pub(crate) async fn open_overlay_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_overlay_settings()
}

#[command]
pub(crate) async fn request_battery_exemption<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().request_battery_exemption()
}

#[command]
pub(crate) async fn drain_queue<R: Runtime>(app: AppHandle<R>) -> Result<QueueResult> {
    app.capsule().drain_queue()
}

#[command]
pub(crate) async fn haptic<R: Runtime>(app: AppHandle<R>, args: HapticArgs) -> Result<()> {
    app.capsule().haptic(args)
}
