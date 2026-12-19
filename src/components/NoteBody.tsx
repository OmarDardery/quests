import { Check } from "lucide-react";
import { Fragment, MouseEvent } from "react";
import { noteLines } from "../engine/notes";
import { capsuleApi } from "../lib/bridge";
import { haptic } from "../lib/haptics";
import { Note } from "../types/quests";

const URL = /(https?:\/\/[^\s]+)/gi;

/** Text with its web links tappable; links open in the browser. */
function Linked({ text }: { text: string }) {
  const open = (e: MouseEvent, url: string) => {
    e.preventDefault();
    e.stopPropagation();
    void capsuleApi.openUrl(url).catch(() => {});
  };
  return (
    <>
      {text.split(URL).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} className="note-link" onClick={(e) => open(e, part)}>
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}

/** A note read-only, with "- [ ]" lines as tappable checklist items. */
export function NoteBody({ note, onToggle }: { note: Note; onToggle: (line: number) => void }) {
  return (
    <div className="note-body">
      {noteLines(note.body).map((l, i) =>
        l.kind === "check" ? (
          <button key={i} type="button" className="note-check" aria-pressed={l.done} onClick={(e) => (e.stopPropagation(), haptic(l.done ? "light" : "success"), onToggle(i))}>
            <span className="note-check__box">{l.done && <Check size={13} strokeWidth={3} />}</span>
            <span className="note-check__text"><Linked text={l.text} /></span>
          </button>
        ) : l.text.trim() ? (
          <p key={i} className="note-line"><Linked text={l.text} /></p>
        ) : (
          <div key={i} className="note-gap" />
        )
      )}
    </div>
  );
}
