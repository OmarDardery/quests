import { Archive, BatteryCharging, Bug, CalendarDays, Code, Gauge, Info, Lock, ScrollText, Bell, BellOff, BellRing, CheckCheck, Maximize, Sunrise, ChevronRight, Clock, Download, FolderOpen, HelpCircle, History, Moon, PanelTop, Radio, Sparkles, Upload, Vibrate, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReactNode, useState } from "react";
import { Page } from "../components/Page";
import { Sheet, Switch } from "../components/Sheet";
import { actions, exportBackup as exportBackupJson, pruneHistory } from "../engine";
import { PALETTES, paletteTokens } from "../engine/palettes";
import { problemMail, REPO } from "../lib/about";
import { capsuleApi } from "../lib/bridge";
import { haptic } from "../lib/haptics";
import { missingPermissions, PermissionId } from "../lib/permissions";
import { AppSettings, KeepFinished, LiveSettings, ThemeChoice } from "../types/quests";
import { HistoryPage, keepLabel } from "./HistoryPage";
import { ViewCtx } from "./shared";
import { DayPlannerSettings } from "../components/DayPlannerSettings";
import { EOD_HOURS, QUICK, TimePill, ValuePill } from "../components/Pickers";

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

const PERM_LOOK: Record<PermissionId, { icon: typeof Bell; color: string }> = {
  notifications: { icon: BellRing, color: "var(--red)" },
  liveUpdates: { icon: Radio, color: "var(--blue)" },
  exactAlarms: { icon: Clock, color: "var(--orange)" },
  fullScreen: { icon: Maximize, color: "var(--red)" },
  dnd: { icon: BellOff, color: "var(--purple)" },
  calendar: { icon: CalendarDays, color: "var(--red)" },
  overlay: { icon: PanelTop, color: "var(--indigo)" },
  battery: { icon: BatteryCharging, color: "var(--green)" },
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

  const missing = missingPermissions(state, cap);
  const grant = async (id: PermissionId) => {
    switch (id) {
      case "notifications": return app.setCapsuleStatus(await capsuleApi.requestPermissions());
      case "calendar": return app.setCapsuleStatus(await capsuleApi.requestCalendar());
      case "liveUpdates": return capsuleApi.openLiveUpdateSettings();
      case "exactAlarms": return capsuleApi.openExactAlarmSettings();
      case "fullScreen": return capsuleApi.openFullScreenSettings();
      case "dnd": return capsuleApi.openDndSettings();
      case "overlay": return capsuleApi.openOverlaySettings();
      case "battery": return capsuleApi.requestBatteryExemption();
    }
  };

  return (
    <>
    <Page title="Settings" back="Today" onBack={ctx.onBack}>
      {missing.length > 0 && (
        <>
          <p className="group-title">Permissions</p>
          <ul className="group">
            {missing.map((m) => {
              const { icon: Icon, color } = PERM_LOOK[m.id];
              return (
                <Row key={m.id} icon={<Icon size={16} />} color={color} label={m.label} sub={m.sub} onClick={() => (haptic("light"), void grant(m.id))}>
                  <span className="cell__value tint">Allow</span>
                </Row>
              );
            })}
          </ul>
        </>
      )}

      <p className="group-title">Notifications</p>
      <ul className="group">
        <Row icon={<Radio size={16} />} color="var(--blue)" label="Live Update" sub="What's next in the status bar and on the lock screen. Tap it for today">
          <Switch checked={s.dailyCapsuleEnabled} onChange={(v) => update({ dailyCapsuleEnabled: v })} label="Live Update" />
        </Row>
        {s.dailyCapsuleEnabled && (
          <>
            <Row icon={<Radio size={16} />} color="var(--teal)" label="Status-bar chip" sub={s.live.promote === "always" ? "Always next to the clock" : "Countdowns, late tasks, routines, focus, meetings"}>
              <ValuePill value={s.live.promote} options={[{ value: "matters" as const, label: "When it matters" }, { value: "always" as const, label: "Always" }]} onChange={(v) => setLive({ promote: v })} label="Status-bar chip" />
            </Row>
            <Row icon={<Lock size={16} />} color="var(--gray)" label="Lock screen" sub={LOCK_SUB[s.live.lockScreen]}>
              <ValuePill value={s.live.lockScreen} options={[{ value: "full" as const, label: "Everything" }, { value: "count" as const, label: "Count only" }, { value: "hidden" as const, label: "Hidden" }]} onChange={(v) => setLive({ lockScreen: v })} label="Lock screen" />
            </Row>
            {(cap?.sdkInt ?? 0) >= 37 && (
              <Row icon={<Gauge size={16} />} color="var(--purple)" label="Style" sub={s.live.style === "numbers" ? "Big numbers, easy to read on the always-on display" : "A timeline of your day"}>
                <ValuePill value={s.live.style} options={[{ value: "timeline" as const, label: "Timeline" }, { value: "numbers" as const, label: "Numbers" }]} onChange={(v) => setLive({ style: v })} label="Style" />
              </Row>
            )}
            <Row icon={<CalendarDays size={16} />} color="var(--red)" label="Calendar on the timeline" sub="Today's events as blocks, and a countdown to the next one. Read on your phone, never saved">
              <Switch checked={s.live.calendar} onChange={(v) => void setCalendar(v)} label="Calendar on the timeline" />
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
        <Row icon={<Bell size={16} />} color="var(--red)" label="Reminders" sub="At a task's time">
          <Switch checked={s.remindersEnabled} onChange={(v) => update({ remindersEnabled: v })} label="Reminders" />
        </Row>
        <Row icon={<Clock size={16} />} color="var(--orange)" label="End-of-day nudge" sub="If tasks are still open">
          {s.eodWarningEnabled && <ValuePill value={s.eodWarningHours} options={EOD_HOURS} quick={[1, 2, 3]} onChange={(v) => update({ eodWarningHours: v })} label="Hours before the day ends" />}
          <Switch checked={s.eodWarningEnabled} onChange={(v) => update({ eodWarningEnabled: v })} label="End-of-day nudge" />
        </Row>
        <Row icon={<Sunrise size={16} />} color="var(--yellow)" label="Morning brief" sub="What today holds">
          {s.briefEnabled && <TimePill value={s.briefTime} onChange={(v) => v && update({ briefTime: v })} label="Morning brief time" quick={QUICK.morning} />}
          <Switch checked={s.briefEnabled} onChange={(v) => update({ briefEnabled: v })} label="Morning brief" />
        </Row>
        <Row icon={<Moon size={16} />} color="var(--indigo)" label="Plan tomorrow" sub="End of day: what's left and what's next">
          {s.checkEnabled && <TimePill value={s.checkTime} onChange={(v) => v && update({ checkTime: v })} label="Plan tomorrow time" quick={QUICK.evening} />}
          <Switch checked={s.checkEnabled} onChange={(v) => update({ checkEnabled: v })} label="Plan tomorrow" />
        </Row>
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
          <ValuePill value={s.dailyResetHour} options={[0, 1, 2, 3, 4, 5, 6].map((h) => ({ value: h, label: `${String(h).padStart(2, "0")}:00` }))} quick={[0, 3, 4]} onChange={(v) => update({ dailyResetHour: v })} label="New day starts at" />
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
          <ValuePill value={s.keepFinishedDays} options={([0, 30, 90, 365, null] as KeepFinished[]).map((k) => ({ value: k, label: keepLabel(k) }))} onChange={setKeep} label="Keep finished tasks" />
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
