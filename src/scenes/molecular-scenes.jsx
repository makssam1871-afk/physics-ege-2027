import React from "react";
import { clamp, radians, motionAt, slideAt, pendulumAt, orbitAt, circuitPoint } from "../live-physics.mjs";
import { ink, grey, blue, gold, red, pale, fmt, mod, Text, Arrow, Grid, Bar, Cart, Flow, Particles, Spring } from "./scene-primitives.jsx";

export function renderMolecularScene(kind, ctx) {
  const { m, s, r, t, a, duration, clock, knob, graph } = ctx;
  let scene = null, status = "", foot = "", sample = null;
  switch (kind) {
    case "gas": {
      const top = 235 - s.volume * 19,
        pressure = (100 * 4 * s.temp) / (300 * s.volume);
      scene = (
        <>
          <path
            d="M35 55V238H145V55"
            fill="#fafafa"
            stroke={grey}
            strokeWidth="2"
          />
          <path d={`M36 ${top}H144V237H36Z`} fill="#eef6fa" />
          <Particles
            top={top + 2}
            bottom={236}
            x={36}
            w={108}
            time={t}
            temp={s.temp}
          />
          <rect
            x="30"
            y={top - 6}
            width="120"
            height="12"
            rx="6"
            fill={pale}
            stroke={gold}
          />
          {knob(90, top, "volume", (x, y) => (235 - y) / 19, "Поршень — объём")}
          <Grid x={205} y={73} w={125} h={165} cols={4} rows={4} />
          <path d="M205 73V238H330" fill="none" stroke={grey} />
          <polyline
            points={Array.from({ length: 55 }, (_, i) => {
              const v = 1 + (i * 7) / 54,
                p = (400 * s.temp) / (300 * v);
              return `${205 + (v / 8) * 125},${238 - (p / 800) * 165}`;
            }).join(" ")}
            fill="none"
            stroke={blue}
            strokeWidth="1.8"
          />
          <circle
            cx={205 + (s.volume / 8) * 125}
            cy={238 - (pressure / 800) * 165}
            r="5"
            fill={gold}
          />
          <Text x={205} y={52} anchor="start">
            p, кПа
          </Text>
          <Text x={333} y={261} anchor="end">
            V, л
          </Text>
          <Text x={197} y={78} anchor="end" size={10}>
            800
          </Text>
          <Text x={197} y={242} anchor="end" size={10}>
            0
          </Text>
          <path
            d="M170 90V227"
            stroke="#e5e5e5"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d={`M170 227V${227 - ((s.temp - 200) / 400) * 137}`}
            stroke={red}
            strokeWidth="5"
            strokeLinecap="round"
          />
          {knob(
            170,
            227 - ((s.temp - 200) / 400) * 137,
            "temp",
            (x, y) => 200 + ((227 - y) / 137) * 400,
            "Температура — ручка",
          )}
          <Text x={180} y={292}>
            {s.volume} л · {s.temp} К
          </Text>
        </>
      );
      status = `p = ${fmt(pressure)} кПа · pV/T = ${fmt((pressure * s.volume) / s.temp)} Дж/К`;
      break;
    }
    case "thermal": {
      const f = clamp(t / 3, 0, 1),
        delta = t ? s.delta * f : s.delta,
        v = 2 + delta,
        top = 245 - v * 20,
        work = 100 * delta;
      scene = (
        <>
          <path
            d="M32 63V245H142V63"
            fill="#fafafa"
            stroke={grey}
            strokeWidth="2"
          />
          <path d={`M33 ${top}H141V244H33Z`} fill="#eef6fa" />
          <Particles
            x={34}
            w={106}
            top={top + 1}
            bottom={244}
            time={t}
            temp={(300 * v) / 2}
          />
          <rect
            x="27"
            y={top - 5}
            width="120"
            height="11"
            rx="5"
            fill={pale}
            stroke={gold}
          />
          {knob(
            87,
            top,
            "delta",
            (x, y) => (245 - y) / 20 - 2,
            "Поршень — изменение объёма",
          )}
          <Grid x={205} y={81} w={125} h={165} cols={4} rows={4} />
          <rect
            x={205 + (Math.min(2, v) * 125) / 8}
            y={205}
            width={(Math.abs(delta) * 125) / 8}
            height="41"
            fill="#fff0c1"
          />
          <path d="M205 81V246H330" fill="none" stroke={grey} />
          <path d="M205 205H330" stroke={blue} strokeDasharray="4 4" />
          <circle cx={205 + (v * 125) / 8} cy={205} r="5" fill={gold} />
          <Text x={205} y={60} anchor="start">
            p = 100 кПа
          </Text>
          <Text x={330} y={269} anchor="end">
            V, л
          </Text>
          <Text x={180} y={32}>
            Работа — площадь под графиком
          </Text>
          <Text x={87} y={277}>
            {fmt(v)} л
          </Text>
        </>
      );
      status = `A = ${fmt(work)} Дж · ΔU = ${fmt(1.5 * work)} Дж · Q = ${fmt(2.5 * work)} Дж`;
      foot =
        "Показаны знаковые значения. При сжатии все три изменения отрицательны.";
      break;
    }
    case "gas-law-bench": {
      const p = r.calcP(s.param),
        v = r.calcV(s.param),
        temp = r.calcT(s.param),
        top = 250 - (v / 8) * 165,
        ty = 245 - ((temp - 150) / 350) * 155,
        ang = Math.PI * 0.85 - clamp(p / 320, 0, 1) * Math.PI * 1.15;
      scene = (
        <>
          <path d="M105 70V250H225V70" fill="#fafafa" stroke={grey} strokeWidth="2.5" />
          <path d={`M106 ${top}H224V249H106Z`} fill="#eef6fa" />
          <Particles
            x={107}
            w={116}
            top={top + 2}
            bottom={249}
            time={t}
            temp={temp}
          />
          <rect
            x="100"
            y={top - 6}
            width="130"
            height="12"
            rx="6"
            fill={pale}
            stroke={gold}
          />
          <circle cx="52" cy="165" r="24" fill="#fafafa" stroke={ink} strokeWidth="2" />
          <line x1="76" y1="165" x2="105" y2="165" stroke={ink} strokeWidth="2" />
          <line
            x1="52"
            y1="165"
            x2={52 + 16 * Math.cos(ang)}
            y2={165 - 16 * Math.sin(ang)}
            stroke={red}
            strokeWidth="2.2"
          />
          <Text x={52} y={204} size={11}>
            {fmt(p)} кПа
          </Text>
          <path d="M275 90V245" stroke="#e5e5e5" strokeWidth="9" strokeLinecap="round" />
          <path d={`M275 245V${ty}`} stroke={red} strokeWidth="5" strokeLinecap="round" />
          <Text x={275} y={268} size={12}>
            {Math.round(temp)} К
          </Text>
          {r.mode === "isotherm"
            ? knob(165, top, "param", (x, y) => ((250 - y) / 165) * 8, "Поршень — объём V")
            : knob(
                275,
                ty,
                "param",
                (x, y) => 150 + ((245 - y) / 155) * 350,
                "Термометр — температура T",
              )}
          <Text x={165} y={288}>
            p = {fmt(p)} кПа · V = {fmt(v)} л · T = {Math.round(temp)} К
          </Text>
        </>
      );
      status = `p = ${fmt(p)} кПа · V = ${fmt(v)} л · T = ${Math.round(temp)} К`;
      foot = r.title;
      break;
    }
    default: return null;
  }
  return { scene, status, foot, sample };
}
