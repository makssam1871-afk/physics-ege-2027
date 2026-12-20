import assert from "node:assert/strict";
import fs from "node:fs";
import {
  motionAt,
  slideAt,
  pendulumAt,
  orbitAt,
  pendulumPeriod,
  pendulumEnergy,
} from "./src/live-physics.mjs";
const near = (x, y, eps = 1e-5) =>
  assert(Math.abs(x - y) < eps, `${x} != ${y}`);
let probes = 0;
for (const angle of [-60, -40, -20, -5, -0.1, 0, 0.1, 1, 5, 12, 20, 40, 60]) {
  const energy = pendulumEnergy(angle),
    period = pendulumPeriod(angle),
    start = pendulumAt(0, angle);
  near(start.angle, angle, 1e-10);
  near(start.speed, 0, 1e-10);
  near(start.kinetic, 0, 1e-10);
  for (let i = 0; i < 401; i++) {
    const t = i * 0.031,
      p = pendulumAt(t, angle);
    near(p.potential + p.kinetic, energy, 1e-10);
    near(0.1 * p.speed * p.speed, p.kinetic);
    assert(
      Number.isFinite(p.angle) && Math.abs(p.angle) <= Math.abs(angle) + 1e-8,
    );
    near(pendulumAt(t + period, angle).angle, p.angle, 1e-7);
    probes++;
  }
  if (angle) {
    assert(Math.abs(pendulumAt(0.01, angle).angle) < Math.abs(angle));
    near(pendulumAt(period / 2, angle).angle, -angle, 1e-5);
    near(pendulumAt(period / 4, angle).angle, 0, 1e-6);
  }
}
assert(pendulumPeriod(60) > pendulumPeriod(12));
for (let q of [-1, 1])
  for (let b of [-1, 1])
    for (let angle = 0; angle < 360; angle += 15)
      for (let i = 0; i < 30; i++) {
        const t = i / 9,
          h = 1e-5,
          p = orbitAt(angle, q, b, t),
          left = orbitAt(angle, q, b, t - h),
          right = orbitAt(angle, q, b, t + h);
        near(Math.hypot(p.x - p.cx, p.y - p.cy), 58);
        near(p.vx * p.fx + p.vy * p.fy, 0);
        assert(
          p.vx * (right.x - left.x) + p.vy * (right.y - left.y) > 0,
          "Velocity follows motion",
        );
        near(p.fx, -p.vy * q * b);
        near(p.fy, p.vx * q * b);
        probes++;
      }
for (let height = 0; height <= 4; height += 0.1)
  for (let loss of [0, 0.2, 0.5])
    for (let t = 0; t < 4; t += 0.1) {
      const p = slideAt(height, loss, t);
      near(p.potential + p.kinetic + p.heat, 10 * height);
      near(0.5 * p.speed * p.speed, p.kinetic);
      probes++;
    }
for (let v = 0; v <= 5; v += 0.5)
  for (let a = -2; a <= 3; a += 0.5)
    for (let t = 0.01; t < 4; t += 0.1) {
      const p = motionAt(1, v, a, t),
        h = 1e-5;
      near(
        (motionAt(1, v, a, t + h).x - motionAt(1, v, a, t - h).x) / (2 * h),
        p.v,
      );
      probes++;
    }
fs.writeFileSync(
  "qa/dynamics-report.json",
  JSON.stringify(
    {
      passed: true,
      probes,
      nonlinearPendulum: true,
      releaseFromRest: true,
      amplitudeSpecificEnergyAndPeriod: true,
      zeroStable: true,
      energyConserved: true,
      orbitForceAndVelocityConsistent: true,
      kinematics: true,
    },
    null,
    2,
  ),
);
console.log("DYNAMICS PASS", probes);
