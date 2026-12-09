import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION } from "./constants";
import { allowedOrigin, parseTaskConfig } from "./protocol";

describe("protocol", () => {
  it("accepts only the pinned version and an exact origin", () => {
    expect(allowedOrigin("https://survey.qualtrics.com", ["https://survey.qualtrics.com"])).toBe(true);
    expect(allowedOrigin("https://evil.example", ["https://survey.qualtrics.com"])).toBe(false);
    expect(allowedOrigin("", ["https://survey.qualtrics.com"])).toBe(false);

    const ok = parseTaskConfig(
      { type: "TASK_CONFIG", protocol_version: PROTOCOL_VERSION, task: "grid-trails", params: { short: true } },
      "grid-trails",
    );
    expect(ok && "type" in ok && ok.type).toBe("TASK_CONFIG");

    const badVersion = parseTaskConfig(
      { type: "TASK_CONFIG", protocol_version: 99, task: "grid-trails" },
      "grid-trails",
    );
    expect(badVersion && "error" in badVersion).toBe(true);
    expect(parseTaskConfig({ type: "TASK_READY" }, "grid-trails")).toBeNull();
    expect(parseTaskConfig({ type: "TASK_CONFIG", protocol_version: 1, task: "other" }, "grid-trails")).toMatchObject({
      error: expect.stringContaining("mismatch"),
    });
  });
});
