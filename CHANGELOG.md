# Changelog

## 2.3.1 — 2026-12-19

- **One picker for every time and length.** Times and lengths are pills like `07:00` or `30 min`. Tap one for a sheet with scroll wheels (hours, and minutes every 5) that click into place, quick picks that fit (wake 06:00–07:30, bed 22:00–23:30…) and Done. The long dropdowns and Android's clock dialog are gone, in Settings, the Day planner, setup, the task editor, Quick add and Plan tomorrow. A saved odd minute like 07:03 stays as it is.
- **Plan tomorrow in the panel.** The Live Update's **Plan** button and the evening notification open it over whatever app you're in: tomorrow's tasks with a time to set, what's left today with **Later** or **Tomorrow**, haunted tasks, and an add bar that puts new tasks on tomorrow. From your Plan tomorrow time a card on Today leads to it, and Upcoming has a **Plan tomorrow** button. The panel's editor uses the same time wheel.
- **Plan tomorrow goes quiet once you've planned.** Tapping Done in the panel, closing the Plan sheet in the app or **Move all** ends it for the night: the Live Update moves on, the evening notification is taken away (or never comes if you planned early), and the card on Today disappears. It's back the next evening.

## 2.3.0 — 2026-12-19

- **Focus per task.** In a task's editor, give it a focus length (10–120 min) and a **phone mode**: Do Not Disturb, Study, Work, Workout or Driving. Starting focus turns the mode on; Done, Stop, Pause or time's up turns it off. Quests adds its own modes (on Android 15+ you'll find them in Settings → Modes) and needs Do Not Disturb access once. **Start focus** is in the editor and in the panel. The Focus length setting is gone: each task has its own, 25 min if unset.
- **The Live Update is a big reminder you step through.** ‹ **Prev**, **Done** and **Next** › move through what's left, with "2 of 5" so you know where you are; **Undo** takes Prev's place for 5 seconds after Done. Routines show **Step done** (and **Start** for a timed step); a running focus shows **Pause**, **Done** and **Stop**. Snooze, Tomorrow, Focus and Add moved to the panel.
- **A new panel.** Tapping the Live Update opens a full-width sheet from the bottom: drag the handle or the header down to close, up to most of the screen tall, and the add bar stays above the keyboard. Search is an icon in the header. The running focus sits on top with its countdown, Pause, Done and Stop. **Long-press a task** for Focus, Snooze 15 min, Tomorrow and Edit. Disrupt today's "Out till" uses a real time.
- **Permissions in one place.** Settings shows a **Permissions** group at the top listing only what's missing for what you've turned on (notifications, Live Updates, alarms, full-screen alarm, Do Not Disturb, calendar, bubble, battery). When everything's allowed, it's gone.

## 2.2.0 — 2026-12-19

- **Focus sessions.** Tap **Focus** in the Live Update or a task's editor: the chip counts down 25:00 (or the length you pick in Settings), a timer moves along the bar, with **Pause**, **+5 min** and **Done**. When time's up you get an alert and "Time's up" with **Done**, **+5 min** or **Stop**. Today shows the session as a card too.
- **Timed routine steps.** Give a routine step a length in its editor ("Shower · 5 min"). **Start** runs it in the Live Update, and ticking a step starts the next timed one.
- **Calendar on the timeline** (optional, Settings → Live Update). Today's events appear as grey blocks on the day bar, and the chip counts down to a meeting within the hour. Events are read on your phone each time and never saved.
- **Chip when it matters.** By default the status-bar chip shows for countdowns, late tasks, routines, wind-down, focus and meetings; the rest of the day it's a quiet notification. Choose **Always** to keep it.
- **Lock screen privacy:** show everything, just "3 left today", or nothing until you unlock.
- **Android 17:** pick **Numbers** for big, glanceable figures (left, done, next, or the focus timer) that read well on the always-on display. Focus uses it automatically.
- A sun now travels along the day bar from ☀ to ☾; a clock moves toward a task that's due.
- **Quick picks** under **Add**: the tasks you finish most often, one tap away.

## 2.1.0 — 2026-12-19

- **The Live Update is now the main way to see your day.** It sits in the status bar and on the lock screen, with no window over your apps. Its icon and chip change with your day: a countdown to the next timed task ("12 min"), "Overdue" or "30m late" in red, "2/4" through a routine, a moon with your alarm time at night, a ghost for a haunted task, and a tick when you're done.
- **A timeline bar** across your waking day, with a dot for each timed task (one segment per task without the Day planner). "Next" lists the following tasks; **Next** cycles through them.
- **Smart buttons** that fit the moment: **Done**, **Snooze 15 min**, **Tomorrow**, **Step done** for routines, **Plan** and **Move all** in the evening, **Add** to type a task, and **Undo** for 5 seconds after each one. They work from the lock screen.
- **Tap the Live Update** for today over whatever app you're in: tick tasks, add, edit, Upcoming, Lists and Search. Tap outside it or go back to close.
- **The floating pill is gone.** The edge bubble stays as an option (off by default) in Settings → Notifications → **Floating bubble**. If you used the pill, Quests switches you to the Live Update; bubble users keep their bubble.
- Android 16: if Live Updates are turned off for Quests, Settings shows **Allow Live Updates**.

## 2.0.1 — 2026-12-19

- Fixed: after swiping the pill up (or long-pressing it), the island could stay hidden for hours, and restarting the app didn't help. Opening Quests now brings it back straight away, and "hide for an hour" really ends after an hour, even if the phone was asleep. A short message says how to get it back.

## 2.0.0 — 2026-12-19

- **Notes.** A new Notes tab. Write anything (a gym routine, lunch options, who to pay and why) and link it to tasks. Lines starting `- [ ]` become tappable checks and links open in your browser. Linked notes show in the task editor and on the floating island, and search finds tasks by their notes.
- **Haunt.** Turn on **Haunt me** for a task with no date. From day 7 it moves up your Today list and the island, and its chip goes from orange to red the longer it waits. Optional daily nudge at a time you pick.
- **History** is a setting: keep finished tasks for 30 days, 90 days, a year, forever, or not at all. Settings → History lists them by day, with **Add again**.
- **Plan tomorrow.** The evening check (on by default at 21:00) now says what's left today and what's already on tomorrow. Tap **Plan** to move leftovers, add tomorrow's tasks and set their times. Also in Upcoming.
- **No more streaks.** Streaks, shields and scores are gone. Quests is for running your day, not keeping score.
- Fixes: dial dots line up with the clock; the back gesture no longer leaves the app after quick add; setup fits small screens.
- **About** in Settings: version, what's new, report a problem (with your phone and Android version filled in), source code.
- Tidy-up: unused code removed, smaller and faster saves.

## 1.9.0 — 2026-12-19

- **New setup.** First run starts with **Simple** (name, wake and bed, palette, permissions: about a minute) or **Custom** (also your lists, routines, alarm, island, notifications, haptics and sounds). Every choice can be changed later in Settings.
- The palette step recolours the whole setup as you pick, and the wake and bed step draws your day on the dial.
- A new day now starts 2 hours before you wake (between 03:00 and 05:00) when the Day planner is on. Custom lets you pick it.
- **Already using Quests?** A one-time card on Today offers the Day planner. **Set up** walks you through wake and bed, routines and the alarm; **Not now** hides it for good. Nothing changes until you choose.

## 1.8.0 — 2026-12-19

- **Dial.** Today now shows your next few hours as an arc: two hours back, four ahead, with each timed task as a dot in its list's colour (filled when done) and the next one named underneath. It updates every minute.
- Tap the arc, or pull it down, for **Your day**: a 24-hour dial with sleep, wind-down and routines shaded, a "now" hand, and how many tasks have no time. Tap any dot to open that task.
- With the Day planner on, drag ☀ or ☾ on the dial to change today's wake or bed time (weekday or weekend times, in 15-minute steps).
- The floating island's panel shows the same arc under its title.

## 1.7.0 — 2026-12-18

- **Day planner** (optional, off until you turn it on in Settings → Day planner). Set when you get up and go to bed, with different times for weekends.
- **Wake alarm.** A real alarm on your wake time: full-screen over the lock screen, your choice of sound, snooze (5, 9, 10 or 15 min), vibration and a gentle volume ramp. It rings even in quiet hours. Dismiss it and the island shows your day.
- **Morning and evening routines.** One task each with steps you edit (Water, Stretch, Shower, Plan the day…). The island shows "Morning routine · 2 of 4" with the current step; swipe right to tick it.
- **Wind-down.** A reminder before bed, and a calm moon on the island. While you sleep the island dims to a small moon with your alarm time, or hides if you prefer.
- **Quiet at night.** Reminders that fall while you sleep move to your wake time ("From last night · …").
- **Sleep warnings.** Pick a time during your sleep and Quests says so, with **Move to morning**. In the app, quick add, the editor and the island.
- **Disrupt today.** Slept in, Late night, Out all day or Off day: the day adjusts (alarm, reminders, repeats) and your streak is safe. Undo any time that day.

## 1.6.0 — 2026-12-18

- **Palettes.** Settings → General → pick Quests, Sage, Plum, Graphite or Dusk, each in light and dark. On Android 12 and later, **Wallpaper** uses your phone's wallpaper colours.
- The floating island and notifications follow your palette.
- Every palette is checked for readable text; if your wallpaper's colours would be hard to read, Quests uses its own colours instead.

## 1.5.0 — 2026-12-18

- **New Brain dump.** Write everything down, then tap **Claude**, **ChatGPT** or **Gemini** (whichever you have installed) and the app opens with the prompt already typed in. When it replies, select the reply → Share → **Add to Quests** and every task is added, with dates, times, repeats, lists and subtasks. Pasting the reply into Brain dump still works, with a list to pick from.
- **Set up once (optional):** save the **Claude skill**, or copy the instructions for a ChatGPT GPT or a Gemini Gem. Then you can brain dump right in the AI app and share the reply to Quests.
- Removed: the old claude.ai / chatgpt.com links and "Break down with AI" in the task editor.
- **Keep the island running** now opens App info, where you set Battery to Unrestricted.
- Ready for Google Play: 16 KB memory-page support, one less special permission, and a new privacy policy.

## 1.4.0 — 2026-12-18

- **Morning brief** (08:00 by default): the island drops open with "3 today · first: 09:00 Gym · 1 overdue" and **See today**. Falls back to a notification.
- **Evening check** (21:00 by default): "2 left today" with **Move to tomorrow** (moves today's open one-off tasks and overdue ones to tomorrow, with undo) and **See today**. Skipped when nothing is left. Set both times, or turn them off, in Settings → Notifications.
- **Voice add:** a mic button in the island's quick add opens your phone's voice typing; "Call mum tomorrow 6pm" becomes a task with its date and time. Quests itself doesn't record and needs no microphone permission.
- **Share to Quests:** share text or a link from any app and pick **Add to Quests**. The first line becomes the task (quick-add words work); long text and links go into its notes.
- **Quick Settings tile:** "Quests · 3 left". Tap it to open the island's panel, or the app when the island is off.
- **Edge bubble:** a new island style (Settings → Notifications → Island style). A small ring on the screen edge you can drag anywhere; tap to open, long-press to hide for the day.

## 1.3.0 — 2026-12-18

- **Tabs in the island:** Today, Upcoming (the next 7 days and tasks with no date), Lists (open any list) and Search (titles, notes and lists). Edit or tick off from any of them.
- **Reminders in the island.** When a reminder is due, the island drops open with the task and **Done**, **Snooze 1 h** and **Open**, then folds back after 12 seconds and keeps that task on the pill for half an hour. The end-of-day nudge works the same way. If the island can't show (screen locked, app open, island hidden for the day, full-screen app), you get the notification as before. Turn it off in Settings → Notifications.
- **Live countdown on the pill:** "in 25 min · Call mum", "Now", "15 min late", updated every minute.
- **Auto-hide:** the island steps aside in full-screen apps (videos, games), and can hide once everything is done (Settings → Notifications).

## 1.2.0 — 2026-12-18

- **The whole app in the floating island.** The island now runs the app's own engine, so everything it does follows the same rules as the app, even when the app is closed for days.
  - **Edit any task from the island:** title, notes, date (Today, Tomorrow, Weekend, Next week, none), time (presets plus ±15 min / ±1 h), repeat, list and subtasks. Delete with two taps.
  - **Quick add with live chips:** type "Call mum tomorrow 6pm #home" and see the date, time, repeat and list it picked up; **Details** opens the full editor.
  - **Overdue tasks, subtasks and repeat labels** in the island's list; tick subtasks off in place.
  - **Pill gestures:** swipe right to finish the task shown, left for the next one, down to open, up to hide for an hour; long-press still hides it for the day.
  - **Undo** for 5 seconds after finishing, adding, editing or deleting.
- **Stays running.** A new "Keep the island running" step asks Android not to pause Quests in the background, an hourly check brings the island back if the system stopped it, and it returns after a restart, an update or a time-zone change.
- The app takes the island's changes when you open it; nothing is lost if you never do.
- On phones whose system WebView can't run the engine, the island keeps the 1.1 behaviour (tick off and add for today).

## 1.1.0 — 2026-12-18

- **Floating island.** A pill under the status bar, drawn over every app, shows what's left today. Tap it and it springs open into today's list: tick tasks off, add a task, or open the app. Long-press to hide it for the day. Works with the app closed and syncs when you open it. Turn it off in Settings → Notifications.
- **Backups to Google.** Your tasks are included in Android's own backup to your Google account, so they come back when you reinstall or move to a new phone.
- **Save to Drive.** Settings → Export backup opens the share sheet, so you can save the file to Drive, Files or anywhere. Restore can open that file directly.
- **New app icon:** a checklist.

## 1.0.0 — 2026-12-18

First release.

- **Lists you define** (Chores, Routine, Study, anything) with a colour and icon, replacing fixed task kinds and projects.
- **Repeat anything:** daily, weekdays, weekends, weekly, monthly, yearly, or every N days / weeks on chosen weekdays / months / years.
- **Quick add in one line:** "Laundry every sat at 10am #chores".
- **A capsule with buttons.** Done, Next and Add work from the notification; reminders have Done and Snooze 1 h. The capsule stays correct for 7 days even if the app is never opened.
- **Apple-style layout in the cream/navy brand:** grouped lists, large Newsreader titles, a floating tab bar, spring animations, swipe actions and native haptics.
- **Streak and shields.** The streak grows on days you finish everything; shields (2 to start, 3 at most, one more every 7 days) cover a missed day.
- **AI hand-off** to your Claude or ChatGPT app for brain dumps and task breakdowns.
- **Walkthrough** with a live capsule demo, starter lists and permissions; replay from Settings.
- **Backup export and restore.** Saves from earlier builds are migrated automatically.
- Removed: focus timer, task weights, time-of-day slots, repeat counts and the day review.
- **Signed release builds** published to GitHub Releases.
