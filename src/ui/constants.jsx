import React from "react";
import questions from "../../source-data/questions.json";
import catalogue from "../../source-data/catalogue.json";
import coverage from "../../source-data/coverage.json";
import media from "../../source-data/media-index.json";
import { labs } from "../lab-catalog.js";
import { NEW_LABS } from "../new-labs.jsx";
import { OWN_LABS } from "../simulations.jsx";
import { createStore, pickBackend } from "../storage.mjs";
import { today } from "../logic.mjs";
import { Icon } from "./primitives.jsx";

export const LAB_DEFS = { ...OWN_LABS, ...NEW_LABS };
export const VERSION = "2027.2.2";
export const STORE = "physics-offline-v1";
export const Q = new Map(questions.map((q) => [q.id, q]));
export const IDS = new Set(Q.keys());
export const LABKEYS = new Set(labs.map((l) => l.key));
export const IMAGES = Object.fromEntries(media.map((m) => [m.id, "assets/media/" + m.path.split("/").pop()]));
export const TOTAL_QUESTIONS = questions.length;
export const TOPICS = catalogue.sections.flatMap((s) => s.topics || []);
export const TOPIC_BY_ID = Object.fromEntries(coverage.flatMap((t) => t.question_ids.map((id) => [id, t])));
export const progressStore = createStore(pickBackend(window));
export const EGE_SPEC = {
  1: { title: "Кинематика", pts: "1 б.", part: 1 },
  2: { title: "Динамика", pts: "1 б.", part: 1 },
  3: { title: "Законы сохранения в механике", pts: "1 б.", part: 1 },
  4: { title: "Статика и гидростатика", pts: "1 б.", part: 1 },
  5: { title: "Механика: множественный выбор", pts: "2 б.", part: 1 },
  6: { title: "Механика: анализ процессов", pts: "2 б.", part: 1 },
  7: { title: "МКТ и изопроцессы", pts: "1 б.", part: 1 },
  8: { title: "Термодинамика и теплота", pts: "1 б.", part: 1 },
  9: { title: "МКТ и термодинамика: выбор", pts: "2 б.", part: 1 },
  10: { title: "МКТ и термодинамика: соответствие", pts: "2 б.", part: 1 },
  11: { title: "Электростатика и постоянный ток", pts: "1 б.", part: 1 },
  12: { title: "Магнитное поле и индукция", pts: "1 б.", part: 1 },
  13: { title: "ЭМ-колебания и оптика", pts: "1 б.", part: 1 },
  14: { title: "Электродинамика и оптика: выбор", pts: "2 б.", part: 1 },
  15: { title: "Электродинамика и оптика: соответствие", pts: "2 б.", part: 1 },
  16: { title: "Квантовая и ядерная физика", pts: "1 б.", part: 1 },
  17: { title: "Квантовая физика: процессы", pts: "2 б.", part: 1 },
  18: { title: "Физические законы и явления", pts: "2 б.", part: 1 },
  19: { title: "Измерения и погрешности", pts: "1 б.", part: 1 },
  20: { title: "Эксперимент и гипотезы", pts: "1 б.", part: 1 },
  21: { title: "Качественная: электродинамика", pts: "3 б.", part: 2 },
  22: { title: "Расчётная: механика", pts: "2 б.", part: 2 },
  23: { title: "Расчётная: МКТ и термодинамика", pts: "2 б.", part: 2 },
  24: { title: "Сложная: МКТ и термодинамика", pts: "3 б.", part: 2 },
  25: { title: "Сложная: электродинамика / оптика", pts: "3 б.", part: 2 },
  26: { title: "Механика с обоснованием модели", pts: "4 б.", part: 2 },
};

export const SECTION_NAMES = {
  meta: "общие данные",
  seconds: "время занятий",
  solved: "решённые задания",
  guided: "разборы",
  twins: "аналоги",
  runs: "незавершённые разборы",
  errors: "счётчик ошибок",
  labs: "опыты",
  notes: "заметки",
  scores: "самопроверка",
  days: "статистика по дням",
  needsReview: "список повторения",
  drafts: "черновики",
  exams: "пробные варианты",
  generated: "задачи с новыми числами",
};

