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
    pub platform: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartFocusCapsuleArgs {
    pub quest_id: String,
    pub title: String,
    pub subtitle: String,
    pub total_seconds: u32,
    pub remaining_seconds: u32,
    pub completed_steps: u32,
    pub total_steps: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyCapsule {
    pub percent: u32,
    pub remaining: u32,
    pub total: u32,
    pub chip_text: String,
    pub title: String,
    pub body: String,
    pub streak_days: u32,
    pub next_chest_percent: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledNotice {
    pub id: String,
    pub at_millis: i64,
    pub title: String,
    pub body: String,
}

/// Everything the native side needs to run reminders and the daily capsule while the app is closed.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationSchedule {
    pub capsule: Option<DailyCapsule>,
    pub reminders: Vec<ScheduledNotice>,
    pub eod_warning: Option<ScheduledNotice>,
    pub reset_at_millis: i64,
    pub next_day_capsule: Option<DailyCapsule>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmptyArgs {}
