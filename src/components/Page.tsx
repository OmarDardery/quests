import { ChevronLeft } from "lucide-react";
import { motion } from "motion/react";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useBackLayer } from "../lib/backStack";

interface Props {
  title: string;
  titleColor?: string;
  back: string;
  onBack: () => void;
  right?: ReactNode;
  children: ReactNode;
}

/** A pushed page: slides in from the right, large title collapses into the nav bar on scroll. */
export function Page({ title, titleColor, back, onBack, right, children }: Props) {
  useBackLayer(true, onBack);
  const ref = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setCompact(el.scrollTop > 36);
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);
  return (
    <motion.div
      className="page page--pushed"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 380, damping: 40 }}
    >
      <div className="navbar" data-compact={compact}>
        <button type="button" className="navbar__back" onClick={onBack}>
          <ChevronLeft size={26} strokeWidth={2.4} />
          <span>{back}</span>
        </button>
        <span className="navbar__title">{title}</span>
        <div className="navbar__right">{right}</div>
      </div>
      <div className="page__scroll" ref={ref}>
        <h1 className="large-title" style={{ color: titleColor }}>{title}</h1>
        {children}
      </div>
    </motion.div>
  );
}
