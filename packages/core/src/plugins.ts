import { JsPsych, ParameterType } from "jspsych";
import { FULLSCREEN_DELAY_MS } from "./constants";
import { bindFastTap, noteRemovedControl } from "./pointer";

const fullscreenInfo = {
  name: "fullscreen",
  version: "1.0.0",
  parameters: {
    fullscreen_mode: { type: ParameterType.BOOL, default: true },
    delay_after: { type: ParameterType.INT, default: FULLSCREEN_DELAY_MS },
    message: {
      type: ParameterType.HTML_STRING,
      default: "<p>The task will use the full screen when you continue.</p>",
    },
    button_label: { type: ParameterType.STRING, default: "Continue" },
  },
} as const;

function fullscreenAvailable(): boolean {
  if (typeof Element !== "undefined" && "ALLOW_KEYBOARD_INPUT" in Element) return false;
  const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  return typeof root.requestFullscreen === "function" || typeof root.webkitRequestFullscreen === "function";
}

function requestFullscreen(): void {
  const root = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    const req = root.requestFullscreen?.bind(root) ?? root.webkitRequestFullscreen?.bind(root);
    const result = req ? req() : null;
    if (result && typeof (result as Promise<void>).then === "function") {
      (result as Promise<void>).then(
        () => undefined,
        () => undefined,
      );
    }
  } catch {
    /* iPhone has no Fullscreen API. A throw must not skip the rest of the task. */
  }
}

function exitFullscreen(): void {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      const result = document.exitFullscreen();
      if (result && typeof result.then === "function") {
        result.then(
          () => undefined,
          () => undefined,
        );
      }
    }
  } catch {
    /* Leaving fullscreen is optional. */
  }
}

/** 1000ms delay_after, including when the device cannot enter fullscreen. */
export class FullscreenDelayPlugin {
  static info = fullscreenInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: { fullscreen_mode: boolean; delay_after: number; message: string; button_label: string }): void {
    let finished = false;
    const finish = (success: boolean) => {
      if (finished) return;
      finished = true;
      display.innerHTML = "";
      this.jsPsych.pluginAPI.setTimeout(() => {
        this.jsPsych.finishTrial({ success });
      }, trial.delay_after);
    };

    if (!trial.fullscreen_mode) {
      exitFullscreen();
      finish(true);
      return;
    }
    if (!fullscreenAvailable()) {
      finish(false);
      return;
    }

    display.innerHTML =
      `<div class="jspsych-content"><div class="responsive-text">${trial.message}</div>` +
      `<button type="button" class="jspsych-btn" id="jspsych-fullscreen-btn">${trial.button_label}</button></div>`;
    const button = display.querySelector<HTMLButtonElement>("#jspsych-fullscreen-btn");
    if (!button) {
      finish(false);
      return;
    }
    bindFastTap(button, () => {
      noteRemovedControl(button);
      requestFullscreen();
      finish(true);
    });
  }
}

const pagesInfo = {
  name: "instructions",
  version: "1.0.0",
  parameters: {
    pages: { type: ParameterType.HTML_STRING, array: true, default: [] as string[] },
    /** Called when the trial starts. Type FUNCTION so jsPsych does not invoke it early. */
    get_pages: { type: ParameterType.FUNCTION, default: null as unknown as (() => string[]) | null },
    button_label: { type: ParameterType.STRING, default: "Next" },
    button_id: { type: ParameterType.STRING, default: "jspsych-instructions-next" },
  },
} as const;

export class InstructionsPlugin {
  static info = pagesInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(
    display: HTMLElement,
    trial: { pages: string[]; get_pages: (() => string[]) | null; button_label: string; button_id: string },
  ): void {
    const pages = typeof trial.get_pages === "function" ? trial.get_pages() : trial.pages;
    let index = 0;
    const show = () => {
      const html = pages[index] ?? "";
      display.innerHTML =
        `<div class="jspsych-content"><div class="responsive-text">${html}</div>` +
        `<button type="button" class="jspsych-btn" id="${trial.button_id}">${trial.button_label}</button></div>`;
      const button = display.querySelector<HTMLButtonElement>(`#${trial.button_id}`);
      if (!button) return;
      bindFastTap(button, () => {
        noteRemovedControl(button);
        index += 1;
        if (index >= pages.length) this.jsPsych.finishTrial({ pages: pages.length });
        else show();
      });
    };
    show();
  }
}

const choiceInfo = {
  name: "two-choice",
  version: "1.0.0",
  parameters: {
    stimulus: { type: ParameterType.HTML_STRING, default: "" },
    choices: { type: ParameterType.STRING, array: true, default: [] as string[] },
  },
} as const;

export class TwoChoicePlugin {
  static info = choiceInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: { stimulus: string; choices: string[] }): void {
    const start = performance.now();
    const buttons = trial.choices
      .map((label, i) => `<button type="button" class="jspsych-btn" data-choice="${i}">${label}</button>`)
      .join("");
    display.innerHTML = `<div class="jspsych-content"><div class="responsive-text">${trial.stimulus}</div><div>${buttons}</div></div>`;
    let done = false;
    display.querySelectorAll<HTMLButtonElement>("button[data-choice]").forEach((button) => {
      bindFastTap(button, (detail) => {
        if (done) return;
        done = true;
        // The next screen's button can sit on this spot. Record it before the trial ends.
        noteRemovedControl(button);
        const response = Number(button.dataset.choice);
        this.jsPsych.finishTrial({
          response,
          choice: trial.choices[response],
          rt: detail.tapTime - start,
          rt_event: "pointerdown",
          rt_clock: "performance.now",
        });
      });
    });
  }
}
