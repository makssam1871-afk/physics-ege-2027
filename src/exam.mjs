// Exam rules of KIM EGE physics 2027 (demo.pdf p. 18, "Система оценивания"):
//  * lines 1–4, 7, 8, 11–13, 16, 19, 20 — 1 point (line 20: order of digits not important);
//  * lines 6, 10, 15, 17 — 2 points, 1 point if exactly one position is wrong;
//  * lines 5, 9, 14, 18 — 2 points, 1 point if one symbol is wrong / extra / missing;
//  * lines 21–26 — expert criteria (see selfcheck.mjs), max 3,2,2,3,3,4.
// Max primary score 45.
import { checkFinal, numeric } from "./logic.mjs";

export const MAX_BY_LINE = {
  1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 2, 7: 1, 8: 1, 9: 2, 10: 2, 11: 1, 12: 1, 13: 1,
  14: 2, 15: 2, 16: 1, 17: 2, 18: 2, 19: 1, 20: 1, 21: 3, 22: 2, 23: 2, 24: 3, 25: 3, 26: 4,
};
export const MAX_PRIMARY = Object.values(MAX_BY_LINE).reduce((a, b) => a + b, 0); // 45
export const EXAM_MINUTES = 235; // 3 ч 55 мин
export const MIN_TEST_SCORE = 36;
export const SCALE_NOTE = "Шкала перевода 2026.";

// Primary → test score. Official 45-point EGE physics scale (2026; unchanged from 2025).
export const SCALE = [0, 5, 9, 14, 18, 23, 27, 32, 36, 39, 41, 43, 44, 46, 48, 49, 51, 53, 54, 56, 58, 59,
  61, 62, 64, 65, 67, 68, 70, 71, 73, 74, 76, 77, 79, 80, 82, 84, 86, 88, 90, 92, 94, 96, 98, 100];
export function testScore(primary) {
  const p = Math.max(0, Math.min(MAX_PRIMARY, Math.round(primary)));
  return SCALE[p];
}

const digits = (v) => String(v ?? "").replace(/[^\d]/g, "");

// Score of a part-1 answer. expected: canonical answer string; spec: answerSpec.
export function scorePart1(line, given, expected, spec) {
  const g = String(given ?? "").trim();
  if (!g) return 0;
  line = Number(line);
  if ([5,6,9,10,14,15,17,18,20].includes(line) &&
      (!/^[\d\s,.;:]+$/.test(g) || !digits(g))) return 0;
  if ([6, 10, 15, 17].includes(line)) {
    const a = digits(g), b = digits(expected);
    if (a === b) return 2;
    if (a.length !== b.length) return 0;
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    return diff === 1 ? 1 : 0;
  }
  if ([5, 9, 14, 18].includes(line)) {
    const a = digits(g), b = digits(expected);
    if (new Set(a).size !== a.length) return 0; // repeated digit is not a valid answer
    const A = new Set(a), B = new Set(b);
    const extra = [...A].filter((x) => !B.has(x)).length;
    const missing = [...B].filter((x) => !A.has(x)).length;
    if (!extra && !missing) return 2;
    if (extra + missing === 1 || (extra === 1 && missing === 1)) return 1;
    return 0;
  }
  if (line === 20) {
    const a = digits(g), b = digits(expected);
    return a.length === b.length && [...a].sort().join("") === [...b].sort().join("") ? 1 : 0;
  }
  const q = { type: "text", correct_answer: String(expected), walkthrough: { answerSpec: spec } };
  return checkFinal(q, "main", g) ? 1 : 0;
}

// Composition of a variant: one task per line. Pools are built by the app:
// bank tasks (main and twin) and, for calculation lines, generated ones.
export function composeVariant(pools, seed) {
  let a = seed >>> 0 || 1;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const tasks = [];
  for (let line = 1; line <= 26; line++) {
    const pool = pools[line] || [];
    if (!pool.length) throw Error("Нет заданий для линии " + line);
    tasks.push({ line, ...pool[Math.floor(rnd() * pool.length)] });
  }
  return tasks;
}

export function summarize(lines) {
  // lines: [{line, points}] (points may be null for not yet assessed part 2)
  let p1 = 0, p2 = 0, pending = 0;
  for (const x of lines) {
    if (x.points == null) { pending++; continue; }
    if (x.line <= 20) p1 += x.points;
    else p2 += x.points;
  }
  const primary = p1 + p2;
  return { part1: p1, part2: p2, primary, test: testScore(primary), pending, passed: testScore(primary) >= MIN_TEST_SCORE };
}
export { numeric };
