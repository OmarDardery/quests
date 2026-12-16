# Quests v1.0 — Mission-style daily planner (release design)

Date: 2026-12-16 · Status: implemented (v1.0.0)

## Intent

Turn the existing Quests app (Tauri 2 + React, Android-first) into a releasable daily-routine app that feels like
GTA missions crossed with gacha dailies. Opening the app each morning should feel like receiving today's contract;
every completion should land with a payoff; the day should feel like a milestone you clear, tracked live in an
Android capsule notification until reset.

It must work for real life: routines, chores (irregular repeats), one-off todos, and longer projects.

## Goals

1. **Hybrid look**: dark "mission briefing" base (gritty, high contrast, condensed display type, mission
   language) with gacha reward moments (rarity glows, chest openings, count-up payouts).
2. **Routines and chores that fit real schedules**: repeat rules, time-of-day slots, due dates, overdue handling.
3. **Fair daily milestone**: daily bar = share of *today's scheduled* missions, so chests and streaks work with 3
   chores or 12.
4. **Reminders + capsules that run without the app open**: per-mission reminders, end-of-day warning, capsule
   refresh at daily reset, restore after reboot.
5. **AI assist via the user's Claude / ChatGPT app** (no API keys): brain dump → missions, break down a mission,
   daily debrief.
6. **Releasable**: signed release APK + AAB published to GitHub Releases from version tags; real icon, README,
   privacy note.

## Non-goals

- Play Store listing, cloud sync, accounts, home-screen widgets, iOS.
- Direct API-key integration with Anthropic/OpenAI (explicitly not chosen; may come later).
- New gacha content beyond what exists (existing themes/titles/frames stay).

## Anti-goals (failure even if it "works")

- Punishing real life: a streak that breaks because a chore wasn't scheduled or a day had few tasks.
- Noise: notifications that nag more than once per trigger, or that can't be turned off per type.
- Clutter: more currencies or screens than a player can explain after one session.
- Losing existing user data on upgrade.

## Constraints

- Android minSdk 26, target/compile 36. Capsule = Android 16 Live Update (`ProgressStyle`, promoted ongoing,
  short critical text) with ongoing-notification fallback on 8–15. Existing plugin `tauri-plugin-capsule`.
- Offline, local-only data. No telemetry.
- The browser build (`vite preview`) must keep working with the same rules (used for design review and screenshots).
- CI on GitHub Actions; signing keystore only via repository secrets.

## Approaches considered

### Where the game rules live
- **A — Single engine in TypeScript (chosen).** Rules (resets, rewards, streak, recurrence, warp) live only in TS.
  Rust keeps: load/save of the JSON state file (atomic write + backup, as today), and the capsule/alarm plugin.
  Halves future work, removes drift between the Rust engine and the TS fallback engine. Cost: one-time removal of
  `src-tauri/src/engine.rs`, `catalog.rs`, most of `commands.rs`/`models.rs`; state migration in TS.
- B — Keep both engines. Rejected: every feature twice, guaranteed drift.

### AI integration
- **B — Hand-off to the user's Claude / ChatGPT app (chosen).** App builds a prompt, opens Claude or ChatGPT
  with it (prefilled URL when short enough, otherwise copied to clipboard + app opened), user pastes the reply
  back; app parses it, shows a preview, user accepts. Free with their existing subscription.
- A — User's own API key. Not chosen now (paid key separate from subscriptions).
- C — Hosted backend. Rejected: accounts and running cost.

## The design

### 1. Look and language (hybrid)
- Default theme "Night Ops": near-black blue-grey base, off-white text, one hot accent (signal amber/orange) for
  primary actions, rarity colours reserved for rewards (3★ blue, 4★ violet, 5★ gold) with glow.
- Display type: a condensed bold face for headings/numbers (bundled locally, OFL licence); Inter for body.
- Mission vocabulary: Today = **Contracts**; tasks = **Missions**; steps = **Objectives**; rewards = **Payout**;
  overdue todos = **Bounties**; projects = **Story** arcs. Claim = **Collect**.
- Existing unlockable themes remain; all themes get the new type and component styles. Default for new and
  existing users is Night Ops (existing users keep an explicitly equipped non-default theme).
- New app icon (vector source committed, platform icons generated with `tauri icon`).

### 2. Navigation
Five tabs: **Today · Week · Story · Shop · Profile** (Shop merges Warp + real-life rewards; Profile becomes stats,
identity, and settings).

### 3. Missions: kinds, repeats, slots
- Kinds: `daily` (repeating routine/chore), `weekly`, `story` (in a campaign), `side` (one-off todo).
- New `repeat` on daily missions: every day · specific weekdays · every N days (anchored to a start date) ·
  monthly on day D. Existing dailies migrate to "every day".
- New optional `slot`: Morning / Afternoon / Evening / Anytime. Today groups by slot.
- New optional `reminderTime` (HH:MM) per mission.
- Side missions with `dueDate` appear on Today on/after the due date. Overdue side missions show as **Bounties**
  with a +50% payout boost (so returning to them is rewarded, not shamed).
