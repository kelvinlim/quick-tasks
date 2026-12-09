import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TASK_VERSION as trailsVersion } from "../packages/task-grid-trails/src/version";
import { TASK_VERSION as spatialVersion } from "../packages/task-spatial-span/src/version";

function manifest(name: string): { id: string; version: string } {
  return JSON.parse(readFileSync(new URL(`../packages/${name}/manifest.json`, import.meta.url), "utf8"));
}

describe("task versions", () => {
  it("keeps the source version and the manifest version together", () => {
    expect(manifest("task-grid-trails")).toMatchObject({ id: "grid-trails", version: trailsVersion });
    expect(manifest("task-spatial-span")).toMatchObject({ id: "spatial-span", version: spatialVersion });
    expect(manifest("task-template").version).toBe("1.0.0");
  });
});
