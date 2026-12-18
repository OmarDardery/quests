import { BedDouble, CloudSun, Coffee, Moon, Plane } from "lucide-react";
import { ReactNode, useEffect, useState } from "react";
import type { DisruptInput } from "../engine/actions";
import { haptic } from "../lib/haptics";
import { DisruptionKind } from "../types/quests";
import { Sheet, Switch } from "./Sheet";

const OPTIONS: { kind: DisruptionKind; icon: ReactNode; title: string; sub: string; color: string }[] = [
  { kind: "slept-in", icon: <Coffee size={18} />, title: "Slept in", sub: "Your day starts now. Morning routine skipped; earlier times cleared", color: "var(--orange)" },
  { kind: "late-night", icon: <Moon size={18} />, title: "Late night", sub: "Bed later tonight; wind-down and evening routine follow", color: "var(--indigo)" },
  { kind: "out", icon: <Plane size={18} />, title: "Out all day", sub: "Repeats and routines paused; reminders quiet for a while", color: "var(--teal)" },
  { kind: "off", icon: <CloudSun size={18} />, title: "Off day", sub: "Everything repeating paused. Your streak is safe", color: "var(--green)" },
];

const QUIET = ["12:00", "15:00", "18:00", "20:00"];

export function DisruptSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (d: DisruptInput) => void }) {
  const [step, setStep] = useState<DisruptionKind | null>(null);
  const [lateBy, setLateBy] = useState(2);
  const [moveAlarm, setMoveAlarm] = useState(false);
  useEffect(() => {
    if (open) setStep(null);
  }, [open]);
  const pick = (d: DisruptInput) => {
    haptic("success");
    onPick(d);
  };
  return (
    <Sheet open={open} onClose={onClose} label="Disrupt today">
      <div className="disrupt">
        <h2 className="disrupt__title"><BedDouble size={20} /> Disrupt today</h2>
        <p className="footnote">Bend today around what happened. It only lasts today, never costs a shield, and you can undo it.</p>
        {step === null && (
          <ul className="group">
            {OPTIONS.map((o) => (
              <li key={o.kind}>
                <button
                  type="button"
                  className="cell"
                  onClick={() => {
                    haptic("selection");
                    if (o.kind === "late-night" || o.kind === "out") setStep(o.kind);
                    else pick({ kind: o.kind });
                  }}
                >
                  <span className="tile-icon" style={{ background: o.color }}>{o.icon}</span>
                  <span className="cell__main">
                    <span className="cell__label">{o.title}</span>
                    <span className="cell__sub">{o.sub}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {step === "late-night" && (
          <>
            <p className="group-title">How much later?</p>
            <div className="segmented" role="tablist">
              {[1, 2, 3].map((h) => (
                <button key={h} type="button" role="tab" aria-selected={lateBy === h} onClick={() => (haptic("selection"), setLateBy(h))}>
                  +{h} h
                  {lateBy === h && <span className="segmented__pill" />}
                </button>
              ))}
            </div>
            <ul className="group disrupt__gap">
              <li>
                <div className="cell">
                  <span className="cell__main"><span className="cell__label">Move tomorrow's alarm too</span></span>
                  <Switch checked={moveAlarm} onChange={setMoveAlarm} label="Move tomorrow's alarm too" />
                </div>
              </li>
            </ul>
            <button type="button" className="btn-wide" onClick={() => pick({ kind: "late-night", lateBy, moveAlarm })}>Late night</button>
          </>
        )}
        {step === "out" && (
          <>
            <p className="group-title">Quiet reminders until</p>
            <ul className="group">
              {QUIET.map((t) => (
                <li key={t}>
                  <button type="button" className="cell" onClick={() => pick({ kind: "out", at: t })}>
                    <span className="cell__main"><span className="cell__label">{t}</span></span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="cell" onClick={() => pick({ kind: "out", at: null })}>
                  <span className="cell__main"><span className="cell__label">Don't quiet reminders</span></span>
                </button>
              </li>
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
