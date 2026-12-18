import { motion } from "motion/react";

/** Activity-style ring. */
export function ProgressRing({ value, size = 64, stroke = 8, color = "var(--tint)" }: { value: number; size?: number; stroke?: number; color?: string }) {
  const r = (size - stroke) / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: Math.max(0.0001, Math.min(1, value)) }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        style={{ rotate: -90, transformOrigin: "50% 50%" }}
      />
    </svg>
  );
}
