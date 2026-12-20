const { chromium } = require("playwright"),
  assert = require("assert"),
  fs = require("fs"),
  path = require("path");
(async () => {
  const browser = await chromium.launch({
      executablePath: require("child_process")
        .execSync("command -v chromium")
        .toString()
        .trim(),
      args: ["--no-sandbox"],
    }),
    page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function go(r) {
    await page.goto("http://127.0.0.1:8765/#" + r);
    await page.locator("main").waitFor();
    await page.waitForTimeout(80);
  }
  async function capture(name, full = false) {
    await page.screenshot({
      path: path.join(__dirname, "qa/" + name + ".png"),
      fullPage: full,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "overflow " + name,
    );
  }
  await go("labs");
  assert.equal(await page.locator(".lab-topic").count(), 6);
  assert.equal(await page.locator(".experiment-tile").count(), 28); // 28 labs since v9
  assert(!/Опыт\s*0?\d/.test(await page.locator("main").innerText()));
  await capture("24-library-mobile");
  await page
    .getByRole("combobox", { name: "Тема лаборатории" })
    .selectOption("electric");
  assert.equal(await page.locator(".experiment-tile").count(), 6);
  await capture("25-library-filter-mobile", true);
  await page.getByRole("textbox", { name: "Поиск практик" }).fill("ничего-123");
  await page.getByRole("heading", { name: "Практика не найдена" }).waitFor();
  await capture("26-library-empty");
  const specs = [
    ["buoyancy-bench", "Объём погружения", 0.5, 0.5, [1, 2, 2.5]],
    ["friction-bench", "Сила тяги", 0, 0.5, [10, 9, 7]],
    ["power-bench", "Сопротивление", 3, 1, [12, 9, 12]],
  ];
  for (const [key, label, min, step, targets] of specs) {
    await go("lab/" + key);
    await capture("new-" + key + "-start", true);
    for (let round = 0; round < 3; round++) {
      await page.locator(".precise-controls summary").click();
      const input = page.getByRole("textbox", {
        name: label + " — точное значение",
        exact: true,
      });
      if (round === 0) {
        await page.getByRole("button", { name: "Проверить настройку" }).click();
        await page.locator(".feedback.error").waitFor();
        await capture("new-" + key + "-error", true);
      }
      await input.fill(String(targets[round]));
      assert.equal(Number(await input.inputValue()), targets[round]);
      await page.getByRole("button", { name: "Проверить настройку" }).click();
      await page.locator(".feedback.ok").waitFor();
      if (round === 0) await capture("new-" + key + "-correct", true);
      await page.locator("button.next-button.primary").click();
    }
    await page.getByRole("heading", { name: "Практика завершена." }).waitFor();
    const before = await page.evaluate(
      (key) => window.__readState().labs[key],
      key,
    );
    assert.equal(before.stars, 3);
    await capture("new-" + key + "-complete", true);
    await page.reload();
    assert.equal(
      await page.evaluate(
        (key) =>
          window.__readState().labs[key]
            .stars,
        key,
      ),
      3,
    );
  }
  // Import a v0.1-schema backup with a legacy laboratory key; preserve its progress.
  await go("settings");
  const old = {
    app: "physics-offline",
    schema: 1,
    createdAt: new Date().toISOString(),
    solved: { 1001: true }, // a task id that exists in the v9 bank
    guided: { 1001: true },
    twins: {},
    runs: {},
    errors: {},
    labs: { seesaw: { stars: 2 } },
    notes: { 1001: "Моя заметка" },
    days: {},
    seconds: 120,
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "old-v1.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(old)),
    });
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "Подтвердить", exact: true }).click();
  await page.waitForFunction(
    () =>
      window.__readState().notes["1001"] ===
      "Моя заметка",
  );
  assert.equal(
    await page.evaluate(
      () =>
        window.__readState().labs.seesaw
          .stars,
    ),
    2,
  );
  await capture("27-settings-clean", true);
  await go("home");
  await capture("28-home-mobile");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await go("labs");
  await capture("29-library-desktop");
  await page
    .getByRole("button", { name: "Тепловые процессы", exact: true })
    .click();
  await capture("30-library-filter-desktop");
  await go("home");
  await capture("31-home-desktop");
  // No public/runtime brand references or previous promotional/ordinal labels.
  const brand = /Оригинальные значения|Материалы сохранены из/i;
  for (const r of [
    "home",
    "labs",
    "progress",
    "settings",
    "catalog",
    "recipes",
    "achievements",
  ]) {
    await go(r);
    assert(!brand.test(await page.locator("body").innerText()), "brand " + r);
  }
  assert.equal(errors.length, 0, errors.join("\n"));
  fs.writeFileSync(
    path.join(__dirname, "qa/redesign-report.json"),
    JSON.stringify(
      {
        passed: true,
        groups: 6,
        labs: 28,
        newPracticeStages: 9,
        legacyBackupImport: true,
        newLabsCompletedAndPersistent: true,
        brandAbsentOnPublicRoutes: true,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log("REDESIGN QA PASS");
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
