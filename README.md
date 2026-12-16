# Quests

Your routines, chores and to-dos, run like open-world missions with daily gacha-style rewards.
Android-first app built with Tauri 2 and React. It works offline, keeps everything on your device and has no account.

## What it does

| Area | What you get |
|---|---|
| **Today** | A daily contract: a progress bar that counts only what is scheduled today, five crates at 20/40/60/80/100%, one-tap **Mission Passed** payouts with a 5-second undo, and missions grouped by Morning / Afternoon / Evening / Anytime |
| **Missions** | Routines (every day, chosen weekdays, every N days, monthly), one-off jobs with due dates, weekly missions, and story arcs. Missions can have checklists, repetitions, a focus timer and a reminder time |
| **Bounties** | Overdue jobs come back as optional bounties that pay ×1.5. They never count against your day |
| **Streaks** | A streak grows only on days you clear 100%. Shields (start with 2, cap 3) cover a missed day. Days with nothing scheduled are rest days and never break the streak |
| **Week / Story** | Weekly operations bar, a 30-tier season pass, a routine roster, and story arcs that pay a completion bonus |
| **Shop** | Supply Drop draws (pity at 10 and 50), real-life rewards you set yourself, cosmetics (themes, titles, frames), Dust exchange |
| **Notifications** | Android 16 **Live Update capsule** (status-bar chip: "2 left · 4h"), plus a plain progress notification on Android 8–15. Per-mission reminders, an end-of-day warning, and a focus-timer capsule. Alarms are re-armed after a reboot |
| **AI hand-off** | Brain dump, mission breakdown and daily debrief. The app writes the prompt and opens it in your own Claude or ChatGPT app; you paste the reply back and preview it before importing. No API keys, and nothing is sent anywhere by Quests itself |

## Install

Download the latest APK from [Releases](../../releases) and open it on your phone (allow "install unknown apps" for your browser or file manager).
On first launch, allow notifications. For on-time reminders on Android 12+, tap **On-time reminders** in Profile → Notifications if it shows up.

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
src/engine/        all game rules as pure TypeScript functions (+ tests)
src/hooks/         useGame (state, rollover, overlays, notification sync), useFocusSession
src/components/    UI building blocks; src/views/ the five tabs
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
