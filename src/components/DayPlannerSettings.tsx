import { AlarmClock, BedDouble, ChevronRight, Clock, ListChecks, Maximize, Moon, Music, Sun, Sunrise, Sunset, Timer, Vibrate, VolumeX } from "lucide-react";
import { ReactNode } from "react";
import { capsuleApi } from "../lib/bridge";
import { AppSettings, CapsuleStatus, PlannerSettings } from "../types/quests";
import { Switch } from "./Sheet";

const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);
const withCurrent = (opts: string[], cur: string) => (opts.includes(cur) ? opts : [...opts, cur].sort());

export function Row({ icon, color, label, sub, children, onClick }: { icon: ReactNode; color: string; label: string; sub?: string; children?: ReactNode; onClick?: () => void }) {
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

export function TimeSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select className="select-plain" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {withCurrent(TIMES, value).map((t) => <option key={t} value={t}>{t}</option>)}
    </select>
  );
}

interface Props {
  s: AppSettings;
  cap: CapsuleStatus | null;
  update: (patch: Partial<AppSettings>) => void;
  onEditRoutine: (kind: "morning" | "evening") => void;
  /** The routine's steps, for the row's subtitle. */
  steps: (kind: "morning" | "evening") => string;
  onToast: (msg: string) => void;
}

