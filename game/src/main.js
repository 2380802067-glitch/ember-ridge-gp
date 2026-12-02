// Ember Ridge Grand Prix — game loop, race states and screens.
// One clear job: own the state machine (title -> select -> countdown ->
// race -> results), step the race, and paint each frame.
import { VIEW_W, VIEW_H, TOTAL_LAPS, PLAYER_CARS, AI_DRIVERS, makeSeededRandom } from './config.js';
import { drawTrackBase, gridSlot } from './track.js';
import { makeCar, drivePlayerCar, drawCar, updateCarProgress, bumpCars, decayParticles } from './car.js';
import { driveAiCar, rankCars } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  drawHud, drawCountdown, drawTitle, drawButton, drawCarSelect, drawResults,
  drawPaused, hitTest, formatTime, makeConfetti, drawConfetti,
} from './render.js';
import { buildRaceFromSeed, poseMidRace, poseStartGrid, poseFinishedRace } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10) || 7;

const game = {
  state: 'title', // title | select | countdown | racing | paused | finished
  time: 0,
  race: null,
  selectedCar: 0,
  countdownT: 0,
  countdownStep: -1,
  confetti: [],
  muted: false,
};

function newRace(playerCarIndex) {
  const built = buildRaceFromSeed(seed + playerCarIndex * 13 + 5, playerCarIndex);
  const race = {
    cars: built.cars,
    player: built.player,
    time: 0,
    standings: [],
    over: false,
  };
  race.player.lapStart = 0;
  return race;
}

function startCountdown() {
  game.race = newRace(game.selectedCar);
  game.state = 'countdown';
  game.countdownT = 0;
  game.countdownStep = -1;
}

function finishRace() {
  game.race.over = true;
  game.state = 'finished';
  game.confetti = makeConfetti(160, makeSeededRandom(seed));
  audio.engineOff();
  audio.finishFanfare();
}

function stepRace(dt) {
  const race = game.race;
  race.time += dt;
  const player = race.player;
  const prevLap = player.lap;

  drivePlayerCar(player, input.state, dt);
  decayParticles(player, dt);
  for (const car of race.cars) {
    if (car.isPlayer) continue;
    driveAiCar(car, dt, race.time, player.totalProgress, player.finished);
  }
  // Car-to-car bumps.
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) bumpCars(race.cars[i], race.cars[j]);
  }
  for (const car of race.cars) updateCarProgress(car, race.time);
  rankCars(race.cars);

  if (player.lap !== prevLap && player.lap <= TOTAL_LAPS) audio.lapChime();
  if (player.speed > 250 && Math.random() < 0.02) audio.driftNoise();

  // Engine hum follows the player's speed.
  audio.engine(Math.abs(player.speed) / player.topSpeed, player.drifting);

  // Finish: the race ends when the player crosses the line, plus a short
  // grace window so the cars just behind can also cross and be ranked.
  if (player.lap > TOTAL_LAPS && !player.finished) {
    player.finished = true;
    player.finishTime = race.time;
    race.finishTimer = 4;
  }
  for (const car of race.cars) {
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.time + (car.isPlayer ? 0 : 0.4 + Math.random());
    }
  }
  if (player.finished) {
    race.finishTimer -= dt;
    if (race.finishTimer <= 0 || race.cars.every((c) => c.finished)) {
      race.standings = rankCars(race.cars);
      finishRace();
    }
  }
}

function drawRaceScene(time) {
  drawTrackBase(ctx, time);
  // Draw the slow cars first so the player sits on top.
  const ordered = [...game.race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, time);
}

function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const t = game.time;
  if (game.state === 'title') {
    drawTrackBase(ctx, t);
    drawTitle(ctx, t, (id) => hoverId === id);
  } else if (game.state === 'select') {
    drawTrackBase(ctx, t);
    drawCarSelect(ctx, game.selectedCar, (id) => hoverId === id);
  } else if (game.state === 'countdown') {
    drawRaceScene(t);
    drawHud(ctx, game.race);
    const lit = game.countdownStep < 0 ? 0 : game.countdownStep;
    drawCountdown(ctx, game.countdownStep >= 3 ? 'go' : lit);
  } else if (game.state === 'racing' || game.state === 'paused') {
    drawRaceScene(t);
    drawHud(ctx, game.race);
    if (game.state === 'paused') drawPaused(ctx, (id) => hoverId === id);
  } else if (game.state === 'finished') {
    drawRaceScene(t);
    drawConfetti(ctx, game.confetti, 1 / 60);
    drawResults(ctx, game.race, (id) => hoverId === id);
  }
}

