import { describe, expect, it } from "vitest";
import { createInitialState } from "../engine/seed";
import { AppState, CapsuleStatus } from "../types/quests";
import { missingPermissions } from "./permissions";

const ALL: CapsuleStatus = {
  supported: true,
  platform: "android",
  sdkInt: 36,
  notificationsEnabled: true,
  promotedNotificationsEnabled: true,
  exactAlarmsAllowed: true,
  overlayAllowed: true,
  batteryUnrestricted: true,
  fullScreenAllowed: true,
  calendarAllowed: true,
  dndAllowed: true,
} as CapsuleStatus;

const state = (): AppState => createInitialState(new Date(2026, 11, 18, 9), ["chores"], true);
const ids = (s: AppState, cap: Partial<CapsuleStatus> | null) => missingPermissions(s, cap && { ...ALL, ...cap }).map((p) => p.id);

describe("missingPermissions", () => {
  it("is empty when everything is granted", () => {
    expect(ids(state(), {})).toEqual([]);
  });

  it("is empty off Android", () => {
    expect(ids(state(), null)).toEqual([]);
    expect(ids(state(), { supported: false, notificationsEnabled: false })).toEqual([]);
  });

  it("lists notifications first", () => {
    expect(ids(state(), { notificationsEnabled: false, batteryUnrestricted: false })).toEqual(["notifications", "battery"]);
  });

  it("asks for Live Updates only while the Live Update is on", () => {
    const s = state();
    expect(ids(s, { promotedNotificationsEnabled: false })).toEqual(["liveUpdates"]);
    s.settings.dailyCapsuleEnabled = false;
    expect(ids(s, { promotedNotificationsEnabled: false })).toEqual([]);
  });

  it("asks for exact alarms on Android 12+ only", () => {
    expect(ids(state(), { exactAlarmsAllowed: false })).toEqual(["exactAlarms"]);
    expect(ids(state(), { exactAlarmsAllowed: false, sdkInt: 30 })).toEqual([]);
  });

  it("asks for the full-screen alarm only with the wake alarm on", () => {
    const s = state();
    s.settings.planner.enabled = true;
    s.settings.planner.alarm.enabled = false;
    expect(ids(s, { fullScreenAllowed: false })).toEqual([]);
    s.settings.planner.alarm.enabled = true;
    expect(ids(s, { fullScreenAllowed: false })).toEqual(["fullScreen"]);
  });

  it("asks for calendar only with calendar on the timeline", () => {
    const s = state();
    s.settings.live.calendar = false;
    expect(ids(s, { calendarAllowed: false })).toEqual([]);
    s.settings.live.calendar = true;
    expect(ids(s, { calendarAllowed: false })).toEqual(["calendar"]);
  });

  it("asks for Do Not Disturb only when a task uses a phone mode", () => {
    const s = state();
    expect(ids(s, { dndAllowed: false })).toEqual([]);
    s.tasks[0].focus = { minutes: 25, mode: "none" };
    expect(ids(s, { dndAllowed: false })).toEqual([]);
    s.tasks[0].focus = { minutes: 25, mode: "study" };
    expect(ids(s, { dndAllowed: false })).toEqual(["dnd"]);
  });

  it("asks for the bubble only with the bubble on", () => {
    const s = state();
    s.settings.islandEnabled = false;
    expect(ids(s, { overlayAllowed: false })).toEqual([]);
    s.settings.islandEnabled = true;
    expect(ids(s, { overlayAllowed: false })).toEqual(["overlay"]);
  });
});
