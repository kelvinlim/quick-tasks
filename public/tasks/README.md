# Published task versions

This directory is empty until a version has been given to a running study.

When you publish a newer version of a task, copy the previous `site/tasks/<id>/<version>/` folder here and commit it before deploying. `npm run site` copies these folders into the site first, then writes the version that the source tree currently builds. It refuses to overwrite a folder here when the bundle hash changed. Bump `manifest.json` and the task's `TASK_VERSION` instead.

`latest` is rebuilt on every deploy. Survey links and tictech definitions should use the versioned path.
