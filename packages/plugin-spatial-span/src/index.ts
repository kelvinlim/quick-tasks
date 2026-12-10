import { JsPsych, ParameterType } from "jspsych";
import { bindFastTap, CELL_SIZE, GRID_SIZE, noteRemovedControl, RT_CLOCK, RT_EVENT } from "@quick-tasks/core";

export type Coord = [number, number];

const squareInfo = {
  name: "spatial-span",
  version: "1.0.0",
  parameters: {
    grid_size: { type: ParameterType.INT, default: GRID_SIZE },
    size_cells: { type: ParameterType.INT, default: CELL_SIZE },
    trial_duration: { type: ParameterType.INT, default: 1000 },
    selected_box: { type: ParameterType.COMPLEX, default: [0, 0] as Coord },
    display_red_box: { type: ParameterType.BOOL, default: true },
  },
} as const;

interface SquareTrial {
  grid_size: number;
  size_cells: number;
  trial_duration: number;
  selected_box: Coord | (() => Coord);
  display_red_box: boolean;
}

function resolveCoord(value: Coord | (() => Coord)): Coord {
  return typeof value === "function" ? value() : value;
}

/** One red cell on a 4×4 grid, shown for trial_duration with no response. */
export class ShowSquarePlugin {
  static info = squareInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: SquareTrial): void {
    const grid = trial.grid_size;
    const step = trial.size_cells - 3;
    const paper = grid * trial.size_cells;
    const selected = resolveCoord(trial.selected_box);
    let cells = "";
    for (let row = 0; row < grid; row++) {
      for (let col = 0; col < grid; col++) {
        cells +=
          `<div class="jspsych-grid" style="position:absolute;top:${row * step}px;left:${col * step}px;">` +
          `<div class="whiteBox"></div></div>`;
      }
    }
    if (trial.display_red_box) {
      cells +=
        `<div class="jspsych-grid" style="position:absolute;top:${selected[0] * step}px;left:${selected[1] * step}px;">` +
        `<div class="redBox"></div></div>`;
    }
    display.innerHTML =
      `<div class="jspsych-content"><div id="jspsych-html-button-response-btngroup" ` +
      `style="position:relative;width:${paper}px;height:${paper}px;margin:0 auto;">${cells}</div></div>`;
    this.jsPsych.pluginAPI.setTimeout(() => {
      this.jsPsych.finishTrial({ selected_square: selected });
    }, trial.trial_duration);
  }
}

const coverInfo = {
  name: "spatial-distractor",
  version: "1.0.0",
  parameters: {
    grid_size: { type: ParameterType.INT, default: GRID_SIZE },
    size_cells: { type: ParameterType.INT, default: CELL_SIZE },
    trial_duration: { type: ParameterType.INT, default: 1000 },
  },
} as const;

/** Blank cover between red squares. No response is collected. */
export class CoverPlugin {
  static info = coverInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: { grid_size: number; size_cells: number; trial_duration: number }): void {
    const paper = trial.grid_size * trial.size_cells;
    display.innerHTML =
      `<div class="jspsych-content"><div class="jspsych-btn-cover" ` +
      `style="position:relative;width:${paper}px;height:${paper}px;margin:0 auto;"></div></div>`;
    this.jsPsych.pluginAPI.setTimeout(() => {
      this.jsPsych.finishTrial({});
    }, trial.trial_duration);
  }
}

const recallInfo = {
  name: "spatial-span-recall",
  version: "1.0.0",
  parameters: {
    grid_size: { type: ParameterType.INT, default: GRID_SIZE },
    size_cells: { type: ParameterType.INT, default: CELL_SIZE },
    correct_order: { type: ParameterType.COMPLEX, default: [] as Coord[] },
  },
} as const;

interface RecallTrial {
  grid_size: number;
  size_cells: number;
  correct_order: Coord[] | (() => Coord[]);
}

