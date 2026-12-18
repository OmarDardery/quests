# Quests: quick, Apple-like to-do app with an actionable capsule

## Goal
A simple to-do app you rarely open. The status-bar capsule shows what is due today and has
buttons for the quick stuff. The app is only for managing tasks: adding, editing, organising.
Apple-like look: calm, premium, with smooth animation and real haptics.

## Critique of the current build (v1.0.0 rebrand)

| # | Problem | Why it works against the goal |
|---|---|---|
| 1 | Three fixed task kinds (To-do / Routine / Weekly) | People think in their own categories (Chores, Study, Work). The kinds are app jargon to learn |
| 2 | Repeat options are limited (daily, weekdays, every N days, monthly) | No "every 2 weeks on Tue/Thu", no yearly, no every N months. Other to-do apps all offer "Every [N] [day/week/month/year]" |
| 3 | Projects and kinds overlap | Two ways to group the same thing |
| 4 | Too many fields per task: weight, slot, times-to-do, focus minutes, checklist, project, reminder | Adding a task feels like filling in a form. Quick capture should be one line |
| 5 | The capsule is read-only | You must open the app to tick anything off, which defeats "get out of the user's hair" |
| 6 | The capsule goes stale if the app is not opened | Next-day content is computed once; after a day without opening it shows nothing useful |
| 7 | Haptics use `navigator.vibrate` | A buzz, not the crisp click of the system haptic engine |
| 8 | Little motion | Ticks snap, rows jump, sheets have no physics, screens don't transition |
| 9 | Editorial look (serif titles, cream, dot grid, mono labels) | Reads as a magazine, not as a premium system app |
| 10 | Focus timer, AI buttons and a big stats panel on Today | Each is fine alone; together they push the actual list down |
| 11 | Native capsule action events use `listen` | Plugin events from Kotlin are delivered to `addPluginListener`, so focus buttons in the notification may never reach the app |

## What changes

**Data**
- User-defined **lists** (name, colour, icon) replace kinds and projects. Starter lists: Chores, Routine, Study, Work, Personal, all editable.
- Every task: title, notes, list, optional date, optional time (also the reminder), optional repeat, optional subtasks.
- **Repeat:** Never / Daily / Weekdays / Weekends / Weekly / Every 2 weeks / Monthly / Yearly / Custom: Every [N] [days | weeks | months | years], with weekday picks for weeks.
- Dropped: weight, time-of-day slot, times-to-do, focus timer. Today's percentage is done / due.
- Kept: streak and shields, reset hour, overdue shown but not counted, backups, migration of old saves.

**Quick capture**
- One text field, add-and-keep-typing. Light natural language: "tomorrow", "fri", "at 7pm", "every day", "every 2 weeks", "#chores".

**Capsule (Android notification / Live Update)**
- Shows the next task, "3 left", and a segmented bar with one segment per task in its list colour.
- Buttons: **Done** (ticks the shown task), **Next** (shows the following one), **Add** (type a task inline, from the shade).
- Reminders get **Done** and **Snooze 1 h**.
- Works for 7 days without opening the app: the app sends a 7-day agenda; Android keeps a queue of what you did and the app applies it on next open.

**Feel**
- Apple-like system look: grouped inset lists, large titles, system font (Inter on Android), light grey / true black, one accent blue, list colours.
- Floating tab bar (Today, Upcoming, Lists) with a separate round + button.
- Spring physics for sheets (drag to dismiss), animated checkmarks, rows that settle into "Done", pushed list pages.
- Native haptics through Android's haptic engine: tick on selection, confirm on done, reject on delete.

## Approaches considered

1. **Keep Tauri, move every out-of-app surface to native Kotlin** (chosen). The capsule, buttons, queue, alarms and haptics are already native code in the plugin; the WebView only draws screens you open to manage tasks, and CSS plus a spring library gets close to Apple's feel.
2. **Rewrite in Kotlin and Jetpack Compose.** The most native feel and fastest cold start, but it means rewriting and re-testing the engine, migration and every screen. It doesn't add anything to the capsule that approach 1 can't do. Worth revisiting only if WebView start-up feels slow on a real phone.
3. **Tauri only, with no native logic.** It can't act on notification buttons while the app is closed, so it fails the main goal.

## Calls made without asking
- The Apple-like look replaces the cream/navy brand look; brand blue survives only as a possible accent token.
- The focus timer and AI hand-off are removed from the main screens. AI brain dump stays as "Paste a list" in the add sheet.
- Old weekly tasks migrate to "Every week" on the week-start day. Old weights, slots and counts are dropped.
