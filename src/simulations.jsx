import React, { useState, useEffect } from "react";
import { MODELS, initialControls, evaluateModel } from "./physics-models.mjs";
import { MathText } from "./math.jsx";
import { LiveScene } from "./live-scenes.jsx";
import { ExactControls } from "./lab-controls.jsx";

const fmt = (n) =>
  typeof n === "number"
    ? Number(n.toPrecision(5)).toLocaleString("ru-RU", {
        maximumFractionDigits: 6,
      })
    : n;

function smartFeedback(labKey, m, r, s, d, round) {
  const wrong = [];
  if (labKey === "newton") {
    if (r.left !== undefined && Math.abs(s.left - r.left) > 1e-6)
      wrong.push(`сила влево сейчас ${fmt(s.left)} Н, нужна ${r.left} Н`);
    if (r.right !== undefined && Math.abs(s.right - r.right) > 1e-6)
      wrong.push(`сила вправо сейчас ${fmt(s.right)} Н, нужна ${r.right} Н`);
    if (!wrong.length && Math.abs(d.result - r.result) > 1e-6)
      wrong.push(`равнодействующая сейчас ${fmt(d.result)} Н (${d.result >= 0 ? "вправо" : "влево"})`);
  } else if (labKey === "motion-graph") {
    if (round === 0 && Math.abs(s.a) > 1e-6) wrong.push("для равномерного движения нужно ускорение $a = 0$");
    if (round === 1 && Math.abs(s.v) > 1e-6) wrong.push("при старте из покоя нужно $v_0 = 0$");
    if (round === 2 && Math.abs(s.v - 4) > 1e-6) wrong.push("начальная скорость должна быть $v_0 = 4$ м/с");
    if (!wrong.length) wrong.push(`сейчас $x = ${fmt(d.x)}$ м, $v = ${fmt(d.v)}$ м/с`);
  } else if (labKey === "gas-piston") {
    if (round === 0 && Math.abs(s.temp - 300) > 1e-6) wrong.push("температуру нужно оставить $300$ К");
    if (round === 1 && Math.abs(s.volume - 4) > 1e-6) wrong.push("объём нужно оставить $4$ л");
    if (round === 2 && Math.abs(s.volume - 6) > 1e-6) wrong.push("объём нужно довести до $6$ л");
    if (!wrong.length) wrong.push(`сейчас $p = ${fmt(d.p)}$ кПа`);
  } else if (labKey === "equations") {
    if (s.rule !== "divide") wrong.push("сначала выбери верную формулу выражения времени");
    else wrong.push(`при $t = ${fmt(s.time)}$ с произведение $v \\cdot t = ${fmt(d.rhs)}$ м, а путь ${r.distance} м`);
  } else if (labKey === "vectors") {
    const tx = [-2, 3, -4][round], ty = [3, -1, -3][round];
    if (s.x !== tx) wrong.push(`по оси $x$ сейчас ${s.x}, нужно ${tx}`);
    if (s.y !== ty) wrong.push(`по оси $y$ сейчас ${s.y}, нужно ${ty}`);
  } else if (labKey === "scale") {
    if (s.tick !== r.solution.tick) wrong.push(`указатель стоит на ${fmt(d.force)} Н`);
    if (s.error !== ".1") wrong.push("проверь правило погрешности (половина цены деления)");
  } else if (labKey === "quantum") {
    if (round === 0) {
      if (Math.abs(d.energy - 3) > 1e-6) wrong.push(`сейчас $E_k = ${fmt(d.energy)}$ эВ, нужно 3 эВ`);
      if (s.brightness !== 2) wrong.push("интенсивность должна быть 2");
    } else if (round === 1) {
      if (s.photon !== 3) wrong.push("энергия фотона должна быть 3 эВ");
      if (d.current !== 4) wrong.push(`ток насыщения сейчас ${d.current}, нужно 4`);
    } else {
      if (s.photon !== 1.5) wrong.push("выбери энергию фотона 1,5 эВ");
      if (s.brightness !== 5) wrong.push("подними интенсивность до 5");
    }
  } else if (labKey === "conservation") {
    const target = r.target;
    wrong.push(d.v < target ? `скорость ${fmt(d.v)} м/с — маловато, нужно ${target} м/с` : `скорость ${fmt(d.v)} м/с — слишком большая, нужно ${target} м/с`);
  } else if (labKey === "seesaw") {
    wrong.push(d.mr < d.ml ? "правый момент меньше левого — отодвинь правый груз дальше" : "правый момент больше левого — подвинь правый груз ближе");
  } else if (labKey === "balance") {
    wrong.push(s.support < d.cm ? "перевес справа — сдвинь опору вправо" : "перевес слева — сдвинь опору влево");
  }
  if (wrong.length) return wrong.join("; ") + ". " + m.hint;
  return m.hint;
}

