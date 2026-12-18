import { Check, ClipboardPaste, ExternalLink, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  buildBrainDumpPrompt, buildBreakdownPrompt, parseTasksReply, parseObjectivesReply, Provider, PROVIDER_HOME, providerUrl,
} from "../engine/ai";
import { describeRepeat } from "../engine/schedule";
import { dayLabel } from "../lib/format";
import { openExternal } from "../lib/bridge";
import { AppState, UpsertTaskPayload } from "../types/quests";
import { Sheet } from "./Sheet";

export type AiRequest =
  | { mode: "dump" }
  | { mode: "breakdown"; title: string; notes: string; apply: (steps: string[]) => void };

interface Props {
  request: AiRequest | null;
  state: AppState;
  today: string;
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

export function AiAssistSheet({ request, state, today, onClose, onImport }: Props) {
  const [dump, setDump] = useState("");
  const [reply, setReply] = useState("");
  const [sent, setSent] = useState<Provider | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<boolean[]>([]);

  useEffect(() => {
    if (!request) return;
    setReply("");
    setSent(null);
    setCopied(false);
    setError(null);
  }, [request]);

  const prompt = useMemo(() => {
    if (!request) return "";
    if (request.mode === "dump") return buildBrainDumpPrompt(dump, today, state);
    return buildBreakdownPrompt(request.title, request.notes);
  }, [request, dump, today, state]);

  const parsed = useMemo(() => {
    if (!request || !reply.trim()) return null;
    try {
      if (request.mode === "dump") return { kind: "tasks" as const, ...parseTasksReply(reply, today, state) };
      const list = parseObjectivesReply(reply);
      if (!list.length) throw new Error("Couldn't find any steps in that reply.");
      return { kind: "objectives" as const, list };
    } catch (e) {
      return { kind: "error" as const, message: e instanceof Error ? e.message : String(e) };
    }
  }, [reply, request, today, state]);
  const shownError = error ?? (parsed?.kind === "error" ? parsed.message : null);

  useEffect(() => {
    if (parsed?.kind === "tasks") setPicked(parsed.tasks.map(() => true));
  }, [parsed]);

  const send = async (p: Provider) => {
    const ok = await copy(prompt);
    setCopied(ok);
    setSent(p);
    await openExternal(providerUrl(p, prompt) ?? PROVIDER_HOME[p]);
  };

  const pasteFromClipboard = async () => {
    try {
      setError(null);
      setReply(await navigator.clipboard.readText());
    } catch {
      setError("Clipboard access was blocked. Long-press the box below and paste.");
    }
  };

  const title = request?.mode === "breakdown" ? "Break It Down" : "Brain Dump";
  const canSend = request?.mode !== "dump" || dump.trim().length > 2;

  let action: { label: string; run: () => void } | null = null;
  if (parsed?.kind === "tasks") {
    const n = picked.filter(Boolean).length;
    if (n) action = { label: `Add ${n}`, run: () => (onImport(parsed.tasks.filter((_, i) => picked[i])), onClose()) };
  } else if (parsed?.kind === "objectives" && request?.mode === "breakdown") {
    const r = request;
    action = { label: `Use ${parsed.list.length}`, run: () => (r.apply(parsed.list), onClose()) };
  }

  return (
    <Sheet
      open={!!request}
      onClose={onClose}
      label={title}
      tall
      header={{
        left: <button type="button" className="link" onClick={onClose}>Cancel</button>,
        title,
        right: <button type="button" className="link link--bold" disabled={!action} onClick={() => action?.run()}>{action?.label ?? "Add"}</button>,
      }}
    >
      {request && (<div className="ai">
      {request.mode === "dump" && (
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
      )}
      {request.mode === "breakdown" && (
        <div className="tile">
          <div className="tile__icon">
            <Sparkles size={18} />
          </div>
          <div className="tile__body">
            <div className="tile__title">{request.title}</div>
            <div className="tile__sub">Your AI splits this into checklist steps.</div>
          </div>
        </div>
      )}

      <div className="field">
        <span className="field__label">1 · Send to your AI app</span>
        <div className="grid-2">
          <button type="button" className="btn" disabled={!canSend} onClick={() => void send("claude")}>
            <ExternalLink size={15} /> Claude
          </button>
          <button type="button" className="btn" disabled={!canSend} onClick={() => void send("chatgpt")}>
            <ExternalLink size={15} /> ChatGPT
          </button>
        </div>
        {sent && (
          <div className="note">
            {copied ? "Prompt copied. " : ""}
            {providerUrl(sent, prompt) ? "It's prefilled, so just send it." : "Paste it into the chat and send."} Uses your own {sent === "claude" ? "Claude" : "ChatGPT"} account; nothing goes through Quests.
          </div>
        )}
      </div>

      {(
        <div className="field">
          <div className="spread">
            <label htmlFor="ai-reply" className="field__label">
              2 · Paste the reply
            </label>
            <button type="button" className="btn btn--sm btn--quiet" onClick={() => void pasteFromClipboard()}>
              <ClipboardPaste size={14} /> Paste
            </button>
          </div>
          <textarea id="ai-reply" className="textarea" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Copy the AI's whole answer and paste it here" />
          {shownError && <span className="tone-error" style={{ fontSize: 13 }}>{shownError}</span>}
        </div>
      )}

      {parsed?.kind === "tasks" && (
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

      {parsed?.kind === "objectives" && (
        <ol className="kbd-list">
          {parsed.list.map((o, i) => (
            <li key={i}>{o}</li>
          ))}
        </ol>
      )}
      </div>)}
    </Sheet>
  );
}
