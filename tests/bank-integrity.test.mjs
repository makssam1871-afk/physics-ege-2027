// Structural + "exactly one correct answer" checks over the whole bank (main tasks and twins).
import assert from "node:assert/strict";
import fs from "node:fs";
const Q = JSON.parse(fs.readFileSync(new URL("../source-data/questions.json", import.meta.url)));
const norm = (s) => String(s).replace(/\s+/g, "");
const digits = (s) => String(s).replace(/\D/g, "");
let n = 0;
for (const q of Q) {
  const tw = q.walkthrough.twin;
  for (const [variant, ans, content, steps] of [["main", q.correct_answer, q.content, q.walkthrough.steps], ["twin", tw.answer, tw.content, tw.steps]]) {
    const tag = `#${q.id} ${variant} (line ${q.task_number})`;
    assert.ok(content && content.length > 20, tag + ": empty statement");
    assert.ok(String(ans).trim(), tag + ": empty answer");
    assert.ok(!/\?\s*[Вв] СИ|80 кПа\?|черновик|TODO|undefined|NaN/.test(content + JSON.stringify(steps)), tag + ": draft artefacts in text");
    for (const s of steps) {
      if (s.ask.kind === "choice") {
        const right = s.ask.options.filter((o) => o.correct);
        assert.equal(right.length, 1, tag + ": exactly one correct option in a step");
        const t = s.ask.options.map((o) => o.text);
        assert.equal(new Set(t).size, t.length, tag + ": duplicated options");
      } else if (s.ask.kind === "number") {
        assert.ok(Number.isFinite(s.ask.answer), tag + ": numeric step must have finite answer");
      } else if (s.ask.kind === "digits") {
        assert.ok(/\d/.test(String(s.ask.answer)), tag + ": digits step must contain digits");
      } else {
        assert.fail(tag + ": unknown step kind " + s.ask.kind);
      }
    }
    if ([5, 9, 14, 18].includes(q.task_number)) {
      const d = digits(ans);
      assert.ok(/^[1-5]{1,5}$/.test(d) && new Set(d).size === d.length && [...d].join("") === [...d].sort().join(""), `${tag}: answer ${ans} must be distinct ascending digits 1–5`);
      assert.ok(d.length >= 1, tag);
      // every statement 1..5 must be present in the text
      for (const k of "12345") assert.ok(new RegExp(`(^|\\n)\\s*${k}[.)]`).test(content), `${tag}: statement ${k} missing`);
    }
    n++;
  }
}
// ---- Part 2: every variant (main + twin) has a self-check spec with laws, so the wizard is shown
for (const q of Q.filter((x) => x.task_number >= 21)) {
  for (const [variant, sc] of [["main", q.walkthrough.selfcheck], ["twin", q.walkthrough.twin.selfcheck]]) {
    const tag = `#${q.id} ${variant} (line ${q.task_number})`;
    assert.ok(sc && Array.isArray(sc.laws) && sc.laws.length >= 1, tag + ": selfcheck.laws missing");
    assert.ok(sc.laws.every((l) => typeof l === "string" && l.trim().length > 3), tag + ": empty law text");
    if (q.task_number === 26) assert.ok(Array.isArray(sc.justification) && sc.justification.length >= 1, tag + ": line 26 needs justification items");
  }
}
// ---- line 20: exactly one admissible pair (investigated factor differs, everything else equal)
function rows(content) {
  const t = content.split("\n").filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/\$/g, "")));
  if (t.length) return t.map((r) => ({ id: r[0], vals: r.slice(1).map(norm) }));
  return content.split("\n").filter((l) => /^\d\)\s/.test(l)).map((l) => {
    const m = l.match(/^(\d)\)\s*(.*)$/);
    const parts = m[2].replace(/,?\s*(длина|масса|объём|температура|сечение)\s*/g, "|").split("|").map((x) => norm(x.replace(/[,]\s*$/, "")));
    return { id: m[1], vals: parts };
  });
}
// which column is the investigated factor (index into vals) for tabular line-20 tasks
const FACTOR = { "1051:main": 0 };
for (const q of Q.filter((x) => x.task_number === 20)) {
  for (const variant of ["main", "twin"]) {
    const content = variant === "main" ? q.content : q.walkthrough.twin.content;
    const ans = digits(variant === "main" ? q.correct_answer : q.walkthrough.twin.answer);
    assert.ok(/^[1-5]{2}$/.test(ans) && ans[0] !== ans[1], `#${q.id} ${variant}: line 20 answer must be 2 distinct digits 1-5`);
    const f = FACTOR[`${q.id}:${variant}`];
    if (f === undefined) continue; // SVG circuits (2720) & equipment pick (9323/9750) checked in bank-2027.test.mjs
    const R = rows(content);
    assert.equal(R.length, 5, `#${q.id} ${variant}: expected 5 objects, parsed ${R.length}`);
    const pairs = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const a = R[i].vals, b = R[j].vals;
      if (a.length !== b.length) continue;
      const diff = a.map((v, k) => (v !== b[k] ? k : -1)).filter((k) => k >= 0);
      if (diff.length === 1 && diff[0] === f) pairs.push(R[i].id + R[j].id);
    }
    assert.deepEqual(pairs, [ans], `#${q.id} ${variant}: admissible pairs ${JSON.stringify(pairs)} vs answer ${ans}`);
  }
}
console.log(`bank integrity: PASS — ${n} variants; line 5/9/14/18 answers well-formed, line 20 checked`);
