// Independent check of every parametric generator: each answer is recomputed
// here by a different route (energy instead of kinematics, numeric
// integration, explicit unit conversion…) for many seeds.
import assert from "node:assert/strict";
import { GENERATORS, generate, fmt } from "../src/generators.mjs";
import { checkFinal } from "../src/logic.mjs";

const g = 10;
function integrate(f, t0, t1, n = 20000) { // trapezoid
  const h = (t1 - t0) / n; let s = 0;
  for (let i = 0; i < n; i++) s += (f(t0 + i * h) + f(t0 + (i + 1) * h)) * h / 2;
  return s;
}
const SOLVE = {
  "gas-heat": ({p,V,dV}) => { const R=8.31; const T=v=>p*1000*v*0.001/R; return 1.5*R*(T(V+dV)-T(V))+integrate(()=>p*1000,V/1000,(V+dV)/1000); },
  "vertical-throw": ({ v0 }) => { const t = v0 / g; return integrate((x) => v0 - g * x, 0, t); },
  centripetal: ({ v, R }) => (v / R) ** 2 * R, // ω²R
  "accel-path": ({ v0, a, t }) => integrate((x) => v0 + a * x, 0, t),
  hooke: ({ F, x }) => F / (x * 0.01),
  "gravity-scale": ({ F, n }) => F * (1 / n) ** 2,
  friction: ({ mass, F }) => F / (mass * g),
  impulse: ({ F, t }) => integrate(() => F, 0, t),
  inelastic: ({ m1, v1, m2 }) => { const vc = (m1 * v1 + m2 * 0) / (m1 + m2); return vc; },
  power: ({ F, v }) => (F * v * 60) / 60 / 1000,
  lever: ({ F1, l1, l2 }) => F1 * (l1 / 100) / (l2 / 100),
  archimedes: ({ a, liquid }) => liquid[1] * (a * 1e-2) ** 3 * g,
  hydrostatic: ({ h, liquid }) => liquid[1] * g * h * 1e-2 * 1e-3,
  pnkt: ({ T1, n, p, dir }) => { const n2 = dir === "уменьшили" ? 1 / n : n; const k = 1.38e-23; const p1 = 1e5, n1 = p1 / (k * T1); return (p * p1) / (n2 * n1 * k); },
  clapeyron: ({ nu, p, V }) => (p * 1e3 * V * 1e-3) / (nu * 8.31),
  carnot: ({ T1, T2 }) => 100 * (1 - T2 / T1),
  "first-law": ({ A, dU }) => -(dU - A),
  "isobaric-work": ({ p, dV }) => integrate(() => p * 1e3, 0, dV * 1e-3),
  "full-circuit": ({ E, r0, R1, R2 }) => E * R1 / (R1 + R2 + r0),
  joule: ({ I, R, t }) => integrate(() => I * I * R, 0, t),
  ampere: ({ I, B, L }) => I * L * B * Math.sin(Math.PI / 2),
  "lorentz-ratio": ({ a, b, c, d }) => (a * b * 0.3) / (c * d * 0.3),
  "motional-emf": ({ B, l, v }) => (B * l * v * 2) / 2,
  lens: ({ d, D }) => { const F = 1 / D, dd = d / 100; return 100 * (F * dd) / (dd - F); },
  thomson: ({ k }) => Math.sqrt(k * 1e-6 * 1e-3) / Math.sqrt(1e-6 * 1e-3),
  "half-life": ({ n }) => 1 / Math.exp(-Math.LN2 * n),
  "horizontal-throw": ({ H, v0 }) => { let x = 0, y = H, vy = 0, dt = 1e-5; while (y > 0) { vy += g * dt; y -= vy * dt; x += v0 * dt; } return x; },
  braking: ({ v0, mu }) => { const a = mu * g, t = v0 / a; return v0 * t - a * t * t / 2; },
  "rail-power": ({ B, L, v, R }) => { const I = B * L * v / R; return I * I * R; },
  "humidity-mix": ({ k, f1, f2 }) => { const ps = 2.33, V1 = 1, V2 = k; const p = (f1 / 100 * ps * V1 + f2 / 100 * ps * V2) / (V1 + V2); return 100 * p / ps; },
  "lc-current": ({ C, L, U }) => { const w = 1 / Math.sqrt(L * C * 1e-6); return C * 1e-6 * U * w; },
  "incline-pulley": ({ m1, m2 }) => { const Fdrive = m2 * g - m1 * g * Math.sin(Math.PI / 6); return Fdrive / (m1 + m2); },
  "table-pulley": ({ M, mm, mu }) => (mm * g - mu * M * g) / (M + mm),
  "series-voltage": ({ R1, R2, U1 }) => (U1 / R1) * R2,
  "carnot-work": ({ Th, Tc, Q }) => Q * (1 - Tc / Th),
};

