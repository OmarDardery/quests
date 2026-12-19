import { describe, expect, it } from "vitest";
import { addMinutes, hourItems, joinTime, minuteItems, splitTime } from "./timeWheel";

describe("time wheel helpers", () => {
  it("splits and joins 24-hour times", () => {
    expect(splitTime("07:05")).toEqual([7, 5]);
    expect(splitTime(null)).toEqual([9, 0]);
    expect(splitTime("bad", "18:30")).toEqual([18, 30]);
    expect(joinTime(7, 5)).toBe("07:05");
  });

  it("hours run 00 to 23", () => {
    const h = hourItems();
    expect(h).toHaveLength(24);
    expect(h[0]).toEqual({ value: 0, label: "00" });
    expect(h[23].label).toBe("23");
  });

  it("minutes step by 5 and keep a saved odd minute", () => {
    expect(minuteItems(10).map((m) => m.value)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    const odd = minuteItems(7).map((m) => m.value);
    expect(odd).toHaveLength(13);
    expect(odd.slice(0, 4)).toEqual([0, 5, 7, 10]);
    expect(minuteItems(7)[2].label).toBe("07");
  });

  it("adds minutes across midnight", () => {
    expect(addMinutes("23:30", 60)).toBe("00:30");
    expect(addMinutes("00:10", -30)).toBe("23:40");
  });
});
