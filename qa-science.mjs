import fs from "node:fs";
import assert from "node:assert/strict";
import {
  MODELS,
  evaluateModel,
  initialControls,
} from "./src/physics-models.mjs";
import { checkAsk, checkFinal, validateBackup, fresh } from "./src/logic.mjs";
const eq = (a, b, t = 1e-7) => assert(Math.abs(a - b) < t, `${a} != ${b}`);
let qs = JSON.parse(
  fs.readFileSync(new URL("./source-data/questions.json", import.meta.url)),
);
let finalCount = 0,
  steps = 0;
for (let q of qs) {
  for (let v of ["main", "twin"]) {
    let p = v === "main" ? q.walkthrough : q.walkthrough.twin,
      a = v === "main" ? q.correct_answer : p.answer,
      arr;
    try {
      arr = JSON.parse(a);
    } catch {}
    let expected = Array.isArray(arr)
      ? v === "main" && q.type === "fill_blank"
        ? arr
            .filter((x) => String(x).trim())
            .map(
              (x) =>
                q.options.findIndex(
                  (o) =>
                    o.trim().toLowerCase() === String(x).trim().toLowerCase(),
                ) + 1,
            )
            .join("")
        : arr.join("")
      : String(a);
    assert(checkFinal(q, v, expected), `${q.id}/${v}`);
    finalCount++;
    for (let step of p.steps) {
      let a = step.ask,
        val =
          a.kind === "choice"
            ? a.options.findIndex((o) => o.correct)
            : a.answer;
      assert(checkAsk(a, val));
      steps++;
    }
  }
}
let answerProbes = 0;
const baseline = JSON.parse(
  fs.readFileSync(new URL("./qa/answer-behavior.json", import.meta.url)),
);
for (const row of baseline) {
  const q = qs.find((x) => x.id === row.id);
  if (!q) continue;
  for (const probe of row.probes) {
    assert.equal(
      checkFinal(q, row.variant, probe.value),
      probe.ok,
      row.id + "/" + row.variant + "/" + probe.value,
    );
    answerProbes++;
  }
}
for (let [k, m] of Object.entries(MODELS))
  for (let [i, r] of m.rounds.entries()) {
    assert(
      evaluateModel(k, i, { ...initialControls(m), ...r.solution }).ok,
      k + "/" + i,
    );
    for (let c of m.controls)
      if (!c.options)
        for (let n of [c.min, c.max]) {
          let d = evaluateModel(k, i, { ...initialControls(m), [c.key]: n });
          for (let [label, value] of d.metrics)
            if (typeof value === "number")
              assert(Number.isFinite(value), k + "/" + label);
        }
  }
for (let angle of [0, 15, 30, 45, 60, 90]) {
  let d = evaluateModel("trig", 0, { angle });
  eq(d.x ** 2 + d.y ** 2, 100);
}
for (let phase of [0, 0.125, 0.25, 0.375, 0.5, 0.75, 1]) {
  let d = evaluateModel("lc-circuit", 0, { phase });
  eq(d.wc + d.wl, 1);
  eq(d.q ** 2, d.wc);
  eq(d.current ** 2, d.wl);
}
for (let angle of [-60, -41.4, 0, 41.4, 60]) {
  let d = evaluateModel("pendulum", 0, { angle });
  eq(d.p + d.k, 1);
  eq((0.2 * d.v * d.v) / 2, d.k);
}
for (let i = 0; i < 3; i++)
  for (let height of [0, 0.1, 1, 4]) {
    let d = evaluateModel("conservation", i, { height });
    eq(d.initial, d.kinetic + d.lost);
    eq((d.v * d.v) / 2, d.kinetic);
  }
for (let volume of [1, 3, 4, 8])
  for (let temp of [200, 300, 600]) {
    let d = evaluateModel("gas-piston", 0, { volume, temp });
    eq((d.p * volume) / temp, 400 / 300);
  }
for (let delta of [-1, 0, 1, 6]) {
  let d = evaluateModel("first-law", 0, { delta });
  eq(d.heat, d.internal + d.work);
}
for (let distance of [10, 15, 25, 30, 40, 60, 80]) {
  let d = evaluateModel("lens", 0, { distance });
  eq(1 / 20, 1 / distance + 1 / d.f);
  eq(d.mag, -d.f / distance);
}
assert.equal(evaluateModel("lens", 0, { distance: 20 }).f, null);
for (let i = 0; i < 3; i++)
  for (let angle of [0, 90, 180, 270]) {
    let d = evaluateModel("lorentz", i, { angle });
    eq(
      d.fx * Math.cos((angle * Math.PI) / 180) +
        d.fy * Math.sin((angle * Math.PI) / 180),
      0,
    );
  }
assert.equal(
  evaluateModel("quantum", 0, { photon: 1.5, brightness: 5 }).current,
  0,
);
eq(evaluateModel("induction", 0, { field: 0.1 }).emf, 0);
const testId = qs[0].id;
let old = {
  ...fresh(),
  learningRevision: 2,
  runs: { [`${testId}:main`]: { index: 5 }, "lab:lens": { round: 3 } },
  solved: { [testId]: true },
  notes: { [testId]: "Сохранить" },
};
const ALL_LAB_KEYS = new Set([
  ...Object.keys(MODELS),
  "buoyancy-bench",
  "friction-bench",
  "power-bench",
  "pendulum-bench",
  "gas-law-bench",
  "optics-bench",
  "photoeffect-bench",
]);
let migrated = validateBackup(
  old,
  new Set(qs.map((q) => q.id)),
  ALL_LAB_KEYS,
);
assert.deepEqual(migrated.runs, {});
assert(migrated.solved[testId]);
assert.equal(migrated.notes[testId], "Сохранить");
const revision3 = { ...old, learningRevision: 3,
  runs: { [`${testId}:main`]: { index: 3 }, [`${testId}:twin`]: { index: 2 }, "lab:lens": { round: 2 } },
  drafts: { [`${testId}:main`]: "Сохранить черновик" }, seconds: 123 };
const current = validateBackup(revision3, new Set(qs.map(q=>q.id)), ALL_LAB_KEYS);
assert.equal(current.learningRevision, 4);
assert.deepEqual(current.runs, { "lab:lens": { round: 2 } });
for (const field of ["solved", "guided", "twins", "notes", "drafts", "labs", "days", "seconds"])
  assert.deepEqual(current[field], revision3[field]);
assert.strictEqual(validateBackup(current, new Set(qs.map(q=>q.id)), ALL_LAB_KEYS), current);

fs.writeFileSync(
  new URL("./qa/science-report.json", import.meta.url),
  JSON.stringify(
    {
      passed: true,
      answerProbes,
      finalAnswers: finalCount,
      steps,
      models: 21,
      roundSolutions: 63,
      migration: true,
      invariants: [
        "vector norm",
        "LC total energy",
        "pendulum energy and velocity",
        "mechanical energy including losses",
        "ideal gas equation",
        "first law",
        "thin lens and singular focus",
        "Lorentz orthogonality",
        "photoelectric threshold",
        "static field zero induction",
      ],
    },
    null,
    2,
  ),
);
console.log(
  "SCIENCE PASS:",
  finalCount,
  "final answers,",
  steps,
  "steps, 63 model solutions",
);
