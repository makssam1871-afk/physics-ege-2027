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
    page = await browser.newPage({ viewport: { width: 390, height: 844 } }),
    errs = [],
    requests = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("request", (r) => {
    if (
      !r.url().startsWith("http://127.0.0.1:8765/") &&
      !r.url().startsWith("data:")
    )
      requests.push(r.url());
  });
  const { MODELS, initialControls } = await import("./src/physics-models.mjs");
  const keys = [
    ...Object.keys(MODELS),
    "buoyancy-bench",
    "friction-bench",
    "power-bench",
    "gas-law-bench", "pendulum-bench", "optics-bench", "photoeffect-bench",
  ];
  async function go(r) {
    await page.goto("http://127.0.0.1:8765/#" + r);
    await page.locator("main").waitFor();
    await page.waitForTimeout(70);
  }
  async function shot(key) {
    await page.screenshot({ path: `qa/live-${key}.png`, fullPage: true });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Page overflow " + key,
    );
    assert.equal(
      await page.locator(".katex-error:visible").count(),
      0,
      "Formula " + key,
    );
  }
  const animation = [],
    drag = [];
  for (const key of keys) {
    await go("lab/" + key);
    assert.equal(
      await page.locator('input[type="range"]').count(),
      0,
      key + " strip control",
    );
    assert.equal(
      await page.locator(".precise-controls[open]").count(),
      0,
      key + " exact inputs initially folded",
    );
    const scene = page.locator(".live-experiment:visible");
    assert.equal(await scene.count(), 1, key);
    assert(
      !/NaN|undefined|Infinity/.test(await scene.innerText()),
      key + " invalid scene",
    );
    const handles = scene.locator(".scene-handle");
    assert((await handles.count()) > 0, "No handle " + key);
    const handle = handles.first();
    await handle.focus();
    const before = await handle.getAttribute("aria-valuetext");
    await handle.press("ArrowRight");
    const after = await handle.getAttribute("aria-valuetext");
    if (before === after) await handle.press("ArrowLeft");
    assert.notEqual(
      await handle.getAttribute("aria-valuetext"),
      before,
      "Keyboard drag " + key,
    );
    drag.push(key);
    if (
      await scene
        .getByRole("button", { name: "Запустить опыт", exact: true })
        .count()
    ) {
      await scene
        .getByRole("button", { name: "Запустить опыт", exact: true })
        .click();
      await page.waitForTimeout(250);
      const t1 = Number(await scene.getAttribute("data-time")),
        svg1 = await scene.locator("svg.live-diagram").innerHTML();
      await page.waitForTimeout(250);
      const t2 = Number(await scene.getAttribute("data-time")),
        svg2 = await scene.locator("svg.live-diagram").innerHTML();
      assert(t2 > t1, key + " clock");
      assert.notEqual(svg1, svg2, key + " diagram static");
      animation.push(key);
    }
    await shot(key);
  }
  // Genuine pointer drag (mouse and touch-style pointer events share capture logic).
  await go("lab/vectors");
  let h = page.getByRole("slider", { name: "Конец вектора", exact: true }),
    box = await page.locator("svg.live-diagram").boundingBox();
  await h.scrollIntoViewIfNeeded();
  box = await page.locator("svg.live-diagram").boundingBox();
  const from = {
      x: box.x + (207 / 360) * box.width,
      y: box.y + (128 / 320) * box.height,
    },
    to = {
      x: box.x + (126 / 360) * box.width,
      y: box.y + (74 / 320) * box.height,
    };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await page.locator(".precise-controls summary").click();
  assert.equal(
    await page
      .getByRole("textbox", { name: "Проекция по x — точное значение" })
      .inputValue(),
    "-2",
  );
  assert.equal(
    await page
      .getByRole("textbox", { name: "Проекция по y — точное значение" })
      .inputValue(),
    "3",
  );
  // Preserve the entire question workspace when switching bottom tabs.
  async function bottom(name) {
    await page
      .locator(".bottom-nav")
      .getByRole("link", { name, exact: true })
      .click();
    await page.waitForTimeout(120);
  }
  await go("q/1001/main/practice");
  await page.locator("#final-answer").fill("123,45");
  await page.getByRole("button", { name: "Проверить", exact: true }).click();
  assert.equal(await page.locator(".feedback.error:visible").count(), 1);
  await bottom("Лаборатория");
  await bottom("Задания");
  assert.equal(new URL(page.url()).hash, "#q/1001/main/practice");
  assert.equal(await page.locator("#final-answer").inputValue(), "123,45");
  assert.equal(await page.locator(".feedback.error:visible").count(), 1);
  await go("q/1001/main/guided");
  await page.getByRole("button", { name: "Подсказка", exact: true }).click();
  await bottom("Прогресс");
  await bottom("Задания");
  assert.equal(
    await page
      .getByRole("button", { name: "Скрыть подсказку", exact: true })
      .count(),
    1,
  );
  const step = await page.locator(".answer-card .eyebrow").innerText();
  const correct = await page.evaluate(() => {
    const q = window.__PHYSICS_TEST__.questions.find((q) => q.id === 1001);
    return q.walkthrough.steps[0].ask.options.findIndex((x) => x.correct);
  });
  await page.locator(`[data-option-index="${correct}"]:visible`).click();
  await page
    .getByRole("button", { name: "Следующий шаг", exact: true })
    .click();
  const next = await page.locator(".answer-card .eyebrow").innerText();
  assert.notEqual(step, next);
  await bottom("Справочник");
  await bottom("Задания");
  assert.equal(await page.locator(".answer-card .eyebrow").innerText(), next);
  // Keep arbitrary lab settings, success/error feedback, stage and paused clock.
  await go("lab/motion-graph");
  await page.locator(".precise-controls summary").click();
  await page
    .getByRole("textbox", { name: "Начальная скорость — точное значение" })
    .fill("3");
  await page.getByRole("button", { name: "Запустить опыт" }).click();
  await page.waitForTimeout(350);
  await bottom("Задания");
  await page.waitForTimeout(250);
  let paused = await page.locator(".live-experiment").getAttribute("data-time");
  await page.waitForTimeout(200);
  assert.equal(
    await page.locator(".live-experiment").getAttribute("data-time"),
    paused,
  );
  await bottom("Лаборатория");
  assert.equal(new URL(page.url()).hash, "#lab/motion-graph");
  assert.equal(
    await page
      .getByRole("textbox", { name: "Начальная скорость — точное значение" })
      .inputValue(),
    "3",
  );
  assert.equal(
    await page.locator(".live-experiment").getAttribute("data-playing"),
    "false",
  );
  await page
    .getByRole("textbox", { name: "Начальная скорость — точное значение" })
    .fill("2");
  await page
    .getByRole("button", { name: "Проверить настройку", exact: true })
    .click();
  await bottom("Сегодня");
  await bottom("Лаборатория");
  assert.equal(await page.locator(".feedback.ok:visible").count(), 1);
  await page
    .getByRole("button", { name: "Следующий этап", exact: true })
    .click();
  await bottom("Прогресс");
  await bottom("Лаборатория");
  assert(
    (await page.locator(".lab-card .eyebrow").first().innerText()).includes(
      "ЭТАП 2",
    ),
  );
  await go("labs");
  assert.equal(await page.getByText("Новое", { exact: true }).count(), 0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go("lab/pendulum");
  await page.getByRole("button", { name: "Запустить опыт" }).click();
  await page.waitForTimeout(650);
  await shot("pendulum-desktop");
  assert.equal(errs.length, 0, errs.join("\n"));
  assert.equal(requests.length, 0, requests.join("\n"));
  fs.writeFileSync(
    "qa/live-report.json",
    JSON.stringify(
      {
        passed: true,
        labs: keys.length,
        keyboardHandles: drag,
        pointerDrag: true,
        animated: animation,
        questionDraftAndStepRetained: true,
        labSettingsFeedbackAndRoundRetained: true,
        hiddenScenePaused: true,
        noNewBadges: true,
        errors: errs,
        externalRequests: requests,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log(
    "LIVE QA PASS",
    JSON.stringify({
      labs: keys.length,
      animations: animation.length,
      tabRetention: true,
    }),
  );
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
