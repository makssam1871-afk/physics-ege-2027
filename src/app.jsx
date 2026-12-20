import React, { useEffect, useState, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import questions from "../source-data/questions.json";
import catalogue from "../source-data/catalogue.json";
import coverage from "../source-data/coverage.json";
import { labs } from "./lab-catalog.js";
import { MODELS } from "./physics-models.mjs";
import achievements from "../source-data/achievements.json";
import { html as mathHtml } from "./math.jsx";
import { plainMath } from "./math-text.mjs";
import { getCriteriaForTask } from "./criteria.mjs";
import { RECOVERY_KEY } from "./storage.mjs";
import { GenPractice, ExamMode, examResult } from "./practice-extra.jsx";
import { GENERATED_LINES, generate, GENERATORS } from "./generators.mjs";
import { scorePart1, testScore } from "./exam.mjs";
import { fresh, validateBackup, sanitizeState, today, checkAsk, checkFinal, numeric, streak, bestStreak, xp } from "./logic.mjs";
import {
  LAB_DEFS, VERSION, STORE, Q, IDS, LABKEYS, TOTAL_QUESTIONS, TOPICS, TOPIC_BY_ID,
  progressStore, SECTION_NAMES, saveFile, ErrorBoundary, pluralTasks, navs,
} from "./ui/constants.jsx";
import { Icon, Logo, Stat, PageTitle, Empty, Feedback } from "./ui/primitives.jsx";
import { Figure } from "./ui/figures.jsx";
import { CriteriaRubric } from "./ui/source-drawer.jsx";
import { Catalog } from "./ui/catalog.jsx";
import { Question } from "./ui/question-view.jsx";
import { LabLibrary, Lab } from "./ui/labs-view.jsx";
import { Recipes, Achievements } from "./ui/recipes-achievements.jsx";
import { openRefModal, RefQuickButton } from "./ui/ref-sheet.jsx";

let startupError = "";
let skipSaveOnce = false;

function initial() {
  let raw = "";
  try {
    const loaded = progressStore.load();
    if (!loaded) return fresh();
    raw = loaded.raw;
    // keep every readable part; only broken entries or sections are dropped
    const { state, dropped } = sanitizeState(loaded.state);
    const lost = [...new Set([...(loaded.bad || []), ...dropped])];
    const saved = validateBackup(state, IDS, LABKEYS);
    if (lost.length) {
      try {
        progressStore.saveRecovery(raw);
      } catch {}
      startupError =
        "Часть прогресса повреждена и пропущена: " +
        lost.map((k) => SECTION_NAMES[k] || k).join(", ") +
        ". Остальное сохранено, исходные данные можно скачать в Настройках.";
    } else if (state.learningRevision !== 4)
      startupError =
        "Учебные маршруты обновлены. Результаты и заметки сохранены; незавершённые этапы начнутся сначала.";
    return saved;
  } catch {
    skipSaveOnce = true;
    startupError =
      "Не удалось прочитать прогресс. Повреждённая копия сохранена отдельно — её можно скачать в Настройках.";
    try {
      progressStore.saveRecovery(raw || progressStore.rawDump());
    } catch {}
    return fresh();
  }
}
function readRecovery() {
  try {
    return window.localStorage.getItem(RECOVERY_KEY) || "";
  } catch {
    return "";
  }
}
function App() {
  const [s, setS] = useState(initial),
    [route, setRoute] = useState(location.hash.slice(1) || "home"),
    [notice, setNotice] = useState(startupError),
    [modal, setModal] = useState(null),
    [recovery, setRecovery] = useState(readRecovery),
    fileRef = useRef(),
    [parked, setParked] = useState(() => ({
      q: location.hash.startsWith("#q/") ? location.hash.slice(1) : null,
      lab: location.hash.startsWith("#lab/") ? location.hash.slice(1) : null,
    })),
    [tabRoutes, setTabRoutes] = useState({}),
    [workspaceEpoch, setWorkspaceEpoch] = useState(0),
    scrollMemory = useRef({}),
    pendingScroll = useRef(null),
    routeRef = useRef(route);
  const routeTab = (r) => {
    const p = r.split("/")[0];
    return p === "q"
      ? "catalog"
      : p === "lab"
        ? "labs"
        : p === "gen" || p === "exam"
          ? "catalog"
          : p === "achievements"
          ? "progress"
          : p;
  };
  useEffect(() => {
    routeRef.current = route;
    const tab = routeTab(route);
    setTabRoutes((v) => ({ ...v, [tab]: route }));
    if (route.startsWith("q/") || route.startsWith("lab/"))
      setParked((v) => ({ ...v, [route.split("/")[0]]: route }));
  }, [route]);
  useEffect(() => {
    // Прогрев шрифтов KaTeX, чтобы формулы не «прыгали» при первом показе.
    if (document.fonts) {
      document.fonts.ready.then(() => {
        const toLoad = [
          "16px KaTeX_Main",
          "italic 16px KaTeX_Main",
          "italic 16px KaTeX_Math",
          "16px KaTeX_Size1",
          "16px KaTeX_Size2",
          "16px KaTeX_Size3",
          "16px KaTeX_Size4",
          "16px KaTeX_AMS",
        ];
        Promise.all(toLoad.map((f) => document.fonts.load(f))).catch(() => {});
      });
    }
  }, []);
  function switchTab(e, tab) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    scrollMemory.current[routeRef.current] = window.scrollY;
    const target =
      routeTab(routeRef.current) === tab ? tab : tabRoutes[tab] || tab;
    pendingScroll.current = scrollMemory.current[target] || 0;
    if (location.hash.slice(1) === target)
      window.scrollTo(0, pendingScroll.current);
    else location.hash = target;
  }
  const qRoute = (route.startsWith("q/") ? route : parked.q)?.split("/");
  const labRoute = (route.startsWith("lab/") ? route : parked.lab)?.split("/");
  function nav(r) {
    location.hash = r;
  }
  useEffect(() => {
    if (!location.hash) history.replaceState(null, "", "#home");
    const change = () => {
      setRoute(location.hash.slice(1) || "home");
      const y = pendingScroll.current ?? 0;
      pendingScroll.current = null;
      requestAnimationFrame(() => window.scrollTo(0, y));
    };
    window.addEventListener("hashchange", change);
    window.appBack = () => {
      const zoomClose = Array.from(document.querySelectorAll(".figure-zoom-close")).find(el => !el.closest("[hidden]"));
      if (zoomClose) {
        zoomClose.click();
        return true;
      }
      const modalBackdrop = document.querySelector(".modal-backdrop");
      if (modalBackdrop) {
        setModal(null);
        return true;
      }
      const illustration = document.querySelector(".figure-dialog[open]");
      if (illustration) { illustration.dispatchEvent(new Event("cancel", {cancelable:true})); return true; }
      if ((location.hash.slice(1) || "home") === "home") return false;
      history.back();
      return true;
    };
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (modal) {
      document.documentElement.classList.add("modal-open");
      document.body.classList.add("modal-open");

      let startY = 0;
      const handleTouchStart = (e) => {
        if (e.touches && e.touches.length > 0) {
          startY = e.touches[0].clientY;
        }
      };

      const handleTouchMove = (e) => {
        const modalEl = e.target.closest(".modal");
        if (!modalEl) {
          e.preventDefault();
          return;
        }
        if (modalEl.scrollHeight <= modalEl.clientHeight) {
          e.preventDefault();
          return;
        }
        const currentY = e.touches && e.touches.length > 0 ? e.touches[0].clientY : startY;
        const deltaY = currentY - startY;
        const isAtTop = modalEl.scrollTop <= 0 && deltaY > 0;
        const isAtBottom = modalEl.scrollTop + modalEl.clientHeight >= modalEl.scrollHeight - 1 && deltaY < 0;
        if (isAtTop || isAtBottom) {
          e.preventDefault();
        }
      };

      window.addEventListener("touchstart", handleTouchStart, { passive: true });
      window.addEventListener("touchmove", handleTouchMove, { passive: false });

      return () => {
        document.documentElement.classList.remove("modal-open");
        document.body.classList.remove("modal-open");
        window.removeEventListener("touchstart", handleTouchStart);
        window.removeEventListener("touchmove", handleTouchMove);
      };
    }
  }, [modal]);
  useEffect(() => {
    if (skipSaveOnce) {
      skipSaveOnce = false;
      return;
    }
    try {
      progressStore.save(s);
    } catch {
      setNotice("Не удалось сохранить прогресс. Сделай резервную копию.");
    }
  }, [s]);
  function change(fn) {
    setS((old) => {
      const next = JSON.parse(JSON.stringify(old));
      fn(next);
      return next;
    });
  }
  function activity(next, solvedId) {
    const d = next.days[today()] || { steps: 0, seconds: 0, solved: [] };
    d.steps++;
    if (solvedId && !d.solved.includes(solvedId)) d.solved.push(solvedId);
    next.days[today()] = d;
  }
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible")
        change((n) => {
          n.seconds = (n.seconds || 0) + 30;
          const d = n.days[today()] || { steps: 0, seconds: 0, solved: [] };
          d.seconds += 30;
          n.days[today()] = d;
        });
    }, 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 6500);
    return () => clearTimeout(t);
  }, [notice]);
  function importText(text) {
    try {
      const parsed = JSON.parse(text);
      const migrated = parsed.learningRevision !== 4;
      const data = validateBackup(parsed, IDS, LABKEYS);
      setModal({
        title: "Заменить текущий прогресс?",
        text: "Задания останутся прежними. Прогресс, заметки и результаты опытов будут заменены данными из выбранной копии.",
        confirm: () => {
          setS(data);
          setWorkspaceEpoch((v) => v + 1);
          setParked({ q: null, lab: null });
          setTabRoutes({});
          setNotice(
            migrated
              ? "Результаты и заметки восстановлены. Незавершённые учебные этапы начнутся сначала."
              : "Прогресс восстановлен",
          );
          setModal(null);
        },
      });
    } catch (e) {
      setNotice(e.message || "Не удалось прочитать копию");
    }
  }
  useEffect(() => {
    window.receiveNativeBackup = importText;
    window.nativeFileError = (text) => setNotice(text);
    return () => {
      delete window.receiveNativeBackup;
      delete window.nativeFileError;
    };
  }, []);
  const exportFile = saveFile;
  function backup() {
    const json = JSON.stringify(s);
    if (new Blob([json]).size > 6000000) {
      setNotice("Копия больше 6 МБ. Сократи заметки перед экспортом.");
      return;
    }
    exportFile(json, `physics-backup-${today()}.json`);
  }
  function importBackup() {
    window.OfflineStore?.importBackup
      ? window.OfflineStore.importBackup()
      : fileRef.current.click();
  }
  const done = Object.keys(s.solved).length,
    guided = Object.keys(s.guided).length,
    twins = Object.keys(s.twins).length,
    completedLabs = Object.keys(s.labs).length,
    points = xp(s),
    level = 1 + Math.floor(points / 200),
    dayStreak = streak(s.days);
  const nextQ = questions.find((q) => !s.solved[q.id]) || questions[0];
  const topicTitle = (id) => TOPIC_BY_ID[id]?.title || "Физика";
  const segments = route.split("/"),
    page = segments[0],
    active =
      page === "q" || page === "gen" || page === "exam"
        ? "catalog"
        : page === "lab"
          ? "labs"
          : page === "achievements"
            ? "progress"
            : page;
  const part2Stats = useMemo(() => {
    let earned = 0,
      max = 0,
      count = 0;
    for (const q of questions) {
      if (q.task_number < 21) continue;
      const cr = getCriteriaForTask(q.task_number);
      const sc = s.scores?.[`${q.id}:main`] ?? s.scores?.[q.id];
      if (cr && typeof sc === "number") {
        earned += sc;
        max += cr.maxScore;
        count++;
      }
    }
    return { earned, max, count };
  }, [s.scores]);
  function report() {
    const p2Line = part2Stats.count
      ? `Самооценка Части 2: ${part2Stats.earned} из ${part2Stats.max} б. (${part2Stats.count} задач)\n`
      : "";
    return (
      `ФИЗИКА · ПРАКТИКУМ\nОтчёт на ${new Date().toLocaleDateString("ru-RU")}\n\nРешено основных заданий: ${done} из ${TOTAL_QUESTIONS}\nПройдено разборов: ${guided}\nРешено аналогов: ${twins}\nЗавершено практик: ${completedLabs} из ${labs.length}\n${p2Line}Текущая серия: ${dayStreak} дн.\nВремя занятий: ${Math.floor(s.seconds / 60)} мин.\n\n` +
      TOPICS.map((t) => {
        const ids = coverage.find((c) => c.topic === t.key)?.question_ids || [];
        return `${t.title}: ${ids.filter((id) => s.solved[id]).length}/${ids.length}`;
      }).join("\n")
    );
  }
  function shareReport() {
    const text = report();
    if (window.OfflineStore?.shareReport) window.OfflineStore.shareReport(text);
    else exportFile(text, `physics-report-${today()}.txt`, "text/plain");
  }
  const openTables = () => openRefModal(setModal, "tables");
  const shared = { s, change, activity, nav, setNotice, setModal, topicTitle };
  return (
    <>
      <aside className="sidebar">
        <a href="#home" className="brand">
          <Logo />
          <span>
            Физика<span className="brand-sub">ЕГЭ 2027</span>
          </span>
        </a>
        <div className="workspace-label">ПОДГОТОВКА</div>
        <nav aria-label="Основная навигация">
          {navs.map(([r, i, label]) => (
            <a
              key={r}
              href={"#" + (active === r ? r : tabRoutes[r] || r)}
              onClick={(e) => switchTab(e, r)}
              className={"nav-item " + (active === r ? "active" : "")}
            >
              <Icon name={i} />
              {label}
              {r === "catalog" && <span className="nav-count">{TOTAL_QUESTIONS}</span>}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="nav-item" style={{ width: "100%", border: 0, background: "transparent", textAlign: "left" }} onClick={openTables}>
            <Icon name="book" />
            Справочные материалы
          </button>
          <a
            href="#settings"
            className={"nav-item " + (page === "settings" ? "active" : "")}
          >
            <Icon name="settings" />
            Настройки
          </a>
        </div>
      </aside>
      <div className="app-shell">
        <header className="topbar">
          <a href="#home" className="mobile-brand">
            <Logo />
            <span>Физика</span>
          </a>
          <div className="desktop-crumb">
            ЕГЭ 2027 <span>/</span>{" "}
            {navs.find((n) => n[0] === active)?.[2] || "Настройки"}
          </div>
          <div className="top-actions">
            <RefQuickButton compact onClick={openTables} />
            <button
              className="icon-button"
              onClick={() => nav("settings")}
              aria-label="Настройки"
            >
              <Icon name="settings" />
            </button>
          </div>
        </header>
        <main id="main">
          <ErrorBoundary resetKey={route}>
          {page === "home" && (
            <>
              <div className="page-eyebrow">
                {new Date().toLocaleDateString("ru-RU", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </div>
              <div className="page-heading">
                <div>
                  <h1>
                    Практика
                    <br className="mobile-break" /> в твоём темпе.
                  </h1>
                  <p className="muted lead">
                    Разбирай задачи, исследуй явления, возвращайся к сложному.
                  </p>
                </div>
                <span className="badge outline">ЕГЭ · 26 номеров</span>
              </div>
              <section className="stats-strip" aria-label="Общая статистика">
                <Stat value={done} label={`из ${TOTAL_QUESTIONS} решено`} />
                <Stat value={dayStreak} label="дней подряд" />
                <Stat
                  value={Math.floor(s.seconds / 60)}
                  label="минут практики"
                />
              </section>
              <div className="home-grid">
                <section className="card daily-card">
                  <div className="section-line">
                    <span className="eyebrow">РАБОЧЕЕ МЕСТО</span>
                    <span className="muted small">Без расписания</span>
                  </div>
                  <div className="plan-main">
                    <span className="step-label">ЗАДАЧА ДЛЯ ПРАКТИКИ</span>
                    <h2>{topicTitle(nextQ.id)}</h2>
                    <p className="muted">
                      Задание №{nextQ.task_number} · объяснение, подсказки и
                      проверка.
                    </p>
                    <button
                      className="primary"
                      onClick={() => nav(`q/${nextQ.id}/main/guided`)}
                    >
                      Начать разбор
                      <Icon name="arrow" />
                    </button>
                  </div>
                  <div
                    className="plan-row"
                    onClick={() =>
                      nav(
                        "lab/" +
                          (
                            labs.find(
                              (l) =>
                                !s.labs[l.key] &&
                                l.prepares?.some((skill) =>
                                  nextQ.walkthrough.steps.some(
                                    (st) => st.skill === skill,
                                  ),
                                ),
                            ) ||
                            labs.find((l) => !s.labs[l.key]) ||
                            labs[0]
                          ).key,
                      )
                    }
                    role="button"
                    tabIndex="0"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.click();
                    }}
                  >
                    <span className="plan-index">
                      <Icon name="lab" size={17} />
                    </span>
                    <div>
                      <strong>Исследовать явление</strong>
                      <span className="muted small">
                        Параметры, наблюдение и проверка
                      </span>
                    </div>
                    <Icon name="arrow" />
                  </div>
                  <div
                    className="plan-row"
                    onClick={() => nav("catalog/review")}
                    role="button"
                    tabIndex="0"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.click();
                    }}
                  >
                    <span className="plan-index">
                      <Icon name="book" size={17} />
                    </span>
                    <div>
                      <strong>Вернуться к сложному</strong>
                      <span className="muted small">
                        Вернуться к ошибкам или решить ещё задачу
                      </span>
                    </div>
                    <Icon name="arrow" />
                  </div>
                </section>
                <section className="card exam-card">
                  <div className="section-line">
                    <span className="eyebrow">ПРОБНИК ЕГЭ</span>
                    <Icon name="clock" />
                  </div>
                  <h2>Вариант из 26 заданий на время</h2>
                  <p className="muted">
                    3 ч 55 мин · шкала 2026.
                  </p>
                  <button className="primary" onClick={() => nav("exam")}>
                    {s.exams?.current && !s.exams.current.finishedAt ? "Продолжить вариант" : "Начать вариант"}
                    <Icon name="arrow" />
                  </button>
                </section>
                <section className="card overview-card">
                  <div className="section-line">
                    <span className="eyebrow">ТВОЙ ПРОГРЕСС</span>
                    <Icon name="chart" />
                  </div>
                  <div className="big-stat">
                    {Math.round((done / (TOTAL_QUESTIONS || 1)) * 100)}
                    <span>%</span>
                  </div>
                  <div className="meter">
                    <span style={{ width: (done / (TOTAL_QUESTIONS || 1)) * 100 + "%" }} />
                  </div>
                  <div className="overview-lines">
                    <div>
                      <span>Разборов пройдено</span>
                      <strong>{guided}</strong>
                    </div>
                    <div>
                      <span>Аналогов решено</span>
                      <strong>{twins}</strong>
                    </div>
                    <div>
                      <span>Уровень {level}</span>
                      <strong>{points} XP</strong>
                    </div>
                  </div>
                  <a href="#progress" className="text-link">
                    Подробнее о прогрессе
                    <Icon name="arrow" size={17} />
                  </a>
                </section>
              </div>
              <div className="section-title">
                <h2>Темы для работы</h2>
                <a href="#catalog" className="text-link">
                  Все задания
                  <Icon size={17} />
                </a>
              </div>
              <div className="topic-grid">
                {catalogue.sections
                  .filter((sec) => sec.topics?.length)
                  .map((sec) => {
                    const ids = sec.topics.flatMap(
                        (t) =>
                          coverage.find((c) => c.topic === t.key)
                            ?.question_ids || [],
                      ),
                      n = ids.filter((id) => s.solved[id]).length;
                    return (
                      <button
                        className="card topic-tile"
                        key={sec.key}
                        onClick={() => nav("catalog/s/" + sec.key)}
                      >
                        <div className="section-line">
                          <span className="topic-icon">
                            <Icon name="book" />
                          </span>
                          <span className="muted small">
                            {n} / {ids.length}
                          </span>
                        </div>
                        <h3>{sec.title}</h3>
                        <div className="meter thin">
                          <span
                            style={{ width: (ids.length ? (n / ids.length) * 100 : 0) + "%" }}
                          />
                        </div>
                      </button>
                    );
                  })}
              </div>
            </>
          )}
          {page === "catalog" && <Catalog {...shared} segments={segments} />}
          {qRoute && (
            <div hidden={page !== "q"} className="kept-workspace">
              <Question
                key={workspaceEpoch + ":" + qRoute[1]}
                {...shared}
                id={Number(qRoute[1])}
                variant={qRoute[2] || "main"}
                mode={qRoute[3] || "guided"}
              />
            </div>
          )}
          {page === "exam" && (
            <ExamMode {...shared} questions={questions} Q={Q} ui={{ Icon, Figure, CriteriaRubric }} />
          )}
          {page === "gen" && (
            <GenPractice key={segments[1]} line={Number(segments[1]) || 1} {...shared} ui={{ Icon, Feedback }} />
          )}
          {page === "labs" && <LabLibrary s={s} nav={nav} />}
          {labRoute && (
            <div hidden={page !== "lab"} className="kept-workspace">
              <Lab
                key={workspaceEpoch + ":" + labRoute[1]}
                {...shared}
                labKey={labRoute[1]}
                active={page === "lab"}
              />
            </div>
          )}
          {page === "recipes" && <Recipes {...shared} />}
          {page === "progress" && (
            <>
              <PageTitle
                eyebrow="ПРОГРЕСС"
                title="Твоя статистика."
              />
              <section className="stats-strip four">
                <Stat value={done + "/" + TOTAL_QUESTIONS} label="основных заданий" />
                <Stat value={guided} label="разборов" />
                <Stat value={twins} label="аналогов" />
                <Stat
                  value={completedLabs + "/" + labs.length}
                  label="практик"
                />
              </section>
              {part2Stats.count > 0 && (
                <section className="card" style={{ marginBottom: "18px" }}>
                  <div className="section-line">
                    <h2>Самооценка Части 2 (№ 21–26)</h2>
                    <span className="badge soft">
                      {part2Stats.earned} / {part2Stats.max} б.
                    </span>
                  </div>
                  <p className="muted small" style={{ marginBottom: 0 }}>
                    Оценено задач с развёрнутым ответом: {part2Stats.count}.
                  </p>
                </section>
              )}
              <div className="home-grid">
                <section className="card">
                  <div className="section-line">
                    <h2>Регулярность</h2>
                    <span className="badge soft">{dayStreak} дн. подряд</span>
                  </div>
                  <div className="week-grid">
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = new Date();
                      d.setDate(d.getDate() - 6 + i);
                      const key = [
                          d.getFullYear(),
                          String(d.getMonth() + 1).padStart(2, "0"),
                          String(d.getDate()).padStart(2, "0"),
                        ].join("-"),
                        active = s.days[key]?.steps > 0;
                      return (
                        <div key={key}>
                          <span
                            className={"day-cell " + (active ? "done" : "")}
                          >
                            {active ? <Icon name="check" /> : d.getDate()}
                          </span>
                          <span className="muted small">
                            {d.toLocaleDateString("ru-RU", {
                              weekday: "short",
                            })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="muted small">
                    День учитывается после ответа на шаг или завершения опыта.
                    Лучшая серия — {bestStreak(s.days)} дн.
                  </p>
                </section>
                <section className="card">
                  <div className="section-line">
                    <h2>Уровень {level}</h2>
                    <Icon name="award" />
                  </div>
                  <div className="big-stat small-stat">
                    {points}
                    <span> XP</span>
                  </div>
                  <div className="meter">
                    <span style={{ width: (points % 200) / 2 + "%" }} />
                  </div>
                  <p className="muted small">
                    До следующего уровня — {200 - (points % 200)} XP. Баллы
                    начисляются за первые завершения, без повторного накопления
                    на одном задании.
                  </p>
                  <button
                    className="secondary"
                    onClick={() => nav("achievements")}
                  >
                    Достижения
                    <Icon name="arrow" />
                  </button>
                </section>
              </div>
              <section className="card topic-progress">
                <h2>По темам</h2>
                {TOPICS.map((t) => {
                  const ids =
                      coverage.find((c) => c.topic === t.key)?.question_ids ||
                      [],
                    n = ids.filter((id) => s.solved[id]).length;
                  return (
                    <button
                      className="progress-row"
                      key={t.key}
                      onClick={() => nav("catalog/t/" + t.key)}
                    >
                      <span>{t.title}</span>
                      <span className="meter">
                        <span style={{ width: (ids.length ? (n / ids.length) * 100 : 0) + "%" }} />
                      </span>
                      <strong>
                        {n}/{ids.length}
                      </strong>
                      <Icon size={16} />
                    </button>
                  );
                })}
              </section>
              <div className="action-row">
                <button className="primary" onClick={shareReport}>
                  Поделиться отчётом
                  <Icon name="arrow" />
                </button>
                <button className="secondary" onClick={backup}>
                  Сохранить копию
                  <Icon name="download" />
                </button>
              </div>
            </>
          )}
          {page === "achievements" && <Achievements {...shared} />}
          {page === "settings" && (
            <>
              <PageTitle
                eyebrow="НАСТРОЙКИ"
                title="Резервные копии."
              />
              <div className="settings-grid">
                <section className="card">
                  <h2>Резервная копия</h2>
                  <p className="muted">
                    Сохраняй прогресс в JSON для переноса или восстановления.
                  </p>
                  <div className="action-row">
                    <button className="primary" onClick={backup}>
                      Экспорт JSON
                      <Icon name="download" />
                    </button>
                    <button className="secondary" onClick={importBackup}>
                      Импортировать
                    </button>
                  </div>
                </section>
                {recovery && (
                  <section className="card">
                    <h2>Повреждённые данные</h2>
                    <p className="muted">
                      Сохранённая копия при сбое ({Math.max(1, Math.round(recovery.length / 1024))} КБ).
                    </p>
                    <div className="action-row">
                      <button
                        className="secondary"
                        onClick={() =>
                          exportFile(recovery, `physics-recovery-${today()}.json`)
                        }
                      >
                        Скачать
                        <Icon name="download" />
                      </button>
                      <button
                        className="danger outline"
                        onClick={() =>
                          setModal({
                            title: "Удалить повреждённые данные?",
                            text: "Текущий прогресс не изменится.",
                            danger: true,
                            confirm: () => {
                              try {
                                window.localStorage.removeItem(RECOVERY_KEY);
                              } catch {}
                              setRecovery("");
                              setModal(null);
                            },
                          })
                        }
                      >
                        Удалить
                      </button>
                    </div>
                  </section>
                )}
                <section className="card">
                  <h2>Отчёт</h2>
                  <p className="muted">Текстовая сводка по темам и сериям.</p>
                  <button className="secondary" onClick={shareReport}>
                    Поделиться отчётом
                    <Icon name="arrow" />
                  </button>
                </section>
                <section className="card">
                  <h2>Версия</h2>
                  <p className="muted">
                    Физика ЕГЭ · {VERSION} · {TOTAL_QUESTIONS * 2} карточек.
                  </p>
                </section>
                <section className="card">
                  <h2>Сброс прогресса</h2>
                  <p className="muted">
                    Удалит решения, заметки и статистику. Задания останутся.
                  </p>
                  <button
                    className="danger outline"
                    onClick={() =>
                      setModal({
                        title: "Удалить весь прогресс?",
                        text: "Действие необратимо.",
                        danger: true,
                        confirm: () => {
                          setS(fresh());
                          setWorkspaceEpoch((v) => v + 1);
                          setParked({ q: null, lab: null });
                          setTabRoutes({});
                          setModal(null);
                          setNotice("Прогресс сброшен");
                        },
                      })
                    }
                  >
                    Удалить прогресс
                  </button>
                </section>
              </div>
            </>
          )}
          {![
            "home",
            "catalog",
            "q",
            "labs",
            "lab",
            "recipes",
            "progress",
            "achievements",
            "settings",
            "exam",
            "gen",
          ].includes(page) && (
            <Empty title="Раздел не найден" action={() => nav("home")} />
          )}
          </ErrorBoundary>
        </main>
        <footer className="page-footer">
          <span>Физика ЕГЭ</span>
          <span>{VERSION}</span>
        </footer>
      </div>
      <nav className="bottom-nav" aria-label="Навигация телефона">
        {navs.map(([r, i, label]) => (
          <a
            href={"#" + (active === r ? r : tabRoutes[r] || r)}
            onClick={(e) => switchTab(e, r)}
            key={r}
            className={active === r ? "active" : ""}
          >
            <Icon name={i} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const file = e.target.files[0];
          if (file) {
            if (file.size > 6000000) setNotice("Копия больше допустимых 6 МБ");
            else importText(await file.text());
          }
          e.target.value = "";
        }}
      />
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button
            className="icon-button"
            onClick={() => setNotice("")}
            aria-label="Закрыть уведомление"
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <section
            className={"modal card" + (modal.wide ? " wide" : "")}
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
          >
            <div className="section-line">
              <h2>{modal.title}</h2>
              <button
                className="icon-button"
                onClick={() => setModal(null)}
                aria-label="Закрыть"
              >
                <Icon name="close" />
              </button>
            </div>
            {modal.body || <p className="muted">{modal.text}</p>}
            <div className="action-row">
              <button
                className={modal.danger ? "danger" : "primary"}
                onClick={modal.confirm || (() => setModal(null))}
              >
                {modal.confirm ? "Подтвердить" : "Закрыть"}
              </button>
              {modal.confirm && (
                <button className="secondary" onClick={() => setModal(null)}>
                  Отмена
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("app")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
window.__PHYSICS_TEST__ = {
  questions,
  checkAsk,
  checkFinal,
  numeric,
  LAB_DEFS,
  labs,
  VERSION,
  MODELS,
  plainMath,
  mathHtml,
  generate,
  GENERATORS,
  scorePart1,
  testScore,
  examResult,
};
