import { Check, ClipboardPaste, Copy, Send, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AI_APPS, AI_INSTRUCTIONS, buildBrainDumpPrompt, parseTasksReply, SKILL_MD } from "../engine/ai";
import { describeRepeat } from "../engine/schedule";
import { dayLabel } from "../lib/format";
import { capsuleApi } from "../lib/bridge";
import { zip } from "../lib/zip";
import { AppState, CapsuleStatus, UpsertTaskPayload } from "../types/quests";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  state: AppState;
  today: string;
  capsule: CapsuleStatus | null;
  onClose: () => void;
  onImport: (tasks: UpsertTaskPayload[]) => void;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function base64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/**
 * Brain dump: write everything down, send it to Claude, ChatGPT or Gemini with the prompt typed in,
 * then share the reply back (Share → Add to Quests adds every task) or paste it here to pick.
 */
export function BrainDumpSheet({ open, state, today, capsule, onClose, onImport }: Props) {
  const [dump, setDump] = useState("");
  const [reply, setReply] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<boolean[]>([]);

  useEffect(() => {
    if (!open) return;
    setReply("");
    setNote(null);
    setError(null);
  }, [open]);

  const native = !!capsule?.supported;
  const apps = AI_APPS.filter((a) => capsule?.aiApps?.includes(a.pkg));
  const prompt = useMemo(() => buildBrainDumpPrompt(dump, today, state), [dump, today, state]);
  const canSend = dump.trim().length > 2;

  const parsed = useMemo(() => {
    if (!reply.trim()) return null;
    try {
      return { ok: true as const, ...parseTasksReply(reply, today, state) };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : String(e) };
    }
  }, [reply, today, state]);
  const shownError = error ?? (parsed && !parsed.ok ? parsed.message : null);

  useEffect(() => {
    if (parsed?.ok) setPicked(parsed.tasks.map(() => true));
  }, [parsed]);

  const sendTo = async (pkg: string | null, name: string) => {
    setError(null);
    try {
      await capsuleApi.sendText(prompt, pkg);
      setNote(`Sent to ${name}. When it replies, select the reply → Share → Add to Quests. Or copy it and paste it below.`);
    } catch {
      setError(`Couldn't open ${name}.`);
    }
  };

  const copyPrompt = async () => {
    const ok = await copy(prompt);
    setNote(ok ? "Prompt copied. Paste it into your AI chat, then bring the reply back." : null);
    if (!ok) setError("Couldn't copy. Your browser blocked the clipboard.");
  };

  const pasteFromClipboard = async () => {
    try {
      setError(null);
      setReply(await navigator.clipboard.readText());
    } catch {
      setError("Clipboard access was blocked. Long-press the box below and paste.");
    }
  };

  const saveSkill = async () => {
    setError(null);
    try {
      const file = zip([{ path: "quests-brain-dump/SKILL.md", text: SKILL_MD }]);
      await capsuleApi.shareFile(base64(file), "quests-brain-dump.zip", "application/zip", "Save the Claude skill");
    } catch {
      setError("Couldn't save the skill file.");
    }
  };

  const copyInstructions = async () => {
    const ok = await copy(AI_INSTRUCTIONS);
    setNote(ok ? "Instructions copied." : null);
    if (!ok) setError("Couldn't copy. Your browser blocked the clipboard.");
  };

  const n = parsed?.ok ? picked.filter(Boolean).length : 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Brain Dump"
      tall
      header={{
        left: <button type="button" className="link" onClick={onClose}>Cancel</button>,
        title: "Brain Dump",
        right: (
          <button type="button" className="link link--bold" disabled={!n} onClick={() => parsed?.ok && (onImport(parsed.tasks.filter((_, i) => picked[i])), onClose())}>
            {n ? `Add ${n}` : "Add"}
          </button>
        ),
      }}
    >
      {open && (
        <div className="ai">
          <div className="field">
            <label htmlFor="ai-dump">Everything on your mind: chores, errands, goals. Messy is fine.</label>
            <textarea
              id="ai-dump"
              className="textarea"
              style={{ minHeight: 130 }}
              value={dump}
              onChange={(e) => setDump(e.target.value)}
              placeholder="laundry twice a week, call mom sunday, gym mon/wed/fri, pay rent on the 1st, finish the report by friday"
            />
          </div>

          <div className="field">
            <span className="field__label">1 · Send to your AI app</span>
            <div className="grid-2">
              {apps.map((a) => (
                <button key={a.id} type="button" className="btn" disabled={!canSend} onClick={() => void sendTo(a.pkg, a.name)}>
                  <Send size={15} /> {a.name}
                </button>
              ))}
              {native && (
                <button type="button" className="btn" disabled={!canSend} onClick={() => void sendTo(null, "the app")}>
                  <Share2 size={15} /> Other app
                </button>
              )}
              <button type="button" className="btn" disabled={!canSend} onClick={() => void copyPrompt()}>
                <Copy size={15} /> Copy prompt
              </button>
            </div>
            {note && <div className="note">{note}</div>}
            {!note && native && !apps.length && <div className="note">Install Claude, ChatGPT or Gemini to send it straight there.</div>}
          </div>

          <div className="field">
            <div className="spread">
              <label htmlFor="ai-reply" className="field__label">2 · Or paste the reply</label>
              <button type="button" className="btn btn--sm btn--quiet" onClick={() => void pasteFromClipboard()}>
                <ClipboardPaste size={14} /> Paste
              </button>
            </div>
            <textarea id="ai-reply" className="textarea" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Copy the AI's whole answer and paste it here" />
            {shownError && <span className="tone-error" style={{ fontSize: 13 }}>{shownError}</span>}
          </div>

          {parsed?.ok && (
            <div className="stack">
              <span className="field__label">
                3 · Pick what to add{parsed.skipped ? ` · ${parsed.skipped} unreadable item${parsed.skipped === 1 ? "" : "s"} skipped` : ""}
              </span>
              {parsed.tasks.map((m, i) => (
                <button key={i} type="button" className="preview-item" aria-pressed={picked[i] ?? true} onClick={() => setPicked((p) => p.map((v, j) => (j === i ? !v : v)))}>
                  <span className="check check--sm" aria-hidden data-on={picked[i] ?? true}>
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span style={{ flex: 1 }}>
                    <span style={{ fontWeight: 600, display: "block" }}>{m.title}</span>
                    <span className="footnote">
                      {[
                        m.repeat ? describeRepeat(m.repeat, m.date) : m.date ? dayLabel(m.date, today) : "No date",
                        m.time,
                        state.lists.find((l) => l.id === m.listId)?.name,
                        m.subtasks.length ? `${m.subtasks.length} steps` : null,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="field">
            <span className="field__label">Set up once (optional)</span>
            <div className="note">
              Teach your AI the Quests format, then brain dump right in the AI app and share its reply to Quests.
              Claude: upload the skill in Claude's settings, under Skills. ChatGPT: make a GPT, or Gemini: make a Gem, and paste the instructions.
            </div>
            <div className="grid-2">
              {native && (
                <button type="button" className="btn" onClick={() => void saveSkill()}>
                  <Share2 size={15} /> Claude skill
                </button>
              )}
              <button type="button" className="btn" onClick={() => void copyInstructions()}>
                <Copy size={15} /> GPT / Gem text
              </button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
