import React, { useState, useEffect } from "react";
import { MathText } from "./math.jsx";
import { LiveScene } from "./live-scenes.jsx";
import { ExactControls } from "./lab-controls.jsx";

const fmt = (n) => Number(n.toFixed(2)).toLocaleString("ru-RU");

function Readouts({ items }) {
  return (
    <div className="bench-readouts">
      {items.map(([label, value]) => (
        <div key={label}>
          <span><MathText content={label} /></span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

function BenchFooter({ formula, hint, solved, feedback, onCheck, onReset }) {
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    setShowHint(false);
  }, [formula, hint]);
  return (
    <>
      {(formula || hint) && (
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
      )}
      {showHint && (formula || hint) && (
        <div className="bench-hint-box">
          {formula && (
            <div className="bench-hint-formula">
              <MathText className="bench-formula" content={formula} />
            </div>
          )}
          {hint && <MathText content={hint} />}
        </div>
      )}
      {feedback}
      {!solved && (
        <div className="bench-actions">
          <button className="primary bench-check" onClick={onCheck}>
            Проверить
          </button>
          {onReset && (
            <button
              type="button"
              className="outline bench-reset"
              onClick={onReset}
              aria-label="Сбросить настройки"
            >
              Сбросить
            </button>
          )}
        </div>
      )}
    </>
  );
}

// -------------------------------------------------------------
// 1. ПЛАВУЧЕСТЬ (СИЛА АРХИМЕДА)
// -------------------------------------------------------------
const BUOYANCY = [
  { rho: 1000, weight: 10, name: "вода" },
  { rho: 800, weight: 16, name: "масло" },
  { rho: 1200, weight: 30, name: "раствор соли" },
];

function Buoyancy({ round, solved, onTry, feedback, active }) {
  const d = BUOYANCY[round],
    [volume, setVolume] = useState(0.5);

  useEffect(() => { setVolume(0.5); }, [round]);

  const force = (d.rho * 10 * volume) / 1000,
    balanced = Math.abs(force - d.weight) < 1e-8;
  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "buoyancy", controls: [{ key: "volume", min: 0.5, max: 3, step: 0.5 }] }}
        r={d}
        s={{ volume }}
        set={(k, v) => setVolume(v)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Плотность $\\rho$", `${d.rho} кг/м³`],
          ["Архимед $F_A$", `${fmt(force)} Н`],
          ["Вес $P$", `${d.weight} Н`],
        ]}
      />
      <ExactControls
        controls={[{ key: "volume", label: "Объём погружения", min: 0.5, max: 3, step: 0.5, unit: "л" }]}
        s={{ volume }}
        set={(_, value) => setVolume(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$F_A = \rho g V$`}
        hint={String.raw`$1\text{ л} = 0{,}001\text{ м}^3$, $g = 10\text{ м/с}^2$. Нужно $F_A = P$.`}
        solved={solved}
        feedback={feedback}
        onReset={() => setVolume(0.5)}
        onCheck={() =>
          onTry(
            balanced,
            balanced
              ? `Верно! $F_A = ${fmt(force)}$ Н уравновешивает вес ${d.weight} Н.`
              : `Сейчас $F_A = ${fmt(force)}$ Н, а вес ${d.weight} Н (${force < d.weight ? "погрузи глубже" : "вынь часть тела"}).`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 2. СИЛА ТРЕНИЯ И ДВИЖЕНИЕ
// -------------------------------------------------------------
const FRICTION = [
  { m: 2, mu: 0.3, target: 2 },
  { m: 3, mu: 0.2, target: 1 },
  { m: 1, mu: 0.4, target: 3 },
];

function Friction({ round, solved, onTry, feedback, active }) {
  const d = FRICTION[round],
    [force, setForce] = useState(4);

  useEffect(() => { setForce(4); }, [round]);

  const friction = d.mu * d.m * 10,
    a = (force - friction) / d.m,
    ok = Math.abs(a - d.target) < 1e-8;
  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "friction", controls: [{ key: "force", min: 0, max: 20, step: 0.5 }] }}
        r={d}
        s={{ force }}
        set={(_, v) => setForce(v)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Трение $F_{\\text{тр}}$", `${fmt(friction)} Н`],
          ["Ускорение $a$", `${fmt(a)} м/с²`],
          ["Цель", `${d.target} м/с²`],
        ]}
      />
      <ExactControls
        controls={[{ key: "force", label: "Сила тяги", min: 0, max: 20, step: 0.5, unit: "Н" }]}
        s={{ force }}
        set={(_, value) => setForce(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$F_{\text{тр}} = \mu mg,\quad a = \frac{F - F_{\text{тр}}}{m}$`}
        hint={String.raw`Найди тягу из $F = ma + \mu mg$.`}
        solved={solved}
        feedback={feedback}
        onReset={() => setForce(4)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! Равнодействующая ${fmt(force - friction)} Н даёт ускорение ${d.target} м/с².`
              : `Сейчас $a = ${fmt(a)}$ м/с² (${a < d.target ? "увеличь тягу" : "уменьши тягу"}).`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 3. МОЩНОСТЬ РЕЗИСТОРА
// -------------------------------------------------------------
const POWER = [
  { u: 12, p: 12 },
  { u: 9, p: 9 },
  { u: 6, p: 3 },
];

function Power({ round, solved, onTry, feedback, active }) {
  const d = POWER[round],
    [r, setR] = useState(6);

  useEffect(() => { setR(6); }, [round]);

  const i = d.u / r,
    p = (d.u * d.u) / r,
    ok = Math.abs(p - d.p) < 1e-8;
  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "power", controls: [{ key: "resistance", min: 3, max: 24, step: 1 }] }}
        r={d}
        s={{ resistance: r }}
        set={(_, v) => setR(v)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Напряжение $U$", `${d.u} В`],
          ["Ток $I$", `${fmt(i)} А`],
          ["Мощность $P$", `${fmt(p)} Вт`],
        ]}
      />
      <ExactControls
        controls={[{ key: "resistance", label: "Сопротивление", min: 3, max: 24, step: 1, unit: "Ом" }]}
        s={{ resistance: r }}
        set={(_, value) => setR(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$I = \frac{U}{R},\quad P = \frac{U^2}{R}$`}
        hint="Напряжение постоянно: чем больше $R$, тем меньше мощность. Используй $R = U^2 / P$."
        solved={solved}
        feedback={feedback}
        onReset={() => setR(6)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! При $R = ${r}$ Ом ток ${fmt(i)} А, мощность ${d.p} Вт.`
              : `Сейчас $P = ${fmt(p)}$ Вт, нужно ${d.p} Вт (${p > d.p ? "увеличь R" : "уменьши R"}).`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 4. МАТЕМАТИЧЕСКИЙ МАЯТНИК
// -------------------------------------------------------------
const PENDULUM = [
  { target: 2.0, label: "2,0 с" },
  { target: 1.0, label: "1,0 с" },
  { target: 1.5, label: "1,5 с" },
];

function PendulumBench({ round, solved, onTry, feedback, active }) {
  const d = PENDULUM[round];
  const [len, setLen] = useState(0.7);

  useEffect(() => { setLen(0.7); }, [round]);

  const T = 2 * Math.PI * Math.sqrt(len / 10);
  const freq = 1 / T;
  const ok = Math.abs(T - d.target) <= 0.035;

  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "pendulum-bench", controls: [{ key: "length", min: 0.1, max: 2.0, step: 0.01 }] }}
        r={d}
        s={{ length: len }}
        set={(_, v) => setLen(v)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Длина $L$", `${fmt(len)} м`],
          ["Период $T$", `${fmt(T)} с`],
          ["Цель", d.label],
          ["Частота $\\nu$", `${fmt(freq)} Гц`],
        ]}
      />
      <ExactControls
        controls={[{ key: "length", label: "Длина нити", min: 0.1, max: 2.0, step: 0.01, unit: "м" }]}
        s={{ length: len }}
        set={(_, value) => setLen(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$T = 2\pi\sqrt{\frac{L}{g}}$`}
        hint={String.raw`При $g = 10\text{ м/с}^2$: $L = g \cdot \left(\frac{T}{2\pi}\right)^2$.`}
        solved={solved}
        feedback={feedback}
        onReset={() => setLen(0.7)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! При $L = ${fmt(len)}$ м период $T = ${fmt(T)}$ с.`
              : `Сейчас $T = ${fmt(T)}$ с, нужно ${d.label} (${T < d.target ? "удлини нить" : "укороти нить"}).`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 5. ИЗОПРОЦЕССЫ ГАЗА
// -------------------------------------------------------------
const GAS_ROUNDS = [
  {
    mode: "isotherm",
    title: "Изотерма (T = 300 К = const)",
    targetText: "p = 150 кПа",
    p1: 100, v1: 6,
    paramName: "Объём V", unit: "л",
    min: 2, max: 8, step: 0.5, initial: 6,
    check: (v) => Math.abs(600 / v - 150) <= 2,
    formula: "$pV = \\text{const}$",
    hint: "При постоянной температуре $V = \\frac{p_1 V_1}{p}$.",
    calcP: (v) => 600 / v, calcV: (v) => v, calcT: () => 300,
  },
  {
    mode: "isobar",
    title: "Изобара (p = 100 кПа = const)",
    targetText: "V = 6,0 л",
    v1: 3, t1: 200,
    paramName: "Температура T", unit: "К",
    min: 150, max: 500, step: 10, initial: 200,
    check: (t) => Math.abs((3 * t) / 200 - 6) <= 0.15,
    formula: "$\\frac{V}{T} = \\text{const}$",
    hint: "При постоянном давлении объём прямо пропорционален температуре: $T = T_1 \\frac{V}{V_1}$.",
    calcP: () => 100, calcV: (t) => (3 * t) / 200, calcT: (t) => t,
  },
  {
    mode: "isochore",
    title: "Изохора (V = 4 л = const)",
    targetText: "p = 100 кПа",
    p1: 200, t1: 400,
    paramName: "Температура T", unit: "К",
    min: 150, max: 500, step: 10, initial: 400,
    check: (t) => Math.abs((200 * t) / 400 - 100) <= 2,
    formula: "$\\frac{p}{T} = \\text{const}$",
    hint: "При постоянном объёме давление прямо пропорционально температуре: $T = T_1 \\frac{p}{p_1}$.",
    calcP: (t) => (200 * t) / 400, calcV: () => 4, calcT: (t) => t,
  },
];

function GasLawBench({ round, solved, onTry, feedback, active }) {
  const d = GAS_ROUNDS[round];
  const [val, setVal] = useState(d.initial);

  useEffect(() => { setVal(d.initial); }, [round, d.initial]);

  const p = d.calcP(val), v = d.calcV(val), t = d.calcT(val), ok = d.check(val);
  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "gas-law-bench", controls: [{ key: "param", min: d.min, max: d.max, step: d.step }] }}
        r={d}
        s={{ param: val }}
        set={(_, value) => setVal(value)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Давление $p$", `${fmt(p)} кПа`],
          ["Объём $V$", `${fmt(v)} л`],
          ["Температура $T$", `${t} К`],
          ["Цель", d.targetText],
        ]}
      />
      <ExactControls
        controls={[{ key: "param", label: d.paramName, min: d.min, max: d.max, step: d.step, unit: d.unit }]}
        s={{ param: val }}
        set={(_, value) => setVal(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={d.formula}
        hint={d.hint}
        solved={solved}
        feedback={feedback}
        onReset={() => setVal(d.initial)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! Выполнено условие: ${d.targetText}.`
              : `Сейчас $p = ${fmt(p)}$ кПа, $V = ${fmt(v)}$ л, $T = ${t}$ К. Цель: ${d.targetText}.`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 6. ОПТИЧЕСКАЯ СКАМЬЯ / ТОНКАЯ ЛИНЗА
// -------------------------------------------------------------
const OPTICS_ROUNDS = [
  { F: 10, d: 15, targetF: 30, desc: "$F = 10$ см, $d = 15$ см" },
  { F: 12, d: 24, targetF: 24, desc: "$F = 12$ см, $d = 24$ см" },
  { F: 8, d: 24, targetF: 12, desc: "$F = 8$ см, $d = 24$ см" },
];

function OpticsBench({ round, solved, onTry, feedback, active }) {
  const d = OPTICS_ROUNDS[round];
  const [f, setF] = useState(20);

  useEffect(() => { setF(20); }, [round]);

  const ok = Math.abs(f - d.targetF) <= 1.0;
  const magnification = f / d.d;

  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "optics-bench", controls: [{ key: "f", min: 6, max: 42, step: 1 }] }}
        r={d}
        s={{ f }}
        set={(_, value) => setF(value)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Фокус $F$", `${d.F} см`],
          ["Предмет $d$", `${d.d} см`],
          ["Экран $f$", `${f} см`],
          ["Фокус", ok ? "Резко" : "Размыто"],
        ]}
      />
      <ExactControls
        controls={[{ key: "f", label: "Расстояние до экрана", min: 6, max: 42, step: 1, unit: "см" }]}
        s={{ f }}
        set={(_, value) => setF(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$\frac{1}{F} = \frac{1}{d} + \frac{1}{f}$`}
        hint={String.raw`Вырази расстояние до экрана: $f = \frac{F \cdot d}{d - F}$. Следи, когда лучи сойдутся на экране.`}
        solved={solved}
        feedback={feedback}
        onReset={() => setF(20)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! При $f = ${f}$ см изображение резкое, увеличение ${fmt(magnification)}×.`
              : `При $f = ${f}$ см изображение размыто (${f < d.targetF ? "отодвинь экран дальше" : "придвинь экран ближе к линзе"}).`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// 7. ЗАПИРАЮЩЕЕ НАПРЯЖЕНИЕ ФОТОЭФФЕКТА
// -------------------------------------------------------------
const PHOTO_ROUNDS = [
  { metal: "Цезий (Cs)", A: 1.9, lambda: 400, Eph: 3.1, targetU: 1.2 },
  { metal: "Натрий (Na)", A: 2.3, lambda: 310, Eph: 4.0, targetU: 1.7 },
  { metal: "Цинк (Zn)", A: 3.7, lambda: 248, Eph: 5.0, targetU: 1.3 },
];

function PhotoeffectBench({ round, solved, onTry, feedback, active }) {
  const d = PHOTO_ROUNDS[round];
  const [u, setU] = useState(0.5);

  useEffect(() => { setU(0.5); }, [round]);

  const stopped = u >= d.targetU - 1e-6;
  const ok = stopped && Math.abs(u - d.targetU) <= 0.04;
  const current = stopped ? 0 : Math.round((d.targetU - u) * 45);

  return (
    <div className="own-bench">
      <LiveScene
        model={{ kind: "photoeffect-bench", controls: [{ key: "voltage", min: 0, max: 3.5, step: 0.1 }] }}
        r={d}
        s={{ voltage: u }}
        set={(_, value) => setU(value)}
        active={active}
        disabled={solved}
      />
      <Readouts
        items={[
          ["Фотон $h\\nu$", `${fmt(d.Eph)} эВ`],
          ["$A_{\\text{вых}}$", `${fmt(d.A)} эВ`],
          ["Напряжение $U$", `${fmt(u)} В`],
          ["Фототок $I$", `${current} мкА`],
        ]}
      />
      <ExactControls
        controls={[{ key: "voltage", label: "Задерживающее напряжение", min: 0, max: 3.5, step: 0.1, unit: "В" }]}
        s={{ voltage: u }}
        set={(_, value) => setU(value)}
        disabled={solved}
      />
      <BenchFooter
        formula={String.raw`$h\nu = A_{\text{вых}} + eU_{\text{зап}}$`}
        hint={String.raw`Нужно **минимальное** напряжение, при котором $I = 0$: $eU_{\text{зап}} = h\nu - A_{\text{вых}}$.`}
        solved={solved}
        feedback={feedback}
        onReset={() => setU(0.5)}
        onCheck={() =>
          onTry(
            ok,
            ok
              ? `Верно! $U_{\\text{зап}} = ${fmt(u)}$ В полностью останавливает фотоэлектроны.`
              : stopped
                ? `Ток уже ноль, но напряжение $U = ${fmt(u)}$ В избыточно — найди **минимальное** запирающее.`
                : `При $U = ${fmt(u)}$ В фототок ещё идёт (${current} мкА) — увеличь напряжение.`,
          )
        }
      />
    </div>
  );
}

// -------------------------------------------------------------
// ЭКСПОРТ ВСЕХ НОВЫХ ЛАБОРАТОРНЫХ СТЕНДОВ
// -------------------------------------------------------------
export const NEW_LABS = {
  "buoyancy-bench": {
    Round: Buoyancy,
    rounds: BUOYANCY.map((d) => ({
      goal: `${d.name[0].toUpperCase() + d.name.slice(1)}, $\\rho = ${d.rho}$ кг/м³. Вес тела $${d.weight}$ Н. Подбери объём погружения, чтобы **сила Архимеда сравнялась с весом**.`,
    })),
    takeaway: "При равновесии $F_A = P$, то есть $\\rho g V = P$.",
  },
  "friction-bench": {
    Round: Friction,
    rounds: FRICTION.map((d) => ({
      goal: `Брусок $m = ${d.m}$ кг скользит вправо, $\\mu = ${fmt(d.mu).replace(",", "{,}")}$. Подбери силу тяги для ускорения **${d.target} м/с²**.`,
    })),
    takeaway: "Тяга компенсирует трение и создаёт ускорение: $F = ma + \\mu mg$.",
  },
  "power-bench": {
    Round: Power,
    rounds: POWER.map((d) => ({
      goal: `Напряжение постоянно: **${d.u} В**. Настрой сопротивление $R$, чтобы мощность была **${d.p} Вт**.`,
    })),
    takeaway: "При постоянном напряжении $P = U^2/R$: рост $R$ уменьшает мощность.",
  },
  "pendulum-bench": {
    Round: PendulumBench,
    rounds: PENDULUM.map((d) => ({
      goal: `Подбери длину нити $L$, чтобы период малых колебаний был **${d.label}**.`,
    })),
    takeaway: "Период маятника $T = 2\\pi\\sqrt{L/g}$ зависит только от длины нити и $g$.",
  },
  "gas-law-bench": {
    Round: GasLawBench,
    rounds: GAS_ROUNDS.map((d) => ({
      goal: `**${d.title}**. Настрой **${d.paramName}**, чтобы получить **${d.targetText}**.`,
    })),
    takeaway: "В изотерме $pV = \\text{const}$, в изобаре $V/T = \\text{const}$, в изохоре $p/T = \\text{const}$.",
  },
  "optics-bench": {
    Round: OpticsBench,
    rounds: OPTICS_ROUNDS.map((d) => ({
      goal: `Линза ${d.desc}. Передвинь экран $f$, чтобы изображение стало **резким**.`,
    })),
    takeaway: "Тонкая линза даёт резкое изображение при $\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}$.",
  },
  "photoeffect-bench": {
    Round: PhotoeffectBench,
    rounds: PHOTO_ROUNDS.map((d) => ({
      goal: `Катод **${d.metal}** ($A_{\\text{вых}} = ${fmt(d.A)}$ эВ), фотоны $h\\nu = ${fmt(d.Eph)}$ эВ. Найди **минимальное запирающее напряжение $U_{\\text{зап}}$**.`,
    })),
    takeaway: "Уравнение Эйнштейна: $eU_{\\text{зап}} = h\\nu - A_{\\text{вых}}$.",
  },
};
