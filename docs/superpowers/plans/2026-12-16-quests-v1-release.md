# Quests v1.0 Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Quests v1.0: one TS rules engine, routines/chores/todos with repeats, fair daily milestone, one-tap
"Mission Passed" payouts, background reminders + capsules, AI hand-off, Night Ops design, signed GitHub release.

**Architecture:** All game rules move to pure TS functions in `src/engine/` (`(state, now, …) => result`), tested
with Vitest. Rust keeps only atomic JSON load/save and the capsule plugin. The engine also computes a notification
schedule which the plugin hands to Android `AlarmManager` (re-armed on boot).

**Tech Stack:** Tauri 2, React 19, TypeScript, Vite, Vitest, Kotlin (Android plugin), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-16-quests-v1-release-design.md`

## Global Constraints

- minSdk 26, compile/target 36; capsule = `ProgressStyle` + promoted ongoing on API 36, plain progress below.
- Offline, local-only; no telemetry; no network calls except opening Claude/ChatGPT via the system browser/app.
- Browser preview (`bun run build && vite preview`) runs the same engine with `localStorage`.
- One tap completes and pays out a mission; chests require a tap to open.
- Daily chest thresholds 20/40/60/80/100 (percent). Bounty payout ×1.5. Shields start 2, cap 3.
- End-of-day warning default 3h before reset. Sounds off by default. Haptics on by default.
- Signing only via secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`.
- Commit messages end with the session attribution lines.

## Review Focus

1. Old state files (Rust-written `state.json`, browser `quests_planner_v2`) must load and migrate without loss.
2. App not opened for several days: each missed scheduled day consumes a shield; rest days don't; streak resets only
   when shields run out.
3. Reset-hour boundary: a mission completed at 01:00 with reset 04:00 belongs to the previous cycle day.
4. Monthly repeat on day 31 in a 30-day month / February fires on the month's last day.
5. Pasted AI replies with prose around the JSON, trailing commas, or unknown fields still import valid missions
   and skip invalid ones.

---

## File Structure

```
src/engine/
  dates.ts        cycle-day math (local time, reset hour), week key, next reset instant
  schedule.ts     RepeatRule evaluation: isScheduledOn(quest, day)
  progress.ts     today's pool, percent, remaining; chest unlocks
  rewards.ts      applyBundle (XP/level/season), payout calc incl. bounty boost
  rollover.ts     daily/weekly reset incl. multi-day streak/shield logic
  actions.ts      all user actions (complete, step, sub-objective, chests, check-in, season, warp, shop, CRUD)
  catalog.ts      cosmetics catalog (moved from fallbackEngine.ts)
  seed.ts         starter packs + initial state
  migrate.ts      any older shape -> schemaVersion 3
  notifications.ts buildSchedule(state, now) -> NotificationSchedule
  ai.ts           prompt builders + reply parser
  *.test.ts       Vitest beside each module
src/lib/persist.ts   loadRaw/saveRaw (Tauri invoke or localStorage)
src/lib/bridge.ts    capsuleApi only (+ syncSchedule, haptics, openExternal)
src/hooks/useGame.ts replaces useQuestsStore.ts
src/styles/          tokens.css (Night Ops + existing themes), base.css, components.css
src/components/, src/views/   restyled/rebuilt per Task 6–8
src-tauri/src/       lib.rs + storage.rs (raw load/save) only
plugin: Schedule.kt, AlarmReceiver.kt, BootReceiver.kt (new); CapsulePlugin.kt, builder, manifest (modified)
```

### Task 1: Engine foundations (types, dates, schedule, migrate, seed)

**Files:** Create `src/engine/{dates,schedule,migrate,seed,catalog}.ts` + tests; Modify `src/types/quests.ts`;
Add `vitest` devDependency and `"test": "vitest run"` script.

**Interfaces — Produces:**
- Types: `Slot = "morning"|"afternoon"|"evening"|"anytime"`;
  `RepeatRule = {type:"daily"} | {type:"weekdays";days:number[]} /*0=Mon..6=Sun*/ | {type:"interval";every:number;anchor:string} | {type:"monthly";day:number}`.
  `Quest` gains `repeat: RepeatRule|null`, `slot: Slot`, `reminderTime: string|null` ("HH:MM").
  `AppSettings` gains `remindersEnabled`, `eodWarningEnabled`, `eodWarningHours`, `soundsEnabled`,
  `hapticsEnabled`, `onboarded`. `AppState` drops `dailyActivityPoints`, gains `dailyReservePercent: number`;
  `schemaVersion: 3`.
