import React from "react";
import { clamp, radians, motionAt, slideAt, pendulumAt, orbitAt, circuitPoint } from "../live-physics.mjs";
import { ink, grey, blue, gold, red, pale, fmt, mod, Text, Arrow, Grid, Bar, Cart, Flow, Particles, Spring } from "./scene-primitives.jsx";

export function renderElectroScene(kind, ctx) {
  const { m, s, r, t, a, duration, clock, knob, graph } = ctx;
  let scene = null, status = "", foot = "", sample = null;
  switch (kind) {
    case "charges": {
      let x = 80 + s.distance * 33,
        sign = r.sign > 0,
        force = (540 / (s.distance / 100) ** 2) * 1e-9,
        arr = clamp(55 * (2 / s.distance) ** 2, 5, 65);
      scene = (
        <>
          <path d="M50 234H322" stroke={grey} />
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <path d={`M${80 + i * 33} 229v10`} stroke={grey} />
              <Text x={80 + i * 33} y={258} size={11}>
                {i}
              </Text>
            </g>
          ))}
          <path
            d={`M80 179V228M${x} 179V228`}
            fill="none"
            stroke="#dcecf2"
            strokeDasharray="4 4"
          />
          <circle cx="80" cy="157" r="19" fill="#f5f5f5" stroke={ink} />
          <Text x={80} y={162}>
            +2
          </Text>
          <circle cx={x} cy="157" r="19" fill={pale} stroke={gold} />
          <Text x={x} y={162}>
            {sign ? "+3" : "−3"}
          </Text>
          {knob(
            x,
            111,
            "distance",
            (x) => (x - 80) / 33,
            "Расстояние между зарядами",
          )}
          <Arrow x={80} y={197} dx={sign ? -arr : arr} dy={0} color={blue} />
          <Arrow x={x} y={197} dx={sign ? arr : -arr} dy={0} color={blue} />
          <Text x={180} y={49}>
            {sign ? "Одноимённые заряды" : "Разноимённые заряды"}
          </Text>
          <Text x={180} y={283}>
            r = {fmt(s.distance)} см
          </Text>
        </>
      );
      status = `|F| = ${fmt(540 / (s.distance * s.distance))} мкН · зависимость 1/r²`;
      break;
    }
    case "circuit": {
      const current = r.u / (r.fixed + s.resistance),
        cx = 210 + ((s.resistance - 1) / 11) * 91;
      scene = (
        <>
          <path
            d="M40 94H320V236H40Z"
            fill="none"
            stroke={ink}
            strokeWidth="2.5"
          />
          <Flow
            points={[
              [40, 94],
              [320, 94],
              [320, 236],
              [40, 236],
              [40, 94],
            ]}
            seconds={t}
            strength={current}
            count={13}
          />
          <rect
            x="71"
            y="72"
            width="61"
            height="44"
            rx="5"
            fill="#fafafa"
            stroke={ink}
          />
          <rect
            x="199"
            y="72"
            width="106"
            height="44"
            rx="5"
            fill={pale}
            stroke={gold}
          />
          <Text x={101} y={99}>
            {r.fixed} Ом
          </Text>
          <Text x={252} y={99}>
            {fmt(s.resistance)} Ом
          </Text>
          <path d={`M${cx} 57V70`} stroke={gold} strokeWidth="2" />
          {knob(
            cx,
            47,
            "resistance",
            (x) => 1 + ((x - 210) / 91) * 11,
            "Контакт сопротивления",
          )}
          <rect x="151" y="222" width="55" height="28" fill="white" />
          <path d="M168 216V256M190 224V248" stroke={ink} strokeWidth="3" />
          <Text x={180} y={278}>
            Источник {r.u} В
          </Text>
          <Text x={105} y={143} size={12}>
            U₁ = {fmt(current * r.fixed)} В
          </Text>
          <Text x={255} y={143} size={12}>
            U₂ = {fmt(current * s.resistance)} В
          </Text>
          <Text x={180} y={188} size={23}>
            I = {fmt(current)} А
          </Text>
        </>
      );
      status = "Маркеры двигаются быстрее при большем токе";
      break;
    }
    case "lorentz": {
      const orbit = orbitAt(s.angle, r.charge, r.b, t * 1.3),
        pts = Array.from({ length: 81 }, (_, i) => {
          const p = orbitAt(s.angle, r.charge, r.b, (i * Math.PI * 2) / 80);
          return [p.x, p.y].join(",");
        });
      scene = (
        <>
          {Array.from({ length: 35 }, (_, i) => (
            <Text
              key={i}
              x={30 + (i % 7) * 48}
              y={35 + Math.floor(i / 7) * 50}
              color="#b4ced9"
              size={14}
            >
              {r.b < 0 ? "×" : "•"}
            </Text>
          ))}
          <polyline
            points={pts.join(" ")}
            stroke="#b7cbd4"
            strokeDasharray="4 5"
            fill="none"
          />
          <circle cx={orbit.x} cy={orbit.y} r="14" fill={pale} stroke={gold} />
          <Text x={orbit.x} y={orbit.y + 4}>
            {r.charge > 0 ? "+" : "−"}
          </Text>
          <Arrow
            x={orbit.x}
            y={orbit.y}
            dx={68 * orbit.vx}
            dy={68 * orbit.vy}
            color={gold}
          />
          <Arrow
            x={orbit.x}
            y={orbit.y}
            dx={50 * orbit.fx}
            dy={50 * orbit.fy}
            color={blue}
          />
          {!clock.playing &&
            knob(
              160 + 68 * Math.cos(a),
              135 - 68 * Math.sin(a),
              "angle",
              (x, y) =>
                mod((Math.atan2(135 - y, x - 160) * 180) / Math.PI, 360),
              "Направление скорости — ручка",
            )}
          <Text x={180} y={273}>
            v — жёлтый · F — синий
          </Text>
        </>
      );
      status = `Поле ${r.b < 0 ? "в экран (×)" : "из экрана (•)"} · заряд ${r.charge > 0 ? "q > 0" : "q < 0"}`;
      foot = "Сила всегда перпендикулярна скорости и не меняет её модуль.";
      break;
    }
    case "induction": {
      const progress = clamp(t / r.time, 0, 1),
        field = t ? r.start + (s.field - r.start) * progress : r.start,
        plannedEmf = -(s.field - r.start) / r.time,
        emf = clock.playing ? plannedEmf : 0,
        needle = clamp(emf * 0.35, -1, 1) * 1.05,
        previewNeedle = clamp(plannedEmf * 0.35, -1, 1) * 1.05;
      scene = (
        <>
          <path d="M42 73H315" stroke="#ddd" />
          <Text x={43} y={40} anchor="start">
            B₁ = {r.start} Тл
          </Text>
          <Text x={315} y={40} anchor="end">
            B₂ = {fmt(s.field)} Тл
          </Text>
          {knob(
            43 + s.field * 272,
            73,
            "field",
            (x) => (x - 43) / 272,
            "Конечное поле — ручка",
          )}
          <path
            d="M56 167H136M56 181H136M56 195H136"
            stroke={blue}
            strokeDasharray="4 4"
            strokeWidth={1 + field * 2}
          />
          {Array.from({ length: 7 }, (_, i) => (
            <ellipse
              key={i}
              cx={160 + i * 8}
              cy="180"
              rx="14"
              ry="38"
              fill="none"
              stroke={gold}
              strokeWidth="2"
            />
          ))}
          <path d="M155 215V248H215V215" fill="none" stroke={ink} />
          <path
            d="M137 280A48 48 0 0 1 233 280"
            fill="none"
            stroke="#ddd"
            strokeWidth="9"
          />
          {!clock.playing && Math.abs(plannedEmf) > 1e-6 && (
            <Arrow
              x={185}
              y={280}
              dx={34 * Math.sin(previewNeedle)}
              dy={-34 * Math.cos(previewNeedle)}
              color="#94a3b8"
              dash
            />
          )}
          <Arrow
            x={185}
            y={280}
            dx={37 * Math.sin(needle)}
            dy={-37 * Math.cos(needle)}
            color={blue}
          />
          <Text x={124} y={291}>
            −
          </Text>
          <Text x={246} y={291}>
            +
          </Text>
          <line
            x1={260}
            y1={136 + 77 - 77 * r.start}
            x2={325}
            y2={136 + 77 - 77 * s.field}
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          {graph(
            [
              [0, r.start],
              [progress, field],
            ],
            {
              x: 260,
              y: 136,
              w: 65,
              h: 77,
              min: 0,
              max: 1,
              label: "B(t)",
              cursor: [progress, field],
            },
          )}
          <Text x={95} y={231}>
            B = {fmt(field)} Тл
          </Text>
        </>
      );
      status = clock.playing
        ? `t = ${fmt(Math.min(t, r.time))} с · ЭДС ${fmt(emf)} В`
        : `Прогноз за ${fmt(r.time)} с: ЭДС = ${fmt(plannedEmf)} В`;
      foot =
        "ЭДС существует во время изменения поля, после остановки поля она равна нулю.";
      break;
    }
    case "lc": {
      const phase = mod(s.phase + t / 4, 1),
        q = Math.cos(2 * Math.PI * phase),
        current = -Math.sin(2 * Math.PI * phase);
      sample = phase;
      scene = (
        <>
          <path
            d="M37 75H82M111 75H172V117M172 177V210H37V75"
            fill="none"
            stroke={ink}
            strokeWidth="2"
          />
          <path d="M82 51V99M111 51V99" stroke={blue} strokeWidth="3" />
          <path
            d="M172 117q-23 10 0 20q-23 10 0 20q-23 10 0 20"
            fill="none"
            stroke={gold}
            strokeWidth="3"
          />
          <Flow
            omit={(x, y) => x > 81 && x < 112 && y < 100}
            points={[
              [37, 75],
              [82, 75],
              [111, 75],
              [172, 75],
              [172, 117],
              [160, 127],
              [172, 137],
              [160, 147],
              [172, 157],
              [160, 167],
              [172, 177],
              [172, 210],
              [37, 210],
              [37, 75],
            ]}
            seconds={
              -(
                Math.cos(2 * Math.PI * phase) - Math.cos(2 * Math.PI * s.phase)
              ) * 1.4
            }
            strength={1}
            count={9}
          />
          {Array.from({ length: 4 }, (_, i) => (
            <g key={i} opacity={Math.abs(q)}>
              <Text x={71} y={58 + i * 13} color={blue} size={12}>
                {q >= 0 ? "+" : "−"}
              </Text>
              <Text x={124} y={58 + i * 13} color={blue} size={12}>
                {q >= 0 ? "−" : "+"}
              </Text>
            </g>
          ))}
          <Bar
            x={248}
            y={70}
            height={99}
            value={q * q}
            label={<>W<tspan fontSize="75%" dy="3">C</tspan></>}
            color={blue}
          />
          <Bar
            x={300}
            y={70}
            height={99}
            value={current * current}
            label={<>W<tspan fontSize="75%" dy="3">L</tspan></>}
            color={gold}
          />
          {graph(
            Array.from({ length: 65 }, (_, i) => [
              i / 64,
              Math.cos((2 * Math.PI * i) / 64),
            ]),
            {
              x: 40,
              y: 244,
              w: 282,
              h: 40,
              min: -1,
              max: 1,
              label: "q / Q₀",
              color: blue,
            },
          )}
          <path d={`M${40 + phase * 282} 236V290`} stroke={gold} />
          {knob(
            40 + phase * 282,
            286,
            "phase",
            (x) => (x - 40) / 282,
            "Курсор времени",
          )}
          <Text x={108} y={142}>
            q/Q₀ = {fmt(q)}
          </Text>
          <Text x={106} y={172}>
            I/I₀ = {fmt(current)}
          </Text>
        </>
      );
      status = `t/T = ${fmt(phase)} · WC + WL = 100%`;
      break;
    }
    case "power": {
      const current = r.u / s.resistance,
        power = (r.u * r.u) / s.resistance,
        cx = 100 + ((s.resistance - 3) / 21) * 170;
      scene = (
        <>
          <path
            d="M45 112H315V247H45Z"
            fill="none"
            stroke={ink}
            strokeWidth="2.5"
          />
          <Flow
            points={[
              [45, 112],
              [315, 112],
              [315, 247],
              [45, 247],
              [45, 112],
            ]}
            seconds={t}
            strength={current}
          />
          <rect
            x="100"
            y="89"
            width="170"
            height="46"
            rx="7"
            fill="#fff4d9"
            stroke={gold}
          />
          <Text x={185} y={117} size={17}>
            {fmt(s.resistance)} Ом
          </Text>
          <path d={`M${cx} 70V88`} stroke={gold} strokeWidth="2" />
          {knob(
            cx,
            60,
            "resistance",
            (x) => 3 + ((x - 100) / 170) * 21,
            "Сопротивление — контакт",
          )}
          {Array.from({ length: 5 }, (_, i) => {
            let f = mod(t * 0.45 + i * 0.2, 1);
            return (
              <path
                key={i}
                d={`M${128 + i * 28} ${85 - f * 40}q-5-5 0-10t0-10`}
                fill="none"
                stroke={gold}
                strokeOpacity={clamp(power / 48, 0, 1) * (1 - f)}
                strokeWidth="1.8"
              />
            );
          })}
          <rect x="151" y="231" width="58" height="30" fill="white" />
          <path d="M167 226V267M191 234V258" stroke={ink} strokeWidth="3" />
          <Text x={180} y={197} size={23}>
            {fmt(power)} Вт
          </Text>
          <Text x={180} y={286}>
            U = {r.u} В · I = {fmt(current)} А
          </Text>
        </>
      );
      status = `Энергия за ${fmt(t)} с: ${fmt(power * t)} Дж`;
      foot =
        "Тепловые штрихи показывают выделение энергии, не температуру резистора.";
      break;
    }
    default: return null;
  }
  return { scene, status, foot, sample };
}
