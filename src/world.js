// Endless world: builds chunks ahead of the camera and frees them behind it.
import * as THREE from 'three';
import { CHUNK, FRONT_Z, biomeOf, seafloorHeight, routeDepth } from './terrain.js';
import { buildTerrainChunk, waveHeight } from './ocean.js';
import * as P from './props.js';
import * as X from './props_extra.js';
import { spawn, MODELS } from './models.js';
import { Mermaid } from './mermaid.js';

const LOAD_BEHIND = 380;
const LOAD_AHEAD = 760;

function onFloor(obj, x, z, sink = 0.2) {
  obj.position.set(x, seafloorHeight(x, z) - sink, z);
  return obj;
}

// ---------- shared content every chunk gets ----------
function commonLife(ctx) {
  const { x0, r, rr, statics, group, anims, biome } = ctx;
  const coralDensity = { reef: 90, mermaid: 70, ruins: 40, glacier: 12, trench: 18, kraken: 25, harbor: 30 }[biome] ?? 45;
  for (let i = 0; i < coralDensity; i++) {
    const x = rr(x0, x0 + CHUNK);
    const z = r() < 0.7 ? rr(4, FRONT_Z - 1.5) : rr(-60, 4);
    statics.add(onFloor(P.makeCoral(r), x, z));
  }
  for (let i = 0; i < (biome === 'glacier' ? 4 : 14); i++) {
    statics.add(onFloor(P.makeSeaweed(r), rr(x0, x0 + CHUNK), rr(-40, FRONT_Z - 2), 0));
  }
  // Background mountains.
  const icy = biome === 'glacier';
  for (let x = x0; x < x0 + CHUNK; x += rr(30, 48)) {
    const m = P.makeMountain(r, rr(icy ? 80 : 40, icy ? 150 : 90), rr(40, 70), { snowLine: icy ? 0.3 : 0.72, green: !icy });
    m.position.set(x, -2, rr(-330, -430));
    statics.add(m);
  }
  // Fish.
  const schools = [];
  for (let i = 0; i < 4; i++) {
    const sx = rr(x0, x0 + CHUNK), sz = rr(-8, 16);
    schools.push({ x: sx, y: rr(seafloorHeight(sx, sz) + 3, -3), z: sz, radius: rr(5, 13), speed: rr(0.15, 0.4) * (r() > 0.5 ? 1 : -1), count: 18 + Math.floor(r() * 30), size: rr(0.6, 1.1) });
  }
  const fish = P.makeFishSchools(r, schools);
  group.add(fish.mesh);
  anims.push((t) => fish.update(t));
  // A turtle now and then.
  if (r() < 0.7) {
    const turtle = P.makeTurtle();
    const tx = rr(x0 + 20, x0 + CHUNK - 20), tz = rr(4, 18);
    const base = new THREE.Vector3(tx, rr(seafloorHeight(tx, tz) + 2.5, -4), tz);
    group.add(turtle);
    const ph = r() * 6;
    anims.push((t) => {
      const k = t * 0.45 + ph;
      turtle.position.set(base.x + Math.sin(k * 0.3) * 16, base.y + Math.sin(k) * 0.6, base.z);
      turtle.rotation.y = Math.cos(k * 0.3) > 0 ? 0 : Math.PI;
      turtle.userData.flippers.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.5; });
    });
  }
}

function addJellyfish(ctx, n, deep = false) {
  const { x0, r, rr, group, anims } = ctx;
  for (let i = 0; i < n; i++) {
    const j = P.makeJellyfish(r);
    const jx = rr(x0, x0 + CHUNK), jz = rr(4, 20);
    const floor = seafloorHeight(jx, jz);
    const base = new THREE.Vector3(jx, deep ? rr(floor + 4, floor * 0.5) : rr(Math.max(floor + 4, -20), -4), jz);
    group.add(j);
    const ph = r() * 6;
    anims.push((t) => {
      const p = (Math.sin(t * 1.6 + ph) + 1) / 2;
      j.position.set(base.x, base.y + Math.sin(t * 0.5 + ph) * 1.5, base.z);
      j.scale.set(1 + p * 0.15, 1 - p * 0.15, 1 + p * 0.15);
    });
  }
}

