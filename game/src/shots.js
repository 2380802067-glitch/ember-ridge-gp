// Ember Ridge Grand Prix — deterministic screenshot scenes.
// One clear job: build a fixed, good-looking state for each ?shot= mode
// so the screenshots are real renders of the game code, not mock-ups.
import { makeSeededRandom, PLAYER_CARS, AI_DRIVERS } from './config.js';
import { gridSlot, pointAt, angleAt, CENTRE_COUNT, START_ANGLE } from './track.js';
import { makeCar } from './car.js';

export function buildRaceFromSeed(seed, playerCarIndex) {
  const rand = makeSeededRandom(seed);
  const playerSpec = { ...PLAYER_CARS[playerCarIndex], isPlayer: true };
  const cars = [];
  const player = makeCar(playerSpec, gridSlot(1));
  cars.push(player);
  AI_DRIVERS.forEach((d, i) => {
    const slot = gridSlot(i === 0 ? 0 : i + 1);
    const c = makeCar(d, slot);
    c.x += (rand() - 0.5) * 6;
    c.y += (rand() - 0.5) * 6;
    cars.push(c);
  });
  return { cars, player, rand };
}

// Place the field mid-race: cars spread along the lap, player mid-pack,
// drifting through the sweeper with smoke behind it.
export function poseMidRace(race) {
  const { cars, player } = race;
  const spots = [0.42, 0.18, 0.55, 0.31, 0.63, 0.48];
  cars.forEach((car, i) => {
    const idx = Math.floor(spots[i] * CENTRE_COUNT);
    const pt = pointAt(idx);
    const ang = angleAt(idx);
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    const off = ((i % 2) * 2 - 1) * 13;
    car.x = pt[0] + nx * off;
    car.y = pt[1] + ny * off;
    car.angle = ang + (i === 1 ? 0.35 : (Math.random() - 0.5) * 0.08);
    car.speed = 200 + i * 12;
    car.trackIndex = idx;
    car.prevIndex = idx;
    car.totalProgress = spots[i];
    car.lap = 2;
    car.lapStart = 0;
    car.lapTimes = [58.4 + i * 1.7];
    car.bestLap = 58.4 + i * 1.7;
    car.boost = 40 + i * 9;
  });
  player.drifting = true;
  player.driftTime = 0.7;
  for (let i = 0; i < 14; i++) {
    player.smoke.push({
      x: player.x - Math.cos(player.angle) * (20 + i * 6) + (Math.random() - 0.5) * 10,
      y: player.y - Math.sin(player.angle) * (20 + i * 6) + (Math.random() - 0.5) * 10,
      life: 0.5, max: 0.55,
    });
  }
  player.skid.push({ x: player.x - 30, y: player.y - 8, angle: player.angle, life: 4 });
  player.skid.push({ x: player.x - 44, y: player.y - 4, angle: player.angle, life: 4 });
  player.skid.push({ x: player.x - 58, y: player.y, angle: player.angle, life: 4 });
  race.time = 96.42;
  return race;
}

export function poseStartGrid(race) {
  race.time = 0;
  race.cars.forEach((car, i) => {
    car.speed = 0;
    car.lap = 1;
    car.boost = 100;
    // Grid order: player starts 2nd, the rest line up behind.
    car.position = car.isPlayer ? 2 : (i === 0 ? 1 : i + 1);
  });
  return race;
}

export function poseFinishedRace(race) {
  const order = [race.player, race.cars[1], race.cars[2], race.cars[3], race.cars[4], race.cars[5]];
  const times = [174.82, 176.05, 178.31, 179.64, 181.02, 183.77];
  order.forEach((car, i) => {
    car.finished = true;
    car.finishTime = times[i];
    car.lap = 3;
    car.position = i + 1;
    car.lapTimes = [58.1 + i * 0.9, 58.3 + i * 0.8, 58.4 + i * 1.1];
    car.bestLap = Math.min(...car.lapTimes);
  });
  race.time = 174.82;
  race.standings = order;
  return race;
}

export { START_ANGLE };
