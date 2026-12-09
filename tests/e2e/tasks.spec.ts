import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type FrameLocator, type Page } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const GENERATED = path.resolve("test-results/generated");

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACTS, name), fullPage: false });
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(String(err && err.stack ? err.stack : err)));
  return errors;
}

async function pastFullscreen(frame: FrameLocator, page: Page, readyText: string): Promise<void> {
  const button = frame.locator("#jspsych-fullscreen-btn");
  try {
    await button.waitFor({ state: "visible", timeout: 4000 });
    await button.tap();
  } catch {
    // Devices without a Fullscreen API skip the button and still wait out delay_after.
  }
  await expect(frame.getByText(readyText).first()).toBeVisible({ timeout: 15_000 });
  void page;
}

async function tapInstruction(frame: FrameLocator, page: Page, times: number): Promise<void> {
  for (let i = 0; i < times; i++) {
    const button = frame.locator("#jspsych-instructions-next");
    await button.waitFor({ state: "visible" });
    await page.waitForTimeout(450);
    await button.tap();
  }
}

async function cellState(frame: FrameLocator, label: string): Promise<"responded" | "open" | "gone"> {
  return frame.locator("body").evaluate((body, wanted) => {
    if ((body.ownerDocument.body.innerText || "").includes("You took")) return "gone";
    const cells = Array.from(body.ownerDocument.querySelectorAll<HTMLElement>("div"));
    const cell = cells.find(
      (node) =>
        node.className.includes("jspsych-btn-grid") && (node.textContent || "").trim() === wanted,
    );
    if (!cell) return "gone";
    return cell.className.includes("responded") ? "responded" : "open";
  }, label);
}

async function tapCell(frame: FrameLocator, label: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const state = await cellState(frame, label);
    if (state === "responded" || state === "gone") return;
    const cells = frame.locator(".jspsych-btn-grid");
    const count = await cells.count();
    let index = -1;
    for (let i = 0; i < count; i++) {
      if ((await cells.nth(i).innerText()).trim() === label) {
        index = i;
        break;
      }
    }
    if (index < 0) {
      if ((await cellState(frame, label)) !== "open") return;
      break;
    }
    await cells.nth(index).tap({ timeout: 5000 });
  }
  if ((await cellState(frame, label)) === "open") {
    throw new Error(`Tap did not register on cell ${JSON.stringify(label)}`);
  }
}

