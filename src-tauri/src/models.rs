use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum QuestKind {
    Daily,
    Weekly,
    Story,
    Side,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Realm {
    Course,
    Project,
    Career,
    Health,
    Personal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubObjective {
    pub id: String,
    pub title: String,
    pub completed: bool,
    pub banked_encounter: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quest {
    pub id: String,
    pub title: String,
    pub description: String,
    pub kind: QuestKind,
    pub campaign_id: Option<String>,
    pub realm: Realm,
    pub rarity: u8, // 3, 4, or 5
    pub activity_points: u32,
    pub xp_reward: u32,
    pub shard_reward: u32,
    pub target_count: u32,
    pub current_count: u32,
    pub sub_objectives: Vec<SubObjective>,
    pub focus_minutes: u32,
    pub due_date: Option<String>,
    pub completed_at: Option<String>,
    pub claimed_at: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Campaign {
    pub id: String,
    pub title: String,
    pub subtitle: String,
    pub realm: Realm,
    pub rarity: u8,
    pub accent_color: String,
    pub arc_bonus_shards: u32,
    pub arc_bonus_claimed: bool,
    pub archived: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MilestoneChest {
    pub threshold: u32,
    pub tier: String,
    pub shards: u32,
    pub xp: u32,
    pub tickets: u32,
    pub claimed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IrlReward {
    pub id: String,
    pub title: String,
    pub description: String,
    pub icon: String,
    pub cost_shards: u32,
    pub redemption_count: u32,
    pub last_redeemed_at: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CosmeticKind {
    Theme,
    Title,
    Frame,
    Consumable,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CosmeticItem {
    pub id: String,
    pub name: String,
    pub description: String,
    pub kind: CosmeticKind,
    pub rarity: u8,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WarpResultItem {
    pub item: CosmeticItem,
    pub is_new: bool,
    pub dust_awarded: u32,
    pub bonus_shards: u32,
    pub bonus_shields: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WarpPullResponse {
    pub results: Vec<WarpResultItem>,
    pub state: AppState,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RewardBundle {
    pub title: String,
    pub xp: u32,
    pub season_xp: u32,
    pub shards: u32,
    pub tickets: u32,
    pub dust: u32,
    pub shields: u32,
    pub levels_gained: u32,
    pub season_levels_gained: u32,
    pub claimed_labels: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionResponse {
    pub state: AppState,
    pub rewards: Option<RewardBundle>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyHistoryEntry {
    pub cycle_date: String,
    pub activity_points: u32,
    pub quests_completed: u32,
    pub focus_minutes: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerProfile {
    pub commander_name: String,
    pub level: u32,
    pub xp: u32,
    pub xp_to_next: u32,
    pub shards: u32,
    pub warp_tickets: u32,
    pub starlight_dust: u32,
    pub streak_days: u32,
    pub best_streak: u32,
    pub streak_shields: u32,
    pub encounter_points: u32,
    pub max_encounter_points: u32,
    pub season_level: u32,
    pub season_xp: u32,
    pub claimed_season_levels: Vec<u32>,
    pub pity_4: u32,
    pub pity_5: u32,
    pub equipped_theme: String,
    pub equipped_title: String,
    pub equipped_frame: String,
    pub unlocked_cosmetics: Vec<String>,
    pub check_in_day: u32,
    pub last_check_in_cycle: Option<String>,
    pub total_quests_completed: u32,
    pub total_focus_minutes: u32,
    pub total_warps: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub daily_reset_hour: u32,
    pub weekly_reset_weekday: u32, // 0 = Monday .. 6 = Sunday
    pub daily_capsule_enabled: bool,
    pub focus_capsule_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    pub schema_version: u32,
    pub profile: PlayerProfile,
    pub settings: AppSettings,
    pub daily_activity_points: u32,
    pub weekly_activity_points: u32,
    pub last_daily_cycle: String,
    pub last_weekly_cycle: String,
    pub daily_chests: Vec<MilestoneChest>,
    pub weekly_chests: Vec<MilestoneChest>,
    pub campaigns: Vec<Campaign>,
    pub quests: Vec<Quest>,
    pub irl_rewards: Vec<IrlReward>,
    pub history: Vec<DailyHistoryEntry>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertQuestPayload {
    pub id: Option<String>,
    pub title: String,
    pub description: String,
    pub kind: QuestKind,
    pub campaign_id: Option<String>,
    pub realm: Realm,
    pub rarity: u8,
    pub activity_points: u32,
    pub target_count: u32,
    pub sub_objectives: Vec<String>,
    pub focus_minutes: u32,
    pub due_date: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertCampaignPayload {
    pub id: Option<String>,
    pub title: String,
    pub subtitle: String,
    pub realm: Realm,
    pub rarity: u8,
    pub accent_color: String,
    pub arc_bonus_shards: u32,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertIrlRewardPayload {
    pub id: Option<String>,
    pub title: String,
    pub description: String,
    pub icon: String,
    pub cost_shards: u32,
}
