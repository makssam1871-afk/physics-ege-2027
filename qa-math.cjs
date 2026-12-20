const fs = require("fs"),
  assert = require("node:assert/strict"),
  path = require("path"),
  { chromium } = require("playwright");
require("esbuild").buildSync({
  entryPoints: [path.join(__dirname, "src/math.jsx")],
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  outfile: path.join(__dirname, ".qa-tmp", "math-render-v44.cjs"),
});
const { html } = require(path.join(__dirname, ".qa-tmp", "math-render-v44.cjs"));
(async () => {
  const { plainMath } = await import("./src/math-text.mjs");
  assert.equal(
    plainMath("F_A=\\rho_{\\mathrm{среды}}gV_{\\mathrm{погр}}"),
    "F_A=ρ_средыgV_погр",
  );
  assert.equal(plainMath("\\frac{mv^2}{2}"), "(mv^2)/(2)");
  assert.equal(plainMath("\\sqrt{a_x^2+a_y^2}"), "√(a_x^2+a_y^2)");
  let formulas = 0,
    strings = 0;
  function audit(v) {
    if (Array.isArray(v)) return v.forEach(audit);
    if (v && typeof v === "object") return Object.values(v).forEach(audit);
    if (typeof v !== "string" || !v.includes("$")) return;
    const out = html(v);
    assert(!out.includes("katex-error"), v.slice(0, 150));
    assert(!out.includes("katex-mathml"));
    const n = (out.match(/class="math-formula /g) || []).length;
    assert.equal((out.match(/role="math"/g) || []).length, n);
    formulas += n;
    strings++;
  }
  for (const file of fs
    .readdirSync("source-data")
    .filter((f) => f.endsWith(".json")))
    audit(JSON.parse(fs.readFileSync("source-data/" + file, "utf8")));
  assert(!html("<img src=x onerror=alert(1)> $x$").includes("<img"));
  assert(
    !html("$\\href{javascript:alert(1)}{x}$").includes('href="javascript:'),
  );
  const b = await chromium.launch({
      executablePath: require("child_process")
        .execSync("command -v chromium")
        .toString()
        .trim(),
      args: ["--no-sandbox"],
    }),
    ctx = await b.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ["clipboard-read", "clipboard-write"],
    }),
    p = await ctx.newPage(),
    errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("requestfailed", (r) => requests.push(r.url()));
  await p.goto("http://127.0.0.1:8765/#recipes");
  const recipes = JSON.parse(
    fs.readFileSync("source-data/recipes.json", "utf8"),
  );
  let displays = 0,
    scrolling = 0;
  async function layout(label) {
    await p.evaluate(() => document.fonts.ready);
    const problem = await p.evaluate(() => {
      const reasons = [];
      if (document.documentElement.scrollWidth > innerWidth + 1)
        reasons.push("page overflow");
      for (const e of document.querySelectorAll(".math-formula")) {
        if (!e.getAttribute("aria-label"))
          reasons.push("missing accessible label");
        if (e.querySelector(".katex-mathml")) reasons.push("duplicate tree");
        if (
          e.classList.contains("math-inline") &&
          new Set(
            [...e.querySelector(".katex-html").getClientRects()].map((r) =>
              Math.round(r.top / 4),
            ),
          ).size > 1
        )
          reasons.push("split inline formula");
        const prose = e.closest(".prose");
        if (
          prose &&
          prose.scrollWidth > prose.clientWidth + 1 &&
          getComputedStyle(prose).overflowX !== "auto"
        )
          reasons.push("long formula cannot scroll");
      }
      return reasons;
    });
    assert.deepEqual(problem, [], label);
    displays++;
  }
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const r of recipes) {
      await p
        .getByRole("button", {
          name: new RegExp(r.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        })
        .click();
      await layout("recipe " + r.key + " " + width);
      await p
        .getByRole("button", {
          name: new RegExp(r.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        })
        .click();
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: /Вытесненная среда и плавание/ }).click();
  const paragraph = p.locator(".recipe-body li").first().locator(".prose");
  await paragraph.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await p.keyboard.press("Control+C");
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  assert.equal(copied, "Основное соотношение: F_A=ρ_средыgV_погр");
  const formula = paragraph.locator(".math-formula");
  await formula.evaluate((el) => {
    const leaf = el.querySelector(".mord");
    const r = document.createRange();
    r.selectNodeContents(leaf);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await p.keyboard.press("Control+C");
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    "F_A=ρ_средыgV_погр",
  );
  await p.evaluate(() => getSelection().removeAllRanges());
  await p.locator(".recipe-body").screenshot({ path: "qa/v44-archimedes.png" });
  const routes = [
    "q/1001/main/guided",
    "q/1026/main/guided",
    "q/2479/main/practice",
    "lab/pendulum",
    "lab/lens",
    "lab/power-bench",
    "lab/buoyancy-bench",
    "lab/first-law",
    "lab/circuit",
    "lab/units",
  ];
  for (const route of routes) {
    await p.goto("http://127.0.0.1:8765/#" + route);
    await p.locator("main").waitFor();
    await layout(route);
    if (route === "q/1001/main/guided") {
      await p.getByRole("button", { name: "Подсказка", exact: true }).click();
      await layout("guided hint");
      await p
        .getByRole("button", { name: "Объяснить проще", exact: true })
        .click();
      await layout("guided simpler");
      await p.getByRole("button", { name: "Справочник", exact: true }).click();
      await p.getByRole("dialog").waitFor();
      await layout("question reference dialog");
      await p
        .getByRole("dialog")
        .screenshot({ path: "qa/v44-reference-dialog.png" });
      await p.getByRole("button", { name: "Закрыть", exact: true }).click();
    }
    if (route === "q/1001/main/guided")
      await p.screenshot({ path: "qa/v44-walkthrough.png", fullPage: true });
    if (route === "lab/lens")
      await p.screenshot({ path: "qa/v44-lens.png", fullPage: true });
  }
  const fixture = html(
    "Формула в строке: $F_A=\\rho_{\\mathrm{среды}}gV_{\\mathrm{погр}}$ — одно выражение.\n\n$$\\frac{m v^2}{2}=\\frac{p^2}{2m},\\quad F=ma,\\quad E=mc^2,\\quad " +
      Array.from({ length: 48 }, (_, i) => "a_{" + i + "}").join("+") +
      "$$\n\nДроби и индексы: $v=\\frac{\\Delta x}{\\Delta t},\\quad a=\\sqrt{a_x^2+a_y^2}$",
  );
  await p.evaluate((markup) => {
    document.querySelector("main").innerHTML =
      '<section class="card" style="padding:20px;max-width:100%"><div class="prose">' +
      markup +
      "</div></section>";
  }, fixture);
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 844 });
    await layout("long fixture " + width);
    const over = p.locator("main>.card>.prose .math-formula.math-block").first();
    assert(
      await over.evaluate((e) => e.scrollWidth > e.clientWidth),
      "Long formula should scroll",
    );
    await over.evaluate((e) => (e.scrollLeft = e.scrollWidth));
    assert(await over.evaluate((e) => e.scrollLeft > 0));
    scrolling++;
    await over.evaluate((e) => (e.scrollLeft = 0));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "qa/v44-long-formulas.png", fullPage: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  fs.writeFileSync(
    "qa/math-layout-report.json",
    JSON.stringify(
      {
        passed: true,
        version: require("./package.json").version,
        formulaOccurrences: formulas,
        sourceStrings: strings,
        referenceCards: recipes.length,
        referenceWidths: [320, 390, 768, 1440],
        layoutStates: displays,
        longFormulaScrollWidths: scrolling,
        archimedesClipboard: copied,
        partialFormulaCopiedAtomically: true,
        oneVisualTree: true,
        accessibleLabels: true,
        errors,
        failedRequests: requests,
        nativeAndroidRuntimeTested: false,
      },
      null,
      2,
    ),
  );
  await b.close();
  console.log("MATH QA PASS", formulas, displays);
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