test("grid trails responds to taps, ignores slides, and saves decoder fields", async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto("/test/mock-qualtrics.html?task=trails");
  const frame = page.frameLocator("#quick-task-frame");
  await pastFullscreen(frame, page, "Grid Trails");
  await tapInstruction(frame, page, 4);
  await expect(frame.getByText("GO!")).toBeVisible();
  await shot(page, `trails-grid-${testInfo.project.name}.png`);

  const probe = await frame.locator("body").evaluate(() => {
    const cells = Array.from(document.querySelectorAll<HTMLElement>(".jspsych-btn-grid"));
    const cell = cells.find((node) => (node.textContent || "").trim() === "1");
    if (!cell) return { missing: true };
    const touchAction = getComputedStyle(cell).touchAction;
    const pointer = (type: string, x: number, y: number, id: number) =>
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
        clientX: x,
        clientY: y,
      });
    cell.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    const afterClick = cell.className;
    const other = cells.find((node) => node !== cell);
    if (!other) return { missing: true };
    other.dispatchEvent(pointer("pointerdown", 80, 80, 2));
    other.dispatchEvent(pointer("pointermove", 140, 80, 2));
    other.dispatchEvent(pointer("pointerup", 140, 80, 2));
    const afterSlide = other.className;
    const message = document.getElementById("message-box")?.textContent ?? "";
    const tPointer = performance.now();
    cell.dispatchEvent(pointer("pointerdown", 40, 40, 1));
    const afterDown = cell.className;
    cell.dispatchEvent(pointer("pointerup", 42, 41, 1));
    return {
      touchAction,
      afterClick,
      afterSlide,
      message,
      afterDown,
      afterPointer: cell.className,
      pointerMs: performance.now() - tPointer,
    };
  });

  expect(probe.missing).toBeFalsy();
  expect(probe.touchAction).toBe("none");
  expect(probe.afterClick).not.toContain("responded");
  expect(probe.afterSlide).not.toContain("responded");
  expect(probe.message).toBe("");
  expect(probe.afterDown).not.toContain("responded");
  expect(probe.afterPointer).toContain("responded");
  expect(probe.pointerMs).toBeLessThan(50);

  const viewport = await page.evaluate(() => document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "");
  expect(viewport).toContain("width=device-width");
  expect(viewport).toContain("viewport-fit=cover");

  const iframeSrc = await page.locator("#quick-task-frame").getAttribute("src");
  expect(iframeSrc).toContain("/tasks/grid-trails/1.0.0/task.html");
  expect(iframeSrc).not.toContain("_=");

  for (let n = 2; n <= 16; n++) await tapCell(frame, String(n));
  await expect(frame.getByText("You took")).toBeVisible();
  await page.waitForTimeout(450);
  await frame.locator("#jspsych-instructions-next").tap();

  await tapInstruction(frame, page, 4);
  await expect(frame.getByText("GO!")).toBeVisible();
  const orderB: string[] = [];
  for (let i = 0; i < 8; i++) orderB.push(String(i + 1), String.fromCharCode(65 + i));
  for (const label of orderB) await tapCell(frame, label);
  await expect(frame.getByText("You took")).toBeVisible();
  await page.waitForTimeout(450);
  await frame.locator("#jspsych-instructions-next").tap();

  await page.waitForFunction(() => window.__nextClicked === true, null, { timeout: 15_000 });
  const embedded = await page.evaluate(() => window.__embedded);
  const messages = await page.evaluate(() => window.__protocolMessages as string[]);
  expect(messages[0]).toBe("TASK_READY");
  expect(messages).toContain("TASK_PROGRESS");
  expect(messages.indexOf("TASK_PROGRESS")).toBeGreaterThan(0);
  expect(messages[messages.length - 1]).toBe("TASK_COMPLETE");
  expect(messages.indexOf("TASK_COMPLETE")).toBeGreaterThan(messages.indexOf("TASK_PROGRESS"));

  expect(embedded.task_save_error).toBeUndefined();
  expect(embedded.TrailsAB_overflow).toBe("0");
  expect(Number(embedded.TrailsAB_bytes)).toBeLessThanOrEqual(20_000);
  const trials = JSON.parse(embedded.TrailsAB);
  expect(trials.map((trial: { trial_type: string }) => trial.trial_type)).toEqual(["trails", "trails"]);
  expect(trials.map((trial: { trailsType: string }) => trial.trailsType)).toEqual(["A", "B"]);
  expect(typeof trials[0].time_elapsed).toBe("number");
  expect(typeof trials[1].time_elapsed).toBe("number");
  expect(trials[0].rt_event).toBe("pointerdown");
  expect(trials[0].rt_clock).toBe("performance.now");
  expect(trials[0].timeRT.length).toBe(16);
  expect(trials[1].timeRT.length).toBe(16);
  expect(embedded.GridA_secs).toBe(String(trials[0].time_elapsed / 1000));
  expect(embedded.GridB_secs).toBe(String(trials[1].time_elapsed / 1000));
  expect(JSON.parse(embedded.rt).length).toBe(2);
  expect(embedded.rt_semantics).toContain("pointerdown");
  expect(embedded.rt_semantics).toContain("time_elapsed");
  mkdirSync(GENERATED, { recursive: true });
  writeFileSync(path.join(GENERATED, `trails-${testInfo.project.name}.json`), JSON.stringify(trials));
  expect(errors, errors.join("\n")).toEqual([]);
});

