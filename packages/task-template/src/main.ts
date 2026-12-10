import { JsPsych, ParameterType } from "jspsych";
import { bindFastTap, injectStageCss, noteRemovedControl, RT_CLOCK, RT_EVENT, runTaskSession, type TaskParams, type TrialRow } from "@quick-tasks/core";

const info = {
  name: "template-complete",
  version: "1.0.0",
  parameters: {
    prompt: { type: ParameterType.HTML_STRING, default: "Template task. Press Done." },
  },
} as const;

class TemplatePlugin {
  static info = info;
  constructor(private jsPsych: JsPsych) {}
  trial(display: HTMLElement, trial: { prompt: string }): void {
    const start = performance.now();
    display.innerHTML =
      `<div class="jspsych-content"><p class="responsive-text">${trial.prompt}</p>` +
      `<button type="button" class="jspsych-btn" id="template-done">Done</button></div>`;
    const button = display.querySelector<HTMLButtonElement>("#template-done");
    if (!button) return;
    bindFastTap(button, (detail) => {
      noteRemovedControl(button);
      this.jsPsych.finishTrial({
        rt: detail.tapTime - start,
        rt_event: RT_EVENT,
        rt_clock: RT_CLOCK,
      });
    });
  }
}

export function buildTemplateTimeline(_jsPsych: JsPsych, _params: TaskParams): any[] {
  return [{ type: TemplatePlugin, prompt: "Template task. This screen exists so a new task has a starting point. Press Done." }];
}

export function start(root?: HTMLElement): Promise<void> {
  const el = root ?? document.getElementById("quick-task-root");
  if (!el) return Promise.reject(new Error("Missing #quick-task-root"));
  return runTaskSession({
    task: "template",
    taskVersion: "1.0.0",
    root: el,
    kind: "template",
    buildTimeline: buildTemplateTimeline,
    selectRows: (rows: TrialRow[]) => rows.filter((row) => row.trial_type === "template-complete"),
    summarize: (rows) => ({ template_done: rows.length ? "1" : "0" }),
  });
}

const holder = window as unknown as { QuickTasks?: Record<string, unknown> };
holder.QuickTasks = holder.QuickTasks || {};
holder.QuickTasks.template = { start };
injectStageCss();
const auto = document.getElementById("quick-task-root");
if (auto && auto.dataset.autostart !== "false") void start(auto);
