// Ember Ridge Grand Prix — car physics and drawing.
// One clear job: how one car moves, drifts, boosts, bumps and looks.
import { CAR_LENGTH, CAR_WIDTH, TRACK_WIDTH, clamp, wrapAngle } from './config.js';
import { nearestOnTrack, angleAt, BOOST_PADS, pointAt, CENTRE_COUNT } from './track.js';

export function makeCar(spec, slot) {
  return {
    name: spec.name, color: spec.color, dark: spec.dark, accent: spec.accent || '#ffffff',
    shape: spec.shape || 'coupe', isPlayer: !!spec.isPlayer,
    topSpeed: spec.topSpeed, accel: spec.accel, grip: spec.grip, skill: spec.skill || 1,
    x: slot.x, y: slot.y, angle: slot.angle,
    speed: 0, // px/s along heading
    steer: 0, drifting: false, driftTime: 0, driftBoost: 0,
    boost: 100, boostActive: false,
    lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
    trackIndex: slot.index !== undefined ? slot.index : 0,
    prevIndex: slot.index !== undefined ? slot.index : 0,
    progress: slot.index !== undefined ? slot.index / CENTRE_COUNT : 0,
    totalProgress: 0, finished: false, finishTime: null,
    offTrack: false, sparks: [], smoke: [], skid: [],
    lastPad: -1, position: 1, wrongWay: false,
  };
}

// Steering + throttle for the player car, called every frame.
export function drivePlayerCar(car, input, dt) {
  const onPad = checkBoostPad(car);
  const targetTop = car.topSpeed * (car.boostActive ? 1.35 : 1) * (car.driftBoost > 0 ? 1.12 : 1);
  if (input.up) car.speed += car.accel * dt * (car.offTrack ? 0.35 : 1);
  else if (input.down) car.speed -= car.accel * 1.4 * dt;
  else car.speed -= Math.sign(car.speed) * 60 * dt; // coast drag
  if (input.down && car.speed < 0) car.speed = Math.max(car.speed, -90);
  if (car.speed > 0) car.speed -= car.speed * 0.22 * dt; // air drag
  if (car.speed < 0) car.speed = Math.min(car.speed + 120 * dt, 0);
  car.speed = clamp(car.speed, -90, targetTop);

  // Drift: Space holds a slide; releasing it banks a small exit boost.
  const wantDrift = input.drift && Math.abs(car.speed) > 120 && input.left !== input.right;
  if (wantDrift && !car.drifting) { car.drifting = true; car.driftTime = 0; }
  if (!wantDrift && car.drifting) {
    if (car.driftTime > 0.45) { car.driftBoost = 0.9; if (car.boost < 100) car.boost = Math.min(100, car.boost + 12); }
    car.drifting = false;
  }
  if (car.drifting) {
    car.driftTime += dt;
    car.speed = Math.max(car.speed - 30 * dt, 120);
    if (Math.random() < 0.7) car.smoke.push({ x: car.x, y: car.y, life: 0.55, max: 0.55 });
  }
  if (car.driftBoost > 0) car.driftBoost -= dt;

  // Steering: sharper at low speed, drift loosens the rear.
  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerAuthority = clamp(Math.abs(car.speed) / 130, 0, 1) * (car.drifting ? 1.55 : 1) * car.grip;
  car.steer = steerInput * 2.5 * steerAuthority;
  car.angle += car.steer * dt * Math.sign(car.speed || 1) * (car.drifting ? 1.15 : 1);

  // Boost meter: Space-free boost from pads, spent with Shift... actually
  // boost is spent automatically on the straight when the meter is full
  // and the driver holds Up — simple and readable on the HUD.
  if (onPad) car.boost = Math.min(100, car.boost + 60 * dt);
  car.boostActive = car.boost > 2 && input.up && Math.abs(car.speed) > car.topSpeed * 0.55 && !car.offTrack && input.boost;
  if (car.boostActive) car.boost = Math.max(0, car.boost - 34 * dt);

  integrateCar(car, dt);
}

function checkBoostPad(car) {
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.index);
    if ((car.x - p[0]) ** 2 + (car.y - p[1]) ** 2 < (pad.w * 0.9) ** 2) return true;
  }
  return false;
}

export function integrateCar(car, dt) {
  const prevX = car.x, prevY = car.y;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.lateral > TRACK_WIDTH / 2 - 4;
  if (car.offTrack && Math.abs(car.speed) > 60) {
    // Heavy slowdown on the sand, plus dust.
    car.speed *= (1 - 1.6 * dt);
    if (Math.random() < 0.4) car.smoke.push({ x: car.x, y: car.y, life: 0.5, max: 0.5, dust: true });
  }
  // Wall scrape: push back inside the ribbon and throw sparks.
  if (near.lateral > TRACK_WIDTH / 2 + 6) {
    const p = pointAt(near.index);
    const dx = car.x - p[0], dy = car.y - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const push = (near.lateral - (TRACK_WIDTH / 2 + 6)) + 2;
    car.x -= (dx / len) * push;
    car.y -= (dy / len) * push;
    car.speed *= (1 - 2.2 * dt);
    if (Math.abs(car.speed) > 80) {
      for (let i = 0; i < 3; i++) car.sparks.push({ x: car.x, y: car.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.3 });
    }
  }
  // Skid marks while drifting or hard cornering.
  if ((car.drifting || (Math.abs(car.steer) > 1.6 && Math.abs(car.speed) > 180)) && Math.abs(car.speed) > 100) {
    const bx = car.x - Math.cos(car.angle) * (CAR_LENGTH / 2);
    const by = car.y - Math.sin(car.angle) * (CAR_LENGTH / 2);
    car.skid.push({ x: bx, y: by, angle: car.angle, life: 5 });
    if (car.skid.length > 220) car.skid.shift();
  }
  void prevX; void prevY;
}