/** Settings → Day planner. */
export function DayPlannerSettings({ s, cap, update, onEditRoutine, onToast, steps }: Props) {
  const p = s.planner;
  const set = (patch: Partial<PlannerSettings>) => update({ planner: { ...p, ...patch } });
  const alarm = (patch: Partial<PlannerSettings["alarm"]>) => set({ alarm: { ...p.alarm, ...patch } });
  const android = !!cap?.supported && cap.platform === "android";
  const pickSound = async () => {
    try {
      const r = await capsuleApi.pickAlarmSound(p.alarm.sound);
      if (r) alarm({ sound: r.uri, soundTitle: r.uri ? r.title : null });
    } catch (e) {
      onToast(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <p className="group-title">Day planner</p>
      <ul className="group">
        <Row icon={<Sunrise size={16} />} color="var(--orange)" label="Day planner" sub="Wake and bed times, a wake alarm, routines and quiet nights">
          <Switch checked={p.enabled} onChange={(v) => set({ enabled: v })} label="Day planner" />
        </Row>
        {p.enabled && (
          <>
            <Row icon={<Sun size={16} />} color="var(--yellow)" label="Weekdays" sub="Wake · bed">
              <span className="time-pair">
                <TimeSelect value={p.wake} onChange={(v) => set({ wake: v })} label="Weekday wake" />
                <TimeSelect value={p.bed} onChange={(v) => set({ bed: v })} label="Weekday bed" />
              </span>
            </Row>
            <Row icon={<Sun size={16} />} color="var(--orange)" label="Weekends" sub="Saturday and Sunday · Friday and Saturday nights">
              <span className="time-pair">
                <TimeSelect value={p.weekendWake} onChange={(v) => set({ weekendWake: v })} label="Weekend wake" />
                <TimeSelect value={p.weekendBed} onChange={(v) => set({ weekendBed: v })} label="Weekend bed" />
              </span>
            </Row>
            <Row icon={<Sunset size={16} />} color="var(--purple)" label="Wind down" sub="Before bed">
              <select className="select-plain" value={p.windDownMinutes} onChange={(e) => set({ windDownMinutes: Number(e.target.value) })} aria-label="Wind down">
                {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </Row>
            <Row icon={<Sunrise size={16} />} color="var(--yellow)" label="Morning routine" sub="After waking">
              <Switch checked={p.morningRoutine} onChange={(v) => set({ morningRoutine: v })} label="Morning routine" />
            </Row>
            {p.morningRoutine && (
              <Row icon={<ListChecks size={16} />} color="var(--yellow)" label="Morning steps" sub={steps("morning")} onClick={() => onEditRoutine("morning")}>
                <ChevronRight size={18} className="cell__chev" />
              </Row>
            )}
            <Row icon={<Moon size={16} />} color="var(--indigo)" label="Evening routine" sub="At wind-down">
              <Switch checked={p.eveningRoutine} onChange={(v) => set({ eveningRoutine: v })} label="Evening routine" />
            </Row>
            {p.eveningRoutine && (
              <Row icon={<ListChecks size={16} />} color="var(--indigo)" label="Evening steps" sub={steps("evening")} onClick={() => onEditRoutine("evening")}>
                <ChevronRight size={18} className="cell__chev" />
              </Row>
            )}
            <Row icon={<VolumeX size={16} />} color="var(--gray)" label="Quiet at night" sub="Reminders during sleep wait for morning. The alarm always rings">
              <Switch checked={p.quietAtNight} onChange={(v) => set({ quietAtNight: v })} label="Quiet at night" />
            </Row>
            {s.islandEnabled && <Row icon={<BedDouble size={16} />} color="var(--indigo)" label="Bubble while asleep">
              <select className="select-plain" value={p.sleepIsland} onChange={(e) => set({ sleepIsland: e.target.value as PlannerSettings["sleepIsland"] })} aria-label="Bubble while asleep">
                <option value="moon">Dim moon</option>
                <option value="hidden">Hidden</option>
              </select>
            </Row>}
          </>
        )}
      </ul>

      {p.enabled && (
        <>
          <p className="group-title">Wake alarm</p>
          <ul className="group">
            <Row icon={<AlarmClock size={16} />} color="var(--red)" label="Wake alarm" sub="Rings at your wake time, over the lock screen">
              <Switch checked={p.alarm.enabled} onChange={(v) => alarm({ enabled: v })} label="Wake alarm" />
            </Row>
            {p.alarm.enabled && (
              <>
                {android && !cap!.exactAlarmsAllowed && (
                  <Row icon={<Clock size={16} />} color="var(--red)" label="Alarms & reminders is off" sub="The alarm may be late. Tap to allow" onClick={() => void capsuleApi.openExactAlarmSettings()}>
                    <ChevronRight size={18} className="cell__chev" />
                  </Row>
                )}
                {android && cap!.fullScreenAllowed === false && (
                  <Row icon={<Maximize size={16} />} color="var(--red)" label="Full-screen alarm is off" sub="The alarm shows as a notification instead. Tap to allow" onClick={() => void capsuleApi.openFullScreenSettings()}>
                    <ChevronRight size={18} className="cell__chev" />
                  </Row>
                )}
                <Row icon={<Music size={16} />} color="var(--pink)" label="Sound" sub={p.alarm.soundTitle ?? "Default alarm sound"} onClick={android ? () => void pickSound() : undefined}>
                  {android && <ChevronRight size={18} className="cell__chev" />}
                </Row>
                <Row icon={<Timer size={16} />} color="var(--teal)" label="Snooze">
                  <select className="select-plain" value={p.alarm.snoozeMinutes} onChange={(e) => alarm({ snoozeMinutes: Number(e.target.value) })} aria-label="Snooze">
                    {[5, 9, 10, 15].map((m) => <option key={m} value={m}>{m} min</option>)}
                  </select>
                </Row>
                <Row icon={<Vibrate size={16} />} color="var(--pink)" label="Vibrate">
                  <Switch checked={p.alarm.vibrate} onChange={(v) => alarm({ vibrate: v })} label="Vibrate" />
                </Row>
                <Row icon={<Sunrise size={16} />} color="var(--orange)" label="Gentle start" sub="Volume rises over 30 seconds">
                  <Switch checked={p.alarm.gradual} onChange={(v) => alarm({ gradual: v })} label="Gentle start" />
                </Row>
              </>
            )}
          </ul>
        </>
      )}
    </>
  );
}