function addBottles(ctx, n) {
  const { x0, rr, group, anims, r } = ctx;
  for (let i = 0; i < n; i++) {
    const b = X.makeBottle();
    const bx = rr(x0, x0 + CHUNK), bz = rr(-12, 14);
    group.add(b);
    const ph = r() * 6;
    anims.push((t) => {
      b.position.set(bx, waveHeight(bx, bz, t) + 0.1, bz);
      b.rotation.set(Math.sin(t * 1.3 + ph) * 0.3, t * 0.2 + ph, Math.sin(t + ph) * 0.4);
    });
  }
}

function addFlyingFish(ctx, n) {
  const { x0, rr, group, anims } = ctx;
  const z = rr(6, 14);
  const fishes = [];
  for (let i = 0; i < n; i++) {
    const f = X.makeFlyingFish();
    group.add(f);
    fishes.push({ f, ph: i * 0.13, z: z + (i % 3) * 1.5 });
  }
  const start = rr(x0, x0 + 40);
  anims.push((t) => {
    for (const o of fishes) {
      const cyc = ((t * 0.18 + o.ph) % 1 + 1) % 1;
      const x = start + cyc * 80;
      const leap = (cyc * 4) % 1;
      const y = leap < 0.55 ? Math.sin((leap / 0.55) * Math.PI) * 3.2 - 0.3 : -0.3 - Math.sin(((leap - 0.55) / 0.45) * Math.PI) * 1.5;
      o.f.position.set(x, y, o.z);
      o.f.rotation.z = leap < 0.55 ? Math.cos((leap / 0.55) * Math.PI) * 0.6 : 0;
    }
  });
}

function addDolphins(ctx) {
  const { x0, group, anims } = ctx;
  for (let i = 0; i < 4; i++) {
    const d = P.makeDolphin();
    group.add(d);
    const xs = x0 + 10 + i * 4, z = 8 + i * 2.2, ph = i * 0.18;
    const yAt = (c) => {
      const leap = (c * 3) % 1;
      return leap < 0.45 ? Math.sin((leap / 0.45) * Math.PI) * 4.2 - 0.8 : -0.8 - Math.sin(((leap - 0.45) / 0.55) * Math.PI) * 3.5;
    };
    anims.push((t) => {
      const c = ((t * 0.22 + ph) % 1 + 1) % 1;
      const y = yAt(c);
      d.position.set(xs + c * 80, y, z);
      d.rotation.z = Math.atan2(yAt((c + 0.004) % 1) - y, 0.32);
    });
  }
}

