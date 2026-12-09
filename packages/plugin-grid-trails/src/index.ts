import { JsPsych, ParameterType } from "jspsych";
import { bindFastTap, CELL_SIZE, GRID_SIZE, noteRemovedControl, RT_CLOCK, RT_EVENT } from "@quick-tasks/core";

export type CellValue = number | string;

const info = {
  name: "trails",
  version: "1.0.0",
  parameters: {
    grid_size: { type: ParameterType.INT, default: GRID_SIZE },
    size_cells: { type: ParameterType.INT, default: CELL_SIZE },
    correct_order: { type: ParameterType.COMPLEX, default: [] as CellValue[] },
    random_order: { type: ParameterType.COMPLEX, default: [] as CellValue[] },
    trails_type: { type: ParameterType.STRING, default: "A" },
  },
} as const;

interface TrailsTrial {
  grid_size: number;
  size_cells: number;
  correct_order: CellValue[];
  random_order: CellValue[];
  trails_type: string;
}

function indexToCoordinates(index: number, grid: number): [number, number] {
  return [index % grid, Math.floor(index / grid)];
}

function coordDistance(a: [number, number], b: [number, number]): number {
  return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 1000) / 1000;
}

export class TrailsPlugin {
  static info = info;
  constructor(private jsPsych: JsPsych) {}

  trial(display: HTMLElement, trial: TrailsTrial): void {
    const grid = trial.grid_size;
    const step = trial.size_cells - 3;
    const paper = grid * trial.size_cells;
    const correct = typeof trial.correct_order === "function" ? (trial.correct_order as () => CellValue[])() : trial.correct_order;
    const order = typeof trial.random_order === "function" ? (trial.random_order as () => CellValue[])() : trial.random_order;
    let nResponse = 0;
    const timeRT: number[] = [];
    const missBoxValue: CellValue[] = [];
    const missExpectedValue: CellValue[] = [];
    const missGridIndex: number[] = [];
    const missExpectedGridIndex: number[] = [];
    const missDistance: number[] = [];
    const missTimeRT: number[] = [];
    let ended = false;

    const cells: string[] = [];
    for (let i = 0; i < order.length; i++) {
      const row = Math.floor(i / grid);
      const col = i % grid;
      cells.push(
        `<div class="jspsych-btn-grid" style="position:absolute;top:${row * step}px;left:${col * step}px;" ` +
          `id="jspsych-spatial-span-grid-button-${i}" data-choice="${i}" role="button">${order[i]}</div>`,
      );
    }

    display.innerHTML =
      `<div class="jspsych-content"><div style="font-size:24px">GO!</div>` +
      `<div id="message-box"></div>` +
      `<div id="jspsych-html-button-response-btngroup" style="position:relative;width:${paper}px;height:${paper}px;margin:0 auto;touch-action:manipulation;">` +
      cells.join("") +
      `</div></div>`;

    const start = performance.now();
    const message = display.querySelector<HTMLElement>("#message-box");

    const end = (tapTime: number) => {
      if (ended) return;
      ended = true;
      this.jsPsych.finishTrial({
        rt: tapTime - start,
        randomOrder: order,
        timeRT,
        missBoxValue,
        missExpectedValue,
        missGridIndex,
        missExpectedGridIndex,
        missDistance,
        missTimeRT,
        gridSize: grid,
        trailsType: trial.trails_type,
        rt_event: RT_EVENT,
        rt_clock: RT_CLOCK,
      });
    };

    display.querySelectorAll<HTMLElement>(".jspsych-btn-grid").forEach((cell) => {
      const gridIndex = Number(cell.dataset.choice);
      bindFastTap(cell, (detail) => {
        if (ended) return;
        const boxValue = order[gridIndex];
        const expectedValue = correct[nResponse];
        const expectedGridIndex = order.indexOf(expectedValue);
        const clickTime = detail.tapTime - start;
        if (expectedValue === boxValue) {
          nResponse += 1;
          cell.className = "jspsych-btn-grid-responded";
          timeRT.push(clickTime);
          if (message) message.textContent = "";
          if (nResponse === correct.length) {
            noteRemovedControl(cell);
            end(detail.tapTime);
          }
        } else {
          missBoxValue.push(boxValue);
          missExpectedValue.push(expectedValue);
          missGridIndex.push(gridIndex);
          missExpectedGridIndex.push(expectedGridIndex);
          missDistance.push(coordDistance(indexToCoordinates(gridIndex, grid), indexToCoordinates(expectedGridIndex, grid)));
          missTimeRT.push(clickTime);
          const suggestion =
            nResponse === 0
              ? `start with "${expectedValue}".`
              : `what comes after "${correct[nResponse - 1]}"?`;
          if (message) message.innerHTML = `Wrong choice, ${nResponse === 0 ? suggestion : `<br/> ${suggestion}`}`;
        }
      });
    });
  }
}

export default TrailsPlugin;
