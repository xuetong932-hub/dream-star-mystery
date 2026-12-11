import * as THREE from 'three';
import { T, EN } from './i18n.js';

// The world is an endless strip along +x, cut into chunks. Each chunk gets a
// biome picked deterministically from its index, so the same place always
// looks the same and neighbours line up without storing anything.
export const CHUNK = 120;
export const FRONT_Z = 24;     // the cutaway "glass" facing the camera
export const BACK_Z = -420;    // far edge of the generated sea bed

export const BIOMES = {
  harbor:     { name: T('启航码头', 'Departure Harbour'),   depth: -14, rough: 1 },
  tropical:   { name: T('热带岛屿', 'Tropical Isles'),   depth: -13, rough: 3.5 },
  reef:       { name: T('珊瑚礁浅滩', 'Coral Shallows'), depth: -7,  rough: 1 },
  rocks:      { name: T('礁石迷阵', 'Rock Maze'),   depth: -14, rough: 7 },
  mermaid:    { name: T('美人鱼礁湾', 'Mermaid Reef Bay'), depth: -11, rough: 3 },
  whirlpool:  { name: T('漩涡海峡', 'Whirlpool Strait'),   depth: -24, rough: 4 },
  lighthouse: { name: T('灯塔岛', 'Lighthouse Isle'),     depth: -17, rough: 3 },
  trench:     { name: T('鲸鱼海沟', 'Whale Trench'),   depth: -46, rough: 2 },
  ruins:      { name: T('沉没古城', 'Sunken City'),   depth: -24, rough: 2 },
  kraken:     { name: T('海怪巢穴', "Kraken's Lair"),   depth: -32, rough: 5 },
  glacier:    { name: T('冰川海域', 'Glacier Waters'),   depth: -22, rough: 5 },
};
const ORDER = ['tropical', 'reef', 'rocks', 'mermaid', 'whirlpool', 'lighthouse', 'trench', 'ruins', 'kraken', 'glacier'];

export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Every run of 10 chunks contains each biome once, shuffled per run, so the
// voyage keeps cycling through all of them forever without long repeats.
const FIRST_LAP = ['tropical', 'reef', 'mermaid', 'whirlpool', 'rocks', 'lighthouse', 'trench', 'ruins', 'kraken', 'glacier'];
const lapCache = new Map();
function lap(n) {
  if (n === 0) return FIRST_LAP;
  if (lapCache.has(n)) return lapCache.get(n);
  const a = ORDER.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(hash(n * 31.7 + i) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const prevLast = lap(n - 1)[ORDER.length - 1];
  if (a[0] === prevLast) [a[0], a[1]] = [a[1], a[0]];
  lapCache.set(n, a);
  return a;
}
export function biomeOf(c) {
  if (c <= 0) return 'harbor';
  const n = Math.floor((c - 1) / ORDER.length);
  return lap(n)[(c - 1) % ORDER.length];
}
export const chunkOf = (x) => Math.floor(x / CHUNK);
export const biomeAt = (x) => biomeOf(chunkOf(x));

// Depth control points every STEP units, smoothed with a Catmull-Rom spline.
const STEP = 20;
function pointDepth(i) {
  const b = BIOMES[biomeAt(i * STEP + STEP / 2)];
  return b.depth + (hash(i * 3.7 + 1) - 0.5) * 2 * b.rough;
}
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
export function routeDepth(x) {
  const f = x / STEP;
  const i = Math.floor(f);
  const d = catmull(pointDepth(i - 1), pointDepth(i), pointDepth(i + 1), pointDepth(i + 2), f - i);
  return Math.min(d, -4.5);
}

export function seafloorHeight(x, z) {
  let h = routeDepth(x);
  h += 0.9 * Math.sin(x * 0.21 + z * 0.13) + 0.45 * Math.sin(x * 0.53 - z * 0.37);
  const back = THREE.MathUtils.smoothstep(-z, -FRONT_Z + 6, 30);
  h += back * (3.2 * Math.sin(x * 0.035 + z * 0.05) * Math.cos(z * 0.045 - x * 0.012)
             + 1.6 * Math.sin(x * 0.09 - z * 0.07));
  h += THREE.MathUtils.smoothstep(-z, 70, 260) * 9;
  return h;
}