// ---------- biome builders ----------
const BUILD = {
  harbor(ctx) {
    const { x0, statics, r } = ctx;
    const pier = P.makePier(18);
    pier.position.set(x0 + 4, 0, -11);
    statics.add(pier);
    statics.add(P.makeIsland(r, x0 + 80, -42, { radius: 12, hill: 4, palms: 5 }));
  },

  tropical(ctx) {
    const { x0, r, rr, statics } = ctx;
    statics.add(P.makeIsland(r, x0 + rr(20, 50), rr(-50, -36), { radius: rr(11, 15), hill: rr(4, 6), palms: 6 }));
    statics.add(P.makeIsland(r, x0 + rr(70, 100), rr(-28, -20), { radius: rr(5, 8), hill: 2.5, palms: 3, rocks: 3 }));
    if (r() < 0.6) statics.add(P.makeIsland(r, x0 + rr(30, 90), 13, { radius: 4, hill: 1, palms: 1, rocks: 2 }));
    statics.add(P.makeSeaStack(r, x0 + rr(0, CHUNK), rr(-16, -10), { top: 2.5, radius: 2.5, dark: false }));
    addFlyingFish(ctx, 7);
    if (r() < 0.4) addMermaidRock(ctx);
    addBottles(ctx, 1);
  },

  reef(ctx) {
    const { x0, r, rr, statics } = ctx;
    for (let i = 0; i < 10; i++) {
      const x = rr(x0, x0 + CHUNK), z = rr(-30, 14);
      if (Math.abs(z) < 6) continue;
      const mound = P.makeReefMound(r, rr(4, 7), Math.min(rr(3, 6), -seafloorHeight(x, z) - 3));
      onFloor(mound, x, z, 0.5);
      statics.add(mound);
      const top = mound.position.y + mound.userData.height;
      for (let k = 0; k < 6; k++) {
        const c = P.makeCoral(r);
        const a = r() * Math.PI * 2, d = r() * mound.userData.radius * 0.6;
        c.position.set(x + Math.cos(a) * d, top - d * 0.5, z + Math.sin(a) * d);
        statics.add(c);
      }
    }
    addDolphins(ctx);
    if (r() < 0.6) addMermaidRock(ctx);
    addBottles(ctx, 2);
    addFlyingFish(ctx, 5);
  },

  rocks(ctx) {
    const { x0, r, rr, statics } = ctx;
    for (let i = 0; i < 16; i++) statics.add(P.makeSeaStack(r, rr(x0, x0 + CHUNK), rr(-55, -9), { top: rr(2, 8), radius: rr(1.8, 4) }));
    for (let i = 0; i < 6; i++) statics.add(P.makeSeaStack(r, rr(x0, x0 + CHUNK), rr(9, 16), { top: rr(0.3, 1.4), radius: rr(1.2, 2.2) }));
    ghostShip(ctx, 0.45);
  },

  mermaid(ctx) {
    const { x0, r, rr, statics, group, anims } = ctx;
    const perches = [[x0 + rr(15, 35), -14, 1.4], [x0 + rr(50, 70), 12, 0.9], [x0 + rr(85, 105), -28, 2.0]];
    for (const [x, z, top] of perches) {
      statics.add(P.makeSeaStack(r, x, z, { top, radius: 3.2, dark: false }));
      addMermaid(ctx, { x, y: top, z });
      const sp = X.makeSparkles(r, 40, 4, 6);
      sp.position.set(x, top, z);
      group.add(sp);
    }
    // Glowing pearl shells on the sea bed.
    for (let i = 0; i < 6; i++) {
      const c = X.makeCrystal(r);
      c.scale.setScalar(0.6);
      statics.add(onFloor(c, rr(x0, x0 + CHUNK), rr(6, 20), -0.5));
    }
    addJellyfish(ctx, 3);
  },

  whirlpool(ctx) {
    const { x0, r, rr, group, anims, chunk, statics } = ctx;
    const spots = [[x0 + rr(30, 50), 0, 11, true], [x0 + rr(85, 105), 0, 10, true], [x0 + rr(10, 40), -32, 13, false], [x0 + rr(60, 100), -50, 7, false]];
    for (const [x, z, rad, lane] of spots) {
      const w = X.makeWhirlpool(rad);
      group.add(w);
      anims.push((t) => { w.position.set(x, waveHeight(x, z, t) + 0.25, z); w.rotation.y = -t * 0.8; });
      if (lane) chunk.whirlpools.push({ x, z, r: rad, used: false });
    }
    for (let i = 0; i < 4; i++) statics.add(P.makeSeaStack(r, rr(x0, x0 + CHUNK), rr(-45, -15), { top: rr(1, 5), radius: rr(1.5, 3) }));
    addBottles(ctx, 2);
  },

  lighthouse(ctx) {
    const { x0, r, rr, statics, group, anims } = ctx;
    const ix = x0 + rr(40, 80), iz = -44;
    const island = P.makeIsland(r, ix, iz, { radius: 18, hill: 6, palms: 7, rocks: 8 });
    const lh = P.makeLighthouse();
    const lx = -5, lz = 3, ly = island.userData.surface(5) - 0.3;
    lh.position.set(lx, ly, lz);
    island.add(lh);
    statics.add(island);
    statics.add(P.makeIsland(r, x0 + rr(90, 110), -14, { radius: 6, hill: 2, palms: 2 }));
    const beam = X.makeBeam();
    beam.position.set(ix + lx, ly + 10.5, iz + lz);
    group.add(beam);
    anims.push((t) => { beam.rotation.y = t * 0.9; });
  },

  trench(ctx) {
    const { x0, group, anims } = ctx;
    const swim = P.makeWhale({ scale: 1.7 });
    group.add(swim);
    anims.push((t) => {
      swim.position.set(x0 + ((t * 2.2) % (CHUNK + 40)) - 20, -10 + Math.sin(t * 0.4) * 0.8, 12);
      swim.userData.fluke.rotation.z = Math.sin(t * 1.4) * 0.35;
    });
    const deep = P.makeWhale({ scale: 1.1, color: 0x3b67b8 });
    group.add(deep);
    anims.push((t) => {
      deep.position.set(x0 + CHUNK - ((t * 1.6) % (CHUNK + 40)) + 20, -22 + Math.sin(t * 0.5) * 0.6, 4);
      deep.rotation.y = Math.PI;
      deep.userData.fluke.rotation.z = Math.sin(t * 1.2) * 0.35;
    });
    const breach = P.makeWhale({ scale: 1.4 });
    group.add(breach);
    anims.push((t) => {
      const c = (t % 14) / 14;
      let y = -16, pitch = 0;
      if (c < 0.35) { const s = c / 0.35; y = -16 + Math.sin(s * Math.PI) * 24; pitch = Math.cos(s * Math.PI) * 1.1; }
      breach.position.set(x0 + 40 + c * 20, y, -24);
      breach.rotation.z = pitch;
    });
    addJellyfish(ctx, 6, true);
    ghostShip(ctx, 0.3);
  },

  ruins(ctx) {
    const { x0, r, rr, statics, group } = ctx;
    for (let i = 0; i < 14; i++) {
      const x = rr(x0, x0 + CHUNK), z = r() < 0.6 ? rr(2, 18) : rr(-40, 0);
      statics.add(onFloor(X.makeColumn(r, rr(6, 11), r() < 0.45), x, z, 0.3));
    }
    for (let i = 0; i < 2; i++) {
      const a = X.makeArch(rr(7, 10), rr(6, 9));
      a.rotation.y = rr(-0.3, 0.3);
      statics.add(onFloor(a, x0 + rr(15, 105), rr(4, 14), 0.3));
    }
    statics.add(onFloor(X.makeStatueHead(), x0 + rr(20, 100), rr(8, 16), 0.8));
    for (let i = 0; i < 10; i++) statics.add(onFloor(X.makeCrystal(r), rr(x0, x0 + CHUNK), rr(2, 20), -0.3));
    for (let i = 0; i < 2; i++) {
      const cx = x0 + rr(10, 110), cz = rr(6, 18);
      const chest = X.makeChest();
      chest.rotation.y = rr(-0.8, 0.8);
      statics.add(onFloor(chest, cx, cz, 0.1));
      const sp = X.makeSparkles(r, 30, 2.5, 3);
      sp.position.set(cx, seafloorHeight(cx, cz) + 1, cz);
      group.add(sp);
    }
    addJellyfish(ctx, 5);
  },

  kraken(ctx) {
    const { x0, r, rr, statics, group, anims, chunk } = ctx;
    for (let i = 0; i < 8; i++) statics.add(P.makeSeaStack(r, rr(x0, x0 + CHUNK), rr(-55, -18), { top: rr(1, 6), radius: rr(2, 4) }));
    const kx = x0 + rr(50, 80), kz = -30;
    const k = spawn('kraken');
    if (k) {
      group.add(k);
      anims.push((t) => {
        const c = (t % 18) / 18;
        // Rise, loom, sink, wait.
        const up = c < 0.15 ? c / 0.15 : c < 0.55 ? 1 : c < 0.7 ? 1 - (c - 0.55) / 0.15 : 0;
        const e = up * up * (3 - 2 * up);
        k.position.set(kx, -26 + e * 24 + Math.sin(t * 1.3) * 0.4 * e, kz);
        k.rotation.y = Math.sin(t * 0.4) * 0.3 - 0.4;
        chunk.krakenUp = e;
      });
    }
    // Loose tentacles poking out of the water near the lane.
    for (let i = 0; i < 4; i++) {
      const tx = x0 + rr(10, 110), tz = r() < 0.5 ? rr(-16, -9) : rr(10, 16);
      const ten = X.makeTentacle(rr(8, 12));
      group.add(ten);
      const ph = r() * 6;
      anims.push((t) => {
        const c = ((t * 0.12 + ph / 6) % 1);
        const rise = Math.max(0, Math.sin(c * Math.PI * 2));
        ten.position.set(tx, -10 + rise * 8.5, tz);
        ten.userData.segs.forEach((s, j) => { s.rotation.z = Math.sin(t * 1.6 + ph + j * 0.5) * 0.18 * (1 + j * 0.05); s.rotation.x = Math.cos(t * 1.1 + ph + j * 0.4) * 0.08; });
      });
    }
    addJellyfish(ctx, 3, true);
    ghostShip(ctx, 0.6);
  },

  glacier(ctx) {
    const { x0, r, rr, statics, group, anims } = ctx;
    for (let i = 0; i < 8; i++) {
      let z = rr(-90, 16);
      if (Math.abs(z) < 8) z -= 14;
      const berg = P.makeIceberg(r, rr(3, 9), { tabular: r() > 0.5 });
      const bx = rr(x0, x0 + CHUNK), by = rr(0.5, 2);
      group.add(berg);
      const ph = r() * 6;
      anims.push((t) => { berg.position.set(bx, by + Math.sin(t * 0.4 + ph) * 0.4, z); berg.rotation.z = Math.sin(t * 0.3 + ph) * 0.03; });
    }
    if (r() < 0.6) {
      const g = P.makeIceberg(r, rr(24, 34), { tabular: true });
      g.position.set(x0 + rr(30, 90), 4, -120);
      statics.add(g);
    }
    for (let i = 0; i < 14; i++) {
      const floe = P.makeIceFloe(r, rr(1, 2.6));
      const fx = rr(x0, x0 + CHUNK), fz = rr(-50, 18);
      group.add(floe);
      const penguins = [];
      if (r() < 0.35) {
        for (let k = 0; k < 1 + Math.floor(r() * 3); k++) {
          const pg = X.makePenguin();
          pg.position.set(rr(-0.8, 0.8), 0.35, rr(-0.8, 0.8));
          pg.rotation.y = rr(-1, 1) + 0.5;
          floe.add(pg);
          penguins.push(pg);
        }
      }
      const ph = r() * 6;
      anims.push((t) => {
        floe.position.set(fx, waveHeight(fx, fz, t) - 0.1, fz);
        floe.rotation.y = ph + t * 0.03;
        penguins.forEach((pg, j) => { pg.rotation.z = Math.sin(t * 4 + j + ph) * 0.12; });
      });
    }
  },
};