- `cycleDay(now: Date, resetHour: number): string` (local YYYY-MM-DD), `addDays(day: string, n: number): string`,
  `weekKey(now: Date, resetHour: number, weekday: number): string`, `nextResetAt(now: Date, resetHour: number): Date`,
  `dayOfWeekMon0(day: string): number`.
- `isScheduledOn(q: Quest, day: string): boolean` (non-daily kinds → false).
- `migrate(raw: unknown, now: Date): AppState` (throws on non-object).
- `StarterPack = "student"|"work"|"home"|"fitness"|"blank"`; `createInitialState(now: Date, pack: StarterPack, name: string): AppState`.

- [ ] **Step 1: Write failing tests** — `dates.test.ts`: `cycleDay(new Date(2026,11,16,1,0), 4) === "2026-12-15"`;
  `cycleDay(new Date(2026,11,16,4,0), 4) === "2026-12-16"`; `nextResetAt` at 23:00 with reset 4 → next day 04:00.
  `schedule.test.ts`: weekdays `[0,2,4]` true on 2026-12-14 (Mon), false on 2026-12-15; interval every 3 anchor
  2026-12-01 true on 12-04, false on 12-05, false before anchor; monthly day 31 true on 2026-11-30 and 2027-02-28.
  `migrate.test.ts`: v1 fixture (current seed shape with `dailyActivityPoints: 60`) → dailies get
  `repeat {type:"daily"}`, `slot "anytime"`, `reminderTime null`, settings defaults filled, `schemaVersion 3`,
  `equippedTheme "clean-light"` → `"night-ops"`, other equipped theme kept; quests/campaigns/currencies unchanged.
- [ ] **Step 2:** `bun run test` → FAIL (modules missing).
- [ ] **Step 3:** Implement. Seeds: each pack 4–6 dailies across slots with realistic repeats (e.g. Home: "Dishes"
  daily evening, "Laundry" weekdays [2,5], "Water plants" interval 3, "Pay bills" monthly 1), 1–2 weeklies, one
  campaign with 2 story missions, the 3 existing IRL rewards. New state: shards 180, tickets 3, shields 2,
  theme `night-ops`, unlocked `theme-night-ops`.
- [ ] **Step 4:** `bun run test` → PASS. **Step 5:** commit.

### Task 2: Progress, rewards, rollover, actions

**Files:** Create `src/engine/{progress,rewards,rollover,actions}.ts` + tests.

**Interfaces — Consumes:** Task 1. **Produces:**
- `todayPool(state, now): Quest[]` (dailies scheduled today + side missions with dueDate ≤ today not completed
  before today); `dailyProgress(state, now): {earned:number; total:number; percent:number; remaining:number; restDay:boolean}`
  (percent = min(100, round(earned/total×100) + dailyReservePercent); restDay when total = 0).
- `isBounty(q, now, resetHour): boolean` (side, dueDate < today, not completed).
- `applyBundle(state, bundle: RewardBundle): void` (rules ported from `fallbackEngine.applyBundle`).
- `applyRollover(state, now): boolean` — iterates each day from `lastDailyCycle` to today: cleared (percent 100) or
  rest day → streak+1 (rest day: no +1, no break); missed → shield−1 if any else streak=0. Resets daily progress
  fields for quests scheduled; weekly reset as before; history entry per day with `activityPoints = percent`.
- `ActionResult = {state: AppState; rewards: RewardBundle|null; events: GameEvent[]}`;
  `GameEvent = "mission-passed"|"day-cleared"|"level-up"|"chest-ready"`.
