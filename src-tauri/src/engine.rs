use chrono::{DateTime, Datelike, Duration, Local, NaiveDate};
use rand::Rng;
use uuid::Uuid;

use crate::catalog::{cosmetic_catalog, default_daily_chests, default_weekly_chests};
use crate::models::{
    ActionResponse, AppState, Campaign, CosmeticItem, CosmeticKind, DailyHistoryEntry, IrlReward,
    Quest, QuestKind, RewardBundle, SubObjective, UpsertCampaignPayload, UpsertIrlRewardPayload,
    UpsertQuestPayload, WarpPullResponse, WarpResultItem,
};

pub const MAX_SEASON_LEVEL: u32 = 30;
pub const SEASON_XP_PER_LEVEL: u32 = 200;
pub const SHARDS_PER_TICKET: u32 = 160;
pub const ENCOUNTER_REDEEM_POINTS: u32 = 25;

pub fn xp_required_for_level(level: u32) -> u32 {
    100 + level.saturating_sub(1) * 40
}

pub fn cycle_date_for(now: DateTime<Local>, reset_hour: u32) -> String {
    let shifted = now - Duration::hours(reset_hour.min(23) as i64);
    shifted.date_naive().format("%Y-%m-%d").to_string()
}

pub fn week_key_for(now: DateTime<Local>, reset_hour: u32, reset_weekday: u32) -> String {
    let shifted = now - Duration::hours(reset_hour.min(23) as i64);
    let date = shifted.date_naive();
    let current_wd = date.weekday().num_days_from_monday();
    let target_wd = reset_weekday.min(6);
    let diff = (current_wd + 7 - target_wd) % 7;
    let week_start = date - Duration::days(diff as i64);
    week_start.format("%Y-%m-%d").to_string()
}

fn upsert_today_history(state: &mut AppState) -> &mut DailyHistoryEntry {
    let cycle = state.last_daily_cycle.clone();
    if let Some(pos) = state.history.iter().position(|h| h.cycle_date == cycle) {
        return &mut state.history[pos];
    }
    state.history.push(DailyHistoryEntry {
        cycle_date: cycle,
        activity_points: state.daily_activity_points,
        quests_completed: 0,
        focus_minutes: 0,
    });
    if state.history.len() > 30 {
        let excess = state.history.len() - 30;
        state.history.drain(0..excess);
    }
    state.history.last_mut().expect("history entry just pushed")
}

pub fn apply_resets_if_needed(state: &mut AppState, now: DateTime<Local>) -> bool {
    let mut changed = false;
    let current_daily = cycle_date_for(now, state.settings.daily_reset_hour);
    let current_weekly = week_key_for(
        now,
        state.settings.daily_reset_hour,
        state.settings.weekly_reset_weekday,
    );

    if state.last_daily_cycle != current_daily {
        changed = true;
        let prev_date = NaiveDate::parse_from_str(&state.last_daily_cycle, "%Y-%m-%d").ok();
        let curr_date = NaiveDate::parse_from_str(&current_daily, "%Y-%m-%d").ok();
        let day_gap = match (prev_date, curr_date) {
            (Some(p), Some(c)) => (c - p).num_days().max(1),
            _ => 1,
        };

        // Sync final points into history before rolling over
        {
            let pts = state.daily_activity_points;
            let entry = upsert_today_history(state);
            entry.activity_points = pts;
        }

        let prev_qualified = state.daily_activity_points >= 100;
        if day_gap == 1 {
            if prev_qualified {
                state.profile.streak_days += 1;
                if state.profile.streak_days > state.profile.best_streak {
                    state.profile.best_streak = state.profile.streak_days;
                }
            } else if state.profile.streak_shields > 0 && state.profile.streak_days > 0 {
                state.profile.streak_shields -= 1;
            } else {
                state.profile.streak_days = 0;
            }
        } else if day_gap == 2 && prev_qualified && state.profile.streak_shields > 0 {
            state.profile.streak_days += 1;
            state.profile.streak_shields -= 1;
            if state.profile.streak_days > state.profile.best_streak {
                state.profile.best_streak = state.profile.streak_days;
            }
        } else {
            state.profile.streak_days = 0;
        }

        state.last_daily_cycle = current_daily.clone();
        state.daily_activity_points = 0;
        state.daily_chests = default_daily_chests();

        for q in &mut state.quests {
            if q.kind == QuestKind::Daily {
                q.current_count = 0;
                q.completed_at = None;
                q.claimed_at = None;
                for sub in &mut q.sub_objectives {
                    sub.completed = false;
                }
            }
        }

        upsert_today_history(state);
    }

    if state.last_weekly_cycle != current_weekly {
        changed = true;
        state.last_weekly_cycle = current_weekly;
        state.weekly_activity_points = 0;
        state.weekly_chests = default_weekly_chests();

        for q in &mut state.quests {
            if q.kind == QuestKind::Weekly {
                q.current_count = 0;
                q.completed_at = None;
                q.claimed_at = None;
                for sub in &mut q.sub_objectives {
                    sub.completed = false;
                }
            }
        }
    }

    changed
}

