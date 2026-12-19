# Phone test checklist

Everything below has only been built and checked in CI, never run on a phone. Install the latest APK, finish setup (allow notifications, **Live Updates** on Android 16, **Alarms & reminders**; **Display over other apps** only for the bubble), and tick each line. Note anything that fails with what you saw. Report problems from Settings → About → **Report a problem**.

## First week (do these first)

1. Day 1: update from 2.0 over the old install → your tasks and lists are all there; the pill is gone and the Live Update shows your day.
2. Day 1: **Live Update** and **Panel** below, with real tasks (one timed within the hour).
3. Day 1 evening: the Live Update at the evening check → **Plan** → plan tomorrow.
4. Days 2–7: use the Live Update for everything (lock screen included); tick its lines, **Plan tomorrow** and **Dial** as they come up.
5. Any day: **Floating bubble**, **Notes**, **Haunt** and **History**.
6. Any day: **About**, **Settings and permissions**, then the rest.

## Notes

- [ ] Notes tab → **+** → title and body; leave and come back → saved.
- [ ] `- [ ] Squats` lines show as checks; tap one → ticked, saved. A link opens the browser.
- [ ] Task editor → **Link a note** → tick a note → it shows under Notes in the editor with its checks; the task row shows a note icon.
- [ ] Notes list shows "Linked to 1 task"; the note page lists the task; tap → the task opens.
- [ ] Search in Notes finds a task by text in its linked note.
- [ ] Delete a note → **Undo** restores it and its links.
- [ ] Panel: open the task in the editor → Notes section; tick a check there → ticked in the app too. **Open in Quests** opens the app.
- [ ] Back gesture from a note opened in the editor → back to the editor, not out of the app.

## Haunt

- [ ] Editor of a task with no date or repeat → **Haunt me** switch; with a date or repeat it's hidden.
- [ ] Under 7 days old: no chip. Day 7 onward: chip "7 d" (orange), later red; the task shows under **Haunting** on Today and in the panel, and the Live Update shows it first with a ghost.
- [ ] **Nudge me daily** at a time → a reminder "Haunting · N days" at that time.
- [ ] Give the task a date → haunt turns off.

## History

- [ ] Settings → Keep finished tasks: Off, 30 days, 90 days, 1 year, Forever. Shortening it says how many will be removed.
- [ ] Settings → History: finished tasks by day, newest first; **Add again** makes a new undated task with the same title and list.
- [ ] Off → History says it's off; finished one-offs disappear at the next new day.

## About

- [ ] Settings → About shows the version. **What's new** opens the changelog; **Source code** opens the repo.
- [ ] **Report a problem** opens your email app to quests-support@dardery.work with the version, phone and Android version filled in.

## Plan tomorrow

- [ ] Evening check (default 21:00): "N left today · M on tomorrow" (or "Today's done", "nothing on tomorrow yet"), with **Plan** and **Move all to tomorrow**.
- [ ] **Plan** opens Quests on the Plan tomorrow sheet: Tomorrow (set times), Left from today (**Later** / **Tomorrow**), Haunting (**Tomorrow**); type "Gym 7am" → added for tomorrow at 07:00.
- [ ] Upcoming → **Plan tomorrow** opens the same sheet.

## Live Update

