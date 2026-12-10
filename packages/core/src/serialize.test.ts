import { describe, expect, it } from "vitest";
import { EMBEDDED_LIMIT } from "./constants";
import { chunkUtf8, embeddedFields, summarizeSpatial, summarizeTrails, utf8Bytes, type TrialRow } from "./serialize";

describe("utf-8 splitting", () => {
  it("counts code points and chunks under the byte cap", () => {
    expect(utf8Bytes("abc")).toBe(3);
    expect(utf8Bytes("é")).toBe(2);
    expect(utf8Bytes("你")).toBe(3);
    const parts = chunkUtf8("éééé", 4);
    for (const part of parts) expect(utf8Bytes(part)).toBeLessThanOrEqual(4);
    expect(parts.join("")).toBe("éééé");
  });
});

describe("embedded overflow", () => {
  it("stores a short list in one field", () => {
    const trials: TrialRow[] = [
      { trial_type: "trails", trailsType: "A", time_elapsed: 2000, rt: 1500, missBoxValue: [], missDistance: [] },
    ];
    const fields = embeddedFields("trails", trials);
    expect(fields.TrailsAB_overflow).toBe("0");
    expect(utf8Bytes(fields.TrailsAB)).toBeLessThanOrEqual(EMBEDDED_LIMIT);
    expect(fields.TrailsAB_part1).toBeUndefined();
    expect(JSON.parse(fields.TrailsAB)).toEqual(trials);
  });

  it("splits a payload over 20000 bytes and keeps a slim decoder copy", () => {
    const trials: TrialRow[] = [
      {
        trial_type: "trails",
        trailsType: "A",
        time_elapsed: 5000,
        rt: 4000,
        missBoxValue: [],
        missDistance: [1],
        extra: "x".repeat(25_000),
      },
    ];
    const fields = embeddedFields("trails", trials);
    expect(fields.TrailsAB_overflow).toBe("1");
    expect(Number(fields.TrailsAB_bytes)).toBeGreaterThan(EMBEDDED_LIMIT);
    expect(utf8Bytes(fields.TrailsAB)).toBeLessThanOrEqual(EMBEDDED_LIMIT);
    const slim = JSON.parse(fields.TrailsAB)[0];
    expect(slim.extra).toBeUndefined();
    expect(slim.trailsType).toBe("A");
    const parts = Number(fields.TrailsAB_parts);
    expect(parts).toBeGreaterThan(1);
    let rebuilt = "";
    for (let i = 1; i <= parts; i++) {
      const part = fields[`TrailsAB_part${i}`];
      expect(utf8Bytes(part)).toBeLessThanOrEqual(18_000);
      rebuilt += part;
    }
    expect(JSON.parse(rebuilt)[0].extra).toBe("x".repeat(25_000));
    expect(fields.TrailsAB_note).toContain("20000");
  });
});

describe("decoder summaries", () => {
  it("matches TrailsAB.py: seconds are time_elapsed/1000 and secsinv is the reciprocal", () => {
    const trials: TrialRow[] = [
      { trial_type: "trails", trailsType: "A", time_elapsed: 12500, rt: 8000, missDistance: [1, 3] },
      { trial_type: "instructions", time_elapsed: 1000 },
      { trial_type: "trails", trailsType: "B", time_elapsed: 24000, rt: 9000, missDistance: [] },
    ];
    const summary = summarizeTrails(trials.filter((row) => row.trial_type === "trails"));
    expect(summary.GridA_secs).toBe(String(12500 / 1000));
    expect(summary.GridB_secs).toBe(String(24000 / 1000));
    expect(summary.GridA_secsinv).toBe(String(1 / 12.5));
    expect(summary.GridB_secsinv).toBe(String(1 / 24));
    expect(summary.missDistanceMean).toBe("2");
  });

  it("matches SpatialSpan.py, including practice rows that share a set size", () => {
    const trials: TrialRow[] = [
      { trial_type: "spatial-span-recall", set_size: 3, accuracy: 0 },
      { trial_type: "spatial-span-recall", set_size: 3, accuracy: 3 },
      { trial_type: "spatial-span-recall", set_size: 4, accuracy: 2 },
      { trial_type: "spatial-span", selected_square: [0, 1] },
    ];
    const summary = summarizeSpatial(trials);
    expect(summary.SpatialSpan3_perc_accuracy).toBe(String((0 + 3) / 2 / 3));
    expect(summary.SpatialSpan4_perc_accuracy).toBe(String(2 / 4));
    expect(summary.SpatialSpan5_perc_accuracy).toBe("");
  });
});
