import React, { useState, useRef, useEffect } from "react";
import {
  clamp,
  radians,
  motionAt,
  slideAt,
  pendulumAt,
  orbitAt,
  circuitPoint,
} from "../live-physics.mjs";
export const ink = "#171717";
export const grey = "#797979";
export const blue = "#087ba4";
export const gold = "#bd7b00";
export const red = "#bd4560";
export const pale = "#fff2c9";
export const fmt = (n) => {
  if (typeof n !== "number" || !Number.isFinite(n)) return n;
  if (Math.abs(n) < 1e-9) return "0,00";
  return n.toFixed(2).replace(".", ",");
};
export const mod = (x, n) => ((x % n) + n) % n;
export function Text({
  x,
  y,
  children,
  color = ink,
  size = 13,
  anchor = "middle",
  ...p
}) {
  return (
    <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} {...p}>
      {children}
    </text>
  );
}
export function Arrow({ x, y, dx, dy, color = ink, dash = false }) {
  const a = Math.atan2(dy, dx),
    end = [x + dx, y + dy];
  if (Math.hypot(dx, dy) < 0.01) return null;
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeDasharray={dash ? "4 4" : undefined}
    >
      <path d={`M${x} ${y}l${dx} ${dy}`} />
      <path
        d={`M${end[0] - 7 * Math.cos(a - 0.5)} ${end[1] - 7 * Math.sin(a - 0.5)}L${end.join(" ")}L${end[0] - 7 * Math.cos(a + 0.5)} ${end[1] - 7 * Math.sin(a + 0.5)}`}
      />
    </g>
  );
}
export function Grid({ x = 30, y = 35, w = 300, h = 180, cols = 10, rows = 6 }) {
  return (
    <g stroke="#e8e8e8" strokeWidth="1">
      {Array.from({ length: cols + 1 }, (_, i) => (
        <path key={"x" + i} d={`M${x + (i * w) / cols} ${y}v${h}`} />
      ))}
      {Array.from({ length: rows + 1 }, (_, i) => (
        <path key={"y" + i} d={`M${x} ${y + (i * h) / rows}h${w}`} />
      ))}
    </g>
  );
}
export function Bar({ x, y = 55, height = 110, value, max = 1, label, color = blue, mark = null }) {
  const h = height * clamp(value / max, 0, 1);
  const my = mark !== null ? y + height - height * clamp(mark / max, 0, 1) : null;
  return (
    <g>
      <rect x={x} y={y} width="24" height={height} rx="6" fill="#f0f0f0" />
      <rect
        x={x}
        y={y + height - h}
        width="24"
        height={h}
        rx="6"
        fill={color}
      />
      {my !== null && (
        <line x1={x - 3} y1={my} x2={x + 27} y2={my} stroke={ink} strokeWidth="1.2" strokeDasharray="3 2" opacity="0.45" />
      )}
      <Text x={x + 12} y={y + height + 20} size={12}>
        {label}
      </Text>
    </g>
  );
}
export function Knob({
  x,
  y,
  label,
  value,
  onDrag,
  onNudge,
  onGrab,
  onRelease,
  disabled = false,
  color = gold,
  dir = "x",
  tag = "",
  tagBelow = false,
}) {
  const held = useRef(null),
    nodeRef = useRef(null),
    latest = useRef(null),
    [dragging, setDragging] = useState(false);
  latest.current = { onDrag, onNudge, onGrab, onRelease, disabled };

  function point(svg, clientX, clientY) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const p = svg.createSVGPoint();
    p.x = clientX;
    p.y = clientY;
    try {
      return p.matrixTransform(matrix.inverse());
    } catch {
      return null;
    }
  }
  function finish(commit = true, mounted = true, released = false) {
    const drag = held.current;
    if (!drag) return;
    held.current = null;
    cancelAnimationFrame(drag.frame);
    drag.cleanup();
    if (commit && drag.moved && drag.last)
      latest.current.onDrag(drag.last.x, drag.last.y, true);
    try {
      if (drag.node.hasPointerCapture(drag.id))
        drag.node.releasePointerCapture(drag.id);
    } catch {
      // Global listeners also cover WebViews that cannot capture an SVG node.
    }
    if (mounted) setDragging(false);
    if (commit && released) latest.current.onRelease?.();
  }
  useEffect(() => () => finish(false, false), []);
  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    const stop = (e) => {
      if (!latest.current.disabled && e.cancelable) e.preventDefault();
    };
    node.addEventListener("touchstart", stop, { passive: false });
    node.addEventListener("touchmove", stop, { passive: false });
    return () => {
      node.removeEventListener("touchstart", stop);
      node.removeEventListener("touchmove", stop);
    };
  }, []);
  useEffect(() => {
    if (disabled) finish();
  }, [disabled]);

  function begin(e) {
    if (
      disabled ||
      held.current ||
      e.isPrimary === false ||
      (e.pointerType === "mouse" && e.button !== 0)
    )
      return;
    const node = e.currentTarget,
      svg = node.ownerSVGElement,
      start = point(svg, e.clientX, e.clientY);
    if (!start) return;
    e.stopPropagation();
    const drag = {
      id: e.pointerId,
      node,
      svg,
      offsetX: start.x - x,
      offsetY: start.y - y,
      startX: e.clientX,
      startY: e.clientY,
      last: { x, y },
      moved: false,
      frame: 0,
      pending: null,
      cleanup: () => {},
    };
    held.current = drag;
    latest.current.onGrab?.();
    const move = (event) => {
      if (held.current !== drag || event.pointerId !== drag.id) return;
      const p = point(svg, event.clientX, event.clientY);
      if (!p) return;
      if (!drag.moved) {
        if (event.clientX === drag.startX && event.clientY === drag.startY) return;
        drag.moved = true;
        setDragging(true);
      }
      if (event.cancelable) event.preventDefault();
      drag.last = { x: p.x - drag.offsetX, y: p.y - drag.offsetY };
      drag.pending = drag.last;
      if (!drag.frame)
        drag.frame = requestAnimationFrame(() => {
          drag.frame = 0;
          if (held.current !== drag || !drag.pending) return;
          const p = drag.pending;
          drag.pending = null;
          latest.current.onDrag(p.x, p.y, false);
        });
    };
    const up = (event) => {
      if (event.pointerId !== drag.id) return;
      if (drag.moved) move(event);
      finish(true, true, true);
    };
    const cancel = (event) => {
      if (event.pointerId === drag.id) finish();
    };
    const lost = () => finish();
    const visibility = () => {
      if (document.visibilityState === "hidden") finish();
    };
    window.addEventListener("pointermove", move, { capture: true, passive: false });
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("blur", lost);
    document.addEventListener("visibilitychange", visibility);
    node.addEventListener("lostpointercapture", lost);
    drag.cleanup = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("blur", lost);
      document.removeEventListener("visibilitychange", visibility);
      node.removeEventListener("lostpointercapture", lost);
    };
    try {
      node.setPointerCapture(e.pointerId);
    } catch {}
  }

  // Directional chevrons around the handle so users immediately see how it moves
  const chevrons =
    dir === "y"
      ? `M${x - 3.5} ${y - 17}L${x} ${y - 21}L${x + 3.5} ${y - 17} M${x - 3.5} ${y + 17}L${x} ${y + 21}L${x + 3.5} ${y + 17}`
      : dir === "xy"
        ? `M${x - 17} ${y - 3.2}L${x - 21} ${y}L${x - 17} ${y + 3.2} M${x + 17} ${y - 3.2}L${x + 21} ${y}L${x + 17} ${y + 3.2} M${x - 3.2} ${y - 17}L${x} ${y - 21}L${x + 3.2} ${y - 17} M${x - 3.2} ${y + 17}L${x} ${y + 21}L${x + 3.2} ${y + 17}`
        : dir === "arc"
          ? `M${x - 13} ${y - 11}A17 17 0 0 1 ${x + 13} ${y - 11} M${x + 9} ${y - 12}L${x + 13.5} ${y - 10.5}L${x + 11.5} ${y - 6}`
          : `M${x - 17} ${y - 3.5}L${x - 21} ${y}L${x - 17} ${y + 3.5} M${x + 17} ${y - 3.5}L${x + 21} ${y}L${x + 17} ${y + 3.5}`;

  // Place short tag pill cleanly clear of SVG bounds (360x320)
  const tw = tag ? Math.max(22, tag.length * 7.2 + 10) : 0;
  const placeBelow = tagBelow || y < 38;
  const tagX = clamp(x, tw / 2 + 4, 356 - tw / 2);
  const tagY = placeBelow ? y + 29 : y - 28;

  return (
    <g
      className={
        "scene-handle " + (disabled ? "locked" : dragging ? "dragging" : "")
      }
      role="slider"
      aria-label={label}
      aria-valuetext={String(value ?? "")}
      aria-valuenow={typeof value === "number" ? value : undefined}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      ref={nodeRef}
      onPointerDown={begin}
      onDragStart={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (disabled) return;
        if (
          ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"].includes(e.key)
        ) {
          e.preventDefault();
          latest.current.onGrab?.();
          latest.current.onNudge?.(
            ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1,
            ["ArrowUp", "ArrowDown"].includes(e.key) ? "y" : "x",
          );
        }
      }}
    >
      <circle cx={x} cy={y} r="24" fill="transparent" />
      {!disabled && !dragging && (
        <circle
          className="handle-pulse"
          cx={x}
          cy={y}
          r="15"
          fill="none"
          stroke={color}
          strokeWidth="1.6"
        />
      )}
      <circle
        className="handle-halo"
        cx={x}
        cy={y}
        r="14"
        fill={pale}
        fillOpacity="0.88"
        stroke={color}
        strokeWidth="1.3"
        strokeDasharray="3 3"
      />
      {!disabled && (
        <path
          className="handle-dir"
          d={chevrons}
          fill="none"
          stroke={color}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <circle
        cx={x}
        cy={y}
        r="8.5"
        fill="#ffce56"
        stroke="#fff"
        strokeWidth="1.6"
      />
      <circle
        cx={x}
        cy={y}
        r="8.5"
        fill="none"
        stroke={color}
        strokeWidth="1.9"
      />
      {tag && (
        <g className="scene-handle-tag">
          <rect
            x={tagX - tw / 2}
            y={tagY - 8.5}
            width={tw}
            height="17"
            rx="8.5"
            fill="#171717"
            fillOpacity="0.88"
          />
          <text
            x={tagX}
            y={tagY + 4}
            fontSize="10.5"
            fontWeight="700"
            fill="#fff"
            textAnchor="middle"
          >
            {tag}
          </text>
        </g>
      )}
      <title>{`${label} — тяни или используй клавиши со стрелками`}</title>
    </g>
  );
}
export function Cart({ x, y = 100 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M-17 -12H11L19 -3H22V5H-22V-3H-17Z"
        fill="#fafafa"
        stroke={ink}
        strokeWidth="2"
      />
      <path d="M-9 -10H6V-2H-9Z" fill="#dcecf3" />
      <circle cx="-13" cy="7" r="4" fill={ink} />
      <circle cx="13" cy="7" r="4" fill={ink} />
    </g>
  );
}
export function Flow({
  points,
  seconds,
  strength = 1,
  count = 12,
  color = blue,
  direction = 1,
  omit,
}) {
  return (
    <g className="charge-flow">
      {Array.from({ length: count }, (_, i) => {
        const [x, y] = circuitPoint(
          i / count + seconds * 0.12 * strength * direction,
          points,
        );
        return omit?.(x, y) ? null : (
          <circle key={i} cx={x} cy={y} r="3.2" fill={color} />
        );
      })}
    </g>
  );
}
export function Particles({
  top = 70,
  bottom = 225,
  x = 32,
  w = 110,
  time,
  temp = 300,
  count = 16,
}) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const speed = Math.sqrt(temp / 300),
          tri = (z) => 1 - Math.abs(mod(z, 2) - 1);
        return (
          <circle
            key={i}
            cx={
              x +
              7 +
              tri(i * 0.731 + time * speed * (0.33 + (i % 4) * 0.09)) * (w - 14)
            }
            cy={
              top +
              8 +
              tri(i * 0.479 + time * speed * (0.46 + (i % 3) * 0.11)) *
                (bottom - top - 16)
            }
            r="2.8"
            fill={blue}
          />
        );
      })}
    </g>
  );
}
export function Spring({ x1, x2, y }) {
  const span = x2 - x1;
  return (
    <path
      d={
        `M${x1} ${y}L${x1 + 8} ${y}` +
        Array.from(
          { length: 18 },
          (_, i) =>
            `L${x1 + 8 + ((span - 16) * i) / 17} ${y + (i % 2 ? 7 : -7)}`,
        ).join("") +
        `L${x2} ${y}`
      }
      fill="none"
      stroke={grey}
      strokeWidth="2.5"
    />
  );
}
export function useClock({ enabled, limit = Infinity, rate = 1 }) {
  const [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!enabled) setPlaying(false);
  }, [enabled]);
  useEffect(() => {
    if (!playing || !enabled) return;
    let last = null,
      id;
    const frame = (now) => {
      if (last !== null && document.visibilityState === "visible") {
        const dt = Math.min((now - last) / 1000, 0.06) * rate;
        setTime((t) => Math.min(limit, t + dt));
      }
      last = now;
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, enabled, limit, rate]);
  useEffect(() => {
    if (time >= limit) setPlaying(false);
  }, [time, limit]);
  return {
    time,
    playing,
    setPlaying,
    reset: () => {
      setTime(0);
      setPlaying(false);
    },
    toggle: () => {
      if (time >= limit) setTime(0);
      setPlaying((v) => !v);
    },
  };
}
export const HELP = {
  trig: "Поверни вектор за круглую ручку. Две проекции меняются вместе с углом.",
  vectors:
    "Тяни конец вектора по сетке. После отпускания компоненты фиксируются на целых делениях.",
  equations:
    "Перемещай отметку времени и сравни путь с произведением скорости и времени.",
  units: "Перетаскивай ручку по приставкам: величина тока остаётся той же.",
  motion:
    "Потяни стрелки скорости и ускорения, затем запусти тележку. Графики строятся по ходу движения.",
  forces:
    "Измени длину двух стрелок и пусти брусок из покоя. Пунктир показывает начальное положение.",
  seesaw:
    "Перетаскивай правый груз вдоль балки. Наклон условно показывает перевес, а не полную динамику рычага.",
  balance:
    "Передвигай опору под рейкой. Наклон показывает сторону перевеса; расчёт относится к горизонтальной рейке.",
  lever:
    "Поворачивай силу за ручку. Пунктир — линия действия, синий отрезок — перпендикулярное плечо.",
  energy:
    "Подними тележку за ручку и нажми «Запустить». Энергия распределяется между движением и теплом.",
  pendulum:
    "Оттяни шарик и отпусти: он начнёт движение из покоя. Чем меньше отклонение, тем меньше размах. Шарик можно поймать на ходу.",
  gas: "Тяни поршень и ручку температуры. Запуск оживляет молекулы; их размеры и скорости показаны условно.",
  thermal:
    "Перемещай поршень. При запуске показан процесс перехода из исходного объёма в выбранный.",
  charges:
    "Тяни жёлтый заряд вдоль шкалы. Стрелки показывают силы, а не движение зарядов.",
  circuit:
    "Перемещай контакт резистора. В запуске маркеры показывают направление условного положительного тока, не скорость электронов.",
  lorentz:
    "Задай скорость ручкой, затем запусти частицу. Масштаб орбиты условный, направление силы физически согласовано.",
  induction:
    "Выбери конечное поле ручкой и запусти изменение. Процесс замедлен в 4 раза; прибор показывает знак ЭДС.",
  lc: "Тяни курсор времени или запусти колебания. При паузе время фиксируется на ближайшей восьмой периода.",
  lens: "Перемещай предмет вдоль оси. Бегущие точки показывают ход двух лучей, а не скорость света.",
  quantum:
    "Тяни ручки энергии и интенсивности. Запуск показывает фотоны и электроны; скорости условные.",
  scale:
    "Растягивай пружину за жёлтое кольцо. Указатель двигается по настоящим делениям шкалы.",
  buoyancy:
    "Тяни тело вниз или вверх. Сравнивай стрелки сил при выбранном объёме погружения; тело удерживается рукой.",
  friction:
    "Потяни ручку силы и запусти скольжение. При торможении движение останавливается, а не обращается вспять.",
  power:
    "Перемещай контакт сопротивления. В запуске ток и тепловыделение показаны движущимися маркерами.",
  "pendulum-bench":
    "Тяни груз вверх или вниз, чтобы изменить длину нити L по линейке.",
  "gas-law-bench":
    "Тяни поршень или столбик термометра, чтобы менять параметр изопроцесса. Запуск оживляет молекулы.",
  "optics-bench":
    "Передвигай экран вдоль оси до точки пересечения лучей, где изображение становится резким.",
  "photoeffect-bench":
    "Тяни регулятор запирающего напряжения U, чтобы остановить поток фотоэлектронов.",
};
export const STATIC = new Set([
  "trig",
  "vectors",
  "units",
  "seesaw",
  "balance",
  "lever",
  "charges",
  "scale",
  "buoyancy",
  "pendulum-bench",
  "optics-bench",
]);
