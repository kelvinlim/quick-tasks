const STYLE_ID = "quick-tasks-stage-css";

/** Injected by the bundle so the task does not request a stylesheet or a font host. */
export const STAGE_CSS = `
html { color-scheme: light; }
html, body { margin: 0; background: #fff; color: #111; }
#quick-task-root, .quick-task-stage {
  box-sizing: border-box;
  min-height: 100vh;
  min-height: 100dvh;
  padding: calc(8px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));
  background: #fff;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: manipulation;
  font-family: Arial, sans-serif;
  font-size: 16px;
  line-height: 1.4;
}
.jspsych-display-element { display: flex; flex-direction: column; min-height: 100%; outline: none; }
.jspsych-content-wrapper { display: flex; margin: auto; width: 100%; }
.jspsych-content { max-width: 100%; text-align: center; margin: auto; }
.jspsych-btn, .jspsych-btn-numpad {
  display: inline-block;
  padding: 10px 14px;
  margin: 6px;
  font-size: 16px;
  font-family: Arial, sans-serif;
  cursor: pointer;
  background: #fff;
  color: #333;
  border: 1px solid #ccc;
  border-radius: 4px;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.jspsych-btn-grid {
  display: inline-block;
  width: 64px;
  height: 64px;
  line-height: 64px;
  border: 3px solid #000;
  font-size: 24px;
  font-family: Arial, sans-serif;
  text-align: center;
  background: #fff;
  box-sizing: content-box;
  cursor: pointer;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.jspsych-btn-grid-responded {
  background: rgb(220, 0, 0);
  color: #fff;
  width: 64px;
  height: 64px;
  line-height: 64px;
  border: 3px solid #000;
  font-size: 24px;
  text-align: center;
  pointer-events: none;
  box-sizing: content-box;
  touch-action: none;
}
.jspsych-grid { display: inline-block; padding: 0; margin: 0; background: #fff; }
.whiteBox, .redBox, .jspsych-btn-cover {
  width: 64px;
  height: 64px;
  border: 3px solid #000;
  box-sizing: content-box;
}
.jspsych-btn-cover { width: 100%; height: 100%; background: #fff; }
.redBox { background: rgb(220, 0, 0); }
.whiteBox { background: #fff; }
#message-box { font-size: 18px; color: firebrick; min-height: 48px; margin: 10px; }
@media (max-width: 399px) { .responsive-text { font-size: 1rem; } }
@media (min-width: 400px) and (max-width: 1000px) { .responsive-text { font-size: calc(1rem + 1vw); } }
@media (min-width: 1001px) { .responsive-text { font-size: 1.75rem; line-height: 2rem; } }
@media (hover: none), (pointer: coarse) {
  .jspsych-btn-grid:hover { background: #fff; }
  .jspsych-btn:hover, .jspsych-btn-numpad:hover { background: #fff; border-color: #ccc; }
}
`;

export function injectStageCss(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STAGE_CSS;
  document.head.appendChild(style);
}

export const TASK_PAGE_STYLE = `<style>${STAGE_CSS}</style>`;
