import { AlarmClock, Bell, BellRing, ClipboardCopy, Download, Flame, HelpCircle, Moon, Radio, Shield, Smartphone, Timer, Upload, Vibrate, Volume2 } from "lucide-react";
import { useState } from "react";
import { Sheet, Switch } from "../components/Sheet";
import { actions } from "../engine";
import { capsuleApi } from "../lib/bridge";
import { AppSettings } from "../types/quests";
import { ViewCtx } from "./shared";

const CHECKIN = ["35", "35", "1 Tkt", "35", "Shield", "35", "100 + Tkt"];

export function ProfileView(ctx: ViewCtx) {
  const { game, today } = ctx;
  const state = game.state!;
  const p = state.profile;
  const s = state.settings;
  const cap = game.capsuleStatus;
  const [name, setName] = useState(p.commanderName);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const set = (patch: Partial<AppSettings>) => game.act((st, n) => actions.updateSettings(st, n, { ...st.settings, ...patch }, null));
  const checkedToday = p.lastCheckInCycle === today;
  const nextDay = p.checkInDay % 7;

  const exportBackup = async () => {
    const json = JSON.stringify(state, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      game.setToast("Backup copied to clipboard");
    } catch {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `quests-backup-${today}.json`;
      a.click();
    }
  };

  const requestPerms = async () => {
    const st = await capsuleApi.requestPermissions();
    game.setCapsuleStatus(st);
  };

  return (
    <>
      <section className="hero" aria-label="Operator">
        <div className="row" style={{ gap: 14 }}>
          <div className="avatar" data-frame={p.equippedFrame} style={{ width: 64, height: 64, fontSize: 28, borderRadius: 18 }}>
            {p.commanderName.charAt(0).toUpperCase()}
            <span className="avatar__lvl">{p.level}</span>
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="display" style={{ fontSize: 26 }}>
              {p.commanderName}
            </div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {p.equippedTitle} · Level {p.level}
            </div>
            <div className="meter" style={{ marginTop: 10 }}>
              <i style={{ width: `${(p.xp / p.xpToNext) * 100}%` }} />
            </div>
            <div className="faint num" style={{ fontSize: 11.5, marginTop: 4 }}>
              {p.xp}/{p.xpToNext} XP
            </div>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <div className="stat">
          <b>{p.totalQuestsCompleted}</b>
          <span>Missions passed</span>
        </div>
        <div className="stat">
          <b style={{ color: "var(--streak)" }}>
            {p.bestStreak}
            <Flame size={20} style={{ marginLeft: 4, verticalAlign: -1 }} fill="currentColor" />
          </b>
          <span>Best streak</span>
        </div>
        <div className="stat">
          <b>{Math.round(p.totalFocusMinutes / 6) / 10}h</b>
          <span>Focused</span>
        </div>
        <div className="stat">
          <b>{p.totalWarps}</b>
          <span>Supply drops</span>
        </div>
      </div>

      <div className="sec">
        <span className="sec__title">Check-in</span>
        <button type="button" className="btn btn--sm btn--primary" disabled={checkedToday} onClick={() => game.act(actions.claimCheckIn, { present: "reward" })}>
          {checkedToday ? "Done today" : "Collect"}
        </button>
      </div>
      <div className="checkin">
        {CHECKIN.map((r, i) => {
          const doneDay = checkedToday ? i < (p.checkInDay === 0 ? 7 : p.checkInDay) : i < nextDay;
          return (
            <div key={i} className="checkin__day" data-state={doneDay ? "done" : !checkedToday && i === nextDay ? "next" : "none"}>
              <b>D{i + 1}</b>
              {r}
            </div>
          );
        })}
      </div>

      <div className="sec">
        <span className="sec__title">
          <Bell size={14} /> Notifications
        </span>
      </div>
      <div className="list">
        {cap?.supported ? (
          <>
            {!cap.notificationsEnabled && (
              <button type="button" className="list__row" onClick={() => void requestPerms()}>
                <BellRing size={18} color="var(--accent)" />
                <span className="list__label">
                  Allow notifications
                  <span className="list__hint">Needed for the capsule and reminders</span>
                </span>
                <span className="chip chip--accent">Allow</span>
              </button>
            )}
            {cap.sdkInt >= 31 && !cap.exactAlarmsAllowed && (
              <button type="button" className="list__row" onClick={() => void capsuleApi.openExactAlarmSettings()}>
                <AlarmClock size={18} />
                <span className="list__label">
                  On-time reminders
                  <span className="list__hint">Allow "Alarms & reminders" so they're not a few minutes late</span>
                </span>
                <span className="chip">Open</span>
              </button>
            )}
          </>
        ) : (
          <div className="list__row">
            <Smartphone size={18} />
            <span className="list__label">
              Preview mode
              <span className="list__hint">Capsules and reminders run in the Android app</span>
            </span>
          </div>
        )}
        <div className="list__row">
          <Radio size={18} />
          <span className="list__label">
            Live day capsule
            <span className="list__hint">Status-bar chip: missions left and time to reset</span>
          </span>
          <Switch label="Live day capsule" checked={s.dailyCapsuleEnabled} onChange={(v) => set({ dailyCapsuleEnabled: v })} />
        </div>
        <div className="list__row">
          <Bell size={18} />
          <span className="list__label">
            Mission reminders
            <span className="list__hint">At each mission's reminder time</span>
          </span>
          <Switch label="Mission reminders" checked={s.remindersEnabled} onChange={(v) => set({ remindersEnabled: v })} />
        </div>
        <div className="list__row">
          <Moon size={18} />
          <span className="list__label">
            End-of-day warning
            <span className="list__hint">If the day isn't cleared</span>
          </span>
          <select
            className="select"
            style={{ width: 92, minHeight: 34, fontSize: 13 }}
            value={s.eodWarningEnabled ? s.eodWarningHours : 0}
            onChange={(e) => {
              const h = Number(e.target.value);
              set(h ? { eodWarningEnabled: true, eodWarningHours: h } : { eodWarningEnabled: false });
            }}
            aria-label="End-of-day warning"
          >
            <option value={0}>Off</option>
            {[1, 2, 3, 4, 6].map((h) => (
              <option key={h} value={h}>
                {h}h before
              </option>
            ))}
          </select>
        </div>
        <div className="list__row">
          <Timer size={18} />
          <span className="list__label">
            Focus timer capsule
            <span className="list__hint">Live countdown with pause & complete</span>
          </span>
          <Switch label="Focus timer capsule" checked={s.focusCapsuleEnabled} onChange={(v) => set({ focusCapsuleEnabled: v })} />
        </div>
        {cap?.supported && (
          <button type="button" className="list__row" onClick={() => void capsuleApi.openLiveUpdateSettings()}>
            <Smartphone size={18} />
            <span className="list__label">
              System notification settings
              <span className="list__hint">{cap.promotedNotificationsEnabled ? "Live Updates allowed" : "Turn on Live Updates for the status-bar chip"}</span>
            </span>
          </button>
        )}
      </div>

      <div className="sec">
        <span className="sec__title">Preferences</span>
      </div>
      <div className="list">
        <div className="list__row">
          <span className="list__label">Name</span>
          <input
            className="input"
            style={{ width: 150, minHeight: 36, fontSize: 14 }}
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== p.commanderName && game.act((st, n) => actions.updateSettings(st, n, st.settings, name), { toast: "Name updated" })}
            aria-label="Name"
          />
        </div>
        <div className="list__row">
          <span className="list__label">
            Day resets at
            <span className="list__hint">Late nights count toward the previous day</span>
          </span>
          <select className="select" style={{ width: 92, minHeight: 34, fontSize: 13 }} value={s.dailyResetHour} onChange={(e) => set({ dailyResetHour: Number(e.target.value) })} aria-label="Day resets at">
            {Array.from({ length: 13 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
        <div className="list__row">
          <span className="list__label">Week starts</span>
          <select className="select" style={{ width: 92, minHeight: 34, fontSize: 13 }} value={s.weeklyResetWeekday} onChange={(e) => set({ weeklyResetWeekday: Number(e.target.value) })} aria-label="Week starts">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="list__row">
          <Vibrate size={18} />
          <span className="list__label">Haptics</span>
          <Switch label="Haptics" checked={s.hapticsEnabled} onChange={(v) => set({ hapticsEnabled: v })} />
        </div>
        <div className="list__row">
          <Volume2 size={18} />
          <span className="list__label">Sounds</span>
          <Switch label="Sounds" checked={s.soundsEnabled} onChange={(v) => set({ soundsEnabled: v })} />
        </div>
      </div>

      <div className="sec">
        <span className="sec__title">Data</span>
      </div>
      <div className="list">
        <button type="button" className="list__row" onClick={() => void exportBackup()}>
          <ClipboardCopy size={18} />
          <span className="list__label">
            Export backup
            <span className="list__hint">Copies your whole save as JSON</span>
          </span>
        </button>
        <button type="button" className="list__row" onClick={() => setImportOpen(true)}>
          <Upload size={18} />
          <span className="list__label">
            Restore backup
            <span className="list__hint">Replaces everything on this device</span>
          </span>
        </button>
        <button type="button" className="list__row" onClick={ctx.openHelp}>
          <HelpCircle size={18} />
          <span className="list__label">How it works</span>
        </button>
        <div className="list__row">
          <Shield size={18} />
          <span className="list__label">
            Privacy
            <span className="list__hint">Everything stays on this device. No accounts, no tracking.</span>
          </span>
        </div>
      </div>
      <p className="faint" style={{ textAlign: "center", fontSize: 12 }}>
        Quests v{__APP_VERSION__}
      </p>

      <Sheet
        open={importOpen}
        title="Restore backup"
        onClose={() => setImportOpen(false)}
        footer={
          <button
            type="button"
            className="btn btn--primary btn--block"
            disabled={!importText.trim()}
            onClick={() => {
              game.replaceState(importText);
              setImportOpen(false);
              setImportText("");
            }}
          >
            <Download size={16} /> Restore
          </button>
        }
      >
        <p className="muted" style={{ fontSize: 13.5 }}>
          Paste a backup exported from Quests. This replaces your current progress.
        </p>
        <textarea className="textarea" style={{ minHeight: 180, fontFamily: "monospace", fontSize: 12 }} value={importText} onChange={(e) => setImportText(e.target.value)} aria-label="Backup JSON" />
      </Sheet>
    </>
  );
}

export function HowItWorks({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="How it works" onClose={onClose}>
      <div className="stack" style={{ gap: 14, fontSize: 14 }}>
        <section>
          <div className="eyebrow">The daily contract</div>
          <p className="muted" style={{ marginTop: 6 }}>
            Each day's contract is the routines scheduled for today plus jobs due today. The bar shows how much of it is done, weighted by each mission's
            weight. Crates unlock at 20, 40, 60, 80 and 100%.
          </p>
        </section>
        <section>
          <div className="eyebrow">Streak & shields</div>
          <p className="muted" style={{ marginTop: 6 }}>
            Clear 100% to extend your streak. Miss a day and a shield is used instead — the streak only breaks when you're out of shields (max 3). Days with
            nothing scheduled never count against you.
          </p>
        </section>
        <section>
          <div className="eyebrow">Bounties</div>
          <p className="muted" style={{ marginTop: 6 }}>
            Jobs you didn't finish by their due date become Bounties. They don't block your day, and they pay ×1.5 when you finally take them down.
          </p>
        </section>
        <section>
          <div className="eyebrow">Currencies</div>
          <ul className="kbd-list" style={{ marginTop: 6 }}>
            <li>
              <b>XP</b> levels you up (+40 Gems per level).
            </li>
            <li>
              <b>Gems</b> buy real-life rewards and draw tickets.
            </li>
            <li>
              <b>Tickets</b> pull cosmetics from supply drops.
            </li>
            <li>
              <b>Dust</b> comes from duplicate drops; trade it for shields or tickets.
            </li>
            <li>
              <b>Reserve</b> charges come from story objectives; deploy one for +25% on a rough day.
            </li>
            <li>
              <b>Season XP</b> advances the 30-tier season pass.
            </li>
          </ul>
        </section>
        <section>
          <div className="eyebrow">Day reset</div>
          <p className="muted" style={{ marginTop: 6 }}>
            The day flips at your reset hour (04:00 by default), so a 1 a.m. finish still counts for the day before.
          </p>
        </section>
      </div>
    </Sheet>
  );
}
