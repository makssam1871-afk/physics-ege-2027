// Progress storage: migration of the legacy single-string state, per-section keys, only changed sections written.
const assert = require("assert");
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const BASE = "http://127.0.0.1:8765/";
(async () => {
  const executablePath = process.env.CHROMIUM_PATH || execSync("command -v chromium").toString().trim();
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  // seed a legacy state (what v8 wrote: ONE big string) with a heavy "runs" section
  // runs use real bank ids (unknown ids are cleaned up on load by design); the broken "days"
  // entry checks that one bad section no longer wipes the rest of the progress
  const IDS = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "source-data/questions.json"))).map((q) => q.id);
  const RUNS = IDS.length * 2;
  await ctx.addInitScript((ids) => {
    if (!localStorage.getItem("__seeded")) {
      const runs = {};
      for (const id of ids) for (const v of ["main", "twin"]) runs[`${id}:${v}`] = { index: 1, passed: { 0: true, 1: true }, finished: true, pad: "x".repeat(200) };
      const legacy = { learningRevision: 4, createdAt: "2025-09-01T10:00:00.000Z", seconds: 600, solved: { 1001: true, 1002: true }, guided: { 1001: true }, twins: {}, runs, errors: { 1003: 2 }, labs: {}, notes: { 1001: "старая заметка" }, scores: {}, days: { "2026-12-01": { n: 3 } }, needsReview: {}, drafts: {} };
      localStorage.setItem("physics-offline-v1", JSON.stringify(legacy));
      localStorage.setItem("__seeded", "1");
    }
    window.__writes = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { window.__writes.push([k, String(v).length]); return orig.call(this, k, v); };
  }, IDS);
  await page.goto(BASE + "#q/1001/main/practice");
  await page.locator("main").waitFor();
  // 1) migration: data readable through the app, legacy key replaced by section keys
  await page.waitForFunction(() => !localStorage.getItem("physics-offline-v1"), null, { timeout: 8000 }).catch(() => {});
  const mig = await page.evaluate(() => ({
    legacy: localStorage.getItem("physics-offline-v1"),
    keys: Object.keys(localStorage).filter((k) => k.startsWith("physics-offline-v2:")).sort(),
    state: window.__readState(),
  }));
  if (mig.legacy) { // the app only migrates on its first write: trigger one
    await page.getByRole("button", { name: "Заметка к заданию" }).click();
    await page.getByRole("textbox", { name: "Текст заметки" }).fill("старая заметка");
    await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
    await page.waitForFunction(() => !localStorage.getItem("physics-offline-v1"));
  }
  const m2 = await page.evaluate(() => ({ keys: Object.keys(localStorage).filter((k) => k.startsWith("physics-offline-v2:")).sort(), state: window.__readState() }));
  assert(!(await page.evaluate(() => localStorage.getItem("physics-offline-v1"))), "legacy key removed after migration");
  assert(m2.keys.includes("physics-offline-v2:solved") && m2.keys.includes("physics-offline-v2:runs") && m2.keys.includes("physics-offline-v2:notes"), "sections stored separately: " + m2.keys);
  assert.deepEqual(Object.keys(m2.state.solved).sort(), ["1001", "1002"], "solved survived migration");
  assert.equal(m2.state.errors["1003"], 2, "errors survived migration");
  assert.equal(Object.keys(m2.state.runs).length, RUNS, "runs survived migration");
  assert.equal(m2.state.notes["1001"], "старая заметка", "note survived migration");
  assert.deepEqual(m2.state.days, {}, "only the broken days section was dropped");
  assert(await page.evaluate(() => (localStorage.getItem("physics-offline-v2:recovery") || localStorage.getItem(Object.keys(localStorage).find((k) => /recovery/i.test(k)) || "") || "").includes("2026-12-01")), "raw copy kept for recovery");
  // 2) an edit rewrites only the touched section(s), not the heavy ones
  await page.evaluate(() => { window.__writes.length = 0; });
  await page.getByRole("button", { name: "Заметка к заданию" }).click();
  await page.getByRole("textbox", { name: "Текст заметки" }).fill("новая заметка " + Date.now());
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.waitForFunction(() => window.__writes.some(([k]) => k === "physics-offline-v2:notes"));
  const writes = await page.evaluate(() => window.__writes.filter(([k]) => k.startsWith("physics-offline-v2:")));
  const written = [...new Set(writes.map(([k]) => k.replace("physics-offline-v2:", "")))];
  assert(!written.includes("runs") && !written.includes("solved") && !written.includes("exams"), "heavy sections untouched on a note edit; written: " + written);
  const bytes = writes.reduce((a, [, n]) => a + n, 0), total = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("physics-offline-v2:")).reduce((a, k) => a + localStorage.getItem(k).length, 0));
  assert(bytes < total / 5, `a note edit wrote ${bytes} chars of ${total} stored (should be a small part)`);
  // 3) survives reload
  await page.reload(); await page.locator("main").waitFor();
  assert.equal(await page.evaluate(() => Object.keys(window.__readState().runs).length), RUNS);
  assert.equal(errors.length, 0, "console errors: " + errors.join("\n"));
  await browser.close();
  console.log("QA STORAGE PASS", JSON.stringify({ sections: m2.keys.length, noteEditWrote: written, bytes, total }));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
