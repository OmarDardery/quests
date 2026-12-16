import { BookOpen, Briefcase, Gem, Pencil, Plus, Trophy } from "lucide-react";
import { MissionCard } from "../components/MissionCard";
import { actions } from "../engine";
import { ViewCtx } from "./shared";

export function StoryView(ctx: ViewCtx) {
  const { game, missionHandlers, today } = ctx;
  const state = game.state!;
  const now = game.now;
  const resetHour = state.settings.dailyResetHour;
  const arcs = state.campaigns.filter((c) => !c.archived);
  const upcoming = state.quests
    .filter((q) => q.kind === "side" && !q.claimedAt && (!q.dueDate || q.dueDate > today))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const doneJobs = state.quests.filter((q) => q.kind === "side" && q.claimedAt).length;

  return (
    <>
      <div className="page-title">
        <h1>Story</h1>
        <button type="button" className="btn btn--sm btn--primary" onClick={() => ctx.openCampaign(null)}>
          <Plus size={14} /> New arc
        </button>
      </div>

      {arcs.length === 0 && (
        <div className="empty">
          <BookOpen size={28} />
          <h3>No story arcs</h3>
          <p>Turn a big goal — a move, a course, a launch — into a chain of missions with a bonus at the end.</p>
        </div>
      )}

      {arcs.map((c) => {
        const missions = state.quests.filter((q) => q.campaignId === c.id);
        const passed = missions.filter((q) => q.claimedAt).length;
        const complete = missions.length > 0 && passed === missions.length;
        const pct = missions.length ? Math.round((passed / missions.length) * 100) : 0;
        return (
          <section key={c.id} className="story" style={{ ["--sc" as string]: c.accentColor }} aria-label={c.title}>
            <div className="spread" style={{ alignItems: "flex-start" }}>
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow" style={{ color: c.accentColor }}>
                  {"★".repeat(c.rarity)} Story arc
                </div>
                <h3 style={{ marginTop: 6 }}>{c.title}</h3>
                {c.subtitle && <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{c.subtitle}</div>}
              </div>
              <button type="button" className="tool" onClick={() => ctx.openCampaign(c)} aria-label={`Edit ${c.title}`}>
                <Pencil size={14} />
              </button>
            </div>

            <div className="spread" style={{ margin: "14px 0 6px", fontSize: 12.5 }}>
              <span className="muted">
                {passed}/{missions.length} missions
              </span>
              <span className="chip chip--gold">
                <Gem size={11} /> +{c.arcBonusShards} bonus
              </span>
            </div>
            <div className="meter">
              <i style={{ width: `${pct}%` }} />
            </div>

            {complete && !c.arcBonusClaimed && (
              <button
                type="button"
                className="btn btn--primary btn--block"
                style={{ marginTop: 14 }}
                onClick={() => game.act((s, n) => actions.claimCampaignBonus(s, n, c.id), { present: "chest", chestTier: 5 })}
              >
                <Trophy size={16} /> Collect story bonus
              </button>
            )}
            {c.arcBonusClaimed && (
              <div className="chip chip--ok" style={{ marginTop: 12 }}>
                Story complete
              </div>
            )}

            <div className="stack" style={{ marginTop: 14 }}>
              {missions.map((q) => (
                <MissionCard key={q.id} quest={q} now={now} resetHour={resetHour} {...missionHandlers} />
              ))}
              <button type="button" className="done-toggle" onClick={() => ctx.openMission(null, { kind: "story", campaignId: c.id })}>
                <Plus size={14} /> Add mission to this arc
              </button>
            </div>
          </section>
        );
      })}

      <div className="sec">
        <span className="sec__title">
          <Briefcase size={14} /> Upcoming jobs <span className="sec__count">{upcoming.length}</span>
        </span>
        <button type="button" className="btn btn--sm" onClick={() => ctx.openMission(null, { kind: "side", dueDate: null })}>
          <Plus size={14} /> Add
        </button>
      </div>
      {upcoming.length ? (
        <div className="stack">
          {upcoming.map((q) => (
            <MissionCard key={q.id} quest={q} now={now} resetHour={resetHour} {...missionHandlers} />
          ))}
        </div>
      ) : (
        <p className="faint" style={{ fontSize: 13.5, padding: "0 2px" }}>
          One-off jobs with a future due date land here, then move to Today on the day.
          {doneJobs ? ` ${doneJobs} job${doneJobs === 1 ? "" : "s"} done so far.` : ""}
        </p>
      )}
    </>
  );
}
