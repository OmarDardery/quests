import { Archive, BatteryCharging, Bug, CalendarDays, Code, Gauge, Info, Lock, ScrollText, Bell, BellRing, CheckCheck, Maximize, Sunrise, ChevronRight, Clock, Download, FolderOpen, HelpCircle, History, Moon, PanelTop, Radio, Sparkles, Timer, Upload, Vibrate, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { Page } from "../components/Page";
import { Sheet, Switch } from "../components/Sheet";
import { actions, exportBackup as exportBackupJson, pruneHistory } from "../engine";
import { PALETTES, paletteTokens } from "../engine/palettes";
import { problemMail, REPO } from "../lib/about";
import { capsuleApi } from "../lib/bridge";
import { haptic } from "../lib/haptics";
import { AppSettings, KeepFinished, LiveSettings, ThemeChoice } from "../types/quests";
import { HistoryPage, keepLabel } from "./HistoryPage";
import { ViewCtx } from "./shared";
import { DayPlannerSettings } from "../components/DayPlannerSettings";

/** Preset times, plus the saved one if it isn't a preset. */
const withCurrent = (presets: string[], current: string) => (presets.includes(current) ? presets : [...presets, current].sort());

function Row({ icon, color, label, sub, children, onClick }: { icon: ReactNode; color: string; label: string; sub?: string; children?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      <span className="tile-icon" style={{ background: color }}>{icon}</span>
      <span className="cell__main">
        <span className="cell__label">{label}</span>
        {sub && <span className="cell__sub">{sub}</span>}
      </span>
      {children}
    </>
  );
  return <li>{onClick ? <button type="button" className="cell" onClick={onClick}>{inner}</button> : <div className="cell">{inner}</div>}</li>;
}

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: "system", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const openLink = (url: string) => {
  haptic("light");
  void capsuleApi.openUrl(url).catch(() => {});
};

const LOCK_SUB: Record<LiveSettings["lockScreen"], string> = {
  full: "Tasks and buttons on the lock screen",
  count: "Just \u201c3 left today\u201d until you unlock",
  hidden: "Nothing until you unlock",
};

export function SettingsPage(ctx: ViewCtx & { onBack: () => void; onHelp: () => void; onBrainDump: () => void }) {
  const { app } = ctx;
  const state = app.state!;
  const s = state.settings;
  const cap = app.capsuleStatus;
  const [restore, setRestore] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [restoreText, setRestoreText] = useState("");
  const update = (patch: Partial<AppSettings>) => app.act((st, now) => actions.updateSettings(st, now, { ...st.settings, ...patch }, null));

  const android = !!cap?.supported && cap.platform === "android";
  const setKeep = (k: KeepFinished) => {
    const lost = app.history.length - pruneHistory(app.history, k, ctx.today).length;
    if (lost > 0 && !window.confirm(`This deletes ${lost} older ${lost === 1 ? "entry" : "entries"} from History.`)) return;
    update({ keepFinishedDays: k });
  };
  const exportBackup = async () => {
    const json = exportBackupJson(state, app.history);
    if (android) {
      try {
        await capsuleApi.shareBackup(json, `quests-backup-${ctx.today}.json`);
      } catch (e) {
        app.setToast(e instanceof Error ? e.message : String(e));
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(json);
      app.setToast("Backup copied to the clipboard");
    } catch {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `quests-backup-${ctx.today}.json`;
      a.click();
      app.setToast("Backup downloaded");
    }
  };

  const setLive = (p: Partial<LiveSettings>) => update({ live: { ...s.live, ...p } });
  const setCalendar = async (on: boolean) => {
    if (!on) return setLive({ calendar: false });
    if (!cap?.supported) return setLive({ calendar: true });
    const st = await capsuleApi.requestCalendar();
    app.setCapsuleStatus(st);
    if (st.calendarAllowed) setLive({ calendar: true });
    else app.setToast("Calendar access is off. Allow it in App info → Permissions");
  };

  return (
    <>
    <Page title="Settings" back="Today" onBack={ctx.onBack}>
      <p className="group-title">Notifications</p>
      <ul className="group">
        {cap?.supported && !cap.notificationsEnabled && (
          <Row icon={<BellRing size={16} />} color="var(--red)" label="Allow notifications" sub="Needed for the counter and reminders" onClick={async () => app.setCapsuleStatus(await capsuleApi.requestPermissions())}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
        <Row icon={<Radio size={16} />} color="var(--blue)" label="Live Update" sub="What's next in the status bar and on the lock screen. Tap it for today">
          <Switch checked={s.dailyCapsuleEnabled} onChange={(v) => update({ dailyCapsuleEnabled: v })} label="Live Update" />
        </Row>
        {cap?.supported && s.dailyCapsuleEnabled && cap.promotedNotificationsEnabled === false && (
          <Row icon={<Radio size={16} />} color="var(--orange)" label="Allow Live Updates" sub="Android 16 shows it in the status bar only when allowed" onClick={() => void capsuleApi.openLiveUpdateSettings()}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
        {s.dailyCapsuleEnabled && (
          <>
            <Row icon={<Radio size={16} />} color="var(--teal)" label="Status-bar chip" sub={s.live.promote === "always" ? "Always next to the clock" : "Countdowns, late tasks, routines, focus, meetings"}>
              <select className="select-plain" value={s.live.promote} onChange={(e) => setLive({ promote: e.target.value as LiveSettings["promote"] })} aria-label="Status-bar chip">
                <option value="matters">When it matters</option>
                <option value="always">Always</option>
              </select>
            </Row>
            <Row icon={<Lock size={16} />} color="var(--gray)" label="Lock screen" sub={LOCK_SUB[s.live.lockScreen]}>
              <select className="select-plain" value={s.live.lockScreen} onChange={(e) => setLive({ lockScreen: e.target.value as LiveSettings["lockScreen"] })} aria-label="Lock screen">
                <option value="full">Everything</option>
                <option value="count">Count only</option>
                <option value="hidden">Hidden</option>
              </select>
            </Row>
            {(cap?.sdkInt ?? 0) >= 37 && (
              <Row icon={<Gauge size={16} />} color="var(--purple)" label="Style" sub={s.live.style === "numbers" ? "Big numbers, easy to read on the always-on display" : "A timeline of your day"}>
                <select className="select-plain" value={s.live.style} onChange={(e) => setLive({ style: e.target.value as LiveSettings["style"] })} aria-label="Style">
                  <option value="timeline">Timeline</option>
                  <option value="numbers">Numbers</option>
                </select>
              </Row>
            )}
            <Row icon={<CalendarDays size={16} />} color="var(--red)" label="Calendar on the timeline" sub="Today's events as blocks, and a countdown to the next one. Read on your phone, never saved">
              <Switch checked={s.live.calendar} onChange={(v) => void setCalendar(v)} label="Calendar on the timeline" />
            </Row>
            <Row icon={<Timer size={16} />} color="var(--orange)" label="Focus length" sub="Start one from a task, or from the Live Update">
              <select className="select-plain" value={s.live.focusMinutes} onChange={(e) => setLive({ focusMinutes: Number(e.target.value) })} aria-label="Focus length">
                {[15, 25, 30, 45, 50, 60, 90].map((n) => <option key={n} value={n}>{n} min</option>)}
              </select>
            </Row>
          </>
        )}
        <Row icon={<PanelTop size={16} />} color="var(--indigo)" label="Floating bubble" sub="Optional: a bubble on the screen edge you can drag. Tap it for today">
          <Switch checked={s.islandEnabled} onChange={(v) => update({ islandEnabled: v })} label="Floating bubble" />
        </Row>
        {s.islandEnabled && (
          <>
            <Row icon={<BellRing size={16} />} color="var(--purple)" label="Reminders in the bubble" sub="The bubble opens for a reminder instead of a notification">
              <Switch checked={s.islandAlerts} onChange={(v) => update({ islandAlerts: v })} label="Reminders in the bubble" />
            </Row>
            <Row icon={<Maximize size={16} />} color="var(--gray)" label="Hide in full-screen apps" sub="Videos, games and photos">
              <Switch checked={s.islandHideFullscreen} onChange={(v) => update({ islandHideFullscreen: v })} label="Hide in full-screen apps" />
            </Row>
            <Row icon={<CheckCheck size={16} />} color="var(--green)" label="Hide when all done" sub="Comes back tomorrow, or when you add something">
              <Switch checked={s.islandHideWhenDone} onChange={(v) => update({ islandHideWhenDone: v })} label="Hide when all done" />
            </Row>
          </>
        )}
        {cap?.supported && s.islandEnabled && cap.overlayAllowed === false && (
          <Row icon={<PanelTop size={16} />} color="var(--orange)" label="Allow the bubble" sub="Turn on “Display over other apps”" onClick={() => void capsuleApi.openOverlaySettings()}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
        {cap?.supported && cap.batteryUnrestricted === false && (
          <Row icon={<BatteryCharging size={16} />} color="var(--green)" label="Keep Quests running" sub="In App info, set Battery to Unrestricted" onClick={() => void capsuleApi.requestBatteryExemption()}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
        <Row icon={<Bell size={16} />} color="var(--red)" label="Reminders" sub="At a task's time">
          <Switch checked={s.remindersEnabled} onChange={(v) => update({ remindersEnabled: v })} label="Reminders" />
        </Row>
        <Row icon={<Clock size={16} />} color="var(--orange)" label="End-of-day nudge" sub="If tasks are still open">
          <select
            className="select-plain"
            value={s.eodWarningEnabled ? s.eodWarningHours : 0}
            onChange={(e) => {
              const h = Number(e.target.value);
              update(h ? { eodWarningEnabled: true, eodWarningHours: h } : { eodWarningEnabled: false });
            }}
            aria-label="End-of-day nudge"
          >
            <option value={0}>Off</option>
            {[1, 2, 3, 4, 6].map((h) => (
              <option key={h} value={h}>{h} h before</option>
            ))}
          </select>
        </Row>
        <Row icon={<Sunrise size={16} />} color="var(--yellow)" label="Morning brief" sub="What today holds">
          <select
            className="select-plain"
            value={s.briefEnabled ? s.briefTime : "off"}
            onChange={(e) => update(e.target.value === "off" ? { briefEnabled: false } : { briefEnabled: true, briefTime: e.target.value })}
            aria-label="Morning brief"
          >
            <option value="off">Off</option>
            {withCurrent(["06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "10:00"], s.briefTime).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Row>
        <Row icon={<Moon size={16} />} color="var(--indigo)" label="Plan tomorrow" sub="End of day: what's left and what's next">
          <select
            className="select-plain"
            value={s.checkEnabled ? s.checkTime : "off"}
            onChange={(e) => update(e.target.value === "off" ? { checkEnabled: false } : { checkEnabled: true, checkTime: e.target.value })}
            aria-label="Plan tomorrow"
          >
            <option value="off">Off</option>
            {withCurrent(["19:00", "20:00", "21:00", "22:00", "23:00"], s.checkTime).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Row>
        {cap?.supported && (cap.sdkInt ?? 0) >= 31 && !cap.exactAlarmsAllowed && (
          <Row icon={<Clock size={16} />} color="var(--gray)" label="On-time reminders" sub="Allow Alarms & reminders" onClick={() => void capsuleApi.openExactAlarmSettings()}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
        {cap?.supported && (
          <Row icon={<Bell size={16} />} color="var(--gray)" label="Android notification settings" sub={(cap.sdkInt ?? 0) >= 36 ? (cap.promotedNotificationsEnabled ? "Live updates on" : "Turn on Live updates") : undefined} onClick={() => void capsuleApi.openLiveUpdateSettings()}>
            <ChevronRight size={18} className="cell__chev" />
          </Row>
        )}
      </ul>
      {!cap?.supported && <p className="footnote footnote--pad">The counter and reminders run in the Android app.</p>}

      <DayPlannerSettings
        s={s}
        cap={cap}
        update={update}
        onToast={app.setToast}
        steps={(kind) => state.tasks.find((x) => x.routine === kind)?.subtasks.map((c) => c.title).join(", ") || "No steps yet"}
        onEditRoutine={(kind) => {
          const t = state.tasks.find((x) => x.routine === kind);
          if (t) ctx.open(t);
        }}
      />

      <p className="group-title">General</p>
      <ul className="group">
        <Row icon={<Moon size={16} />} color="var(--indigo)" label="Theme">
          <div className="segmented segmented--sm" role="tablist">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={s.theme === t.id} onClick={() => (haptic("selection"), update({ theme: t.id }))}>
                {t.label}
                {s.theme === t.id && <motion.span layoutId="seg-pill-theme" className="segmented__pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              </button>
            ))}
          </div>
        </Row>
        <li>
          <div className="palettes" role="radiogroup" aria-label="Palette">
            {PALETTES.filter((p) => p.id !== "system" || cap?.systemColors).map((p) => {
              const t = paletteTokens(p.id, app.theme, p.id === "system" ? cap?.systemColors : null);
              const on = s.palette === p.id;
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} className={`palette${on ? " palette--on" : ""}`} onClick={() => (haptic("selection"), update({ palette: p.id }))}>
                  <span className="palette__swatch" style={{ background: t.surface, borderColor: t.line }}>
                    <span style={{ background: t.panel }} />
                    <span style={{ background: t.accent }} />
                  </span>
                  <span className="palette__name">{p.name}</span>
                </button>
              );
            })}
          </div>
        </li>
        <Row icon={<Clock size={16} />} color="var(--gray)" label="New day starts at" sub="Late nights count toward the day before">
          <select className="select-plain" value={s.dailyResetHour} onChange={(e) => update({ dailyResetHour: Number(e.target.value) })} aria-label="New day starts at">
            {[0, 1, 2, 3, 4, 5, 6].map((h) => (
              <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
            ))}
          </select>
        </Row>
        <Row icon={<Vibrate size={16} />} color="var(--pink)" label="Haptics">
          <Switch checked={s.hapticsEnabled} onChange={(v) => update({ hapticsEnabled: v })} label="Haptics" />
        </Row>
        <Row icon={<Volume2 size={16} />} color="var(--pink)" label="Sounds">
          <Switch checked={s.soundsEnabled} onChange={(v) => update({ soundsEnabled: v })} label="Sounds" />
        </Row>
      </ul>

      <p className="group-title">Help</p>
      <ul className="group">
        <Row icon={<HelpCircle size={16} />} color="var(--blue)" label="How Quests works" onClick={ctx.onHelp}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
        <Row icon={<Sparkles size={16} />} color="var(--purple)" label="Brain dump with AI" sub="Claude, ChatGPT or Gemini turns it into tasks" onClick={ctx.onBrainDump}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
      </ul>

      <p className="group-title">Data</p>
      <ul className="group">
        <Row icon={<History size={16} />} color="var(--indigo)" label="History" sub="Everything you finished, by day" onClick={() => setHistoryOpen(true)}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
        <Row icon={<Archive size={16} />} color="var(--gray)" label="Keep finished tasks">
          <select className="select-plain" value={String(s.keepFinishedDays)} onChange={(e) => setKeep(e.target.value === "null" ? null : (Number(e.target.value) as KeepFinished))} aria-label="Keep finished tasks">
            {([0, 30, 90, 365, null] as KeepFinished[]).map((k) => (
              <option key={String(k)} value={String(k)}>{keepLabel(k)}</option>
            ))}
          </select>
        </Row>
        <Row icon={<Upload size={16} />} color="var(--green)" label="Export backup" sub={android ? "Save to Drive, Files or anywhere" : undefined} onClick={() => void exportBackup()}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
        <Row icon={<Download size={16} />} color="var(--green)" label="Restore backup" onClick={() => (setRestoreText(""), setRestore(true))}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
      </ul>
      <p className="footnote footnote--pad">
        Saved on this device, and in your phone’s Google backup if that’s on. No account, no analytics, no servers.
      </p>

      <p className="group-title">About</p>
      <ul className="group">
        <Row icon={<Info size={16} />} color="var(--gray)" label="Version">
          <span className="cell__value">{__APP_VERSION__}</span>
        </Row>
        <Row icon={<ScrollText size={16} />} color="var(--blue)" label="What's new" onClick={() => openLink(`${REPO}/blob/main/CHANGELOG.md`)}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
        <Row icon={<Bug size={16} />} color="var(--red)" label="Report a problem" sub="Opens your email app" onClick={() => openLink(problemMail(cap))}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
        <Row icon={<Code size={16} />} color="var(--gray-dark)" label="Source code" onClick={() => openLink(REPO)}>
          <ChevronRight size={18} className="cell__chev" />
        </Row>
      </ul>

      <Sheet
        open={restore}
        onClose={() => setRestore(false)}
        label="Restore backup"
        header={{
          left: <button type="button" className="link" onClick={() => setRestore(false)}>Cancel</button>,
          title: "Restore",
          right: (
            <button type="button" className="link link--bold" disabled={!restoreText.trim()} onClick={() => (app.replaceState(restoreText), setRestore(false))}>
              Restore
            </button>
          ),
        }}
      >
        {android && (
          <ul className="group">
            <li>
              <button
                type="button"
                className="cell tint"
                onClick={async () => {
                  try {
                    const text = await capsuleApi.pickBackup();
                    if (text != null) setRestoreText(text);
                  } catch (e) {
                    app.setToast(e instanceof Error ? e.message : String(e));
                  }
                }}
              >
                <span className="tile-icon" style={{ background: "var(--blue)" }}><FolderOpen size={16} /></span>
                <span className="cell__label">Open a backup file</span>
              </button>
            </li>
          </ul>
        )}
        <p className="footnote">{android ? "Pick a file from Drive or Files, or paste a backup below. " : "Paste a backup. "}It replaces everything in the app.</p>
        <ul className="group">
          <li className="cell cell--input">
            <textarea className="input-plain mono" rows={8} value={restoreText} onChange={(e) => setRestoreText(e.target.value)} placeholder='{"schemaVersion": 5, ...}' aria-label="Backup" />
          </li>
        </ul>
      </Sheet>
    </Page>
      <AnimatePresence>{historyOpen && <HistoryPage key="history" {...ctx} onBack={() => setHistoryOpen(false)} />}</AnimatePresence>
    </>
  );
}
