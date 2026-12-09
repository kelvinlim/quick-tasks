import { injectStageCss, runTaskSession, summarizeSpatial, type TrialRow } from "@quick-tasks/core";
import { buildSpatialTimeline } from "./timeline";
import { TASK_ID, TASK_VERSION } from "./version";

export function start(root?: HTMLElement): Promise<void> {
  const el = root ?? document.getElementById("quick-task-root");
  if (!el) return Promise.reject(new Error("Missing #quick-task-root"));
  return runTaskSession({
    task: TASK_ID,
    taskVersion: TASK_VERSION,
    root: el,
    kind: "spatial",
    buildTimeline: buildSpatialTimeline,
    selectRows: (rows: TrialRow[]) => rows.filter((row) => row.trial_type === "spatial-span-recall"),
    summarize: (rows) => summarizeSpatial(rows),
  });
}

const holder = window as unknown as { QuickTasks?: Record<string, unknown> };
holder.QuickTasks = holder.QuickTasks || {};
holder.QuickTasks.spatialSpan = { start };

injectStageCss();
const auto = document.getElementById("quick-task-root");
if (auto && auto.dataset.autostart !== "false") void start(auto);