pub fn grant_rewards(state: &mut AppState, bundle: &mut RewardBundle) {
    state.profile.shards += bundle.shards;
    state.profile.warp_tickets += bundle.tickets;
    state.profile.starlight_dust += bundle.dust;
    state.profile.streak_shields += bundle.shields;

    if bundle.xp > 0 {
        state.profile.xp += bundle.xp;
        while state.profile.xp >= state.profile.xp_to_next {
            state.profile.xp -= state.profile.xp_to_next;
            state.profile.level += 1;
            bundle.levels_gained += 1;
            // Level-up celebration bonus
            state.profile.shards += 40;
            bundle.shards += 40;
            if state.profile.level % 5 == 0 {
                state.profile.warp_tickets += 1;
                bundle.tickets += 1;
            }
            state.profile.xp_to_next = xp_required_for_level(state.profile.level);
        }
    }

    if bundle.season_xp > 0 && state.profile.season_level < MAX_SEASON_LEVEL {
        state.profile.season_xp += bundle.season_xp;
        while state.profile.season_xp >= SEASON_XP_PER_LEVEL
            && state.profile.season_level < MAX_SEASON_LEVEL
        {
            state.profile.season_xp -= SEASON_XP_PER_LEVEL;
            state.profile.season_level += 1;
            bundle.season_levels_gained += 1;
        }
        if state.profile.season_level >= MAX_SEASON_LEVEL {
            state.profile.season_xp = 0;
        }
    }
}

fn default_rewards_for_rarity(kind: QuestKind, rarity: u8) -> (u32, u32) {
    let mult = match rarity {
        5 => 2,
        4 => 1,
        _ => 1,
    };
    match kind {
        QuestKind::Daily => (25 + rarity as u32 * 5, 10 + rarity as u32 * 3),
        QuestKind::Weekly => (80 + rarity as u32 * 20, 30 + rarity as u32 * 8),
        QuestKind::Story => (90 * mult + rarity as u32 * 15, 35 + rarity as u32 * 8),
        QuestKind::Side => (60 + rarity as u32 * 12, 20 + rarity as u32 * 5),
    }
}

pub fn upsert_quest(
    state: &mut AppState,
    payload: UpsertQuestPayload,
    now: DateTime<Local>,
) -> Result<AppState, String> {
    if payload.title.trim().is_empty() {
        return Err("Quest title cannot be empty".into());
    }
    let rarity = payload.rarity.clamp(3, 5);
    let target = payload.target_count.max(1);
    let (xp_reward, shard_reward) = default_rewards_for_rarity(payload.kind, rarity);

    if let Some(id) = payload.id {
        let q = state
            .quests
            .iter_mut()
            .find(|q| q.id == id)
            .ok_or_else(|| "Quest not found".to_string())?;
        q.title = payload.title.trim().to_string();
        q.description = payload.description.trim().to_string();
        q.kind = payload.kind;
        q.campaign_id = payload.campaign_id;
        q.realm = payload.realm;
        q.rarity = rarity;
        q.activity_points = payload.activity_points;
        q.target_count = target;
        q.current_count = q.current_count.min(target);
        q.xp_reward = xp_reward;
        q.shard_reward = shard_reward;
        q.focus_minutes = payload.focus_minutes.max(5);
        q.due_date = payload.due_date;

        if !payload.sub_objectives.is_empty() || !q.sub_objectives.is_empty() {
            let existing = q.sub_objectives.clone();
            q.sub_objectives = payload
                .sub_objectives
                .into_iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .enumerate()
                .map(|(idx, title)| {
                    if let Some(prev) = existing.get(idx) {
                        SubObjective {
                            id: prev.id.clone(),
                            title,
                            completed: prev.completed,
                            banked_encounter: prev.banked_encounter,
                        }
                    } else {
                        SubObjective {
                            id: format!("sub-{}", Uuid::new_v4()),
                            title,
                            completed: false,
                            banked_encounter: false,
                        }
                    }
                })
                .collect();
        }
    } else {
        let subs = payload
            .sub_objectives
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .map(|title| SubObjective {
                id: format!("sub-{}", Uuid::new_v4()),
                title,
                completed: false,
                banked_encounter: false,
            })
            .collect();

        state.quests.push(Quest {
            id: format!("q-{}", Uuid::new_v4()),
            title: payload.title.trim().to_string(),
            description: payload.description.trim().to_string(),
            kind: payload.kind,
            campaign_id: payload.campaign_id,
            realm: payload.realm,
            rarity,
            activity_points: payload.activity_points,
            xp_reward,
            shard_reward,
            target_count: target,
            current_count: 0,
            sub_objectives: subs,
            focus_minutes: payload.focus_minutes.max(5),
            due_date: payload.due_date,
            completed_at: None,
            claimed_at: None,
            created_at: now.to_rfc3339(),
        });
    }

    Ok(state.clone())
}

