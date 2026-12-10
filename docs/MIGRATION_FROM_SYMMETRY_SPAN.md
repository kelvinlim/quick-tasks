# Migration from Symmetry-Span

The previous delivery was jsPsych 6.0.4 in [kelvinlim/Symmetry-Span](https://github.com/kelvinlim/Symmetry-Span) on `remove-symmetry`, including the mobile fixes in [pull request 1](https://github.com/kelvinlim/Symmetry-Span/pull/1). This repository reimplements that behavior. It does not contain that source. See `NOTICE`.

## What the decoders still see

`decoders/TrailsAB.py` still receives a list of rows with `trial_type: "trails"`, `trailsType` (`"A"` or `"B"`), `time_elapsed`, `rt`, `timeRT`, and the `miss*` fields. `GridA_secs` / `GridB_secs` are still `time_elapsed / 1000`. `GridA_secsinv` / `GridB_secsinv` are still the reciprocals.

`decoders/SpatialSpan.py` still receives rows with `trial_type: "spatial-span-recall"`, `set_size`, `accuracy`, `recall`, and `stimuli`. `accuracy` is still the count of positions in the correct order, and the percent is still `mean(accuracy) / set_size` for sizes 3, 4, and 5. Practice recalls stay in the list when the participant reads the instructions. Skipping the instructions still omits them.

The fullscreen trial still waits **1000ms** (`delay_after`) before it ends, including on iPhone where there is no Fullscreen API. That pause is part of `time_elapsed` on the later trails rows, which is what `TrailsAB.py` scores. Do not remove it without versioning the task and the decoder.

## Reaction times

`rt`, `timeRT`, and `missTimeRT` are milliseconds from stimulus onset to **pointerdown**, using `performance.now()`. The press counts only if pointerup is within 12px. A scroll is not a response.

Compared with the Symmetry-Span code **before** the mobile patch, these RTs no longer include the ~300ms click delay on phones, and a mouse RT no longer includes how long the button was held. The trial ends when the tap is accepted, so `time_elapsed` also no longer includes that click delay. It still includes the brief press, the instruction pages, and the 1s fullscreen pause.

Rows are tagged `rt_event: "pointerdown"` and `rt_clock: "performance.now"`. The same note is stored in the embedded field `rt_semantics`.

`time_elapsed` itself is still milliseconds since experiment start on the **Date** clock. jsPsych 8 sets it from `Date.now() - start`. It is not `performance.now()`. Pooling new `rt` values with sessions recorded before the mobile patch needs a separate look; the within-trial clock changed. Pooling `time_elapsed` with sessions from the patched Symmetry-Span build is the closer comparison, with the caveat that instruction reading time is inside those scores either way.

## Other differences

- Instruction figures are new SVG drawings, not the GIFs in Symmetry-Span.
- Qualtrics delivery is an iframe plus `postMessage` (see the README). Direct injection remains as a fallback paste file.
- One IIFE per task. No jQuery, Google Fonts, or jstat.
- Recall `recall` values are numeric cell indexes. The previous plugin stored the attribute string. `accuracy` and `stimuli` are unchanged in meaning, and `SpatialSpan.py` does not read `recall`.
- The old spatial timeline inserted a 0ms marker trial to end the sequence. Those rows were not part of the filtered `SpatialSpan` field. This port does not emit them.
- The blank cover between red squares is still recorded as `trial_type: "spatial-distractor"` inside jsPsych, and it is still omitted from the embedded `SpatialSpan` field.
- Symmetry judgments were already removed on `remove-symmetry`. This port is the spatial span that remained: red squares, a 1s blank cover on the main trials, then recall. Square-only practice (no cover) still runs only when the participant reads the instructions.
