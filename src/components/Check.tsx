import { motion } from "motion/react";

interface Props {
  done: boolean;
  color: string;
  label: string;
  onToggle?: () => void;
  /** Dashed and inert: a repeat shown on a future day. */
  preview?: boolean;
}

/** Round checkbox in the list colour. Fills with a spring and draws its tick. */
export function Check({ done, color, label, onToggle, preview }: Props) {
  if (preview) return <span className="check check--preview" style={{ borderColor: color }} aria-hidden />;
  return (
    <motion.button
      type="button"
      className="check"
      aria-pressed={done}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle?.();
      }}
      whileTap={{ scale: 0.82 }}
      transition={{ type: "spring", stiffness: 600, damping: 30 }}
      style={{ borderColor: done ? color : undefined }}
    >
      <motion.span
        className="check__fill"
        initial={false}
        animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 26 }}
        style={{ background: color }}
      />
      <svg viewBox="0 0 24 24" width="16" height="16" className="check__tick" aria-hidden>
        <motion.path
          d="M6 12.5l4 4 8-9"
          fill="none"
          stroke="#fff"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ duration: done ? 0.28 : 0.12, delay: done ? 0.06 : 0, ease: "easeOut" }}
        />
      </svg>
    </motion.button>
  );
}
