# Phone test checklist

Everything below has only been built and checked in CI, never run on a phone. Install the latest APK, finish setup (allow notifications, **Display over other apps**, **Alarms & reminders**), and tick each line. Note anything that fails with what you saw.

## Floating island (pill)

- [ ] Island appears under the status bar when you leave the app; hides when you open Quests.
- [ ] Shows "N left · next task", or a countdown ("in 25 min", "Now", "15 min late") for a timed task within the hour; updates each minute.
- [ ] Swipe right finishes the shown task; **Undo** appears for 5 s and works.
- [ ] Swipe left shows the next task; swipe up hides it for an hour; long-press hides it for the day.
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

## Morning brief and evening check

- [ ] Settings → set Morning brief to a time 2 minutes away → island drops open: "Good morning", "N today · first: …", **See today**.
- [ ] With the island off → a notification instead.
- [ ] Set Evening check 2 minutes away with tasks left → "N left today" with **Move to tomorrow** and **See today**.
- [ ] **Move to tomorrow** moves today's open one-offs and overdue tasks; Undo restores them.
- [ ] With nothing left → no evening check at all.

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
