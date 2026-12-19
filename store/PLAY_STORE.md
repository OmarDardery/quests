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
Private, open-source to-dos in a Live Update. Works with Claude, ChatGPT, Gemini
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
Five palettes in light and dark, or your wallpaper's colours on Android 12 and later.

YOUR DAY AT A GLANCE
A dial shows your next few hours, every task a dot at its time. Tap it to see the whole day, sleep and routines included, and drag the sun or moon to move your wake and bed times.

DAY PLANNER
Tell Quests when you get up and go to bed. A real wake alarm, morning and evening routines, a gentle wind-down, and quiet nights: reminders wait until you're up. Slept in or out all day? Tap Disrupt today and the day adjusts.

YOUR DAY IN A LIVE UPDATE
What's next sits in the status bar and on your lock screen: a countdown to your next task, a timeline of your day with your calendar on it, and Prev, Done and Next to step through what's left, with Undo. Give a task a focus length and a phone mode (Do Not Disturb, Study, Work, Workout, Driving) and start it in one tap, or let your morning routine time each step. Tap the Live Update to see today over any app, add and edit without leaving what you're doing. Choose what your lock screen shows. Want it always in view? Turn on a floating bubble you can drag anywhere.

NOTES LINKED TO TASKS
Gym points to your exercises, lunch to your options, a payment to who and why. Checklists you tick right in the note.

HAUNT
Tasks with no deadline don't get lost: switch on Haunt and they climb your list the longer they wait.

MORNING BRIEF AND PLAN TOMORROW
At 8:00: "3 today · first: 09:00 Gym". At 21:00: what's left and what's on tomorrow, with one tap to plan it.

QUICK ADD THAT UNDERSTANDS YOU
Type "Gym every mon and thu at 7pm #routine" and the date, time, repeat and list are set for you. Or say it: voice add uses your phone's own voice typing.

EVERYWHERE ON YOUR PHONE
• Share any text or link to Quests to save it as a task
• Quick Settings tile with what's left today
• Reminders with Done and Snooze

BUILT FOR ROUTINES
Your own lists, repeats from daily to yearly (or every N weeks on chosen days), overdue tasks, subtasks, and an optional history of what you finished. No streaks, no scores.

Questions: quests-support@dardery.work
```

**Category:** Productivity. **Tags:** To-do list, Productivity, Planner.
**Contact email:** quests-support@dardery.work. **Website:** https://github.com/OmarDardery/quests

## 3. Graphics

| Asset | File |
|---|---|
| App icon 512×512 | `store/graphics/icon-512.png` |
| Feature graphic 1024×500 | `store/graphics/feature-1024x500.png` |
| Phone screenshots 1080×1920 | `store/screenshots/1-today.png` … `13-haunt.png` (upload in this order) |

Tip: add 1–2 screenshots of the Live Update (status bar and lock screen) and the share sheet taken on your phone; the web preview can't show them.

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
Quests can show an optional floating to-do bubble over other apps (with the user's permission to display over other apps). The user turns it on in Settings and sees it at all times: it shows how many tasks are left, opens today's list to tick off, add and edit tasks, and shows reminders. A foreground service keeps this user-visible overlay on screen while other apps are in use; it stops as soon as the user turns the bubble off. The same service briefly runs the today panel the user opens by tapping Quests' notification, and stops when the panel closes. No other foreground service type covers an always-visible overlay.
```
Video: record 20–30 s on your phone: Settings → turn on the floating bubble → go to another app → tap the bubble, tick a task → turn it off in Settings. Upload to YouTube as unlisted and paste the link.

### Foreground service: wake alarm (same form, add a second type)

Type: **System exempted** (`FOREGROUND_SERVICE_SYSTEM_EXEMPTED`), allowed for apps that hold exact-alarm permission and keep an alarm ringing.

Description:
```
When the user turns on the Day planner's wake alarm, Quests schedules it with AlarmManager.setAlarmClock. At wake time a short foreground service plays the user's chosen alarm sound, vibrates and shows the full-screen alarm until the user snoozes or dismisses it (it snoozes itself after 10 minutes). It runs only while the alarm is ringing.
```
Video: 15–20 s: Settings → Day planner → set wake a minute ahead → lock the phone → the alarm rings full-screen → Snooze → rings again → slide to dismiss. Unlisted YouTube link.

