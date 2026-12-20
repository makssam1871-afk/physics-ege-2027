// Регрессия проверки ответов: эталон принимается, типичные варианты записи — тоже,
// порядок цифр в линии 20 не важен, а в линиях «соответствие» — важен.
import fs from "node:fs";
import { checkFinal } from "./src/logic.mjs";
const qs = JSON.parse(fs.readFileSync(new URL("./source-data/questions.json", import.meta.url)));
let fails = [], n = 0;
const ok = (cond, msg) => { n++; if (!cond) fails.push(msg); };
for (const q of qs) {
  if (q.task_number >= 21 && !/^[\d,.-]+$/.test(q.correct_answer)) continue; // развёрнутые ответы — самопроверка
  for (const v of ["main", "twin"]) {
    const a = v === "twin" ? q.walkthrough?.twin?.answer : q.correct_answer;
    if (a == null) continue;
    ok(checkFinal(q, v, a), `${q.id}/${v}: эталон «${a}» не принят`);
    ok(checkFinal(q, v, ` ${a} `), `${q.id}/${v}: пробелы по краям`);
    if (/^\d+,\d+$/.test(a)) ok(checkFinal(q, v, a.replace(",", ".")), `${q.id}/${v}: точка вместо запятой`);
    if (q.task_number === 19) {
      const m = a.match(/^(\d+,\d)(\d+,\d+)$/);
      if (m) ok(checkFinal(q, v, `${m[1]} ± ${m[2]}`), `${q.id}/${v}: запись «x ± Δx»`);
    }
    if (q.task_number === 20) ok(checkFinal(q, v, [...a].reverse().join("")), `${q.id}/${v}: линия 20, обратный порядок`);
    if ([6, 10, 15, 17].includes(q.task_number) && a[0] !== a[1])
      ok(!checkFinal(q, v, [...a].reverse().join("")), `${q.id}/${v}: соответствие не должно приниматься в обратном порядке`);
    if (/^\d+$/.test(a) && a.length === 1) ok(!checkFinal(q, v, String(Number(a) + 1)), `${q.id}/${v}: неверный ответ принят`);
  }
}
// Линия 20: в таблице должна быть ровно одна подходящая пара — проверено вручную для 1047, 1051, 10511.
if (fails.length) { console.error(fails.join("\n")); console.error(`ANSWERS FAIL ${fails.length}/${n}`); process.exit(1); }
console.log(`ANSWERS PASS ${n}`);
