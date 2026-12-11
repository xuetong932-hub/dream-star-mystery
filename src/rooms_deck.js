// The navigation bridge and the open-air bow pool deck, rebuilt from the
// reference art. Hero props (captain, helm console, helm chair, parasols)
// are Tripo3D models; the rest is procedural.
import * as THREE from 'three';
import { roomModel, place, M, loadPlants, addPlant, addNpc } from './rooms_lux.js';
import { BridgeDisplays } from './bridge_hud.js';
import { clueModel } from './story/props.js';
import { T, EN } from './i18n.js';

const passVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';

// Sky + open sea on the inside of a big sphere (seen through windows / all
// around the open deck). Palettes: 'day' (bridge) and 'sunset' (pool deck).
function skyDome(kind, sunDir, y = 1.5) {
  const P = kind === 'sunset'
    ? { top: [0.42, 0.55, 0.78], hor: [1.0, 0.82, 0.62], sea: [0.06, 0.2, 0.36], far: [0.55, 0.55, 0.62], sun: [1.0, 0.78, 0.45] }
    : { top: [0.22, 0.45, 0.82], hor: [0.82, 0.9, 0.97], sea: [0.04, 0.2, 0.4], far: [0.35, 0.52, 0.7], sun: [1.0, 0.95, 0.85] };
  const v3 = (a) => new THREE.Vector3(...a);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir.clone().normalize() }, uTop: { value: v3(P.top) }, uHor: { value: v3(P.hor) }, uSea: { value: v3(P.sea) }, uFar: { value: v3(P.far) }, uSunCol: { value: v3(P.sun) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform float uTime; uniform vec3 uSun, uTop, uHor, uSea, uFar, uSunCol;
      void main(){
        vec3 d = normalize(vDir); float y = d.y; vec3 col;
        if (y > 0.0) {
          col = mix(uHor, uTop, pow(y, 0.45));
          vec2 p = d.xz / (y + 0.12) * 1.4;
          float n = sin(p.x * 1.3 + uTime * 0.03) * sin(p.y * 1.7) + sin(p.x * 2.9 + p.y * 1.1 - uTime * 0.02) * 0.5;
          float cl = smoothstep(0.35, 1.25, n) * smoothstep(0.0, 0.25, y);
          col = mix(col, mix(vec3(1.0), uSunCol, 0.35), cl * 0.65);
          float s = max(dot(d, uSun), 0.0);
          col += uSunCol * (pow(s, 900.0) * 6.0 + pow(s, 14.0) * 0.4);
        } else {
          vec3 sea = mix(uSea, uFar, pow(1.0 + y, 8.0));
          vec2 p = d.xz / (-y + 0.03);
          float w = sin(p.x * 0.9 + uTime * 1.2) * sin(p.y * 1.3 - uTime);
          sea += w * 0.025;
          vec3 r = reflect(d, vec3(0.0, 1.0, 0.0));
          float s = max(dot(r, uSun), 0.0);
          sea += uSunCol * pow(s, 60.0) * (0.7 + 0.5 * w) * 1.4;
          col = mix(sea, uHor, smoothstep(-0.015, 0.0, y));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), mat);
  dome.position.y = y;
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

// Little canvas textures for the console screens (radar, charts, data).
const texCache = {};
function screenTex(kind) {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#06121f'; x.fillRect(0, 0, 256, 160);
  if (kind === 'radar') {
    x.strokeStyle = '#2fe07a'; x.lineWidth = 1.5;
    for (let r = 15; r < 75; r += 15) { x.beginPath(); x.arc(128, 80, r, 0, Math.PI * 2); x.stroke(); }
    x.beginPath(); x.moveTo(53, 80); x.lineTo(203, 80); x.moveTo(128, 5); x.lineTo(128, 155); x.stroke();
    const g = x.createConicGradient(0, 128, 80); g.addColorStop(0, 'rgba(47,224,122,0.6)'); g.addColorStop(0.12, 'rgba(47,224,122,0)');
    x.fillStyle = g; x.beginPath(); x.arc(128, 80, 72, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffd34d'; for (const [a, b] of [[150, 50], [95, 110], [170, 98]]) { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); }
  } else if (kind === 'chart') {
    x.fillStyle = '#1d5a8a'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#e8dcb0';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(110, 0); x.bezierCurveTo(90, 40, 60, 60, 70, 100); x.bezierCurveTo(40, 120, 20, 160, 0, 160); x.fill();
    x.beginPath(); x.moveTo(256, 30); x.bezierCurveTo(200, 50, 210, 90, 256, 110); x.fill();
    x.strokeStyle = '#ff5a3c'; x.lineWidth = 2; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(90, 140); x.bezierCurveTo(130, 100, 150, 70, 220, 20); x.stroke();
    x.setLineDash([]); x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1;
    for (let i = 0; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 160); x.stroke(); }
    for (let i = 0; i < 160; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
  } else {
    x.font = 'bold 13px monospace';
    const cols = ['#2fe07a', '#ffd34d', '#4fc3ff', '#ff6b6b'];
    for (let r = 0; r < 9; r++) {
      x.fillStyle = cols[r % 4];
      x.fillText(['HDG 087.4°', 'SPD 21.3 kn', 'RPM 142', 'WIND 12 kn NE', 'DEPTH 2840 m', 'ROT +0.2°/m', 'GPS 23°41′N', 'ETA 06:40', 'AUTO PILOT'][r], 12, 18 + r * 16);
      x.fillRect(150, 8 + r * 16, 20 + ((r * 37) % 80), 8);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache[kind] = t;
  return t;
}
const screenMat = (kind) => new THREE.MeshBasicMaterial({ map: screenTex(kind) });

// ---------------- navigation bridge ----------------
export async function buildBridge(g, ctx) {
  const [helm, chair, doorM] = await Promise.all([roomModel('helm'), roomModel('captchair'), roomModel('door')]);
  const W = 16, D = 10, H = 3.4, F = -D / 2; // front (window) wall at z = F
  const navy = M(0x1c2534, { roughness: 0.6 });
  const panel = M(0x2a3444, { roughness: 0.5 });
  const white = M(0xeceff2, { roughness: 0.45 });
  const wood = M(0x8a5a32, { roughness: 0.45 });
  const cove = M(0xffd9a0, { emissive: 0xffbb66, emissiveIntensity: 2.2 });
  const box = (w, h, d, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };

  g.add(skyDome('day', new THREE.Vector3(0.4, 0.55, -1), 1.2));
  const hud = new BridgeDisplays(ctx.nav);

  // navy carpet with gold-edged walkway mats, dark panelled ceiling + cove light
  box(W, 0.1, D, M(0x253246, { roughness: 0.9 }), 0, -0.05, 0);
  for (const [x, z, w, d] of [[0, 1.6, 2.2, 4.2], [-3.6, -1.6, 1.6, 2.2], [3.6, -1.6, 1.6, 2.2]]) {
    box(w + 0.08, 0.012, d + 0.08, M(0xc9a24a, { metalness: 0.6, roughness: 0.4 }), x, 0.006, z);
    box(w, 0.016, d, M(0x1a2230, { roughness: 0.95 }), x, 0.01, z);
  }
  box(W, 0.12, D, navy, 0, H + 0.06, 0);
  for (let i = -3; i <= 3; i++) box(0.04, 0.03, D - 0.6, M(0x111824), i * 2.2, H - 0.01, 0);
  box(W - 0.4, 0.05, 0.08, cove, 0, H - 0.12, F + 0.35);
  for (const s of [-1, 1]) box(0.08, 0.05, D - 0.8, cove, s * (W / 2 - 0.35), H - 0.12, 0);
  for (let i = 0; i < 6; i++) {
    const dl = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), M(0xffffff, { emissive: 0xfff2d8, emissiveIntensity: 2 }));
    dl.rotation.x = Math.PI / 2; dl.position.set(-5 + i * 2, H - 0.005, 1.5); g.add(dl);
  }

  // wraparound windows: white sill wall, slim white mullions, header strip
  const sillH = 1.15, headY = H - 0.45;
  box(W, sillH, 0.25, white, 0, sillH / 2, F);
  box(W, H - headY, 0.25, white, 0, (H + headY) / 2, F);
  for (const s of [-1, 1]) {
    box(0.25, sillH, D, white, s * W / 2, sillH / 2, 0);
    box(0.25, H - headY, D, white, s * W / 2, (H + headY) / 2, 0);
  }
  for (let i = 0; i <= 5; i++) box(0.14, headY - sillH, 0.16, white, -W / 2 + (i * W) / 5, (sillH + headY) / 2, F);
  for (const s of [-1, 1]) for (let i = 1; i <= 3; i++) box(0.16, headY - sillH, 0.14, white, s * W / 2, (sillH + headY) / 2, F + (i * D) / 4);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false });
  const gf = new THREE.Mesh(new THREE.PlaneGeometry(W, headY - sillH), glass); gf.position.set(0, (sillH + headY) / 2, F - 0.02); g.add(gf);
  // wiper arms on the front glass
  for (let i = 0; i < 5; i++) {
    const wpr = box(0.025, 1.3, 0.02, M(0x222222), -W / 2 + (i + 0.5) * (W / 5), sillH + 0.65, F - 0.06);
    wpr.rotation.z = (i % 2 ? -1 : 1) * 0.5;
  }
  // back wall (solid, wood-panelled) with a chart table and the door
  box(W, H, 0.25, M(0x2c3a4f, { roughness: 0.6 }), 0, H / 2, D / 2);
  for (let i = 0; i < 7; i++) box(1.9, 2.2, 0.04, M(0x34445c), -6 + i * 2, 1.4, D / 2 - 0.14);
  // bridge door (Tripo) in the back wall, facing into the room
  if (doorM) {
    const dr = place(doorM, { height: 2.45, x: 5.6, z: D / 2 - 0.12, rotY: Math.PI });
    g.add(dr);
    const db = new THREE.Box3().setFromObject(dr);
    dr.position.z += (D / 2 - 0.13) - db.max.z; // flush against the wall
  } else box(1.4, 2.3, 0.06, wood, 5.6, 1.15, D / 2 - 0.15);
  // chart table: a lectern-style slanted top, tilted toward the room so the
  // live chart (sea areas & creatures ahead) faces you as you walk up
  const TILT = 0.6, tz = D / 2 - 0.95;
  box(2.4, 0.85, 1.0, wood, -4.8, 0.425, tz);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.15), M(0x5a3a20, { roughness: 0.4 }));
  slab.rotation.x = -TILT; slab.position.set(-4.8, 1.08, tz); g.add(slab);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 0.05), M(0xc9a24a, { metalness: 0.7, roughness: 0.3 }));
  lip.rotation.x = -TILT; lip.position.set(-4.8, 0.8, tz - 0.5); g.add(lip);
  const chartTop = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), hud.mat('chart'));
  chartTop.rotation.set(-Math.PI / 2 - TILT, 0, Math.PI); // upright for someone standing in front
  chartTop.position.set(-4.8, 1.08 + 0.045 * Math.cos(TILT), tz - 0.045 * Math.sin(TILT)); g.add(chartTop);
  ctx.colliders.push(new THREE.Box3(new THREE.Vector3(-6.1, 0, D / 2 - 1.5), new THREE.Vector3(-3.5, 1, D / 2)));

  // overhead instrument bar
  box(6.5, 0.55, 0.5, M(0x1d2733), 0, H - 0.4, F + 0.5);
  for (let i = 0; i < 6; i++) {
    const kind = ['alert', 'sonar', 'data', 'chart', 'sonar', 'alert'][i];
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.4), hud.mat(kind));
    s.position.set(-2.7 + i * 1.08, H - 0.4, F + 0.76); g.add(s);
  }

  // side consoles along the angled side windows: desks with glowing screens
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const x = s * (3.6 + k * 2.4), z = F + 1.0 + k * 0.6, ry = -s * (0.35 + k * 0.25);
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; g.add(grp);
      const add = (w, h, d, m, px, py, pz, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.rotation.x = rx; grp.add(o); return o; };
      add(2.3, 0.95, 0.9, panel, 0, 0.475, 0);
      add(2.4, 0.05, 1.0, M(0x3a4658, { roughness: 0.35 }), 0, 0.97, 0);
      add(2.4, 0.04, 0.06, wood, 0, 0.95, 0.5);
      add(2.3, 0.7, 0.12, panel, 0, 1.35, -0.4, -0.35);
      const kinds = s < 0 ? [['radar', 'alert'], ['chart', 'sonar']][k] : [['alert', 'radar'], ['data', 'chart']][k];
      for (let j = 0; j < 2; j++) {
        const kind = kinds[j], sq = kind === 'radar';
        const sc = new THREE.Mesh(new THREE.PlaneGeometry(sq ? 0.62 : 0.98, sq ? 0.62 : 0.61), hud.mat(kind));
        sc.position.set(-0.53 + j * 1.06, 1.36, -0.32); sc.rotation.x = -0.35; grp.add(sc);
      }
      for (let j = 0; j < 8; j++) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8), M([0xff4444, 0x33dd66, 0xffcc33, 0x44aaff][j % 4], { emissive: [0xff2222, 0x22cc55, 0xffaa22, 0x2288ff][j % 4], emissiveIntensity: 1.2 }));
        btn.position.set(-0.9 + j * 0.25, 1.0, 0.2); grp.add(btn);
      }
      grp.updateMatrixWorld(true);
      ctx.colliders.push(new THREE.Box3().setFromObject(grp));
    }
  }

  // central helm console (Tripo) with the wheel, in front of the centre windows
  let helmBack = F + 1.8; // z of the operator side of the console
  if (helm) {
    const hc = place(helm, { height: 1.3, x: 0, z: F + 1.2 });
    g.add(hc);
    const b = new THREE.Box3().setFromObject(hc);
    hc.position.z += (F + 0.45) - b.min.z; // push it up against the window sill
    hc.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(hc); bb.min.y = 0; bb.expandByScalar(-0.04);
    ctx.colliders.push(bb);
    (ctx.camBlock ||= []).push(bb.clone());
    helmBack = bb.max.z;
  } else {
    box(4, 1, 1, panel, 0, 0.5, F + 1.2);
  }
  // captain's helm chair (Tripo) beside the wheel, and the captain himself
  if (chair) {
    const cz = helmBack + 1.1;
    const ch = place(chair, { height: 1.35, x: 1.7, z: cz, rotY: Math.PI + 0.25 });
    g.add(ch);
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(1.3, 0, cz - 0.4), new THREE.Vector3(2.1, 1, cz + 0.4)));
    (ctx.seats ||= []).push({ obj: ch, kind: 'sit', yf: 0.42 });
  }
  // two large standing displays flanking the helm, angled toward the room
  for (const [sx, kind] of [[-1, 'alert'], [1, 'radar']]) {
    const grp = new THREE.Group(); grp.position.set(sx * 2.75, 0, helmBack - 0.2); grp.rotation.y = -sx * 0.45; g.add(grp);
    const sq = kind === 'radar', w = sq ? 1.15 : 1.5, h = sq ? 1.15 : 0.94;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 10), M(0x2a3444, { metalness: 0.6, roughness: 0.4 })); pole.position.y = 0.6; grp.add(pole);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 20), M(0x2a3444, { metalness: 0.6, roughness: 0.4 })); foot.position.y = 0.025; grp.add(foot);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.06), M(0x0d131c, { roughness: 0.4 })); bezel.position.y = 1.2 + h / 2; grp.add(bezel);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hud.mat(kind)); scr.position.set(0, 1.2 + h / 2, 0.035); grp.add(scr);
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(sx * 2.75 - 0.35, 0, helmBack - 0.55), new THREE.Vector3(sx * 2.75 + 0.35, 1, helmBack + 0.15)));
  }
  // scrolling LED ticker along the underside of the overhead instrument bar
  box(6.5, 0.26, 0.08, M(0x0a0a0a), 0, H - 0.81, F + 0.72);
  const tick = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 0.2), hud.mat('ticker'));
  tick.position.set(0, H - 0.81, F + 0.765); g.add(tick);

  await addNpc(g, ctx, 'npc_captain', {
    height: 1.82, x: -0.35, z: helmBack + 0.45, ry: Math.PI,
    title: T('船长 · 爱德华', 'Captain · Edward'), line: () => hud.captainLine(), reach: 2.8,
  });

  // daylight
  g.add(new THREE.HemisphereLight(0xdcecff, 0x2a3444, 1.4));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(4, 10, -8); g.add(sun);
  const warm = new THREE.PointLight(0xffd2a0, 6, 12, 2); warm.position.set(0, H - 0.3, 1.5); g.add(warm);

  const dome = g.children[0];
  let lastT = null;
  g.userData.anim = (t) => {
    dome.material.uniforms.uTime.value = t;
    hud.update(t, lastT == null ? 0.016 : Math.min(0.1, t - lastT)); lastT = t;
  };
  g.userData.hud = hud;
  g.userData.bounds = { x: W / 2 - 0.6, z: D / 2 - 0.6 };
  ctx.camLimit = (q) => q.y < H - 0.25 && q.z > F + 0.3 && Math.abs(q.x) < W / 2 - 0.3;
  ctx.spawn = [0, 0, 3.2];
}