- [ ] Leave Quests → the Live Update is in the status bar (Android 16: a chip next to the clock) and on the lock screen.
- [ ] Android 16, Live Updates turned off for Quests in system settings → Settings shows **Allow Live Updates**; it opens the right page.
- [ ] Untimed tasks left: tick icon, "N left" chip, a bar with one segment per task (done first), **Done**, **Next**, **Add**.
- [ ] Timed task within the hour: clock icon, a countdown in the chip, a shrinking bar, **Done**, **Snooze 15 min**. At the time it flips to "late" in red with "5m late", then "30m late".
- [ ] Task overdue from an earlier day: red, "Overdue", **Done**, **Tomorrow**.
- [ ] **Done** ticks it; **Undo** is the first button for 5 s and works. **Snooze 15 min** moves the time ("Snoozed to 14:35"). **Tomorrow** moves it.
- [ ] **Next** cycles through the "Next" tasks; the subtext shows the next one.
- [ ] **Add** → type "Call mum 6pm" from the notification → added for today 18:00.
- [ ] Phone locked: the buttons work without unlocking.
- [ ] Day planner on: the bar runs from wake to bed with a dot per timed task; routines show "1/4" and **Step done**; wind-down shows a moon and a countdown to bed with **Plan**; asleep shows a moon with your alarm time.
- [ ] Haunted task first: ghost icon, "Haunting · N days".
- [ ] Evening check time: "N left today · M on tomorrow" with **Plan** and **Move all**.
- [ ] Everything done: "All done" with a tick; can be swiped away.
- [ ] Leave the phone for a few hours without opening Quests → the chip and text still match the time (the countdown starts on its own an hour before).
- [ ] Settings → Notifications → **Live Update** off → it's gone; on → back.

## Focus (2.2)

- [ ] Panel → long-press a task → **Focus 25 min** → the Live Update chip counts down from 25:00, a timer moves along the bar, **Pause**, **Done**, **Stop**.
- [ ] **Pause** → "Paused", chip stops; **Resume** carries on from the same time.
- [ ] Let it run out (set Focus length to 15 min, or use +5 then wait) → one alert "Time's up"; Live Update shows **Done / +5 min / Stop**.
- [ ] Task editor → Focus length set → **Start focus** → Today shows the focus card ticking; Pause, +5 min, Done and the stop square all work, and the Live Update matches.
- [ ] Routine: open the morning routine's editor → give Water 1 min and Stretch 2 min → at routine time the Live Update shows **Start 1 min** → it counts down → **Step done** → Stretch starts its 2 min on its own.

## Pickers (2.3.1)

- [ ] Settings → Day planner → tap Weekdays wake → a sheet with quick picks (06:00–07:30) and hour and minute wheels; scrolling clicks with a light buzz; Done saves, Cancel or swiping down keeps the old time.
- [ ] Every time and length looks the same: Morning brief, Plan tomorrow, End-of-day nudge, Wind down, Snooze, New day starts at, Keep finished, Status-bar chip, Lock screen, task Time, Nudge time, Focus length, Phone mode, routine step minutes, Quick add "Other…", Plan sheet times.
- [ ] A time saved as 07:03 (from an old backup) shows 07:03 and the minute wheel includes 03.
- [ ] Panel editor → Time → **Other…** → the native wheel sheet; Done sets it.

## Plan tomorrow (2.3.1)

- [ ] At your Plan tomorrow time, the Live Update shows Plan tomorrow → **Plan** opens the panel on Plan tomorrow (not the app).
- [ ] Tomorrow's tasks show a time chip → the wheel sets or clears ("No time") the time. Left from today: **Later** removes the date, **Tomorrow** moves it. Haunting: **Tomorrow**. Adding from the bar lands on tomorrow ("Gym 7am" → tomorrow 07:00).
- [ ] **Done** → back to Today; the Live Update moves on, the "Plan tomorrow" notification goes away, the card on Today is gone. Next evening it's back.
- [ ] Plan before the check time (open the Plan sheet in the app and close it) → no evening notification tonight.
- [ ] **Move all** also counts as planned. Back in Plan tomorrow returns to Today.
- [ ] Upcoming tab → **Plan tomorrow ›** opens it any time.

## Focus per task (2.3)

- [ ] Task editor → Focus → Length 45 min, Phone mode **Study** → if Do Not Disturb access is missing, "Let Quests turn on Do Not Disturb" opens the system page; allow it.
- [ ] **Start focus · 45 min** → the Study mode turns on (status bar icon; Settings → Modes shows "Study" on Android 15+), Today and the Live Update count down from 45:00.
- [ ] **Pause** → the mode turns off; **Resume** → on again. **Done**, **Stop** or time's up → off.
- [ ] Phone mode **Driving** → the system's driving-style mode turns on. **None** → nothing changes on the phone.
- [ ] A task with no focus set → long-press in the panel → **Focus 25 min**.
- [ ] Settings no longer has Focus length.

