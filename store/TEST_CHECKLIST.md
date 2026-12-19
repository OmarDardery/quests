# Phone test checklist

Everything below has only been built and checked in CI, never run on a phone. Install the latest APK, finish setup (allow notifications, **Display over other apps**, **Alarms & reminders**), and tick each line. Note anything that fails with what you saw. Report problems from Settings → About → **Report a problem**.

## First week (do these first)

1. Day 1: update from 1.9.0 over the old install → your tasks and lists are all there; no streak anywhere.
2. Day 1: **Notes** and **Haunt** below, with one real note (your gym routine) and one real undated task set to haunt.
3. Day 1 evening: the evening check → **Plan** → plan tomorrow.
4. Days 2–7: use the island for everything; tick **Floating island**, **Plan tomorrow** and **Dial** as they come up.
5. Day 7: **History** below; the haunted task should now show its chip.
6. Any day: **About**, **Settings and permissions**, then the rest.

## Notes

- [ ] Notes tab → **+** → title and body; leave and come back → saved.
- [ ] `- [ ] Squats` lines show as checks; tap one → ticked, saved. A link opens the browser.
- [ ] Task editor → **Link a note** → tick a note → it shows under Notes in the editor with its checks; the task row shows a note icon.
- [ ] Notes list shows "Linked to 1 task"; the note page lists the task; tap → the task opens.
- [ ] Search in Notes finds a task by text in its linked note.
- [ ] Delete a note → **Undo** restores it and its links.
- [ ] Island: open the task in the editor → Notes section; tick a check there → ticked in the app too. **Open in Quests** opens the app.
- [ ] Back gesture from a note opened in the editor → back to the editor, not out of the app.

## Haunt

- [ ] Editor of a task with no date or repeat → **Haunt me** switch; with a date or repeat it's hidden.
- [ ] Under 7 days old: no chip. Day 7 onward: chip "7 d" (orange), later red; the task shows under **Haunting** on Today and on the island, and the pill offers it before the rest of today.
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

## Floating island (pill)

- [ ] Island appears under the status bar when you leave the app; hides when you open Quests.
- [ ] Shows "N left · next task", or a countdown ("in 25 min", "Now", "15 min late") for a timed task within the hour; updates each minute.
- [ ] Swipe right finishes the shown task; **Undo** appears for 5 s and works.
- [ ] Swipe left shows the next task; swipe up hides it for an hour; long-press hides it for the day. Each shows a message saying how to bring it back.
- [ ] After hiding (either way), open Quests and leave it → the island is back.
- [ ] Swipe up, lock the phone for over an hour → the island is back when you unlock.
- [ ] Tap opens the panel: Today / Upcoming / Lists / Search tabs, tick off, subtasks, quick add with chips, **Details** editor saves.
- [ ] Open a full-screen video: island hides; it comes back when you leave.
- [ ] Settings → Hide when all done: finish everything → island hides.
- [ ] Reminder at a task's time drops the island open with **Done / Snooze 1 h / Open**, folds back after 12 s.
- [ ] Screen locked at reminder time → you get a notification instead.
- [ ] Force-stop Quests (App info) → island returns within an hour, or after a reboot.

## Edge bubble

- [ ] Settings → Island style → Bubble: a ring with the count appears on the right edge.
- [ ] Drag it anywhere; it snaps to the nearest side and stays there after reopening.
- [ ] Tap opens the panel; closing returns to the bubble in the same place.
- [ ] Long-press hides it for the day; a reminder still shows as the top alert, then back to the bubble.

## Quick Settings tile

- [ ] Edit Quick Settings → add **Quests**; it shows "N left" (or "All done").
- [ ] Count updates after ticking a task off.
- [ ] Tap with the island on → shade closes, island panel opens.
- [ ] Tap with the island off → the app opens.
- [ ] Tap while the phone is locked → asks to unlock first.

## Voice add

- [ ] Island panel → mic → the phone's voice typing appears (the panel folds first).
- [ ] Say "Call mum tomorrow at 6pm" → task added for tomorrow 18:00, "Added" with Undo on the pill.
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

## Morning brief and evening check (island)

- [ ] Settings → set Morning brief to a time 2 minutes away → island drops open: "Good morning", "N today · first: …", **See today**.
- [ ] With the island off → a notification instead.
- [ ] Set Evening check 2 minutes away with tasks left → "N left today · …" with **Plan** and **Move all to tomorrow**.
- [ ] **Move all to tomorrow** moves today's open one-offs and overdue tasks; Undo restores them.
- [ ] With nothing left → "Today's done · …" with **Plan**.

## Settings and permissions