function indexToCoordinates(index: number, grid: number): [number, number] {
  return [index % grid, Math.floor(index / grid)];
}

function coordDistance(a: [number, number], b: [number, number]): number {
  return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 1000) / 1000;
}

export class RecallPlugin {
  static info = recallInfo;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: RecallTrial): void {
    const grid = trial.grid_size;
    const step = trial.size_cells - 3;
    const paper = grid * trial.size_cells;
    const correct = typeof trial.correct_order === "function" ? trial.correct_order() : trial.correct_order;
    const matrix: Coord[] = [];
    for (let row = 0; row < grid; row++) {
      for (let col = 0; col < grid; col++) matrix.push([row, col]);
    }
    const recalled: number[] = [];
    const timeRT: number[] = [];
    const cells: HTMLElement[] = [];
    let ended = false;
    const start = performance.now();

    let cellHtml = "";
    for (let i = 0; i < matrix.length; i++) {
      cellHtml +=
        `<div class="jspsych-btn-grid" style="position:absolute;top:${matrix[i][0] * step}px;left:${matrix[i][1] * step}px;" ` +
        `id="jspsych-spatial-span-grid-button-${i}" data-choice="${i}" role="button"> </div>`;
    }
    display.innerHTML =
      `<div class="jspsych-content"><div style="font-size:24px;margin-bottom:24px;">RECALL</div>` +
      `<div id="jspsych-html-button-response-btngroup" style="position:relative;width:${paper}px;height:${paper}px;margin:0 auto;touch-action:manipulation;">` +
      cellHtml +
      `</div>` +
      `<div><button type="button" class="jspsych-btn-numpad" id="jspsych-html-button-response-button-clear">Backspace</button>` +
      `<button type="button" class="jspsych-btn-numpad" id="jspsych-html-button-response-button">Continue</button></div></div>`;

    const redrawCount = () => {
      cells.forEach((cell, i) => {
        const place = recalled.indexOf(i);
        if (place >= 0) {
          cell.textContent = String(place + 1);
          cell.className = "jspsych-btn-grid-responded";
        } else {
          cell.textContent = " ";
          cell.className = "jspsych-btn-grid";
        }
      });
    };

    display.querySelectorAll<HTMLElement>(".jspsych-btn-grid").forEach((cell) => {
      cells.push(cell);
      bindFastTap(cell, (detail) => {
        if (ended) return;
        const index = Number(cell.dataset.choice);
        if (recalled.includes(index)) return;
        recalled.push(index);
        timeRT.push(detail.tapTime - start);
        redrawCount();
      });
    });

    const backspace = display.querySelector<HTMLButtonElement>("#jspsych-html-button-response-button-clear");
    if (backspace) {
      bindFastTap(backspace, () => {
        if (ended || recalled.length === 0) return;
        recalled.pop();
        timeRT.pop();
        redrawCount();
      });
    }

      const continueBtn = display.querySelector<HTMLButtonElement>("#jspsych-html-button-response-button");
    if (!continueBtn) return;
    bindFastTap(continueBtn, (detail) => {
      if (ended) return;
      ended = true;
      noteRemovedControl(continueBtn);
      const stimuli: number[] = [];
      const distance: Array<number | null> = [];
      let accuracy = 0;
      for (let i = 0; i < correct.length; i++) {
        const id = matrix.findIndex((cell) => cell[0] === correct[i][0] && cell[1] === correct[i][1]);
        stimuli.push(id);
        if (recalled[i] === id) accuracy += 1;
        if (recalled[i] == null || id < 0) distance.push(null);
        else distance.push(coordDistance(indexToCoordinates(recalled[i], grid), indexToCoordinates(id, grid)));
      }
      this.jsPsych.finishTrial({
        rt: detail.tapTime - start,
        recall: recalled,
        stimuli,
        distance,
        timeRT,
        accuracy,
        rt_event: RT_EVENT,
        rt_clock: RT_CLOCK,
      });
    });
  }
}
