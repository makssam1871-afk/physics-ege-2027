import React, { useEffect, useState, useRef } from "react";
import questions from "../../source-data/questions.json";
import { MathText } from "../math.jsx";
import { getCriteriaForTask } from "../criteria.mjs";
import { answerFormatIssue, checkAsk, checkFinal, numeric } from "../logic.mjs";
import { SelfCheckWizard } from "../practice-extra.jsx";
import { GENERATED_LINES } from "../generators.mjs";
import { Q, EGE_SPEC, TOPIC_BY_ID, optionOrder } from "./constants.jsx";
import { Icon, PageTitle, Empty, Feedback } from "./primitives.jsx";
import { Figure } from "./figures.jsx";
import { SourceDrawer, CriteriaRubric } from "./source-drawer.jsx";

export function Question({
  id,
  variant,
  mode,
  s,
  change,
  activity,
  nav,
  setNotice,
  setModal,
  topicTitle,
}) {
  const q = Q.get(id),
    draftKey = `${variant}:${mode}`,
    [drafts, setDrafts] = useState({}),
    [selectedByTab, setSelectedByTab] = useState({}),
    [feedback, setFeedback] = useState(null),
    [showHint, setShowHint] = useState(false),
    [showSimple, setShowSimple] = useState(false),
    [reviewOpen, setReviewOpen] = useState(false);
  const typed = drafts[draftKey] || "";
  const setTyped = (val) =>
    setDrafts((prev) => ({
      ...prev,
      [draftKey]: typeof val === "function" ? val(prev[draftKey] || "") : val,
    }));
  const selected = selectedByTab[draftKey] || [];
  const setSelected = (updater) =>
    setSelectedByTab((prev) => {
      const cur = prev[draftKey] || [];
      return {
        ...prev,
        [draftKey]: typeof updater === "function" ? updater(cur) : updater,
      };
    });
  useEffect(() => {
    setFeedback(null);
    setShowHint(false);
    setShowSimple(false);
    setReviewOpen(false);
  }, [id, variant, mode]);
  useEffect(() => {
    setDrafts({});
    setSelectedByTab({});
  }, [id]);
  if (!q)
    return <Empty title="Задание не найдено" action={() => nav("catalog")} />;
  const twin = variant === "twin",
    hasTwin = !!(q.walkthrough && q.walkthrough.twin),
    data = (twin && hasTwin) ? q.walkthrough.twin : q,
    steps = (twin && q.walkthrough?.twin?.steps)
      ? q.walkthrough.twin.steps
      : (q.walkthrough?.steps || []),
    fullWriteup = twin
      ? (q.walkthrough?.twin?.writeup || q.walkthrough?.writeup)
      : q.walkthrough?.writeup,
    runKey = `${id}:${variant}`,
    run = s.runs[runKey] || { index: 0, passed: {} },
    index = steps.length > 0 ? Math.min(Math.max(run.index || 0, 0), steps.length - 1) : 0,
    step = steps[index] || {},
    ask = step.ask || {},
    done = !!run.finished;
  const canonicalAnswer = twin
      ? (q.walkthrough?.twin?.answer ?? q.correct_answer)
      : q.correct_answer,
    answerRules = twin
      ? (q.walkthrough?.twin?.answerSpec || q.walkthrough?.answerSpec)
      : q.walkthrough?.answerSpec,
    reviewOnly =
      q.task_number >= 21 ||
      ((twin || q.type === "text") &&
        answerRules?.kind !== "digits" &&
        numeric(canonicalAnswer) === null);
  const relevantFigure = twin ? (data?.figure || null) : q.figure,
    mediaId = twin ? (data?.media_file_id || null) : q.media_file_id,
    criteria = getCriteriaForTask(q.task_number),
    scSpec = (twin ? q.walkthrough?.twin?.selfcheck : null) || q.walkthrough?.selfcheck || null,
    currentScore = s.scores?.[`${id}:${variant}`] ?? (variant === "main" ? s.scores?.[id] : undefined);
  function bad() {
    change((n) => {
      n.errors[id] = (n.errors[id] || 0) + 1;
      n.needsReview = n.needsReview || {};
      n.needsReview[id] = true;
      activity(n);
    });
  }
  function attempt(value) {
    if (run.passed?.[index] || feedback?.ok) return;
    const slip =
      ask.kind === "number" && numeric(value) === null
        ? "Нужно число: цифры, запятая или точка, при необходимости минус. Единицы писать не нужно."
        : ask.kind === "digits" && !/\d/.test(String(value))
          ? "Нужна последовательность цифр."
          : null;
    if (slip) {
      setFeedback({ ok: false, label: "Проверь запись ответа", text: slip });
      return;
    }
    const right = checkAsk(ask, value);
    if (right) {
      change((n) => {
        const r = n.runs[runKey] || { index: 0, passed: {} };
        r.passed[index] = true;
        n.runs[runKey] = r;
        activity(n);
      });
      setFeedback({
        ok: true,
        text: step.after || "Верно. Можно двигаться дальше.",
      });
    } else {
      bad();
      const option =
        ask.kind === "choice" ? ask.options?.[Number(value)] : null;
      const numVal = numeric(value);
      const mistake =
        ask.kind === "number" && numVal !== null
          ? ask.mistakes?.find((x) => {
              const mv = numeric(x.value);
              return mv !== null && Math.abs(mv - numVal) <= Math.max(1e-9, Math.abs(mv) * 1e-6);
            })
          : null;
      setFeedback({
        ok: false,
        text:
          option?.why ||
          mistake?.why ||
          mistake?.hint ||
          "Пока не сходится. Проверь условие, единицы и вычисления.",
      });
    }
  }
  function next() {
    if (index === steps.length - 1) {
      change((n) => {
        const r = n.runs[runKey] || { index: 0, passed: {} };
        r.finished = true;
        n.runs[runKey] = r;
        if (!twin) n.guided[id] = true;
        activity(n);
      });
      setFeedback(null);
    } else {
      change((n) => {
        const r = n.runs[runKey] || { index: 0, passed: {} };
        r.index = index + 1;
        n.runs[runKey] = r;
      });
      setFeedback(null);
      setTyped("");
      setShowHint(false);
      setShowSimple(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
  function saveFinal(manual = false) {
    if (manual && currentScore === 0) {
      setFeedback({
        ok: false,
        label: "Нужна доработка",
        text: "Вы поставили 0 баллов по критериям. Сверь решение с эталоном и доработай рассуждение, чтобы засчитать задачу.",
      });
      return;
    }
    change((n) => {
      if (twin) n.twins[id] = true;
      else {
        n.solved[id] = true;
        if (n.needsReview) delete n.needsReview[id];
      }
      activity(n, twin ? null : id);
    });
    setFeedback({
      ok: true,
      label: manual ? "Сверено самостоятельно" : undefined,
      text: manual
        ? "Отмечено самостоятельно."
        : "Ответ принят.",
    });
  }
  function finalCheck() {
    const value =
      q.type === "multiple_choice" && !twin ? selected.join("") : typed;
    const issue = answerFormatIssue(q, variant, value);
    if (issue) {
      setFeedback({ ok: false, label: "Проверь запись ответа", text: issue + " Ошибкой не считается." });
      return;
    }
    if (checkFinal(q, variant, value)) saveFinal();
    else {
      bad();
      setFeedback({
        ok: false,
        text: "Не сходится. Проверь подстановку, единицы и формат.",
      });
    }
  }
  function note() {
    setModal({
      title: "Заметка",
      body: (
        <textarea
          id="local-note"
          aria-label="Текст заметки"
          defaultValue={s.notes[id] || ""}
          rows="5"
          maxLength="4000"
          placeholder="Идея или формула…"
        />
      ),
      confirm: () => {
        const value = document.getElementById("local-note").value.trim();
        change((n) => {
          if (value) n.notes[id] = value;
          else delete n.notes[id];
        });
        setModal(null);
        setNotice("Заметка сохранена");
      },
    });
  }
  return (
    <>
      <div className="question-top">
        <button
          className="back-button"
          onClick={() => nav("catalog/n/" + q.task_number)}
        >
          <Icon name="back" />К заданиям
        </button>
        <span className="muted small">
          {(() => {
            const spec = EGE_SPEC[q.task_number]?.title;
            const topic = topicTitle(id);
            return !spec || spec === topic ? topic : `${spec} · ${topic}`;
          })()}
        </span>
      </div>
      <div className="question-title-row">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <h1>Задание №{q.task_number}</h1>
          {EGE_SPEC[q.task_number]?.pts && (
            <span className={`badge ${EGE_SPEC[q.task_number]?.part === 2 ? "solid" : "soft"}`}>
              {EGE_SPEC[q.task_number].pts}
            </span>
          )}
        </div>
        <button
          className="icon-button"
          onClick={note}
          aria-label="Заметка к заданию"
        >
          <Icon name="note" />
        </button>
      </div>
      <div className="tabs question-tabs">
        <button
          className={!twin && mode === "guided" ? "selected" : ""}
          onClick={() => nav(`q/${id}/main/guided`)}
        >
          Разбор
        </button>
        <button
          className={!twin && mode === "practice" ? "selected" : ""}
          onClick={() => nav(`q/${id}/main/practice`)}
        >
          Практика
        </button>
        <button
          className={twin ? "selected" : ""}
          onClick={() => nav(`q/${id}/twin/practice`)}
        >
          Аналог
        </button>
      </div>
      <div className="exercise-grid">
        <section className="card condition-card">
          <div className="section-line">
            <span className="eyebrow">
              {twin ? "ПОХОЖАЯ ЗАДАЧА" : "УСЛОВИЕ"}
            </span>
            <span className="badge soft">
              {twin ? "Тренировка" : topicTitle(id)}
            </span>
          </div>
          <MathText content={data?.content || q.content} />
          <Figure figure={relevantFigure} mediaId={mediaId} />
          {((data?.tags || q.tags) && (data?.tags || q.tags).length > 0) && (
            <details className="tags-drawer">
              <summary className="tags-drawer-summary">
                <Icon name="tag" size={15} />
                <span>Темы и кодификатор ({(data?.tags || q.tags).length})</span>
                <span className="tags-drawer-arrow" aria-hidden="true">
                  <Icon name="chevron-down" size={14} />
                </span>
              </summary>
              <div className="tags-drawer-list">
                {(data?.tags || q.tags).map((t) => (
                  <button
                    type="button"
                    key={t}
                    className="badge outline tag-badge"
                    onClick={() => nav(`catalog/tag/${encodeURIComponent(t.replace(/^#/, ""))}`)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </details>
          )}
          <SourceDrawer source={data?.source || q.source} question={q} twin={twin} />
        </section>
        <section className="card answer-card">
          {mode === "guided" ? (
            done ? (
              <>
                <span className="completion-icon">
                  <Icon name="check" size={28} />
                </span>
                <h2>Разбор завершён.</h2>
                <p className="muted">
                  Теперь попробуй решить задачу без подсказок или закрепи метод
                  на аналоге.
                </p>
                {fullWriteup && (
                  <details className="solution-writeup">
                    <summary>Полное решение</summary>
                    <MathText content={fullWriteup} />
                  </details>
                )}
                {scSpec && (
                  <SelfCheckWizard
                    line={q.task_number}
                    spec={scSpec}
                    saved={s.scores?.[`${id}:${variant}`]}
                    onSave={(sc) =>
                      change((n) => {
                        n.scores = n.scores || {};
                        n.scores[`${id}:${variant}`] = sc;
                        activity(n);
                      })
                    }
                  />
                )}
                {criteria && !scSpec && (
                  <CriteriaRubric
                    criteria={criteria}
                    score={s.scores?.[`${id}:${variant}`] ?? (variant === "main" ? s.scores?.[id] : undefined)}
                    onSelectScore={(sc) =>
                      change((n) => {
                        n.scores = n.scores || {};
                        const sk = `${id}:${variant}`;
                        if (sc === undefined) {
                          delete n.scores[sk];
                          if (variant === "main") delete n.scores[id];
                        } else n.scores[sk] = sc;
                        activity(n);
                      })
                    }
                  />
                )}
                <button
                  className="primary"
                  onClick={() => nav(`q/${id}/${variant}/practice`)}
                >
                  Перейти к практике
                  <Icon />
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    change((n) => {
                      n.runs[runKey] = { index: 0, passed: {} };
                    });
                    setFeedback(null);
                  }}
                >
                  Пройти разбор заново
                </button>
              </>
            ) : (
              <>
                <div className="section-line">
                  <span className="eyebrow">
                    ШАГ {index + 1} ИЗ {steps.length}
                  </span>
                  <span className="muted small">
                    {Math.round(((index + 1) / steps.length) * 100)}%
                  </span>
                </div>
                <div className="meter thin">
                  <span
                    style={{ width: ((index + 1) / steps.length) * 100 + "%" }}
                  />
                </div>
                {step.title && <h2>{step.title}</h2>}
                <MathText content={ask.prompt} className="ask-prompt" />
                {step.say && (run.passed?.[index] || feedback?.ok) && (
                  <div className="step-explanation-box">
                    <div className="step-explanation-title">
                      <Icon name="check" size={14} />
                      <span>Пояснение к шагу:</span>
                    </div>
                    <MathText content={step.say} />
                  </div>
                )}
                {ask.kind === "choice" ? (
                  <div className="answer-options">
                    {optionOrder(
                      ask.options.length,
                      id * 71 + index * 13 + (twin ? 197 : 0),
                    ).map((i, j) => {
                      const o = ask.options[i];
                      const isPassed = Boolean(run.passed?.[index] || feedback?.ok);
                      return (
                        <button
                          key={i}
                          data-option-index={i}
                          className={
                            "answer-option " +
                            (isPassed && o.correct ? "correct " : "") +
                            (isPassed && !o.correct ? "disabled-option " : "")
                          }
                          disabled={isPassed}
                          onClick={() => attempt(i)}
                        >
                          <span className="option-letter">
                            {String.fromCharCode(65 + j)}
                          </span>
                          <MathText content={o.text} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <form
                    className="answer-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      attempt(typed);
                    }}
                  >
                    <label htmlFor="step-answer">
                      {ask.kind === "digits"
                        ? "Последовательность цифр"
                        : "Ответ"}
                      {ask.unit ? " · " + ask.unit : ""}
                    </label>
                    <input
                      id="step-answer"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      inputMode={ask.kind === "number" ? "decimal" : "text"}
                      placeholder={
                        ask.kind === "number" ? "Введи число" : "Введи ответ"
                      }
                      disabled={!!run.passed?.[index]}
                      autoComplete="off"
                    />
                    <button
                      className="primary"
                      disabled={!typed.trim() || !!run.passed?.[index]}
                      type="submit"
                    >
                      Проверить
                      <Icon name="check" />
                    </button>
                  </form>
                )}
                {(feedback || run.passed?.[index]) && (
                  <Feedback
                    {...(feedback || {
                      ok: true,
                      text: step.after || "Верно.",
                    })}
                  />
                )}
                <div className="hint-actions">
                  {step.hint && (
                    <button
                      className="text-link"
                      onClick={() => setShowHint(!showHint)}
                    >
                      {showHint ? "Скрыть подсказку" : "Подсказка"}
                    </button>
                  )}
                  {step.simpler && (
                    <button
                      className="text-link"
                      onClick={() => setShowSimple(!showSimple)}
                    >
                      {showSimple ? "Скрыть объяснение" : "Объяснить проще"}
                    </button>
                  )}
                </div>
                {showHint && (
                  <div className="hint-box">
                    <MathText content={step.hint} />
                  </div>
                )}
                {showSimple && (
                  <div className="hint-box">
                    <MathText content={step.simpler} />
                  </div>
                )}
                {run.passed?.[index] && (
                  <button className="primary next-button" onClick={next}>
                    {index === steps.length - 1
                      ? "Завершить разбор"
                      : "Следующий шаг"}
                    <Icon />
                  </button>
                )}
              </>
            )
          ) : (
            <>
              <span className="eyebrow">ТЕПЕРЬ ТВОЯ ОЧЕРЕДЬ</span>
              <h2>{twin ? "Закрепи метод." : "Проверь себя."}</h2>
              {reviewOnly ? (
                <>
                  <p className="muted">
                    Запиши собственное решение, затем сравни его с эталоном.
                    Развёрнутые ответы здесь не оцениваются автоматически.
                  </p>
                  {criteria && !scSpec && (
                    <CriteriaRubric
                      criteria={criteria}
                      score={s.scores?.[`${id}:${variant}`] ?? (variant === "main" ? s.scores?.[id] : undefined)}
                      onSelectScore={(sc) =>
                        change((n) => {
                          n.scores = n.scores || {};
                          const sk = `${id}:${variant}`;
                          if (sc === undefined) {
                            delete n.scores[sk];
                            if (variant === "main") delete n.scores[id];
                          } else n.scores[sk] = sc;
                          activity(n);
                        })
                      }
                    />
                  )}
                  <label className="review-draft">
                    Твоё решение
                    <textarea
                      aria-label="Черновик решения"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      rows={4}
                      placeholder="Ход рассуждения и итог"
                    />
                  </label>
                  <p className="muted small">
                    Черновик остаётся при переключении вкладок задания и нижних
                    вкладок. Для хранения после закрытия приложения используй
                    заметку к заданию.
                  </p>
                  <button
                    className="primary next-button"
                    onClick={() => setReviewOpen(!reviewOpen)}
                  >
                    {reviewOpen ? "Скрыть эталон" : "Сравнить с эталоном"}
                  </button>
                  {reviewOpen && (
                    <div className="hint-box">
                      <span className="eyebrow">ЭТАЛОН ДЛЯ СВЕРКИ</span>
                      <MathText content={String(canonicalAnswer)} />
                      {fullWriteup && (
                        <div className="solution-writeup">
                          <h3>Подробное обоснование</h3>
                          <MathText content={fullWriteup} />
                        </div>
                      )}
                      {scSpec ? (
                        <SelfCheckWizard
                          line={q.task_number}
                          spec={scSpec}
                          saved={s.scores?.[`${id}:${variant}`]}
                          onSave={(sc) =>
                            change((n) => {
                              n.scores = n.scores || {};
                              n.scores[`${id}:${variant}`] = sc;
                              activity(n);
                            })
                          }
                        />
                      ) : null}
                      <button
                        className="secondary next-button"
                        disabled={!typed.trim() && (s.scores?.[`${id}:${variant}`] ?? (variant === "main" ? s.scores?.[id] : undefined)) === undefined}
                        onClick={() => saveFinal(true)}
                      >
                        Отметить как сверенное
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="muted">
                    {q.type === "multiple_choice" && !twin
                      ? "Выбери все подходящие утверждения."
                      : "Введи ответ без единиц измерения. Десятичную дробь можно вводить через запятую."}
                  </p>
                  <form
                    className="answer-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      finalCheck();
                    }}
                  >
                    {q.type === "multiple_choice" && !twin ? (
                      <div className="answer-options">
                        {q.options.map((o, i) => (
                          <button
                            type="button"
                            className={
                              "answer-option " +
                              (selected.includes(String(i + 1))
                                ? "selected"
                                : "")
                            }
                            key={i}
                            aria-pressed={selected.includes(String(i + 1))}
                            onClick={() =>
                              setSelected((old) =>
                                old.includes(String(i + 1))
                                  ? old.filter((x) => x !== String(i + 1))
                                  : [...old, String(i + 1)],
                              )
                            }
                          >
                            <span className="option-letter">{i + 1}</span>
                            <MathText content={o} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <>
                        {q.type === "fill_blank" && !twin && (
                          <div className="fill-legend">
                            <p className="muted small">
                              Запиши цифры в порядке величин из условия:
                            </p>
                            {q.options.map((o, i) => (
                              <div key={i}>
                                <span>{i + 1}.</span>
                                <MathText content={o} />
                              </div>
                            ))}
                          </div>
                        )}
                        <label htmlFor="final-answer">
                          Ответ{twin && data?.unit ? " · " + data.unit : ""}
                        </label>
                        <input
                          id="final-answer"
                          value={typed}
                          onChange={(e) => setTyped(e.target.value)}
                          autoComplete="off"
                          inputMode="text"
                          placeholder="Введи ответ"
                        />
                      </>
                    )}
                    <button
                      className="primary"
                      type="submit"
                      disabled={
                        q.type === "multiple_choice" && !twin
                          ? !selected.length
                          : !typed.trim()
                      }
                    >
                      Проверить
                      <Icon name="check" />
                    </button>
                  </form>
                </>
              )}
              {feedback && <Feedback {...feedback} />}
              {GENERATED_LINES.includes(q.task_number) && (
                <button className="secondary next-button gen-link" onClick={() => nav("gen/" + q.task_number)}>
                  Аналог с новыми числами
                  <Icon name="refresh" />
                </button>
              )}
              {!reviewOnly && fullWriteup && (feedback || (twin ? s.twins[id] : s.solved[id])) && (
                <details className="solution-writeup">
                  <summary>Полное решение</summary>
                  <h3>Подробное обоснование</h3>
                  <MathText content={fullWriteup} />
                </details>
              )}
              <button
                className="secondary"
                onClick={() => nav(`q/${id}/${variant}/guided`)}
              >
                Открыть пошаговый разбор
              </button>
              {feedback?.ok && (
                <button
                  className="text-link next-button"
                  onClick={() => {
                    const ordered = [...questions].sort(
                        (a, b) => a.task_number - b.task_number || a.id - b.id,
                      ),
                      pos = ordered.findIndex((x) => x.id === id),
                      nextQItem = ordered.length > 1 ? ordered[(pos + 1) % ordered.length] : null;
                    if (nextQItem && nextQItem.id !== id) {
                      nav(`q/${nextQItem.id}/main/practice`);
                    }
                  }}
                >
                  Следующая задача
                  <Icon />
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