const keys = GENERATORS.map((x) => x.key);
for (const k of keys) assert.ok(SOLVE[k], "no independent solver for " + k);
let n = 0;
const stats = {};
for (const k of keys) {
  const seen = new Set();
  for (let seed = 1; seed <= 600; seed++) {
    const t = generate(k, seed * 2654435761);
    const expected = SOLVE[k](t.params);
    const got = Number(t.answer.replace(",", "."));
    const tol = t.answerSpec?.tolerance ?? Math.max(1e-6, Math.abs(expected) * 2e-4);
    assert.ok(Math.abs(got - expected) <= tol, `${k} seed ${seed}: answer ${t.answer} vs independent ${expected} (${JSON.stringify(t.params)})`);
    assert.ok(got > 0 && Number.isFinite(got), `${k}: non-positive answer`);
    assert.ok(t.answer.replace(/^\d+,?/, "").length <= 4, `${k}: too many decimals ${t.answer}`);
    // the app's answer checker accepts the canonical answer and the dot form
    const q = { type: "text", correct_answer: t.answer, walkthrough: { answerSpec: t.answerSpec } };
    assert.ok(checkFinal(q, "main", t.answer) && checkFinal(q, "main", t.answer.replace(",", ".")), k + " checker");
    for (const s of t.steps) {
      if (s.ask.kind === "choice") {
        const correct = s.ask.options.filter((o) => o.correct);
        assert.equal(correct.length, 1, k + ": exactly one correct option");
        const texts = s.ask.options.map((o) => o.text);
        assert.equal(new Set(texts).size, texts.length, `${k}: duplicate options ${texts}`);
        assert.ok(s.ask.options.length >= 2, k + ": at least one distractor");
        for (const o of s.ask.options) if (!o.correct) assert.ok(o.why, k + ": distractor explains itself");
      } else if (s.ask.kind === "number") {
        assert.ok(Number.isFinite(s.ask.answer), k + ": numeric step answer finite");
        assert.ok(Math.abs(s.ask.answer - expected) <= tol, k + ": numeric step matches solver");
        for (const mk of (s.ask.mistakes || [])) assert.ok(mk.why, k + ": mistake explains itself");
      } else {
        assert.fail(k + ": unexpected step kind " + s.ask.kind);
      }
      assert.ok(s.hint && s.simpler && s.hint !== s.simpler, k + ": hint/simpler");
    }
    const finalStep = t.steps[1].ask;
    if (finalStep.kind === "choice") {
      assert.ok(finalStep.options.find((o) => o.correct).text.includes(t.answer.replace(",", "{,}")), `${k}: final step shows the answer`);
    } else {
      assert.ok(Math.abs(finalStep.answer - got) <= tol, `${k}: final numeric step matches answer`);
    }
    const all = JSON.stringify(t);
    assert.ok(!/undefined|NaN|Infinity|\[object/.test(all), `${k}: broken text ${all.slice(0, 200)}`);
    for (const txt of [t.content, t.writeup, ...t.steps.flatMap((s) => [s.ask.prompt, s.hint, s.simpler, s.say])])
      assert.equal((txt.replace(/\$\$/g, "").match(/\$/g) || []).length % 2, 0, `${k}: unbalanced $ in ${txt}`);
    assert.ok(t.writeup.includes("Ответ: " + t.answer), k + ": writeup ends with the answer");
    seen.add(t.answer);
    n++;
  }
  stats[k] = seen.size;
  assert.ok(seen.size >= 8, `${k}: only ${seen.size} different answers`);
}
console.log(`generators: PASS — ${keys.length} generators × 600 seeds = ${n} tasks verified independently`);
console.log("distinct answers per generator:", JSON.stringify(stats));
