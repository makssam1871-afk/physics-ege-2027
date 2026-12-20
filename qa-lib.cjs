// Shared helpers for the v9 UI suites.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const BASE = "http://127.0.0.1:8765/";
async function open(viewport = { width: 390, height: 844 }) {
  const executablePath = process.env.CHROMIUM_PATH || execSync("command -v chromium").toString().trim();
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  async function go(route) {
    await page.goto(BASE + "#" + route);
    await page.locator("main").waitFor();
    await page.waitForTimeout(80);
  }
  async function noOverflow(label) {
    const s = await page.evaluate(() => ({ w: innerWidth, d: document.documentElement.scrollWidth }));
    if (s.d > s.w + 1) throw new Error(`Horizontal overflow on ${label}: ${JSON.stringify(s)}`);
  }
  return { browser, ctx, page, errors, go, noOverflow };
}
// Answers the self-assessment wizard with the best option for every question.
const BEST = { answer: ["right", "full"], reasoning: ["complete"], extra: ["no"], transforms: ["done"], calc: ["ok"], notation: ["ok"], drawing: ["ok"] };
async function fillWizard(page, pick = {}) {
  for (let guard = 0; guard < 40; guard++) {
    if (await page.locator(".selfcheck-result").count()) return;
    const ids = await page.locator(".selfcheck-item button[data-sc]").evaluateAll((bs) => [...new Set(bs.map((b) => b.dataset.sc.split(":")[0]))]);
    let clicked = false;
    for (const id of ids) {
      const selected = await page.locator(`.selfcheck-item button[data-sc^="${id}:"][aria-checked="true"]`).count();
      if (selected) continue;
      const vals = await page.locator(`.selfcheck-item button[data-sc^="${id}:"]`).evaluateAll((bs) => bs.map((b) => b.dataset.sc.split(":")[1]));
      const prefs = pick[id] ? [pick[id]] : id.startsWith("law") ? ["ok"] : id.startsWith("just") ? ["yes"] : BEST[id] || [vals[0]];
      const v = prefs.find((p) => vals.includes(p)) || vals[0];
      await page.locator(`.selfcheck-item button[data-sc="${id}:${v}"]`).click();
      clicked = true; break;
    }
    if (!clicked) await page.waitForTimeout(50);
  }
  throw new Error("wizard did not reach a result");
}
module.exports = { open, fillWizard, BASE };
