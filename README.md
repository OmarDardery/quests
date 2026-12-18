# Quests

A to-do and routine app with a live counter in your status bar.
Android-first app built with Tauri 2 and React. It works offline, keeps everything on your device and has no account.

## What it does

| Area | What you get |
|---|---|
| **Today** | A percentage that counts only what is due today, tasks grouped by Morning / Afternoon / Evening / Anytime, one-tap done with a 5-second undo. Overdue to-dos are shown but never counted |
| **Tasks** | To-dos (once, optional due date), routines (every day, chosen weekdays, every N days, monthly) and weekly tasks. Tasks can have a checklist, a repeat count, a weight, a focus timer and a reminder time |
| **Upcoming** | The next seven days, later to-dos, and to-dos with no date |
| **Projects** | Group to-dos under a project with its own progress bar |
| **Streak** | Grows only on days you reach 100%. Shields (start with 2, cap 3, +1 every 7 cleared days) cover a missed day. Days with nothing scheduled never break it |
| **Notifications** | Android 16 **Live Update** (status-bar chip: "2 left · 4h"), plus a plain progress notification on Android 8–15. Per-task reminders, an end-of-day warning and a focus-timer countdown. Alarms are re-armed after a reboot |
| **AI hand-off** | Brain dump, task breakdown and day review. The app writes the prompt and opens it in your own Claude or ChatGPT app; you paste the reply back and preview it before importing. No API keys, and nothing is sent anywhere by Quests itself |
| **Walkthrough** | Explains the app and its notifications on first launch; replay it from Settings → How it works |

## Install

Download the latest APK from [Releases](../../releases) and open it on your phone (allow "install unknown apps" for your browser or file manager).
On first launch, allow notifications. For on-time reminders on Android 12+, allow **Alarms & reminders** when the walkthrough asks, or later in Settings → Notifications.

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
src/hooks/         useApp (state, rollover, theme, notification sync), useFocusSession
src/components/    UI building blocks; src/views/ the four tabs
src-tauri/         Rust shell: atomic JSON save/load only
src-tauri/plugins/tauri-plugin-capsule/   Kotlin: capsule, reminders, AlarmManager, boot receiver
```

## Releasing

CI (`.github/workflows/android-release.yml`) runs the tests and builds a debug APK on every push to `main` or `claude/**`.
Pushing a tag `vX.Y.Z` builds a **signed** release APK + AAB with that version and publishes them to a GitHub Release.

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
