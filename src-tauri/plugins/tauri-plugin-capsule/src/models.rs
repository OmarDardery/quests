use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapsuleStatus {
    pub supported: bool,
    pub sdk_int: i32,
    pub notifications_enabled: bool,
    pub promoted_notifications_enabled: bool,
    #[serde(default)]
    pub exact_alarms_allowed: bool,
    #[serde(default)]
    pub overlay_allowed: bool,
    pub platform: String,
}

/// The 7-day agenda, reminders and end-of-day notices built by the app's engine.
/// Passed through to Android as-is.
pub type NotificationSchedule = serde_json::Value;

/// Actions taken from notifications since the last drain.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct QueueResult {
    #[serde(default)]
    pub actions: Vec<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HapticArgs {
    pub kind: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmptyArgs {}
