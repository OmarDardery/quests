import { Check, ClipboardPaste, ExternalLink, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  buildBrainDumpPrompt, buildBreakdownPrompt, buildDebriefPrompt, parseMissionsReply, parseObjectivesReply,
  Provider, PROVIDER_HOME, providerUrl,
} from "../engine/ai";
import { openExternal } from "../lib/bridge";
import { AppState, UpsertQuestPayload } from "../types/quests";
import { Sheet } from "./Sheet";

export type AiRequest =
  | { mode: "dump" }
  | { mode: "debrief" }
  | { mode: "breakdown"; title: string; notes: string; apply: (objectives: string[]) => void };

interface Props {
  request: AiRequest | null;
  state: AppState;
  now: Date;
  today: string;
  onClose: () => void;
  onImport: (missions: UpsertQuestPayload[]) => void;
}

const KIND_LABEL = { daily: "Routine", side: "Job", weekly: "Weekly", story: "Story" } as const;

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function AiAssistSheet({ request, state, now, today, onClose, onImport }: Props) {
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
    if (request.mode === "dump") return buildBrainDumpPrompt(dump, today);
    if (request.mode === "breakdown") return buildBreakdownPrompt(request.title, request.notes);
    return buildDebriefPrompt(state, now);
  }, [request, dump, today, state, now]);

  const parsed = useMemo(() => {
    if (!request || !reply.trim() || request.mode === "debrief") return null;
    try {
      if (request.mode === "dump") return { kind: "missions" as const, ...parseMissionsReply(reply, today) };
      const list = parseObjectivesReply(reply);
      if (!list.length) throw new Error("Couldn't find any steps in that reply.");
      return { kind: "objectives" as const, list };
    } catch (e) {
      return { kind: "error" as const, message: e instanceof Error ? e.message : String(e) };
    }
  }, [reply, request, today]);
  const shownError = error ?? (parsed?.kind === "error" ? parsed.message : null);

  useEffect(() => {
    if (parsed?.kind === "missions") setPicked(parsed.missions.map(() => true));
  }, [parsed]);

  if (!request) return null;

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
      setError("Clipboard access was blocked — long-press the box below and paste.");
    }
  };

  const title = request.mode === "dump" ? "Brain dump" : request.mode === "breakdown" ? "Break it down" : "Daily debrief";
  const canSend = request.mode !== "dump" || dump.trim().length > 2;

  let footer = null;
  if (parsed?.kind === "missions") {
    const n = picked.filter(Boolean).length;
    footer = (
      <button type="button" className="btn btn--primary btn--block" disabled={!n} onClick={() => { onImport(parsed.missions.filter((_, i) => picked[i])); onClose(); }}>
        Add {n} mission{n === 1 ? "" : "s"}
      </button>
    );
  } else if (parsed?.kind === "objectives" && request.mode === "breakdown") {
    footer = (
      <button type="button" className="btn btn--primary btn--block" onClick={() => { request.apply(parsed.list); onClose(); }}>
        Use {parsed.list.length} objectives
      </button>
    );
  }

  return (
    <Sheet open title={title} onClose={onClose} footer={footer}>
      {request.mode === "dump" && (
        <div className="field">
          <label htmlFor="ai-dump">Everything on your mind — chores, errands, goals. Messy is fine.</label>
          <textarea
            id="ai-dump"
            className="textarea"
            style={{ minHeight: 130 }}
            value={dump}
            onChange={(e) => setDump(e.target.value)}
            placeholder="laundry twice a week, call mom sunday, gym mon/wed/fri, pay rent on the 1st, finish the report by friday…"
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
            <div className="tile__sub">AI will split this into checkable objectives.</div>
          </div>
        </div>
      )}
      {request.mode === "debrief" && (
        <p className="muted" style={{ fontSize: 14 }}>
          Sends today's stats to your AI for a short mission-handler style recap and a tip for tomorrow. Read it there — nothing comes back into the app.
        </p>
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
            {providerUrl(sent, prompt) ? "It's prefilled — just send it." : "Paste it into the chat and send."} Uses your own {sent === "claude" ? "Claude" : "ChatGPT"} account; nothing goes through Quests.
          </div>
        )}
      </div>

      {request.mode !== "debrief" && (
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
          {shownError && <span style={{ color: "var(--danger)", fontSize: 13 }}>{shownError}</span>}
        </div>
      )}

      {parsed?.kind === "missions" && (
        <div className="stack">
          <span className="field__label">
            3 · Pick what to add{parsed.skipped ? ` · ${parsed.skipped} unreadable item${parsed.skipped === 1 ? "" : "s"} skipped` : ""}
          </span>
          {parsed.missions.map((m, i) => (
            <button key={i} type="button" className="preview-item" aria-pressed={picked[i] ?? true} onClick={() => setPicked((p) => p.map((v, j) => (j === i ? !v : v)))}>
              <span className="objective__box" style={picked[i] ? { background: "var(--ok)", borderColor: "var(--ok)", color: "#04140a" } : undefined}>
                <Check size={12} strokeWidth={3.5} />
              </span>
              <span style={{ flex: 1 }}>
                <span style={{ fontWeight: 650, display: "block" }}>{m.title}</span>
                <span className="faint" style={{ fontSize: 12.5 }}>
                  {KIND_LABEL[m.kind]}
                  {m.dueDate ? ` · due ${m.dueDate}` : ""}
                  {m.subObjectives.length ? ` · ${m.subObjectives.length} steps` : ""} · {"★".repeat(m.rarity)}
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
    </Sheet>
  );
}
