import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });

const historical = join(root, "public", "tasks");
if (existsSync(historical)) {
  cpSync(historical, join(site, "tasks"), { recursive: true });
}

const tasks = [
  { id: "grid-trails", pkg: "task-grid-trails", js: "grid-trails.js", title: "Grid Trails" },
  { id: "spatial-span", pkg: "task-spatial-span", js: "spatial-span.js", title: "Spatial span" },
  { id: "template", pkg: "task-template", js: "template.js", title: "Template task" },
];

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    const from = join(src, name);
    const to = join(dest, name);
    if (statSync(from).isDirectory()) copyTree(from, to);
    else writeFileSync(to, readFileSync(from));
  }
}

const catalog = [];
for (const task of tasks) {
  const manifest = JSON.parse(readFileSync(join(root, "packages", task.pkg, "manifest.json"), "utf8"));
  const jsPath = join(root, "packages", task.pkg, "dist", task.js);
  const js = readFileSync(jsPath);
  const hash = sha256(js);
  const version = manifest.version;
  const frozen = join(historical, task.id, version, "manifest.json");
  if (existsSync(frozen)) {
    const prev = JSON.parse(readFileSync(frozen, "utf8"));
    if (prev.bundle_sha256 && prev.bundle_sha256 !== hash) {
      throw new Error(
        `${task.id}@${version} is already in public/tasks with sha ${prev.bundle_sha256}. Bump the version instead of replacing a published bundle.`,
      );
    }
  }
  const dest = join(site, "tasks", task.id, version);
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, task.js), js);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="quick-tasks-bundle-sha" content="${hash}" />
<title>${task.title}</title>
</head>
<body>
<div id="quick-task-root"></div>
<script>window.__QUICK_TASKS_BUNDLE_SHA__=${JSON.stringify(hash)};</script>
<script src="./${task.js}"></script>
</body>
</html>
`;
  writeFileSync(join(dest, "task.html"), html);
  const published = { ...manifest, bundle_sha256: hash };
  writeFileSync(join(dest, "manifest.json"), JSON.stringify(published, null, 2) + "\n");
  const latest = join(site, "tasks", task.id, "latest");
  mkdirSync(latest, { recursive: true });
  for (const file of [task.js, "task.html", "manifest.json"]) {
    writeFileSync(join(latest, file), readFileSync(join(dest, file)));
  }
  catalog.push({ id: task.id, version, title: task.title, bundle_sha256: hash, path: `tasks/${task.id}/${version}/` });
}

writeFileSync(join(site, "versions.json"), JSON.stringify({ tasks: catalog }, null, 2) + "\n");

const cards = catalog
  .map(
    (item) =>
      `<li><a href="tasks/${item.id}/${item.version}/task.html">${item.title}</a> ` +
      `(<a href="tasks/${item.id}/${item.version}/manifest.json">${item.version}</a>, ` +
      `<a href="tasks/${item.id}/latest/task.html">latest</a>)</li>`,
  )
  .join("\n");
writeFileSync(
  join(site, "index.html"),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>quick-tasks</title>
<style>
  body { font-family: Arial, sans-serif; margin: 24px; line-height: 1.45; max-width: 42rem; }
  code { font-size: 0.95em; }
</style>
</head>
<body>
<h1>quick-tasks</h1>
<p>Reusable cognitive tasks. A running study should open the versioned path, not <code>latest</code>.</p>
<ul>
${cards}
</ul>
<p><a href="host/index.html">Minimal web host</a></p>
</body>
</html>
`,
);

writeFileSync(join(site, "serve.json"), readFileSync(join(root, "serve.json")));
cpSync(join(root, "qualtrics"), join(site, "qualtrics"), { recursive: true });
mkdirSync(join(site, "test"), { recursive: true });
writeFileSync(join(site, "test", "mock-qualtrics.html"), readFileSync(join(root, "tests", "mock-qualtrics.html")));
mkdirSync(join(site, "host"), { recursive: true });
writeFileSync(join(site, "host", "index.html"), readFileSync(join(root, "examples", "web-host", "index.html")));
console.log("Assembled site/ with", catalog.map((item) => `${item.id}@${item.version}`).join(", "));
