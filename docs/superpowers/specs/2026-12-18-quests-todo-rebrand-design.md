# Quests — plain to-do app, Omar's branding, guided onboarding

Date: 2026-12-18 · Status: approved ("Keep streak, remove all rewards, go ahead")

## Intent
Quests becomes a regular to-do / routine app for people who like a gaming feel, built around Android's
Live Update capsule. No reward layer. New users get a walkthrough of how the app and its notifications work.
The look follows Omar El-Dardery's design system (artifact cc84c4d4…): cream + navy, Blueprint blue.

## Goals
- Remove every reward: XP/levels, gems/tickets/dust, crates, Reserve, check-in, season pass, Shop (draws,
  cosmetics, real-life rewards), payouts, and all celebration pop-ups (Mission Passed, Day Cleared, level-up,
  crate/draw reveals).
- Keep: daily progress %, streak + shields, repeats, slots, reminders, end-of-day warning, capsule, focus
  timer + capsule, checklists, repetitions, AI hand-off, backup/restore, undo.
- Onboarding walkthrough (6 screens), replayable from Settings.
- Apply the brand: tokens, fonts, pill buttons, 1px borders, no shadows/gradients, one navy panel per screen.

## Non-goals / anti-goals
- No new features beyond the walkthrough. No accounts, no network.
- Anti-goal: anything that reads as loot, currency or a slot machine.
- Anti-goal: losing a user's tasks or streak when upgrading.

## Approaches
1. Hide reward UI, keep the engine — fast, but dead state and dead code stay; rejected.
2. **Slim schema v4 + rename to tasks/projects (chosen)** — engine and UI say what the app is; one migration.
3. New app from scratch — loses the tested rollover/notification engine; rejected.

## Decisions
- Words: missions → tasks, story arcs → projects, "contract" → Today. Kinds: `routine` (repeats),
  `todo` (one-off, optional due date), `weekly` (once per week).
- Today's % counts routines scheduled today + to-dos due today, weighted light/normal/heavy = 10/20/40.
  Overdue to-dos show at the top in warning colour, not counted. Undated to-dos live in Upcoming → "No date".
  Weekly tasks show on Today under "This week", not counted.
- Streak grows only on 100% days. Shields start 2, cap 3, one earned per 7 consecutive cleared days; a
  missed day uses one. Days with nothing scheduled are rest days.
- Completing: one tap, check fills blue, row strikes through, haptic tick, 5 s Undo bar. Nothing else.
- Tabs: Today · Upcoming (next 7 days + No date) · Projects · Settings (stats, notifications, theme
  System/Light/Dark, day reset, data, privacy, How it works).
- Brand: light (cream) default, dark (navy), or follow system. Newsreader for screen titles and the big %,
  Geist body, Geist Mono uppercase labels/counters (the HUD feel). The navy dot-grid panel is the Today header.
  Blue = tappable; red (#CE2029) only for delete/errors; overdue uses `warning`.
- Capsule/notification accent becomes Blueprint blue. App icon: navy square, cream check, blue dot.
- Migration: v1–v3 saves → v4 keep tasks, projects (from campaigns), streak, shields, settings, history;
  currency, cosmetics, chests, rewards are dropped.

## Left to the builder
Exact layouts, walkthrough illustrations (built in CSS, no images), copy within the brand voice
(plain, concrete, no exclamation marks, no emoji).
