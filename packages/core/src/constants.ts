/** Host/task messages use this number. Bump only with a documented schema change. */
export const PROTOCOL_VERSION = 1;

/** Qualtrics embedded-data fields are unreliable above this many UTF-8 bytes. */
export const EMBEDDED_LIMIT = 20_000;

/** Each overflow piece stays under the field limit with room for Qualtrics overhead. */
export const EMBEDDED_PART_LIMIT = 18_000;

/** A pointerup farther than this from its pointerdown is a scroll, not a tap. */
export const TAP_SLOP_PX = 12;

/** Ignore a new press this soon after a control was removed, when it lands nearby. */
export const REMOVED_CONTROL_MS = 400;

export const REMOVED_CONTROL_PX = 36;

/**
 * jsPsych 6 fullscreen `delay_after` default. TrailsAB.py scores `time_elapsed`
 * on the trails rows, which includes this pause. Do not drop it.
 */
export const FULLSCREEN_DELAY_MS = 1000;

export const SQUARE_MS = 1000;

export const GRID_SIZE = 4;

/** CSS cell is 64px plus a 3px border; the step overlaps by 3px, matching the prior grid. */
export const CELL_SIZE = 70;

export const CELL_STEP = CELL_SIZE - 3;

export const RT_EVENT = "pointerdown";

export const RT_CLOCK = "performance.now";

export const RT_SEMANTICS =
  "rt, timeRT, and missTimeRT are milliseconds from stimulus onset (performance.now) to pointerdown, not Date.now() at click. The press counts only if the finger is released within 12px, so a scroll is not a response. time_elapsed is milliseconds since experiment start. The trial ends when that tap is accepted, so it no longer includes the old click delay. The fullscreen trial still waits 1000ms (delay_after) before it ends; GridA_secs and GridB_secs include that pause because they are time_elapsed/1000.";

export const DECODER_KEEP = [
  "trial_type",
  "trial_index",
  "time_elapsed",
  "internal_node_id",
  "rt",
  "rt_clock",
  "rt_event",
  "trailsType",
  "gridSize",
  "randomOrder",
  "timeRT",
  "missBoxValue",
  "missExpectedValue",
  "missGridIndex",
  "missExpectedGridIndex",
  "missDistance",
  "missTimeRT",
  "set_size",
  "accuracy",
  "recall",
  "stimuli",
  "distance",
] as const;
