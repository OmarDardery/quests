# Quests To-do Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strip the reward layer, rename to tasks/projects (schema v4), apply Omar's branding, add a 6-screen walkthrough.

**Architecture:** Same shape as v1.0: pure TS engine in `src/engine/` (Vitest), `useGame` hook, React views,
Rust storage + Kotlin capsule plugin unchanged except colours and the capsule payload.

**Tech Stack:** Tauri 2, React 19, TypeScript, Vite, Vitest, Kotlin.

**Spec:** `docs/superpowers/specs/2026-12-18-quests-todo-rebrand-design.md`

## Global Constraints
- Brand tokens verbatim from the design system (page #F7F2E8/#0B1724, surface #FFFCF6/#112940, beige #EEE5D3/#1B3350,
  panel #112940/#1B3350, panel-dot #2A4566/#2E4A6B, on-panel #F4EEE1, on-panel-muted #D3C8B2, ink #112940/#F4EEE1,
  muted #4B5A69/#D3C8B2, line #DED3BE/#263F57, accent #285DCB/#8EB8FF, on-accent #FFFCF6/#0B1724,
  success #2F6B3A/#8FD18F, warning #8A5A00/#F2C66B, error #CE2029/#FF6B6B, error-fill #CE2029, on-error #FFFFFF).
- Fonts bundled offline: Newsreader, Geist, Geist Mono. Radii 6/12/24/pill. No shadows, gradients, emoji, exclamation marks.
- Weights light/normal/heavy = 10/20/40. Shields start 2, cap 3, +1 per 7 consecutive cleared days.
- Tests run with TZ=America/Los_Angeles. Commit messages end with the session attribution lines.

## Review Focus
1. v1/v2/v3 saves (incl. Rust state.json) migrate to v4 keeping tasks, completion day, streak, shields, settings.
2. Multi-day absence still consumes shields correctly; the 7-day shield award doesn't fire on shield-covered days.
3. Undated to-dos never block 100%; overdue to-dos never count.
4. Weekly tasks reset at the weekly boundary only.
5. Capsule payload change matches the Kotlin parser (no `nextChestPercent`).

---

### Task 1: Engine v4
**Files:** Modify `src/types/quests.ts`, `src/engine/{seed,migrate,progress,rollover,actions,notifications,ai,index}.ts` and
their tests; delete `rewards.ts`, `catalog.ts`.
**Produces:** `Task{id,title,notes,kind:"routine"|"todo"|"weekly",projectId,weight:1|2|3,targetCount,currentCount,
checklist:{id,title,done}[],focusMinutes,dueDate,repeat,slot,reminderTime,completedDay,completedAt,createdAt}`,
`Project{id,title,notes,archived,createdAt}`, `Profile{name,streakDays,bestStreak,streakShields,totalDone,totalFocusMinutes}`,
`AppSettings` + `theme:"system"|"light"|"dark"`, `AppState{schemaVersion:4,profile,settings,lastDailyCycle,lastWeeklyCycle,tasks,projects,history}`.
Actions return `{state, events: ("done"|"day-cleared")[]}`: `completeTask, stepTask, toggleChecklist, upsertTask,
quickAdd(title,"today"|"routine"), deleteTask, upsertProject, deleteProject, completeFocusSession, updateSettings`.
- [ ] Tests first: migrate v1/v3→v4 (fields kept, currency gone); shield award on 7th cleared day, capped at 3;
  undated to-do excluded from pool; weekly reset; actions have no reward fields. Run → FAIL. Implement. Run → PASS. Commit.

### Task 2: Brand foundation
**Files:** `src/styles/tokens.css`, `base.css`, `components.css` (rewrite), `src/main.tsx` fonts, `index.html`,
`assets/icon.svg` + icons, Kotlin `CapsuleNotificationBuilder.kt` colours + `ScheduleStore.kt` payload.
- [ ] `bun run build` passes after Task 3; icon reviewed visually; commit with Task 3.

### Task 3: UI
**Files:** `useGame.ts`, `App.tsx`, `TabBar`, `TopBar`, `TodayHeader`, `TaskCard`, `TaskEditor`, `ProjectEditor`,
`QuickAdd`, `Focus`, `AiAssistSheet`, `Walkthrough` (6 screens + permissions), views `Today/Upcoming/Projects/Settings`;
delete Overlays, ShopView, WeekView, StoryView, ProfileView, DayHero, WeekStrip, Editors, OnboardingFlow.
- [ ] tsc + build; Playwright walkthrough + every tab, light and dark; legacy-save smoke; commit.

### Task 4: Docs, CI, APK
- [ ] README/CHANGELOG/PRIVACY reworded; push; CI green; download APK artifact and deliver.
