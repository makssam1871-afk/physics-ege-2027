// Exam mode (26 tasks, timer, FIPI scoring, scale) — drives the real UI.
const assert = require("assert");
const { open, fillWizard } = require("./qa-lib.cjs");
(async () => {
  const { browser, page, errors, go, noOverflow } = await open();
  await go("exam");
  await page.getByRole("button", { name: /Начать вариант/ }).click();
  await page.locator(".exam-running").waitFor();
  assert.equal(await page.locator(".exam-nav button").count(), 26, "26 navigation buttons");
  assert((await page.locator("[role=timer]").innerText()).match(/3:5\d:\d\d|3:55:00/), "timer shows ~3:55");
  await noOverflow("exam running");
  // expected answers for every task of the generated variant
  assert.equal(await page.locator("#exam-answer").getAttribute("maxlength"), "200");
  const plan = await page.evaluate(() => {
    const T = window.__PHYSICS_TEST__, st = window.__readState().exams.current;
    const Q = new Map(T.questions.map((q) => [q.id, q]));
    return st.tasks.map((t) => {
      if (t.src === "gen") { const g = T.generate(t.key, t.seed); return { line: t.line, answer: g.answer }; }
      const q = Q.get(t.id);
      return { line: t.line, answer: t.variant === "twin" ? q.walkthrough.twin.answer : q.correct_answer };
    });
  });
  assert.equal(plan.length, 26);
  assert.deepEqual(plan.map((p) => p.line), Array.from({ length: 26 }, (_, i) => i + 1));
  // answer Part 1 correctly (except line 6 and 19 deliberately wrong/partial to exercise partial scoring)
  for (const p of plan.filter((p) => p.line <= 20)) {
    await page.locator(`.exam-nav button[aria-label="Задание ${p.line}"]`).click();
    let val = p.answer;
    if (p.line === 6) val = p.answer.length === 2 ? p.answer[0] + (p.answer[1] === "1" ? "2" : "1") : p.answer; // one position wrong → 1 of 2 points
    await page.locator("#exam-answer").fill(val);
  }
  for (const p of plan.filter((p) => p.line >= 21)) {
    await page.locator(`.exam-nav button[aria-label="Задание ${p.line}"]`).click();
    await page.locator("#exam-text").fill("Решение задания " + p.line);
  }
  // progress is persisted per section and survives a reload
  await page.reload(); await page.locator(".exam-running").waitFor();
  assert((await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("physics-offline-v2:exams")).length)) === 1, "exams section stored under its own key");
  await page.locator('.exam-nav button[aria-label="Задание 3"]').click();
  assert.equal(await page.locator("#exam-answer").inputValue(), plan[2].answer, "answer restored after reload");
  // finish with confirmation
  await page.getByRole("button", { name: "Завершить вариант" }).click();
  await page.getByRole("alertdialog").waitFor();
  await page.getByRole("button", { name: "Продолжить решать" }).click();
  assert.equal(await page.getByRole("alertdialog").count(), 0);
  await page.getByRole("button", { name: "Завершить вариант" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Завершить", exact: true }).click();
  await page.locator(".exam-results").waitFor();
  const expected = await page.evaluate(() => {
    const T = window.__PHYSICS_TEST__, st = window.__readState().exams.current;
    const Q = new Map(T.questions.map((q) => [q.id, q]));
    return T.examResult(st, Q);
  });
  const sixLine = expected.lines.find((l) => l.line === 6).points;
  const expectedPart1 = 28 - (sixLine === 2 ? 0 : 2 - sixLine);
  assert.equal(expected.part1, expectedPart1, `part 1 should be ${expectedPart1}, got ${expected.part1}`);
  assert(expected.part1 >= 26, "all other Part 1 answers must be accepted: " + JSON.stringify(expected.lines.filter((l) => l.line <= 20 && l.points === 0)));
  assert.equal(expected.pending, 6, "six Part 2 tasks wait for self-assessment");
  assert.equal(expected.test, await page.evaluate((p) => window.__PHYSICS_TEST__.testScore(p), expected.primary));
  assert((await page.locator("[data-testid=exam-test-score]").innerText()).startsWith(String(expected.test)), "result heading shows the test score");
  await noOverflow("exam results");
  // self-assess Part 2 line 22 with full marks → primary +2
  await page.locator(".exam-table tr", { has: page.locator("td", { hasText: /^22$/ }) }).getByRole("button", { name: /Оценить/ }).click();
  await fillWizard(page);
  await page.getByRole("button", { name: "Сохранить оценку" }).click();
  await page.waitForFunction(() => window.__readState().exams.current.part2[22] === 2);
  const after = await page.evaluate(() => { const T = window.__PHYSICS_TEST__, st = window.__readState().exams; return T.examResult(st.current, new Map(T.questions.map((q) => [q.id, q]))); });
  assert.equal(after.primary, expected.primary + 2);
  assert.equal(after.pending, 5);
  const hist = await page.evaluate(() => window.__readState().exams.history[0]);
  assert.equal(hist.primary, after.primary, "history entry follows the re-assessment");
  // time-out finishes the variant automatically
  await page.getByRole("button", { name: "Новый вариант" }).click();
  await page.getByRole("button", { name: /Короткая тренировка/ }).click();
  await page.locator(".exam-running").waitFor();
  await page.evaluate(() => { const k = "physics-offline-v2:exams"; const e = JSON.parse(localStorage.getItem(k)); e.current.startedAt -= 91 * 60000; localStorage.setItem(k, JSON.stringify(e)); });
  await page.reload();
  await page.locator(".exam-results").waitFor({ timeout: 8000 });
  assert((await page.evaluate(() => window.__readState().exams.history.length)) === 2, "timeout recorded in history");
  assert.equal(errors.length, 0, "console errors: " + errors.join("\n"));
  await browser.close();
  console.log("QA EXAM PASS", JSON.stringify({ part1: expected.part1, primary: expected.primary, test: expected.test, after: after.primary }));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
