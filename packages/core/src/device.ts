export function guardAudioContext(): void {
  if (typeof window === "undefined") return;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    const ctx = new Ctor();
    void ctx.close?.();
  } catch {
    const fake = function FakeAudioContext(this: unknown) {
      return {
        state: "suspended",
        resume: () => Promise.resolve(),
        close: () => Promise.resolve(),
        destination: {},
        createGain: () => ({ connect() {}, gain: { value: 0 } }),
        createBufferSource: () => ({ connect() {}, start() {}, stop() {} }),
      };
    };
    window.AudioContext = fake as unknown as typeof AudioContext;
    (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext = fake;
  }
}

export function deviceInfo(): Record<string, unknown> {
  return {
    user_agent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform,
    viewport_width: window.innerWidth,
    viewport_height: window.innerHeight,
    device_pixel_ratio: window.devicePixelRatio,
    max_touch_points: navigator.maxTouchPoints ?? 0,
    screen_width: screen.width,
    screen_height: screen.height,
  };
}

export function bundleSha(): string {
  const fromWindow = (window as unknown as { __QUICK_TASKS_BUNDLE_SHA__?: string }).__QUICK_TASKS_BUNDLE_SHA__;
  return fromWindow || "dev";
}
