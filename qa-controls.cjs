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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function go(r) {
    await page.goto("http://127.0.0.1:8765/#" + r);
    await page.locator("main").waitFor();
  }
  await go("q/1001/main/practice");
  await page
    .getByRole("button", { name: "Заметка к заданию", exact: true })
    .click();
  const dlg = page.getByRole("dialog");
  await dlg.waitFor();
  const text = await dlg.innerText();
  assert(!/На сайт|сайте|телефоне/i.test(text));
  assert(text.includes("на этом устройстве"));
  assert(text.includes("Автоматической отправки нет."));
  await page
    .getByRole("textbox", { name: "Текст заметки" })
    .fill("Проверка заметки в приложении.");
  await page.screenshot({ path: "qa/v42-note.png", fullPage: false });
  await dlg.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Заметка к заданию", exact: true })
    .click();
  assert.equal(
    await page.getByRole("textbox", { name: "Текст заметки" }).inputValue(),
    "Проверка заметки в приложении.",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Отмена", exact: true })
    .click();
  const labs = [
    "motion-graph",
    "gas-piston",
    "lens",
    "buoyancy-bench",
    "friction-bench",
    "power-bench",
  ];
  for (const key of labs) {
    await go("lab/" + key);
    assert.equal(await page.locator('input[type="range"]').count(), 0);
    assert.equal(await page.locator(".precise-controls[open]").count(), 0);
    const h = page.locator(".scene-handle").first();
    await h.focus();
    const before = await h.getAttribute("aria-valuetext");
    await h.press("ArrowRight");
    assert.notEqual(await h.getAttribute("aria-valuetext"), before, key);
    await page.locator(".scene-handle").first().blur();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: "qa/v42-" + key + ".png", fullPage: true });
  }
  await go("lab/motion-graph");
  await page.locator(".precise-controls summary").click();
  await page
    .getByRole("textbox", { name: "Начальная скорость — точное значение" })
    .fill("2");
  await page
    .locator(".precise-controls")
    .screenshot({ path: "qa/v42-exact-controls.png" });
  await page
    .locator(".bottom-nav")
    .getByRole("link", { name: "Прогресс", exact: true })
    .click();
  await page
    .locator(".bottom-nav")
    .getByRole("link", { name: "Лаборатория", exact: true })
    .click();
  assert.equal(await page.locator(".precise-controls[open]").count(), 1);
  assert.equal(
    await page
      .getByRole("textbox", { name: "Начальная скорость — точное значение" })
      .inputValue(),
    "2",
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go("lab/gas-piston");
  await page.screenshot({ path: "qa/v42-gas-desktop.png", fullPage: true });
  assert.equal(errors.length, 0, errors.join("\n"));
  fs.writeFileSync(
    "qa/controls-report.json",
    JSON.stringify(
      {
        passed: true,
        version: require("./package.json").version,
        noHtmlRangeControls: true,
        exactInputsInitiallyFolded: true,
        directSceneControls: true,
        notesCopyFixed: true,
        notePersistence: true,
        tabStateRetained: true,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log("CONTROLS QA PASS");
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
