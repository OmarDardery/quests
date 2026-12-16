import { Copy, RotateCcw, TriangleAlert } from "lucide-react";
import { useState } from "react";

interface Props {
  error: string;
  raw: string | null;
  onStartOver: () => void;
}

/** Shown when a save exists but can't be read, so it is never silently overwritten. */
export function BootRecovery({ error, raw, onStartOver }: Props) {
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const copy = async () => {
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="onb" role="alertdialog" aria-labelledby="boot-title">
      <TriangleAlert size={34} color="var(--danger)" />
      <h1 id="boot-title">
        Save file
        <br />
        <em>needs attention</em>
      </h1>
      <p className="onb__lead">
        {error}. Your old data is still on this device. Copy it before starting over, so you can restore it later from
        Profile → Restore backup.
      </p>
      <div className="onb__content" />
      <div className="stack" style={{ marginTop: 20 }}>
        {raw && (
          <button type="button" className="btn btn--block" style={{ height: 54 }} onClick={() => void copy()}>
            <Copy size={18} /> {copied ? "Copied to clipboard" : "Copy save data"}
          </button>
        )}
        <button
          type="button"
          className={`btn btn--block ${confirm ? "btn--danger" : "btn--quiet"}`}
          style={{ height: 54 }}
          onClick={() => (confirm ? onStartOver() : setConfirm(true))}
        >
          <RotateCcw size={18} /> {confirm ? "Tap again to replace it" : "Start over"}
        </button>
      </div>
    </div>
  );
}
