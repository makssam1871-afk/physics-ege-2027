import React from "react";
import { clamp, radians, motionAt, slideAt, pendulumAt, orbitAt, circuitPoint } from "../live-physics.mjs";
import { ink, grey, blue, gold, red, pale, fmt, mod, Text, Arrow, Grid, Bar, Cart, Flow, Particles, Spring } from "./scene-primitives.jsx";

export function renderOpticsQuantumScene(kind, ctx) {
  const { m, s, r, t, a, duration, clock, knob, graph } = ctx;
  let scene = null, status = "", foot = "", sample = null;
  switch (kind) {
    case "lens": {
      const X = 180 - s.distance * 1.8,
        H = 42,
        scale = 1.8,
        F = 36,
        focus = s.distance === 20,
        im = focus ? null : (20 * s.distance) / (s.distance - 20),
        mag = im === null ? null : -im / s.distance,
        IX = im === null ? null : 180 + im * scale,
        Y = 160 - H,
        rayEndY = Y + ((330 - 180) * H) / F,
        straightEnd = 160 + (H * (330 - 180)) / (s.distance * scale);
      const pts1 = [
          [X, Y],
          [180, Y],
          [330, rayEndY],
        ],
        pts2 = [
          [X, Y],
          [180, 160],
          [330, straightEnd],
        ];
      scene = (
        <>
          <defs>
            <clipPath id="live-lens-clip">
              <rect x="8" y="25" width="344" height="238" />
            </clipPath>
          </defs>
          <path d="M14 160H346" stroke={grey} strokeDasharray="4 4" />
          <path
            d="M180 53V255M173 61l7-8 7 8M173 247l7 8 7-8"
            stroke={blue}
            fill="none"
            strokeWidth="2"
          />
          {[108, 144, 216, 252].map((x, i) => (
            <g key={i}>
              <circle cx={x} cy="160" r="3" fill={ink} />
              <Text x={x} y={181} size={11}>
                {["2F", "F", "F", "2F"][i]}
              </Text>
            </g>
          ))}
          <g clipPath="url(#live-lens-clip)">
            <path
              d={`M${X} ${Y}H180L330 ${rayEndY}`}
              stroke={gold}
              fill="none"
              strokeWidth="2"
            />
            <path
              d={`M${X} ${Y}L330 ${straightEnd}`}
              stroke={blue}
              fill="none"
              strokeWidth="2"
            />
            <Arrow x={X} y={160} dx={0} dy={-H} color={gold} />
            {IX !== null && (
              <>
                <Arrow
                  x={IX}
                  y={160}
                  dx={0}
                  dy={-H * mag}
                  color={red}
                  dash={im < 0}
                />
                {im < 0 && (
                  <path
                    d={`M180 ${Y}L${IX} ${160 - H * mag}M180 160L${IX} ${160 - H * mag}`}
                    stroke={grey}
                    strokeDasharray="4 4"
                    fill="none"
                  />
                )}
              </>
            )}
            {[pts1, pts2].map((pts, j) => (
              <g key={j}>
                {Array.from({ length: 3 }, (_, i) => {
                  const [x, y] = circuitPoint(i / 3 + t * 0.18, pts);
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r="3.5"
                      fill={j ? blue : gold}
                    />
                  );
                })}
              </g>
            ))}
          </g>
          {knob(
            X,
            103,
            "distance",
            (x) => (180 - x) / scale,
            "Предмет на оптической оси",
          )}
          <Text x={180} y={31}>
            F = 20 см · предмет d = {fmt(s.distance)} см
          </Text>
          <Text x={180} y={291} size={12}>
            {focus
              ? "Предмет в фокусе — выходящие лучи параллельны"
              : im < 0
                ? "Мнимое прямое изображение · продолжения пунктиром"
                : "Действительное перевёрнутое изображение"}
          </Text>
        </>
      );
      status = focus
        ? "Конечное изображение отсутствует"
        : `f = ${fmt(im)} см · увеличение ${fmt(mag)}`;
      break;
    }
    case "quantum": {
      const emit = s.photon > 2,
        k = Math.max(0, s.photon - 2);
      scene = (
        <>
          <path d="M60 91L99 132L130 107L90 67Z" fill="#fafafa" stroke={grey} />
          <path d="M75 87L116 117" stroke={ink} strokeWidth="5" />
          <Text x={97} y={149}>
            металл
          </Text>
          {Array.from({ length: s.brightness }, (_, i) => {
            let f = mod(t * 0.8 + i / s.brightness, 1),
              x = 20 + f * 62,
              y = 24 + f * 61 + i * 3;
            return (
              <g key={i}>
                <path
                  d={`M${x - 10} ${y - 4}q3-7 6 0t6 0t6 0`}
                  fill="none"
                  stroke={gold}
                  strokeWidth="1.5"
                />
                {emit &&
                  (() => {
                    let z = mod(t * 0.35 * Math.sqrt(k) + i / s.brightness, 1);
                    return (
                      <circle
                        cx={115 + z * 103}
                        cy={110 - z * 42 + (i - s.brightness / 2) * 8}
                        r="3.5"
                        fill={blue}
                      />
                    );
                  })()}
              </g>
            );
          })}
          <Bar
            x={271}
            y={44}
            height={136}
            value={s.photon}
            max={6}
            label="hν"
            color={gold}
          />
          <path d="M249 134.7H319" stroke={red} strokeDasharray="4 4" />
          <Text x={180} y={195} size={12}>
            A<tspan fontSize="72%" dy="3">вых</tspan><tspan dy="-3"> = 2 эВ</tspan>
          </Text>
          <path d="M42 245H220M42 287H220" stroke="#ddd" />
          <Text x={286} y={248} size={11}>
            hν, эВ
          </Text>
          <Text x={286} y={290} size={11}>
            Яркость
          </Text>
          {knob(
            42 + ((s.photon - 1) / 5) * 178,
            245,
            "photon",
            (x) => 1 + ((x - 42) / 178) * 5,
            "Энергия падающего света",
          )}
          {knob(
            42 + ((s.brightness - 1) / 4) * 178,
            287,
            "brightness",
            (x) => 1 + ((x - 42) / 178) * 4,
            "Интенсивность света",
          )}
        </>
      );
      status = emit
        ? `E = ${fmt(k)} эВ · ток ${s.brightness} отн. ед.`
        : "Энергии фотона не хватает — тока нет";
      break;
    }
    case "scale": {
      const x = 48 + s.tick * 11.4;
      scene = (
        <>
          <rect
            x="26"
            y="65"
            width="308"
            height="166"
            rx="20"
            fill="#fafafa"
            stroke="#e5e5e5"
          />
          {Array.from({ length: 21 }, (_, i) => (
            <g key={i}>
              <path
                d={`M${48 + i * 11.4} ${i % 5 ? 103 : 92}V126`}
                stroke={ink}
              />
              {i % 5 === 0 && (
                <Text x={48 + i * 11.4} y={81}>
                  {i * 0.2}
                </Text>
              )}
            </g>
          ))}
          <path
            d="M43 152H319"
            stroke="#e9e9e9"
            strokeWidth="17"
            strokeLinecap="round"
          />
          <path d="M42 137V192" stroke={grey} strokeWidth="5" />
          <Spring x1={45} x2={Math.max(76, x + 27)} y={160} />
          <path d={`M${x} 131V153`} stroke={ink} strokeWidth="2" />
          <Arrow x={x} y={145} dx={0} dy={-15} />
          {knob(
            x + 29,
            160,
            "tick",
            (x) => (x - 29 - 48) / 11.4,
            "Кольцо динамометра",
          )}
          <Text x={180} y={265} size={21}>
            {fmt(s.tick * 0.2)} ± {fmt(Number(s.error))} Н
          </Text>
        </>
      );
      status = "Одно деление: 0,2 Н · кольцо и указатель связаны";
      break;
    }
    case "optics-bench": {
      const lensX = 145,
        axisY = 150,
        scale = 3.6,
        objH = 24,
        objX = lensX - r.d * scale,
        screenX = lensX + s.f * scale,
        y1 = clamp(axisY - objH + (objH * s.f) / r.F, 22, 275),
        y2 = clamp(axisY + (objH * s.f) / r.d, 22, 275),
        sharp = Math.abs(s.f - r.targetF) <= 1.0,
        imgY = (y1 + y2) / 2;
      scene = (
        <>
          <path d="M18 150H342" stroke={grey} strokeDasharray="5 3" />
          <path
            d={`M${lensX} 45V255M${lensX - 6} 53l6-8 6 8M${lensX - 6} 247l6 8 6-8`}
            stroke={blue}
            fill="none"
            strokeWidth="2.5"
          />
          <circle cx={lensX - r.F * scale} cy={axisY} r="3" fill={blue} />
          <circle cx={lensX + r.F * scale} cy={axisY} r="3" fill={blue} />
          <Text x={lensX - r.F * scale} y={axisY + 15} size={11} color={blue}>
            F
          </Text>
          <Text x={lensX + r.F * scale} y={axisY + 15} size={11} color={blue}>
            F'
          </Text>
          <Arrow x={objX} y={axisY} dx={0} dy={-objH} color="#16a34a" />
          <Text x={objX} y={axisY - objH - 8} size={11} color="#16a34a">
            Предмет
          </Text>
          <path d={`M${screenX} 35V265`} stroke={grey} strokeWidth="4" />
          <Text x={screenX} y={26} size={11}>
            Экран
          </Text>
          <path
            d={`M${objX} ${axisY - objH}H${lensX}L${screenX} ${y1}`}
            fill="none"
            stroke={gold}
            strokeWidth="1.8"
          />
          <path
            d={`M${objX} ${axisY - objH}L${screenX} ${y2}`}
            fill="none"
            stroke={blue}
            strokeWidth="1.8"
            strokeDasharray="4 2"
          />
          {sharp ? (
            <Arrow x={screenX} y={axisY} dx={0} dy={imgY - axisY} color={red} />
          ) : (
            <line
              x1={screenX}
              y1={Math.min(y1, y2)}
              x2={screenX}
              y2={Math.max(y1, y2)}
              stroke={red}
              strokeOpacity="0.45"
              strokeWidth="6"
              strokeLinecap="round"
            />
          )}
          {knob(
            screenX,
            axisY,
            "f",
            (x) => (x - lensX) / scale,
            "Положение экрана f",
          )}
          <Text x={180} y={295} size={12}>
            {sharp
              ? "Лучи сошлись на экране — изображение резкое"
              : "Экран вне фокуса — лучи расходятся"}
          </Text>
        </>
      );
      status = `F = ${r.F} см · d = ${r.d} см · f = ${fmt(s.f)} см`;
      break;
    }
    case "photoeffect-bench": {
      const u = s.voltage,
        stopped = u >= r.targetU - 1e-6,
        current = stopped ? 0 : Math.round((r.targetU - u) * 45),
        kx = 70 + (u / 3.5) * 220;
      scene = (
        <>
          <ellipse
            cx="180"
            cy="115"
            rx="105"
            ry="62"
            fill="#fafafa"
            stroke={grey}
            strokeWidth="2"
            strokeDasharray="7 4"
          />
          <line x1="110" y1="75" x2="110" y2="155" stroke={blue} strokeWidth="6" />
          <Text x={105} y={175} size={11}>
            Катод ({r.metal.split(" ")[0]})
          </Text>
          <line x1="250" y1="75" x2="250" y2="155" stroke={red} strokeWidth="4" />
          <Text x={250} y={175} size={11}>
            Анод
          </Text>
          {[0, 1, 2].map((i) => {
            const ph = mod(t * 0.9 + i / 3, 1),
              px = 38 + ph * 68,
              py = 70 + i * 20 + ph * 18;
            return (
              <path
                key={"p" + i}
                d={`M${px - 10} ${py - 4}q3-6 6 0t6 0t6 0`}
                fill="none"
                stroke={gold}
                strokeWidth="1.8"
              />
            );
          })}
          {!stopped ? (
            [0, 1, 2].map((i) => {
              const el = mod(t * 0.5 + i / 3, 1);
              return (
                <circle
                  key={"e" + i}
                  cx={118 + el * 124}
                  cy={92 + i * 22}
                  r="3.5"
                  fill={blue}
                />
              );
            })
          ) : (
            <Text x={180} y={118} color="#16a34a" size={13}>
              ТОК ОСТАНОВЛЕН (I = 0)
            </Text>
          )}
          <path d="M70 248H290" stroke="#ddd" strokeWidth="4" strokeLinecap="round" />
          {knob(
            kx,
            248,
            "voltage",
            (x) => ((x - 70) / 220) * 3.5,
            "Задерживающее напряжение U",
          )}
          <Text x={180} y={286}>
            U = {fmt(u)} В · I = {current} мкА
          </Text>
        </>
      );
      status = `hν = ${r.Eph} эВ · A = ${r.A} эВ · U = ${fmt(u)} В · I = ${current} мкА`;
      break;
    }
    default: return null;
  }
  return { scene, status, foot, sample };
}
