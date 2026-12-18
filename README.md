# Quests

A to-do and routine app with a live counter in your status bar.
Android-first app built with Tauri 2 and React. It works offline, keeps everything on your device and has no account.

## What it does

| Area | What you get |
|---|---|
| **Floating island** | The app, over every app. The pill shows "3 left · Dishes": swipe right to finish it, left for the next, up to hide for an hour, long-press to hide for the day. Tap it for today (overdue, subtasks, undo), quick add with live chips, and a full task editor (date, time, repeat, list, subtasks, delete). Tabs for Upcoming, Lists and Search. Reminders drop the island open with Done and Snooze; the pill counts down to the next timed task; it hides in full-screen apps. Morning brief and evening check ("Move to tomorrow"), voice add, and an optional edge-bubble style. Share text or links to Quests from any app; a Quick Settings tile shows what's left. Runs the app's own engine, so it works for days with the app closed. Needs "Display over other apps" |
| **Status-bar capsule** | What's left today, next to the clock (Android 16 Live Update; a plain notification on 8–15). **Done** ticks off the task shown, **Next** skips to another, **Add** lets you type a new task. Works for 7 days without opening the app |
| **Reminders** | At a task's time, with **Done** and **Snooze 1 h**, plus an optional end-of-day nudge if tasks are still open. Exact alarms, re-armed after a reboot |
| **Lists** | Your own lists (Chores, Routine, Study… any name, colour and icon). Smart lists: Today, Scheduled, All, Repeating |
| **Repeats** | Daily, weekdays, weekends, weekly, monthly, yearly, or custom: every N days / weeks (on chosen weekdays) / months / years |
| **Quick add** | One line: `Gym every mon and thu at 7pm #routine`. Dates, times, repeats and lists are picked up as you type |
| **Today** | Overdue, open and completed tasks with a progress ring. Swipe right to complete, left to delete, undo for 5 seconds |
| **Upcoming** | The next 14 days, later tasks and tasks with no date |
| **Streak** | Grows on days you finish everything. Shields (2 to start, 3 at most, +1 every 7 days) cover a missed day |
| **Feel** | Apple-style layout in the cream (light) and navy (dark) brand, Newsreader + Geist type, spring animations, native Android haptics |
| **Brain dump** | Write everything down and send it to Claude, ChatGPT or Gemini with the prompt typed in. Share the reply back (Share → Add to Quests) and every task is added. A Claude skill and GPT/Gem instructions let you brain dump right in the AI app. No API keys; Quests sends nothing itself |

## Install

Google Play (once published), or the APK from [Releases](../../releases).

## Develop

```bash
bun install
bun run dev          # browser preview (state in localStorage)
bun run test         # engine tests (Vitest, run in America/Los_Angeles to catch UTC bugs)
bun run build        # type-check + production web build
bun run tauri android dev   # on a device/emulator (needs Android SDK 36 + NDK)
```

Project layout:

```
src/engine/        all app rules as pure TypeScript functions (+ tests)
src/hooks/         useApp (state, rollover, theme, notification sync, notification queue)
src/components/    UI building blocks; src/views/ Today, Upcoming, Lists, list page, Settings
src-tauri/         Rust shell: atomic JSON save/load only
src/island/         the engine bundled into the Android island (JavaScriptSandbox)
src-tauri/plugins/tauri-plugin-capsule/   Kotlin: island, capsule, reminders, share target, tile, alarms
store/             Google Play listing, graphics and form answers
```

## Releasing

CI (`.github/workflows/android-release.yml`) runs the tests and builds a debug APK on every push to `main` or `claude/**`, and checks that native code is 16 KB-page aligned (required by Google Play).
Actions → **Android build & release** → Run workflow on `main` with **release** ticked builds the **signed** APK + AAB for the version in `tauri.conf.json` and publishes a GitHub Release. Upload the `.aab` to Google Play; see [store/PLAY_STORE.md](store/PLAY_STORE.md).

Release builds need these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Create a keystore once with
`keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias quests`
and keep it safe: every future update must be signed with the same key.

## Privacy

See [PRIVACY.md](PRIVACY.md). Short version: no accounts, no analytics, no network calls.
