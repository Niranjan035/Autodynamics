import { describe, expect, it } from "vitest";

import { formatBytes, formatRelative, pluralize } from "./format";

describe("format helpers", () => {
  it("formats byte counts with decimal units", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(999)).toBe("999 B");
    expect(formatBytes(1000)).toBe("1 kB");
  });

  it("pluralizes counts without special-casing zero", () => {
    expect(pluralize(0, "vehicle")).toBe("vehicles");
    expect(pluralize(1, "vehicle")).toBe("vehicle");
    expect(pluralize(2, "run")).toBe("runs");
  });

  it("describes very recent timestamps without a relative unit", () => {
    expect(formatRelative("2026-05-01T10:00:00.000Z", Date.parse("2026-05-01T10:00:20.000Z"))).toBe(
      "Just now",
    );
  });

  it("returns an em dash for invalid dates", () => {
    expect(formatRelative("not-a-date")).toBe("—");
  });

  it("describes the past in relative units", () => {
    const label = formatRelative(
      "2026-05-01T10:00:00.000Z",
      Date.parse("2026-05-01T10:05:00.000Z"),
    );
    expect(label).toMatch(/minute/);
  });
});
