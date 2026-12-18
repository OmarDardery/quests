import { describe, expect, it } from "vitest";
import { parseQuick } from "./quickParse";
import { TaskList } from "../types/quests";

const TODAY = "2026-12-18"; // Friday
const lists: TaskList[] = [
  { id: "l1", name: "Chores", color: "orange", icon: "home", createdAt: "" },
  { id: "l2", name: "Study", color: "blue", icon: "book", createdAt: "" },
];
const p = (s: string) => parseQuick(s, TODAY, lists);

describe("parseQuick", () => {
  it("keeps a plain title untouched", () => {
    expect(p("Buy milk")).toEqual({ title: "Buy milk", date: null, time: null, repeat: null, listId: null });
  });
  it("reads tomorrow and a 12-hour time", () => {
    expect(p("Call mum tomorrow 6pm")).toMatchObject({ title: "Call mum", date: "2026-12-19", time: "18:00" });
  });
  it("reads 'at 7:30' as 24-hour time and today", () => {
    expect(p("Run today at 7:30")).toMatchObject({ title: "Run", date: TODAY, time: "07:30" });
  });
  it("reads weekday repeats with a list", () => {
    expect(p("Laundry every sat and wed at 10am #chores")).toMatchObject({
      title: "Laundry",
      repeat: { every: 1, unit: "week", weekdays: [2, 5] },
      time: "10:00",
      listId: "l1",
      date: TODAY,
    });
  });
  it("reads every N units", () => {
    expect(p("Water plants every 3 days")).toMatchObject({ title: "Water plants", repeat: { every: 3, unit: "day" }, date: TODAY });
    expect(p("Haircut every other week")).toMatchObject({ repeat: { every: 2, unit: "week", weekdays: [] } });
  });
  it("reads daily / weekdays shorthands", () => {
    expect(p("Flashcards daily #stu").repeat).toEqual({ every: 1, unit: "day", weekdays: [] });
    expect(p("Flashcards daily #stu").listId).toBe("l2");
    expect(p("Standup weekdays").repeat).toEqual({ every: 1, unit: "week", weekdays: [0, 1, 2, 3, 4] });
  });
  it("reads a bare weekday as the next one, today included", () => {
    expect(p("Bins fri").date).toBe(TODAY);
    expect(p("Dentist on monday").date).toBe("2026-12-21");
  });
  it("leaves unknown #tags in the title", () => {
    expect(p("Fix #bike")).toMatchObject({ title: "Fix #bike", listId: null });
  });
  it("does not eat numbers that are not times", () => {
    expect(p("Read 20 pages").title).toBe("Read 20 pages");
  });
});
