import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { checkAsk, checkFinal } from "../src/logic.mjs";
import { composeVariant, scorePart1, testScore, MAX_PRIMARY } from "../src/exam.mjs";
import { GENERATED_LINES, generatorsFor, forExam2027 } from "../src/generators.mjs";
import { questions as scQuestions, score as scScore } from "../src/selfcheck.mjs";

const qs = JSON.parse(fs.readFileSync(new URL("../source-data/questions.json", import.meta.url), "utf8"));
const csv = fs.readFileSync(new URL("../docs/SOURCES_2027.csv", import.meta.url), "utf8").trim().split(/\r?\n/);

test("Банк 2027.2: 0 неподтверждённых карточек, все URL и реестр SOURCES_2027.csv сходятся", () => {
  assert.equal(qs.length, 59, "59 main cards");
  assert.equal(csv.length - 1, 118, "CSV rows match 59 main + 59 twin");
  const mainKinds = {};
  const stepKinds = { choice: 0, number: 0, digits: 0 };
  for (const q of qs) {
    assert.ok(["fipi_demo_2027", "fipi_demo_2025", "sdamgia"].includes(q.source.kind), `bad kind ${q.id}`);
    mainKinds[q.source.kind] = (mainKinds[q.source.kind] || 0) + 1;
    assert.ok(q.source.url.startsWith("https://doc.fipi.ru/") || q.source.url.startsWith("https://phys-ege.sdamgia.ru/problem?id="));
    const tw = q.walkthrough.twin;
    assert.equal(tw.source.kind, "sdamgia", `twin source on ${q.id}`);
    assert.ok(tw.source.url.startsWith("https://phys-ege.sdamgia.ru/problem?id="));
    assert.ok(checkFinal(q, "main", q.correct_answer), `checkFinal main ${q.id}`);
    assert.ok(checkFinal(q, "twin", tw.answer), `checkFinal twin ${q.id}`);
    for (const [side, wt] of [["main", q.walkthrough], ["twin", tw]]) {
      for (const s of wt.steps) {
        stepKinds[s.ask.kind] = (stepKinds[s.ask.kind] || 0) + 1;
        const right = s.ask.kind === "choice" ? s.ask.options.findIndex((o) => o.correct) : s.ask.answer;
        assert.ok(checkAsk(s.ask, right), `checkAsk ${q.id}/${side}`);
        for (const txt of [s.ask.prompt, s.say, s.hint, s.simpler]) {
          assert.equal((String(txt).replace(/\$\$/g, "").match(/\$/g) || []).length % 2, 0, `unbalanced $ in ${q.id}/${side}`);
        }
      }
      assert.equal((String(wt.content).replace(/\$\$/g, "").match(/\$/g) || []).length % 2, 0, `unbalanced $ content ${q.id}/${side}`);
      assert.equal((String(wt.writeup).replace(/\$\$/g, "").match(/\$/g) || []).length % 2, 0, `unbalanced $ writeup ${q.id}/${side}`);
    }
  }
  assert.equal(mainKinds.fipi_demo_2027, 28);
  assert.equal(mainKinds.fipi_demo_2025, 20);
  assert.equal(mainKinds.sdamgia, 11);
  assert.ok(stepKinds.choice > 50 && stepKinds.number > 50 && stepKinds.digits >= 20, JSON.stringify(stepKinds));
});

test("ФИПИ 2027 демо (с. 18–40): эталонные ответы всех 20 заданий части 1 и 8 вариантов части 2", () => {
  const expected27 = {
    2701: "-5", 2702: "16", 2703: "20", 2704: "6", 2705: "124",
    2706: "32", 2707: "3", 2708: "240", 2709: "13", 2710: "32",
    2711: "1,6", 2712: "2", 2713: "50", 2714: "245", 2715: "31",
    2716: "0,2", 2717: "21", 2718: "35", 2719: "0,40,1", 2720: "24",
    2722: "790", 2723: "0,25", 2724: "60", 2725: "0,1", 27262: "72", 27263: "0,2",
  };
  for (const [id, ans] of Object.entries(expected27)) {
    const q = qs.find((x) => x.id === Number(id));
    assert.ok(q, `missing ${id}`);
    assert.equal(q.correct_answer, ans, `answer mismatch on ${id}`);
    assert.ok(q.source.pdf_page, `missing pdf_page on ${id}`);
  }
});

test("План ЕГЭ 2027: 500 вариантов без архива 2025, тонкие линии L11/L14/L21/L23/L26 усилены", () => {
  const pools = {};
  for (const q of qs) {
    if (q.source.examEligible === false) continue;
    (pools[q.task_number] ||= []).push({ src: "bank", id: q.id, variant: "main" });
    if (q.walkthrough.twin.source.examEligible !== false)
      pools[q.task_number].push({ src: "bank", id: q.id, variant: "twin" });
  }
  for (const l of [11, 14, 21, 23, 26]) assert.ok(pools[l].length >= 6, `line ${l} thin: ${pools[l].length}`);
  for (const line of GENERATED_LINES) {
    for (const g of generatorsFor(line)) if (forExam2027(g)) pools[line].push({ src: "gen", key: g.key, seed: 42 });
  }
  assert.ok(pools[11].some((x) => x.key === "series-voltage"));
  assert.ok(pools[23].some((x) => x.key === "carnot-work"));
  for (let s = 1; s <= 500; s++) {
    const v = composeVariant(pools, s * 9973);
    assert.equal(v.length, 26);
    assert.ok(!v.some((t) => t.id === 2171 || t.id === 1062), "archived 2025 card leaked into 2027 exam");
  }
  assert.equal(MAX_PRIMARY, 45);
  assert.equal(testScore(45), 100);
  // Minus rejected on digit lines
  assert.equal(scorePart1(5, "-124", "124"), 0);
  assert.equal(scorePart1(20, "-24", "24"), 0);
  assert.equal(scorePart1(1, "-5", "-5"), 1);
});

test("Критерии 2027: рисунок обязателен на 2722 и 2725, безразмерный ответ на 2723", () => {
  const q2722 = qs.find((x) => x.id === 2722);
  const q2723 = qs.find((x) => x.id === 2723);
  const q2725 = qs.find((x) => x.id === 2725);
  assert.ok(scQuestions(22, q2722.walkthrough.selfcheck).some((q) => q.id === "drawing"));
  assert.ok(scQuestions(25, q2725.walkthrough.selfcheck).some((q) => q.id === "drawing"));
  const full22 = Object.fromEntries(scQuestions(22, q2722.walkthrough.selfcheck).map((q) => [q.id, q.options[0][0]]));
  assert.equal(scScore(22, q2722.walkthrough.selfcheck, full22).score, 2);
  assert.equal(scScore(22, q2722.walkthrough.selfcheck, { ...full22, drawing: "missing" }).score, 1);
  const ansQ23 = scQuestions(23, q2723.walkthrough.selfcheck).find((q) => q.id === "answer");
  assert.equal(ansQ23.options.length, 2, "dimensionless omits nounits option");
});
