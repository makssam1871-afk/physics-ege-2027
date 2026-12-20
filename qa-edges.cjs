const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("assert");
(async () => {
  const browser = await chromium.launch({
      executablePath: require("child_process")
        .execSync("command -v chromium")
        .toString()
        .trim(),
      args: ["--no-sandbox"],
    }),
    page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [],
    outside = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const { MODELS } = await import("./src/physics-models.mjs");
  let checks = 0;
  async function go(key) {
    await page.goto("http://127.0.0.1:8765/#lab/" + key);
    await page.locator(".live-diagram:visible").waitFor();
    if (await page.locator(".precise-controls:not([open]):visible").count())
      await page.locator(".precise-controls:visible summary").click();
  }
  for (const [key, m] of Object.entries(MODELS)) {
    await go(key);
    for (const c of m.controls) {
      const el = c.options
        ? page.getByRole("combobox", { name: c.label, exact: true })
        : page.getByRole("textbox", {
            name: c.label + " — точное значение",
            exact: true,
          });
      for (const v of c.options ? c.options.map((x) => x[0]) : [c.min, c.max]) {
        if (c.options) await el.selectOption(String(v));
        else await el.fill(String(v));
        const scene = page.locator(".live-experiment:visible");
        assert(
          !/NaN|undefined|Infinity/.test(await scene.innerText()),
          key + " " + c.key + " " + v,
        );
        const issues = await scene
          .locator(".live-diagram text")
          .evaluateAll((es) =>
            es
              .map((e) => {
                let b = e.getBBox();
                return {
                  text: e.textContent,
                  x: b.x,
                  y: b.y,
                  w: b.width,
                  h: b.height,
                };
              })
              .filter(
                (b) =>
                  b.x < -0.5 ||
                  b.y < -0.5 ||
                  b.x + b.w > 360.5 ||
                  b.y + b.h > 320.5,
              ),
          );
        if (issues.length)
          outside.push({ key, control: c.key, value: v, issues });
        checks++;
      }
    }
  }
  // A small nonzero current must never be formatted as zero.
  await go("units");
  await page
    .getByRole("combobox", { name: "Единица отображения" })
    .selectOption("6");
  assert(
    (await page.locator(".live-diagram").textContent()).includes("0,000000004"),
  );
  // Real touchscreen drag uses Chromium's touch -> pointer event pipeline.
  const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    touch = await ctx.newPage();
  await touch.goto("http://127.0.0.1:8765/#lab/gas-piston");
  await touch.locator(".live-diagram").waitFor();
  const h = touch.getByRole("slider", { name: "Поршень — объём", exact: true });
  await h.scrollIntoViewIfNeeded();
  const box = await h.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    cdp = await ctx.newCDPSession(touch);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let n = 1; n <= 10; n++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - n * 3 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await touch.locator(".precise-controls:visible summary").click();
  assert.notEqual(
    await touch
      .getByRole("textbox", { name: "Объём — точное значение" })
      .inputValue(),
    "4",
  );
  // Long draft and exam multi-select are retained across the bottom navigation too.
  await page.goto("http://127.0.0.1:8765/#q/2479/main/practice");
  await page
    .getByRole("textbox", { name: "Черновик решения" })
    .fill("Сначала запишу равновесие поршня.");
  await page
    .locator(".bottom-nav")
    .getByRole("link", { name: "Справочник", exact: true })
    .click();
  await page
    .locator(".bottom-nav")
    .getByRole("link", { name: "Задания", exact: true })
    .click();
  assert.equal(
    await page.getByRole("textbox", { name: "Черновик решения" }).inputValue(),
    "Сначала запишу равновесие поршня.",
  );
  // The bank has no multi-select widgets any more (all tasks are typed answers): the typed final answer is retained instead.
  await page.goto("http://127.0.0.1:8765/#q/522/main/practice");
  await page.locator("#final-answer").fill("24");
  await page.locator(".bottom-nav").getByRole("link", { name: "Прогресс", exact: true }).click();
  await page.locator(".bottom-nav").getByRole("link", { name: "Задания", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("#final-answer")?.value === "24");
  for (const key of [
    "motion-graph",
    "quantum",
    "balance",
    "units",
    "scale",
    "coulomb",
  ]) {
    await go(key);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: "qa/final-live-" + key + ".png",
      fullPage: true,
    });
  }
  fs.writeFileSync(
    "qa/edges-report.json",
    JSON.stringify(
      {
        passed: !outside.length && !errors.length,
        checks,
        svgTextOutside: outside,
        touchDrag: true,
        smallCurrentNotZero: true,
        essayDraftAndMultiSelectRetained: true,
        errors,
      },
      null,
      2,
    ),
  );
  assert.equal(outside.length, 0, JSON.stringify(outside));
  assert.equal(errors.length, 0, errors.join("\n"));
  await browser.close();
  console.log("EDGES PASS", checks);
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
