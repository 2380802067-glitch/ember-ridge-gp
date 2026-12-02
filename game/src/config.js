// Ember Ridge Grand Prix — shared tuning and car roster.
// One clear job: every number that tunes how the race feels lives here.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HUD_H = 64;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 66;
export const CAR_LENGTH = 30;
export const CAR_WIDTH = 16;

// Seeded random: deterministic shot scenes, varied live races.
export function makeSeededRandom(seed) {
  let s = seed >>> 0 || 1;
  return function seededRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

// The three player cars: each one really does drive differently.
export const PLAYER_CARS = [
  {
    id: 'ember', name: 'EMBER GT', tag: 'BALANCED',
    color: '#ff5a1f', dark: '#b23408', accent: '#ffd23e',
    topSpeed: 335, accel: 210, grip: 1.0, desc: 'Even everywhere. The safe pick for a first win.',
  },
  {
    id: 'comet', name: 'COMET S', tag: 'TOP SPEED',
    color: '#22b8ff', dark: '#0a5f9e', accent: '#e8fbff',
    topSpeed: 385, accel: 150, grip: 0.86, desc: 'Fastest on the straight, lazy off the line, slides wide.',
  },
  {
    id: 'dart', name: 'DART X', tag: 'GRIP + ACCEL',
    color: '#ffd23e', dark: '#a67c00', accent: '#ff5a1f',
    topSpeed: 295, accel: 285, grip: 1.22, desc: 'Leaps out of corners and sticks. Runs out of legs on the straight.',
  },
];

// The five AI rivals: colour, silhouette and pace all differ.
export const AI_DRIVERS = [
  { name: 'ROSA', color: '#ff3d81', dark: '#a3134e', topSpeed: 330, accel: 205, grip: 1.0, skill: 0.97, shape: 'coupe' },
  { name: 'KAI', color: '#7c5cff', dark: '#4526b8', topSpeed: 345, accel: 195, grip: 0.95, skill: 0.96, shape: 'f1' },
  { name: 'MIRA', color: '#2ee6a8', dark: '#0d7a52', topSpeed: 320, accel: 225, grip: 1.05, skill: 0.94, shape: 'hatch' },
  { name: 'OTTO', color: '#ff8c42', dark: '#a34d0c', topSpeed: 355, accel: 180, grip: 0.9, skill: 0.95, shape: 'coupe' },
  { name: 'JUNE', color: '#e8e8f2', dark: '#8a8aa0', topSpeed: 312, accel: 235, grip: 1.08, skill: 0.93, shape: 'hatch' },
];

export const DRIVER_NAMES = ['YOU', 'ROSA', 'KAI', 'MIRA', 'OTTO', 'JUNE'];
