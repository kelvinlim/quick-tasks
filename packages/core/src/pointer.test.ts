import { describe, expect, it } from "vitest";
import { exceedsSlop, isRepeatOfRemoved } from "./pointer";

describe("tap slop", () => {
  it("accepts a release within 12px and rejects a slide", () => {
    expect(exceedsSlop(2, 1)).toBe(false);
    expect(exceedsSlop(0, 12)).toBe(false);
    expect(exceedsSlop(0, 12.1)).toBe(true);
    expect(exceedsSlop(60, 0)).toBe(true);
    expect(Math.hypot(2, 1)).toBeLessThanOrEqual(12);
  });
});

describe("removed-control repeat", () => {
  it("ignores a second press within 400ms and 36px", () => {
    expect(isRepeatOfRemoved(0, 0)).toBe(true);
    expect(isRepeatOfRemoved(399, 36)).toBe(true);
    expect(isRepeatOfRemoved(400, 36)).toBe(true);
    expect(isRepeatOfRemoved(401, 10)).toBe(false);
    expect(isRepeatOfRemoved(100, 36.1)).toBe(false);
    expect(isRepeatOfRemoved(-1, 0)).toBe(false);
  });
});
