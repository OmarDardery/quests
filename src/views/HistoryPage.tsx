import { useMemo, useState } from "react";
import { Page } from "../components/Page";
import { addDays, historyDays } from "../engine";
import { LIST_COLORS, NO_LIST_COLOR } from "../engine/seed";
import { dayLabel } from "../lib/format";
import { haptic } from "../lib/haptics";
import { KeepFinished } from "../types/quests";
import { ViewCtx } from "./shared";

const PAGE_DAYS = 30;

export const KEEP_LABEL: Record<string, string> = { "0": "Off", "30": "30 days", "90": "90 days", "365": "1 year", null: "Forever" };
export const keepLabel = (k: KeepFinished) => KEEP_LABEL[String(k)];

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Finished tasks by day, newest first, 30 days at a time. */
export function HistoryPage(ctx: ViewCtx & { onBack: () => void }) {
  const { app, today } = ctx;
  const state = app.state!;
  const [pages, setPages] = useState(1);
  const lists = useMemo(() => new Map(state.lists.map((l) => [l.id, l])), [state.lists]);
  const days = useMemo(
    () => historyDays(app.history, state.log, today, PAGE_DAYS * pages),
    [app.history, state.log, today, pages]
  );
  const oldest = app.history.length ? app.history[0].day : today;
  const more = oldest <= addDays(today, -PAGE_DAYS * pages);
  const keep = state.settings.keepFinishedDays;

  return (
    <Page title="History" back="Settings" onBack={ctx.onBack}>
      {days.length === 0 && (
        <p className="footnote footnote--pad">
          {keep === 0 ? "History is off. Turn it on in Settings → Keep finished tasks." : `Nothing finished yet. Finished tasks are kept for ${keepLabel(keep).toLowerCase()}.`}
        </p>
      )}
      {days.map(({ day, entries }) => (
        <section key={day}>
          <p className="group-title">{dayLabel(day, today)}</p>
          <ul className="group">
            {entries.map((e) => {
              const l = e.listId ? lists.get(e.listId) : undefined;
              return (
                <li key={`${e.taskId}|${e.at}`} className="cell">
                  <span className="history-dot" style={{ background: l ? LIST_COLORS[l.color] : NO_LIST_COLOR }} />
                  <span className="cell__main">
                    <span className="cell__label">{e.title}</span>
                    <span className="cell__sub">{l ? `${l.name} · ` : ""}{clock(e.at)}</span>
                  </span>
                  <button type="button" className="btn-small" onClick={() => (haptic("light"), app.addAgain(e))}>Add again</button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {more && (
        <button type="button" className="link history-more" onClick={() => setPages((p) => p + 1)}>Show more</button>
      )}
    </Page>
  );
}