## Live Update steps through tasks (2.3)

- [ ] Three tasks today → the Live Update shows the first with "1 of 3" and **‹ Prev · Done · Next ›**. Next → "2 of 3"; Prev from the first → the last.
- [ ] **Done** → the next task shows, and **Undo** sits where Prev was for 5 seconds; Undo brings the task back.
- [ ] One task left → only **Done**. Nothing left → no buttons.
- [ ] Routine time → **Step done** (and **Start** for a timed step) only. Focus running → **Pause · Done · Stop**.

## Permissions group (2.3)

- [ ] Fresh install, notifications denied → Settings starts with **Permissions** listing Notifications; tap → asks → granted → the row goes, and the group disappears once nothing is missing.
- [ ] Turn on the bubble without "Display over other apps" → it appears under Permissions; Wake alarm on without full-screen access → **Full-screen alarm** appears.
- [ ] A task with a phone mode and no Do Not Disturb access → **Do Not Disturb** appears.

## Live Update options (2.2)

- [ ] Default (**When it matters**): with only untimed tasks, no chip next to the clock (still in the shade); a task within the hour brings the chip back.
- [ ] Settings → Status-bar chip → **Always** → chip "N left" all day.
- [ ] Lock screen → **Count only** → locked phone shows "Quests · 3 left today", details after unlocking. **Hidden** → nothing on the lock screen.
- [ ] **Calendar on the timeline** → asks for calendar access once → events show as grey blocks on the bar; a meeting within the hour shows a calendar icon and counts down. Deny access → the switch stays off with a message.
- [ ] Day bar: a sun moves along it, ☀ at the start, ☾ at the end. A task within the hour: a clock moves toward it.
- [ ] **Add** shows up to 3 quick picks (tasks you've finished most); tapping one adds it.
- [ ] Android 17: Settings shows **Style** → **Numbers** → big figures (Left, Done, Next); focus shows a big timer either way. Android 16 and older: no Style row.

## Panel (tap the Live Update)

- [ ] Tap the Live Update over any app → a full-width sheet slides up from the bottom with a handle, the app behind dims.
- [ ] Drag the handle or the header down → it follows your finger; past a third (or a flick) it closes, otherwise it springs back.
- [ ] Today / Upcoming / Lists tabs; the search icon in the header opens search (icon turns accent) and closes it.
- [ ] Tick off, subtasks, quick add with chips, **Details** editor saves; tapping Add brings the keyboard and the add bar sits right above it.
- [ ] Focus running → a card on top with a live countdown, **Pause/Resume**, **Done**, **Stop**.
- [ ] Long-press a task → a buzz and chips **Focus N min**, **Snooze 15 min**, **Tomorrow**, **Edit**; long-press again hides them.
- [ ] Disrupt today → "Out till" shows a time about two hours ahead, not 18:00.
- [ ] Tap outside or go back → it slides down and you're back in the app you were in.
- [ ] **Open in Quests** opens the app.
- [ ] Works the same when the phone is locked (after unlocking).

## Floating bubble (optional)

- [ ] Upgrade from 2.0 with the pill on → no pill; the Live Update shows; Settings → Floating bubble is off.
- [ ] Upgrade with the bubble on → the bubble stays.
- [ ] Settings → Notifications → **Floating bubble** on → asks for "Display over other apps" if needed → a ring with the count on the right edge.
- [ ] Drag it anywhere; it snaps to the nearest side and stays there after reopening.
- [ ] Tap opens the panel; closing returns to the bubble in the same place.
- [ ] Long-press hides it for the day; opening Quests brings it back.
- [ ] Reminder at a task's time drops it open with **Done / Snooze 1 h / Open**; locked → a notification instead.
- [ ] Full-screen video: hides. **Hide when all done**: finish everything → hides.
- [ ] Force-stop Quests (App info) → bubble returns within an hour, or after a reboot.

## Quick Settings tile

- [ ] Edit Quick Settings → add **Quests**; it shows "N left" (or "All done").
- [ ] Count updates after ticking a task off.
- [ ] Tap → shade closes, the panel opens (over the bubble's panel when the bubble is on).
- [ ] Tap while the phone is locked → asks to unlock first.

## Voice add

- [ ] Panel → mic → the phone's voice typing appears (the panel folds first).
- [ ] Say "Call mum tomorrow at 6pm" → task added for tomorrow 18:00, "Added" with Undo.
- [ ] Cancel the voice screen → nothing added.

## Share to Quests

- [ ] Share a web link from Chrome → **Add to Quests** → toast "Added to Quests"; task has the link in notes.
- [ ] Share a multi-line note → first line is the title, the rest in notes.
- [ ] Share text containing "tomorrow 9am" → dated and timed.
- [ ] With Quests never opened since install (clear data, open once, close) → share still adds the task when the app next opens.

## Brain dump (send and share back)

- [ ] Quick add → **Brain dump with AI**: buttons show only for installed apps (Claude, ChatGPT, Gemini), plus **Other app** and **Copy prompt**.
- [ ] **Claude** → Claude opens with the prompt typed in. Send it.
- [ ] Select the reply → Share → **Add to Quests** → toast "Added N tasks to Quests"; tasks appear with dates, repeats, lists and subtasks.
- [ ] Repeat with **ChatGPT** and **Gemini** (note which ones prefill the prompt and which only open).
- [ ] Copy a reply instead → back in Brain dump → **Paste** → the pick list appears → **Add N** adds them.
- [ ] Share plain chat text (not a task list) → added as one task, not broken.

## Claude skill

- [ ] Brain dump → **Claude skill** → save `quests-brain-dump.zip` (Files or Drive).
- [ ] In Claude (app or claude.ai): Settings → find **Skills** → upload the zip. Note the exact menu path and whether the phone app allows uploading.
- [ ] In a new Claude chat: "milk, gym mon wed, pay rent on the 1st" → reply is a JSON block ending "Share this reply → Add to Quests" → sharing it adds the tasks.
- [ ] **GPT / Gem text** → paste into a ChatGPT GPT and a Gemini Gem → same result.

## Morning brief and evening check

- [ ] Settings → set Morning brief to a time 2 minutes away → a notification: "Good morning", "N today · first: …". With the bubble on → it drops open with **See today**.
- [ ] Set Evening check 2 minutes away with tasks left → "N left today · …" with **Plan** and **Move all to tomorrow**.
- [ ] **Move all to tomorrow** moves today's open one-offs and overdue tasks; Undo restores them.
- [ ] With nothing left → "Today's done · …" with **Plan**.

## Settings and permissions

- [ ] **Permissions → Battery: Unrestricted** opens App info; set Battery to Unrestricted; the row disappears.
- [ ] Export backup → save to Drive; Restore → pick it → data returns.
- [ ] Light and dark theme: panel and bubble colours look right in both.

## Palettes

- [ ] Settings → General → tap each palette (Quests, Sage, Plum, Graphite, Dusk) in light and in dark → the app recolours at once; text stays easy to read.
- [ ] Android 12+: **Wallpaper** appears; pick it → colours match your wallpaper. Change the wallpaper, reopen Quests → colours update.
- [ ] Android 11 or older: no Wallpaper option.
- [ ] With the bubble on, change the palette → the bubble recolours on its next update without restarting.
- [ ] Live Update and reminder notifications use the palette's accent colour.

## Day planner

- [ ] Planner off (default): Today, reminders and the Live Update behave exactly as before; no Disrupt today button.
- [ ] Settings → Day planner → on → set wake and bed, weekend times; routines appear in Today (morning first, evening last).
- [ ] Wake alarm: set wake 2 min ahead, lock the phone → full-screen alarm over the lock screen with the chosen sound; volume ramps up; phone vibrates.
- [ ] Snooze → silent → rings again after the snooze length. Slide to dismiss → the Live Update leaves the moon and shows your morning (bubble on: drops open with "Good morning").
- [ ] Alarm sound picker: pick a ringtone → its name shows in Settings; the alarm uses it.
- [ ] Android 14+: turn off exact alarms for Quests → Settings shows the warning row; the alarm still rings (maybe a few minutes late).
- [ ] Android 14+: turn off full-screen notifications → warning row opens the system setting; the alarm still rings as a heads-up notification.
- [ ] Quiet at night: a reminder set inside sleep arrives at wake time as "From last night · …".
- [ ] Wind-down notice at bed − wind-down; the Live Update shows a moon and a countdown to bed.
- [ ] While asleep: the Live Update shows a moon with the alarm time. Bubble on: Settings → Day planner → Bubble while asleep → Hidden → no bubble at night.
- [ ] Morning routine: the Live Update shows "Morning routine", the step and "2/4"; **Step done** ticks it.
- [ ] Sleep warning: type "Call mum 23:30" in the app's quick add, in the task editor, and in the panel's quick add and editor → "During sleep (…)" → Move to morning sets wake + 30 min.
- [ ] Disrupt today (app): Slept in, Late night (+1/+2/+3 h, move tomorrow's alarm), Out all day (quiet until …), Off day → card shows; Undo restores.
- [ ] Disrupt today (panel): "Disrupt today ›" at the end of Today → each option → label with Undo.

## Dial

- [ ] Today shows the arc under the summary: hours labelled, timed tasks as dots in list colours, done ones filled, the next task named under the arc. Wait a minute → the now tick moves.
- [ ] Planner off: no sleep or routine bands; tasks and now still drawn.
- [ ] Two tasks at the same time → two dots, one inside the other, both tappable.
- [ ] Tap a dot → that task opens. Tap the arc elsewhere, or pull it down → **Your day** sheet.
- [ ] Your day: 00 at the top; sleep, wind-down, morning and evening bands; now hand; "Next 16:00 · …" and "N untimed" in the centre.
- [ ] Drag ☾ on a weekday → toast "Bed 23:15", Settings shows the weekday bed changed; on Friday or Saturday the weekend bed changes. Same for ☀ and wake.
- [ ] TalkBack: each dot reads "16:00 Pay rent, next"; handles are sliders (volume keys/arrows move 15 min).
- [ ] Light and dark, and two other palettes: bands and dots readable.
- [ ] Panel: the arc under the title, matching the app's; dots and the now tick in the right places.

## Setup

- [ ] Fresh install (or clear data) → Simple or Custom, plus "How Quests works".
- [ ] Simple: name → wake and bed (dial preview follows the times; planner and alarm switches) → palette (the whole setup recolours) → permissions → Start. Settings shows every choice; Chores, Routine and Personal exist with examples.
- [ ] Custom: lists and examples, routines (remove a step, add your own), alarm sound and snooze, Live Update and bubble, notifications, haptics and sounds all land in Settings.
- [ ] Wake 07:00 → Settings → "New day starts at" shows 05:00; wake 05:00 → 03:00.
- [ ] Planner off on the wake step → no routines, no alarm rows on permissions.
- [ ] Kill the app halfway through setup → reopen: setup starts again, nothing saved.
- [ ] Existing user (upgrade from 1.8.0, planner off): "New: Day planner" card on Today. **Not now** → gone, stays gone after restart. **Set up** → wake/bed, routines, alarm, permissions → Done: planner on, routines added, palette and lists unchanged.
- [ ] Existing user with the planner already on: no card.
