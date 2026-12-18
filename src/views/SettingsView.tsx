import { AlarmClock, Bell, BellRing, ClipboardCopy, Download, Flame, HelpCircle, Moon, Radio, Shield, Smartphone, Sun, SunMoon, Timer, Upload, Vibrate, Volume2 } from "lucide-react";
import { useState } from "react";
import { Sheet, Switch } from "../components/Sheet";
import { actions } from "../engine";
import { capsuleApi } from "../lib/bridge";
import { AppSettings, ThemeChoice } from "../types/quests";
import { ViewCtx } from "./shared";

const THEMES: { id: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { id: "system", label: "System", Icon: SunMoon },
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
];

export function SettingsView(ctx: ViewCtx) {
  const { app, today } = ctx;
  const state = app.state!;
  const p = state.profile;
  const s = state.settings;
  const cap = app.capsuleStatus;
  const [name, setName] = useState(p.name);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const set = (patch: Partial<AppSettings>) => app.act((st, n) => actions.updateSettings(st, n, { ...st.settings, ...patch }, null));

  const exportBackup = async () => {
    const json = JSON.stringify(state, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      app.setToast("Backup copied to clipboard");
    } catch {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `quests-backup-${today}.json`;
      a.click();
    }
  };

  const requestPerms = async () => app.setCapsuleStatus(await capsuleApi.requestPermissions());

  return (
    <>
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <div className="stats">
        <div className="stat">
          <b className="num">
            {p.streakDays}
            <Flame size={18} aria-hidden />
          </b>
          <span className="label">Streak</span>
        </div>
        <div className="stat">
          <b className="num">{p.bestStreak}</b>
          <span className="label">Best</span>
        </div>
        <div className="stat">
          <b className="num">
            {p.streakShields}
            <Shield size={16} aria-hidden />
          </b>
          <span className="label">Shields</span>
        </div>
        <div className="stat">
          <b className="num">{p.totalDone}</b>
          <span className="label">Done</span>
        </div>
        <div className="stat">
          <b className="num">{Math.round(p.totalFocusMinutes / 6) / 10}h</b>
          <span className="label">Focus</span>
        </div>
      </div>

      <div className="sec">
        <span className="sec__title">Notifications</span>
      </div>
      <div className="list">
        {cap?.supported ? (
          <>
            {!cap.notificationsEnabled && (
              <button type="button" className="list__row" onClick={() => void requestPerms()}>
                <BellRing size={18} />
                <span className="list__label">
                  Allow notifications
                  <span className="list__hint">Needed for the status-bar counter and reminders</span>
                </span>
                <span className="pill pill--accent">Allow</span>
              </button>
            )}
            {cap.sdkInt >= 31 && !cap.exactAlarmsAllowed && (
              <button type="button" className="list__row" onClick={() => void capsuleApi.openExactAlarmSettings()}>
                <AlarmClock size={18} />
                <span className="list__label">
                  On-time reminders
                  <span className="list__hint">Allow "Alarms & reminders" so they're not a few minutes late</span>
                </span>
                <span className="pill">Open</span>
              </button>
            )}
          </>
        ) : (
          <div className="list__row">
            <Smartphone size={18} />
            <span className="list__label">
              Preview
              <span className="list__hint">The status-bar counter and reminders run in the Android app</span>
            </span>
          </div>
        )}
        <div className="list__row">
          <Radio size={18} />
          <span className="list__label">
            Status-bar counter
            <span className="list__hint">Tasks left and time until reset</span>
          </span>
          <Switch label="Status-bar counter" checked={s.dailyCapsuleEnabled} onChange={(v) => set({ dailyCapsuleEnabled: v })} />
        </div>
        <div className="list__row">
          <Bell size={18} />
          <span className="list__label">
            Task reminders
            <span className="list__hint">At each task's reminder time</span>
          </span>
          <Switch label="Task reminders" checked={s.remindersEnabled} onChange={(v) => set({ remindersEnabled: v })} />
        </div>
        <div className="list__row">
          <Moon size={18} />
          <span className="list__label">
            End-of-day warning
            <span className="list__hint">Only if the day isn't done</span>
          </span>
          <select
            className="select select--sm"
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
            Focus timer counter
            <span className="list__hint">Live countdown with pause and done</span>
          </span>
          <Switch label="Focus timer counter" checked={s.focusCapsuleEnabled} onChange={(v) => set({ focusCapsuleEnabled: v })} />
        </div>
        {cap?.supported && (
          <button type="button" className="list__row" onClick={() => void capsuleApi.openLiveUpdateSettings()}>
            <Smartphone size={18} />
            <span className="list__label">
              Android notification settings
              <span className="list__hint">{cap.promotedNotificationsEnabled ? "Live updates are on" : "Turn on live updates to show the counter next to the clock"}</span>
            </span>
          </button>
        )}
      </div>

      <div className="sec">
        <span className="sec__title">Preferences</span>
      </div>
      <div className="list">
        <div className="list__row">
          <span className="list__label">Theme</span>
          <div className="seg seg--sm" role="group" aria-label="Theme">
            {THEMES.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={s.theme === id} onClick={() => set({ theme: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="list__row">
          <label className="list__label" htmlFor="set-name">
            Name
          </label>
          <input
            id="set-name"
            className="input input--sm"
            value={name}
            maxLength={24}
            placeholder="Optional"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name !== p.name && app.act((st, n) => actions.updateSettings(st, n, st.settings, name), { toast: "Name saved" })}
          />
        </div>
        <div className="list__row">
          <span className="list__label">
            Day resets at
            <span className="list__hint">Late nights count toward the day before</span>
          </span>
          <select className="select select--sm" value={s.dailyResetHour} onChange={(e) => set({ dailyResetHour: Number(e.target.value) })} aria-label="Day resets at">
            {Array.from({ length: 13 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
        <div className="list__row">
          <span className="list__label">Week starts</span>
          <select className="select select--sm" value={s.weeklyResetWeekday} onChange={(e) => set({ weeklyResetWeekday: Number(e.target.value) })} aria-label="Week starts">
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
        <span className="sec__title">Help & data</span>
      </div>
      <div className="list">
        <button type="button" className="list__row" onClick={ctx.openHelp}>
          <HelpCircle size={18} />
          <span className="list__label">
            How it works
            <span className="list__hint">Replay the walkthrough</span>
          </span>
        </button>
        <button type="button" className="list__row" onClick={() => void exportBackup()}>
          <ClipboardCopy size={18} />
          <span className="list__label">
            Export backup
            <span className="list__hint">Copies everything as JSON</span>
          </span>
        </button>
        <button type="button" className="list__row" onClick={() => setImportOpen(true)}>
          <Upload size={18} />
          <span className="list__label">
            Restore backup
            <span className="list__hint">Replaces everything on this device</span>
          </span>
        </button>
        <div className="list__row">
          <Shield size={18} />
          <span className="list__label">
            Privacy
            <span className="list__hint">Everything stays on this device. No accounts, no tracking.</span>
          </span>
        </div>
      </div>
      <p className="label center">Quests {__APP_VERSION__}</p>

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
              app.replaceState(importText);
              setImportOpen(false);
              setImportText("");
            }}
          >
            <Download size={16} /> Restore
          </button>
        }
      >
        <p className="muted small">Paste a backup exported from Quests. This replaces everything on this device.</p>
        <textarea className="textarea mono" style={{ minHeight: 180 }} value={importText} onChange={(e) => setImportText(e.target.value)} aria-label="Backup JSON" />
      </Sheet>
    </>
  );
}
