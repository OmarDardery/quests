import { describe, expect, it } from "vitest";
import { crc32, zip } from "./zip";

describe("zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("hello"))).toBe(0x3610a686);
  });
  it("stores files under their paths with valid local, central and end records", () => {
    const bytes = zip([{ path: "quests-brain-dump/SKILL.md", text: "hello" }]);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const name = new TextDecoder().decode(bytes.slice(30, 30 + 26));
    expect(name).toBe("quests-brain-dump/SKILL.md");
    expect(new TextDecoder().decode(bytes.slice(56, 61))).toBe("hello");
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(1);
    const central = view.getUint32(end + 16, true);
    expect(view.getUint32(central, true)).toBe(0x02014b50);
  });
});
