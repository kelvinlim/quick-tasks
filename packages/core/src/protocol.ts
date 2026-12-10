import { PROTOCOL_VERSION } from "./constants";

export type TaskId = "grid-trails" | "spatial-span" | "template";

export interface TaskConfigMessage {
  type: "TASK_CONFIG";
  protocol_version: number;
  task: string;
  params?: Record<string, unknown>;
  participant_id?: string;
  session_id?: string;
  locale?: string;
}

export interface TaskReadyMessage {
  type: "TASK_READY";
  protocol_version: number;
  task: string;
  task_version: string;
}

export interface TaskProgressMessage {
  type: "TASK_PROGRESS";
  protocol_version: number;
  task: string;
  pct: number;
}

export interface TaskCompleteMessage {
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

export interface TaskErrorMessage {
  type: "TASK_ERROR";
  protocol_version: number;
  task: string;
  code: string;
  message: string;
}

export type HostToTaskMessage = TaskConfigMessage;
export type TaskToHostMessage = TaskReadyMessage | TaskProgressMessage | TaskCompleteMessage | TaskErrorMessage;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function allowedOrigin(origin: string, allowed: readonly string[]): boolean {
  if (!origin) return false;
  return allowed.includes(origin);
}

/**
 * Accept TASK_CONFIG only when the version, task id, and shape match.
 * Returns null when the message is a different type or is malformed.
 */
export function parseTaskConfig(data: unknown, expectedTask: string): TaskConfigMessage | { error: string } | null {
  if (!isRecord(data) || data.type !== "TASK_CONFIG") return null;
  if (data.protocol_version !== PROTOCOL_VERSION) {
    return { error: `Unsupported protocol_version ${String(data.protocol_version)}` };
  }
  if (data.task !== expectedTask) return { error: `Task mismatch: expected ${expectedTask}` };
  if (data.params != null && !isRecord(data.params)) return { error: "params must be an object" };
  return {
    type: "TASK_CONFIG",
    protocol_version: PROTOCOL_VERSION,
    task: expectedTask,
    params: (data.params as Record<string, unknown> | undefined) ?? {},
    participant_id: typeof data.participant_id === "string" ? data.participant_id : undefined,
    session_id: typeof data.session_id === "string" ? data.session_id : undefined,
    locale: typeof data.locale === "string" ? data.locale : undefined,
  };
}
