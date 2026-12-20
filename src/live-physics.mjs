// Original presentation dynamics; the exam bank and its checker are not involved.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const radians = (v) => (v * Math.PI) / 180;
export function motionAt(x0, v0, a, t) {
  return { x: x0 + v0 * t + (a * t * t) / 2, v: v0 + a * t };
}
export function slideAt(height, loss, t) {
  const sin = 152 / Math.hypot(100, 152),
    a = 10 * sin * (1 - loss),
    length = height / sin;
  const duration = length > 0 ? Math.sqrt((2 * length) / a) : 0;
  const f = duration ? clamp((t / duration) ** 2, 0, 1) : 1;
  return {
    f,
    duration,
    potential: 10 * height * (1 - f),
    kinetic: 10 * height * (1 - loss) * f,
    heat: 10 * height * loss * f,
    speed: Math.sqrt(20 * height * (1 - loss) * f),
  };
}
// Release from rest: every chosen amplitude has its own energy and period.
// Integrate one descending half-cycle; reflect it in time for lossless motion.
const pendulumStep = 0.001,
  pendulumTracks = new Map();
export function pendulumEnergy(degrees) {
  return 4 * Math.sin(radians(clamp(degrees, -60, 60)) / 2) ** 2;
}
function rkPendulum(th, w, h) {
  const a1 = w,
    b1 = -10 * Math.sin(th),
    a2 = w + (h * b1) / 2,
    b2 = -10 * Math.sin(th + (h * a1) / 2),
    a3 = w + (h * b2) / 2,
    b3 = -10 * Math.sin(th + (h * a2) / 2),
    a4 = w + h * b3,
    b4 = -10 * Math.sin(th + h * a3);
  return [
    th + (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6,
    w + (h * (b1 + 2 * b2 + 2 * b3 + b4)) / 6,
  ];
}
function releaseTrack(amplitude) {
  if (pendulumTracks.has(amplitude)) {
    const cached = pendulumTracks.get(amplitude);
    pendulumTracks.delete(amplitude);
    pendulumTracks.set(amplitude, cached);
    return cached;
  }
  const samples = [];
  let th = radians(amplitude),
    w = 0,
    quarter = null;
  for (let i = 0; i * pendulumStep < 3; i++) {
    const t = i * pendulumStep;
    samples.push({ theta: th, omega: w });
    if (quarter !== null && t >= 2 * quarter + pendulumStep) break;
    const [next, speed] = rkPendulum(th, w, pendulumStep);
    if (quarter === null && th >= 0 && next < 0)
      quarter = t + (pendulumStep * th) / (th - next);
    th = next;
    w = speed;
  }
  const track = { samples, period: quarter * 4 };
  pendulumTracks.set(amplitude, track);
  if (pendulumTracks.size > 16)
    pendulumTracks.delete(pendulumTracks.keys().next().value);
  return track;
}
export function pendulumPeriod(startDegrees = 60) {
  const amplitude = Math.abs(clamp(startDegrees, -60, 60));
  return amplitude < 1e-8
    ? (2 * Math.PI) / Math.sqrt(10)
    : releaseTrack(amplitude).period;
}
export const PENDULUM_PERIOD = pendulumPeriod(60);
export function pendulumAt(seconds, startDegrees = 60) {
  const initial = clamp(startDegrees, -60, 60),
    amplitude = Math.abs(initial),
    total = pendulumEnergy(initial),
    period = pendulumPeriod(initial);
  let angle = initial;
  if (amplitude >= 1e-8 && seconds !== 0) {
    const { samples } = releaseTrack(amplitude);
    let t = ((seconds % period) + period) % period;
    if (t > period / 2) t = period - t;
    const i = Math.min(samples.length - 2, Math.floor(t / pendulumStep)),
      u = (t - i * pendulumStep) / pendulumStep,
      p = samples[i],
      q = samples[i + 1];
    // Cubic Hermite interpolation also preserves smooth motion near turning points.
    const theta =
      (2 * u ** 3 - 3 * u * u + 1) * p.theta +
      (u ** 3 - 2 * u * u + u) * pendulumStep * p.omega +
      (-2 * u ** 3 + 3 * u * u) * q.theta +
      (u ** 3 - u * u) * pendulumStep * q.omega;
    angle =
      Math.sign(initial) *
      clamp((theta * 180) / Math.PI, -amplitude, amplitude);
  }
  const potential = Math.min(total, pendulumEnergy(angle)),
    kinetic = Math.max(0, total - potential);
  return {
    angle,
    potential,
    kinetic,
    speed: Math.sqrt(10 * kinetic),
    total,
    amplitude,
    period,
  };
}
export function orbitAt(angle, charge, field, phase, radius = 58) {
  const a = radians(angle),
    n = { x: Math.sin(a) * charge * field, y: -Math.cos(a) * charge * field };
  const cx = 160 + radius * n.x,
    cy = 135 - radius * n.y;
  const rot = charge * field * phase,
    rx = -radius * n.x,
    ry = radius * n.y;
  const x = cx + rx * Math.cos(rot) - ry * Math.sin(rot),
    y = cy + rx * Math.sin(rot) + ry * Math.cos(rot);
  const tangent = { x: Math.cos(a - rot), y: -Math.sin(a - rot) };
  return {
    x,
    y,
    cx,
    cy,
    vx: tangent.x,
    vy: tangent.y,
    fx: (cx - x) / radius,
    fy: (cy - y) / radius,
  };
}
export function circuitPoint(distance, points) {
  const lengths = points
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const length = lengths.reduce((a, b) => a + b, 0);
  let at = (((distance % 1) + 1) % 1) * length;
  for (let i = 0; i < lengths.length; i++) {
    if (at <= lengths[i]) {
      let f = at / lengths[i];
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * f,
        points[i][1] + (points[i + 1][1] - points[i][1]) * f,
      ];
    }
    at -= lengths[i];
  }
  return points[0];
}
