import React, { useRef, useEffect } from "react";
import { clamp, radians, slideAt } from "./live-physics.mjs";
import { fmt, blue, gold, grey, Grid, Text, Knob, useClock, HELP, STATIC } from "./scenes/scene-primitives.jsx";
import { renderMathMechScene } from "./scenes/math-mech-scenes.jsx";
import { renderMolecularScene } from "./scenes/molecular-scenes.jsx";
import { renderElectroScene } from "./scenes/electro-scenes.jsx";
import { renderOpticsQuantumScene } from "./scenes/optics-quantum-scenes.jsx";

const RENDERERS = [renderMathMechScene, renderMolecularScene, renderElectroScene, renderOpticsQuantumScene];

const KNOB_META = {
  "trig:angle": { dir: "arc", tag: "α" },
  "equations:time": { dir: "x", tag: "t" },
  "motion:v": { dir: "x", tag: "v₀" },
  "motion:a": { dir: "x", tag: "a" },
  "forces:right": { dir: "x", tag: "F→" },
  "forces:left": { dir: "x", tag: "F←" },
  "seesaw:arm": { dir: "x", tag: "l₂" },
  "balance:support": { dir: "x", tag: "опора", tagBelow: true },
  "lever:angle": { dir: "arc", tag: "α" },
  "energy:height": { dir: "y", tag: "h" },
  "pendulum:angle": { dir: "arc", tag: "θ" },
  "gas:volume": { dir: "y", tag: "V" },
  "gas:temp": { dir: "y", tag: "T" },
  "thermal:delta": { dir: "y", tag: "ΔV" },
  "charges:distance": { dir: "x", tag: "r" },
  "circuit:resistance": { dir: "x", tag: "R" },
  "lorentz:angle": { dir: "arc", tag: "v" },
  "induction:field": { dir: "x", tag: "B" },
  "lc:phase": { dir: "x", tag: "t" },
  "lens:distance": { dir: "x", tag: "d" },
  "quantum:photon": { dir: "x", tag: "hν" },
  "quantum:brightness": { dir: "x", tag: "ярк." },
  "scale:tick": { dir: "x", tag: "кольцо", tagBelow: true },
  "buoyancy:volume": { dir: "y", tag: "V" },
  "friction:force": { dir: "x", tag: "F" },
  "power:resistance": { dir: "x", tag: "R" },
  "pendulum-bench:length": { dir: "y", tag: "L" },
  "optics-bench:f": { dir: "x", tag: "экран" },
  "photoeffect-bench:voltage": { dir: "x", tag: "U" },
};

const DIR_CUE = {
  x: ["◀ ▶", "Тяни влево/вправо"],
  y: ["▲ ▼", "Тяни вверх/вниз"],
  xy: ["✛", "Тяни по сетке"],
  arc: ["↻", "Крути по дуге"],
};

const getKnobMeta = (kind, key, r) => {
  if (kind === "vectors") return { dir: "xy", tag: "" };
  if (kind === "gas-law-bench") return { dir: "y", tag: r?.mode === "isotherm" ? "V" : "T" };
  return KNOB_META[`${kind}:${key}`] || { dir: "x", tag: "" };
};

