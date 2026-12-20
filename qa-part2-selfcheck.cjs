// Part 2 in exam mode: the result stays "provisional" while tasks are unrated, every
// line 21-26 can be rated (wizard when the task has a spec, FIPI rubric by hand otherwise),
// rubric options are real buttons (keyboard), and the final score updates after rating.
const assert = require("assert");
const { open, fillWizard } = require("./qa-lib.cjs");
(async () => {
  const { browser, page, errors, go, noOverflow } = await open();
  await go("exam");
  await page.getByRole("button", { name: /Короткая тренировка/ }).click();
  await page.locator(".exam-running").waitFor();
  for (const line of [21, 22, 23, 24, 25, 26]) {
    await page.locator(`.exam-nav button[aria-label="Задание ${line}"]`).click();
    assert.equal(await page.locator("#exam-text").getAttribute("maxlength"), "20000");
    await page.locator("#exam-text").fill("Моё решение задания " + line);
  }
  await page.getByRole("button", { name: "Завершить вариант" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Завершить", exact: true }).click();
  await page.locator(".exam-results").waitFor();
  const heading = page.locator("[data-testid=exam-test-score]");
  assert.match(await heading.innerText(), /предварительно/, "result is marked provisional while Part 2 is unrated");
  assert.match(await page.locator(".exam-results .lead").innerText(), /может вырасти до \d+/, "lead explains the possible maximum");
  const row = (line) => page.locator(".exam-table tr", { has: page.locator("td", { hasText: new RegExp(`^${line}$`) }) });
  const part2 = () => page.evaluate(() => window.__readState().exams.current.part2);
  let wizards = 0, manual = 0;
  for (const line of [21, 22, 23, 24, 25, 26]) {
    await row(line).getByRole("button", { name: /Оценить/ }).click();
    const card = page.locator(".exam-results section.card");
    await card.waitFor();
    assert((await card.locator("h2").innerText()).includes("№" + line));
    const rubric = card.locator("details.manual-score");
    assert.equal(await rubric.count(), 1, `line ${line}: manual FIPI rubric is always available`);
    if (line % 2 === 1 && (await card.locator(".selfcheck").count())) {
      // wizard path (best answers -> max score for the line)
      await fillWizard(page);
      await card.getByRole("button", { name: "Сохранить оценку" }).click();
      wizards++;
    } else {
      // manual path, by keyboard: open the rubric, focus an option, press Enter
      if (!(await rubric.evaluate((d) => d.open))) await rubric.locator("summary").click();
      const opts = rubric.locator("button.rubric-option");
      const n = await opts.count();
      assert(n >= 2, `line ${line}: rubric has score options`);
      const target = opts.nth(n - 2); // second lowest level, e.g. 1 point
      const label = await target.locator(".badge").innerText();
      const want = parseInt(label, 10);
      assert(Number.isInteger(want), `line ${line}: rubric label starts with the score: ${label}`);
      await target.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(([l, w]) => window.__readState().exams.current.part2[l] === w, [line, want]);
      assert.equal(await target.getAttribute("aria-pressed"), "true", `line ${line}: chosen option is announced as pressed`);
      manual++;
    }
    await page.waitForFunction((l) => Number.isInteger(window.__readState().exams.current.part2[l]), line);
    await noOverflow("part2 line " + line);
  }
  const p2 = await part2();
  assert.deepEqual(Object.keys(p2).map(Number).sort((a, b) => a - b), [21, 22, 23, 24, 25, 26]);
  assert(manual >= 3, "manual rubric path exercised");
  const res = await page.evaluate(() => { const T = window.__PHYSICS_TEST__, st = window.__readState().exams; return T.examResult(st.current, new Map(T.questions.map((q) => [q.id, q]))); });
  assert.equal(res.pending, 0, "nothing left to rate");
  assert.doesNotMatch(await heading.innerText(), /предварительно/, "final result is no longer provisional");
  assert((await heading.innerText()).startsWith(String(res.test)));
  assert.equal(errors.length, 0, "console errors: " + errors.join("\n"));
  await browser.close();
  console.log("QA PART2 SELFCHECK PASS", JSON.stringify({ wizards, manual, part2: p2, test: res.test }));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
