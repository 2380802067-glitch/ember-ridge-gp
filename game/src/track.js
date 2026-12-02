// Ember Ridge Grand Prix — the circuit.
// One clear job: the track centreline, its geometry helpers, and drawing it.
// The circuit: long start straight along the bottom, a fast right sweeper,
// an S-curve across the top, a tight hairpin at the far left, and a bridge
// kink that drops back onto the straight. One closed loop, no branches.
import { VIEW_W, VIEW_H, HUD_H, TRACK_WIDTH, clamp } from './config.js';

// Control points of the centreline (world space, y grows downward).
// The loop runs clockwise: start straight left->right along the bottom.
const CONTROL = [
  [170, 640], [380, 668], [640, 668], [900, 662], [1085, 620],
  [1160, 500], [1130, 360], [1010, 260], [830, 235], [700, 285],
  [585, 350], [470, 300], [330, 235], [190, 255], [120, 380],
  [135, 520], [150, 600],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// Sample the closed spline into a dense polyline.
function sampleCentreline() {
  const pts = [];
  const n = CONTROL.length;
  const per = 26;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      pts.push([catmullRom(p0[0], p1[0], p2[0], p3[0], t), catmullRom(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  return pts;
}

export const CENTRE = sampleCentreline();
export const CENTRE_COUNT = CENTRE.length;

// Cumulative distance along the centreline, for progress / lap math.
export const CUMDIST = [0];
for (let i = 1; i <= CENTRE_COUNT; i++) {
  const a = CENTRE[i - 1], b = CENTRE[i % CENTRE_COUNT];
  CUMDIST.push(CUMDIST[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LENGTH = CUMDIST[CENTRE_COUNT];

// Start/finish sits on the long bottom straight, well past the hairpin
// approach so the grid rows all point straight down the straight.
export const START_INDEX = 34;
export const START_POINT = CENTRE[START_INDEX];
export const START_ANGLE = Math.atan2(
  CENTRE[START_INDEX + 1][1] - CENTRE[START_INDEX - 1][1],
  CENTRE[START_INDEX + 1][0] - CENTRE[START_INDEX - 1][0],
);

// Boost pads: two glowing strips on the long start straight.
export const BOOST_PADS = [
  { index: 58, w: 46 }, { index: 96, w: 46 },
];

// Nearest centreline sample to a point; also returns lateral distance.
export function nearestOnTrack(x, y, hintIndex) {
  // Fixed-centre window scan: the centre must not move while scanning,
  // or the window drifts and the true nearest point is never examined.
  const center = hintIndex || 0;
  let best = center, bestD = Infinity;
  const span = 40;
  for (let k = -span; k <= span; k++) {
    const i = (center + k + CENTRE_COUNT * 2) % CENTRE_COUNT;
    const d = (CENTRE[i][0] - x) ** 2 + (CENTRE[i][1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / shot setup), fall back to a full scan.
  if (bestD > 120 * 120) {
    bestD = Infinity;
    for (let i = 0; i < CENTRE_COUNT; i++) {
      const d = (CENTRE[i][0] - x) ** 2 + (CENTRE[i][1] - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, lateral: Math.sqrt(bestD) };
}

export function pointAt(index, ahead = 0) {
  const i = ((Math.round(index) + ahead) % CENTRE_COUNT + CENTRE_COUNT) % CENTRE_COUNT;
  return CENTRE[i];
}
export function angleAt(index) {
  const a = CENTRE[((index - 2) % CENTRE_COUNT + CENTRE_COUNT) % CENTRE_COUNT];
  const b = CENTRE[((index + 2) % CENTRE_COUNT + CENTRE_COUNT) % CENTRE_COUNT];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
export function progressOf(index) { return CUMDIST[index] / TRACK_LENGTH; }

// Grid slots: two columns behind the start line, player at the back of
// the front row so the field is ahead at the lights.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const idx = START_INDEX - 4 - row * 10;
  const p = pointAt(idx);
  const ang = angleAt(idx);
  const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
  const off = (col === 0 ? -16 : 16);
  return { x: p[0] + nx * off, y: p[1] + ny * off, angle: ang, index: ((idx % CENTRE_COUNT) + CENTRE_COUNT) % CENTRE_COUNT };
}

// ---- scenery, placed once so every frame draws the same desert ----
function scatterDecor(random) {
  const items = [];
  const kinds = ['cactus', 'rock', 'bush', 'bone'];
  for (let i = 0; i < 46; i++) {
    const x = 30 + random() * (VIEW_W - 60);
    const y = HUD_H + 26 + random() * (VIEW_H - HUD_H - 50);
    let onTrack = false;
    for (let j = 0; j < CENTRE_COUNT; j += 4) {
      if ((CENTRE[j][0] - x) ** 2 + (CENTRE[j][1] - y) ** 2 < 62 * 62) { onTrack = true; break; }
    }
    if (!onTrack) items.push({ x, y, kind: kinds[i % kinds.length], s: 0.7 + random() * 0.9, r: random() * Math.PI });
  }
  return items;
}
export const DECOR = scatterDecor((() => { let s = 20261202; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })());

// ---- drawing ----
export function drawTrackBase(ctx, time) {
  // Dusk desert ground.
  const g = ctx.createLinearGradient(0, HUD_H, 0, VIEW_H);
  g.addColorStop(0, '#3a2350');
  g.addColorStop(0.45, '#5c2f4e');
  g.addColorStop(1, '#8a3d2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  // Distant ridge silhouettes.
  ctx.fillStyle = '#2c1a44';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  for (let x = 0; x <= VIEW_W; x += 80) ctx.lineTo(x, 235 + Math.sin(x * 0.011) * 34 + Math.cos(x * 0.004) * 22);
  ctx.lineTo(VIEW_W, HUD_H); ctx.lineTo(0, HUD_H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241636';
  ctx.beginPath();
  ctx.moveTo(0, 340);
  for (let x = 0; x <= VIEW_W; x += 90) ctx.lineTo(x, 300 + Math.sin(x * 0.017 + 2) * 26);
  ctx.lineTo(VIEW_W, HUD_H); ctx.lineTo(0, HUD_H); ctx.closePath(); ctx.fill();

  // Low sun glow, top right — drawn after the ridges so it stays visible.
  const sun = ctx.createRadialGradient(1060, 130, 10, 1060, 130, 260);
  sun.addColorStop(0, 'rgba(255,190,90,0.55)');
  sun.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(760, HUD_H, 520, 340);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(1060, 128, 26, 0, Math.PI * 2); ctx.fill();

  // Scenery.
  for (const d of DECOR) drawDecorItem(ctx, d);

  // Track ribbon: dark asphalt with a lighter edge, then kerbs at corners.
  drawRibbon(ctx, TRACK_WIDTH + 14, '#1c1420');
  drawRibbon(ctx, TRACK_WIDTH, '#33313d');
  drawRibbon(ctx, TRACK_WIDTH - 8, '#3a3846');
  // Centre dashed line.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 26]);
  ctx.beginPath();
  CENTRE.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  drawKerbs(ctx);
  drawTyreWalls(ctx);
  drawBoostPads(ctx, time);
  drawGrandstand(ctx);
  drawFinishLine(ctx);
  drawStartGantry(ctx);
}

function drawRibbon(ctx, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  CENTRE.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath(); ctx.stroke();
}

function drawKerbs(ctx) {
  // Red/white kerb blocks on the outside of the two tightest corners.
  const zones = [[150, 185], [330, 365]];
  for (const [a, b] of zones) {
    for (let i = a; i < b; i += 2) {
      const p = CENTRE[i % CENTRE_COUNT];
      const ang = angleAt(i);
      const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
      const side = i < 260 ? 1 : -1;
      ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#e8452c' : '#f5f0e6';
      ctx.save();
      ctx.translate(p[0] + nx * side * (TRACK_WIDTH / 2 + 3), p[1] + ny * side * (TRACK_WIDTH / 2 + 3));
      ctx.rotate(ang);
      ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
  }
}

function drawTyreWalls(ctx) {
  // Rings of stacked tyres guarding the hairpin and the sweeper.
  const spots = [[168, -1], [178, 1], [340, 1], [352, -1], [430, 1]];
  for (const [idx, side] of spots) {
    const p = CENTRE[idx % CENTRE_COUNT];
    const ang = angleAt(idx);
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    for (let k = -2; k <= 2; k++) {
      const q = CENTRE[(idx + k * 4 + CENTRE_COUNT) % CENTRE_COUNT];
      const a2 = angleAt(idx + k * 4);
      const nx2 = Math.cos(a2 + Math.PI / 2), ny2 = Math.sin(a2 + Math.PI / 2);
      ctx.fillStyle = '#17121c';
      ctx.beginPath(); ctx.arc(q[0] + nx2 * side * (TRACK_WIDTH / 2 + 12), q[1] + ny2 * side * (TRACK_WIDTH / 2 + 12), 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d3345';
      ctx.beginPath(); ctx.arc(q[0] + nx2 * side * (TRACK_WIDTH / 2 + 12), q[1] + ny2 * side * (TRACK_WIDTH / 2 + 12), 3.5, 0, Math.PI * 2); ctx.fill();
    }
    void p; void nx; void ny;
  }
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.index);
    const ang = angleAt(pad.index);
    const pulse = 0.65 + 0.35 * Math.sin(time * 5 + pad.index);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(60,220,255,${0.5 * pulse + 0.25})`;
    ctx.fillRect(-pad.w / 2, -TRACK_WIDTH / 2 + 6, pad.w, TRACK_WIDTH - 12);
    ctx.fillStyle = '#bff4ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('BOOST', 0, 0);
    ctx.restore();
  }
}

function drawDecorItem(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.r);
  ctx.scale(d.s, d.s);
  if (d.kind === 'cactus') {
    ctx.strokeStyle = '#2f7a4a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-10, -12); ctx.lineTo(-10, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(10, -18); ctx.lineTo(10, -28); ctx.stroke();
  } else if (d.kind === 'rock') {
    ctx.fillStyle = '#6b4a5e';
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-6, -8); ctx.lineTo(8, -6); ctx.lineTo(13, 4); ctx.closePath(); ctx.fill();
  } else if (d.kind === 'bush') {
    ctx.fillStyle = '#4a6b35';
    ctx.beginPath(); ctx.arc(-6, 0, 7, 0, Math.PI * 2); ctx.arc(5, -2, 8, 0, Math.PI * 2); ctx.arc(0, -6, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-9, -7); ctx.moveTo(6, 0); ctx.lineTo(9, -7); ctx.stroke();
  }
  ctx.restore();
}

function drawGrandstand(ctx) {
  // Grandstand on the inside of the start straight, with a crowd.
  ctx.save();
  ctx.translate(560, 560);
  ctx.fillStyle = '#241a30';
  ctx.fillRect(-150, -52, 300, 52);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(-150, -52, 300, 10);
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EMBER RIDGE', 0, -46);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 22; c++) {
      ctx.fillStyle = ['#ffd23e', '#22b8ff', '#ff3d81', '#2ee6a8', '#f5f0e6'][(r * 7 + c) % 5];
      ctx.beginPath(); ctx.arc(-138 + c * 13, -28 + r * 11, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawFinishLine(ctx) {
  const p = START_POINT;
  const ang = START_ANGLE;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(ang);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-8 + c * 8, -TRACK_WIDTH / 2 + r * (TRACK_WIDTH / 8), 8, TRACK_WIDTH / 8);
    }
  }
  ctx.restore();
}

function drawStartGantry(ctx) {
  const p = START_POINT;
  const ang = START_ANGLE;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(ang + Math.PI / 2);
  ctx.fillStyle = '#1c1420';
  ctx.fillRect(-TRACK_WIDTH / 2 - 8, -46, 10, 46);
  ctx.fillRect(TRACK_WIDTH / 2 - 2, -46, 10, 46);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(-TRACK_WIDTH / 2 - 8, -58, TRACK_WIDTH + 16, 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EMBER RIDGE GP', 0, -51);
  ctx.restore();
}

export function drawMinimap(ctx, x, y, w, h, cars) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,16,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  ctx.stroke();
  const sx = w / VIEW_W, sy = h / VIEW_H;
  ctx.strokeStyle = '#8a7f96'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTRE.forEach(([px, py], i) => {
    const mx = x + px * sx, my = y + py * sy;
    i === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  });
  ctx.closePath(); ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(x + car.x * sx, y + car.y * sy, car.isPlayer ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  ctx.restore();
}
