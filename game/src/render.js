// Ember Ridge Grand Prix — everything drawn on top of the track.
// One clear job: HUD, menus, car select, countdown lights and results.
import { VIEW_W, VIEW_H, HUD_H, TOTAL_LAPS, PLAYER_CARS, clamp } from './config.js';
import { drawMinimap } from './track.js';

export function formatTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), ms = Math.floor((t % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.fillStyle = fill || 'rgba(12,9,20,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// The top bar stays off the road: lap, position, speed, timer, best lap.
export function drawHud(ctx, race) {
  const p = race.player;
  ctx.fillStyle = '#140f1e';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ff5a1f';
  ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('EMBER RIDGE GP', 18, 24);
  ctx.fillStyle = '#b9aec9';
  ctx.font = '13px sans-serif';
  ctx.fillText('3 LAPS  ·  6 CARS  ·  DESERT DUSK', 18, 46);

  // Lap.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 320, 26);
  ctx.fillStyle = '#b9aec9'; ctx.font = '12px sans-serif';
  ctx.fillText('LAP', 320, 50);

  // Position, big and coloured by place.
  const posColor = p.position === 1 ? '#ffd23e' : p.position <= 3 ? '#2ee6a8' : '#fff';
  ctx.fillStyle = posColor;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${p.position}/6`, 440, 26);
  ctx.fillStyle = '#b9aec9'; ctx.font = '12px sans-serif';
  ctx.fillText('POSITION', 440, 50);

  // Speed.
  const kmh = Math.round(Math.abs(p.speed) * 0.55);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${kmh}`, 580, 26);
  ctx.fillStyle = '#b9aec9'; ctx.font = '12px sans-serif';
  ctx.fillText('km/h', 580, 50);

  // Race timer + best lap.
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText(formatTime(race.time), 700, 24);
  ctx.fillStyle = '#b9aec9'; ctx.font = '12px sans-serif';
  ctx.fillText(`BEST ${formatTime(p.bestLap)}`, 700, 46);

  // Boost meter.
  ctx.fillStyle = '#b9aec9'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('BOOST  [SHIFT]', 830, 20);
  ctx.fillStyle = '#241a30';
  ctx.beginPath(); ctx.roundRect(830, 30, 130, 14, 7); ctx.fill();
  ctx.fillStyle = p.boostActive ? '#3cdcff' : '#ff8c42';
  if (p.boost > 1) { ctx.beginPath(); ctx.roundRect(830, 30, 130 * clamp(p.boost / 100, 0, 1), 14, 7); ctx.fill(); }

  // Wrong way + off-track warnings.
  if (p.wrongWay) {
    ctx.fillStyle = '#ff3d3d'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ WRONG WAY', VIEW_W / 2, HUD_H + 30);
  } else if (p.offTrack) {
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW!', VIEW_W / 2, HUD_H + 28);
  }

  drawMinimap(ctx, 1000, 8, 200, 48, race.cars);
}

// 3-2-1-GO gantry lights.
export function drawCountdown(ctx, phase) {
  const cx = VIEW_W / 2, cy = 210;
  panel(ctx, cx - 190, cy - 70, 380, 140, 'rgba(12,9,20,0.85)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText(phase === 'go' ? 'GO!' : 'GET READY', cx, cy - 42);
  for (let i = 0; i < 3; i++) {
    const lit = phase === 'go' || (phase === 'count' && i < 3);
    const on = phase === 'go' ? true : false;
    void lit;
    ctx.fillStyle = '#1c1420';
    ctx.beginPath(); ctx.arc(cx - 70 + i * 70, cy + 12, 26, 0, Math.PI * 2); ctx.fill();
    if (phase === 'go') {
      ctx.fillStyle = '#2ee6a8';
      ctx.beginPath(); ctx.arc(cx - 70 + i * 70, cy + 12, 20, 0, Math.PI * 2); ctx.fill();
    } else if (i < phase) {
      ctx.fillStyle = '#ff3d3d';
      ctx.beginPath(); ctx.arc(cx - 70 + i * 70, cy + 12, 20, 0, Math.PI * 2); ctx.fill();
    }
    void on;
  }
  ctx.fillStyle = '#b9aec9'; ctx.font = '14px sans-serif';
  ctx.fillText(phase === 'go' ? 'HOLD ↑ TO LAUNCH' : 'LIGHTS OUT IN A MOMENT…', cx, cy + 52);
}

export function drawTitle(ctx, time, hover) {
  ctx.fillStyle = 'rgba(16,10,26,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 1.6) * 6;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('★  A DESERT DUSK GRAND PRIX  ★', VIEW_W / 2, 190 + bob);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('EMBER RIDGE', VIEW_W / 2, 270 + bob);
  ctx.fillStyle = '#ff5a1f';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 350 + bob);
  ctx.fillStyle = '#e8e2f2';
  ctx.font = '20px sans-serif';
  ctx.fillText('6 cars. 3 laps. One ridge at dusk. Drift the hairpin, ride the boost pads,', VIEW_W / 2, 428);
  ctx.fillText('and take the chequered flag first.', VIEW_W / 2, 456);
  drawButton(ctx, VIEW_W / 2 - 130, 500, 260, 62, '▶  START RACE', hover('start'));
  ctx.fillStyle = '#b9aec9'; ctx.font = '15px sans-serif';
  ctx.fillText('Arrows / WASD drive  ·  SPACE drift  ·  SHIFT boost  ·  P pause  ·  M mute', VIEW_W / 2, 600);
  ctx.fillText('Best played with sound on — the engine is synthesised live.', VIEW_W / 2, 626);
}

export function drawButton(ctx, x, y, w, h, label, isHover) {
  ctx.save();
  ctx.fillStyle = isHover ? '#ff7a3d' : '#ff5a1f';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return { x, y, w, h };
}

export function hitTest(btn, mx, my) {
  return mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h;
}

// Car select: three cards, mouse or 1/2/3 keys, stats shown as bars.
export function drawCarSelect(ctx, selected, hover) {
  ctx.fillStyle = 'rgba(16,10,26,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 46px sans-serif';
  ctx.fillText('CHOOSE YOUR CAR', VIEW_W / 2, 120);
  ctx.fillStyle = '#b9aec9'; ctx.font = '17px sans-serif';
  ctx.fillText('Each one drives differently — pick for the corners, or for the straight.', VIEW_W / 2, 158);
  const cards = [];
  PLAYER_CARS.forEach((car, i) => {
    const x = 150 + i * 340, y = 210, w = 300, h = 400;
    const isSel = selected === i;
    const isHover = hover(`car${i}`);
    ctx.save();
    ctx.fillStyle = isSel ? '#2a1e3d' : 'rgba(12,9,20,0.85)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = isSel ? '#ffd23e' : (isHover ? '#ff5a1f' : 'rgba(255,255,255,0.2)');
    ctx.lineWidth = isSel ? 4 : 2; ctx.stroke();
    // Big top-down car drawing.
    ctx.translate(x + w / 2, y + 120);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(2.6, 2.6);
    ctx.fillStyle = car.dark;
    ctx.beginPath(); ctx.roundRect(-15, -8, 30, 16, 4); ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(-13, -6.5, 26, 13, 3); ctx.fill();
    ctx.fillStyle = 'rgba(16,20,32,0.9)';
    ctx.beginPath(); ctx.roundRect(-4, -6, 11, 12, 3); ctx.fill();
    ctx.fillStyle = car.accent; ctx.fillRect(-14, -1.5, 26, 3);
    ctx.fillStyle = '#0c0a10';
    ctx.fillRect(8, -9.5, 7, 3.5); ctx.fillRect(8, 6, 7, 3.5);
    ctx.fillRect(-12, -9.5, 7, 3.5); ctx.fillRect(-12, 6, 7, 3.5);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = car.color; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`★ ${car.tag} ★`, x + w / 2, y + 210);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif';
    ctx.fillText(car.name, x + w / 2, y + 246);
    ctx.fillStyle = '#d8d0e6'; ctx.font = '14px sans-serif';
    ctx.fillText(car.desc, x + w / 2, y + 278, w - 30);
    statBar(ctx, x + 30, y + 305, w - 60, 'TOP SPEED', car.topSpeed / 385);
    statBar(ctx, x + 30, y + 335, w - 60, 'ACCEL', car.accel / 285);
    statBar(ctx, x + 30, y + 365, w - 60, 'GRIP', car.grip / 1.22);
    if (isSel) {
      ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 16px sans-serif';
      ctx.fillText('✓ SELECTED', x + w / 2, y + 392);
    }
    ctx.restore();
    cards.push({ x, y, w, h, index: i });
  });
  drawButton(ctx, VIEW_W / 2 - 130, 660, 260, 56, 'RACE  ▶', hover('race'));
  return cards;
}