test("spatial span short run saves recall rows the decoder can read", async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto("/test/mock-qualtrics.html?task=spatial&short=1");
  const frame = page.frameLocator("#quick-task-frame");
  await pastFullscreen(frame, page, "skip instructions");
  await frame.getByText("skip instructions", { exact: true }).tap();
  await expect(frame.getByText("main trials")).toBeVisible();
  await page.waitForTimeout(450);
  await frame.locator("#jspsych-instructions-next").tap();

  const sequence: number[] = [];
  for (let i = 0; i < 3; i++) {
    const red = frame.locator(".redBox");
    await red.waitFor({ state: "visible", timeout: 8_000 });
    const index = await red.evaluate((el) => {
      const parent = el.parentElement as HTMLElement;
      const row = Math.round(parseFloat(parent.style.top) / 67);
      const col = Math.round(parseFloat(parent.style.left) / 67);
      return row * 4 + col;
    });
    sequence.push(index);
    await red.waitFor({ state: "detached", timeout: 8_000 });
  }

  await expect(frame.getByText("RECALL")).toBeVisible({ timeout: 8_000 });
  await shot(page, `spatial-recall-${testInfo.project.name}.png`);
  for (const index of sequence) {
    await frame.locator(`.jspsych-btn-grid[data-choice="${index}"]`).tap();
  }
  await frame.locator("#jspsych-html-button-response-button").tap();
  await expect(frame.getByText("out of")).toBeVisible();
  await page.waitForTimeout(450);
  await frame.locator("#jspsych-instructions-next").tap();
  await page.waitForFunction(() => window.__nextClicked === true, null, { timeout: 15_000 });

  const embedded = await page.evaluate(() => window.__embedded);
  const messages = await page.evaluate(() => window.__protocolMessages as string[]);
  expect(messages[0]).toBe("TASK_READY");
  expect(messages).toContain("TASK_PROGRESS");
  expect(messages[messages.length - 1]).toBe("TASK_COMPLETE");

  expect(embedded.task_save_error).toBeUndefined();
  expect(embedded.SpatialSpan_overflow).toBe("0");
  expect(Number(embedded.SpatialSpan_bytes)).toBeLessThanOrEqual(20_000);
  const trials = JSON.parse(embedded.SpatialSpan);
  expect(trials.length).toBe(1);
  expect(trials[0].trial_type).toBe("spatial-span-recall");
  expect(trials[0].set_size).toBe(3);
  expect(trials[0].accuracy).toBe(3);
  expect(trials[0].rt_event).toBe("pointerdown");
  expect(trials[0].rt_clock).toBe("performance.now");
  expect(embedded.data).toBe(embedded.SpatialSpan);
  expect(embedded.SpatialSpan3_perc_accuracy).toBe("1");
  expect(embedded.SpatialSpan4_perc_accuracy).toBe("");
  expect(embedded.SpatialSpan5_perc_accuracy).toBe("");
  expect(embedded.rt_semantics).toContain("performance.now");
  const complete = await page.evaluate(() => window.__lastComplete);
  expect(complete.summary.SpatialSpan3_perc_accuracy).toBe("1");
  expect(complete.task).toBe("spatial-span");
  mkdirSync(GENERATED, { recursive: true });
  writeFileSync(path.join(GENERATED, `spatial-${testInfo.project.name}.json`), JSON.stringify(trials));
  expect(errors, errors.join("\n")).toEqual([]);
});

test("a failed task load shows the fallback and restores Next", async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.route("**/tasks/grid-trails/**", async () => {
    await new Promise(() => undefined);
  });
  await page.goto("/test/mock-qualtrics.html?task=trails&timeout=1500");
  const fallback = page.locator("#task-load-fallback");
  await expect(fallback).toBeVisible({ timeout: 8_000 });
  await expect(fallback).toContainText("could not be loaded");
  await expect(fallback).toContainText("Next");
  await expect(page.locator("#NextButton")).toBeVisible();
  await expect(page.locator("#display_stage")).toHaveCount(0);
  const hidden = await page.evaluate(() => window.__nextHidden);
  expect(hidden).toBe(false);
  await shot(page, `load-fallback-${testInfo.project.name}.png`);
  expect(errors, errors.join("\n")).toEqual([]);
});

declare global {
  interface Window {
    __embedded: Record<string, string>;
    __nextClicked: boolean;
    __nextHidden: boolean;
    __protocolMessages: string[];
    __lastComplete: { task: string; summary: Record<string, string> };
  }
}
