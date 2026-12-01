use tauri::{command, AppHandle, Runtime};

use crate::models::{CapsuleStatus, DailyActivityCapsuleArgs, StartFocusCapsuleArgs};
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
pub(crate) async fn update_daily_activity_capsule<R: Runtime>(
    app: AppHandle<R>,
    args: DailyActivityCapsuleArgs,
) -> Result<()> {
    app.capsule().update_daily_activity_capsule(args)
}

#[command]
pub(crate) async fn clear_daily_activity_capsule<R: Runtime>(app: AppHandle<R>) -> Result<()> {
    app.capsule().clear_daily_activity_capsule()
}
