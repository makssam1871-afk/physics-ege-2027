import React, { useState } from "react";
import questions from "../../source-data/questions.json";
import catalogue from "../../source-data/catalogue.json";
import coverage from "../../source-data/coverage.json";
import { MathText } from "../math.jsx";
import { GENERATED_LINES } from "../generators.mjs";
import { EGE_SPEC, TOPIC_BY_ID, TOTAL_QUESTIONS, TOPICS, pluralTasks } from "./constants.jsx";
import { Icon, PageTitle, Empty, StarRating } from "./primitives.jsx";

export function Catalog({ s, nav, segments }) {
  const [query, setQuery] = useState(""),
    [tab, setTab] = useState("numbers");
  const type = segments[1],
    key = segments[2];
  let list = questions,
    heading = "Все задания";
  if (type === "n") {
    list = list.filter((q) => q.task_number === Number(key));
    const spec = EGE_SPEC[key];
    heading = spec ? `№ ${key} · ${spec.title} (${spec.pts})` : "Номер " + key;
  } else if (type === "t") {
    const ids = new Set(
      coverage.find((c) => c.topic === key)?.question_ids || [],
    );
    list = list.filter((q) => ids.has(q.id));
    heading = TOPICS.find((t) => t.key === key)?.title || "Тема";
  } else if (type === "s") {
    const sec = catalogue.sections.find((x) => x.key === key),
      ids = new Set(
        (sec?.topics || []).flatMap(
          (t) => coverage.find((c) => c.topic === t.key)?.question_ids || [],
        ),
      );
    list = list.filter((q) => ids.has(q.id));
    heading = sec?.title || "Раздел";
  } else if (type === "review") {
    list = list.filter((q) => (s.needsReview ? s.needsReview[q.id] : (!s.solved[q.id] && s.errors[q.id] > 0)));
    heading = "Повторение";
    if (!list.length)
      list = questions.filter((q) => s.solved[q.id]).slice(0, 10);
    if (!list.length) list = questions.slice(0, 10);
  } else if (type === "tag") {
    const rawTag = decodeURIComponent(key);
    const tagQuery = rawTag.startsWith("#") ? rawTag : "#" + rawTag;
    list = list.filter((q) => (q.tags || []).includes(tagQuery));
    heading = "Тег " + tagQuery;
  }
  if (query.trim())
    list = list.filter((q) =>
      (q.content + " " + (TOPIC_BY_ID[q.id]?.title || "") + " " + (q.tags || []).join(" "))
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  list = [...list].sort((a, b) => a.task_number - b.task_number || a.id - b.id);
  return (
    <>
      <PageTitle
        eyebrow="БАНК ЗАДАНИЙ"
        title={type ? heading : "Выбери задачу."}
        className={type === "tag" ? "tag-page-heading" : ""}
        text={
          type
            ? pluralTasks(list.length)
            : "Все 26 номеров ЕГЭ по физике. Выбери тему или номер."
        }
      />
      <div className="button-row catalog-actions">
        {type === "n" && GENERATED_LINES.includes(Number(key)) && (
          <button className="secondary" onClick={() => nav("gen/" + key)}>
            Новые числа для №{key}
            <Icon name="refresh" />
          </button>
        )}
        {!type && (
          <button className="secondary" onClick={() => nav("exam")}>
            Пробный вариант · 26 заданий
            <Icon name="clock" />
          </button>
        )}
      </div>
      <div className="search">
        <Icon name="search" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Найти по условию или теме"
          aria-label="Поиск заданий"
        />
        {query && (
          <button
            className="icon-button"
            onClick={() => setQuery("")}
            aria-label="Очистить поиск"
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {!type && !query && (
        <>
          <div className="tabs">
            <button
              className={tab === "numbers" ? "selected" : ""}
              onClick={() => setTab("numbers")}
            >
              По номерам
            </button>
            <button
              className={tab === "topics" ? "selected" : ""}
              onClick={() => setTab("topics")}
            >
              По темам
            </button>
          </div>
          {tab === "numbers" ? (
            <>
              <div className="catalog-part-heading">
                <h3>Часть 1: Краткий ответ (№ 1–20)</h3>
                <span className="muted">28 первичных баллов</span>
              </div>
              <div className="number-grid">
                {Array.from({ length: 20 }, (_, i) => {
                  const n = i + 1,
                    spec = EGE_SPEC[n],
                    total = questions.filter((q) => q.task_number === n).length,
                    c = questions.filter(
                      (q) => q.task_number === n && s.solved[q.id],
                    ).length;
                  return (
                    <button
                      className="number-card"
                      key={n}
                      onClick={() => nav("catalog/n/" + n)}
                    >
                      <div className="number-card-top">
                        <span className="number-card-num">№ {n}</span>
                        <span className="number-card-pts">{spec.pts}</span>
                      </div>
                      <span className="number-card-title">{spec.title}</span>
                      <span className="muted small">{c > 0 ? `Решено ${c} из ${total}` : pluralTasks(total)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="catalog-part-heading">
                <h3>Часть 2: Развёрнутое решение (№ 21–26)</h3>
                <span className="muted">17 первичных баллов</span>
              </div>
              <div className="number-grid">
                {Array.from({ length: 6 }, (_, i) => {
                  const n = i + 21,
                    spec = EGE_SPEC[n],
                    total = questions.filter((q) => q.task_number === n).length,
                    c = questions.filter(
                      (q) => q.task_number === n && s.solved[q.id],
                    ).length;
                  return (
                    <button
                      className="number-card"
                      key={n}
                      onClick={() => nav("catalog/n/" + n)}
                    >
                      <div className="number-card-top">
                        <span className="number-card-num">№ {n}</span>
                        <span className="number-card-pts part2">{spec.pts}</span>
                      </div>
                      <span className="number-card-title">{spec.title}</span>
                      <span className="muted small">{c > 0 ? `Решено ${c} из ${total}` : pluralTasks(total)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="topic-grid">
              {TOPICS.map((t) => {
                const cov = coverage.find((c) => c.topic === t.key);
                const actualTotal = cov ? cov.question_ids.length : (t.total || 0);
                const actualSolved = cov ? cov.question_ids.filter((id) => s.solved[id]).length : 0;
                return (
                  <button
                    className="card topic-tile"
                    key={t.key}
                    onClick={() => nav("catalog/t/" + t.key)}
                  >
                    <h3>{t.title}</h3>
                    <span className="muted small">{actualSolved} / {pluralTasks(actualTotal)}</span>
                    <Icon />
                  </button>
                );
              })}
            </div>
          )}
          <div className="section-title">
            <h2>Весь банк</h2>
            <span className="muted small">{pluralTasks(TOTAL_QUESTIONS)}</span>
          </div>
        </>
      )}
      {type && (
        <button className="text-link back-link" onClick={() => nav("catalog")}>
          <Icon name="back" size={17} />
          Весь банк заданий
        </button>
      )}
      <div className="question-list">
        {list.slice(0, type || query ? 300 : 20).map((q) => (
          <button
            className="card question-row"
            key={q.id}
            onClick={() => nav(`q/${q.id}/main/guided`)}
          >
            <span
              className={"question-number " + (s.solved[q.id] ? "is-done" : "")}
            >
              {s.solved[q.id] ? <Icon name="check" /> : q.task_number}
            </span>
            <div className="question-preview">
              <div className="question-meta">
                <strong>Задание №{q.task_number} · {EGE_SPEC[q.task_number]?.pts || ""}</strong>
                <span>{EGE_SPEC[q.task_number]?.title ? `${EGE_SPEC[q.task_number].title} · ` : ""}{q.source ? (q.source.short_title || q.source.title) : TOPIC_BY_ID[q.id]?.title}</span>
              </div>
              <MathText content={q.content.split("\n\n")[0]} />
            </div>
            <span className="question-status">
              {s.solved[q.id] ? "Решено" : s.guided[q.id] ? "Разобрано" : ""}
              <Icon size={17} />
            </span>
          </button>
        ))}
      </div>
      {!list.length && <Empty title="Ничего не найдено" />}
      {!type && !query && (
        <p className="muted small center">
          Показаны первые 20 заданий. Выбери номер или тему, чтобы открыть
          остальные.
        </p>
      )}
    </>
  );
}