function statBar(ctx, x, y, w, label, frac) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b9aec9'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#241a30';
  ctx.beginPath(); ctx.roundRect(x + 78, y - 6, w - 78, 12, 6); ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath(); ctx.roundRect(x + 78, y - 6, (w - 78) * clamp(frac, 0, 1), 12, 6); ctx.fill();
}

// Results: chequered header, full classification, lap times, confetti.
export function drawResults(ctx, race, hover) {
  ctx.fillStyle = 'rgba(16,10,26,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  // Chequered banner.
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(cx - 360 + i * 30, 84, 30, 22);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 52px sans-serif';
  ctx.fillText(race.player.position === 1 ? '🏆  YOU WIN!' : '🏁  RACE COMPLETE', cx, 160);
  ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
  ctx.fillText(`You finished ${race.player.position}${ordinal(race.player.position)} of 6 in ${formatTime(race.player.finishTime)}`, cx, 200);
  ctx.fillStyle = '#b9aec9'; ctx.font = '16px sans-serif';
  ctx.fillText(`Best lap ${formatTime(race.player.bestLap)}  ·  ${race.player.name}  ·  Ember Ridge`, cx, 228);

  panel(ctx, cx - 330, 260, 660, 300, 'rgba(12,9,20,0.88)');
  ctx.font = 'bold 17px sans-serif';
  const rows = race.standings;
  rows.forEach((car, i) => {
    const y = 292 + i * 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23e' : '#fff';
    ctx.fillText(`${i + 1}`, cx - 300, y);
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(cx - 262, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(car.name + (car.isPlayer ? '  (YOU)' : ''), cx - 240, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d8d0e6';
    ctx.fillText(car.finishTime !== null ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap, TOTAL_LAPS)}`, cx + 130, y);
    ctx.fillStyle = '#b9aec9'; ctx.font = '14px sans-serif';
    ctx.fillText(`BEST ${formatTime(car.bestLap)}`, cx + 300, y);
    ctx.font = 'bold 17px sans-serif';
  });
  drawButton(ctx, cx - 130, 600, 260, 56, '↻  RACE AGAIN', hover('again'));
  ctx.fillStyle = '#b9aec9'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('or press R to restart', cx, 678);
}

function ordinal(n) { return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'; }

export function drawPaused(ctx, hover) {
  ctx.fillStyle = 'rgba(16,10,26,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 56px sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 300);
  ctx.fillStyle = '#b9aec9'; ctx.font = '18px sans-serif';
  ctx.fillText('P to resume  ·  R to restart  ·  M to mute', VIEW_W / 2, 360);
  drawButton(ctx, VIEW_W / 2 - 130, 410, 260, 56, 'RESUME  ▶', hover('resume'));
}

// Confetti pieces for the finish screen.
export function makeConfetti(count, random) {
  const pieces = [];
  const colors = ['#ffd23e', '#ff5a1f', '#2ee6a8', '#22b8ff', '#ff3d81', '#fff'];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: random() * VIEW_W, y: -20 - random() * 300,
      vx: (random() - 0.5) * 60, vy: 90 + random() * 140,
      w: 6 + random() * 7, h: 4 + random() * 6,
      color: colors[i % colors.length], rot: random() * Math.PI, vr: (random() - 0.5) * 6,
    });
  }
  return pieces;
}
export function drawConfetti(ctx, pieces, dt) {
  for (const p of pieces) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.y > VIEW_H + 20) { p.y = -20; p.x = Math.random() * VIEW_W; }
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}
