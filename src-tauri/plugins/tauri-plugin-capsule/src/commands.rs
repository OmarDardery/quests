use tauri::{command, AppHandle, Runtime};

use crate::models::{CapsuleStatus, NotificationSchedule, StartFocusCapsuleArgs};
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
pub(crate) async fn open_live_update_settings<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().open_live_update_settings()
}

#[command]
pub(crate) async fn start_focus_capsule<R: Runtime>(
    app: AppHandle<R>,
    args: StartFocusCapsuleArgs,
) -> Result<()> {
    app.capsule().start_focus_capsule(args)
}

#[command]
pub(crate) async fn pause_focus_capsule<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().pause_focus_capsule()
}

#[command]
pub(crate) async fn resume_focus_capsule<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().resume_focus_capsule()
}

#[command]
pub(crate) async fn stop_focus_capsule<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().stop_focus_capsule()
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
