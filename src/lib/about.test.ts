import { describe, expect, it } from "vitest";
import { problemMail } from "./about";

describe("problem report", () => {
  it("fills in app, Android version and device", () => {
    const url = problemMail({ sdkInt: 35, deviceModel: "Google Pixel 9" });
    expect(url.startsWith("mailto:quests-support@dardery.work?subject=Quests%20")).toBe(true);
    expect(decodeURIComponent(url.split("body=")[1])).toMatch(/^\n\n\nApp .+ · Android 15 · Google Pixel 9$/);
  });
  it("leaves out what it doesn't know", () => {
    expect(decodeURIComponent(problemMail(null).split("body=")[1])).toMatch(/^\n\n\nApp [^·]+$/);
  });
});
