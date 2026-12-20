import legacyBank from "../source-data/exam-061.json";
import { forExam2027 } from "./generators.mjs";
import React, { useEffect, useMemo, useState } from "react";
import { MathText } from "./math.jsx";
import { checkFinal, answerFormatIssue, EXAM_LIMIT } from "./logic.mjs";
import { generate, generateForLine, generatorsFor, GENERATED_LINES } from "./generators.mjs";
import { questions as scQuestions, score as scScore, MAX as SC_MAX } from "./selfcheck.mjs";
import { scorePart1, composeVariant, summarize, testScore, EXAM_MINUTES, MAX_BY_LINE, MAX_PRIMARY, MIN_TEST_SCORE } from "./exam.mjs";
import { getCriteriaForTask } from "./criteria.mjs";

const newSeed = () => (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0;

// ---------------------------------------------------------------------------
// Пошаговая самопроверка Части 2 по критериям ФИПИ
export function SelfCheckWizard({ line, spec, saved, onSave }) {
  const qs = useMemo(() => scQuestions(line, spec || {}), [line, spec]);
  const [a, setA] = useState({});
  const [stage, setStage] = useState(0);
  useEffect(() => { setA({}); setStage(0); }, [line, spec]);
  if (!spec || (!spec.laws?.length && line !== 21)) return null;
  const shown = qs.slice(0, stage + 1);
  const done = qs.every((q) => a[q.id]);
  const result = done ? scScore(line, spec, a) : null;
  return (
    <section className="selfcheck" aria-label="Самопроверка по критериям ФИПИ">
      <div className="section-line">
        <span className="eyebrow">САМОПРОВЕРКА ПО КРИТЕРИЯМ ФИПИ</span>
        <span className="badge outline">макс. {SC_MAX[line]} б.</span>
      </div>
      <p className="muted small">
        Сравни решение с эталоном по критериям ФИПИ 2027.
      </p>
      <ol className="selfcheck-list">
        {shown.map((q, i) => (
          <li key={q.id} className="selfcheck-item">
            <div className="small muted">{q.title}</div>
            <MathText content={q.text} />
            <div className="selfcheck-options" role="radiogroup" aria-label={q.title}>
              {q.options.map(([val, label]) => (
                <button
                  type="button"
                  key={val}
                  role="radio"
                  aria-checked={a[q.id] === val}
                  className={"answer-option " + (a[q.id] === val ? "selected" : "")}
                  data-sc={q.id + ":" + val}
                  onClick={() => {
                    setA((old) => ({ ...old, [q.id]: val }));
                    if (i === stage && stage < qs.length - 1) setStage(stage + 1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {result && (
        <div className="hint-box selfcheck-result" role="status">
          <span className="eyebrow">ИТОГ САМОПРОВЕРКИ</span>
          <h3>
            {result.score} из {result.max} б.
          </h3>
          <p className="small">{result.reason}</p>
          {onSave && (
            <button type="button" className="primary" onClick={() => onSave(result.score, a)}>
              {saved === result.score ? "Оценка сохранена" : "Сохранить оценку"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Аналог с новыми числами
export function GenPractice({ line, s, change, activity, nav, ui }) {
  const { Icon, Feedback } = ui;
  const gens = generatorsFor(line).filter(g => g.key !== "rail-power");
  const [seed, setSeed] = useState(newSeed);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [opened, setOpened] = useState(0);
  const [simpler, setSimpler] = useState({});
  const [solution, setSolution] = useState(false);
  const task = useMemo(() => (key ? generate(key, seed) : Number(line) === 23 ? generate("gas-heat",seed) : generateForLine(line, seed)), [key, seed, line]);
  useEffect(() => {
    setValue(""); setFeedback(null); setOpened(0); setSimpler({}); setSolution(false);
  }, [seed, key, line]);
  if (!task)
    return (
      <div className="card">
        <h2>Для линии №{line} генератор пока не написан</h2>
        <p className="muted">Новые числа доступны для линий {GENERATED_LINES.join(", ")}.</p>
        <button className="secondary" onClick={() => nav("catalog/n/" + line)}>К заданиям линии</button>
      </div>
    );
  const stat = s.generated?.[line] || { tries: 0, solved: 0 };
  function check(e) {
    e.preventDefault();
    if (feedback?.ok) return; // these numbers are already solved: no double counting
    const gq = { type: "text", correct_answer: task.answer, walkthrough: { answerSpec: task.answerSpec } };
    const issue = answerFormatIssue(gq, "main", value);
    if (issue) {
      setFeedback({ ok: false, label: "Проверь запись ответа", text: issue });
      return;
    }
    const ok = checkFinal(gq, "main", value);
    setFeedback({ ok, text: ok ? "Ответ сходится. Нажми «Новые числа», чтобы закрепить метод." : "Не сходится. Открой подсказку к первому шагу." });
    change((n) => {
      n.generated = n.generated || {};
      const g = n.generated[line] || { tries: 0, solved: 0 };
      g.tries++;
      if (ok) g.solved++;
      n.generated[line] = g;
      activity(n);
    });
  }
  return (
    <div className="gen-practice">
      <div className="page-eyebrow">ЗАДАНИЕ №{line} · НОВЫЕ ЧИСЛА</div>
      <div className="page-heading">
        <div>
          <h1>{task.title}</h1>
          <p className="muted">
            Числа меняются при каждом заходе, ответ пересчитывается автоматически.{" "}
            {stat.tries
              ? `Решено: ${stat.solved} из ${stat.tries} ${stat.tries % 10 === 1 && stat.tries % 100 !== 11 ? "попытки" : "попыток"}.`
              : "Попыток пока не было."}
          </p>
        </div>
      </div>
      {gens.length > 1 && (
        <div className="segmented" role="group" aria-label="Тип задачи">
          <button className={!key ? "selected" : ""} onClick={() => setKey("")}>Любой</button>
          {gens.map((g) => (
            <button key={g.key} className={key === g.key ? "selected" : ""} onClick={() => setKey(g.key)}>
              {g.title}
            </button>
          ))}
        </div>
      )}
      <section className="card question-card">
        <MathText content={task.content} />
        <form className="answer-form" onSubmit={check}>
          <label htmlFor="gen-answer">Ответ{task.unit ? " · " + task.unit : ""}</label>
          <input id="gen-answer" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" placeholder="Введи ответ" />
          <button className="primary" type="submit" disabled={!value.trim()}>
            Проверить <Icon name="check" />
          </button>
        </form>
        {feedback && <Feedback {...feedback} />}
        <div className="gen-hints">
          {task.steps.slice(0, opened).map((st, i) => (
            <div className="hint-box" key={i}>
              <span className="eyebrow">ШАГ {i + 1}</span>
              <MathText content={st.ask.prompt} />
              <MathText content={"Подсказка: " + st.hint} />
              {simpler[i] ? (
                <MathText content={st.simpler} />
              ) : (
                <button type="button" className="text-link small" onClick={() => setSimpler({ ...simpler, [i]: true })}>
                  Объясни проще
                </button>
              )}
            </div>
          ))}
          <div className="button-row">
            {opened < task.steps.length && (
              <button type="button" className="secondary" onClick={() => setOpened(opened + 1)}>
                {opened ? "Подсказка к следующему шагу" : "Подсказка"}
              </button>
            )}
            <button type="button" className="secondary" onClick={() => setSolution(!solution)}>
              {solution ? "Скрыть решение" : "Показать решение"}
            </button>
            <button type="button" className="primary" onClick={() => setSeed(newSeed())}>
              Новые числа <Icon name="refresh" />
            </button>
          </div>
        </div>
        {solution && (
          <div className="solution-writeup">
            <h3>Решение</h3>
            <MathText content={task.writeup} />
          </div>
        )}
        {solution && task.selfcheck && <SelfCheckWizard line={line} spec={task.selfcheck} />}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Пробный вариант: 26 заданий на время
export function resolveTask(t, Q) {
  if (t.src === "gen") {
    const g = generate(t.key, t.seed);
    return { content: g.content, figure: null, answer: g.answer, answerSpec: g.answerSpec, writeup: g.writeup, selfcheck: g.selfcheck, label: "Новые числа" };
  }
  const q = (!t.bankEdition && legacyBank[t.id]) || Q.get(t.id);
  if (!q) return null;
  const tw = q.walkthrough?.twin || {};
  const twin = t.variant === "twin";
  return {
    content: twin ? tw.content : q.content,
    figure: twin ? (tw.figure || null) : q.figure,
    answer: twin ? tw.answer : q.correct_answer,
    answerSpec: (twin ? tw.answerSpec : null) || q.walkthrough?.answerSpec,
    writeup: twin ? tw.writeup : q.walkthrough?.writeup,
    selfcheck: (twin ? tw.selfcheck : null) || q.walkthrough?.selfcheck,
    label: `№${q.id}${twin ? " · аналог" : ""}`,
  };
}
export function buildPools(questions, seed) {
  const pools = {};
  let k = 0;
  for (const q of questions) {
    if (q.source?.examEligible === false) continue;
    (pools[q.task_number] ||= []).push({ src: "bank", bankEdition: "2027.2", id: q.id, variant: "main" });
    if (q.walkthrough?.twin && q.walkthrough.twin.source?.examEligible !== false)
      pools[q.task_number].push({ src: "bank", bankEdition: "2027.2", id: q.id, variant: "twin" });
  }
  for (const line of GENERATED_LINES)
    for (const g of generatorsFor(line)) {
      if (!forExam2027(g)) continue;
      // generated tasks get about the same weight as the whole bank pool of the line
      for (let i = 0; i < 2; i++) (pools[line] ||= []).push({ src: "gen", key: g.key, seed: (seed + 7919 * ++k) >>> 0 });
    }
  return pools;
}
const fmtTime = (ms) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
export function examResult(exam, Q) {
  const lines = exam.tasks.map((t) => {
    const r = resolveTask(t, Q);
    if (t.line <= 20) return { line: t.line, points: scorePart1(t.line, exam.answers?.[t.line], r?.answer, r?.answerSpec) };
    const p = exam.part2?.[t.line];
    return { line: t.line, points: typeof p === "number" ? p : null };
  });
  const pendingMax = lines.reduce((acc, x) => acc + (x.points == null ? MAX_BY_LINE[x.line] : 0), 0);
  return { lines, ...summarize(lines), pendingMax };
}

export function ExamMode({ s, change, activity, questions, Q, ui }) {
  const { Icon, Figure, CriteriaRubric } = ui;
  const exam = s.exams?.current || null;
  // Part 2 score of the finished variant (wizard or manual rubric); undefined clears it
  function savePart2(line, sc) {
    change((n) => {
      const e = n.exams.current;
      if (!e) return;
      e.part2 = e.part2 || {};
      if (typeof sc === "number") e.part2[line] = sc;
      else delete e.part2[line];
      const rs = examResult(e, Q), h = n.exams.history?.find((x) => x.id === e.startedAt);
      if (h) Object.assign(h, { primary: rs.primary, test: rs.test, pending: rs.pending });
    });
  }
  const [now, setNow] = useState(Date.now());
  const [cur, setCur] = useState(1);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const deadline = exam ? exam.startedAt + (exam.minutes ?? EXAM_MINUTES) * 60000 : 0;
  function finish() {
    change((n) => {
      const e = n.exams.current;
      if (!e || e.finishedAt) return;
      e.finishedAt = Date.now();
      const r = examResult(e, Q);
      n.exams.history = [{ id: e.startedAt, at: e.finishedAt, primary: r.primary, test: r.test, pending: r.pending }, ...(n.exams.history || [])].slice(0, 30);
      activity(n);
    });
    setConfirmEnd(false);
  }
  useEffect(() => {
    if (exam && !exam.finishedAt && now >= deadline) finish();
  }, [now, deadline, exam?.finishedAt]);
  function start(minutes) {
    const seed = (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0;
    const tasks = composeVariant(buildPools(questions, seed), seed);
    change((n) => {
      n.exams = n.exams || { history: [] };
      n.exams.current = { seed, startedAt: Date.now(), minutes, tasks, answers: {}, texts: {}, part2: {} };
    });
    setCur(1);
  }
  if (!exam)
    return (
      <div className="exam">
        <div className="page-eyebrow">ПРОБНЫЙ ВАРИАНТ</div>
        <h1>26 заданий на время</h1>
        <p className="muted lead">
          20 кратких и 6 развёрнутых заданий · 3 ч 55 мин · максимум {MAX_PRIMARY} б. (шкала 2026).
        </p>
        <div className="button-row">
          <button className="primary" onClick={() => start(EXAM_MINUTES)}>Начать · 3 ч 55 мин</button>
          <button className="secondary" onClick={() => start(90)}>Тренировка · 90 мин</button>
        </div>
        {!!s.exams?.history?.length && (
          <section className="card exam-history">
            <h2>Прошлые варианты</h2>
            <table>
              <thead><tr><th>Дата</th><th>Первичный</th><th>Тестовый</th></tr></thead>
              <tbody>
                {s.exams.history.map((h) => (
                  <tr key={h.id}>
                    <td>{new Date(h.at).toLocaleDateString("ru-RU")}</td>
                    <td>{h.primary} из {MAX_PRIMARY}{h.pending ? ` (не оценено: ${h.pending})` : ""}</td>
                    <td>{h.test}{h.pending ? " (предварительно)" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    );
  const task = exam.tasks.find((t) => t.line === cur);
  const r = resolveTask(task, Q);
  const finished = !!exam.finishedAt;
  const res = finished ? examResult(exam, Q) : null;
  const setAnswer = (field, v) => {
    // A suspended tab can resume after the deadline, before the interval fires.
    if (Date.now() >= deadline) { finish(); return; }
    change((n) => { n.exams.current[field][cur] = v.slice(0, EXAM_LIMIT[field]); });
  };
  if (finished)
    return (
      <div className="exam exam-results">
        <div className="page-eyebrow">РЕЗУЛЬТАТ ВАРИАНТА</div>
        <h1 data-testid="exam-test-score">{res.test} тестовых баллов{res.pending ? " — предварительно" : ""}</h1>
        <p className="lead">
          Первичный балл: <strong>{res.primary} из {MAX_PRIMARY}</strong> (Часть 1 — {res.part1} из 28, Часть 2 — {res.part2} из 17).
          {res.pending
            ? ` Не оценено заданий Части 2: ${res.pending}. Пока они считаются как 0, поэтому итог предварительный: после оценки он может вырасти до ${testScore(res.primary + res.pendingMax)} тестовых баллов. Оцени каждое задание ниже — балл пересчитается.`
            : res.test >= MIN_TEST_SCORE
              ? " Порог ЕГЭ пройден."
              : ` Порог ЕГЭ (${MIN_TEST_SCORE} тестовых баллов) пока не пройден.`}
        </p>
        <p className="muted small">Шкала перевода 2026.</p>
        <table className="exam-table">
          <thead><tr><th>№</th><th>Твой ответ</th><th>Эталон</th><th>Баллы</th></tr></thead>
          <tbody>
            {exam.tasks.map((t) => {
              const rr = resolveTask(t, Q);
              const pts = res.lines.find((x) => x.line === t.line).points;
              return (
                <tr key={t.line} className={pts === MAX_BY_LINE[t.line] ? "ok" : pts ? "part" : "bad"}>
                  <td>{t.line}</td>
                  <td>{t.line <= 20 ? exam.answers[t.line] || "—" : exam.texts[t.line] ? "решение записано" : "—"}</td>
                  <td>{t.line <= 20 ? rr?.answer : <button className="text-link small" onClick={() => setOpen(open === t.line ? null : t.line)}>{open === t.line ? "Свернуть" : "Оценить по критериям"}</button>}</td>
                  <td>{pts == null ? "?" : pts} / {MAX_BY_LINE[t.line]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {open && (() => {
          const t = exam.tasks.find((x) => x.line === open), rr = resolveTask(t, Q);
          const hasSpec = !!(rr?.selfcheck && (rr.selfcheck.laws?.length || open === 21));
          return (
            <section className="card">
              <h2>Задание №{open}</h2>
              <MathText content={rr.content} />
              <Figure figure={rr.figure} />
              <h3>Твоё решение</h3>
              <pre className="exam-own">{exam.texts[open] || "(пусто)"}</pre>
              <h3>Эталон</h3>
              <MathText content={rr.writeup || String(rr.answer)} />
              {hasSpec && (
                <SelfCheckWizard
                  line={open}
                  spec={rr.selfcheck}
                  saved={exam.part2[open]}
                  onSave={(sc) => savePart2(open, sc)}
                />
              )}
              {CriteriaRubric && (
                <details className="manual-score" open={!hasSpec || undefined}>
                  <summary>{hasSpec ? "Или поставить балл вручную по критериям ФИПИ" : "Поставь балл по критериям ФИПИ"}</summary>
                  <CriteriaRubric
                    criteria={getCriteriaForTask(open)}
                    score={exam.part2[open]}
                    onSelectScore={(sc) => savePart2(open, sc)}
                  />
                </details>
              )}
            </section>
          );
        })()}
        <div className="button-row">
          <button className="primary" onClick={() => change((n) => { n.exams.current = null; })}>Новый вариант</button>
        </div>
      </div>
    );
  return (
    <div className="exam exam-running">
      <div className="exam-bar">
        <span className="eyebrow">ВАРИАНТ</span>
        <span className={"exam-timer " + (deadline - now < 600000 ? "late" : "")} aria-label="Осталось времени" role="timer">
          <Icon name="clock" size={16} /> {fmtTime(deadline - now)}
        </span>
      </div>
      <nav className="exam-nav" aria-label="Задания варианта">
        {exam.tasks.map((t) => {
          const answered = t.line <= 20 ? exam.answers[t.line] : exam.texts[t.line];
          return (
            <button key={t.line} className={(t.line === cur ? "current " : "") + (answered ? "answered" : "")} onClick={() => setCur(t.line)} aria-label={`Задание ${t.line}`}>
              {t.line}
            </button>
          );
        })}
      </nav>
      <section className="card question-card">
        <div className="section-line">
          <span className="eyebrow">ЗАДАНИЕ {cur} · {MAX_BY_LINE[cur]} б.</span>
          <span className="muted small">{cur <= 20 ? "Часть 1" : "Часть 2"}</span>
        </div>
        {r ? <MathText content={r.content} /> : <p>Задание недоступно.</p>}
        {r && <Figure figure={r.figure} />}
        {cur <= 20 ? (
          <label className="exam-answer">
            Ответ
            <input id="exam-answer" maxLength={EXAM_LIMIT.answers} value={exam.answers[cur] || ""} onChange={(e) => setAnswer("answers", e.target.value)} autoComplete="off" placeholder="Число или последовательность цифр без пробелов" />
          </label>
        ) : (
          <label className="exam-answer">
            Решение (оценивается после завершения по критериям)
            <textarea id="exam-text" maxLength={EXAM_LIMIT.texts} rows={8} value={exam.texts[cur] || ""} onChange={(e) => setAnswer("texts", e.target.value)} placeholder="Законы, преобразования, ответ с единицами" />
          </label>
        )}
        <div className="button-row">
          <button className="secondary" disabled={cur === 1} onClick={() => setCur(cur - 1)}>Назад</button>
          <button className="secondary" disabled={cur === 26} onClick={() => setCur(cur + 1)}>Далее</button>
          <button className="primary" onClick={() => setConfirmEnd(true)}>Завершить вариант</button>
        </div>
        {confirmEnd && (
          <div className="hint-box" role="alertdialog" aria-label="Завершить вариант?">
            <p>Завершить вариант? Ответы Части 1 будут проверены, Часть 2 ты оценишь по критериям.</p>
            <div className="button-row">
              <button className="primary" onClick={finish}>Завершить</button>
              <button className="secondary" onClick={() => setConfirmEnd(false)}>Продолжить решать</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