- Quick add: single-line input at the top of Today (title + Enter → Anytime daily-or-todo, chosen by a toggle);
  full editor for details.
- Undo: a 5-second "Undo" on the toast after completing/collecting.

### 4. Daily milestone (fair bar)
- Today's pool = daily missions scheduled today + side missions due today or overdue (+ any Bonus redemption).
- Progress % = completed pool activity points / total pool activity points × 100. Chests stay at
  20/40/60/80/100%. "Day Cleared" at 100% triggers a full-screen moment.
- Rest day (empty pool): shown as "Day Off", counts as cleared for the streak, no chests.
- Streak: a day counts if cleared (100%). Missed day consumes a shield; streak resets only when no shield is left.
  New players start with 2 shields; shield cap 3. Rules shown in a "How it works" sheet.

### 5. Payoff moments
- Complete → "MISSION PASSED" overlay (short, skippable, tap anywhere) with payout counting up.
- Chest collect → chest opens with rarity glow. Day cleared → "DAY CLEARED" with streak flame.
- Haptics on complete/collect (Android). Optional short synthesized sounds, off by default.
- Respect `prefers-reduced-motion`.

### 6. Currencies (clarified, not removed)
Header shows only Level/XP, Gems, Tickets. Dust and Season XP shown only on their screens. "Bonus Points"
renamed **Reserve** with a one-line explanation. All currencies listed in "How it works".

### 7. Notifications
Per-type toggles in Profile:
- **Daily capsule** (existing): chip text = remaining missions + time left, e.g. "2 left · 4h". Refreshed by an
  exact-ish alarm at daily reset (shows the new day's count) and restored after reboot.
- **Mission reminders**: one notification at each mission's `reminderTime` if not yet done.
- **End-of-day warning**: one notification N hours before reset (default 3h) if the day isn't cleared.
- **Focus capsule** (existing) unchanged in behaviour, restyled.
- The TS engine computes the schedule (next ~48h of reminders, next reset time, next day's mission count) and
  hands it to the plugin whenever state changes; Kotlin schedules with AlarmManager and re-schedules on
  `BOOT_COMPLETED`. Tapping a notification opens the app on Today.

### 8. AI assist (hand-off)
In a sheet reachable from Today (and from the mission editor):
- **Brain dump**: free text → prompt asking for missions as a fenced JSON block matching a documented schema
  (title, kind, repeat, slot, rarity, points, objectives, dueDate).
- **Break it down**: given a mission → objectives list.
- **Daily debrief**: today's stats → short recap in a mission-handler voice (display only).
- User picks Claude or ChatGPT. App opens the provider (prefilled URL if the prompt fits, else copies prompt and
  opens the app/site and says "Prompt copied — paste it"). User copies reply, taps "Paste reply"; app extracts the
  JSON, validates, shows a preview list with checkboxes, then imports.

### 9. Onboarding
First run: 3 short screens — name your operator, pick a starter pack (Student / Work / Home & Chores / Fitness /
Blank), enable notifications. Starter packs replace the current student-only seed.

### 10. Data and migration
- One state file as today. `schemaVersion` bumped; TS migration fills `repeat`, `slot`, `reminderTime`, shield
  defaults, and theme default. Existing files from the Rust engine load unchanged then migrate.
- Export/import JSON stays.

### 11. Release
- Version from git tag `vX.Y.Z` (written into `tauri.conf.json` and `package.json` in CI).
- On tag: build signed release APK (arm64) + AAB, publish to the GitHub Release for that tag.
- On push to main: build a debug APK as a workflow artifact only (no release).
- Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
  README documents creating them. Tag builds fail clearly if secrets are missing.
- README (features, install, build, release), PRIVACY.md (local-only, no data collected), CHANGELOG.

### 12. Fixes found in audit
- Week strip uses UTC (`toISOString`) → use local dates.

## Decided by the user
Hybrid look; GitHub release only; reminders; single TS engine; AI via the user's chat app (no keys).

## Calls made by the designer (check these)
Tab set and names; mission vocabulary; Night Ops as default theme; Bounty +50% boost; streak = 100% cleared,
start 2 / cap 3 shields; rest days count; header shows only 3 currencies; "Reserve" rename; starter packs;
end-of-day warning default 3h before reset; sounds off by default; arm64-only APK.
Weekly missions keep their current behaviour (no repeat rules/slots). Side missions without a due date live in
Story under "Side Jobs" and are not in Today's pool. Reminders use exact alarms only if the user grants
"Alarms & reminders" on Android 12+; otherwise inexact alarms (may arrive a few minutes late) — Profile offers the
permission.

## Left to the builder
Exact palette values and font choice (within the brief); animation details; component structure; test framework
(Vitest suggested) and coverage of engine rules; JSON schema wording for AI prompts; prefill URL length limit;
how CI injects signing config into the generated Gradle project; haptics mechanism.
