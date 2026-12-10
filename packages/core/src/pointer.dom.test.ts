// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { bindFastTap, noteRemovedControl, resetPointerState } from "./pointer";

function pointer(type: string, x: number, y: number, id = 1): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: id,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
    clientX: x,
    clientY: y,
  });
}

afterEach(() => {
  document.body.innerHTML = "";
  resetPointerState();
});

describe("bindFastTap", () => {
  it("scores pointerup within 12px and ignores click, slide, and pointerdown alone", () => {
    const el = document.createElement("button");
    document.body.appendChild(el);
    const taps: number[] = [];
    bindFastTap(el, (detail) => taps.push(detail.tapTime));

    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    expect(taps).toEqual([]);

    el.dispatchEvent(pointer("pointerdown", 80, 80, 2));
    el.dispatchEvent(pointer("pointermove", 140, 80, 2));
    el.dispatchEvent(pointer("pointerup", 140, 80, 2));
    expect(taps).toEqual([]);

    el.dispatchEvent(pointer("pointerdown", 10, 10, 3));
    expect(taps).toEqual([]);

    const before = performance.now();
    el.dispatchEvent(pointer("pointerdown", 40, 40, 1));
    el.dispatchEvent(pointer("pointerup", 42, 41, 1));
    expect(taps).toHaveLength(1);
    expect(taps[0]).toBeGreaterThanOrEqual(before);
    expect(taps[0]).toBeLessThanOrEqual(performance.now());
    expect(el.style.touchAction).toBe("none");
  });

  it("ignores a press within 400ms and 36px of a removed control", () => {
    const gone = document.createElement("button");
    gone.getBoundingClientRect = () =>
      ({
        x: 100,
        y: 200,
        left: 80,
        top: 180,
        right: 120,
        bottom: 220,
        width: 40,
        height: 40,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    document.body.appendChild(gone);
    noteRemovedControl(gone);

    const next = document.createElement("button");
    document.body.appendChild(next);
    const taps: number[] = [];
    bindFastTap(next, (detail) => taps.push(detail.tapTime));

    next.dispatchEvent(pointer("pointerdown", 100, 200, 4));
    next.dispatchEvent(pointer("pointerup", 100, 200, 4));
    expect(taps).toEqual([]);
  });
});