- Actions (all `(state, now, …args) => ActionResult`, never mutate input — `structuredClone` first):
  `completeMission(id)`, `stepMission(id, delta)`, `toggleObjective(questId, subId)`, `claimChest(isWeekly, threshold)`,
  `claimAllChests()`, `redeemReserve()`, `claimCheckIn()`, `claimSeasonTier(level)`, `claimCampaignBonus(id)`,
  `upsertQuest(payload)`, `deleteQuest(id)`, `upsertCampaign(p)`, `deleteCampaign(id)`, `upsertIrlReward(p)`,
  `deleteIrlReward(id)`, `redeemIrlReward(id)`, `convertShardsToTickets(n)`, `performWarp(n, rng: () => number)`
  (returns `results` too), `equipCosmetic(id)`, `buyDustItem(sku)`, `completeFocusSession(questId|null, minutes)`,
  `updateSettings(settings, name|null)`, `quickAdd(title, kind: "daily"|"side")`.
  Errors thrown as `Error` with player-facing text.

- [ ] **Step 1: Failing tests** — `completeMission` on a daily: `completedAt` and `claimedAt` set, shards += shardReward,
  events contain `"mission-passed"`; completing the last pool mission adds `"day-cleared"`. Bounty side mission pays
  `Math.round(shardReward*1.5)`. `stepMission` reaching target completes+pays once; stepping down after complete is
  refused. `dailyProgress` with dailies 40+20 pts and the 40 done → percent 67. Chest 60 claimable at 67, 80 not.
  Rollover: cleared yesterday → streak+1; 3 missed scheduled days with 2 shields → streak 0, shields 0; a rest day
  between → streak unchanged. Completion at 01:00 (reset 4) counts toward previous day. `performWarp` with
  `rng = () => 0.001` yields rarity 5 and resets pity.
- [ ] **Step 2:** FAIL. **Step 3:** implement (port reward numbers from `fallbackEngine.ts`; weekly points still add
  `activityPoints` to `weeklyActivityPoints` capped 500). **Step 4:** PASS. **Step 5:** commit.

### Task 3: Persistence swap (Rust slimmed) and `useGame` hook

**Files:** Create `src/lib/persist.ts`, `src/hooks/useGame.ts`; Modify `src/lib/bridge.ts`, `src-tauri/src/{lib,storage}.rs`;
Delete `src-tauri/src/{engine,catalog,commands,models}.rs`, `src/lib/fallbackEngine.ts`, `src/hooks/useQuestsStore.ts`;
remove unused Rust deps (rand, chrono if unused).

**Interfaces — Produces:**
- Rust commands `load_state_raw() -> Option<String>`, `save_state_raw(json: String) -> Result<(), String>` (atomic
  tmp+rename+backup as today; load falls back to backup).
- `persist.loadRaw(): Promise<string|null>`, `persist.saveRaw(json: string): Promise<void>`; browser key `quests_v3`,
  falls back to reading `quests_planner_v2`.
- `useGame()` returns `{state, now, progress, catalog, capsuleStatus, burst, events, toast, undo, act, …}` where
  `act(fn: (s, now) => ActionResult)` runs action, persists, queues overlays, sets 5-second undo snapshot;
  rollover runs on load, on resume (`visibilitychange`) and on a 60 s timer.

- [ ] **Step 1:** `cargo check` in `src-tauri` passes after slimming (Linux desktop build deps permitting; else
  `cargo check -p tauri-plugin-capsule` and document). **Step 2:** `bun run build` passes. **Step 3:** browser
  smoke: old `quests_planner_v2` value in localStorage loads and shows migrated missions (Playwright script).
  **Step 4:** commit.

### Task 4: Notification schedule + Android plugin (reminders, EOD warning, reset refresh, boot)

**Files:** Create `src/engine/notifications.ts` + test; Kotlin `ScheduleStore.kt`, `AlarmReceiver.kt`,
`BootReceiver.kt`; Modify `CapsulePlugin.kt`, `CapsuleNotificationBuilder.kt`, plugin `AndroidManifest.xml`,
`build.rs`, `src/{lib,commands,models,mobile,desktop}.rs`, permissions toml (autogenerated by build), `bridge.ts`.

**Interfaces — Produces:**
- `NotificationSchedule = {capsule: DailyCapsule|null; reminders: {id:string; atMillis:number; title:string; body:string}[]; eodWarning: {atMillis:number; title:string; body:string}|null; resetAtMillis:number; nextDayCapsule: DailyCapsule|null}`;
  `DailyCapsule = {percent:number; remaining:number; total:number; chipText:string; title:string; body:string; streakDays:number; nextChestPercent:number|null}`.
