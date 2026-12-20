const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("assert");
(async () => {
  const { MODELS } = await import("./src/physics-models.mjs");
  const browser = await chromium.launch({
      executablePath: require("child_process")
        .execSync("command -v chromium")
        .toString()
        .trim(),
      args: ["--no-sandbox"],
    }),
    page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
  let errors = [],
    count = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  const out = __dirname + "/qa";
  async function go(r) {
    await page.goto("http://127.0.0.1:8765/#" + r);
    await page.locator("main").waitFor();
    if (await page.locator(".precise-controls:not([open]):visible").count())
      await page.locator(".precise-controls:visible summary").click();
  }
  async function shot(name) {
    await page.screenshot({
      path: out + "/v3-" + name + ".png",
      fullPage: true,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Overflow " + name,
    );
    assert.equal(
      await page.locator(".katex-error").count(),
      0,
      "Formula rendering " + name,
    );
  }
  await go("home");
  await page.evaluate(() => Object.keys(localStorage).filter((k)=>k.startsWith("physics-offline")).forEach((k)=>localStorage.removeItem(k)));
  await page.reload();
  for (let [key, m] of Object.entries(MODELS)) {
    await go("lab/" + key);
    for (let [i, r] of m.rounds.entries()) {
      assert(
        (await page.locator(".lab-card .eyebrow").first().innerText()).includes(
          "ЭТАП " + (i + 1) + " ИЗ 3",
        ),
      );
      if (await page.locator(".precise-controls:not([open]):visible").count())
        await page.locator(".precise-controls:visible summary").click();
      for (let c of m.controls) {
        let val = r.solution[c.key];
        if (val === undefined) continue;
        if (c.options)
          await page
            .getByRole("combobox", { name: c.label, exact: true })
            .selectOption(String(val));
        else
          await page
            .getByRole("textbox", {
              name: c.label + " — точное значение",
              exact: true,
            })
            .fill(String(val));
      }
      await page
        .getByRole("button", { name: "Проверить настройку", exact: true })
        .click();
      await page.locator(".feedback.ok").waitFor();
      if (
        i === 0 ||
        key === "lens" ||
        key === "motion-graph" ||
        key === "pendulum"
      )
        await shot(key + "-round-" + (i + 1));
      await page.locator("button.next-button.primary").click();
      count++;
    }
    await page
      .getByRole("heading", { name: "Практика завершена.", exact: true })
      .waitFor();
    assert.equal(
      await page.evaluate(
        (k) =>
          window.__readState().labs[k].stars,
        key,
      ),
      3,
      key,
    );
    if (key === "lc-circuit") await shot("lc-complete");
  }
  // An incorrect model setup must not complete a round.
  await go("lab:lens".replace(":", "/"));
  await page
    .getByRole("textbox", {
      name: "Расстояние до предмета — точное значение",
    })
    .fill("20");
  await page
    .getByRole("button", { name: "Проверить настройку", exact: true })
    .click();
  await page.locator(".feedback.error").waitFor();
  assert(
    (await page.locator(".lab-canvas").innerText()).includes(
      "на бесконечности",
    ),
  );
  await shot("lens-focus-error");
  assert.equal(await page.locator("button.next-button.primary").count(), 0);
  // Continuous LC playback changes the diagram; pausing synchronizes a selectable phase.
  await go("lab/lc-circuit");
  await page.getByRole("button", { name: "Запустить опыт" }).click();
  const lc = page.locator('.live-experiment[data-kind="lc"]:visible');
  await lc.evaluate(el=>new Promise((resolve,reject)=>{
    const start=performance.now();
    const sample=()=>{
      if(Number(el.dataset.time)>0.52)return resolve();
      if(performance.now()-start>5000)return reject(Error("LC did not advance"));
      requestAnimationFrame(sample);
    }; sample();
  }));
  const phase = page.getByRole('textbox', {name:'Доля периода t/T — точное значение',exact:true});
  await lc.getByRole('button',{name:'Пауза опыта'}).click();
  const snapped = Number(await lc.locator('.scene-handle').getAttribute('aria-valuenow'));
  assert(snapped > 0 && Number.isInteger(snapped * 8), 'positive eighth after pause');
  if (await page.locator(".precise-controls:not([open]):visible").count()) await page.locator(".precise-controls:visible summary").click();
  await phase.waitFor({state:"visible"});
  assert.equal(Number(await phase.inputValue()), snapped, 'phase control must match paused cursor');
  // Each new handbook unit opens without a broken formula.
  await go("recipes");
  const cards = page.locator(".recipe-toggle");
  await cards.first().waitFor(); const handbookCount=await cards.count(); assert(handbookCount>=36); console.log("Recipes:",handbookCount);
  for (let i = 0; i < (await cards.count()); i++) {
    await cards.nth(i).click();
    assert.equal(
      await page.locator(".katex-error").count(),
      0,
      "Handbook " + i,
    );
  }
  // Updating an earlier state preserves completion/notes and resets only in-flight routes.
  await page.evaluate(() => {
    const s = window.__readState();
    delete s.learningRevision;
    s.solved = { 1001: true };
    s.guided = { 1002: true };
    s.notes = { 1001: "Заметка до обновления" };
    s.runs = {
      "1001:main": { index: 5, passed: { 0: true } },
      "lab:lens": { round: 3 },
    };
    localStorage.setItem("physics-offline-v1", JSON.stringify(s));
  });
  await page.reload();
  let migrated = await page.evaluate(() =>
    window.__readState(),
  );
  assert.equal(migrated.learningRevision, 4);
  assert.deepEqual(migrated.runs, {});
  assert(migrated.solved[1001] && migrated.guided[1002] && migrated.notes[1001]);
  assert.equal(Object.keys(migrated.labs).length, 21);
  await go("home");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await shot("home-desktop");
  await go("lab/lens");
  await shot("lens-desktop");
  await go("recipes");
  await cards.first().click();
  await shot("handbook-desktop");
  // Offline file entry point: no HTTP server is required in the packaged app.
  await page.goto("file://" + __dirname + "/web/index.html#labs");
  await page.locator(".experiment-tile").first().waitFor();
  assert.equal(await page.locator(".experiment-tile").count(), 28);
  await page.screenshot({ path: out + "/v3-file-entry.png", fullPage: false });
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    out + "/v3-report.json",
    JSON.stringify(
      {
        passed: true,
        ownModelRoundsCompletedViaUI: count,
        modelCompletionsPersistent: 21,
        handbookUnits: handbookCount,
        migrationRetainsHistory: true,
        lcPlayback: true,
        lensFocusGuard: true,
        fileEntry: true,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log(
    "V3 UI PASS:",
    count,
    `own-model rounds; ${handbookCount} handbook units; migration; file://`,
  );
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