### Full-screen intent (Policy → App content → Full-screen intent)

Use case: **Alarm**. Quests uses a full-screen intent only for the Day planner's wake alarm, which the user sets. On Android 14+, if the permission is off, Settings → Day planner shows a row that opens the system setting.

### Other permissions

| Permission | Declaration needed? |
|---|---|
| Display over other apps | No form. The user grants it in Android settings |
| Exact alarms (`SCHEDULE_EXACT_ALARM`) | No form. The user grants it in Android settings. Without it the wake alarm still rings, a few minutes late; Settings says so |
| Wake lock (`WAKE_LOCK`) | No form. Keeps the phone awake while the alarm rings |
| Package visibility | Only the three AI apps are named (`<queries>`), no broad query: no form |
| Do Not Disturb access (`ACCESS_NOTIFICATION_POLICY`) | No form. The user grants it in Android settings, only if a task has a phone mode. Quests turns its own modes on and off during focus |
| Calendar (`READ_CALENDAR`) | No form (not a restricted permission). Asked only when the user turns on Calendar on the timeline. Data safety stays **No data collected**: events are read and used on the device only, never stored or sent |

## 5. Each release

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, and add a `CHANGELOG.md` entry.
2. Merge to `main`, run the release workflow, and download `quests-vX.Y.Z.aab` from the GitHub Release.
3. Play Console → Testing or Production → Create release → upload the `.aab` → paste the changelog entry as release notes.

### Release notes for 2.3.1 (500 max)
```
• One time picker everywhere: scroll wheels with quick picks
• Plan tomorrow in the panel, from the Live Update or the evening notification
• Plan tomorrow goes quiet once you've planned
```

### Release notes for 2.3.0 (500 max)
```
• Focus per task, with a phone mode: Do Not Disturb, Study, Work, Workout or Driving
• Live Update: step through tasks with Prev, Done and Next
• New panel: a bottom sheet you drag to close, focus on top, long-press a task for more
• Search in the panel's header
• Settings: missing permissions in one place, hidden when all set
```

### Release notes for 2.2.0 (500 max)
```
• Focus timer in the Live Update: pause, +5 min, done
• Timed routine steps that run one after another
• Your calendar on the timeline, with a countdown to meetings
• Status-bar chip only when it matters, or always
• Lock screen: everything, the count, or nothing
• Android 17: big numbers for the always-on display
• Quick picks under Add
```

### Release notes for 2.1.0 (500 max)
```
• Your day in a Live Update: countdown, timeline and a changing icon
• Done, Snooze, Tomorrow, Add and Undo, from the lock screen too
• Tap it for today over any app
• The floating pill is gone; a floating bubble is optional
```

### Release notes for 1.9.0 (500 max)
```
• New setup: Simple (a minute) or Custom (every choice)
• Live previews: your palette and your day on the dial
• Already using Quests? Turn on the Day planner from Today
```

### Release notes for 2.0.0 (500 max)
```
• Notes: link a note to any task (exercises, lunch options, who to pay)
• Haunt: undated tasks climb your list the longer they wait
• Plan tomorrow from the evening check
• History is now a setting: 30 days to forever, or off
• Streaks and scores removed
• Fixes for the dial, back gesture and small screens
```

### Release notes for 1.8.0 (500 max)
```
• New dial on Today: your next few hours at a glance
• Tap it for your whole day: sleep, routines and every timed task
• Drag the sun or moon to move today's wake or bed time
• The floating island shows the dial too
```

### Release notes for 1.7.0 (500 max)
```
• Day planner (optional): wake and bed times, weekends too
• A real wake alarm with snooze and a gentle ramp
• Morning and evening routines, step by step on the island
• Quiet nights: reminders wait until you're up
• Disrupt today: slept in, late night, out or off, streak safe
```

### Release notes for 1.5.0 (500 max)
```
• Brain dump with Claude, ChatGPT or Gemini: send in one tap, share the reply back, every task is added
• Morning brief and evening check, with "Move to tomorrow"
• Voice add, share to Quests, Quick Settings tile
• New edge-bubble style for the floating island
```
