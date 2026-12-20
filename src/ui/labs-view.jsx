import React, { useState, useEffect } from "react";
import { labs, LAB_GROUPS } from "../lab-catalog.js";
import { MathText } from "../math.jsx";
import { LAB_DEFS } from "./constants.jsx";
import { Icon, PageTitle, Empty, Feedback, StarRating } from "./primitives.jsx";

const GROUP_ICONS = {
  motion: "M4 17l6 -6l4 4l6 -8 M14 7h6v6",
  equilibrium: "M12 3v18 M5 8h14 M6 8l-3 7h6l-3 -7 M18 8l-3 7h6l-3 -7",
  thermal: "M10 13.5a4 4 0 1 0 4 0v-8.5a2 2 0 0 0 -4 0z M12 9v8",
  electric: "M13 3l-8 10h6l-1 8l8 -10h-6z",
  light: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M12 2v3 M12 19v3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1l2.1 -2.1 M17 7l2.1 -2.1",
  tools: "M4 20l16 -16 M4 20h6 M4 20v-6 M14 4h6v6",
};

function GroupGlyph({ group, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={GROUP_ICONS[group] || GROUP_ICONS.motion} />
    </svg>
  );
}

export function LabLibrary({ s, nav }) {
  const [group, setGroup] = useState("all"),
    [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const completedCount = labs.filter((l) => s.labs[l.key]).length;
  const filtered = labs.filter(
    (l) =>
      (group === "all" || l.group === group) &&
      (!normalized ||
        (l.title + " " + l.description + " " + l.groupTitle)
          .toLowerCase()
          .includes(normalized)),
  );

  return (
    <>
      <PageTitle
        eyebrow="ЛАБОРАТОРИЯ"
        title="Интерактивные опыты."
        text="Меняй параметры прямо на схеме или ползунками — смотри, как реагирует физика."
      />

      <section className="lab-summary-strip">
        <div>
          <strong>{completedCount} из {labs.length}</strong>
          <span className="muted small">опытов пройдено</span>
        </div>
        <div className="meter thin">
          <span style={{ width: (labs.length ? (completedCount / labs.length) * 100 : 0) + "%" }} />
        </div>
      </section>

      <div className="search">
        <Icon name="search" />
        <input
          aria-label="Поиск опытов"
          placeholder="Тема, закон или величина"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            className="icon-button"
            aria-label="Очистить поиск"
            onClick={() => setQuery("")}
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </div>

      <div className="lab-chip-bar" role="group" aria-label="Темы лаборатории">
        {[{ key: "all", title: "Все" }, ...LAB_GROUPS].map((g) => (
          <button
            type="button"
            key={g.key}
            className={"lab-filter-chip " + (group === g.key ? "active" : "")}
            onClick={() => setGroup(g.key)}
            aria-pressed={group === g.key}
          >
            {g.key !== "all" && <GroupGlyph group={g.key} size={14} />}
            <span>{g.title}</span>
          </button>
        ))}
      </div>

      {LAB_GROUPS.filter((g) => group === "all" || group === g.key).map((g) => {
        const items = filtered.filter((l) => l.group === g.key);
        return items.length ? (
          <section
            className="lab-topic"
            key={g.key}
            aria-labelledby={"lab-group-" + g.key}
          >
            <div className="lab-group-heading">
              <h2 id={"lab-group-" + g.key}>{g.title}</h2>
              <p className="muted small">{g.caption}</p>
            </div>
            <div className="lab-compact-grid">
              {items.map((l) => {
                const done = s.labs[l.key];
                const roundsCount = LAB_DEFS[l.key]?.rounds?.length || 3;
                return (
                  <button
                    className={"card lab-tile-compact " + (done ? "is-done" : "")}
                    key={l.key}
                    onClick={() => nav("lab/" + l.key)}
                  >
                    <div className="lab-tile-top">
                      <span className="lab-tile-icon">
                        <GroupGlyph group={l.group} size={18} />
                      </span>
                      {done ? (
                        <StarRating count={done.stars} total={3} size={14} />
                      ) : (
                        <span className="lab-tile-meta">{roundsCount} эт.</span>
                      )}
                    </div>
                    <h3>{l.title}</h3>
                    <span className="muted small lab-tile-desc">{l.description}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null;
      })}
      {!filtered.length && <Empty title="Опыт не найден" />}
    </>
  );
}

export function Lab({ labKey, s, change, activity, nav, active }) {
  const lab = labs.find((l) => l.key === labKey),
    def = LAB_DEFS[labKey],
    saved = s.runs["lab:" + labKey] || {},
    [round, setRound] = useState(
      Math.min(saved.round || 0, (def?.rounds.length || 1) - 1),
    ),
    [solved, setSolved] = useState(false),
    [misses, setMisses] = useState(saved.misses || 0),
    [tries, setTries] = useState(0),
    [feedback, setFeedback] = useState(null),
    [finished, setFinished] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [labKey]);

  if (!lab || !def)
    return <Empty title="Опыт не найден" action={() => nav("labs")} />;

  const Round = def.Round,
    totalRounds = def.rounds.length,
    starCount = misses <= 1 ? 3 : misses <= 4 ? 2 : 1;

  function attempt(ok, text) {
    setFeedback({ ok, text });
    if (ok) setSolved(true);
    else {
      setMisses((n) => n + 1);
      setTries((n) => n + 1);
    }
  }

  function next(skipped = false) {
    const nextMisses = skipped ? misses + 2 : misses;
    const finalStars = nextMisses <= 1 ? 3 : nextMisses <= 4 ? 2 : 1;
    if (skipped) setMisses(nextMisses);
    if (round === totalRounds - 1) {
      change((n) => {
        n.labs[labKey] = {
          stars: Math.max(n.labs[labKey]?.stars || 0, finalStars),
          completedAt: new Date().toISOString(),
        };
        delete n.runs["lab:" + labKey];
        activity(n);
      });
      setFinished(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const r = round + 1;
      setRound(r);
      setSolved(false);
      setTries(0);
      setFeedback(null);
      change((n) => {
        n.runs["lab:" + labKey] = { round: r, misses: nextMisses };
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <>
      <button className="text-link back-link" onClick={() => nav("labs")}>
        <Icon name="back" />В лабораторию
      </button>
      <PageTitle eyebrow={lab.groupTitle} title={lab.title} />
      <section className="card lab-card">
        {finished ? (
          <div className="lab-complete">
            <StarRating count={starCount} total={3} size={36} className="lab-stars" />
            <h2>Опыт пройден</h2>
            <MathText content={def.takeaway || ""} />
            <div className="action-row">
              <button className="primary" onClick={() => nav("labs")}>
                К другим опытам
                <Icon />
              </button>
              <button
                className="secondary"
                onClick={() => {
                  change((n) => {
                    if (n.runs) delete n.runs["lab:" + labKey];
                  });
                  setFinished(false);
                  setRound(0);
                  setMisses(0);
                  setTries(0);
                  setSolved(false);
                  setFeedback(null);
                }}
              >
                Ещё раз
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="lab-stage-head">
              <div className="lab-stepper" aria-label={`Этап ${round + 1} из ${totalRounds}`}>
                {Array.from({ length: totalRounds }, (_, i) => {
                  const isDone = i < round || (i === round && solved);
                  const isCur = i === round && !solved;
                  return (
                    <span
                      key={i}
                      className={
                        "lab-step-dot " +
                        (isDone ? "done" : isCur ? "current" : "")
                      }
                    >
                      {isDone ? <Icon name="check" size={14} /> : i + 1}
                    </span>
                  );
                })}
              </div>
              <span className="muted small">
                {misses === 0 ? "Без ошибок" : `Ошибок: ${misses}`}
              </span>
            </div>

            <div className="lab-goal-box">
              <span className="eyebrow">ЗАДАЧА · ЭТАП {round + 1}</span>
              <MathText content={def.rounds[round].goal} className="lab-goal" />
            </div>

            <div className="lab-canvas">
              <Round
                key={round}
                round={round}
                active={active}
                solved={solved}
                onTry={attempt}
                onRetry={() => setFeedback(null)}
                feedback={feedback ? <Feedback {...feedback} /> : null}
              />
            </div>

            {solved && (
              <button className="primary next-button lab-next-cta" onClick={() => next(false)}>
                {round === totalRounds - 1 ? "Завершить опыт" : "Следующий этап"}
                <Icon />
              </button>
            )}
            {!solved && tries >= 2 && (
              <button className="text-link next-button" onClick={() => next(true)}>
                Пропустить этап (−1 звезда)
                <Icon />
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}
