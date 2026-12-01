use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapsuleStatus {
    pub supported: bool,
    pub sdk_int: i32,
    pub notifications_enabled: bool,
    pub promoted_notifications_enabled: bool,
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
pub struct DailyActivityCapsuleArgs {
    pub points: u32,
    pub max_points: u32,
    pub next_chest_points: Option<u32>,
    pub reset_text: String,
    pub streak_days: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmptyArgs {}
