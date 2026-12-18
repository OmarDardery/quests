# Google Play kit

Lead with what makes Quests different: **private** (no account, no data collected), **open source** (GPL-3.0) and **works with your AI** (Claude, ChatGPT, Gemini). Never name competitors in the listing.

Everything Play Console asks for, ready to paste. Upload the `.aab` from the GitHub Release (Actions → **Android build & release** → Run workflow on `main`, tick **release**).

## 1. One-time setup (only you can do these)

1. [Play Console](https://play.google.com/console) → **Create app**: name `Quests`, App, Free, accept the declarations.
2. **Play App Signing:** keep Google-managed signing (the default). Your existing keystore becomes the **upload key**; keep using it for every release.
3. **Privacy policy:** paste `https://github.com/OmarDardery/quests/blob/main/PRIVACY.md` (Policy → App content → Privacy policy).
4. **Testing before production:** new personal developer accounts must run a **closed test with at least 12 testers for 14 days** before production access opens. Make a Google Group or an email list of testers, release to Closed testing, then apply for production in the Dashboard.

## 2. Store listing

**App name** (30 max)
```
Quests: To-do & Routines
```

**Short description** (80 max)
```
Private, open-source to-dos over every app. Works with Claude, ChatGPT, Gemini.
```

**Full description**
```
Your to-do list, private and always one glance away.

PRIVATE BY DESIGN
No account, no ads, no analytics, no servers. Your tasks never leave your phone. Back up to a file you keep anywhere (Google Drive, Files, your computer), and Android's own backup brings it back on a new phone.

OPEN SOURCE AND FREE
Every feature, free, with no tiers or limits. Quests is open source under GPL-3.0, so anyone can check exactly what it does: github.com/OmarDardery/quests

WORKS WITH YOUR AI
Write everything on your mind, send it to Claude, ChatGPT or Gemini with one tap, and share the reply back. Every task arrives with dates, repeats, lists and steps. Set it up once and you can brain dump right inside your AI app. No API keys, and Quests never sends anything itself.

YOUR COLOURS
Five palettes in light and dark, or your wallpaper's colours on Android 12 and later. The floating island follows along.

FLOATING ISLAND
A small pill under the status bar shows what's next: "in 25 min · Call mum". Swipe right to finish, left for the next task, tap to open today's list, add and edit anything without leaving the app you're in. Prefer something smaller? Switch to an edge bubble you can drag anywhere.

MORNING BRIEF AND EVENING CHECK
At 8:00: "3 today · first: 09:00 Gym". At 21:00: what's left, with one tap to move it to tomorrow.

QUICK ADD THAT UNDERSTANDS YOU
Type "Gym every mon and thu at 7pm #routine" and the date, time, repeat and list are set for you. Or say it: voice add uses your phone's own voice typing.

EVERYWHERE ON YOUR PHONE
• Share any text or link to Quests to save it as a task
• Quick Settings tile with what's left today
• Status-bar counter with Done and Next (Live Update on Android 16)
• Reminders with Done and Snooze

BUILT FOR ROUTINES
Your own lists, repeats from daily to yearly (or every N weeks on chosen days), overdue tasks, subtasks, and a streak with shields for the days life happens.

Questions: quests-support@dardery.work
```

**Category:** Productivity. **Tags:** To-do list, Productivity, Planner.
**Contact email:** quests-support@dardery.work. **Website:** https://github.com/OmarDardery/quests

## 3. Graphics

| Asset | File |
|---|---|
| App icon 512×512 | `store/graphics/icon-512.png` |
| Feature graphic 1024×500 | `store/graphics/feature-1024x500.png` |
| Phone screenshots 1080×1920 | `store/screenshots/1-today.png` … `8-palettes.png` (upload in this order) |

Tip: add 1–2 screenshots of the floating island and the share sheet taken on your phone; the web preview can't show them.

## 4. App content (Policy → App content)

| Form | Answer |
|---|---|
| Privacy policy | https://github.com/OmarDardery/quests/blob/main/PRIVACY.md |
| Ads | No ads |
| App access | All functionality is available without special access |
| Content rating (IARC) | Category: Utility, Productivity, Communication or Other. Answer **No** to every content question → rated Everyone / PEGI 3 |
| Target audience | 13 and over (not designed for children) |
| News app | No |
| Data safety | **No data collected, no data shared.** Data isn't encrypted in transit because none is sent. Users can't request deletion because nothing is stored off the device (uninstalling deletes it) |
| Government / financial / health apps | No |
| Advertising ID | No |

### Foreground service permission (Policy → App content → Foreground service permissions)

Type: **Special use** (`FOREGROUND_SERVICE_SPECIAL_USE`)

Description:
```
Quests shows a floating to-do "island" over other apps (with the user's permission to display over other apps). The user turns it on in Settings and sees it at all times: it shows the next task, lets them tick tasks off, add and edit tasks, and shows reminders. A foreground service is needed to keep this user-visible overlay on screen while other apps are in use; it stops as soon as the user turns the island off. No other foreground service type covers an always-visible overlay.
```
Video: record 20–30 s on your phone: Settings → turn on the floating island → go to another app → tap the island, tick a task → turn it off in Settings. Upload to YouTube as unlisted and paste the link.

### Other permissions

| Permission | Declaration needed? |
|---|---|
| Display over other apps | No form. The user grants it in Android settings |
| Exact alarms (`SCHEDULE_EXACT_ALARM`) | No form. The user grants it in Android settings |
| Package visibility | Only the three AI apps are named (`<queries>`), no broad query: no form |

## 5. Each release

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, and add a `CHANGELOG.md` entry.
2. Merge to `main`, run the release workflow, and download `quests-vX.Y.Z.aab` from the GitHub Release.
3. Play Console → Testing or Production → Create release → upload the `.aab` → paste the changelog entry as release notes.

### Release notes for 1.5.0 (500 max)
```
• Brain dump with Claude, ChatGPT or Gemini: send in one tap, share the reply back, every task is added
• Morning brief and evening check, with "Move to tomorrow"
• Voice add, share to Quests, Quick Settings tile
• New edge-bubble style for the floating island
```