- [ ] **Keep the island running** opens App info; set Battery to Unrestricted; the row disappears.
- [ ] Export backup → save to Drive; Restore → pick it → data returns.
- [ ] Light and dark theme: island colours look right in both.

## Palettes

- [ ] Settings → General → tap each palette (Quests, Sage, Plum, Graphite, Dusk) in light and in dark → the app recolours at once; text stays easy to read.
- [ ] Android 12+: **Wallpaper** appears; pick it → colours match your wallpaper. Change the wallpaper, reopen Quests → colours update.
- [ ] Android 11 or older: no Wallpaper option.
- [ ] With the island open, change the palette → the island recolours on its next update without restarting.
- [ ] Capsule and reminder notifications use the palette's accent colour.

## Day planner

- [ ] Planner off (default): Today, reminders and the island behave exactly as before; no Disrupt today button.
- [ ] Settings → Day planner → on → set wake and bed, weekend times; routines appear in Today (morning first, evening last).
- [ ] Wake alarm: set wake 2 min ahead, lock the phone → full-screen alarm over the lock screen with the chosen sound; volume ramps up; phone vibrates.
- [ ] Snooze → silent → rings again after the snooze length. Slide to dismiss → island shows "Good morning" with today.
- [ ] Alarm sound picker: pick a ringtone → its name shows in Settings; the alarm uses it.
- [ ] Android 14+: turn off exact alarms for Quests → Settings shows the warning row; the alarm still rings (maybe a few minutes late).
- [ ] Android 14+: turn off full-screen notifications → warning row opens the system setting; the alarm still rings as a heads-up notification.
- [ ] Quiet at night: a reminder set inside sleep arrives at wake time as "From last night · …".
- [ ] Wind-down notice at bed − wind-down; island shows "☾ Wind down · bed in 25 min", updating each minute.
- [ ] Island while asleep: dim moon with the alarm time; tap opens the panel. Settings → Island while asleep → Hidden → no pill at night.
- [ ] Morning routine on the island: "Morning routine · 2 of 4" with the step; swipe right ticks the step.
- [ ] Sleep warning: type "Call mum 23:30" in the app's quick add, in the task editor, and in the island's quick add and editor → "During sleep (…)" → Move to morning sets wake + 30 min.
- [ ] Disrupt today (app): Slept in, Late night (+1/+2/+3 h, move tomorrow's alarm), Out all day (quiet until …), Off day → card shows; Undo restores.
- [ ] Disrupt today (island): "Disrupt today ›" at the end of Today → each option → label with Undo.

## Dial

- [ ] Today shows the arc under the summary: hours labelled, timed tasks as dots in list colours, done ones filled, the next task named under the arc. Wait a minute → the now tick moves.
- [ ] Planner off: no sleep or routine bands; tasks and now still drawn.
- [ ] Two tasks at the same time → two dots, one inside the other, both tappable.
- [ ] Tap a dot → that task opens. Tap the arc elsewhere, or pull it down → **Your day** sheet.
- [ ] Your day: 00 at the top; sleep, wind-down, morning and evening bands; now hand; "Next 16:00 · …" and "N untimed" in the centre.
- [ ] Drag ☾ on a weekday → toast "Bed 23:15", Settings shows the weekday bed changed; on Friday or Saturday the weekend bed changes. Same for ☀ and wake.
- [ ] TalkBack: each dot reads "16:00 Pay rent, next"; handles are sliders (volume keys/arrows move 15 min).
- [ ] Light and dark, and two other palettes: bands and dots readable.
- [ ] Island panel: the arc under the title, matching the app's; dots and the now tick in the right places.

## Setup

- [ ] Fresh install (or clear data) → Simple or Custom, plus "How Quests works".
- [ ] Simple: name → wake and bed (dial preview follows the times; planner and alarm switches) → palette (the whole setup recolours) → permissions → Start. Settings shows every choice; Chores, Routine and Personal exist with examples.
- [ ] Custom: lists and examples, routines (remove a step, add your own), alarm sound and snooze, island style, notifications, haptics and sounds all land in Settings.
- [ ] Wake 07:00 → Settings → "New day starts at" shows 05:00; wake 05:00 → 03:00.
- [ ] Planner off on the wake step → no routines, no alarm rows on permissions.
- [ ] Kill the app halfway through setup → reopen: setup starts again, nothing saved.
- [ ] Existing user (upgrade from 1.8.0, planner off): "New: Day planner" card on Today. **Not now** → gone, stays gone after restart. **Set up** → wake/bed, routines, alarm, permissions → Done: planner on, routines added, palette and lists unchanged.
- [ ] Existing user with the planner already on: no card.