pub fn delete_quest(state: &mut AppState, quest_id: &str) -> AppState {
    state.quests.retain(|q| q.id != quest_id);
    state.clone()
}

pub fn toggle_quest_step(
    state: &mut AppState,
    quest_id: &str,
    delta: i32,
    now: DateTime<Local>,
) -> Result<AppState, String> {
    let q = state
        .quests
        .iter_mut()
        .find(|q| q.id == quest_id)
        .ok_or_else(|| "Quest not found".to_string())?;

    if q.claimed_at.is_some() {
        return Ok(state.clone());
    }

    let prev_completed = q.completed_at.is_some();
    let next = if delta == 0 {
        if q.current_count >= q.target_count {
            0
        } else {
            q.target_count
        }
    } else {
        (q.current_count as i32 + delta).clamp(0, q.target_count as i32) as u32
    };

    q.current_count = next;
    if q.current_count >= q.target_count {
        if q.completed_at.is_none() {
            q.completed_at = Some(now.to_rfc3339());
        }
    } else {
        q.completed_at = None;
    }

    let now_completed = q.completed_at.is_some();
    if !prev_completed && now_completed {
        state.profile.total_quests_completed += 1;
        let entry = upsert_today_history(state);
        entry.quests_completed += 1;
    }

    Ok(state.clone())
}

pub fn toggle_sub_objective(
    state: &mut AppState,
    quest_id: &str,
    sub_id: &str,
    now: DateTime<Local>,
) -> Result<AppState, String> {
    let mut should_bank_encounter = false;
    let mut newly_completed_quest = false;

    {
        let q = state
            .quests
            .iter_mut()
            .find(|q| q.id == quest_id)
            .ok_or_else(|| "Quest not found".to_string())?;

        if q.claimed_at.is_some() {
            return Ok(state.clone());
        }

        let sub = q
            .sub_objectives
            .iter_mut()
            .find(|s| s.id == sub_id)
            .ok_or_else(|| "Sub-objective not found".to_string())?;

        sub.completed = !sub.completed;
        if sub.completed
            && !sub.banked_encounter
            && matches!(q.kind, QuestKind::Story | QuestKind::Side)
        {
            sub.banked_encounter = true;
            should_bank_encounter = true;
        }

        if !q.sub_objectives.is_empty() {
            let all_done = q.sub_objectives.iter().all(|s| s.completed);
            let prev_done = q.completed_at.is_some();
            if all_done {
                q.current_count = q.target_count;
                if q.completed_at.is_none() {
                    q.completed_at = Some(now.to_rfc3339());
                }
            } else {
                q.current_count = 0;
                q.completed_at = None;
            }
            if !prev_done && q.completed_at.is_some() {
                newly_completed_quest = true;
            }
        }
    }

    if should_bank_encounter && state.profile.encounter_points < state.profile.max_encounter_points
    {
        state.profile.encounter_points += 1;
    }

    if newly_completed_quest {
        state.profile.total_quests_completed += 1;
        let entry = upsert_today_history(state);
        entry.quests_completed += 1;
    }

    Ok(state.clone())
}

