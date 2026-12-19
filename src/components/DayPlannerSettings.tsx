import { AlarmClock, BedDouble, ChevronRight, ListChecks, Moon, Music, Sun, Sunrise, Sunset, Timer, Vibrate, VolumeX } from "lucide-react";
import { ReactNode } from "react";
import { capsuleApi } from "../lib/bridge";
import { AppSettings, CapsuleStatus, PlannerSettings } from "../types/quests";
import { minuteOptions, QUICK, TimePill, ValuePill } from "./Pickers";
import { Switch } from "./Sheet";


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

/** A required time (never empty). */
export function TimeSelect({ value, onChange, label, quick }: { value: string; onChange: (v: string) => void; label: string; quick?: string[] }) {
  return <TimePill value={value} onChange={(v) => v && onChange(v)} label={label} quick={quick} />;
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
                <TimeSelect value={p.wake} onChange={(v) => set({ wake: v })} label="Weekday wake" quick={QUICK.wake} />
                <TimeSelect value={p.bed} onChange={(v) => set({ bed: v })} label="Weekday bed" quick={QUICK.bed} />
              </span>
            </Row>
            <Row icon={<Sun size={16} />} color="var(--orange)" label="Weekends" sub="Saturday and Sunday · Friday and Saturday nights">
              <span className="time-pair">
                <TimeSelect value={p.weekendWake} onChange={(v) => set({ weekendWake: v })} label="Weekend wake" quick={QUICK.wake} />
                <TimeSelect value={p.weekendBed} onChange={(v) => set({ weekendBed: v })} label="Weekend bed" quick={QUICK.bed} />
              </span>
            </Row>
            <Row icon={<Sunset size={16} />} color="var(--purple)" label="Wind down" sub="Before bed">
              <ValuePill value={p.windDownMinutes} options={minuteOptions([10, 15, 20, 30, 45, 60, 90, 120])} quick={[15, 30, 60]} onChange={(v) => set({ windDownMinutes: v })} label="Wind down" />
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
              <ValuePill value={p.sleepIsland} options={[{ value: "moon" as const, label: "Dim moon" }, { value: "hidden" as const, label: "Hidden" }]} onChange={(v) => set({ sleepIsland: v })} label="Bubble while asleep" />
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
                <Row icon={<Music size={16} />} color="var(--pink)" label="Sound" sub={p.alarm.soundTitle ?? "Default alarm sound"} onClick={android ? () => void pickSound() : undefined}>
                  {android && <ChevronRight size={18} className="cell__chev" />}
                </Row>
                <Row icon={<Timer size={16} />} color="var(--teal)" label="Snooze">
                  <ValuePill value={p.alarm.snoozeMinutes} options={minuteOptions([3, 5, 7, 9, 10, 15, 20, 30])} quick={[5, 9, 15]} onChange={(v) => alarm({ snoozeMinutes: v })} label="Snooze" />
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
