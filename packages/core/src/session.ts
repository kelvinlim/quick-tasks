import { initJsPsych, JsPsych } from "jspsych";
import { PROTOCOL_VERSION } from "./constants";
import { bundleSha, deviceInfo, guardAudioContext } from "./device";
import { parseTaskConfig, type TaskCompleteMessage, type TaskToHostMessage } from "./protocol";
import type { TrialRow } from "./serialize";
import { injectStageCss } from "./stage";

export interface TaskParams {
  short?: boolean;
  min_set_size?: number;
  max_set_size?: number;
  repetitions?: number;
  [key: string]: unknown;
}

export interface SessionOptions {
  task: string;
  taskVersion: string;
  root: HTMLElement;
  kind: "trails" | "spatial" | "template";
  buildTimeline: (jsPsych: JsPsych, params: TaskParams) => any[];
  selectRows: (rows: TrialRow[]) => TrialRow[];
  summarize: (rows: TrialRow[]) => Record<string, string>;
}

interface DirectLaunch {
  params?: TaskParams;
  onComplete?: (message: TaskCompleteMessage) => void;
}

function readDirectLaunch(): DirectLaunch {
  const holder = window as unknown as { __QUICK_TASKS_DIRECT__?: DirectLaunch };
  return holder.__QUICK_TASKS_DIRECT__ ?? {};
}

function post(targetOrigin: string, message: TaskToHostMessage): void {
  if (window.parent === window) return;
  window.parent.postMessage(message, targetOrigin);
}

export async function runTaskSession(options: SessionOptions): Promise<void> {
  injectStageCss();
  guardAudioContext();
  const query = new URLSearchParams(location.search);
  const parentOrigin = query.get("parent_origin");
  const framed = Boolean(parentOrigin) && window.parent !== window;
  const direct = readDirectLaunch();

  const ready = () => {
    if (!framed || !parentOrigin) return;
    post(parentOrigin, {
      type: "TASK_READY",
      protocol_version: PROTOCOL_VERSION,
      task: options.task,
      task_version: options.taskVersion,
    });
  };

  let params: TaskParams = {};
  if (query.get("short") === "1" || (window as unknown as { __TASK_SHORT__?: boolean }).__TASK_SHORT__ === true) {
    params.short = true;
  }
  if (direct.params) params = { ...params, ...direct.params };
  let participantId = typeof direct.params?.participant_id === "string" ? direct.params.participant_id : undefined;
  let sessionId = typeof direct.params?.session_id === "string" ? direct.params.session_id : undefined;

  if (framed && parentOrigin) {
    const config = await new Promise<{ params: TaskParams; participantId?: string; sessionId?: string } | null>((resolve) => {
      const fail = (message: string) => {
        window.removeEventListener("message", onMessage);
        post(parentOrigin, {
          type: "TASK_ERROR",
          protocol_version: PROTOCOL_VERSION,
          task: options.task,
          code: "config",
          message,
        });
        options.root.textContent = message;
        resolve(null);
      };
      const timer = window.setTimeout(() => fail("Timed out waiting for TASK_CONFIG"), 10_000);
      function onMessage(event: MessageEvent) {
        if (event.origin !== parentOrigin || event.source !== window.parent) return;
        const parsed = parseTaskConfig(event.data, options.task);
        if (!parsed) return;
        window.clearTimeout(timer);
        window.removeEventListener("message", onMessage);
        if ("error" in parsed) {
          post(parentOrigin, {
            type: "TASK_ERROR",
            protocol_version: PROTOCOL_VERSION,
            task: options.task,
            code: "config",
            message: parsed.error,
          });
          options.root.textContent = parsed.error;
          resolve(null);
          return;
        }
        resolve({
          params: { ...params, ...(parsed.params as TaskParams) },
          participantId: parsed.participant_id,
          sessionId: parsed.session_id,
        });
      }
      window.addEventListener("message", onMessage);
      ready();
    });
    if (!config) return;
    params = config.params;
    if (config.participantId) participantId = config.participantId;
    if (config.sessionId) sessionId = config.sessionId;
  } else {
    ready();
  }

  const startedAt = new Date().toISOString();

  let lastPct = -1;
  const sendProgress = (pct: number) => {
    const rounded = Math.max(0, Math.min(100, Math.round(pct)));
    if (rounded === lastPct) return;
    lastPct = rounded;
    if (framed && parentOrigin) {
      post(parentOrigin, { type: "TASK_PROGRESS", protocol_version: PROTOCOL_VERSION, task: options.task, pct: rounded });
    }
  };

  try {
    const jsPsych = initJsPsych({
      display_element: options.root,
      use_webaudio: false,
      auto_preload: false,
      show_progress_bar: false,
      on_trial_finish: () => {
        try {
          const progress = jsPsych.getProgress();
          const total = Number(progress.total_trials) || 0;
          const current = Number(progress.current_trial_global) || 0;
          sendProgress(total ? (current / total) * 100 : 0);
        } catch {
          /* Progress is informational. A failure here must not end the task. */
        }
      },
    });
    const timeline = options.buildTimeline(jsPsych, params);
    await jsPsych.run(timeline);
    const rows = jsPsych.data.get().values() as TrialRow[];
    const selected = options.selectRows(rows);
    const message: TaskCompleteMessage = {
      type: "TASK_COMPLETE",
      protocol_version: PROTOCOL_VERSION,
      task: options.task,
      task_version: options.taskVersion,
      bundle_sha: bundleSha(),
      started_at: startedAt,
      ended_at: new Date().toISOString(),
      participant_id: participantId,
      session_id: sessionId,
      device: deviceInfo(),
      summary: options.summarize(selected),
      raw_data: selected,
    };
    if (framed && parentOrigin) post(parentOrigin, message);
    if (typeof direct.onComplete === "function") direct.onComplete(message);
    options.root.innerHTML = `<div class="jspsych-content"><p class="responsive-text">Task complete.</p></div>`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (framed && parentOrigin) {
      post(parentOrigin, {
        type: "TASK_ERROR",
        protocol_version: PROTOCOL_VERSION,
        task: options.task,
        code: "runtime",
        message,
      });
    }
    options.root.textContent = message;
  }
}
