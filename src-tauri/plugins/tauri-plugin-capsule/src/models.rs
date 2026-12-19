use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapsuleStatus {
    pub supported: bool,
    pub sdk_int: i32,
    /// "Manufacturer Model", for the problem report.
    #[serde(default)]
    pub device_model: String,
    pub notifications_enabled: bool,
    pub promoted_notifications_enabled: bool,
    #[serde(default)]
    pub exact_alarms_allowed: bool,
    #[serde(default)]
    pub overlay_allowed: bool,
    #[serde(default)]
    pub battery_unrestricted: bool,
    /// Installed AI apps the brain dump can go to (package names).
    #[serde(default)]
    pub ai_apps: Vec<String>,
    /// Wallpaper colours (Android 12+): tonal palettes keyed by tone.
    #[serde(default)]
    pub system_colors: Option<serde_json::Value>,
    /// Android 14+: full-screen alarm allowed.
    #[serde(default)]
    pub full_screen_allowed: Option<bool>,
    /// Calendar can be read for the Live Update's timeline.
    #[serde(default)]
    pub calendar_allowed: bool,
    /// Do Not Disturb access, for a task's focus mode.
    #[serde(default)]
    pub dnd_allowed: bool,
    pub platform: String,
}

/// The 7-day agenda, reminders and end-of-day notices built by the app's engine.
/// Passed through to Android as-is.
pub type NotificationSchedule = serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareBackupArgs {
    pub json: String,
    pub file_name: String,
    /// Binary file content instead of `json` (the Claude skill zip).
    #[serde(default)]
    pub base64: Option<String>,
    #[serde(default)]
    pub mime: Option<String>,
    #[serde(default)]
    pub title: Option<String>,
}

/// Text to hand to another app (an AI app's package, or any app when none).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendTextArgs {
    pub text: String,
    #[serde(default)]
    pub pkg: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpenUrlArgs {
    pub url: String,
}

/// Text of the backup file the user picked, or none if they cancelled.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PickedBackup {
    #[serde(default)]
    pub text: Option<String>,
}

/// Which alarm sound is selected now (null: the default), for the system picker.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickAlarmSoundArgs {
    #[serde(default)]
    pub current: Option<String>,
}

/// The alarm sound the user picked. `picked` is false when they cancelled; `uri` null = default sound.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PickedSound {
    #[serde(default)]
    pub picked: bool,
    #[serde(default)]
    pub uri: Option<String>,
    #[serde(default)]
    pub title: String,
}

/// Actions taken from notifications since the last drain, and the island's state if it edited it.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct QueueResult {
    #[serde(default)]
    pub actions: Vec<serde_json::Value>,
    #[serde(default)]
    pub state: Option<serde_json::Value>,
    /// A screen a notification asked the app to open ("plan").
    #[serde(default)]
    pub open: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HapticArgs {
    pub kind: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmptyArgs {}
