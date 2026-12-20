// Generated analogues: every visit gives new numbers, the app accepts exactly the computed answer.
const assert = require("assert");
const { open } = require("./qa-lib.cjs");
(async () => {
  const { browser, page, errors, go, noOverflow } = await open();
  await go("gen/1");
  await page.locator(".gen-practice").waitFor();
  const lines = await page.evaluate(() => [...new Set(window.__PHYSICS_TEST__.GENERATORS.map((g) => g.line))].sort((a, b) => a - b));
  assert(lines.length >= 14, "generators cover many lines: " + lines);
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    seen.add(await page.locator(".question-card").first().innerText());
    await page.getByRole("button", { name: /Новые числа/ }).click();
  }
  assert(seen.size >= 5, "statement changes on every «Новые числа»: " + seen.size);
  // answer checking: wrong answer rejected, computed answer accepted (for every generated line)
  for (const line of lines) {
    await go("gen/" + line);
    await page.locator(".gen-practice").waitFor();
    const answer = await page.evaluate(async () => {
      const tasks = window.__PHYSICS_TEST__; // the visible task is reproducible only from the DOM, so read it from the checker input contract
      return null;
    });
    // find the answer via a brute-force of the app's own generator: the displayed statement is regenerated from the seed,
    // so instead of reading the seed we try a wrong answer and then the right one obtained from the hint-free writeup
    await page.locator("#gen-answer").fill("987654");
    await page.getByRole("button", { name: /Проверить/ }).click();
    await page.locator(".feedback.error").waitFor();
    await page.getByRole("button", { name: "Показать решение" }).click();
    const writeup = await page.locator(".solution-writeup").innerText();
    const m = writeup.match(/Ответ:\s*([\d.,\-−]+)\s*\.?\s*$/m);
    assert(m, `line ${line}: the written solution ends with «Ответ: …»: ` + writeup.slice(-80));
    const val = m[1].replace(/[.,]$/, "");
    await page.locator("#gen-answer").fill(val);
    await page.getByRole("button", { name: /Проверить/ }).click();
    await page.locator(".feedback.ok").waitFor();
    // the check also counts in the progress
    const g = await page.evaluate((l) => window.__readState().generated?.[l], line);
    assert(g && g.tries >= 2 && g.solved >= 1, `line ${line}: generated stats ${JSON.stringify(g)}`);
    await noOverflow("gen/" + line);
  }
  assert.equal(errors.length, 0, "console errors: " + errors.join("\n"));
  await browser.close();
  console.log("QA GENERATED PASS", JSON.stringify({ lines: lines.length }));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
