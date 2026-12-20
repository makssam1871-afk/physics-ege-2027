const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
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
  await page.goto("http://127.0.0.1:8765/#lab/pendulum");
  const scene = page.locator(".live-experiment:visible"),
    knob = scene.locator(".scene-handle"),
    input = page.locator(".precise-controls input").first();
  await scene.waitFor();
  const epoch = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  const tick = async (ms = 32) => {
    await page.clock.runFor(ms);
    await page.waitForTimeout(10);
  };
  const angle = async () => Number(await knob.getAttribute("aria-valuenow"));
  const playing = async () =>
    (await scene.getAttribute("data-playing")) === "true";
  async function exact(value) {
    await page.locator(".precise-controls").evaluate((e) => (e.open = true));
    await input.fill(String(value));
    await tick();
  }
  async function begin() {
    await knob.evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await tick();
    const p = await knob.evaluate((e) => {
      let c = e.querySelector("circle:last-of-type"),
        p = e.ownerSVGElement.createSVGPoint();
      p.x = c.cx.baseVal.value;
      p.y = c.cy.baseVal.value;
      let q = p.matrixTransform(e.ownerSVGElement.getScreenCTM());
      return { x: q.x + 7, y: q.y + 4 };
    });
    const caught = await angle();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ id: 1, ...p }],
    });
    await tick();
    return { ...p, caught };
  }
  async function target(deg) {
    return knob.evaluate((e, deg) => {
      let p = e.ownerSVGElement.createSVGPoint();
      p.x = 124 + 105 * Math.sin((deg * Math.PI) / 180);
      p.y = 52 + 105 * Math.cos((deg * Math.PI) / 180);
      let q = p.matrixTransform(e.ownerSVGElement.getScreenCTM());
      return { x: q.x + 7, y: q.y + 4 };
    }, deg);
  }
  async function move(deg) {
    const p = await target(deg);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ id: 1, ...p }],
    });
    await tick();
  }
  async function end(cancel = false) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: cancel ? "touchCancel" : "touchEnd",
      touchPoints: [],
    });
    await tick();
  }
  async function release(deg) {
    await begin();
    await move(deg);
    assert(!(await playing()), "Must stay held");
    await end();
  }
  await release(12);
  assert(await playing(), "Release should start motion");
  assert.equal(Number(await input.inputValue()), 12);
  let min = 100,
    max = -100;
  for (let i = 0; i < 140; i++) {
    await tick(32);
    const a = await angle();
    min = Math.min(min, a);
    max = Math.max(max, a);
    assert(Math.abs(a) <= 12.00001, "Small release gained amplitude");
  }
  assert(min < -11.9 && max > 11.9, "Both turning points reached");
  assert(
    (await scene.innerText()).includes("0,04 Дж"),
    "Energy follows small release",
  );
  await scene.getByRole("button", { name: "Пауза опыта", exact: true }).click();
  await tick();
  const stopped = await angle();
  await tick(400);
  assert.equal(await angle(), stopped, "Pause moved");
  await scene.screenshot({ path: "qa/v43-pendulum-small.png" });
  await scene
    .getByRole("button", { name: "Запустить опыт", exact: true })
    .click();
  await tick(250);
  assert.notEqual(await angle(), stopped);
  const { caught: beforeCatch } = await begin();
  assert(!(await playing()));
  assert(Math.abs((await angle()) - beforeCatch) < 0.001, "Catch jumped");
  const caught = await angle();
  await tick(400);
  assert.equal(await angle(), caught, "Held ball moved");
  await move(-8);
  await end();
  assert(await playing());
  assert.equal(Number(await input.inputValue()), -8);
  for (let i = 0; i < 50; i++) {
    await tick(40);
    assert(Math.abs(await angle()) <= 8.00001);
  }
  await begin();
  await move(5);
  await end(true);
  assert(!(await playing()), "Cancel launched");
  await tick(250);
  assert(Math.abs((await angle()) - 5) < 0.001);
  await release(0);
  assert(!(await playing()), "Zero release launched");
  await tick(500);
  assert.equal(await angle(), 0);
  await release(10);
  assert(await playing());
  await tick(250);
  async function bottom(name) {
    await page
      .locator(".bottom-nav")
      .getByRole("link", { name, exact: true })
      .click();
    await tick();
  }
  await bottom("Сегодня");
  await tick(250);
  await bottom("Лаборатория");
  assert(!(await playing()), "Hidden scene must pause");
  assert.equal(Number(await input.inputValue()), 10);
  await scene
    .getByRole("button", { name: "Сбросить движение", exact: true })
    .click();
  await tick();
  assert.equal(await angle(), 10);
  await exact(3);
  assert(!(await playing()));
  await scene
    .getByRole("button", { name: "Запустить опыт", exact: true })
    .click();
  await tick(1000);
  assert(Math.abs(await angle()) <= 3.000001);
  await scene.getByRole("button", { name: "Пауза опыта", exact: true }).click();
  await tick();
  // Conditions and canonical lab checkpoints are intentionally unchanged.
  for (const [i, goal] of [0, 41.4, 51.3].entries()) {
    await exact(i === 0 ? 25 : 0);
    await page
      .getByRole("button", { name: "Проверить настройку", exact: true })
      .click();
    await tick();
    assert.equal(
      await page.locator(".feedback.error:visible").count(),
      1,
      "Wrong answer " + i,
    );
    await exact(goal);
    await page
      .getByRole("button", { name: "Проверить настройку", exact: true })
      .click();
    await tick();
    assert.equal(
      await page.locator(".feedback.ok:visible").count(),
      1,
      "Original checkpoint " + i,
    );
    if (i < 2) {
      await page
        .getByRole("button", { name: "Следующий этап", exact: true })
        .click();
      await tick();
    }
  }
  await page
    .getByRole("button", { name: "Завершить практику", exact: true })
    .click();
  await tick();
  assert(await page.getByText("Практика завершена.", { exact: true }).count());
  assert.equal(errors.length, 0, errors.join("\n"));
  fs.writeFileSync(
    "qa/pendulum-report.json",
    JSON.stringify(
      {
        passed: true,
        version: require("./package.json").version,
        smallReleaseDegrees: 12,
        observedMin: min,
        observedMax: max,
        releaseFromRest: true,
        automaticRelease: true,
        catchNoJump: true,
        cancelNoLaunch: true,
        zeroStable: true,
        negativeRelease: true,
        pauseAndReset: true,
        navRetained: true,
        originalLabGoalsAndCheckpointsPreserved: true,
        labStagesSolved: 3,
        nativeAndroidRuntimeTested: false,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log("PENDULUM PASS");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