pub fn redeem_encounter_point(state: &mut AppState) -> Result<ActionResponse, String> {
    if state.profile.encounter_points == 0 {
        return Err("No banked Bonus Points available".into());
    }
    state.profile.encounter_points -= 1;
    state.daily_activity_points = (state.daily_activity_points + ENCOUNTER_REDEEM_POINTS).min(100);
    let pts = state.daily_activity_points;
    let entry = upsert_today_history(state);
    entry.activity_points = pts;

    let mut bundle = RewardBundle {
        title: "Bonus Point Applied".into(),
        xp: 20,
        season_xp: 25,
        shards: 10,
        claimed_labels: vec![format!("+{} Daily Progress Pts", ENCOUNTER_REDEEM_POINTS)],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn claim_quest(
    state: &mut AppState,
    quest_id: &str,
    now: DateTime<Local>,
) -> Result<ActionResponse, String> {
    let (title, kind, xp, shards, activity_pts) = {
        let q = state
            .quests
            .iter_mut()
            .find(|q| q.id == quest_id)
            .ok_or_else(|| "Quest not found".to_string())?;

        if q.completed_at.is_none() {
            return Err("Quest is not completed yet".into());
        }
        if q.claimed_at.is_some() {
            return Err("Quest reward already claimed".into());
        }
        q.claimed_at = Some(now.to_rfc3339());
        (
            q.title.clone(),
            q.kind,
            q.xp_reward,
            q.shard_reward,
            q.activity_points,
        )
    };

    let season_xp = match kind {
        QuestKind::Daily => 35,
        QuestKind::Weekly => 110,
        QuestKind::Story => 90,
        QuestKind::Side => 60,
    };

    match kind {
        QuestKind::Daily => {
            state.daily_activity_points = (state.daily_activity_points + activity_pts).min(100);
            let pts = state.daily_activity_points;
            let entry = upsert_today_history(state);
            entry.activity_points = pts;
        }
        QuestKind::Weekly => {
            state.weekly_activity_points = (state.weekly_activity_points + activity_pts).min(500);
        }
        QuestKind::Story | QuestKind::Side => {}
    }

    let mut bundle = RewardBundle {
        title: "Task Completed".into(),
        xp,
        season_xp,
        shards,
        claimed_labels: vec![title],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn claim_chest(
    state: &mut AppState,
    is_weekly: bool,
    threshold: u32,
) -> Result<ActionResponse, String> {
    let current_points = if is_weekly {
        state.weekly_activity_points
    } else {
        state.daily_activity_points
    };

    let chests = if is_weekly {
        &mut state.weekly_chests
    } else {
        &mut state.daily_chests
    };

    let chest = chests
        .iter_mut()
        .find(|c| c.threshold == threshold)
        .ok_or_else(|| "Milestone chest not found".to_string())?;

    if current_points < chest.threshold {
        return Err("Not enough activity points to unlock this chest".into());
    }
    if chest.claimed {
        return Err("Chest already claimed".into());
    }
    chest.claimed = true;

    let mut bundle = RewardBundle {
        title: chest.tier.clone(),
        xp: chest.xp,
        season_xp: if is_weekly { 120 } else { 40 },
        shards: chest.shards,
        tickets: chest.tickets,
        claimed_labels: vec![format!("{} ({} pts)", chest.tier, chest.threshold)],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn claim_all(state: &mut AppState, now: DateTime<Local>) -> ActionResponse {
    let mut bundle = RewardBundle {
        title: "All Rewards Claimed".into(),
        ..Default::default()
    };

    let now_iso = now.to_rfc3339();
    for q in &mut state.quests {
        if q.completed_at.is_some() && q.claimed_at.is_none() {
            q.claimed_at = Some(now_iso.clone());
            bundle.xp += q.xp_reward;
            bundle.shards += q.shard_reward;
            bundle.claimed_labels.push(q.title.clone());
            match q.kind {
                QuestKind::Daily => {
                    bundle.season_xp += 35;
                    state.daily_activity_points =
                        (state.daily_activity_points + q.activity_points).min(100);
                }
                QuestKind::Weekly => {
                    bundle.season_xp += 110;
                    state.weekly_activity_points =
                        (state.weekly_activity_points + q.activity_points).min(500);
                }
                QuestKind::Story => bundle.season_xp += 90,
                QuestKind::Side => bundle.season_xp += 60,
            }
        }
    }

    let daily_pts = state.daily_activity_points;
    for chest in &mut state.daily_chests {
        if !chest.claimed && daily_pts >= chest.threshold {
            chest.claimed = true;
            bundle.xp += chest.xp;
            bundle.shards += chest.shards;
            bundle.tickets += chest.tickets;
            bundle.season_xp += 40;
            bundle.claimed_labels.push(chest.tier.clone());
        }
    }

    let weekly_pts = state.weekly_activity_points;
    for chest in &mut state.weekly_chests {
        if !chest.claimed && weekly_pts >= chest.threshold {
            chest.claimed = true;
            bundle.xp += chest.xp;
            bundle.shards += chest.shards;
            bundle.tickets += chest.tickets;
            bundle.season_xp += 120;
            bundle.claimed_labels.push(chest.tier.clone());
        }
    }

    let entry = upsert_today_history(state);
    entry.activity_points = daily_pts;

    if bundle.claimed_labels.is_empty() {
        return ActionResponse {
            state: state.clone(),
            rewards: None,
        };
    }

    grant_rewards(state, &mut bundle);
    ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    }
}

pub fn claim_check_in(state: &mut AppState) -> Result<ActionResponse, String> {
    let today = state.last_daily_cycle.clone();
    if state.profile.last_check_in_cycle.as_deref() == Some(&today) {
        return Err("Today's check-in has already been claimed".into());
    }

    let next_day = (state.profile.check_in_day % 7) + 1;
    state.profile.check_in_day = next_day;
    state.profile.last_check_in_cycle = Some(today);

    let (shards, tickets, shields) = match next_day {
        1 => (30, 0, 0),
        2 => (40, 0, 0),
        3 => (0, 1, 0),
        4 => (50, 0, 0),
        5 => (60, 0, 1),
        6 => (75, 0, 0),
        _ => (100, 2, 0),
    };

    let mut bundle = RewardBundle {
        title: format!("Day {} Check-In", next_day),
        xp: 25,
        season_xp: 40,
        shards,
        tickets,
        shields,
        claimed_labels: vec![format!("Login Day {} Bonus", next_day)],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn claim_season_tier(state: &mut AppState, level: u32) -> Result<ActionResponse, String> {
    if level == 0 || level > MAX_SEASON_LEVEL {
        return Err("Invalid season tier".into());
    }
    if state.profile.season_level < level {
        return Err("Season tier not unlocked yet".into());
    }
    if state.profile.claimed_season_levels.contains(&level) {
        return Err("Season tier already claimed".into());
    }

    state.profile.claimed_season_levels.push(level);
    let tickets = if level % 5 == 0 { 1 } else { 0 };
    let shields = if level % 10 == 0 { 1 } else { 0 };
    let shards = 25 + (level * 3);

    let mut bundle = RewardBundle {
        title: format!("Season Pass Tier {}", level),
        shards,
        tickets,
        shields,
        dust: if level % 3 == 0 { 15 } else { 0 },
        claimed_labels: vec![format!("Season Pass Lv.{}", level)],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn upsert_campaign(
    state: &mut AppState,
    payload: UpsertCampaignPayload,
    now: DateTime<Local>,
) -> Result<AppState, String> {
    if payload.title.trim().is_empty() {
        return Err("Campaign title cannot be empty".into());
    }
    let rarity = payload.rarity.clamp(3, 5);
    if let Some(id) = payload.id {
        let c = state
            .campaigns
            .iter_mut()
            .find(|c| c.id == id)
            .ok_or_else(|| "Campaign not found".to_string())?;
        c.title = payload.title.trim().to_string();
        c.subtitle = payload.subtitle.trim().to_string();
        c.realm = payload.realm;
        c.rarity = rarity;
        c.accent_color = payload.accent_color;
        c.arc_bonus_shards = payload.arc_bonus_shards.max(40);
    } else {
        state.campaigns.push(Campaign {
            id: format!("camp-{}", Uuid::new_v4()),
            title: payload.title.trim().to_string(),
            subtitle: payload.subtitle.trim().to_string(),
            realm: payload.realm,
            rarity,
            accent_color: payload.accent_color,
            arc_bonus_shards: payload.arc_bonus_shards.max(40),
            arc_bonus_claimed: false,
            archived: false,
            created_at: now.to_rfc3339(),
        });
    }
    Ok(state.clone())
}

pub fn delete_campaign(state: &mut AppState, campaign_id: &str) -> AppState {
    state.campaigns.retain(|c| c.id != campaign_id);
    state
        .quests
        .retain(|q| q.campaign_id.as_deref() != Some(campaign_id));
    state.clone()
}

pub fn claim_campaign_bonus(
    state: &mut AppState,
    campaign_id: &str,
) -> Result<ActionResponse, String> {
    let camp_quests: Vec<&Quest> = state
        .quests
        .iter()
        .filter(|q| q.campaign_id.as_deref() == Some(campaign_id))
        .collect();
    if camp_quests.is_empty() {
        return Err("Add at least one quest to this campaign first".into());
    }
    if !camp_quests.iter().all(|q| q.completed_at.is_some()) {
        return Err("Complete all quests in this campaign to unlock the Arc Clear Bonus".into());
    }

    let (title, bonus_shards) = {
        let camp = state
            .campaigns
            .iter_mut()
            .find(|c| c.id == campaign_id)
            .ok_or_else(|| "Campaign not found".to_string())?;
        if camp.arc_bonus_claimed {
            return Err("Arc Clear Bonus already claimed".into());
        }
        camp.arc_bonus_claimed = true;
        (camp.title.clone(), camp.arc_bonus_shards)
    };

    let mut bundle = RewardBundle {
        title: format!("Project Completed: {}", title),
        xp: 180,
        season_xp: 200,
        shards: bonus_shards,
        tickets: 1,
        claimed_labels: vec![format!("{} Completion", title)],
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    Ok(ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    })
}

pub fn upsert_irl_reward(
    state: &mut AppState,
    payload: UpsertIrlRewardPayload,
) -> Result<AppState, String> {
    if payload.title.trim().is_empty() {
        return Err("Reward title cannot be empty".into());
    }
    let cost = payload.cost_shards.max(10);
    if let Some(id) = payload.id {
        let r = state
            .irl_rewards
            .iter_mut()
            .find(|r| r.id == id)
            .ok_or_else(|| "Reward not found".to_string())?;
        r.title = payload.title.trim().to_string();
        r.description = payload.description.trim().to_string();
        r.icon = payload.icon;
        r.cost_shards = cost;
    } else {
        state.irl_rewards.push(IrlReward {
            id: format!("irl-{}", Uuid::new_v4()),
            title: payload.title.trim().to_string(),
            description: payload.description.trim().to_string(),
            icon: payload.icon,
            cost_shards: cost,
            redemption_count: 0,
            last_redeemed_at: None,
        });
    }
    Ok(state.clone())
}

pub fn delete_irl_reward(state: &mut AppState, reward_id: &str) -> AppState {
    state.irl_rewards.retain(|r| r.id != reward_id);
    state.clone()
}

pub fn redeem_irl_reward(
    state: &mut AppState,
    reward_id: &str,
    now: DateTime<Local>,
) -> Result<AppState, String> {
    let reward = state
        .irl_rewards
        .iter_mut()
        .find(|r| r.id == reward_id)
        .ok_or_else(|| "IRL Reward not found".to_string())?;

    if state.profile.shards < reward.cost_shards {
        return Err(format!(
            "Need {} Gems (you have {})",
            reward.cost_shards, state.profile.shards
        ));
    }

    state.profile.shards -= reward.cost_shards;
    reward.redemption_count += 1;
    reward.last_redeemed_at = Some(now.to_rfc3339());
    Ok(state.clone())
}

pub fn convert_shards_to_tickets(state: &mut AppState, count: u32) -> Result<AppState, String> {
    let safe_count = count.max(1);
    let cost = safe_count * SHARDS_PER_TICKET;
    if state.profile.shards < cost {
        return Err(format!("Need {} Gems", cost));
    }
    state.profile.shards -= cost;
    state.profile.warp_tickets += safe_count;
    Ok(state.clone())
}

pub fn perform_warp<R: Rng>(
    state: &mut AppState,
    count: u8,
    rng: &mut R,
) -> Result<WarpPullResponse, String> {
    let pulls = if count >= 10 { 10 } else { 1 };
    if state.profile.warp_tickets < pulls as u32 {
        return Err(format!(
            "Need {} Ticket(s) (you have {})",
            pulls, state.profile.warp_tickets
        ));
    }

    state.profile.warp_tickets -= pulls as u32;
    state.profile.total_warps += pulls as u32;

    let catalog = cosmetic_catalog();
    let pool_5: Vec<&CosmeticItem> = catalog.iter().filter(|c| c.rarity == 5).collect();
    let pool_4: Vec<&CosmeticItem> = catalog.iter().filter(|c| c.rarity == 4).collect();
    let pool_3: Vec<&CosmeticItem> = catalog.iter().filter(|c| c.rarity == 3).collect();

    let mut results = Vec::with_capacity(pulls);

    for _ in 0..pulls {
        state.profile.pity_5 += 1;
        state.profile.pity_4 += 1;

        let five_rate = if state.profile.pity_5 >= 50 {
            1.0
        } else if state.profile.pity_5 >= 35 {
            0.015 + ((state.profile.pity_5 - 34) as f64 * 0.06)
        } else {
            0.015
        };

        let roll: f64 = rng.random();
        let rarity = if roll < five_rate {
            5
        } else if state.profile.pity_4 >= 10 || roll < five_rate + 0.10 {
            4
        } else {
            3
        };

        if rarity == 5 {
            state.profile.pity_5 = 0;
            state.profile.pity_4 = 0;
        } else if rarity == 4 {
            state.profile.pity_4 = 0;
        }

        let pool = match rarity {
            5 => &pool_5,
            4 => &pool_4,
            _ => &pool_3,
        };
        let picked = pool[rng.random_range(0..pool.len())].clone();

        let mut is_new = false;
        let mut dust_awarded = 0;
        let mut bonus_shards = 0;
        let mut bonus_shields = 0;

        match picked.kind {
            CosmeticKind::Consumable => {
                if picked.value.starts_with("shards:") {
                    bonus_shards = 25;
                    state.profile.shards += 25;
                } else if picked.value.starts_with("shield:") {
                    bonus_shields = 1;
                    state.profile.streak_shields += 1;
                }
            }
            _ => {
                if !state.profile.unlocked_cosmetics.contains(&picked.id) {
                    state.profile.unlocked_cosmetics.push(picked.id.clone());
                    is_new = true;
                } else {
                    dust_awarded = match picked.rarity {
                        5 => 100,
                        4 => 30,
                        _ => 10,
                    };
                    state.profile.starlight_dust += dust_awarded;
                }
            }
        }

        results.push(WarpResultItem {
            item: picked,
            is_new,
            dust_awarded,
            bonus_shards,
            bonus_shields,
        });
    }

    Ok(WarpPullResponse {
        results,
        state: state.clone(),
    })
}

pub fn equip_cosmetic(state: &mut AppState, item_id: &str) -> Result<AppState, String> {
    if !state.profile.unlocked_cosmetics.iter().any(|id| id == item_id) {
        return Err("Cosmetic has not been unlocked yet".into());
    }
    let catalog = cosmetic_catalog();
    let item = catalog
        .into_iter()
        .find(|c| c.id == item_id)
        .ok_or_else(|| "Cosmetic item not found".to_string())?;

    match item.kind {
        CosmeticKind::Theme => state.profile.equipped_theme = item.value,
        CosmeticKind::Title => state.profile.equipped_title = item.value,
        CosmeticKind::Frame => state.profile.equipped_frame = item.value,
        CosmeticKind::Consumable => return Err("Consumables cannot be equipped".into()),
    }
    Ok(state.clone())
}

pub fn buy_dust_item(state: &mut AppState, sku: &str) -> Result<ActionResponse, String> {
    match sku {
        "streak-shield" => {
            if state.profile.starlight_dust < 40 {
                return Err("Need 40 Tokens".into());
            }
            state.profile.starlight_dust -= 40;
            state.profile.streak_shields += 1;
            Ok(ActionResponse {
                state: state.clone(),
                rewards: Some(RewardBundle {
                    title: "Streak Shield Acquired".into(),
                    shields: 1,
                    claimed_labels: vec!["+1 Streak Shield".into()],
                    ..Default::default()
                }),
            })
        }
        "warp-ticket" => {
            if state.profile.starlight_dust < 50 {
                return Err("Need 50 Tokens".into());
            }
            state.profile.starlight_dust -= 50;
            state.profile.warp_tickets += 1;
            Ok(ActionResponse {
                state: state.clone(),
                rewards: Some(RewardBundle {
                    title: "Ticket Exchanged".into(),
                    tickets: 1,
                    claimed_labels: vec!["+1 Draw Ticket".into()],
                    ..Default::default()
                }),
            })
        }
        _ => Err("Unknown token item".into()),
    }
}

pub fn complete_focus_session(
    state: &mut AppState,
    quest_id: Option<String>,
    minutes: u32,
    now: DateTime<Local>,
) -> ActionResponse {
    let mins = minutes.max(1);
    state.profile.total_focus_minutes += mins;
    {
        let entry = upsert_today_history(state);
        entry.focus_minutes += mins;
    }

    let mut labels = vec![format!("{} min Deep Focus", mins)];
    if let Some(qid) = quest_id {
        let mut newly_completed = false;
        let mut quest_title = None;
        if let Some(q) = state.quests.iter_mut().find(|q| q.id == qid) {
            if q.claimed_at.is_none() && q.current_count < q.target_count {
                q.current_count += 1;
                if q.current_count >= q.target_count && q.completed_at.is_none() {
                    q.completed_at = Some(now.to_rfc3339());
                    newly_completed = true;
                }
            }
            quest_title = Some(q.title.clone());
        }
        if newly_completed {
            state.profile.total_quests_completed += 1;
            let entry = upsert_today_history(state);
            entry.quests_completed += 1;
        }
        if let Some(title) = quest_title {
            labels.push(format!("Progress: {}", title));
        }
    }

    let mut bundle = RewardBundle {
        title: "Focus Session Complete".into(),
        xp: mins * 2,
        season_xp: mins * 2,
        shards: (mins / 2).max(5),
        claimed_labels: labels,
        ..Default::default()
    };
    grant_rewards(state, &mut bundle);

    ActionResponse {
        state: state.clone(),
        rewards: Some(bundle),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::catalog::create_initial_state;
    use chrono::TimeZone;
    use rand::rngs::StdRng;
    use rand::SeedableRng;

    fn local_dt(y: i32, m: u32, d: u32, h: u32, min: u32) -> DateTime<Local> {
        Local
            .with_ymd_and_hms(y, m, d, h, min, 0)
            .single()
            .expect("valid local datetime")
    }

    #[test]
    fn daily_cycle_respects_4am_reset_boundary() {
        let before_reset = local_dt(2026, 5, 10, 3, 59);
        let after_reset = local_dt(2026, 5, 10, 4, 0);
        assert_eq!(cycle_date_for(before_reset, 4), "2026-05-09");
        assert_eq!(cycle_date_for(after_reset, 4), "2026-05-10");
    }

    #[test]
    fn daily_rollover_protects_streak_with_shield_and_resets_tasks() {
        let day1 = local_dt(2026, 5, 10, 10, 0);
        let mut state = create_initial_state(day1);
        state.profile.streak_days = 4;
        state.profile.streak_shields = 1;
        state.daily_activity_points = 100;

        // Advance 1 day with 100 pts -> streak increments to 5
        let day2 = local_dt(2026, 5, 11, 9, 0);
        assert!(apply_resets_if_needed(&mut state, day2));
        assert_eq!(state.profile.streak_days, 5);
        assert_eq!(state.daily_activity_points, 0);

        // Advance to day 3 with only 40 pts -> consumes 1 streak shield, keeps streak 5
        state.daily_activity_points = 40;
        let day3 = local_dt(2026, 5, 12, 9, 0);
        assert!(apply_resets_if_needed(&mut state, day3));
        assert_eq!(state.profile.streak_days, 5);
        assert_eq!(state.profile.streak_shields, 0);

        // Advance to day 4 with 20 pts and 0 shields -> streak resets to 0
        state.daily_activity_points = 20;
        let day4 = local_dt(2026, 5, 13, 9, 0);
        assert!(apply_resets_if_needed(&mut state, day4));
        assert_eq!(state.profile.streak_days, 0);
    }

    #[test]
    fn encounter_points_bank_and_redeem_into_daily_activity() {
        let now = local_dt(2026, 5, 10, 12, 0);
        let mut state = create_initial_state(now);
        state.profile.encounter_points = 0;

        toggle_sub_objective(&mut state, "camp-q-trees", "sub-tree-1", now).unwrap();
        assert_eq!(state.profile.encounter_points, 1);

        // Toggling off & back on shouldn't double-bank the same sub-objective
        toggle_sub_objective(&mut state, "camp-q-trees", "sub-tree-1", now).unwrap();
        toggle_sub_objective(&mut state, "camp-q-trees", "sub-tree-1", now).unwrap();
        assert_eq!(state.profile.encounter_points, 1);

        let res = redeem_encounter_point(&mut state).unwrap();
        assert_eq!(res.state.profile.encounter_points, 0);
        assert_eq!(res.state.daily_activity_points, 25);
    }

    #[test]
    fn claim_all_aggregates_completed_quests_and_unlocked_chests() {
        let now = local_dt(2026, 5, 10, 14, 0);
        let mut state = create_initial_state(now);
        let start_shards = state.profile.shards;

        toggle_quest_step(&mut state, "daily-deep-study", 1, now).unwrap();
        toggle_quest_step(&mut state, "daily-project-commit", 1, now).unwrap();
        toggle_quest_step(&mut state, "daily-notes-review", 1, now).unwrap();

        let resp = claim_all(&mut state, now);
        let bundle = resp.rewards.expect("should return combined rewards");
        assert_eq!(resp.state.daily_activity_points, 100);
        assert!(resp.state.daily_chests.iter().all(|c| c.claimed));
        assert!(bundle.shards > 100);
        assert!(resp.state.profile.shards > start_shards);
        assert!(bundle.tickets >= 1);
    }

    #[test]
    fn warp_pity_guarantees_4_and_5_star_and_dust_on_dupes() {
        let now = local_dt(2026, 5, 10, 15, 0);
        let mut state = create_initial_state(now);
        state.profile.warp_tickets = 60;
        let mut rng = StdRng::seed_from_u64(42);

        let ten = perform_warp(&mut state, 10, &mut rng).unwrap();
        assert_eq!(ten.results.len(), 10);
        assert!(ten.results.iter().any(|r| r.item.rarity >= 4));

        // Force 5* hard pity check on 50th pull
        state.profile.pity_5 = 49;
        let pity_pull = perform_warp(&mut state, 1, &mut rng).unwrap();
        assert_eq!(pity_pull.results[0].item.rarity, 5);
        assert_eq!(pity_pull.state.profile.pity_5, 0);
    }

    #[test]
    fn irl_reward_shop_validates_balance_and_deducts() {
        let now = local_dt(2026, 5, 10, 16, 0);
        let mut state = create_initial_state(now);
        state.profile.shards = 90;

        let err = redeem_irl_reward(&mut state, "irl-gaming", now).unwrap_err();
        assert!(err.contains("Need 100"));

        state.profile.shards = 150;
        let updated = redeem_irl_reward(&mut state, "irl-gaming", now).unwrap();
        assert_eq!(updated.profile.shards, 50);
        assert_eq!(
            updated
                .irl_rewards
                .iter()
                .find(|r| r.id == "irl-gaming")
                .unwrap()
                .redemption_count,
            1
        );
    }
}
