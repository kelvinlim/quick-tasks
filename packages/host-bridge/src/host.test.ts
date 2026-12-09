import { afterEach, describe, expect, it, vi } from "vitest";
import { createTaskHost, PROTOCOL_VERSION } from "./index";

afterEach(() => {
  vi.useRealTimers();
});

describe("createTaskHost", () => {
  it("sends TASK_CONFIG only after TASK_READY from the task origin, then resolves on TASK_COMPLETE", async () => {
    const posted: unknown[] = [];
    const contentWindow = { postMessage: (message: unknown) => posted.push(message) };
    const iframe = {
      src: "https://kelvinlim.github.io/quick-tasks/tasks/grid-trails/1.0.0/task.html",
      contentWindow,
    };
    const progress: number[] = [];
    const host = createTaskHost({
      iframe,
      task: "grid-trails",
      params: { short: false },
      participantId: "s1",
      sessionId: "sess",
      onProgress: (pct) => progress.push(pct),
      readyTimeoutMs: 5_000,
    });

    host.handleMessage({
      origin: "https://evil.example",
      source: contentWindow,
      data: { type: "TASK_READY", protocol_version: PROTOCOL_VERSION, task: "grid-trails" },
    });
    expect(posted).toEqual([]);

    host.handleMessage({
      origin: "https://kelvinlim.github.io",
      source: contentWindow,
      data: { type: "TASK_READY", protocol_version: PROTOCOL_VERSION, task: "grid-trails", task_version: "1.0.0" },
    });
    expect(posted).toEqual([
      {
        type: "TASK_CONFIG",
        protocol_version: 1,
        task: "grid-trails",
        params: { short: false },
        participant_id: "s1",
        session_id: "sess",
        locale: undefined,
      },
    ]);

    host.handleMessage({
      origin: "https://kelvinlim.github.io",
      source: contentWindow,
      data: { type: "TASK_PROGRESS", protocol_version: 1, task: "grid-trails", pct: 40 },
    });
    expect(progress).toEqual([40]);

    const pending = host.result;
    host.handleMessage({
      origin: "https://kelvinlim.github.io",
      source: contentWindow,
      data: {
        type: "TASK_COMPLETE",
        protocol_version: 1,
        task: "grid-trails",
        task_version: "1.0.0",
        bundle_sha: "abc",
        started_at: "t0",
        ended_at: "t1",
        device: {},
        summary: { GridA_secs: "1" },
        raw_data: [{ trial_type: "trails" }],
      },
    });
    await expect(pending).resolves.toMatchObject({ summary: { GridA_secs: "1" } });
  });
});
