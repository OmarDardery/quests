import { describe, expect, it } from "vitest";
import { dismissPlannerCard, finishSetup, plannerSetup, resetHourFor, setupDraft } from "./setup";
import { migrate } from "./migrate";
import { createInitialState } from "./seed";
import { makeState } from "./testUtils";

const NOW = new Date(2026, 11, 16, 12, 0);

describe("setup draft", () => {
  it("simple draft defaults", () => {
    const d = setupDraft("simple");
    expect(d.mode).toBe("simple");
    expect(d.settings.planner.enabled).toBe(true);
    expect(d.settings.planner.alarm.enabled).toBe(true);
    expect(d.starters).toEqual(["chores", "routine", "personal"]);
    expect(d.examples).toBe(true);
    expect(d.routineSteps.morning).toEqual(["Water", "Stretch", "Shower", "Plan the day"]);
    expect(d.resetHour).toBeNull();
  });
});

describe("finishSetup", () => {
  it("finishSetup applies every choice", () => {
    const d = setupDraft("custom");
    d.name = "  Sam ";
    d.starters = ["work"];
    d.examples = false;
    d.settings.palette = "sage";
    d.settings.theme = "dark";
    d.settings.islandStyle = "bubble";
    d.settings.briefTime = "07:30";
    d.settings.soundsEnabled = true;
    d.settings.planner.wake = "06:30";
    const s = finishSetup(NOW, d);
    expect(s.profile.name).toBe("Sam");
    expect(s.lists.map((l) => l.name)).toEqual(["Work"]);
    expect(s.tasks.filter((t) => !t.routine)).toEqual([]);
    expect(s.settings).toMatchObject({ palette: "sage", theme: "dark", islandStyle: "bubble", briefTime: "07:30", soundsEnabled: true, onboarded: true, plannerCard: "done", dailyResetHour: 4 });
    expect(s.settings.planner.wake).toBe("06:30");
  });

  it("custom reset hour wins", () => {
    const d = setupDraft("custom");
    d.resetHour = 2;
    expect(finishSetup(NOW, d).settings.dailyResetHour).toBe(2);
  });

  it("custom routine steps", () => {
    const d = setupDraft("custom");
    d.routineSteps = { morning: ["Coffee", "Walk"], evening: [] };
    const s = finishSetup(NOW, d);
    const morning = s.tasks.find((t) => t.routine === "morning")!;
    const evening = s.tasks.find((t) => t.routine === "evening")!;
    expect(morning.subtasks.map((c) => c.title)).toEqual(["Coffee", "Walk"]);
    expect(evening).toBeDefined();
    expect(evening.subtasks).toEqual([]);
  });

  it("planner off makes no routines", () => {
    const d = setupDraft("simple");
    d.settings.planner.enabled = false;
    const s = finishSetup(NOW, d);
    expect(s.tasks.some((t) => t.routine)).toBe(false);
    expect(s.settings.dailyResetHour).toBe(4);
  });

  it("reset hour follows wake", () => {
    expect(resetHourFor("07:00")).toBe(5);
    expect(resetHourFor("06:00")).toBe(4);
    expect(resetHourFor("05:00")).toBe(3);
    expect(resetHourFor("09:30")).toBe(5);
    expect(resetHourFor("04:00")).toBe(3);
  });
});

describe("existing users", () => {
  it("planner card flag", () => {
    expect(createInitialState(NOW, [], false).settings.plannerCard).toBe("done");
    const old = makeState(NOW);
    delete (old.settings as Partial<typeof old.settings>).plannerCard;
    expect(migrate(JSON.parse(JSON.stringify(old)), NOW).settings.plannerCard).toBe("show");
    old.settings.planner.enabled = true;
    expect(migrate(JSON.parse(JSON.stringify(old)), NOW).settings.plannerCard).toBe("done");
    const dismissed = dismissPlannerCard(migrate(JSON.parse(JSON.stringify({ ...old, settings: { ...old.settings, planner: { ...old.settings.planner, enabled: false } } })), NOW)).state;
    expect(dismissed.settings.plannerCard).toBe("done");
    expect(migrate(JSON.parse(JSON.stringify(dismissed)), NOW).settings.plannerCard).toBe("done");
  });

  it("plannerSetup keeps the rest", () => {
    const s0 = makeState(NOW);
    s0.settings.palette = "plum";
    s0.settings.dailyResetHour = 4;
    const d = setupDraft("simple");
    d.settings.planner.wake = "06:00";
    d.settings.palette = "sage"; // not applied for existing users
    d.routineSteps.morning = ["Coffee"];
    const s = plannerSetup(s0, NOW, d).state;
    expect(s.settings.palette).toBe("plum");
    expect(s.settings.planner).toMatchObject({ enabled: true, wake: "06:00" });
    expect(s.settings.plannerCard).toBe("done");
    expect(s.settings.dailyResetHour).toBe(4);
    expect(s.tasks.find((t) => t.routine === "morning")!.subtasks.map((c) => c.title)).toEqual(["Coffee"]);
  });
});
