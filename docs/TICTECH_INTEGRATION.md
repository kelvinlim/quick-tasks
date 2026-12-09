# tictech integration

This pull request does not change [kelvinlim/tictech](https://github.com/kelvinlim/tictech). The notes below match the tree at `a31ec830c6af338b4a053d3002cf25e312c7d3b9`.

## What exists today

- `AssessmentType` in `backend/app/models/assessment.py` is `ema`, `video`, or `audio`. `AssessmentDefinition.schema_json` holds the instrument. Definitions are versioned: a new version is a new row.
- `backend/app/survey_schema.py` validates that JSON. `SurveySchema` covers scale/choice/text items. `AudioTaskSchema` covers audio definitions. Unknown keys are rejected.
- `mobile/App.tsx` chooses a screen from `definition.type`: `video` renders `CameraScreen`, `audio` renders `AudioScreen`, and everything else renders `SurveyScreen`.
- Offline upload is `POST /sync/responses` on the router in `backend/app/routers/sync.py` (the app calls it as `POST /v1/sync/responses`). Each item has `client_record_uuid`, `answers`, `checksum`, `prompt_id`, `definition_id`, `definition_version`, and `captured_at`. `ingest_response` stores `answers` on the append-only response row. A repeated uuid is a no-op.

## Proposed model

Add `task = "task"` to `AssessmentType`. Keep using `AssessmentDefinition` and the same sync route. A task result is another `answers` object, not a new table, so the offline queue, checksum, and audit timestamps stay as they are.

Add `CognitiveTaskSchema` in `survey_schema.py`, next to `AudioTaskSchema`, and validate `schema_json` with it when `type == task`:

```python
class CognitiveTaskSchema(_StrictSpec):
    """schema_json for type == task. No PHI; the bundle is a public URL."""

    task_id: str = Field(min_length=1, max_length=64)
    task_version: str = Field(pattern=r"^\d+\.\d+\.\d+$")
    bundle_url: str = Field(min_length=8, max_length=500)
    bundle_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    params: dict = Field(default_factory=dict)
```

`bundle_url` must be the versioned Pages path, for example `https://kelvinlim.github.io/quick-tasks/tasks/grid-trails/1.0.0/task.html`. Do not store `latest`. `bundle_sha256` is the `bundle_sha256` field in that version's `manifest.json`. The device refuses to run a file whose sha does not match.

`params` is the task's `params` object (`short` must not be set for a real participant).

## App routing

In the prompt renderer in `mobile/App.tsx`, before the SurveyScreen fallback:

```tsx
if (definition.type === "task") {
  return (
    <TaskScreen
      patientId={patientId}
      prompt={prompt}
      task={parseCognitiveTask(definition.schema_json)}
      onDone={onDone}
    />
  );
}
```

`TaskScreen` uses `react-native-webview`.

## Offline bundle

On bundle sync (`GET /v1/sync/bundle`), the device already caches procedure JSON. For a task procedure it should also:

1. Download `bundle_url` and the sibling script (`grid-trails.js` or `spatial-span.js`).
2. Check the script bytes against `bundle_sha256`.
3. Write both files into the app's document directory (`expo-file-system`), keyed by `task_id` + `task_version` + sha.
4. Open the WebView on the local `task.html` (`file://` or a bundled asset), rewriting the script tag if the relative URL would not resolve. Prefer shipping the HTML inside the app when a study is locked to one version, and use the cache when staff publish a new definition without an app release.

The WebView needs `originWhitelist` that includes the local file origin, `allowFileAccess`, and no remote fallback if the sha mismatches. Set `parent_origin` to a fixed app origin the task will accept, for example `https://tictech.local`, and inject that as the WebView's base if file origins are awkward. The message bridge below does not depend on which origin string is chosen, as long as both sides use the same one.

## Message bridge

Copy `packages/host-bridge/src/index.ts` into the app (it has no dependency on this repo's packages).

- `onLoad` of the WebView: the task posts `TASK_READY`.
- `createTaskHost` answers with `TASK_CONFIG` (`participant_id` = subject id, `session_id` = prompt id, `params` from the schema).
- `onMessage` parses `event.nativeEvent.data` (React Native stringifies it; `JSON.parse` first) and passes `{ origin, source, data }` into `handleMessage`. On React Native the `source` check cannot see `contentWindow`; gate on origin only in that adapter, and ignore messages whose `task` does not match.
- `TASK_PROGRESS` can update a thin progress label. The WebView should stay full screen (`100dvh` is inside the task page).
- `TASK_ERROR` leaves the response unsent and shows a retry. Do not mark the prompt responded.

## Sync mapping

On `TASK_COMPLETE`, enqueue one response for the existing `POST /v1/sync/responses` body:

```json
{
  "responses": [
    {
      "client_record_uuid": "<uuid created when the task started>",
      "definition_id": 123,
      "definition_version": 1,
      "prompt_id": 456,
      "captured_at": "<TASK_COMPLETE.ended_at>",
      "checksum": "<sha256 of the canonical JSON of answers>",
      "answers": {
        "kind": "cognitive-task",
        "protocol_version": 1,
        "task": "grid-trails",
        "task_version": "1.0.0",
        "bundle_sha": "<from TASK_COMPLETE, must equal schema bundle_sha256>",
        "summary": { "GridA_secs": "12.5", "GridA_secsinv": "0.08" },
        "raw_data": []
      }
    }
  ]
}
```

`summary` is the flat decoder map (`GridA_secs`, `GridB_secs`, the `secsinv` pair, or `SpatialSpan3_perc_accuracy` and its siblings). `raw_data` is the trial list. Staff views can show `summary` without parsing trials. Analysis can run `TrailsAB.py` / `SpatialSpan.py` on `raw_data`.

If `raw_data` is large for the JSON column, keep it: the Qualtrics 20KB field limit does not apply to this API. Still store `summary` so a list view does not have to load every trial.

The checksum should cover `answers` the same way other EMA responses already do, so a replay of the same `client_record_uuid` stays a no-op.

## Staff console

The React/Vite console can treat `type: "task"` like audio: show the schema fields (task id, version, sha, bundle URL) in the procedure editor, and render `answers.summary` on the response. No task runtime is required in the console.