function ModelRound({ labKey, round, solved, onTry, feedback, active = true }) {
  const m = MODELS[labKey],
    r = m.rounds[round],
    [s, setS] = useState(() => initialControls(m)),
    [playing, setPlaying] = useState(false),
    [showHint, setShowHint] = useState(false),
    d = evaluateModel(labKey, round, s);

  useEffect(() => {
    setS(initialControls(m));
    setShowHint(false);
  }, [labKey, round]);

  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const resetControls = () => setS(initialControls(m));

  return (
    <div className="own-bench">
      <LiveScene
        model={m}
        labKey={labKey}
        round={round}
        s={s}
        set={set}
        active={active}
        disabled={solved}
        onPlayingChange={setPlaying}
      />

      {m.kind === "pendulum" && (
        <div className="bench-tag-line">
          <span className="badge soft">Старт с 60° · E = 1 Дж</span>
        </div>
      )}

      <div className="bench-readouts">
        {d.metrics.map(([name, val, unit]) => (
          <div key={name}>
            <span><MathText content={name} /></span>
            <strong>
              {m.kind === "units" && typeof val === "number"
                ? val.toLocaleString("ru-RU", { maximumSignificantDigits: 5 })
                : fmt(val)}
              {unit ? ` ${unit}` : ""}
            </strong>
          </div>
        ))}
      </div>

      <ExactControls
        controls={m.controls}
        s={s}
        set={set}
        disabled={solved}
        kind={m.kind}
      />

      <div className="bench-hint-row">
        <button
          type="button"
          className={"bench-hint-btn " + (showHint ? "is-open" : "")}
          aria-expanded={showHint}
          onClick={() => setShowHint((v) => !v)}
        >
          <span>{showHint ? "Скрыть подсказку" : "Подсказка и формула"}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="bench-hint-chev">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>

      {showHint && (
        <div className="bench-hint-box">
          {m.formula && (
            <div className="bench-hint-formula">
              <MathText className="bench-formula" content={"$" + m.formula + "$"} />
            </div>
          )}
          <MathText content={m.hint} />
          {m.assumptions && (
            <p className="model-assumptions muted small"><MathText content={m.assumptions} /></p>
          )}
        </div>
      )}

      {feedback}

      {!solved && (
        <div className="bench-actions">
          <button
            className="primary bench-check"
            disabled={m.kind === "lc" && playing}
            onClick={() =>
              onTry(
                d.ok,
                d.ok
                  ? "Верно! " + m.takeaway
                  : smartFeedback(labKey, m, r, s, d, round),
              )
            }
          >
            Проверить
          </button>
          <button
            type="button"
            className="outline bench-reset"
            onClick={resetControls}
            aria-label="Сбросить настройки"
            title="Сбросить к начальным значениям"
          >
            Сбросить
          </button>
        </div>
      )}
    </div>
  );
}

export const OWN_LABS = Object.fromEntries(
  Object.entries(MODELS).map(([key, m]) => [
    key,
    {
      Round: (props) => <ModelRound labKey={key} {...props} />,
      rounds: m.rounds.map((r) => ({ goal: r.goal })),
      takeaway: m.takeaway,
    },
  ]),
);