export function LiveScene({
  model: m,
  labKey,
  s,
  set,
  round = 0,
  r: givenR,
  disabled = false,
  active = true,
  onPlayingChange,
}) {
  const r = givenR || m?.rounds[round] || {};
  const kind = m?.kind || labKey;
  const duration =
    kind === "energy"
      ? Math.max(0.01, slideAt(s.height, r.loss, 0).duration)
      : kind === "induction"
        ? r.time
        : kind === "motion"
          ? 4
          : kind === "forces" || kind === "friction" || kind === "thermal"
            ? 3
            : kind === "equations"
              ? s.time
              : Infinity;
  const localSettings = useRef(null);
  const releaseAngle = useRef(s.angle);
  const clock = useClock({
    enabled: active && !disabled,
    limit: duration,
    rate: kind === "induction" ? 0.25 : kind === "energy" ? 0.5 : 1,
  });
  const t = clock.time;
  useEffect(() => {
    onPlayingChange?.(clock.playing);
  }, [clock.playing]);
  useEffect(() => {
    if (kind !== "pendulum" || localSettings.current !== JSON.stringify(s))
      clock.reset();
  }, [JSON.stringify(s)]);
  const setValue = (k, v, snap = true) => {
    clock.reset();
    const c = m?.controls.find((c) => c.key === k);
    if (c && !c.options) {
      v = clamp(v, c.min, c.max);
      if (snap) v = Math.round((v - c.min) / c.step) * c.step + c.min;
      v = Number(clamp(v, c.min, c.max).toFixed(snap ? 8 : 4));
    }
    if (kind === "pendulum") {
      localSettings.current = JSON.stringify({ ...s, [k]: v });
      releaseAngle.current = v;
    }
    set(k, v);
  };
  let sample = null;
  const knob = (x, y, key, valueFromPoint, label) => {
    const meta = getKnobMeta(kind, key, r);
    return (
      <Knob
        x={x}
        y={y}
        dir={meta.dir}
        tag={meta.tag}
        tagBelow={!!meta.tagBelow}
        label={label || m?.controls.find((c) => c.key === key)?.label || key}
        value={kind === "pendulum" || (kind === "lc" && clock.playing) ? sample : s[key]}
        disabled={disabled || !active}
        onGrab={() => {
          if (kind === "pendulum") setValue(key, sample, false);
          else if (kind === "lc" && clock.playing) { set("phase", sample); clock.reset(); }
          else clock.setPlaying(false);
        }}
        onRelease={kind === "pendulum" ? () => clock.setPlaying(Math.abs(releaseAngle.current) > 1e-8) : undefined}
        onDrag={(x, y, final) => setValue(key, valueFromPoint(x, y), final)}
        onNudge={(d) => {
          const c = m?.controls.find((c) => c.key === key);
          setValue(key, Number(kind === "pendulum" ? sample : s[key]) + d * (c?.step || 1));
        }}
      />
    );
  };
  const graph = (points, { x = 42, y = 145, w = 270, h = 65, min = 0, max = 20, label = "x, м", cursor = null, color = blue } = {}) => {
    const Y = (v) => y + h - (h * (v - min)) / (max - min || 1);
    return (
      <g>
        <Grid x={x} y={y} w={w} h={h} cols={8} rows={4} />
        <path d={`M${x} ${y}v${h}h${w}`} fill="none" stroke={grey} />
        <polyline fill="none" stroke={color} strokeWidth="2.3" points={points.map(([a, b]) => [x + a * w, Y(b)].join(",")).join(" ")} />
        <Text x={x} y={y - 10} anchor="start" size={12}>{label}</Text>
        <Text x={x - 6} y={y + 5} anchor="end" size={10}>{fmt(max)}</Text>
        <Text x={x - 6} y={y + h} anchor="end" size={10}>{fmt(min)}</Text>
        {cursor && <circle cx={x + cursor[0] * w} cy={Y(cursor[1])} r="4" fill={gold} />}
      </g>
    );
  };
  const ctx = { m, s, r, t, a: radians(s.angle || 0), duration, clock, knob, graph, disabled, active, setValue };
  let rendered = null;
  for (const fn of RENDERERS) {
    rendered = fn(kind, ctx);
    if (rendered) break;
  }
  const scene = rendered?.scene;
  const status = rendered?.status ?? "";
  const foot = rendered?.foot ?? "";
  sample = rendered?.sample ?? null;
  const hint = HELP[kind];
  const primaryControlKey = m?.controls?.[0]?.key;
  const primaryMeta = getKnobMeta(kind, primaryControlKey, r);
  const [cueIcon, cueText] = DIR_CUE[primaryMeta.dir] || DIR_CUE.x;
  const pause = () => {
    if (clock.playing && kind === "lc") {
      set("phase", Math.round(sample * 8) / 8);
      clock.reset();
    } else clock.toggle();
  };
  return (
    <div className="live-experiment" data-kind={kind} data-playing={clock.playing ? "true" : "false"} data-time={t.toFixed(3)}>
      <div className="scene-heading">
        <span className="eyebrow">{kind === "pendulum" ? "СВОБОДНЫЙ ОПЫТ" : "ИНТЕРАКТИВНАЯ СХЕМА"}</span>
        <span className="scene-key-pill">
          <i aria-hidden="true" />
          <span className="cue-arrows" aria-hidden="true">{cueIcon}</span>
          {cueText}
        </span>
      </div>
      <svg viewBox="0 0 360 320" className="own-diagram live-diagram" role="group" aria-label={hint}>
        <rect width="360" height="320" fill="white" />
        {scene}
      </svg>
      <div className="live-status" role="status" aria-live="off">
        {typeof status === "string" && status.includes(" · ") ? (
          <div className="live-status-grid">
            {status.split(" · ").map((item, idx) => <span key={idx} className="live-status-item">{item}</span>)}
          </div>
        ) : (
          <span className="live-status-item">{status}</span>
        )}
      </div>
      {!STATIC.has(kind) && (
        <div className="scene-actions">
          <button type="button" className="primary" onClick={pause} disabled={disabled || !active} aria-label={clock.playing ? "Пауза опыта" : "Запустить опыт"}>
            {clock.playing ? "Пауза" : t >= duration ? "Повторить движение" : "Запустить"}
            <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center" }}>
              {clock.playing ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>
              )}
            </span>
          </button>
          <button type="button" className="secondary" onClick={clock.reset} aria-label="Сбросить движение" disabled={disabled} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
        </div>
      )}
      <p className="scene-instruction">{hint}</p>
      {foot && <p className="scene-note">{foot}</p>}
    </div>
  );
}
