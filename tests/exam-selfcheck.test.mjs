import assert from "node:assert/strict";
import { scorePart1, testScore, MAX_PRIMARY, SCALE, summarize, composeVariant } from "../src/exam.mjs";
import { score, questions, complete } from "../src/selfcheck.mjs";

assert.equal(MAX_PRIMARY, 45);
assert.equal(SCALE.length, 46);
assert.equal(testScore(45), 100); assert.equal(testScore(8), 36); assert.equal(testScore(0), 0); assert.equal(testScore(30), 73);
for (let i = 1; i < SCALE.length; i++) assert.ok(SCALE[i] > SCALE[i - 1], "scale is monotonic");
// part 1 rules (FIPI 2025 demo)
assert.equal(scorePart1(1, "90", "90"), 1);
assert.equal(scorePart1(2, "0.4", "0,4"), 1);
assert.equal(scorePart1(2, "0,5", "0,4"), 0);
assert.equal(scorePart1(6, "21", "21"), 2);
assert.equal(scorePart1(6, "23", "21"), 1);
assert.equal(scorePart1(6, "12", "21"), 0);
assert.equal(scorePart1(6, "213", "21"), 0, "longer answer → 0");
assert.equal(scorePart1(5, "42", "24"), 2, "order irrelevant");
assert.equal(scorePart1(5, "2", "24"), 1, "one missing");
assert.equal(scorePart1(5, "245", "24"), 1, "one extra");
assert.equal(scorePart1(5, "25", "24"), 1, "one wrong");
assert.equal(scorePart1(5, "35", "24"), 0);
assert.equal(scorePart1(9, "1345", "134"), 1);
assert.equal(scorePart1(9, "13", "134"), 1);
assert.equal(scorePart1(9, "1", "134"), 0);
assert.equal(scorePart1(20, "41", "14"), 1);
assert.equal(scorePart1(20, "4", "14"), 0);
assert.equal(scorePart1(19, "3,60,2", "3,60,2", { kind: "digits" }), 1);
assert.equal(scorePart1(19, "3,6 ± 0,2", "3,60,2", { kind: "digits" }), 1);
assert.equal(scorePart1(25, "0,064", "0,063", { kind: "number", tolerance: 0.002 }), 1);
// self-check, lines 22/23
const spec = { laws: ["a", "b"] };
const full = { law0: "ok", law1: "ok", transforms: "done", calc: "ok", notation: "ok", extra: "no", answer: "full" };
assert.equal(score(22, spec, full).score, 2);
assert.equal(score(22, spec, { ...full, answer: "nounits" }).score, 1);
assert.equal(score(22, spec, { ...full, calc: "error" }).score, 1);
assert.equal(score(22, spec, { ...full, law1: "missing" }).score, 0);
assert.equal(score(22, spec, { ...full, transforms: "none" }).score, 0);
// lines 24/25
assert.equal(score(24, spec, full).score, 3);
assert.equal(score(24, spec, { ...full, notation: "missing" }).score, 2);
assert.equal(score(24, spec, { ...full, transforms: "none" }).score, 1);
assert.equal(score(24, spec, { ...full, law0: "error" }).score, 1);
assert.equal(score(24, spec, { ...full, law0: "missing", law1: "missing" }).score, 0);
// line 26: K1 + K2
const s26 = { requiresDrawing: true, laws: ["a", "b"], justification: ["ИСО", "МТ"] };
const f26 = { ...full, drawing: "ok", just0: "yes", just1: "yes" };
assert.equal(score(26, s26, f26).score, 4);
assert.equal(score(26, s26, { ...f26, just1: "no" }).score, 3);
assert.equal(score(26, s26, { ...f26, drawing: "missing" }).score, 3);
assert.equal(score(26, s26, { ...f26, drawing: "missing", just0: "no" }).score, 2);
assert.equal(score(26, s26, { ...f26, transforms: "none", just0: "no" }).score, 1);
assert.equal(score(26, s26, { ...f26, law0: "missing", law1: "missing" }).score, 1, "only justification");
// line 21
const s21 = { laws: ["самоиндукция", "правило Ленца", "закон Ома"] };
const f21 = { answer: "right", law0: "ok", law1: "ok", law2: "ok", reasoning: "complete", extra: "no" };
assert.equal(score(21, s21, f21).score, 3);
assert.equal(score(21, s21, { ...f21, law2: "missing" }).score, 2);
assert.equal(score(21, s21, { ...f21, reasoning: "flaw" }).score, 2);
assert.equal(score(21, s21, { ...f21, law1: "missing", law2: "missing" }).score, 1);
assert.equal(score(21, s21, { ...f21, reasoning: "incomplete" }).score, 1);
assert.equal(score(21, s21, { ...f21, answer: "wrong", law0: "missing", law1: "missing", law2: "missing", reasoning: "errors" }).score, 0);
// line 21, FIPI 2025: 2 points = one or more shortcomings joined by "I (ILI)"
assert.equal(score(21, s21, { ...f21, law2: "missing", law1: "inaccurate", reasoning: "flaw" }).score, 2, "miss1 + inaccurate1 + flaw -> 2");
assert.equal(score(21, s21, { ...f21, law2: "missing", reasoning: "flaw", extra: "yes" }).score, 2, "miss1 + flaw + extra -> 2");
assert.equal(score(21, s21, { ...f21, law0: "inaccurate", law1: "inaccurate" }).score, 1, "two inaccuracies -> 1");
assert.equal(score(21, s21, { ...f21, answer: "wrong" }).score, 1, "wrong answer, all laws named -> 1");
assert.equal(score(21, s21, { ...f21, law0: "missing", law1: "missing", law2: "missing" }).score, 0, "right answer without explanation -> 0");
assert.equal(score(21, s21, { ...f21, law2: "missing", reasoning: "errors" }).score, 0, "miss1 + reasoning errors -> 0");
assert.equal(questions(26, s26).length, 2 + 2 + 6);
assert.ok(!complete(22, spec, { law0: "ok" }) && complete(22, spec, full));
// summary + composition
const sum = summarize([{ line: 1, points: 1 }, { line: 26, points: 4 }, { line: 25, points: null }]);
assert.deepEqual([sum.part1, sum.part2, sum.primary, sum.pending], [1, 4, 5, 1]);
const pools = {}; for (let l = 1; l <= 26; l++) pools[l] = [{ id: l }, { id: 100 + l }];
const v1 = composeVariant(pools, 7), v2 = composeVariant(pools, 7);
assert.deepEqual(v1, v2); assert.equal(v1.length, 26); assert.ok(v1.every((t, i) => t.line === i + 1));
console.log("exam + self-check tests: PASS");
for(const line of [5,6,9,10,14,15,17,18,20]) assert.equal(scorePart1(line, 'a24', '24'),0);
const ordinary26 = {...s26, requiresDrawing:false};
assert(!questions(26,ordinary26).some(q=>q.id==='drawing'));
assert(questions(26,s26).some(q=>q.id==='drawing'));
assert.equal(score(26,ordinary26,{...f26,drawing:'missing'}).score,4);
assert.equal(score(24,spec,{...full,law0:'missing',calc:'error'}).score,0);