// ---- hover / click bookkeeping ----
let hoverId = null;
const buttons = {};
function trackHover() {
  const mx = input.state.mouseX, my = input.state.mouseY;
  hoverId = null;
  if (game.state === 'title' && mx > VIEW_W / 2 - 130 && mx < VIEW_W / 2 + 130 && my > 500 && my < 562) hoverId = 'start';
  if (game.state === 'select') {
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 340;
      if (mx > x && mx < x + 300 && my > 210 && my < 610) hoverId = `car${i}`;
    }
    if (mx > VIEW_W / 2 - 130 && mx < VIEW_W / 2 + 130 && my > 660 && my < 716) hoverId = 'race';
  }
  if (game.state === 'finished' && mx > VIEW_W / 2 - 130 && mx < VIEW_W / 2 + 130 && my > 600 && my < 656) hoverId = 'again';
  if (game.state === 'paused' && mx > VIEW_W / 2 - 130 && mx < VIEW_W / 2 + 130 && my > 410 && my < 466) hoverId = 'resume';
}
void buttons;
void formatTime;

function handleClick() {
  if (!input.consumeClick()) return;
  audio.unlock();
  if (game.state === 'title' && hoverId === 'start') { game.state = 'select'; return; }
  if (game.state === 'select') {
    if (hoverId && hoverId.startsWith('car')) { game.selectedCar = parseInt(hoverId.slice(3), 10); return; }
    if (hoverId === 'race') { startCountdown(); return; }
  }
  if (game.state === 'finished' && hoverId === 'again') { game.state = 'select'; return; }
  if (game.state === 'paused' && hoverId === 'resume') { game.state = 'racing'; return; }
}

input.attach((code) => {
  audio.unlock();
  if (code === 'KeyM') { game.muted = audio.toggleMute(); return; }
  if (game.state === 'select') {
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') game.selectedCar = parseInt(code.slice(5), 10) - 1;
    if (code === 'ArrowLeft') game.selectedCar = (game.selectedCar + 2) % 3;
    if (code === 'ArrowRight') game.selectedCar = (game.selectedCar + 1) % 3;
    if (code === 'Enter' || code === 'Space') startCountdown();
    return;
  }
  if (code === 'KeyP') {
    if (game.state === 'racing') { game.state = 'paused'; audio.engineOff(); }
    else if (game.state === 'paused') game.state = 'racing';
    return;
  }
  if (code === 'KeyR') {
    if (game.state === 'racing' || game.state === 'paused' || game.state === 'finished') { game.state = 'select'; audio.engineOff(); }
    return;
  }
  if (game.state === 'title' && (code === 'Enter' || code === 'Space')) game.state = 'select';
  if (game.state === 'finished' && (code === 'Enter' || code === 'KeyR')) game.state = 'select';
});

// ---- deterministic screenshot scenes ----
function applyShotMode() {
  if (!shotMode) return;
  if (shotMode === 'select') {
    game.state = 'select';
    game.selectedCar = 1;
    return;
  }
  const race = newRace(0);
  game.race = race;
  if (shotMode === 'start') {
    poseStartGrid(race);
    game.state = 'countdown';
    game.countdownStep = 2; // two red lights lit, grid set, gantry overhead
    game.countdownT = 0;
  } else if (shotMode === 'play') {
    poseMidRace(race);
    game.state = 'racing';
    rankCars(race.cars);
  } else if (shotMode === 'end') {
    poseFinishedRace(race);
    game.state = 'finished';
    game.confetti = makeConfetti(160, makeSeededRandom(seed));
  }
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  game.time += dt;
  trackHover();
  handleClick();
  if (!shotMode) {
    if (game.state === 'countdown') {
      game.countdownT += dt;
      const step = Math.floor(game.countdownT / 0.7);
      if (step !== game.countdownStep) {
        game.countdownStep = step;
        if (step < 3) audio.countBeep(false);
        else { audio.countBeep(true); game.state = 'racing'; }
      }
    } else if (game.state === 'racing') {
      stepRace(dt);
    } else if (game.state === 'finished') {
      // Confetti keeps falling; the race scene stays frozen behind it.
    }
  }
  draw();
  requestAnimationFrame(frame);
}

applyShotMode();
if (!game.race && (game.state === 'title' || game.state === 'select')) {
  // Title screen shows the track behind it; give it a race to draw.
  game.race = newRace(0);
  poseStartGrid(game.race);
}
requestAnimationFrame(frame);
void drawButton;
void hitTest;
void gridSlot;
void AI_DRIVERS;
