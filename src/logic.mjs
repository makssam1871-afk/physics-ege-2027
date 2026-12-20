import { generatorsFor } from "./generators.mjs";
import { MAX as PART2_MAX } from "./selfcheck.mjs";
export const EXAM_LIMIT = { answers: 200, texts: 20000 };
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function fresh() {
  return {
    app: "physics-offline",
    schema: 1,
    learningRevision: 4,
    createdAt: new Date().toISOString(),
    solved: {},
    guided: {},
    twins: {},
    runs: {},
    errors: {},
    labs: {},
    notes: {},
    scores: {},
    days: {},
    seconds: 0,
  };
}
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// Mock exams: {current: null | {startedAt, tasks: 26 x {line}, answers, texts, part2}, history: []}
export function validExams(v) {
  if (v === undefined) return true;
  if (!isObj(v)) return false;
  if (
    v.history !== undefined &&
    (!Array.isArray(v.history) ||
      v.history.length > 100 ||
      v.history.some((h) => !isObj(h) || !Number.isFinite(h.primary) || !Number.isFinite(h.test)))
  )
    return false;
  const c = v.current;
  if (c === undefined || c === null) return true;
  if (!isObj(c) || !Number.isFinite(c.startedAt) || !Array.isArray(c.tasks) || c.tasks.length !== 26) return false;
  if (c.minutes !== undefined && (!Number.isInteger(c.minutes) || c.minutes < 1 || c.minutes > 1440)) return false;
  if (c.finishedAt != null && !Number.isFinite(c.finishedAt)) return false;
  if (
    c.tasks.some(
      (t, i) =>
        !isObj(t) ||
        t.line !== i + 1 ||
        (t.src === "gen"
          ? !Number.isInteger(t.seed) || !generatorsFor(t.line).some(g => g.key === t.key)
          : t.src !== "bank" || !Number.isInteger(t.id) || !["main", "twin"].includes(t.variant)),
    )
  )
    return false;
  for (const k of ["answers", "texts", "part2"]) if (!isObj(c[k])) return false;
  if (c.answers && Object.values(c.answers).some((x) => typeof x !== "string" || x.length > EXAM_LIMIT.answers)) return false;
  if (c.texts && Object.values(c.texts).some((x) => typeof x !== "string" || x.length > EXAM_LIMIT.texts)) return false;
  if (Object.entries(c.part2).some(([line,x]) => !Object.prototype.hasOwnProperty.call(PART2_MAX, line) || !Number.isInteger(x) || x < 0 || x > PART2_MAX[line])) return false;
  return true;
}
// Generator statistics: {line: {tries, solved}}
export function validGeneratedEntry(g, line) {
  return (
    /^\d+$/.test(line) &&
    isObj(g) &&
    Number.isInteger(g.tries) &&
    Number.isInteger(g.solved) &&
    g.solved >= 0 &&
    g.tries >= g.solved
  );
}
export function validGenerated(v) {
  return v === undefined || (isObj(v) && Object.entries(v).every(([k, g]) => validGeneratedEntry(g, k)));
}
export function validateBackup(raw, ids, labkeys) {
  if (!raw || raw.app !== "physics-offline" || raw.schema !== 1)
    throw Error("Это не резервная копия этой версии приложения.");
  for (const k of [
    "solved",
    "guided",
    "twins",
    "runs",
    "errors",
    "labs",
    "notes",
    "days",
  ])
    if (!raw[k] || typeof raw[k] !== "object" || Array.isArray(raw[k]))
      throw Error("Повреждена структура резервной копии.");
  if (raw.scores !== undefined && (!raw.scores || typeof raw.scores !== "object" || Array.isArray(raw.scores)))
    throw Error("Повреждена структура резервной копии.");
  if (raw.drafts !== undefined && (!raw.drafts || typeof raw.drafts !== "object" || Array.isArray(raw.drafts)))
    throw Error("Повреждена структура черновиков.");
  if (raw.needsReview !== undefined && (!raw.needsReview || typeof raw.needsReview !== "object" || Array.isArray(raw.needsReview)))
    throw Error("Повреждена структура списка повторения.");
  if (!validExams(raw.exams)) throw Error("Повреждена история пробных вариантов.");
  if (!validGenerated(raw.generated)) throw Error("Повреждена статистика тренажёра с новыми числами.");

  const scores = raw.scores || {};
  if (
    !Number.isFinite(Date.parse(raw.createdAt)) ||
    !Number.isFinite(raw.seconds) ||
    raw.seconds < 0
  )
    throw Error("Некорректная статистика в копии.");
  for (const k of ["solved", "guided", "twins"])
    for (const v of Object.values(raw[k]))
      if (v !== true) throw Error("Некорректное состояние задания.");
  if (raw.needsReview) {
    for (const v of Object.values(raw.needsReview))
      if (v !== true) throw Error("Некорректный маркер повторения.");
  }
  for (const v of Object.values(raw.errors))
    if (!Number.isInteger(v) || v < 0)
      throw Error("Некорректный счётчик ошибок.");
  for (const v of Object.values(raw.notes))
    if (typeof v !== "string" || v.length > 4000)
      throw Error("Некорректная заметка.");
  if (raw.drafts) {
    for (const v of Object.values(raw.drafts))
      if (typeof v !== "string" || v.length > 8000)
        throw Error("Некорректный черновик.");
  }
  for (const v of Object.values(scores))
    if (!Number.isInteger(v) || v < 0 || v > 4)
      throw Error("Некорректная оценка самопроверки.");
  for (const [k, v] of Object.entries(raw.days))
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(k) ||
      !v ||
      typeof v !== "object" ||
      Array.isArray(v) ||
      !Number.isInteger(v.steps) ||
      v.steps < 0 ||
      !Number.isFinite(v.seconds) ||
      v.seconds < 0 ||
      !Array.isArray(v.solved) ||
      v.solved.some((id) => !Number.isInteger(id))
    )
      throw Error("Некорректная статистика по дням.");
  for (const v of Object.values(raw.labs))
    if (!v || typeof v !== "object" || !Number.isInteger(v.stars) || v.stars < 1 || v.stars > 3)
      throw Error("Некорректный результат опыта.");
  for (const [k, v] of Object.entries(raw.runs)) {
    if (
      !/^(\d+:(main|twin)|lab:[a-z0-9-]+)$/.test(k) ||
      !v ||
      typeof v !== "object" ||
      Array.isArray(v)
    )
      throw Error("Некорректное состояние разбора.");
    if (
      v.index !== undefined &&
      (!Number.isInteger(v.index) || v.index < 0 || v.index > 100)
    )
      throw Error("Некорректный номер шага.");
    if (
      v.round !== undefined &&
      (!Number.isInteger(v.round) || v.round < 0 || v.round > 100)
    )
      throw Error("Некорректный этап опыта.");
    if (
      v.misses !== undefined &&
      (!Number.isInteger(v.misses) || v.misses < 0 || v.misses > 1000)
    )
      throw Error("Некорректное число ошибок в опыте.");
    if (v.finished !== undefined && typeof v.finished !== "boolean")
      throw Error("Некорректный статус завершения шага.");
    if (v.passed !== undefined) {
      if (!v.passed || typeof v.passed !== "object" || Array.isArray(v.passed))
        throw Error("Повреждена карта пройденных шагов.");
      for (const [pk, pv] of Object.entries(v.passed)) {
        if (!/^\d+$/.test(pk) || typeof pv !== "boolean")
          throw Error("Повреждена отметка шага.");
      }
    }
  }
  if (JSON.stringify(raw).length > 6000000)
    throw Error("Резервная копия слишком большая.");

  const hasUnknown =
    raw.scores === undefined ||
    ["solved", "guided", "twins", "errors", "notes", ...(raw.needsReview ? ["needsReview"] : [])].some((k) =>
      Object.keys(raw[k]).some((id) => !/^\d+$/.test(id) || !ids.has(Number(id))),
    ) ||
    Object.keys(scores).some((k) => {
      const m = k.match(/^(\d+)(?::(main|twin))?$/);
      return !m || !ids.has(Number(m[1]));
    }) ||
    Object.keys(raw.runs).some((k) => {
      const m = k.match(/^(\d+):(main|twin)$/);
      if (m) return !ids.has(Number(m[1]));
      return k.startsWith("lab:") && !labkeys.has(k.slice(4));
    }) ||
    Object.keys(raw.labs).some((k) => !labkeys.has(k)) ||
    Object.values(raw.days).some((v) => v.solved.some((id) => !ids.has(id))) ||
    !!raw.exams?.current?.tasks?.some((t) => t.src !== "gen" && !ids.has(t.id));

  if (!hasUnknown && raw.learningRevision === 4) return raw;

  const x = JSON.parse(JSON.stringify(raw));
  if (x.scores === undefined) x.scores = {};
  for (const k of ["solved", "guided", "twins", "errors", "notes", ...(x.needsReview ? ["needsReview"] : [])]) {
    for (const id of Object.keys(x[k])) {
      if (!/^\d+$/.test(id) || !ids.has(Number(id))) delete x[k][id];
    }
  }
  for (const k of Object.keys(x.scores)) {
    const m = k.match(/^(\d+)(?::(main|twin))?$/);
    if (!m || !ids.has(Number(m[1]))) delete x.scores[k];
  }
  for (const k of Object.keys(x.runs)) {
    const m = k.match(/^(\d+):(main|twin)$/);
    if (m && !ids.has(Number(m[1]))) delete x.runs[k];
    else if (k.startsWith("lab:")) {
      const lab = k.slice(4);
      if (!labkeys.has(lab)) delete x.runs[k];
    }
  }
  for (const k of Object.keys(x.labs)) {
    if (!labkeys.has(k)) delete x.labs[k];
  }
  for (const v of Object.values(x.days)) {
    if (v && Array.isArray(v.solved))
      v.solved = v.solved.filter((id) => ids.has(id));
  }
  // a started variant that refers to removed bank tasks can't be continued
  if (x.exams?.current?.tasks?.some((t) => t.src !== "gen" && !ids.has(t.id))) x.exams.current = null;

  if (x.learningRevision === 4) return x;
  const runs = x.learningRevision === 3
    ? Object.fromEntries(Object.entries(x.runs).filter(([key]) => key.startsWith("lab:")))
    : {};
  return { ...x, learningRevision: 4, runs };
}
// Tolerant reader for progress stored on the device. Unlike validateBackup (strict,
// for a file the user imports) it keeps every valid part and drops only broken
// entries or sections, so one bad record never wipes the whole progress.
// Returns {state, dropped}: state passes validateBackup, dropped names lost sections.
const RUN_KEY = /^(\d+:(main|twin)|lab:[a-z0-9-]+)$/;
const intIn = (v, lo, hi) => v === undefined || (Number.isInteger(v) && v >= lo && v <= hi);
const ENTRY = {
  solved: (v) => v === true,
  guided: (v) => v === true,
  twins: (v) => v === true,
  needsReview: (v) => v === true,
  errors: (v) => Number.isInteger(v) && v >= 0,
  notes: (v) => typeof v === "string" && v.length <= 4000,
  drafts: (v) => typeof v === "string" && v.length <= 8000,
  scores: (v) => Number.isInteger(v) && v >= 0 && v <= 4,
  labs: (v) => isObj(v) && Number.isInteger(v.stars) && v.stars >= 1 && v.stars <= 3,
  days: (v, k) =>
    /^\d{4}-\d{2}-\d{2}$/.test(k) &&
    isObj(v) &&
    Number.isInteger(v.steps) &&
    v.steps >= 0 &&
    Number.isFinite(v.seconds) &&
    v.seconds >= 0 &&
    Array.isArray(v.solved) &&
    v.solved.every((id) => Number.isInteger(id)),
  runs: (v, k) =>
    RUN_KEY.test(k) &&
    isObj(v) &&
    intIn(v.index, 0, 100) &&
    intIn(v.round, 0, 100) &&
    intIn(v.misses, 0, 1000) &&
    (v.finished === undefined || typeof v.finished === "boolean") &&
    (v.passed === undefined ||
      (isObj(v.passed) && Object.entries(v.passed).every(([pk, pv]) => /^\d+$/.test(pk) && typeof pv === "boolean"))),
  generated: (v, k) => validGeneratedEntry(v, k),
};
const OPTIONAL = ["needsReview", "drafts", "generated"];
export function sanitizeState(raw) {
  if (!isObj(raw)) throw Error("Нет данных прогресса.");
  const base = fresh(),
    out = { ...base, ...raw, app: base.app, schema: base.schema },
    dropped = [];
  if (!Number.isFinite(Date.parse(out.createdAt))) out.createdAt = base.createdAt;
  if (!Number.isFinite(out.seconds) || out.seconds < 0) {
    if (raw.seconds !== undefined) dropped.push("seconds");
    out.seconds = 0;
  }
  // keep the stored revision: validateBackup resets walkthrough runs of older revisions
  if (!Number.isInteger(raw.learningRevision)) delete out.learningRevision;
  for (const [k, ok] of Object.entries(ENTRY)) {
    const v = raw[k];
    if (v === undefined) continue;
    if (!isObj(v)) {
      dropped.push(k);
      if (OPTIONAL.includes(k)) delete out[k];
      else out[k] = {};
      continue;
    }
    const clean = {};
    let bad = false;
    for (const [key, val] of Object.entries(v)) {
      if (ok(val, key)) clean[key] = val;
      else bad = true;
    }
    if (bad) dropped.push(k);
    out[k] = clean;
  }
  if (!validExams(out.exams)) {
    const history = isObj(out.exams) && validExams({ history: out.exams.history }) ? out.exams.history || [] : [];
    out.exams = { history, current: null };
    dropped.push("exams");
  }
  return { state: out, dropped };
}
export function numeric(v) {
  const s = String(v)
    .trim()
    .replace(/\u2212/g, "-")
    .replace(/\s/g, "")
    .replace(/,/g, ".");
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)
    ? Number(s)
    : null;
}
export function checkAsk(ask, value) {
  if (ask.kind === "choice") return !!ask.options?.[Number(value)]?.correct;
  if (ask.kind === "number") {
    const n = numeric(value);
    return (
      n !== null &&
      Number.isFinite(n) &&
      Math.abs(n - ask.answer) <=
        (ask.tolerance ?? 1e-6)
    );
  }
  if (ask.kind === "digits") {
    const comma = String(ask.answer).includes(",");
    const raw = comma ? String(value).replace(/\s+/g, "") : String(value).trim();
    if (comma) {
      if (!/^[\d.,±]+$/.test(raw)) return false;
    } else if (!/^[\d\s,.;:\-]+$/.test(raw)) {
      return false;
    }
    const norm = (v) =>
      comma
        ? String(v)
            .replace(/\./g, ",")
            .replace(/[^\d,]/g, "")
        : String(v).replace(/\D/g, "");
    const a = norm(raw),
      b = norm(ask.answer);
    return (
      a !== "" &&
      (ask.ordered === false
        ? [...a].sort().join("") === [...b].sort().join("")
        : a === b)
    );
  }
  return false;
}
// The rule the final answer is checked with: the answer spec or the last solving step.
function finalAsk(q, variant) {
  const steps =
    variant === "twin"
      ? (q.walkthrough?.twin?.steps || q.walkthrough?.steps || [])
      : (q.walkthrough?.steps || []);
  return (
    ((variant === "twin" ? q.walkthrough?.twin?.answerSpec : null) ||
      q.walkthrough?.answerSpec) ||
    (
      [...steps].reverse().find((s) => s?.solves) ||
      [...steps]
        .reverse()
        .find((s) => ["number", "digits"].includes(s?.ask?.kind))
    )?.ask
  );
}
// Why an answer can't be compared at all (empty, letters or units in a number...).
// null when the format is fine. Such input is a format slip, not a physics mistake.
export function answerFormatIssue(q, variant, value) {
  const v = String(value ?? "").trim();
  if (!v) return "Сначала введи или выбери ответ.";
  if (!q) return null;
  const a =
    variant === "twin"
      ? (q.walkthrough?.twin?.answer ?? q.correct_answer)
      : q.correct_answer;
  let arr;
  try {
    arr = JSON.parse(a);
  } catch {}
  if (Array.isArray(arr) || finalAsk(q, variant)?.kind === "digits")
    return /\d/.test(v) && /^[\d\s,.;:±-]+$/.test(v)
      ? null
      : "В ответе нужны только цифры — без букв и единиц измерения.";
  if (numeric(a) !== null && numeric(v) === null)
    return "Ответ — одно число без единиц измерения: цифры, запятая или точка, при необходимости минус (можно 5e-2).";
  return null;
}
export function checkFinal(q, variant, value) {
  if (!q) return false;
  const a =
    variant === "twin"
      ? (q.walkthrough?.twin?.answer ?? q.correct_answer)
      : q.correct_answer;
  const end = { ask: finalAsk(q, variant) };
  let arr;
  try {
    arr = JSON.parse(a);
  } catch {}
  if (Array.isArray(arr)) {
    if (variant === "main" && q.type === "fill_blank") {
      const expected = arr
        .filter((x) => String(x).trim() !== "")
        .map(
          (x) =>
            (q.options || []).findIndex(
              (o) =>
                String(o).trim().toLowerCase() ===
                String(x).trim().toLowerCase(),
            ) + 1,
        );
      if (expected.some((x) => x === 0)) return false;
      return String(value).replace(/[^\d]/g, "") === expected.join("");
    }
    const expected = arr.map(String).sort().join("");
    return (
      String(value).replace(/[^\d]/g, "").split("").sort().join("") === expected
    );
  }
  if (end?.ask?.kind === "digits")
    return checkAsk({ ...end.ask, answer: String(a) }, value);
  const n = numeric(a);
  if (n !== null) {
    return checkAsk(
      { kind: "number", answer: n, tolerance: end?.ask?.tolerance ?? 1e-6 },
      value,
    );
  }
  return (
    String(value)
      .toLowerCase()
      .replace(/[\s,;]+/g, "") ===
    String(a)
      .toLowerCase()
      .replace(/[\s,;]+/g, "")
  );
}
export function streak(days) {
  const keys = new Set(
    Object.keys(days).filter((k) => (days[k]?.steps || 0) > 0),
  );
  let d = new Date(),
    n = 0;
  if (!keys.has(today())) d.setDate(d.getDate() - 1);
  while (true) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!keys.has(k)) break;
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export function bestStreak(days) {
  let best = 0,
    n = 0,
    prior = null;
  for (const k of Object.keys(days)
    .filter((k) => days[k]?.steps > 0)
    .sort()) {
    const d = new Date(k + "T12:00:00");
    n = prior && Math.round((d - prior) / 86400000) === 1 ? n + 1 : 1;
    best = Math.max(best, n);
    prior = d;
  }
  return best;
}
export function xp(s) {
  return (
    Object.keys(s.solved).length * 30 +
    Object.keys(s.guided).length * 10 +
    Object.keys(s.twins).length * 30 +
    Object.values(s.labs).reduce((n, x) => n + 15 * (x.stars || 0), 0)
  );
}
