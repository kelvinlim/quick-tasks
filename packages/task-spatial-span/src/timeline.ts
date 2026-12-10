import type { JsPsych } from "jspsych";
import {
  FullscreenDelayPlugin,
  InstructionsPlugin,
  SQUARE_MS,
  TwoChoicePlugin,
  spatialDiagram,
  type TaskParams,
} from "@quick-tasks/core";
import { CoverPlugin, RecallPlugin, ShowSquarePlugin, type Coord } from "@quick-tasks/plugin-spatial-span";

function matrix(): Coord[] {
  const cells: Coord[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) cells.push([row, col]);
  }
  return cells;
}

function plan(jsPsych: JsPsych, params: TaskParams): { practice: number[]; main: number[] } {
  const short = params.short === true;
  const min = short ? 3 : Number(params.min_set_size ?? 3);
  const max = short ? 3 : Number(params.max_set_size ?? 5);
  const reps = short ? 1 : Number(params.repetitions ?? 2);
  const real: number[] = [];
  for (let size = min; size <= max; size++) {
    for (let r = 0; r < reps; r++) real.push(size);
  }
  const shuffled = real.length ? (jsPsych.randomization.shuffle(real) as number[]) : [];
  // Prefix matches the previous task: two unused practice slots, then a 3 and a 4
  // that the "read instructions" path actually runs, then the scored trials.
  const setSizes = [3, 4, 3, 4, ...shuffled];
  return { practice: [setSizes[2], setSizes[3]], main: setSizes.slice(4) };
}

function sequence(jsPsych: JsPsych, size: number, withCover: boolean): unknown[] {
  let selection: Coord[] | null = null;
  const ensure = (): Coord[] => {
    if (!selection) {
      selection = jsPsych.randomization.sampleWithoutReplacement(matrix(), size) as Coord[];
    }
    return selection;
  };
  const nodes: any[] = [];
  for (let i = 0; i < size; i++) {
    nodes.push({
      type: ShowSquarePlugin,
      grid_size: 4,
      size_cells: 70,
      trial_duration: SQUARE_MS,
      display_red_box: true,
      selected_box: () => ensure()[i],
    });
    if (withCover) {
      nodes.push({ type: CoverPlugin, grid_size: 4, size_cells: 70, trial_duration: SQUARE_MS });
    }
  }
  nodes.push({
    type: RecallPlugin,
    grid_size: 4,
    size_cells: 70,
    correct_order: () => ensure(),
    data: { set_size: size },
    on_finish: () => {
      selection = null;
    },
  });
  nodes.push({
    type: InstructionsPlugin,
    button_label: "Next Trial",
    get_pages: () => {
      const last = jsPsych.data.get().last(1).values()[0] as { accuracy?: number };
      const got = last?.accuracy ?? 0;
      return [
        `<b>You recalled <span style="color:#00c">${got} out of ${size}</span> squares in their correct order.</b>`,
      ];
    },
  });
  return nodes;
}

export function buildSpatialTimeline(jsPsych: JsPsych, params: TaskParams): any[] {
  const sizes = plan(jsPsych, params);
  let readInstructions = false;
  const practice: any[] = [
    {
      type: InstructionsPlugin,
      button_label: "Next",
      pages: [
        "<b>INSTRUCTIONS</b><br><br>This task asks you to remember where squares turned red, and in what order.",
        `Several squares turn red, one at a time. Remember the positions and the order.<br><br>${spatialDiagram()}`,
        "Then an empty grid appears. Tap the squares in the order they turned red. Backspace removes your last tap.",
        "If you forget one, guess and keep the rest in order.<br>Press Next for the practice trials.",
      ],
    },
    ...sequence(jsPsych, sizes.practice[0], false),
    ...sequence(jsPsych, sizes.practice[1], false),
  ];
  const main = sizes.main.flatMap((size) => sequence(jsPsych, size, true));
  return [
    { type: FullscreenDelayPlugin, fullscreen_mode: true },
    {
      type: TwoChoicePlugin,
      stimulus:
        "This is a square-memory task. If this is your first time, read the instructions. You can also skip them.",
      choices: ["Read the instructions", "skip instructions"],
      on_finish: (data: { response?: number }) => {
        readInstructions = data.response === 0;
      },
    },
    { timeline: practice, conditional_function: () => readInstructions },
    {
      type: InstructionsPlugin,
      button_label: "Next",
      pages: [
        "We have finished the practice.<br><br>The main trials start now.<br>A blank square covers the grid after each red square.<br>After a few squares, the recall grid appears.<br><br>Press Next to start.",
      ],
    },
    ...main,
    { type: FullscreenDelayPlugin, fullscreen_mode: false },
  ];
}
