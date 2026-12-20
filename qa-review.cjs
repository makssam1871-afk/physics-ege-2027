const { chromium } = require("playwright"),
  assert = require("assert"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
      executablePath: require("child_process")
        .execSync("command -v chromium")
        .toString()
        .trim(),
      args: ["--no-sandbox"],
    }),
    p = await b.newPage({ viewport: { width: 390, height: 844 } });
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:8765/#q/2479/main/practice");
  await p
    .getByRole("textbox", { name: "Черновик решения" })
    .fill(
      "Сначала учитываю равновесие поршня, затем определяю участки процесса.",
    );
  await p
    .getByRole("button", { name: "Сравнить с эталоном", exact: true })
    .click();
  assert(
    !(await p.evaluate(
      () => window.__readState().solved[2479],
    )),
  );
  await p.screenshot({
    path: __dirname + "/qa/v3-self-review.png",
    fullPage: true,
  });
  await p
    .getByRole("button", { name: "Отметить как сверенное", exact: true })
    .click();
  await p.getByText("Сверено самостоятельно", { exact: true }).waitFor();
  assert(
    await p.evaluate(
      () => window.__readState().solved[2479],
    ),
  );
  await p.reload();
  assert(
    await p.evaluate(
      () => window.__readState().solved[2479],
    ),
  );
  await p.screenshot({
    path: __dirname + "/qa/v3-self-review-saved.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    __dirname + "/qa/review-report.json",
    JSON.stringify(
      {
        passed: true,
        explicitManualReview: true,
        noAutomaticEssayClaim: true,
        completionPersists: true,
      },
      null,
      2,
    ),
  );
  await b.close();
  console.log("SELF REVIEW PASS");
  process.exit(0);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
