import React, { useState, useLayoutEffect, useRef } from "react";

const DIR_BUTTONS = [
  [0, "→ 0°"],
  [90, "↑ 90°"],
  [180, "← 180°"],
  [270, "↓ 270°"],
];

const roundStep = (val, min, max, step) => {
  const clamped = Math.min(max, Math.max(min, val));
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(6));
};

function PreciseNumberInput({ control, value, onChange, disabled }) {
  const [draft, setDraft] = useState(String(value ?? "").replace(".", ","));
  const editing = useRef(false);

  useLayoutEffect(() => {
    if (!editing.current) setDraft(String(value ?? "").replace(".", ","));
  }, [value]);

  const handleChange = (e) => {
    editing.current = true;
    const raw = e.target.value;
    setDraft(raw);
    if (raw === "" || raw === "-" || raw === "." || raw === "-." || raw === ",") {
      return;
    }
    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed)) {
      onChange(control.key, Math.min(control.max, Math.max(control.min, parsed)));
    }
  };

  const handleBlur = () => {
    editing.current = false;
    const parsed = Number(draft.replace(",", "."));
    if (draft === "" || !Number.isFinite(parsed)) {
      const fallback = value ?? control.min;
      setDraft(String(fallback).replace(".", ","));
      onChange(control.key, fallback);
    } else {
      const clamped = Math.min(control.max, Math.max(control.min, parsed));
      setDraft(String(clamped).replace(".", ","));
      onChange(control.key, clamped);
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      className="lab-num-input"
      aria-label={control.label + " — значение"}
      disabled={disabled}
      value={draft}
      onChange={handleChange}
      onBlur={handleBlur}
      autoComplete="off"
    />
  );
}

export function ExactControls({ controls, s, set, disabled, kind }) {
  const values = controls.filter((c) => !c.options);
  const choices = controls.filter((c) => c.options);

  return (
    <div className="lab-controls-panel">
      {choices.map((c) => (
        <div className="lab-control-card" key={c.key}>
          <div className="lab-control-head">
            <span className="lab-control-label">{c.label}</span>
          </div>
          <div className="lab-pill-group" role="radiogroup" aria-label={c.label}>
            {c.options.map(([v, t]) => {
              const active = String(s[c.key]) === String(v);
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  key={v}
                  disabled={disabled}
                  className={"lab-pill " + (active ? "active" : "")}
                  onClick={() => set(c.key, v)}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {values.map((c) => {
        if (kind === "lorentz" && c.key === "angle") {
          const norm = ((Number(s[c.key]) % 360) + 360) % 360;
          return (
            <div className="lab-control-card" key={c.key}>
              <div className="lab-control-head">
                <span className="lab-control-label">{c.label}</span>
                <span className="lab-control-range">{norm}°</span>
              </div>
              <div className="lab-pill-group" role="radiogroup" aria-label={c.label}>
                {DIR_BUTTONS.map(([deg, label]) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={norm === deg}
                    key={deg}
                    disabled={disabled}
                    className={"lab-pill " + (norm === deg ? "active" : "")}
                    onClick={() => set(c.key, deg)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          );
        }

        const current = Number(s[c.key] ?? c.min);
        const pct = c.max === c.min ? 0 : ((current - c.min) / (c.max - c.min)) * 100;
        const canDec = !disabled && current > c.min + 1e-9;
        const canInc = !disabled && current < c.max - 1e-9;

        return (
          <div className="lab-control-card" key={c.key}>
            <div className="lab-control-head">
              <span className="lab-control-label">{c.label}</span>
              <span className="lab-control-val-wrap">
                <PreciseNumberInput
                  control={c}
                  value={s[c.key]}
                  onChange={set}
                  disabled={disabled}
                />
                {c.unit && <span className="lab-control-unit">{c.unit}</span>}
              </span>
            </div>
            <div className="lab-slider-row">
              <button
                type="button"
                className="lab-step-btn"
                aria-label={`Уменьшить: ${c.label}`}
                disabled={!canDec}
                onClick={() => set(c.key, roundStep(current - c.step, c.min, c.max, c.step))}
              >
                −
              </button>
              <input
                type="range"
                className="lab-range"
                aria-label={c.label}
                min={c.min}
                max={c.max}
                step={c.step}
                value={current}
                disabled={disabled}
                style={{ "--pct": `${Math.max(0, Math.min(100, pct))}%` }}
                onChange={(e) => set(c.key, roundStep(Number(e.target.value), c.min, c.max, c.step))}
              />
              <button
                type="button"
                className="lab-step-btn"
                aria-label={`Увеличить: ${c.label}`}
                disabled={!canInc}
                onClick={() => set(c.key, roundStep(current + c.step, c.min, c.max, c.step))}
              >
                +
              </button>
            </div>
            <div className="lab-slider-bounds">
              <span>{String(c.min).replace(".", ",")}{c.unit ? ` ${c.unit}` : ""}</span>
              <span>шаг {String(c.step).replace(".", ",")}</span>
              <span>{String(c.max).replace(".", ",")}{c.unit ? ` ${c.unit}` : ""}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
