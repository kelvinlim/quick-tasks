import { REMOVED_CONTROL_MS, REMOVED_CONTROL_PX, TAP_SLOP_PX } from "./constants";

export interface RemovedControl {
  x: number;
  y: number;
  t: number;
}

const removed: RemovedControl[] = [];
let swallowClicksUntil = 0;
let swallowInstalled = false;

export function distancePx(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

/** True when the pointer traveled farther than the tap slop. */
export function exceedsSlop(dx: number, dy: number, slop = TAP_SLOP_PX): boolean {
  return Math.hypot(dx, dy) > slop;
}

/**
 * A second press that lands on the spot where a control just disappeared.
 * Grid cells that stay on the page are not recorded here, so the next square still counts.
 */
export function isRepeatOfRemoved(
  dtMs: number,
  distance: number,
  windowMs = REMOVED_CONTROL_MS,
  radius = REMOVED_CONTROL_PX,
): boolean {
  return dtMs >= 0 && dtMs <= windowMs && distance <= radius;
}

export function noteRemovedControl(el: Element, now = performance.now()): void {
  const rect = el.getBoundingClientRect();
  removed.push({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    t: now,
  });
  if (removed.length > 24) removed.shift();
}

export function removedControls(): readonly RemovedControl[] {
  return removed;
}

export function resetPointerState(): void {
  removed.length = 0;
  swallowClicksUntil = 0;
}

function installClickSwallow(): void {
  if (swallowInstalled || typeof document === "undefined") return;
  swallowInstalled = true;
  document.addEventListener(
    "click",
    (event) => {
      if (performance.now() < swallowClicksUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
}

function shouldIgnorePress(x: number, y: number, now: number): boolean {
  for (let i = removed.length - 1; i >= 0; i--) {
    const zone = removed[i];
    if (isRepeatOfRemoved(now - zone.t, distancePx(zone.x, zone.y, x, y))) return true;
  }
  return false;
}

export interface FastTapDetail {
  /** performance.now() at pointerdown / touchstart. This is the stored RT. */
  tapTime: number;
}

/**
 * A response is pointerdown followed by pointerup within {@link TAP_SLOP_PX}.
 * The stored time is the press, not the release. A slide, a cancel, or a bare
 * click does not call `handler`. Touch events are used only when PointerEvent
 * is missing.
 */
export function bindFastTap(el: HTMLElement, handler: (detail: FastTapDetail) => void): () => void {
  installClickSwallow();
  el.style.touchAction = "none";
  let down: { x: number; y: number; t: number; id: number } | null = null;

  const accept = (tapTime: number) => {
    swallowClicksUntil = performance.now() + 700;
    handler({ tapTime });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (shouldIgnorePress(event.clientX, event.clientY, performance.now())) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    down = { x: event.clientX, y: event.clientY, t: performance.now(), id: event.pointerId };
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* Synthetic events in tests have no active pointer. */
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!down || event.pointerId !== down.id) return;
    if (exceedsSlop(event.clientX - down.x, event.clientY - down.y)) down = null;
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!down || event.pointerId !== down.id) return;
    const start = down;
    down = null;
    if (exceedsSlop(event.clientX - start.x, event.clientY - start.y)) return;
    event.preventDefault();
    accept(start.t);
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (down && event.pointerId === down.id) down = null;
  };

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    if (shouldIgnorePress(touch.clientX, touch.clientY, performance.now())) {
      event.preventDefault();
      return;
    }
    down = { x: touch.clientX, y: touch.clientY, t: performance.now(), id: touch.identifier };
  };

  const onTouchMove = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (!down || !touch || touch.identifier !== down.id) return;
    if (exceedsSlop(touch.clientX - down.x, touch.clientY - down.y)) down = null;
  };

  const onTouchEnd = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    if (!down || !touch || touch.identifier !== down.id) return;
    const start = down;
    down = null;
    if (exceedsSlop(touch.clientX - start.x, touch.clientY - start.y)) return;
    event.preventDefault();
    accept(start.t);
  };

  if (typeof PointerEvent !== "undefined") {
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerCancel);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerCancel);
    };
  }

  el.addEventListener("touchstart", onTouchStart, { passive: false });
  el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", onTouchEnd);
  el.addEventListener("touchcancel", () => {
    down = null;
  });
  return () => {
    el.removeEventListener("touchstart", onTouchStart);
    el.removeEventListener("touchmove", onTouchMove);
    el.removeEventListener("touchend", onTouchEnd);
  };
}