// A free-roaming mermaid NPC with a rock to come home to.
function addMermaid(ctx, perch) {
  const { x0, r, group, anims } = ctx;
  if (!MODELS.mermaidNpc) return;
  const m = new Mermaid(MODELS.mermaidNpc, perch, { x0: x0 - 20, x1: x0 + CHUNK + 20 }, r);
  group.add(m.obj);
  anims.push((t, dt, world) => m.update(t, dt, world.shipX));
}
function addMermaidRock(ctx) {
  const { x0, r, rr, statics } = ctx;
  const x = x0 + rr(20, 100), z = r() < 0.5 ? rr(-26, -12) : rr(10, 14), top = rr(0.8, 1.8);
  statics.add(P.makeSeaStack(r, x, z, { top, radius: 3.2, dark: false }));
  addMermaid(ctx, { x, y: top, z });
}

function ghostShip(ctx, chance) {
  const { x0, r, rr, group, anims } = ctx;
  if (r() > chance) return;
  const ship = spawn('pirate');
  if (!ship) return;
  const gx = x0 + rr(30, 90), gz = rr(-70, -45);
  ship.rotation.y = Math.PI / 2;
  group.add(ship);
  const ph = r() * 6;
  anims.push((t) => {
    ship.position.set(gx + Math.sin(t * 0.08 + ph) * 12, waveHeight(gx, gz, t) * 0.7 - 1.2, gz);
    ship.rotation.z = Math.sin(t * 0.7 + ph) * 0.04;
  });
}

