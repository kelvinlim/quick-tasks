import type { JsPsych } from "jspsych";
import { FullscreenDelayPlugin, InstructionsPlugin, trailsDiagram, type TaskParams } from "@quick-tasks/core";
import { TrailsPlugin, type CellValue } from "@quick-tasks/plugin-grid-trails";

function orderB(): CellValue[] {
  return Array.from({ length: 16 }, (_, i) => {
    const half = Math.floor(i / 2);
    return i % 2 === 1 ? String.fromCharCode(half + 65) : half + 1;
  });
}

export function buildGridTrailsTimeline(jsPsych: JsPsych, _params: TaskParams): any[] {
  const numbers = Array.from({ length: 16 }, (_, i) => i + 1);
  const letters = orderB();
  const seconds = () => {
    const last = jsPsych.data.get().last(1).values()[0] as { rt?: number };
    const secs = Math.round(((last?.rt ?? 0) / 1000) * 100) / 100;
    return [`<b>You took ${secs} seconds to complete the task.</b>`];
  };
  return [
    { type: FullscreenDelayPlugin, fullscreen_mode: true },
    {
      type: InstructionsPlugin,
      button_label: "Next",
      pages: [
        "<b>INSTRUCTIONS</b><br><br>This is the Grid Trails task.<br><br>There are two parts:<br>(1) numbers<br>(2) numbers and letters",
        `The first part uses numbers.<br><br>You will see a grid of squares. Tap them in order, starting at 1, then 2, then 3, and so on. Go as quickly as you can.<br><br>${trailsDiagram("A")}`,
        "When a square is correct it turns red. If you tap the wrong square, it does not count. A message tells you, and you can try a different square.",
        "Move quickly and accurately.<br>Press Next to start.",
      ],
    },
    {
      type: TrailsPlugin,
      grid_size: 4,
      correct_order: numbers,
      random_order: () => jsPsych.randomization.sampleWithoutReplacement(numbers, numbers.length),
      trails_type: "A",
    },
    { type: InstructionsPlugin, button_label: "Next Trial", get_pages: seconds },
    {
      type: InstructionsPlugin,
      button_label: "Next",
      pages: [
        "The next part uses numbers and letters.<br><br>Each square shows one or the other.",
        `Alternate: 1, then A, then 2, then B, and so on through 8 and H.<br><br>${trailsDiagram("B")}`,
        "A correct square turns red. A wrong square does not count, and you can try again.",
        "Move quickly and accurately.<br>Press Next to start.",
      ],
    },
    {
      type: TrailsPlugin,
      grid_size: 4,
      correct_order: letters,
      random_order: () => jsPsych.randomization.sampleWithoutReplacement(letters, letters.length),
      trails_type: "B",
    },
    { type: InstructionsPlugin, button_label: "Next Trial", get_pages: seconds },
    { type: FullscreenDelayPlugin, fullscreen_mode: false },
  ];
}
