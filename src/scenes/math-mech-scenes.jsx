import React from "react";
import { clamp, radians, motionAt, slideAt, pendulumAt, orbitAt, circuitPoint } from "../live-physics.mjs";
import { ink, grey, blue, gold, red, pale, fmt, mod, Text, Arrow, Grid, Bar, Cart, Flow, Particles, Spring, Knob } from "./scene-primitives.jsx";

export function renderMathMechScene(kind, ctx) {
  const { m, s, r, t, a, duration, clock, knob, graph, disabled, active, setValue } = ctx;
  let scene = null, status = "", foot = "", sample = null;
  switch (kind) {
    case "trig": {
      let x = 55 + 180 * Math.cos(a),
        y = 238 - 180 * Math.sin(a);
      scene = (
        <>
          <Grid x={55} y={38} w={240} h={200} cols={12} rows={10} />
          <Arrow x={55} y={238} dx={260} dy={0} />
          <Arrow x={55} y={238} dx={0} dy={-205} />
          <path d={`M55 238H${x}V${y}Z`} fill="#eef6fa" stroke="none" />
          <Arrow x={55} y={238} dx={x - 55} dy={0} color={blue} />
          <Arrow x={x} y={238} dx={0} dy={y - 238} color={red} />
          <Arrow x={55} y={238} dx={x - 55} dy={y - 238} color={gold} />
          <path
            d={`M91 238A36 36 0 0 0 ${55 + 36 * Math.cos(a)} ${238 - 36 * Math.sin(a)}`}
            fill="none"
            stroke={grey}
          />
          <Text x={97} y={221} size={12}>
            α
          </Text>
          <Text x={(55 + x) / 2} y={263} color={blue}>
            a<tspan fontSize="72%" dy="3">x</tspan><tspan dy="-3"> = {fmt(10 * Math.cos(a))}</tspan>
          </Text>
          <Text x={305} y={70} color={red}>
            a<tspan fontSize="72%" dy="3">y</tspan><tspan dy="-3"> = {fmt(10 * Math.sin(a))}</tspan>
          </Text>
          {knob(
            x,
            y,
            "angle",
            (x, y) => (Math.atan2(238 - y, x - 55) * 180) / Math.PI,
            "Повернуть вектор",
          )}
        </>
      );
      status = `Угол ${fmt(s.angle)}° · длина вектора 10`;
      break;
    }
    case "vectors": {
      let x = 180 + s.x * 27,
        y = 155 - s.y * 27;
      scene = (
        <>
          <Grid x={72} y={47} w={216} h={216} cols={8} rows={8} />
          <Arrow x={45} y={155} dx={280} dy={0} />
          <Arrow x={180} y={275} dx={0} dy={-245} />
          <Arrow x={180} y={155} dx={x - 180} dy={0} color={blue} />
          <Arrow x={x} y={155} dx={0} dy={y - 155} color={red} />
          <Arrow x={180} y={155} dx={x - 180} dy={y - 155} color={gold} />
          {[-4, -2, 2, 4].map((n) => (
            <g key={n}>
              <Text x={180 + n * 27} y={173} size={10}>
                {n}
              </Text>
              <Text x={166} y={155 - n * 27 + 4} size={10}>
                {n}
              </Text>
            </g>
          ))}
          <Text x={327} y={173}>
            x
          </Text>
          <Text x={195} y={34}>
            y
          </Text>
          <Knob
            x={x}
            y={y}
            dir="xy"
            label="Конец вектора"
            value={`${s.x};${s.y}`}
            disabled={disabled || !active}
            onGrab={() => clock.setPlaying(false)}
            onDrag={(x, y, final) => {
              setValue("x", (x - 180) / 27, final);
              setValue("y", (155 - y) / 27, final);
            }}
            onNudge={(n, axis) =>
              axis === "y"
                ? setValue("y", s.y + n)
                : setValue("x", s.x + n)
            }
          />
        </>
      );
      status = `a = (${fmt(s.x)}; ${fmt(s.y)}) · |a| = ${fmt(Math.hypot(s.x, s.y))}`;
      break;
    }
    case "equations": {
      let tt = Math.min(t, s.time),
        pred = r.speed * s.time,
        max = Math.max(r.distance, pred, 1),
        map = (x) => 38 + (x / max) * 280,
        ruleText =
          s.rule === "divide"
            ? "t = s / v"
            : s.rule === "product"
              ? "t = s · v"
              : "t = v / s";
      scene = (
        <>
          <Text x={180} y={41} size={20}>
            s = v · t · выбрано: {ruleText}
          </Text>
          <path d="M38 112H318M38 208H318" stroke="#ddd" />
          <path
            d={`M${map(r.distance)} 85V135`}
            stroke={ink}
            strokeDasharray="4 4"
          />
          <Text x={map(r.distance)} y={74}>
            {r.distance} м
          </Text>
          <Cart x={map(r.speed * tt)} y={101} />
          <Arrow x={38} y={153} dx={map(pred) - 38} dy={0} color={blue} />
          <Text x={180} y={176} color={blue}>
            v · t = {fmt(pred)} м
          </Text>
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <path d={`M${38 + (i * 280) / 6} 202v12`} stroke={grey} />
              <Text x={38 + (i * 280) / 6} y={236}>
                {i}
              </Text>
            </g>
          ))}
          {knob(
            38 + (s.time * 280) / 6,
            208,
            "time",
            (x) => ((x - 38) * 6) / 280,
            "Время на шкале",
          )}
          <Text x={180} y={277}>
            {r.distance} {Math.abs(r.distance - pred) < 1e-7 ? "=" : "≠"}{" "}
            {r.speed} × {fmt(s.time)}
          </Text>
        </>
      );
      status = `Время движения ${fmt(tt)} с · путь ${fmt(r.speed * tt)} м`;
      break;
    }
    case "units": {
      const opts = m.controls[0].options,
        idx = opts.findIndex((v) => v[0] === s.power),
        power = Number(s.power),
        current = r.base / 10 ** power,
        precise = (n) =>
          n.toLocaleString("ru-RU", { maximumSignificantDigits: 5 });
      scene = (
        <>
          <Text x={180} y={59} size={23}>
            {precise(r.base)} А
          </Text>
          <path d="M78 83H282" stroke="#e5e5e5" />
          <Text x={180} y={124} size={28}>
            {precise(current)} {opts[idx][1]}
          </Text>
          <Text x={180} y={160} color={grey}>
            Один ток — разная запись
          </Text>
          <path d="M45 219H315" stroke={grey} />
          {opts.map(([pow, title], i) => {
            let x = 45 + (i * 270) / (opts.length - 1);
            return (
              <g key={pow}>
                <path d={`M${x} 212v14`} stroke={grey} />
                <Text x={x} y={247}>
                  {title}
                </Text>
                <Text x={x} y={272} color={grey} size={11}>
                  10
                  <tspan baselineShift="super" fontSize="8">
                    {pow}
                  </tspan>
                </Text>
              </g>
            );
          })}
          <Knob
            x={45 + (idx * 270) / (opts.length - 1)}
            y={219}
            dir="x"
            label="Приставка на шкале"
            value={s.power}
            disabled={disabled || !active}
            onGrab={() => clock.setPlaying(false)}
            onDrag={(x) =>
              setValue(
                "power",
                opts[
                  clamp(
                    Math.round(((x - 45) / 270) * (opts.length - 1)),
                    0,
                    opts.length - 1,
                  )
                ][0],
              )
            }
            onNudge={(n) =>
              setValue("power", opts[clamp(idx + n, 0, opts.length - 1)][0])
            }
          />
        </>
      );
      status = `Число изменяется в ${fmt(10 ** -power)} раз`;
      break;
    }
    case "motion": {
      const now = motionAt(r.x0, s.v, s.a, t),
        all = Array.from({ length: 41 }, (_, i) =>
          motionAt(r.x0, s.v, s.a, i / 10),
        ),
        xs = all.map((v) => v.x),
        vs = all.map((v) => v.v),
        xmin = Math.min(-1, ...xs),
        xmax = Math.max(10, ...xs),
        X = (v) => 35 + ((v - xmin) / (xmax - xmin)) * 290,
        trace = Array.from(
          { length: Math.max(2, Math.ceil(t * 16) + 1) },
          (_, i) => {
            const tt = (t * i) / Math.max(1, Math.ceil(t * 16));
            return [tt / 4, motionAt(r.x0, s.v, s.a, tt).x];
          },
        );
      scene = (
        <>
          <path d="M30 108H330" stroke={grey} />
          <Cart x={X(now.x)} y={97} />
          <path d={`M${X(r.x0)} 87v27`} stroke={grey} strokeDasharray="3 4" />
          <Text x={35} y={128} anchor="start" size={11}>
            {fmt(xmin)} м
          </Text>
          <Text x={325} y={128} anchor="end" size={11}>
            {fmt(xmax)} м
          </Text>
          <Arrow x={65} y={40} dx={s.v * 35} dy={0} color={gold} />
          {knob(
            65 + s.v * 35,
            40,
            "v",
            (x) => (x - 65) / 35,
            "Начальная скорость — ручка",
          )}
          <Arrow x={130} y={298} dx={s.a * 35} dy={0} color={blue} />
          {knob(
            130 + s.a * 35,
            298,
            "a",
            (x) => (x - 130) / 35,
            "Ускорение — ручка",
          )}
          {graph(trace, {
            y: 155,
            h: 45,
            min: xmin,
            max: xmax,
            cursor: [t / 4, now.x],
          })}
          {graph(
            Array.from(
              { length: Math.max(2, Math.ceil(t * 16) + 1) },
              (_, i) => {
                const tt = (t * i) / Math.max(1, Math.ceil(t * 16));
                return [tt / 4, s.v + s.a * tt];
              },
            ),
            {
              y: 228,
              h: 34,
              min: Math.min(0, ...vs),
              max: Math.max(1, ...vs),
              label: "v, м/с",
              cursor: [t / 4, now.v],
              color: red,
            },
          )}
        </>
      );
      status = `t = ${fmt(t)} с · x = ${fmt(now.x)} м · v = ${fmt(now.v)} м/с`;
      break;
    }
    case "forces": {
      const accel = (s.right - s.left) / 2,
        shift = (accel * t * t) / 2,
        scale = Math.min(9, 115 / (Math.abs(accel) * 4.5 || 1)),
        x = 180 + shift * scale;
      scene = (
        <>
          <Grid x={28} y={215} h={30} w={304} rows={1} />
          <rect
            x="145"
            y="137"
            width="70"
            height="72"
            rx="12"
            fill="none"
            stroke="#ddd"
            strokeDasharray="4 4"
          />
          <g transform={`translate(${x - 180} 0)`}>
            <rect
              x="145"
              y="137"
              width="70"
              height="72"
              rx="12"
              fill="#fafafa"
              stroke={ink}
              strokeWidth="2"
            />
            <Text x={180} y={178}>
              2 кг
            </Text>
          </g>
          <Arrow x={180} y={75} dx={s.right * 7} dy={0} color={gold} />
          {knob(
            180 + s.right * 7,
            75,
            "right",
            (x) => (x - 180) / 7,
            "Сила вправо — ручка",
          )}
          <Arrow x={180} y={258} dx={-s.left * 7} dy={0} color={blue} />
          {knob(
            180 - s.left * 7,
            258,
            "left",
            (x) => (180 - x) / 7,
            "Сила влево — ручка",
          )}
          <Text x={50} y={41} anchor="start">
            F→ = {fmt(s.right)} Н
          </Text>
          <Text x={310} y={291} anchor="end">
            F← = {fmt(s.left)} Н
          </Text>
        </>
      );
      status = `t = ${fmt(t)} с · v = ${fmt(accel * t)} м/с · Δx = ${fmt(shift)} м`;
      foot =
        "Брусок стартует из покоя. Масштаб схемы подстраивается под выбранные силы.";
      break;
    }
    case "seesaw": {
      let tilt = clamp((r.mr * s.arm - r.ml * r.ll) * 1.6, -16, 16),
        left = 180 - r.ll * 26,
        right = 180 + s.arm * 26;
      const pos = (x, y) => ({
          x:
            180 +
            (x - 180) * Math.cos(radians(tilt)) -
            (y - 174) * Math.sin(radians(tilt)),
          y:
            174 +
            (x - 180) * Math.sin(radians(tilt)) +
            (y - 174) * Math.cos(radians(tilt)),
        }),
        rp = pos(right, 149);
      scene = (
        <>
          <path d="M164 214L180 177L196 214Z" fill={ink} />
          <path d="M25 221H335" stroke="#e5e5e5" />
          <g className="tilting-rig" transform={`rotate(${tilt} 180 174)`}>
            <path d="M43 174H317" stroke={ink} strokeWidth="5" />
            {Array.from({ length: 11 }, (_, i) => (
              <path key={i} d={`M${50 + i * 26} 174v6`} stroke={grey} />
            ))}
            <rect
              x={left - 18}
              y={133}
              width="36"
              height="40"
              rx="6"
              fill="#f4f4f4"
              stroke={ink}
            />
            <Text x={left} y={159}>
              {r.ml} кг
            </Text>
            <rect
              x={right - 18}
              y={133}
              width="36"
              height="40"
              rx="6"
              fill={pale}
              stroke={gold}
            />
            <Text x={right} y={159}>
              {r.mr} кг
            </Text>
          </g>
          {knob(
            rp.x,
            rp.y - 40,
            "arm",
            (x, y) =>
              ((x - 180) * Math.cos(radians(tilt)) +
                (y + 40 - 174) * Math.sin(radians(tilt))) /
              26,
            "Положение правого груза",
          )}
          <Text x={90} y={57}>
            Слева {r.ml * 10 * r.ll} Н·м
          </Text>
          <Text x={267} y={57}>
            Справа {fmt(r.mr * 10 * s.arm)} Н·м
          </Text>
          <Text x={180} y={258}>
            Плечи: {r.ll} м и {fmt(s.arm)} м
          </Text>
        </>
      );
      status =
        Math.abs(r.ml * r.ll - r.mr * s.arm) < 1e-7
          ? "Моменты равны — балка выровнялась"
          : "Перемести правый груз: важны и масса, и плечо";
      break;
    }
    case "balance": {
      let cm = (10 + r.mass * r.at) / (2 + r.mass),
        support = 45 + s.support * 27,
        tilt = clamp((cm - s.support) * 4, -13, 13);
      scene = (
        <>
          <g
            className="tilting-rig"
            transform={`rotate(${tilt} ${support} 164)`}
          >
            <rect
              x="45"
              y="145"
              width="270"
              height="18"
              rx="5"
              fill="#fafafa"
              stroke={ink}
            />
            {Array.from({ length: 11 }, (_, i) => (
              <g key={i}>
                <path d={`M${45 + i * 27} 145v8`} stroke={grey} />
                {i !== r.at && (
                  <Text x={45 + i * 27} y={134} size={10}>
                    {i}
                  </Text>
                )}
              </g>
            ))}
            <rect
              x={45 + r.at * 27 - 17}
              y={105}
              width="34"
              height="40"
              rx="6"
              fill={pale}
              stroke={gold}
            />
            <Text x={45 + r.at * 27} y={130}>
              {r.mass} кг
            </Text>
          </g>
          <path d={`M${support} 165l-15 40h30Z`} fill={ink} />
          {knob(
            support,
            223,
            "support",
            (x) => (x - 45) / 27,
            "Передвинуть опору",
          )}
          <Text x={180} y={49}>
            Однородная рейка: 2 кг
          </Text>
          <Text x={180} y={278}>
            Опора: {fmt(s.support)} см
          </Text>
        </>
      );
      status =
        Math.abs(cm - s.support) < 1e-7
          ? "Центр масс над опорой — момент равен нулю"
          : `Опора смещена от центра масс на ${fmt(Math.abs(cm - s.support))} см`;
      break;
    }
    case "lever": {
      const origin = { x: 54, y: 184 },
        end = { x: 223, y: 184 },
        dx = Math.cos(a),
        dy = -Math.sin(a),
        dot = (origin.x - end.x) * dx,
        px = end.x + dot * dx,
        py = end.y + dot * dy,
        perpLen = Math.hypot(origin.x - px, origin.y - py),
        sgn = dot <= 0 ? 1 : -1,
        ux = sgn * dx,
        uy = sgn * dy,
        nx = perpLen > 0.01 ? (origin.x - px) / perpLen : 0,
        ny = perpLen > 0.01 ? (origin.y - py) / perpLen : 0,
        sz = Math.min(9, perpLen * 0.35);
      scene = (
        <>
          <path
            d={`M${end.x - 130 * dx} ${end.y - 130 * dy}L${end.x + 120 * dx} ${end.y + 120 * dy}`}
            stroke={gold}
            strokeDasharray="4 4"
          />
          <path d={`M54 184L${px} ${py}`} stroke={blue} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M54 184H223" stroke={ink} strokeWidth="5" />
          {perpLen > 12 && (
            <path
              d={`M${px + nx * sz} ${py + ny * sz}L${px + (nx + ux) * sz} ${py + (ny + uy) * sz}L${px + ux * sz} ${py + uy * sz}`}
              stroke={blue}
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          )}
          <circle
            cx="54"
            cy="184"
            r="7"
            fill="white"
            stroke={ink}
            strokeWidth="2"
          />
          <Arrow x={223} y={184} dx={78 * dx} dy={78 * dy} color={gold} />
          {knob(
            223 + 78 * dx,
            184 + 78 * dy,
            "angle",
            (x, y) => (Math.atan2(184 - y, x - 223) * 180) / Math.PI,
            "Повернуть силу",
          )}
          <Text x={180} y={42}>
            F = 8 Н · α = {s.angle}°
          </Text>
          <Text x={136} y={213}>
            L = 0,6 м
          </Text>
          <Text x={180} y={267} color={blue}>
            Плечо d = {fmt(0.6 * Math.sin(a))} м
          </Text>
        </>
      );
      status = `Момент ${fmt(4.8 * Math.sin(a))} Н·м`;
      break;
    }
    case "energy": {
      const z = slideAt(s.height, r.loss, t),
        height = s.height * (1 - z.f),
        startE = 10 * s.height,
        maxE = 40,
        x = 55 + (4 - height) * 25,
        y = 70 + (4 - height) * 38;
      scene = (
        <>
          <path
            d="M55 84L155 236H330"
            stroke={grey}
            strokeWidth="3"
            fill="none"
          />
          <path d={`M35 ${y + 14}H160`} stroke="#ddd" strokeDasharray="4 4" />
          <Cart x={x} y={y + 4} />
          {!clock.playing &&
            t === 0 &&
            knob(
              x,
              y - 14,
              "height",
              (x, y) => (208 - y) / 38,
              "Высота тележки",
            )}
          <Text x={274} y={64} size={10} color={grey}>
            шкала до 40 Дж
          </Text>
          <Bar
            x={218}
            y={75}
            value={z.potential}
            max={maxE}
            mark={startE}
            label={<>E<tspan fontSize="75%" dy="3">п</tspan></>}
            color={blue}
          />
          <Bar
            x={262}
            y={75}
            value={z.kinetic}
            max={maxE}
            mark={startE}
            label={<>E<tspan fontSize="75%" dy="3">к</tspan></>}
            color={gold}
          />
          <Bar
            x={306}
            y={75}
            value={z.heat}
            max={maxE}
            mark={startE}
            label="Тепло"
            color={grey}
          />
          <Text x={180} y={34}>
            Начальная энергия {fmt(startE)} Дж
          </Text>
          <Text x={180} y={277}>
            Eп + Eк + Q = {fmt(z.potential + z.kinetic + z.heat)} Дж
          </Text>
        </>
      );
      status = `h = ${fmt(height)} м · v = ${fmt(z.speed)} м/с · тепло ${fmt(z.heat)} Дж`;
      foot =
        "Пунктир на столбиках — полная энергия при выбранной высоте. Показ замедлен вдвое.";
      break;
    }
    case "pendulum": {
      const z = pendulumAt(t, s.angle),
        ang = radians(z.angle),
        maxE = 1,
        x = 124 + 105 * Math.sin(ang),
        y = 52 + 105 * Math.cos(ang);
      sample = z.angle;
      scene = (
        <>
          <path d="M75 44H173" stroke={grey} strokeWidth="6" />
          <path d="M124 52V173" stroke="#ddd" strokeDasharray="4 4" />
          <path d="M33 105A105 105 0 0 0 215 105" fill="none" stroke="#eee" />
          <path d={`M124 52L${x} ${y}`} stroke={ink} strokeWidth="2" />
          <circle
            cx={x}
            cy={y}
            r="14"
            fill={pale}
            stroke={gold}
            strokeWidth="2"
          />
          {[-1, 1].map((side) => {
            const edge = radians(side * z.amplitude);
            return (
              <path
                key={side}
                d={`M124 52L${124 + 105 * Math.sin(edge)} ${52 + 105 * Math.cos(edge)}`}
                stroke="#ddd"
                strokeDasharray="3 5"
                fill="none"
              />
            );
          })}
          {knob(
            x,
            y,
            "angle",
            (x, y) => (Math.atan2(x - 124, y - 52) * 180) / Math.PI,
            "Положение шарика",
          )}
          <Text x={296} y={56} size={10} color={grey}>
            до 1 Дж
          </Text>
          <Bar
            x={260}
            y={68}
            value={z.potential}
            max={maxE}
            mark={z.total}
            label={<>E<tspan fontSize="75%" dy="3">п</tspan></>}
            color={blue}
          />
          <Bar
            x={308}
            y={68}
            value={z.kinetic}
            max={maxE}
            mark={z.total}
            label={<>E<tspan fontSize="75%" dy="3">к</tspan></>}
            color={gold}
          />
          <Text x={180} y={242}>
            θ = {fmt(z.angle)}° · E = {fmt(z.total)} Дж
          </Text>
          <Text x={180} y={275}>
            Отпускание: {fmt(s.angle)}° · без толчка
          </Text>
        </>
      );
      status = `Eп = ${fmt(z.potential)} Дж · Eк = ${fmt(z.kinetic)} Дж · v = ${fmt(z.speed)} м/с`;
      foot =
        "Пунктир на столбиках — полная энергия опыта. Потерь нет.";
      break;
    }
    case "buoyancy": {
      const vol = s.volume,
        water = 133,
        height = 100,
        top = water - height + (height * vol) / 3,
        F = (r.rho * 10 * vol) / 1000;
      scene = (
        <>
          <defs>
            <clipPath id="water-body">
              <rect x="129" y={top} width="92" height={height} rx="12" />
            </clipPath>
          </defs>
          <path
            d="M32 52V253H328V52"
            fill="#fafafa"
            stroke={grey}
            strokeWidth="2"
          />
          <path d={`M33 ${water}H327V252H33Z`} fill="#eaf2f6" />
          <rect
            x="129"
            y={top}
            width="92"
            height={height}
            rx="12"
            fill="white"
            stroke={ink}
            strokeWidth="2"
          />
          <rect
            x="129"
            y={water}
            width="92"
            height="120"
            fill="#ccdfeb"
            clipPath="url(#water-body)"
          />
          <path d={`M33 ${water}H327`} stroke={blue} strokeDasharray="4 4" />
          {knob(
            175,
            top + height / 2,
            "volume",
            (x, y) => ((y - water + height / 2) / height) * 3,
            "Погружение тела",
          )}
          <Arrow x={92} y={183} dx={0} dy={-F * 2.2} color={blue} />
          <Arrow x={261} y={110} dx={0} dy={r.weight * 2.2} color={gold} />
          <Text x={78} y={45} color={blue}>
            F<tspan fontSize="72%" dy="3">A</tspan><tspan dy="-3"> = {fmt(F)} Н</tspan>
          </Text>
          <Text x={263} y={45} color={gold}>
            P = {r.weight} Н
          </Text>
          <Text x={74} y={280}>
            {r.name}
          </Text>
          <Text x={290} y={280}>
            {fmt(vol)} л
          </Text>
        </>
      );
      status =
        Math.abs(F - r.weight) < 1e-7
          ? "Силы уравновешены: FA = P"
          : `Результирующая сила: ${fmt(Math.abs(F - r.weight))} Н (${F > r.weight ? "вверх" : "вниз"})`;
      break;
    }
    case "friction": {
      const friction = r.mu * r.m * 10,
        accel = (s.force - friction) / r.m,
        stop = accel < 0 ? -2 / accel : Infinity,
        tt = Math.min(t, stop),
        displace = 2 * tt + (accel * tt * tt) / 2,
        vel = Math.max(0, 2 + accel * t),
        endTime = Math.min(3, stop),
        maxPath = 2 * endTime + (accel * endTime * endTime) / 2,
        scale = Math.min(12, 230 / (maxPath || 1)),
        x = 67 + displace * scale;
      scene = (
        <>
          <path d="M30 209H330" stroke={grey} strokeWidth="2" />
          <path
            d="M30 216H330"
            stroke="#ddd"
            strokeWidth="7"
            strokeDasharray="3 6"
          />
          <g transform={`translate(${x} 0)`}>
            <rect
              x="-28"
              y="148"
              width="56"
              height="60"
              rx="9"
              fill="#fafafa"
              stroke={ink}
              strokeWidth="2"
            />
            <Text x={0} y={184}>
              {r.m} кг
            </Text>
          </g>
          <Arrow x={180} y={64} dx={s.force * 6} dy={0} color={gold} />
          {knob(
            180 + s.force * 6,
            64,
            "force",
            (x) => (x - 180) / 6,
            "Тяга бруска — ручка",
          )}
          <Arrow x={x - 29} y={185} dx={-friction * 6} dy={0} color={blue} />
          <Text x={180} y={114}>
            Fтр = {fmt(friction)} Н · a = {fmt(accel)} м/с²
          </Text>
          <Text x={180} y={273}>
            Начальная скорость 2 м/с
          </Text>
        </>
      );
      status = `t = ${fmt(t)} с · v = ${fmt(vel)} м/с · путь ${fmt(displace)} м`;
      foot =
        t >= stop
          ? "Брусок остановился. Дальнейшая динамика покоя не моделируется."
          : "";
      break;
    }
    case "pendulum-bench": {
      const len = s.length,
        T = 2 * Math.PI * Math.sqrt(len / 10),
        bobY = 42 + len * 105;
      scene = (
        <>
          <path d="M70 34H250" stroke={ink} strokeWidth="4" />
          {[80, 105, 130, 155, 180, 205, 230].map((px) => (
            <line
              key={px}
              x1={px}
              y1="34"
              x2={px + 10}
              y2="24"
              stroke={grey}
              strokeWidth="1.5"
            />
          ))}
          <circle cx="160" cy="34" r="4" fill={ink} />
          <line x1="160" y1="34" x2="160" y2={bobY} stroke={ink} strokeWidth="2" />
          <circle
            cx="160"
            cy={bobY}
            r="14"
            fill={pale}
            stroke={gold}
            strokeWidth="2"
          />
          <line x1="275" y1="42" x2="275" y2="252" stroke="#cbd5e1" strokeWidth="1.5" />
          {[0, 0.5, 1.0, 1.5, 2.0].map((val) => {
            const py = 42 + val * 105;
            return (
              <g key={val}>
                <line x1="269" y1={py} x2="281" y2={py} stroke={grey} strokeWidth="1.5" />
                <Text x={288} y={py + 4} anchor="start" size={11} color={grey}>
                  {fmt(val)} м
                </Text>
              </g>
            );
          })}
          {knob(
            160,
            bobY,
            "length",
            (x, y) => (y - 42) / 105,
            "Длина нити маятника",
          )}
          <Text x={160} y={288}>
            L = {fmt(len)} м · T = {fmt(T)} с
          </Text>
        </>
      );
      status = `L = ${fmt(len)} м · T = ${fmt(T)} с · ν = ${fmt(1 / T)} Гц`;
      foot = "Математический маятник: g = 10 м/с², малые колебания.";
      break;
    }
    default: return null;
  }
  return { scene, status, foot, sample };
}
