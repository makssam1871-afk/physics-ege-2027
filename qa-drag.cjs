const { chromium } = require("playwright"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: require("child_process")
      .execSync("command -v chromium")
      .toString()
      .trim(),
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    page = await ctx.newPage(),
    cdp = await ctx.newCDPSession(page),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const { MODELS } = await import("./src/physics-models.mjs");
  const keys = [
    ...Object.keys(MODELS),
    "buoyancy-bench",
    "friction-bench",
    "power-bench",
    "gas-law-bench", "pendulum-bench", "optics-bench", "photoeffect-bench",
  ];
  async function go(key) {
    await page.goto("http://127.0.0.1:8765/#lab/" + key);
    await page.locator(".live-diagram:visible").waitFor();
  }
  async function center(h) {
    await h.evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await page.waitForTimeout(30);
    return h.evaluate((e) => {
      const c = e.querySelector("circle:last-of-type"),
        p = e.ownerSVGElement.createSVGPoint();
      p.x = c.cx.baseVal.value;
      p.y = c.cy.baseVal.value;
      const q = p.matrixTransform(e.ownerSVGElement.getScreenCTM());
      return { x: q.x, y: q.y };
    });
  }
  async function event(type, points) {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map((p) => ({ id: 1, ...p })),
    });
    await page.waitForTimeout(22);
  }
  const tested = [];
  for (const key of keys) {
    await go(key);
    const handles = page.locator(".scene-handle:visible"),
      count = await handles.count();
    for (let i = 0; i < count; i++) {
      const h = handles.nth(i),
        pt = await center(h),
        label = await h.getAttribute("aria-label"),
        before = await h.getAttribute("aria-valuetext"),
        scroll = await page.evaluate(() => scrollY);
      const start = { x: pt.x + 12, y: pt.y + 7 };
      await event("touchStart", [start]);
      assert.equal(
        await h.getAttribute("aria-valuetext"),
        before,
        "Jump on grab " + key + " " + label,
      );
      let dx = 55,
        dy = -25;
      if (key === "trig") {
        dx = -35;
        dy = -30;
      }
      if (key === "pendulum") {
        dx = -35;
        dy = 25;
      }
      if (key === "lever-arm") {
        dx = -30;
        dy = -25;
      }
      if (key === "buoyancy-bench") {
        dx = 0;
        dy = 35;
      }
      for (let n = 1; n <= 8; n++)
        await event("touchMove", [
          { x: start.x + (dx * n) / 8, y: start.y + (dy * n) / 8 },
        ]);
      const preview = await h.getAttribute("aria-valuetext");
      assert.notEqual(preview, before, "No drag " + key + " " + label);
      assert.equal(
        await page.evaluate(() => scrollY),
        scroll,
        "Page scroll while dragging " + key,
      );
      await event("touchEnd", []);
      assert.equal(
        await page.locator(".scene-handle.dragging").count(),
        0,
        "Stuck capture " + key,
      );
      const final =
        key === "pendulum"
          ? await page
              .locator(".precise-controls .precise-input input") // text + inputMode=decimal since v9 (comma decimals)
              .first()
              .inputValue()
          : await h.getAttribute("aria-valuetext");
      if (key === "vectors")
        for (const value of final.split(";"))
          assert.equal(Number(value) % 1, 0, "Vector snap");
      else if (MODELS[key]) {
        const c = MODELS[key].controls[i];
        if (c && !c.options) {
          const n = Number(final),
            steps = (n - c.min) / c.step;
          assert(
            Math.abs(steps - Math.round(steps)) < 1e-5,
            "Release snap " + key + " " + label,
          );
        }
      }
      tested.push({ key, label, noJump: true, preview, final });
    }
  }
  // Motion smaller than a numerical division is visible during the gesture, not discarded.
  await go("circuit");
  let h = page.locator(".scene-handle").first(),
    pt = await center(h),
    start = { x: pt.x + 9, y: pt.y + 5 },
    samples = [];
  await event("touchStart", [start]);
  for (let n = 1; n <= 6; n++) {
    await event("touchMove", [{ x: start.x + n * 0.7, y: start.y }]);
    samples.push(Number(await h.getAttribute("aria-valuetext")));
  }
  assert(
    samples.every((v, i) => !i || v > samples[i - 1]),
    "Small moves lost",
  );
  assert(
    samples.some((v) => v % 1 !== 0),
    "Only stepped motion",
  );
  await page
    .locator(".live-diagram")
    .screenshot({ path: "qa/v43-dragging-circuit.png" });
  await event("touchEnd", []);
  assert.equal(
    Number(await h.getAttribute("aria-valuetext")) % 1,
    0,
    "Release did not snap",
  );
  // Browser cancellation releases the gesture and a new grab still works.
  pt = await center(h);
  await event("touchStart", [pt]);
  await event("touchMove", [{ x: pt.x - 15, y: pt.y }]);
  await event("touchCancel", []);
  assert.equal(await page.locator(".scene-handle.dragging").count(), 0);
  pt = await center(h);
  await event("touchStart", [pt]);
  await event("touchMove", [{ x: pt.x + 16, y: pt.y }]);
  await event("touchEnd", []);
  // A second finger must not steal the active control.
  pt = await center(h);
  await event("touchStart", [pt]);
  const beforeSecond = await h.getAttribute("aria-valuetext");
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { id: 1, ...pt },
      { id: 2, x: pt.x - 70, y: pt.y + 80 },
    ],
  });
  await page.waitForTimeout(25);
  assert.equal(await h.getAttribute("aria-valuetext"), beforeSecond);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(25);
  assert.equal(await page.locator(".scene-handle.dragging").count(), 0);
  // A missed SVG capture is handled by window listeners, including release outside the diagram.
  const fallback = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await fallback.addInitScript(() => {
    SVGElement.prototype.setPointerCapture = function () {
      throw Error("Test SVG capture unavailable");
    };
  });
  await fallback.goto("http://127.0.0.1:8765/#lab/motion-graph");
  let fh = fallback.getByRole("slider", {
    name: "Начальная скорость — ручка",
    exact: true,
  });
  await fh.evaluate((e) =>
    e.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const fp = await fh.evaluate((e) => {
    const c = e.querySelector("circle:last-of-type"),
      p = e.ownerSVGElement.createSVGPoint();
    p.x = c.cx.baseVal.value;
    p.y = c.cy.baseVal.value;
    const q = p.matrixTransform(e.ownerSVGElement.getScreenCTM());
    return { x: q.x, y: q.y };
  });
  await fallback.mouse.move(fp.x + 8, fp.y + 5);
  await fallback.mouse.down();
  await fallback.mouse.move(382, fp.y + 100, { steps: 20 });
  await fallback.mouse.up();
  assert.equal(await fh.getAttribute("aria-valuetext"), "5");
  assert.equal(await fallback.locator(".scene-handle.dragging").count(), 0);
  await fallback.close();
  // Grabbing a running LC cursor pauses it at its displayed position, without resetting to zero.
  await go("lc-circuit");
  await page
    .getByRole("button", { name: "Запустить опыт", exact: true })
    .click();
  await page.waitForTimeout(360);
  h = page.locator(".scene-handle").first();
  pt = await center(h);
  const beforeGrabX = await h.evaluate(
    (e) => e.querySelector("circle:last-of-type").cx.baseVal.value,
  );
  await event("touchStart", [{ x: pt.x + 8, y: pt.y + 5 }]);
  const grabbedX = await h.evaluate(
    (e) => e.querySelector("circle:last-of-type").cx.baseVal.value,
  );
  assert(Math.abs(grabbedX - beforeGrabX) < 5, "Running LC jumped on grab");
  assert.equal(
    await page.locator(".live-experiment").getAttribute("data-playing"),
    "false",
  );
  await event("touchMove", [{ x: pt.x + 40, y: pt.y + 5 }]);
  await event("touchEnd", []);
  assert.equal((Number(await h.getAttribute("aria-valuetext")) * 8) % 1, 0);
  // A blur or scene unmount must never leave old gesture listeners acting on a new practice.
  await go("circuit");
  h = page.locator(".scene-handle").first();
  pt = await center(h);
  await event("touchStart", [pt]);
  await event("touchMove", [{ x: pt.x + 12, y: pt.y }]);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await page.locator(".scene-handle.dragging").count(), 0);
  await event("touchEnd", []);
  pt = await center(h);
  await event("touchStart", [pt]);
  await page.evaluate(() => (location.hash = "#lab/motion-graph"));
  await page.locator('.live-experiment[data-kind="motion"]').waitFor();
  await event("touchMove", [{ x: pt.x + 40, y: pt.y }]);
  await event("touchEnd", []);
  assert.equal(
    await page
      .getByRole("slider", { name: "Начальная скорость — ручка", exact: true })
      .getAttribute("aria-valuetext"),
    "1",
  );
  // Document remains scrollable outside the interactive diagram.
  await go("gas-piston");
  await page
    .getByText("Тяни поршень и ручку температуры.", { exact: false })
    .evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  const box = await page.locator(".scene-instruction").boundingBox(),
    sy = await page.evaluate(() => scrollY),
    sp = { x: box.x + 10, y: box.y + 15 };
  await event("touchStart", [sp]);
  for (let n = 1; n <= 8; n++)
    await event("touchMove", [{ x: sp.x, y: sp.y - 12 * n }]);
  await event("touchEnd", []);
  await page.waitForTimeout(150);
  assert.notEqual(
    await page.evaluate(() => scrollY),
    sy,
    "Outside diagram scroll blocked",
  );
  assert.equal(errors.length, 0, errors.join("\n"));
  fs.writeFileSync(
    "qa/drag-report.json",
    JSON.stringify(
      {
        passed: true,
        version: require("./package.json").version,
        practices: keys.length,
        touchHandles: tested.length,
        noJumpOnOffCenterGrab: true,
        continuousPreviewSamples: samples,
        snapOnRelease: true,
        noScrollDuringDrag: true,
        scrollOutsideDiagram: true,
        cancelAndRegrab: true,
        secondFingerIgnored: true,
        svgCaptureFallback: true,
        runningLcGrabNoJump: true,
        blurAndUnmountCleanup: true,
        releaseOutsideDiagram: true,
        errors,
        handles: tested,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log(
    "DRAG QA PASS",
    JSON.stringify({
      labs: keys.length,
      handles: tested.length,
      continuousSamples: samples,
    }),
  );
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