// ---------------- bow pool deck ----------------
export async function buildPool(g, ctx) {
  const [lounger, umbrella, plants] = await Promise.all([roomModel('lounger'), roomModel('parasol'), loadPlants()]);
  const W = 28, D = 24;
  const cream = M(0xf2ead8, { roughness: 0.55 });
  const white = M(0xf7f7f4, { roughness: 0.4 });
  const chrome = M(0xdfe3e8, { metalness: 0.9, roughness: 0.18 });
  const teakW = M(0xb07a48, { roughness: 0.5 });
  const led = M(0xfff0d0, { emissive: 0xffd590, emissiveIntensity: 2.4 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

  g.add(skyDome('sunset', new THREE.Vector3(0.55, 0.06, -1), 0.6));

  // cream deck with subtle plank lines
  const deckMat = new THREE.ShaderMaterial({
    vertexShader: passVS,
    fragmentShader: /* glsl */ `varying vec2 vUv; void main(){
      vec2 p = vUv * vec2(28.0, 24.0);
      float plank = smoothstep(0.03, 0.0, abs(fract(p.y * 4.0) - 0.5) - 0.47);
      float joint = smoothstep(0.02, 0.0, abs(fract(p.x * 0.5 + floor(p.y * 4.0) * 0.37) - 0.5) - 0.49);
      vec3 col = vec3(0.86, 0.79, 0.68) * (0.96 + 0.04 * sin(p.x * 3.0 + p.y * 13.0));
      col *= 1.0 - (plank + joint) * 0.045;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(W, D), deckMat);
  deck.rotation.x = -Math.PI / 2; g.add(deck);

  // the pool: tiled coping, blue mosaic water with moving caustics
  const PX = -1.5, PZ = -1.0, PW = 13, PD = 6.4;
  box(PW + 1.0, 0.12, PD + 1.0, M(0xe9e4da, { roughness: 0.35 }), PX, 0.06, PZ);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: passVS,
    fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; void main(){
      vec2 p = vUv * vec2(13.0, 6.4);
      float c = pow(1.0 - abs(sin(p.x * 1.9 + sin(p.y * 1.5 + uTime) * 1.4) * sin(p.y * 2.1 + sin(p.x * 1.3 - uTime * 0.8) * 1.4)), 7.0);
      vec2 g = abs(fract(p * 6.0) - 0.5);
      float tile = smoothstep(0.46, 0.5, max(g.x, g.y));
      vec3 col = mix(vec3(0.08, 0.48, 0.78), vec3(0.18, 0.62, 0.9), vUv.y) - tile * 0.05;
      col += vec3(0.75, 0.92, 1.0) * c * 0.45;
      float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      col = mix(vec3(0.85, 0.92, 0.95), col, smoothstep(0.0, 0.02, edge));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(PX, 0.125, PZ); g.add(water);
  ctx.colliders.push(new THREE.Box3(new THREE.Vector3(PX - PW / 2 - 0.3, 0, PZ - PD / 2 - 0.3), new THREE.Vector3(PX + PW / 2 + 0.3, 1, PZ + PD / 2 + 0.3)));
  // chrome pool-ladder handrails
  for (const [x, z] of [[PX - PW / 2 + 0.9, PZ + PD / 2], [PX - PW / 2 + 1.7, PZ + PD / 2], [PX + PW / 2 - 1.6, PZ - PD / 2]]) {
    const dir = z > PZ ? -1 : 1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.1, z + dir * 0.5), new THREE.Vector3(x, 0.9, z + dir * 0.35), new THREE.Vector3(x, 1.05, z - dir * 0.05),
      new THREE.Vector3(x, 0.9, z - dir * 0.35), new THREE.Vector3(x, 0.0, z - dir * 0.45),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 8), chrome));
  }

  // glass balustrade with a chrome handrail around the three sea sides
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.05), glass);
    gp.position.set((x0 + x1) / 2, 0.55, (z0 + z1) / 2); gp.rotation.y = ang + Math.PI / 2; g.add(gp);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 8), chrome);
    top.rotation.z = Math.PI / 2; top.rotation.y = ang + Math.PI / 2; top.position.set((x0 + x1) / 2, 1.1, (z0 + z1) / 2); g.add(top);
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), chrome);
      post.position.set(x0 + ((x1 - x0) * i) / n, 0.55, z0 + ((z1 - z0) * i) / n); g.add(post);
    }
  };
  rail(-W / 2, -D / 2, W / 2, -D / 2);
  rail(-W / 2, -D / 2, -W / 2, D / 2);
  rail(W / 2, -D / 2, W / 2, D / 2);
  // ship's white superstructure behind, with the radar dome on top
  box(W, 4.2, 0.6, white, 0, 2.1, D / 2 + 0.3);
  for (let i = 0; i < 7; i++) box(2.6, 1.6, 0.05, M(0x7fa6c2, { roughness: 0.1, metalness: 0.3 }), -10.5 + i * 3.5, 2.3, D / 2 - 0.02);
  box(10, 3.0, 5, white, 4, 6.4, D / 2 + 2.4);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), white); radome.position.set(6.5, 9.4, D / 2 + 2); g.add(radome);
  box(0.5, 1.2, 0.5, white, 6.5, 8.2, D / 2 + 2);

  // sweeping upper-deck overhang along the back with an LED cove and slanted struts
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, D / 2); shape.lineTo(W / 2, D / 2); shape.lineTo(W / 2, 4);
  shape.bezierCurveTo(W / 4, 1.5, 4, 6.5, -2, 6.0);
  shape.bezierCurveTo(-8, 5.5, -10, 3.0, -W / 2, 3.2);
  shape.closePath();
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false, curveSegments: 40 }), white);
  slab.rotation.x = Math.PI / 2; slab.position.y = 4.65; g.add(slab);
  const edgePts = shape.getPoints(60).filter((p) => p.y < D / 2 - 0.1).map((p) => new THREE.Vector3(p.x, 4.17, p.y));
  const ledLine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 120, 0.05, 6), led);
  g.add(ledLine);
  // upper deck railing on top of the overhang
  const upPts = shape.getPoints(60).filter((p) => p.y < D / 2 - 0.1);
  for (let i = 0; i < upPts.length - 1; i += 3) {
    const p = upPts[i];
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), chrome); post.position.set(p.x, 5.2, p.y); g.add(post);
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upPts.map((p) => new THREE.Vector3(p.x, 5.7, p.y))), 120, 0.035, 6), chrome));
  for (const [x, z] of [[-9.5, 4.2], [-4.5, 5.6], [2.5, 5.4], [8.5, 3.6]]) {
    const st = box(0.35, 4.8, 0.35, white, x, 2.3, z + 1.2);
    st.rotation.x = -0.28;
    ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.3, 0, z + 1.6), new THREE.Vector3(x + 0.3, 1, z + 2.2)));
  }

  // sun loungers (Tripo pairs with a side table) in rows, parasols, planters
  if (lounger) {
    const add = (x, z, ry) => {
      const lo = place(lounger, { width: 2.2, x, z, rotY: ry });
      g.add(lo);
      (ctx.seats ||= []).push({ obj: lo, kind: 'recline', yf: 0.42, axis: 'x', spots: [[0, -0.68], [0, 0.68]] });
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 1.05, 0, z - 1.05), new THREE.Vector3(x + 1.05, 0.8, z + 1.05)));
    };
    for (let i = 0; i < 3; i++) add(9.3, -7.2 + i * 3.6, Math.PI / 2);      // right side, facing the pool
    for (let i = 0; i < 2; i++) add(-10.4, -6.6 + i * 3.6, -Math.PI / 2);  // left side
    add(-1.5, -8.6, 0);                                                   // across the front, facing the sea
    add(3.5, -8.6, 0);
  }
  if (umbrella) {
    for (const [x, z] of [[11.6, -5.4], [11.6, 1.8], [-12.4, -4.8], [1.0, -10.4]]) {
      g.add(place(umbrella, { height: 3.2, x, z }));
      ctx.colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.35, 0, z - 0.35), new THREE.Vector3(x + 0.35, 1, z + 0.35)));
    }
  }
  for (const [x, z, kind] of [[-12.8, -10.6, 'palm'], [12.8, -10.6, 'birdparadise'], [-12.8, 1.2, 'birdparadise'], [12.8, 5.2, 'palm'], [-6.5, -10.8, 'bonsai'], [7.5, -10.8, 'moneytree']]) addPlant(g, ctx, plants, x, z, { kind });
  // marble pedestal by the steps, as in the concept art
  // (Tripo model; the memorial clue's plate and photo sit on it in the story)
  const ped = await clueModel('plaque', { height: 0.85 });
  if (ped) { ped.position.set(-8.6, 0, 3.6); g.add(ped); }
  else { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.8, 24), M(0xcfc8bb, { roughness: 0.3 })); c.position.set(-8.6, 0.4, 3.6); g.add(c); box(1.2, 0.05, 0.6, teakW, -8.6, 0.83, 3.6); }
  ctx.colliders.push(new THREE.Box3(new THREE.Vector3(-9.1, 0, 3.15), new THREE.Vector3(-8.1, 1, 4.05)));

  // warm low sun + soft sky light
  g.add(new THREE.HemisphereLight(0xffe0bc, 0x7a6a58, 0.85));
  const sun = new THREE.DirectionalLight(0xffc98a, 2.0); sun.position.set(14, 6, -22); g.add(sun);
  const dome = g.children[0];
  g.userData.anim = (t) => { dome.material.uniforms.uTime.value = t; waterMat.uniforms.uTime.value = t; };
  g.userData.bounds = { x: W / 2 - 0.6, z: D / 2 - 0.8 };
  ctx.camLimit = (q) => (q.z > 3.5 ? q.y < 4.0 : q.y < 14);
  ctx.spawn = [0, 0, 8.6];
}
