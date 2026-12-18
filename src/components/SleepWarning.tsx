import { Moon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { haptic } from "../lib/haptics";

export interface SleepConflict {
  from: string;
  to: string;
  suggest: { date: string; time: string };
}

/** "That's during sleep (23:00–07:00)" with Keep and Move to morning. */
export function SleepWarning({ conflict, onMove }: { conflict: SleepConflict | null; onMove: (s: SleepConflict["suggest"]) => void }) {
  const [kept, setKept] = useState<string | null>(null);
  const key = conflict ? `${conflict.from}-${conflict.to}-${conflict.suggest.date}` : null;
  const show = conflict && kept !== key;
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div className="sleep-warn" role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
          <div className="sleep-warn__inner">
            <Moon size={16} />
            <span className="sleep-warn__text">That's during sleep ({conflict.from}–{conflict.to})</span>
            <button type="button" className="sleep-warn__btn" onClick={() => (haptic("selection"), setKept(key))}>Keep</button>
            <button type="button" className="sleep-warn__btn sleep-warn__btn--main" onClick={() => (haptic("selection"), onMove(conflict.suggest))}>
              Move to morning
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