- `buildSchedule(state, now): NotificationSchedule` — reminders for not-done pool missions with `reminderTime`
  today/tomorrow within 48 h (respect `remindersEnabled`); EOD warning at `reset − eodWarningHours` if not cleared
  and enabled; `chipText` like `"2 left · 4h"`, `"CLEARED"` when 100, `"DAY OFF"` on rest day.
- Plugin command `sync_schedule(args: NotificationSchedule)` (replaces `update_daily_activity_capsule` /
  `clear_daily_activity_capsule`, capsule null = clear); `get_capsule_status` adds `exactAlarmsAllowed`;
  `open_exact_alarm_settings`. Kotlin persists schedule JSON in SharedPreferences, (re)arms alarms with
  `setExactAndAllowWhileIdle` when `canScheduleExactAlarms()` else `setAndAllowWhileIdle`; reset alarm posts
  `nextDayCapsule`; `BOOT_COMPLETED` + `MY_PACKAGE_REPLACED` re-arm and re-post capsule. Reminder notifications on a
  new channel `quests_reminders` (default importance), tapping opens app.
- Manifest adds `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM`, `VIBRATE`.

- [ ] **Step 1:** failing `notifications.test.ts`: reminder at 18:00 for undone mission present, absent when done or
  `remindersEnabled=false`; EOD at reset−3h; chipText `"2 left · 4h"` at 00:00 with reset 04:00 and 2 remaining.
- [ ] **Step 2–3:** implement TS; wire `useGame` to call `capsuleApi.syncSchedule` on every state change (debounced
  500 ms). Kotlin/Rust as above. **Step 4:** tests PASS; `cargo check -p tauri-plugin-capsule`. Kotlin compile is
  verified in CI (Task 9). **Step 5:** commit.

### Task 5: Night Ops design system

**Files:** Rewrite `src/styles/tokens.css`, replace `layout.css`/`App.css` with `base.css` + `components.css`;
add `@fontsource/oswald` (display) and `@fontsource-variable/inter`; Modify `src/main.tsx` imports.

**Decisions:** Night Ops palette — bg `#0b0d12`, surface `#13161d`, elevated `#1a1e27`, border `#262b36`, text
`#eef1f6`/`#9aa3b2`/`#5d6676`, signal accent `#ff8a1f` (ink `#120800`), success `#3ddc84`, danger `#ff4d5e`,
rarity 3/4/5 `#4da3ff`/`#b07cff`/`#ffc53d`. Display type Oswald 600 uppercase with 0.04em tracking for headings and
big numbers; Inter body; tabular numerals. Radius 14 cards / 10 controls; hairline borders; subtle grain/scanline
on hero card only. Existing themes keep their ids and get dark/light token sets consistent with the new
components. Motion tokens; `prefers-reduced-motion` disables overlays' animation.

- [ ] Step 1: implement tokens/base/components. Step 2: `bun run build` passes. Step 3: commit.

### Task 6: Today screen, mission card, quick add, editor

**Files:** Rewrite `src/views/DailiesView.tsx` → `src/views/TodayView.tsx`, `src/components/QuestCard.tsx` →
`MissionCard.tsx`, `QuestEditorModal.tsx` → `MissionEditor.tsx`; Create `QuickAdd.tsx`, `DayHero.tsx`.

**Behaviour:** Hero: "CONTRACT · <weekday date>", big percent, segmented bar with 5 chest nodes, "<n> left · resets
in <h>", streak flame + shields, Reserve button. Week strip (local dates). Sections by slot (Morning / Afternoon /
Evening / Anytime) showing today's pool; Bounties section first when any. Completed missions collapse to a "Done
(n)" group. Card: rarity rail, title, objectives inline, payout chips, primary **Done** (or −/+ stepper), focus
button, long-press/edit icon. Editor: kind, title, notes, repeat picker (Every day / Weekdays chips / Every N days /
Monthly day), slot, reminder time, due date (side), rarity, points, steps, objectives, focus minutes, campaign.

- [ ] Steps: build, Playwright screenshot of Today (seed "home"), check visually, commit.

### Task 7: Payoff overlays, haptics, sound, onboarding

