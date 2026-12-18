import { motion } from "motion/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clockOf } from "../engine";
import { haptic } from "../lib/haptics";
import type { DialMark, DialModel, DialSegment } from "../types/quests";

type Which = "wake" | "bed";

export interface DialProps {
  model: DialModel;
  variant: "arc" | "full";
  /** Tap a task's dot. */
  onOpen?: (id: string) => void;
  /** Tap the arc (outside a dot). */
  onExpand?: () => void;
  /** Wake or bed handle released at a new time (full dial, planner on). */
  onSleepTime?: (which: Which, time: string) => void;
}

const TAU = Math.PI * 2;
const SEG_CLASS: Record<DialSegment["kind"], string> = {
  sleep: "dial-seg--sleep",
  winddown: "dial-seg--winddown",
  morning: "dial-seg--morning",
  evening: "dial-seg--evening",
};
const SEG_NAME: Record<DialSegment["kind"], string> = { sleep: "Sleep", winddown: "Wind down", morning: "Morning routine", evening: "Evening routine" };

/** Point at angle `a` (radians, clockwise from 12 o'clock). */
function polar(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  if (a1 - a0 >= TAU - 1e-6) a1 = a0 + TAU - 1e-4;
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const hhmmOf = (min: number) => {
  const m = ((Math.round(min / 15) * 15) % 1440 + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

function markLabel(m: DialMark) {
  return `${clockOf(m.at)} ${m.title}${m.done ? ", done" : m.next ? ", next" : ""}`;
}

function Dot({ m, x, y, onOpen }: { m: DialMark; x: number; y: number; onOpen?: (id: string) => void }) {
  const r = m.next ? 7 : 5.5;
  const open = () => {
    haptic("selection");
    onOpen?.(m.id);
  };
  return (
    <g
      className={`dial-dot${m.next ? " dial-dot--next" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={markLabel(m)}
      onClick={(e) => (e.stopPropagation(), open())}
      onKeyDown={(e: KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), e.stopPropagation(), open())}
    >
      <circle cx={x} cy={y} r={15} fill="transparent" />
      {m.next && <circle cx={x} cy={y} r={r + 4} fill="none" stroke={m.color} strokeOpacity={0.35} strokeWidth={2} />}
      <circle cx={x} cy={y} r={r} fill={m.done ? m.color : "var(--card)"} stroke={m.color} strokeWidth={2.5} />
    </g>
  );
}

/** The Today header: a shallow arc across the width, now −2 h to now +4 h. */
function ArcDial({ model, onOpen, onExpand }: DialProps) {
  const W = 340;
  const H = 128;
  const theta = (35 * Math.PI) / 180;
  const R = (W / 2 - 22) / Math.sin(theta);
  const cx = W / 2;
  const cy = 34 + R;
  const span = model.to - model.from;
  const ang = (ms: number) => -theta + ((ms - model.from) / span) * 2 * theta;
  const hours: number[] = [];
  for (let h = Math.ceil(model.from / 3_600_000) * 3_600_000; h <= model.to; h += 3_600_000) hours.push(h);
  const next = model.marks.find((m) => m.next);
  const now = polar(cx, cy, R, ang(model.now));
  const nowOut = polar(cx, cy, R + 13, ang(model.now));
  const nowIn = polar(cx, cy, R - 13, ang(model.now));

  return (
    <svg
      className="dial dial--arc"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Today from ${clockOf(model.from)} to ${clockOf(model.to)}${next ? `. Next: ${markLabel(next)}` : ""}`}
      onClick={() => onExpand?.()}
    >
      <path d={arcPath(cx, cy, R, -theta, theta)} className="dial-track" />
      {model.segments.map((s, i) => (
        <path key={i} d={arcPath(cx, cy, R, ang(s.from), ang(s.to))} className={`dial-seg ${SEG_CLASS[s.kind]}`}>
          <title>{SEG_NAME[s.kind]}</title>
        </path>
      ))}
      <path d={arcPath(cx, cy, R, -theta, ang(model.now))} className="dial-past" />
      {hours.map((h) => {
        const p = polar(cx, cy, R + 20, ang(h));
        return (
          <text key={h} x={p.x} y={p.y} className="dial-hour" textAnchor="middle" dominantBaseline="middle">
            {clockOf(h).slice(0, 2)}
          </text>
        );
      })}
      <line x1={nowOut.x} y1={nowOut.y} x2={nowIn.x} y2={nowIn.y} className="dial-now" />
      <circle cx={now.x} cy={now.y} r={3.5} className="dial-now-dot" />
      {model.marks.map((m) => {
        const p = polar(cx, cy, R - m.lane * 17, ang(m.at));
        return <Dot key={`${m.id}@${m.at}`} m={m} x={p.x} y={p.y} onOpen={onOpen} />;
      })}
      <text x={cx} y={H - 22} className="dial-next" textAnchor="middle">
        {next ? (
          <>
            <tspan className="dial-next__time">{clockOf(next.at)}</tspan>
            <tspan dx={6}>{next.title.length > 30 ? `${next.title.slice(0, 29)}…` : next.title}</tspan>
          </>
        ) : (
          <tspan className="dial-next__none">Nothing timed ahead</tspan>
        )}
      </text>
    </svg>
  );
}

/** The whole day: 24 h ring, 00:00 at the top. */
function FullDial({ model, onOpen, onSleepTime }: DialProps) {
  const S = 320;
  const c = S / 2;
  const R = 116;
  const span = model.to - model.from;
  const ang = (ms: number) => ((ms - model.from) / span) * TAU;
  const angOfClock = (hhmm: string) => (minutesOf(hhmm) / 1440) * TAU;
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ which: Which; time: string } | null>(null);
  const next = model.marks.find((m) => m.next);
  const handIn = polar(c, c, R - 52, ang(model.now));
  const handOut = polar(c, c, R + 10, ang(model.now));
  const onRing = polar(c, c, R, ang(model.now));

  const timeAt = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * S - c;
    const y = ((e.clientY - box.top) / box.height) * S - c;
    const a = (Math.atan2(x, -y) + TAU) % TAU;
    return hhmmOf((a / TAU) * 1440);
  };
  const handle = (which: Which, value: string) => {
    const shown = drag?.which === which ? drag.time : value;
    const p = polar(c, c, R, angOfClock(shown));
    return (
      <g
        key={which}
        className={`dial-handle dial-handle--${which}`}
        role="slider"
        tabIndex={0}
        aria-label={which === "wake" ? "Wake time" : "Bed time"}
        aria-valuetext={shown}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          setDrag({ which, time: value });
          haptic("light");
        }}
        onPointerMove={(e) => {
          if (drag?.which !== which) return;
          const t = timeAt(e);
          if (t !== drag.time) {
            haptic("selection");
            setDrag({ which, time: t });
          }
        }}
        onPointerUp={() => {
          if (drag?.which === which && drag.time !== value) onSleepTime?.(which, drag.time);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 15 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -15 : 0;
          if (step) (e.preventDefault(), onSleepTime?.(which, hhmmOf(minutesOf(value) + step)));
        }}
      >
        <circle cx={p.x} cy={p.y} r={20} fill="transparent" />
        <circle cx={p.x} cy={p.y} r={12} className="dial-handle__knob" />
        <text x={p.x} y={p.y + 0.5} textAnchor="middle" dominantBaseline="middle" className="dial-handle__glyph">
          {which === "wake" ? "☀" : "☾"}
        </text>
      </g>
    );
  };

  return (
    <svg ref={svg} className="dial dial--full" viewBox={`0 0 ${S} ${S}`} role="group" aria-label="Your day">
      <circle cx={c} cy={c} r={R} className="dial-track dial-track--full" />
      {model.segments.map((s, i) => (
        <path key={i} d={arcPath(c, c, R, ang(s.from), ang(s.to))} className={`dial-seg dial-seg--full ${SEG_CLASS[s.kind]}`}>
          <title>{`${SEG_NAME[s.kind]} ${clockOf(s.from)}–${clockOf(s.to)}`}</title>
        </path>
      ))}
      {Array.from({ length: 24 }, (_, h) => {
        const a = (h / 24) * TAU;
        const major = h % 6 === 0;
        const p0 = polar(c, c, R + 15, a);
        const p1 = polar(c, c, R + (major ? 22 : 19), a);
        const t = polar(c, c, R + 34, a);
        return (
          <g key={h}>
            <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} className={major ? "dial-tick dial-tick--major" : "dial-tick"} />
            {major && (
              <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="middle" className="dial-hour">
                {String(h).padStart(2, "0")}
              </text>
            )}
          </g>
        );
      })}
      <motion.line
        initial={false}
        animate={{ x1: handIn.x, y1: handIn.y, x2: handOut.x, y2: handOut.y }}
        transition={{ type: "spring", stiffness: 80, damping: 18 }}
        className="dial-hand"
      />
      <circle cx={onRing.x} cy={onRing.y} r={4.5} className="dial-now-dot" />
      {model.marks.map((m) => {
        const p = polar(c, c, R - m.lane * 14, ang(m.at));
        return <Dot key={`${m.id}@${m.at}`} m={m} x={p.x} y={p.y} onOpen={onOpen} />;
      })}
      {model.wake && handle("wake", model.wake)}
      {model.bed && handle("bed", model.bed)}
      <text x={c} y={c - 26} textAnchor="middle" className="dial-centre__time">
        {drag ? drag.time : clockOf(model.now)}
      </text>
      <text x={c} y={c + 30} textAnchor="middle" className="dial-centre__sub">
        {drag ? (drag.which === "wake" ? "Wake" : "Bed") : next ? `Next ${clockOf(next.at)} · ${next.title.length > 18 ? `${next.title.slice(0, 17)}…` : next.title}` : model.untimed ? "" : "Nothing timed ahead"}
      </text>
      {!drag && model.untimed > 0 && (
        <text x={c} y={c + (next ? 48 : 30)} textAnchor="middle" className="dial-centre__sub">
          {model.untimed} untimed
        </text>
      )}
    </svg>
  );
}

export function Dial(props: DialProps) {
  return props.variant === "arc" ? <ArcDial {...props} /> : <FullDial {...props} />;
}
