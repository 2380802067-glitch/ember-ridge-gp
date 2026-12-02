// Ember Ridge Grand Prix — the AI rivals.
// One clear job: how each opponent steers, paces itself and stays close.
import { clamp, wrapAngle } from './config.js';
import { pointAt, angleAt, CENTRE_COUNT } from './track.js';
import { integrateCar, decayParticles } from './car.js';

// Drive one AI car toward a look-ahead point on the racing line.
export function driveAiCar(car, dt, raceTime, playerProgress, playerFinished) {
  const lookAhead = 14 + Math.abs(car.speed) * 0.055;
  const target = pointAt(car.trackIndex, Math.round(lookAhead));
  const targetAngle = Math.atan2(target[1] - car.y, target[0] - car.x);
  const diff = wrapAngle(targetAngle - car.angle);

  // Pace: each driver has a cruising speed, eased off for sharp corners
  // (the corner ahead is sharper when the racing line turns fast).
  const aheadAngle = angleAt(car.trackIndex + 26);
  const nowAngle = angleAt(car.trackIndex);
  const cornerSharpness = Math.abs(wrapAngle(aheadAngle - nowAngle));
  let cruise = car.topSpeed * car.skill * (1 - clamp(cornerSharpness * 1.4, 0, 0.45));

  // Rubber-banding: a rival far behind the player gets a little extra
  // pace, a rival far ahead eases off — the field stays close all race.
  if (!playerFinished) {
    const gap = playerProgress - car.totalProgress;
    if (gap > 0.06) cruise *= 1.07;
    else if (gap < -0.06) cruise *= 0.94;
  }
  // Small per-driver wobble so the pack never looks synchronised.
  cruise *= 1 + Math.sin(raceTime * 0.7 + car.x * 0.01) * 0.02;

  if (car.speed < cruise) car.speed += car.accel * dt;
  else car.speed -= car.accel * 0.9 * dt;
  car.speed = clamp(car.speed, 40, car.topSpeed * 1.12);

  const steer = clamp(diff * 2.4, -1, 1);
  const authority = clamp(Math.abs(car.speed) / 130, 0, 1) * car.grip;
  car.angle += steer * 2.4 * authority * dt * Math.sign(car.speed || 1);
  car.drifting = Math.abs(diff) > 0.5 && Math.abs(car.speed) > 170;
  if (car.drifting && Math.random() < 0.5) car.smoke.push({ x: car.x, y: car.y, life: 0.5, max: 0.5 });

  integrateCar(car, dt);
  decayParticles(car, dt);
}

// Rank every car by laps, then by progress within the lap.
export function rankCars(cars) {
  const order = [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.totalProgress - a.totalProgress;
  });
  order.forEach((car, i) => { car.position = i + 1; });
  return order;
}
