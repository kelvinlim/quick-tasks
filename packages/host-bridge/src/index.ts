/**
 * Reference host for tictech (and any web host). Copy this file.
 * It speaks protocol version 1 from docs/PROTOCOL.md and does not import the task runtime.
 */

export const PROTOCOL_VERSION = 1;

export interface TaskConfig {
  type: "TASK_CONFIG";
  protocol_version: number;
  task: string;
  params: Record<string, unknown>;
  participant_id?: string;
  session_id?: string;
  locale?: string;
}

export interface TaskComplete {
  type: "TASK_COMPLETE";
  protocol_version: number;
  task: string;
  task_version: string;
  bundle_sha: string;
  started_at: string;
  ended_at: string;
  participant_id?: string;
  session_id?: string;
  device: Record<string, unknown>;
  summary: Record<string, string>;
  raw_data: unknown[];
}

export interface TaskFrame {
  src: string;
  contentWindow: { postMessage: (message: unknown, origin: string) => void } | null;
}

export interface MessageEventLike {
  origin: string;
  source: unknown;
  data: unknown;
}

export interface TaskHostOptions {
  iframe: TaskFrame;
  /** Base used to resolve a relative iframe src. Defaults to window.location.origin. */
  baseUrl?: string;
  task: string;
  params?: Record<string, unknown>;
  participantId?: string;
  sessionId?: string;
  locale?: string;
  /** How long to wait for TASK_READY, then for TASK_COMPLETE. */
  readyTimeoutMs?: number;
  completeTimeoutMs?: number;
  onProgress?: (pct: number) => void;
}

export interface TaskHost {
  handleMessage: (event: MessageEventLike) => void;
  result: Promise<TaskComplete>;
  close: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function originOf(src: string, baseUrl: string): string {
  return new URL(src, baseUrl).origin;
}

/**
 * Listen with `window.addEventListener("message", host.handleMessage)` after calling this.
 * The iframe src must already include `parent_origin` set to this page's origin.
 */
export function createTaskHost(options: TaskHostOptions): TaskHost {
  const base = options.baseUrl ?? (typeof location !== "undefined" ? location.href : "https://localhost/");
  const taskOrigin = originOf(options.iframe.src, base);
  let settled = false;
  let ready = false;
  let resolveDone: (value: TaskComplete) => void = () => undefined;
  let rejectDone: (reason: Error) => void = () => undefined;
  const result = new Promise<TaskComplete>((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  const fail = (code: string, message: string) => {
    if (settled) return;
    settled = true;
    globalThis.clearTimeout(readyTimer);
    globalThis.clearTimeout(completeTimer);
    rejectDone(new Error(`${code}: ${message}`));
  };

  const readyTimer = globalThis.setTimeout(() => fail("timeout", "TASK_READY did not arrive"), options.readyTimeoutMs ?? 20_000);
  let completeTimer: ReturnType<typeof setTimeout> | undefined;

  const handleMessage = (event: MessageEventLike) => {
    if (settled) return;
    if (event.origin !== taskOrigin) return;
    if (options.iframe.contentWindow && event.source !== options.iframe.contentWindow) return;
    if (!isRecord(event.data) || typeof event.data.type !== "string") return;
    const type = event.data.type;
    if (type === "TASK_READY") {
      if (event.data.task !== options.task || event.data.protocol_version !== PROTOCOL_VERSION) {
        fail("protocol", "TASK_READY did not match this task");
        return;
      }
      if (ready) return;
      ready = true;
      globalThis.clearTimeout(readyTimer);
      completeTimer = globalThis.setTimeout(
        () => fail("timeout", "TASK_COMPLETE did not arrive"),
        options.completeTimeoutMs ?? 30 * 60 * 1000,
      );
      const config: TaskConfig = {
        type: "TASK_CONFIG",
        protocol_version: PROTOCOL_VERSION,
        task: options.task,
        params: options.params ?? {},
        participant_id: options.participantId,
        session_id: options.sessionId,
        locale: options.locale,
      };
      options.iframe.contentWindow?.postMessage(config, taskOrigin);
      return;
    }
    if (!ready) return;
    if (type === "TASK_PROGRESS" && typeof event.data.pct === "number") {
      options.onProgress?.(event.data.pct);
      return;
    }
    if (type === "TASK_ERROR") {
      fail(String(event.data.code ?? "error"), String(event.data.message ?? "Task error"));
      return;
    }
    if (type === "TASK_COMPLETE") {
      if (event.data.task !== options.task || event.data.protocol_version !== PROTOCOL_VERSION) {
        fail("protocol", "TASK_COMPLETE did not match this task");
        return;
      }
      if (!Array.isArray(event.data.raw_data) || !isRecord(event.data.summary)) {
        fail("protocol", "TASK_COMPLETE is missing summary or raw_data");
        return;
      }
      settled = true;
      globalThis.clearTimeout(readyTimer);
      globalThis.clearTimeout(completeTimer);
      resolveDone(event.data as unknown as TaskComplete);
    }
  };

  return {
    handleMessage,
    result,
    close: () => fail("closed", "Host closed the task"),
  };
}
