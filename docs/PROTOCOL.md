# Host protocol

Version 1. The JSON Schema is `docs/protocol.schema.json`. Tasks and hosts ignore messages whose `protocol_version` is not `1`.

The task runs in an iframe (or, for the Qualtrics direct-injection fallback, in the host page itself). The host puts its own origin on the iframe URL:

```text
task.html?parent_origin=https%3A%2F%2Fsurvey.qualtrics.com
```

The task posts only to that origin, and it accepts `TASK_CONFIG` only from that origin and only from `window.parent`. A message from any other origin is dropped.

## Order

1. The task loads and posts `TASK_READY`.
2. The host posts `TASK_CONFIG`.
3. The task runs and posts `TASK_PROGRESS` with `pct` from 0 to 100.
4. The task posts `TASK_COMPLETE`, or `TASK_ERROR` if it cannot start or continue.

`TASK_READY` is always before `TASK_PROGRESS`, which is always before `TASK_COMPLETE`.

## TASK_CONFIG (host to task)

```json
{
  "type": "TASK_CONFIG",
  "protocol_version": 1,
  "task": "grid-trails",
  "params": {},
  "participant_id": "s-014",
  "session_id": "study-a",
  "locale": "en-US"
}
```

`params` is task-specific. The schema for each task is in its `manifest.json`. `short: true` on spatial span is a test harness flag. Survey links and production hosts must not set it.

## TASK_READY

```json
{
  "type": "TASK_READY",
  "protocol_version": 1,
  "task": "grid-trails",
  "task_version": "1.0.0"
}
```

## TASK_PROGRESS

```json
{ "type": "TASK_PROGRESS", "protocol_version": 1, "task": "grid-trails", "pct": 40 }
```

## TASK_COMPLETE

```json
{
  "type": "TASK_COMPLETE",
  "protocol_version": 1,
  "task": "grid-trails",
  "task_version": "1.0.0",
  "bundle_sha": "<sha256 of the IIFE>",
  "started_at": "2026-12-09T22:00:00.000Z",
  "ended_at": "2026-12-09T22:03:00.000Z",
  "participant_id": "s-014",
  "session_id": "study-a",
  "device": { "user_agent": "...", "viewport_width": 390, "viewport_height": 844 },
  "summary": { "GridA_secs": "12.5", "GridA_secsinv": "0.08" },
  "raw_data": []
}
```

`summary` is a flat map of strings. `raw_data` is the trial list the matching decoder reads (trails rows, or spatial-span-recall rows, including practice recalls when the participant read the instructions).

## TASK_ERROR

```json
{
  "type": "TASK_ERROR",
  "protocol_version": 1,
  "task": "grid-trails",
  "code": "config",
  "message": "Timed out waiting for TASK_CONFIG"
}
```

Codes used by the task runtime: `config`, `runtime`. Hosts may also surface a load timeout before `TASK_READY`.

## Standalone pages

Opening `task.html` with no `parent_origin` starts the task immediately from the query string (`short=1` is the harness flag). It does not post to a parent it was not given.

## Reference host

`packages/host-bridge/src/index.ts` is the TypeScript bridge tictech can copy. `examples/web-host/index.html` is a minimal page that speaks the same messages. The Qualtrics paste files in `qualtrics/` are hosts too: they validate the iframe's origin, write embedded data, and advance.
