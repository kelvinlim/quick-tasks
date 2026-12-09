# quick-tasks

Mobile-first cognitive tasks that a host page can deliver. Grid Trails A/B and spatial span ship in this version. Qualtrics can run them now. The tictech app is specified in `docs/TICTECH_INTEGRATION.md` and is not modified here. A generic web host is in `examples/web-host`.

Each task is one self-contained IIFE plus a `task.html`. There is no runtime request to a CDN, Google Fonts, jQuery, or jstat. jsPsych 8.4.0 is bundled.

The procedures follow the tasks Kelvin Lim has been running from Rebecca Kazinka's Symmetry-Span repository. This tree is a new implementation. Read `NOTICE` before treating the ports as independent of that work.

## Tasks

| id | version | what the participant does |
| --- | --- | --- |
| `grid-trails` | 1.0.0 | 4×4 grid, part A in numeric order, part B alternating numbers and letters (`1 A 2 B` … `8 H`). A wrong square does not count. |
| `spatial-span` | 1.0.0 | Red squares on a 4×4 grid (set sizes 3–5, two of each, shuffled), a 1s blank cover on the main trials, then recall. Practice runs only if the participant reads the instructions. |
| `template` | 1.0.0 | One Done button. Not a real measure. Copy it to add a task. |

Published URLs, once GitHub Pages is enabled:

- `https://kelvinlim.github.io/quick-tasks/tasks/grid-trails/1.0.0/task.html`
- `https://kelvinlim.github.io/quick-tasks/tasks/spatial-span/1.0.0/task.html`

`latest` is rebuilt on every deploy. A study that is already collecting data should keep the versioned URL.

## Develop

Node 22 and npm. From the repo root:

```bash
npm ci
npm run build:assets
npm start
```

Open `http://127.0.0.1:4173/` for the catalog and `http://127.0.0.1:4173/host/` for the sample host. `npm test` runs the unit tests. `npm run test:e2e` builds the site and runs Playwright on an iPhone 13 (WebKit) and a Pixel 5 (Chromium). `npm run check:decoders` scores fixture JSON, and any JSON the browser tests wrote, with the TrailsAB / SpatialSpan rules.

## Reaction times

`rt`, `timeRT`, and `missTimeRT` are milliseconds from stimulus onset to pointerdown (`performance.now()`). The tap counts only when pointerup is within 12 pixels, so a slide is not a response. A second press within 400ms and 36px of a control that just disappeared is ignored, so a double-tap does not activate the next screen. Grid cells stay on the page, so the next square still counts.

`time_elapsed` is milliseconds since experiment start on the Date clock. Trails scores use that value, not `rt`. The fullscreen step waits 1000ms (`delay_after`) even when the phone cannot enter fullscreen, because `TrailsAB.py` includes that pause in `GridA_secs` and `GridB_secs`. Details and the comparison with older sessions are in `docs/MIGRATION_FROM_SYMMETRY_SPAN.md`.

## Versioning

- A published `tasks/<id>/<version>/` directory is immutable. Bug fixes that change timing, stimuli, or the saved fields bump the version (`1.0.1`, `1.1.0`) and get a new path.
- When a version has been handed to a running study, copy `site/tasks/<id>/<version>/` into `public/tasks/<id>/<version>/` and commit it before the next deploy. The site build copies those folders through and refuses to replace one whose bundle hash changed.
- `latest` is a convenience alias. Do not put it in a survey link or a tictech definition.
- `manifest.json` records `bundle_sha256` of the IIFE. `TASK_COMPLETE.bundle_sha` is that hash.

## Add a task

`packages/task-template` is the starting point.

1. Copy `packages/task-template` to `packages/task-<id>` and `packages/plugin-<id>` if the trial needs its own plugin.
2. Set `id`, `version`, `title`, `estimated_duration_sec`, `summary_fields`, and `data_fields` in `manifest.json`. Keep `TASK_VERSION` in `src/version.ts` equal to `manifest.version`.
3. Implement the trial as a jsPsych 8 plugin class (`static info` with `name` equal to the `trial_type` the decoder expects). Use `bindFastTap` from `@quick-tasks/core` for every response control. Do not listen to `click` for scoring.
4. Build the timeline in the task package and start it with `runTaskSession`. Filter `raw_data` down to the rows the decoder reads. Put summary strings in `summarize`.
5. Add the package to `scripts/assemble-site.mjs` and, if Qualtrics should run it, to `scripts/render-qualtrics.mjs`.
6. Add a manifest note naming the decoder. If a Python decoder must keep working, extend `scripts/check_decoders.py` and add a fixture.
7. Add a short-mode flag only for tests, and document that survey links must not set it.
8. `npm run typecheck`, `npm test`, and `npm run test:e2e`.