// ---------- chunk manager ----------
export class World {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
    this.shipX = 0;
  }

  build(c) {
    const x0 = c * CHUNK;
    const biome = biomeOf(c);
    const r = P.rng(c * 7919 + 1013);
    const rr = (a, b) => a + r() * (b - a);
    const group = new THREE.Group();
    const statics = new THREE.Group();
    const chunk = { c, x0, biome, group, anims: [], whirlpools: [], krakenUp: 0 };
    const ctx = { x0, biome, r, rr, statics, group, anims: chunk.anims, chunk };
    group.add(buildTerrainChunk(x0));
    commonLife(ctx);
    BUILD[biome]?.(ctx);
    group.add(P.batchStatic(statics));
    this.scene.add(group);
    this.chunks.set(c, chunk);
  }

  unload(chunk) {
    this.scene.remove(chunk.group);
    chunk.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
    this.chunks.delete(chunk.c);
  }

  update(camX, t, dt, force = false) {
    const from = Math.floor((camX - LOAD_BEHIND) / CHUNK);
    const to = Math.floor((camX + LOAD_AHEAD) / CHUNK);
    let built = 0;
    for (let c = from; c <= to; c++) {
      if (!this.chunks.has(c) && (force || built < 1)) { this.build(c); built++; }
    }
    for (const ch of [...this.chunks.values()]) {
      if (ch.c < from - 1 || ch.c > to + 1) this.unload(ch);
    }
    for (const ch of this.chunks.values()) for (const a of ch.anims) a(t, dt, this);
  }

  whirlpoolAt(x) {
    const ch = this.chunks.get(Math.floor(x / CHUNK));
    return ch?.whirlpools.find((w) => !w.used && Math.abs(w.x - x) < 4) || null;
  }
}

export { routeDepth };