**Files:** Create `MissionPassedOverlay.tsx`, `DayClearedOverlay.tsx`, `ChestOpenOverlay.tsx`,
`src/lib/feedback.ts` (`haptic(kind)`, `sound(kind)` via WebAudio, gated by settings), `OnboardingFlow.tsx`;
Delete `RewardBurstModal.tsx`.

**Behaviour:** Event queue from `useGame` plays overlays in order: mission-passed (1.6 s, tap to skip, payout
count-up) → day-cleared (manual dismiss) → level-up chip. Chest open shows rarity glow by tier (I–II blue, III–IV
violet, Grand gold). Undo toast "Mission passed · Undo". Onboarding: 3 steps (name, starter pack, notifications) shown
when `settings.onboarded=false` and no prior state.

- [ ] Steps: build, screenshots of each overlay, commit.

### Task 8: Week, Story, Shop, Profile, AI sheet, nav, header

**Files:** Rewrite `WeekliesView.tsx`→`WeekView.tsx`, `CampaignsView.tsx`→`StoryView.tsx` (adds "Side Jobs" list),
`WarpShopView.tsx`→`ShopView.tsx` (tabs: Draw / Rewards / Cosmetics / Exchange), `CommanderView.tsx`→`ProfileView.tsx`
(identity card, stats, check-in, notifications section with permission + exact-alarm rows and per-type toggles,
preferences, backup, "How it works" sheet); `BottomNav.tsx`, `CommanderHeader.tsx` (Level/XP, Gems, Tickets only),
restyle `FocusOverlay`, `FocusMiniBar`, `WarpRevealOverlay`, `CampaignEditorModal`, `IrlRewardModal`.
Create `src/components/AiAssistSheet.tsx`, `src/engine/ai.ts` + test.

**Interfaces (ai.ts):** `buildBrainDumpPrompt(text: string, today: string): string`,
`buildBreakdownPrompt(q: Quest): string`, `buildDebriefPrompt(state, now): string`,
`parseMissionsReply(reply: string): {missions: UpsertQuestPayload[]; skipped: number}`,
`parseObjectivesReply(reply: string): string[]`, `providerUrl(p: "claude"|"chatgpt", prompt: string): string|null`
(`https://claude.ai/new?q=` / `https://chatgpt.com/?q=`, null when encoded length > 1800 → copy + open base URL).

- [ ] Step 1: failing `ai.test.ts` — reply with prose + ```json fence + trailing comma parses; item missing title
  skipped (`skipped: 1`); unknown repeat type → `{type:"daily"}`; rarity clamped 3–5; `providerUrl` long prompt → null.
- [ ] Step 2–4: implement, PASS, build, screenshots of all tabs + AI sheet, commit.

### Task 9: Icon, release pipeline, docs

**Files:** Create `assets/icon.svg`, regenerate `src-tauri/icons/*` via `bunx tauri icon`; Rewrite
`.github/workflows/android-release.yml`; Create `scripts/ci/configure-android.py`; Rewrite `README.md`; Create
`PRIVACY.md`, `CHANGELOG.md`; bump version to `1.0.0` in `package.json`, `tauri.conf.json`, `Cargo.toml`.

**Pipeline:** jobs on push to main/claude branches, tags `v*`, and dispatch. Steps as today plus: `bun run test`;
`configure-android.py` sets SDK levels and, when keystore secrets exist, adds a `release` signingConfig reading
`keystore.properties`. Tag: version from tag → `tauri.conf.json`; `tauri android build --apk --aab --target aarch64`
(release); fail with a clear message if secrets missing; publish APK + AAB to the tag's GitHub Release. Non-tag:
debug APK uploaded as workflow artifact only.

- [ ] Steps: `python3 -m py_compile`; `actionlint` if available; push branch; dispatch workflow on the branch via
  `gh api` and confirm the Android build (Kotlin compile) succeeds; fix until green; commit.

### Task 10: Final verification

- [ ] `bun run test`, `bun run build`, `cargo check` (plugin + app where possible), CI green on branch.
- [ ] Playwright screenshot pass at 400×860 for: onboarding, Today (empty / partial / cleared / rest day), editor,
  overlays, Week, Story, Shop, Profile, AI sheet. Review each for alignment, contrast, truncation.
- [ ] Update spec status; push.