Checklist before a version is published:

- [ ] One IIFE, no CDN requests (fonts, jQuery, jstat, jsPsych script tags).
- [ ] `task.html` sets `width=device-width` and `viewport-fit=cover`.
- [ ] Stage uses `100dvh` and safe-area padding. Response targets use `touch-action: none`. The stage uses `touch-action: manipulation`.
- [ ] Fullscreen entry is in try/catch. The 1000ms delay still runs when fullscreen is missing.
- [ ] `AudioContext` construction cannot abort the script.
- [ ] Embedded JSON over 20,000 UTF-8 bytes is split, not silently cut.
- [ ] `manifest.json` `bundle_sha256` matches the file Pages will serve.

## Deploy to Qualtrics

The paste files are `qualtrics/grid-trails.question.js` and `qualtrics/spatial-span.question.js`. They load the versioned GitHub Pages `task.html` in an iframe. Regenerate them with `npm run render:qualtrics` after changing the embed helper or the page URL.

### Embedded fields

Create these in Survey Flow, above the question, before any participant starts. `setEmbeddedData` does not create fields.

Grid Trails:

- `TrailsAB`, `TrailsAB_bytes`, `TrailsAB_overflow`, `TrailsAB_note`, `TrailsAB_parts`, `TrailsAB_part1` (and further parts only if a run overflows)
- `rt`, `missBoxValue`, `missDistanceMean`
- `GridA_secs`, `GridA_secsinv`, `GridB_secs`, `GridB_secsinv`
- `rt_semantics`, `task_version`, `bundle_sha`, `task_save_error`

Spatial span:

- `SpatialSpan`, `SpatialSpan_bytes`, `SpatialSpan_overflow`, `SpatialSpan_note`, `SpatialSpan_parts`, `SpatialSpan_part1`
- `data`, `data_note`
- `SpatialSpan3_perc_accuracy`, `SpatialSpan4_perc_accuracy`, `SpatialSpan5_perc_accuracy`
- `rt_semantics`, `task_version`, `bundle_sha`, `task_save_error`

`subject_id` and `study_id`, if you already pipe them, are sent as `participant_id` and `session_id`. They are not required for the decoders.

### Question setup

1. Enable GitHub Pages for this repo (the Pages workflow deploys `site/` on pushes to `main`). Wait until the versioned `task.html` returns HTML.
2. Add one question per task. A text/graphic question is enough. Put the task on its own page so the fixed frame is the whole screen.
3. Open the question's JavaScript and replace it with the matching paste file.
4. Look & Feel: use a mobile-friendly layout. Leave pinch-zoom on (the paste does not set `user-scalable=no`). The paste adds `viewport-fit=cover` when the theme's viewport meta is missing it. Themes that block iframes, or a Content-Security-Policy that disallows `https://kelvinlim.github.io`, need the direct-injection file instead.
5. Preview from a phone, including an in-app browser (Messages, Gmail). Next stays hidden until the task finishes, then the page advances. If the script does not become ready within 20s, the question shows "The task could not be loaded" and Next comes back.
6. Do not set `window.__TASK_SHORT__` in a real survey. That flag is only for the test harness.

### Iframe and direct injection

Iframe is the default. The task document is isolated from Qualtrics CSS and from Qualtrics' jQuery. The host checks the iframe origin before accepting a result. The cost is an extra document, a `frame-src` CSP that must allow GitHub Pages, and `100dvh` measured inside the frame (the paste makes the frame itself `100dvh`).

Direct injection (`qualtrics/*.direct.js`) loads the IIFE into the question page. Use it when an in-app browser or a Qualtrics header blocks the iframe. The task then shares the page with Qualtrics, so their CSS can restyle buttons, and a Qualtrics script error can take the task down with it. There is no origin boundary. The same embedded-field writer runs in both modes.

Both modes load a single bundle URL with no cache-busting query string.

## Host protocol

`docs/PROTOCOL.md` and `docs/protocol.schema.json`. The tictech plan is `docs/TICTECH_INTEGRATION.md`. Copy `packages/host-bridge/src/index.ts` into that app when the integration is built.

## License

MIT. See `LICENSE` and `NOTICE`.