export function saveFile(text, name, mime = "application/json") {
  if (window.OfflineStore?.exportFile) {
    window.OfflineStore.exportFile(text, mime, name);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// A rendering error shows a recovery screen instead of a blank page. Progress is
// already on the device; the screen lets the student export it right away.

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey)
      this.setState({ error: null });
  }
  exportProgress() {
    try {
      const st = progressStore.peek();
      saveFile(
        Object.keys(st).length ? JSON.stringify(st, null, 2) : progressStore.rawDump(),
        `physics-backup-${today()}.json`,
      );
    } catch {}
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="card crash-screen" role="alert">
        <h2>Ошибка экрана</h2>
        <p className="muted">Прогресс сохранён. Вернись на главную или перезапусти.</p>
        <div className="action-row">
          <button
            className="primary"
            onClick={() => {
              location.hash = "home";
              this.setState({ error: null });
            }}
          >
            На главную
          </button>
          <button className="secondary" onClick={() => location.reload()}>
            Перезапустить
          </button>
          <button className="secondary" onClick={() => this.exportProgress()}>
            Резервная копия
            <Icon name="download" />
          </button>
        </div>
      </section>
    );
  }
}
// Test/diagnostic hook: the progress object exactly as stored on the device.
window.__readState = () => progressStore.peek();

export function pluralTasks(n) {
  const abs = Math.abs(n) % 100;
  const rem = abs % 10;
  if (abs > 10 && abs < 20) return `${n} заданий`;
  if (rem > 1 && rem < 5) return `${n} задания`;
  if (rem === 1) return `${n} задание`;
  return `${n} заданий`;
}

export const navs = [
  ["home", "home", "Сегодня"],
  ["catalog", "tasks", "Задания"],
  ["labs", "lab", "Лаборатория"],
  ["recipes", "book", "Справочник"],
  ["progress", "chart", "Прогресс"],
];

export const reference = [
  {
    title: "Механика",
    formulas: [
      "$v = \\frac{s}{t}$",
      "$a = \\frac{v - v_0}{t}$",
      "$s = v_0 t + \\frac{a t^2}{2}$",
      "$F = ma$",
      "$p = mv$",
      "$E_k = \\frac{m v^2}{2}$",
      "$E_p = mgh$",
    ],
  },
  {
    title: "Колебания",
    formulas: [
      "$T = \\frac{1}{\\nu}$",
      "$\\omega = 2\\pi\\nu$",
      "$T_{\\text{пруж}} = 2\\pi\\sqrt{\\frac{m}{k}}$",
      "$T_{\\text{мат}} = 2\\pi\\sqrt{\\frac{l}{g}}$",
    ],
  },
  {
    title: "Молекулярная физика",
    formulas: [
      "$pV = \\nu RT$",
      "$p = nkT$",
      "$E = \\frac{3}{2}kT$",
      "$U = \\frac{3}{2}\\nu RT$",
      "$Q = cm\\Delta T$",
      "$\\Delta U = Q - A$",
    ],
    note: "$A$ — работа газа.",
  },
  {
    title: "Электричество",
    formulas: [
      "$I = \\frac{U}{R}$",
      "$P = UI$",
      "$Q = I^2Rt$",
      "$q = CU$",
      "$W_C = \\frac{CU^2}{2}$",
    ],
  },
  {
    title: "Оптика и кванты",
    formulas: [
      "$\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}$",
      "$E = h\\nu$",
      "$c = \\lambda\\nu$",
    ],
  },
  {
    title: "Константы",
    formulas: [
      "$c = 3\\cdot10^8\\text{ м/с}$",
      "$h = 6{,}6\\cdot10^{-34}\\text{ Дж}\\cdot\\text{с}$",
      "$e = 1{,}6\\cdot10^{-19}\\text{ Кл}$",
      "$R = 8{,}31\\text{ Дж}/(\\text{моль}\\cdot\\text{К})$",
    ],
  },
];

export function optionOrder(n, seed) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
