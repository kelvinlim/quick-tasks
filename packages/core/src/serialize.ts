import { DECODER_KEEP, EMBEDDED_LIMIT, EMBEDDED_PART_LIMIT, RT_SEMANTICS } from "./constants";

export interface TrialRow {
  trial_type?: string;
  trial_index?: number;
  time_elapsed?: number;
  rt?: number | null;
  trailsType?: string;
  timeRT?: number[];
  missBoxValue?: unknown;
  missDistance?: Array<number | null>;
  missTimeRT?: number[];
  set_size?: number;
  accuracy?: number | null;
  recall?: unknown;
  stimuli?: unknown;
  [key: string]: unknown;
}

export function utf8Bytes(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function chunkUtf8(str: string, maxBytes: number): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < str.length) {
    let end = Math.min(str.length, start + maxBytes);
    while (end > start && utf8Bytes(str.slice(start, end)) > maxBytes) {
      end = start + Math.max(1, Math.floor((end - start) * 0.9));
    }
    if (end === start) end = start + 1;
    parts.push(str.slice(start, end));
    start = end;
  }
  return parts;
}

function slimTrial(trial: TrialRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of DECODER_KEEP) {
    if (typeof trial[key] !== "undefined") out[key] = trial[key];
  }
  return out;
}

function mean(nums: number[]): number | null {
  if (!nums.length) return null;
  let sum = 0;
  for (const n of nums) sum += Number(n);
  return sum / nums.length;
}

export type EmbeddedMap = Record<string, string>;

function saveTrialJson(fields: EmbeddedMap, fieldName: string, trials: TrialRow[]): void {
  const full = JSON.stringify(trials);
  const bytes = utf8Bytes(full);
  fields[`${fieldName}_bytes`] = String(bytes);
  if (bytes <= EMBEDDED_LIMIT) {
    fields[fieldName] = full;
    fields[`${fieldName}_overflow`] = "0";
    return;
  }

  const minimal = trials.map(slimTrial);
  const minJson = JSON.stringify(minimal);
  const minBytes = utf8Bytes(minJson);
  const parts = chunkUtf8(full, EMBEDDED_PART_LIMIT);
  fields[`${fieldName}_parts`] = String(parts.length);
  parts.forEach((part, index) => {
    fields[`${fieldName}_part${index + 1}`] = part;
  });
  fields[`${fieldName}_overflow`] = "1";
  if (minBytes <= EMBEDDED_LIMIT) {
    fields[fieldName] = minJson;
    fields[`${fieldName}_note`] =
      `Full trial JSON is ${bytes} bytes, over the ${EMBEDDED_LIMIT} byte embedded-data limit. ` +
      `This field holds decoder fields only and was not cut. Reassemble ${fieldName}_part1..${fieldName}_part${parts.length} ` +
      `for the full JSON. Summary fields are complete.`;
    return;
  }
  fields[fieldName] = full;
  fields[`${fieldName}_note`] =
    `Trial JSON is ${bytes} bytes and still exceeds ${EMBEDDED_LIMIT} bytes after slimming. ` +
    `This script did not truncate it. Qualtrics may cut this one field. ` +
    `${fieldName}_part1..${parts.length} hold the full text in pieces under the limit, and the summary fields are complete.`;
}

export function summarizeTrails(trials: TrialRow[]): EmbeddedMap {
  const secsByType: Record<string, number> = {};
  const distances: number[] = [];
  for (const trial of trials) {
    const misses = trial.missDistance || [];
    for (const value of misses) {
      if (typeof value === "number" && Number.isFinite(value)) distances.push(value);
    }
    if (trial.trailsType != null && typeof trial.time_elapsed === "number") {
      secsByType[trial.trailsType] = trial.time_elapsed / 1000;
    }
  }
  const fields: EmbeddedMap = {};
  const missMean = mean(distances);
  fields.missDistanceMean = missMean == null ? "" : String(missMean);
  for (const letter of ["A", "B"]) {
    const secs = secsByType[letter];
    fields[`Grid${letter}_secs`] = secs == null ? "" : String(secs);
    fields[`Grid${letter}_secsinv`] = typeof secs === "number" && secs > 0 ? String(1 / secs) : "";
  }
  fields.rt_semantics = RT_SEMANTICS;
  return fields;
}

export function summarizeSpatial(trials: TrialRow[]): EmbeddedMap {
  const bins: Record<string, number[]> = { "3": [], "4": [], "5": [] };
  for (const trial of trials) {
    if (!trial || trial.trial_type !== "spatial-span-recall" || trial.set_size == null) continue;
    const key = String(trial.set_size);
    if (bins[key]) bins[key].push(Number(trial.accuracy));
  }
  const fields: EmbeddedMap = {};
  for (const key of ["3", "4", "5"]) {
    const arr = bins[key];
    fields[`SpatialSpan${key}_perc_accuracy`] = arr.length ? String(mean(arr)! / Number(key)) : "";
  }
  fields.rt_semantics = RT_SEMANTICS;
  return fields;
}

export function embeddedFields(kind: "trails" | "spatial", trials: TrialRow[]): EmbeddedMap {
  const fields: EmbeddedMap = {};
  if (kind === "trails") {
    saveTrialJson(fields, "TrailsAB", trials);
    const rts = trials.map((trial) => trial.rt);
    const missBoxes = trials.map((trial) => trial.missBoxValue);
    fields.rt = JSON.stringify(rts);
    fields.missBoxValue = JSON.stringify(missBoxes);
    Object.assign(fields, summarizeTrails(trials));
    return fields;
  }
  if (kind === "spatial") {
    saveTrialJson(fields, "SpatialSpan", trials);
    if (fields.SpatialSpan_overflow === "0") fields.data = fields.SpatialSpan;
    else fields.data_note = "See SpatialSpan. The recall JSON exceeded one embedded-data field.";
    Object.assign(fields, summarizeSpatial(trials));
    return fields;
  }
  throw new Error(`Unknown task kind: ${kind}`);
}
