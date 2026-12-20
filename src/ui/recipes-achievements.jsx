import React, { useState } from "react";
import questions from "../../source-data/questions.json";
import recipes from "../../source-data/recipes.json";
import achievements from "../../source-data/achievements.json";
import { labs } from "../lab-catalog.js";
import { MathText } from "../math.jsx";
import { streak } from "../logic.mjs";
import { reference, pluralTasks } from "./constants.jsx";
import { openRefModal } from "./ref-sheet.jsx";
import { Icon, PageTitle, Empty } from "./primitives.jsx";

export function Recipes({ s, setModal }) {
  const [query, setQuery] = useState(""),
    [opened, setOpened] = useState(null),
    [only, setOnly] = useState(false),
    learned = new Set(
      questions
        .filter((q) => s.guided?.[q.id] || s.solved?.[q.id])
        .map((q) => q.walkthrough?.recipe?.key)
        .filter(Boolean),
    ),
    filtered = (recipes || []).filter(
      (r) =>
        (!only || learned.has(r.key)) &&
        ((r.title || "") + " " + (r.when || "") + " " + (r.points || []).join(" "))
          .toLowerCase()
          .includes((query || "").toLowerCase()),
    );
  return (
    <>
      <PageTitle
        eyebrow="СПРАВОЧНИК"
        title="Коротко о главном."
        text="Справочные материалы, формулы и алгоритмы."
      />
      <div className="button-row" style={{ marginBottom: "18px" }}>
        <button type="button" className="primary" onClick={() => openRefModal(setModal, "tables")}>
          <Icon name="book" size={16} />
          Справочные материалы
        </button>
        <button type="button" className="secondary" onClick={() => openRefModal(setModal, "formulas")}>
          Основные формулы
        </button>
      </div>
      <div className="search">
        <Icon name="search" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Поиск шпаргалок"
          placeholder="Закон, формула или тема"
        />
      </div>
      <div className="tabs">
        <button
          className={!only ? "selected" : ""}
          onClick={() => setOnly(false)}
        >
          Все · {recipes.length}
        </button>
        <button
          className={only ? "selected" : ""}
          onClick={() => setOnly(true)}
        >
          Пройденные · {learned.size}
        </button>
      </div>
      <div className="recipe-list">
        {filtered.map((r) => (
          <section className="card recipe-card" key={r.key}>
            <button
              className="recipe-toggle"
              aria-expanded={opened === r.key}
              onClick={() => setOpened(opened === r.key ? null : r.key)}
            >
              <span>
                <strong>{r.title}</strong>
                <span className="muted small">
                  {learned.has(r.key) ? "Из пройденного" : "Алгоритм решения"}
                </span>
              </span>
              <span className={`recipe-chevron ${opened === r.key ? "open" : ""}`} aria-hidden="true">
                <Icon name="chevron-down" size={18} />
              </span>
            </button>
            {opened === r.key && (
              <div className="recipe-body">
                <MathText content={r.when} />
                <ol>
                  {r.points.map((p, i) => (
                    <li key={i}>
                      <MathText content={p} />
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        ))}
      </div>
      {!filtered.length && (
        <Empty
          title={
            only
              ? "Пока нет пройденных шпаргалок"
              : "Ничего не найдено"
          }
        />
      )}

      <section className="card" style={{ marginTop: "24px" }}>
        <h3>Источники</h3>
        <ul className="muted small" style={{ lineHeight: 1.7, paddingLeft: "18px", margin: "10px 0 0" }}>
          <li><a href="https://doc.fipi.ru/ege/demoversii-specifikacii-kodifikatory/2027/fi_11_2027.zip" target="_blank" rel="noopener noreferrer">ФИПИ · Демо 2027</a> ({questions.filter((q) => q.source?.kind === "fipi_demo_2027").length})</li>
          <li><a href="https://doc.fipi.ru/ege/demoversii-specifikacii-kodifikatory/2025/fi_11_2025.zip" target="_blank" rel="noopener noreferrer">ФИПИ · Демо 2025</a> ({questions.filter((q) => q.source?.kind === "fipi_demo_2025").length})</li>
          <li><a href="https://phys-ege.sdamgia.ru/prob_catalog" target="_blank" rel="noopener noreferrer">Решу ЕГЭ</a> ({questions.filter((q) => q.source?.kind === "sdamgia").length} осн. + {questions.filter((q) => q.walkthrough?.twin?.source?.kind === "sdamgia").length} ан.)</li>
        </ul>
      </section>
    </>
  );
}

export function Achievements({ s, nav }) {
  function amount(a) {
    if (a.group === "tasks") return Object.keys(s.solved).length;
    if (a.group === "guided") return Object.keys(s.guided).length;
    if (a.group === "twins") return Object.keys(s.twins).length;
    if (a.group === "labs") return Object.keys(s.labs).length;
    if (a.group === "streak") return bestStreak(s.days);
    if (a.group === "notes") return Object.keys(s.notes).length;
    return 0;
  }
  const won = achievements.filter((a) => amount(a) >= a.need).length;
  return (
    <>
      <button className="text-link back-link" onClick={() => nav("progress")}>
        <Icon name="back" />
        Прогресс
      </button>
      <PageTitle
        eyebrow="ДОСТИЖЕНИЯ"
        title="Личные достижения."
        text={`${won} из ${achievements.length} открыто`}
      />
      <div className="achievement-grid">
        {achievements.map((a) => {
          const n = amount(a),
            done = n >= a.need;
          return (
            <section
              key={a.id}
              className={"card achievement-card " + (done ? "unlocked" : "")}
            >
              <div className="section-line">
                <span className="achievement-icon">
                  <Icon name={done ? "award" : "lock"} size={26} />
                </span>
                <span className={"badge " + (done ? "solid" : "soft")}>
                  {done
                    ? "Открыто"
                    : Math.min(Math.floor(n), a.need) + " / " + a.need}
                </span>
              </div>
              <h3>{a.title}</h3>
              <p className="muted small">{a.description}</p>
              <div className="meter thin">
                <span
                  style={{ width: Math.min((n / a.need) * 100, 100) + "%" }}
                />
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
