import { AnimatePresence, motion, useDragControls } from "motion/react";
import { ReactNode, useEffect } from "react";
import { useBackLayer } from "../lib/backStack";
import { haptic } from "../lib/haptics";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Accessible name. */
  label: string;
  /** Header: [left, title, right]. */
  header?: { left?: ReactNode; title?: ReactNode; right?: ReactNode };
  /** Take most of the screen instead of fitting the content. */
  tall?: boolean;
}

/** iOS-style card sheet: springs up, drags down to dismiss, closes on back. */
export function Sheet({ open, onClose, children, label, header, tall }: SheetProps) {
  const controls = useDragControls();
  useBackLayer(open, onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="backdrop"
          className="scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
        >
          <motion.div
            className={`sheet${tall ? " sheet--tall" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40, mass: 0.9 }}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.9 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) {
                haptic("light");
                onClose();
              }
            }}
          >
            <div className="sheet__grab-area" onPointerDown={(e) => controls.start(e)}>
              <div className="sheet__grab" />
              {header && (
                <div className="sheet__head">
                  <div className="sheet__head-side">{header.left}</div>
                  <div className="sheet__title">{header.title}</div>
                  <div className="sheet__head-side sheet__head-side--end">{header.right}</div>
                </div>
              )}
            </div>
            <div className="sheet__body">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={(e) => {
        e.stopPropagation();
        haptic(checked ? "toggleOff" : "toggleOn");
        onChange(!checked);
      }}
    >
      <motion.span className="switch__knob" layout transition={{ type: "spring", stiffness: 700, damping: 35 }} />
    </button>
  );
}