// Progress along the loop, used for laps and positions.
// The loop closes at the start line, so the centreline's two ends are the
// same stretch of road: the nearest sample can flip between index ~439 and
// ~5. Progress is therefore tracked as a SIGNED unwrapped distance — a
// flip forward and a flip back cancel out — and a jump bigger than a car
// could cover in one frame is rejected as noise instead of counted.
export function updateCarProgress(car, raceTime) {
  const idx = car.trackIndex;
  const prevIdx = car.prevIndex === undefined ? idx : car.prevIndex;
  let dIdx = ((idx - prevIdx) % CENTRE_COUNT + CENTRE_COUNT) % CENTRE_COUNT;
  if (dIdx > CENTRE_COUNT / 2) dIdx -= CENTRE_COUNT;
  if (Math.abs(dIdx) > 12) {
    // Impossible jump: keep the old index, do not count it.
    car.trackIndex = prevIdx;
    return;
  }
  car.prevIndex = idx;
  const delta = dIdx / CENTRE_COUNT;
  car.totalProgress += delta;
  car.progress = ((car.totalProgress % 1) + 1) % 1;
  // Wrong way: sustained backward progress over ~20 frames.
  if (delta < -0.0005) car.negFrames = (car.negFrames || 0) + 1;
  else car.negFrames = 0;
  car.wrongWay = (car.negFrames || 0) > 20;
  // Lap counting: a full loop of progress since the last line crossing.
  const lapsDone = Math.floor(car.totalProgress + 0.02);
  if (lapsDone >= car.lap && !car.finished) {
    const lapTime = raceTime - car.lapStart;
    if (car.lap > 0 && lapTime > 5) {
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lap = lapsDone + 1;
    car.lapStart = raceTime;
  }
}

// Gentle car-to-car bump: push apart, trade a little speed.
export function bumpCars(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d > CAR_LENGTH) return;
  const nx = dx / d, ny = dy / d;
  const overlap = (CAR_LENGTH - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const swap = a.speed;
  a.speed = a.speed * 0.92 + b.speed * 0.08;
  b.speed = b.speed * 0.92 + swap * 0.08;
}

export function decayParticles(car, dt) {
  for (const s of car.smoke) s.life -= dt;
  car.smoke = car.smoke.filter((s) => s.life > 0);
  for (const s of car.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  car.sparks = car.sparks.filter((s) => s.life > 0);
  for (const s of car.skid) s.life -= dt;
  car.skid = car.skid.filter((s) => s.life > 0);
}

// ---- drawing one car ----
export function drawCar(ctx, car, time) {
  // Skid marks and smoke live under the car.
  for (const s of car.skid) {
    ctx.save();
    ctx.globalAlpha = clamp(s.life / 5, 0, 0.5);
    ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    ctx.fillStyle = '#14101a';
    ctx.fillRect(-9, -7, 18, 3.5);
    ctx.fillRect(-9, 4, 18, 3.5);
    ctx.restore();
  }
  for (const s of car.smoke) {
    ctx.save();
    ctx.globalAlpha = clamp(s.life / s.max, 0, 0.55);
    ctx.fillStyle = s.dust ? '#c9a06a' : '#e8e4ee';
    ctx.beginPath(); ctx.arc(s.x + (Math.random() - 0.5) * 4, s.y + (Math.random() - 0.5) * 4, 4 + (1 - s.life / s.max) * 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (car.drifting) ctx.rotate(Math.sin(time * 30) * 0.02);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(2, 3, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, 0, 0, Math.PI * 2); ctx.fill();
  // Body by silhouette.
  ctx.fillStyle = car.dark;
  if (car.shape === 'f1') {
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(8, -5); ctx.lineTo(-12, -6); ctx.lineTo(-15, -8); ctx.lineTo(-15, 8); ctx.lineTo(-12, 6); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = car.color;
    ctx.fillRect(-13, -8, 4, 16);
    ctx.fillRect(6, -4, 6, 8);
  } else if (car.shape === 'hatch') {
    ctx.beginPath(); ctx.roundRect(-15, -8, 30, 16, 6); ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(-12, -6.5, 24, 13, 5); ctx.fill();
  } else {
    ctx.beginPath(); ctx.roundRect(-15, -8, 30, 16, 4); ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(-13, -6.5, 26, 13, 3); ctx.fill();
  }
  // Cabin + stripe.
  ctx.fillStyle = 'rgba(16,20,32,0.9)';
  ctx.beginPath(); ctx.roundRect(-4, -6, 11, 12, 3); ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-14, -1.5, 26, 3);
  // Headlights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(13, -6, 2.5, 3);
  ctx.fillRect(13, 3, 2.5, 3);
  // Wheels.
  ctx.fillStyle = '#0c0a10';
  ctx.fillRect(8, -9.5, 7, 3.5); ctx.fillRect(8, 6, 7, 3.5);
  ctx.fillRect(-12, -9.5, 7, 3.5); ctx.fillRect(-12, 6, 7, 3.5);
  ctx.restore();
  // Sparks over the top.
  for (const s of car.sparks) {
    ctx.save();
    ctx.globalAlpha = clamp(s.life / 0.3, 0, 1);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    ctx.restore();
  }
  // Player marker.
  if (car.isPlayer) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▼ YOU', car.x, car.y - 22);
    ctx.restore();
  }
}
