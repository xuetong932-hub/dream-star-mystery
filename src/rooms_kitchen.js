// The galley — the ship's main kitchen, rebuilt from the reference art
// (assets/refs/kitchen_ref.webp): walnut and brushed steel, a long cooking
// line with the range and a four-door fridge on the left, the dish counter on
// the right, a steel prep island down the middle under a hanging copper pot
// rack. The equipment is Tripo3D (kitchen_*.glb); head chef Marco works here.
import * as THREE from 'three';
import { roomModel, place, M, addNpc } from './rooms_lux.js';
import { T, EN } from './i18n.js';

export const KITCHEN = { W: 12, D: 13, H: 3.8 };

// The Tripo steel is fully metallic and would render black without
// reflections in the rooms, so it is made a satin, lit steel instead.
function satin(o) {
  o.traverse((m) => {
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const t of mats) { t.metalness = Math.min(t.metalness ?? 0, 0.3); t.roughness = Math.max(t.roughness ?? 1, 0.38); t.side = THREE.DoubleSide; } // some faces come out inside-out
  });
  return o;
}

export async function buildKitchen(g, ctx) {
  const { W, D, H } = KITCHEN;
  const [fridge, range, island, counter, shelf, rack, pass] = await Promise.all(
    ['kitchen_fridge', 'kitchen_range', 'kitchen_island', 'kitchen_counter', 'kitchen_shelf', 'kitchen_potrack', 'kitchen_pass'].map(roomModel));
  const walnut = M(0x5b3520, { roughness: 0.5 });
  const steel = M(0xc9cdd2, { metalness: 0.3, roughness: 0.35 });
  const wall = M(0xf2ede4, { roughness: 0.8 });
  const glow = M(0xfff0d0, { emissive: 0xffd9a0, emissiveIntensity: 2.2 });
  const panel = M(0xffffff, { emissive: 0xfff6e6, emissiveIntensity: 1.6 });
  const box = (w, h, d, m, x, y, z, solid) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o);
    if (solid) ctx.colliders.push(new THREE.Box3().setFromObject(o));
    return o;
  };
  // Tripo's worktops sit low; stretch the cabinet bodies up to a ~0.9 m worktop
  const tall = (o, k) => { o.children[0].scale.y *= k; o.children[0].position.y *= k; return o; };
  const solid = (o, pad = 0.04) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); b.min.y = 0; b.max.y = 1; b.expandByScalar(-pad); ctx.colliders.push(b); return b; };

  // floor: pale epoxy with a faint grid, anti-slip mats along the cooking line
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vP; void main(){
      vec3 col = vec3(0.80,0.79,0.76);
      vec2 t = abs(fract(vP / 0.6) - 0.5);
      col *= 1.0 - 0.05 * smoothstep(0.47, 0.5, max(t.x, t.y));
      col *= 0.96 + 0.04 * sin(vP.x * 1.7 + sin(vP.y * 1.3) * 2.0);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const mat = M(0x3a3d40, { roughness: 0.95 });
  box(1.1, 0.02, 4.6, mat, -W / 2 + 1.7, 0.01, -0.9);
  box(1.0, 0.02, 3.6, mat, W / 2 - 1.6, 0.01, 1.6);

  // shell: ceiling, walls, stainless splash-backs, a walnut bulkhead with a warm cove light
  box(W, 0.2, D, wall, 0, H + 0.1, 0);
  box(0.3, H, D, wall, -W / 2, H / 2, 0);
  box(0.3, H, D, wall, W / 2, H / 2, 0);
  box(W, H, 0.3, wall, 0, H / 2, -D / 2);
  box(W, 1.0, 0.3, walnut, 0, 0.5, D / 2); // low front wall, the camera looks over it
  for (const s of [-1, 1]) {
    box(0.04, 1.15, D - 0.6, steel, s * (W / 2 - 0.17), 1.55, 0);
    box(0.5, 0.55, D, walnut, s * (W / 2 - 0.4), H - 0.28, 0);
    box(0.05, 0.05, D, glow, s * (W / 2 - 0.68), H - 0.58, 0);
  }
  box(W, 1.15, 0.04, steel, 0, 1.55, -D / 2 + 0.17);
  box(W, 0.55, 0.5, walnut, 0, H - 0.28, -D / 2 + 0.4);
  box(W - 1, 0.05, 0.05, glow, 0, H - 0.58, -D / 2 + 0.68);
  // recessed ceiling light panels down the middle
  for (let z = -4.5; z <= 4.5; z += 3) box(1.0, 0.03, 0.6, panel, 0, H - 0.01, z);
  for (const x of [-3.4, 3.4]) for (let z = -4; z <= 4; z += 4) box(0.25, 0.03, 0.25, panel, x, H - 0.01, z);

  // the cooking line (left wall, facing the room): fridge, range under a hood, walnut cabinets
  // a deep, square-cornered four-door fridge (regenerated from text: the image-cropped one was a thin warped slab), turned to face the room
  if (fridge) {
    const o = satin(place(fridge, { height: 2.15, x: 0, z: -4.7, rotY: Math.PI / 2 }));
    const inn = o.children[0]; inn.scale.x *= 0.67; inn.position.x *= 0.67; inn.scale.z *= 0.41; inn.position.z *= 0.41; // generated 2.7 m wide × 1.9 m deep → 1.8 × 0.8 m
    const b = new THREE.Box3().setFromObject(o); o.position.x = -W / 2 + 0.2 + (b.max.x - b.min.x) / 2; g.add(o); solid(o);
  }
  let rangeBox = null;
  if (range) { const o = tall(satin(place(range, { height: 1.0, x: 0, z: -0.6 })), 1.18); const b = new THREE.Box3().setFromObject(o); o.position.x = -W / 2 + 0.2 + (b.max.x - b.min.x) / 2; g.add(o); rangeBox = solid(o); }
  {
    // stainless canopy hood over the range
    const z0 = rangeBox ? (rangeBox.min.z + rangeBox.max.z) / 2 : -0.6, L = rangeBox ? rangeBox.max.z - rangeBox.min.z + 0.3 : 3.4;
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 0.7, 4, 1, false, Math.PI / 4), steel);
    hood.scale.set(1, 1, L / 1.34); hood.position.set(-W / 2 + 0.75, 2.55, z0); g.add(hood);
    box(1.0, 0.9, L - 0.6, steel, -W / 2 + 0.6, H - 0.45, z0);
    const lamp = new THREE.PointLight(0xffe2b0, 3.5, 4, 2); lamp.position.set(-W / 2 + 0.9, 2.1, z0); g.add(lamp);
  }
  box(0.62, 0.92, 1.4, walnut, -W / 2 + 0.46, 0.46, 3.0, true);
  box(0.66, 0.05, 1.44, M(0xe9e4da, { roughness: 0.3 }), -W / 2 + 0.47, 0.94, 3.0);

  // the dish line (right wall): two sink counters, a steel shelf of copper pans
  for (const z of [3.0, 0.4]) if (counter) {
    const o = tall(satin(place(counter, { height: 1.15, x: 0, z })), 1.3);
    const b = new THREE.Box3().setFromObject(o); o.position.x = W / 2 - 0.2 - (b.max.x - b.min.x) / 2;
    g.add(o); solid(o);
  }
  if (shelf) for (const [x, z, ry] of [[W / 2 - 0.55, -3.4, -Math.PI / 2], [-W / 2 + 0.55, 4.9, Math.PI / 2]]) {
    const o = satin(place(shelf, { height: 1.75, x, z, rotY: ry })); g.add(o); solid(o);
  }

  // the steel prep island down the middle, and the copper pot rack above it
  // one solid piece (regenerated from text: the image-cropped one carried a floating chunk of the range);
  // its worktop is at 65 % of its height, so it is squashed to a ~0.92 m worktop over a 2.6 m run
  if (island) { const o = tall(satin(place(island, { width: 2.6, x: 0, z: 0.4 })), 0.74); g.add(o); solid(o); }
  if (rack) {
    const o = satin(place(rack, { width: 1.6, x: 0, z: 0.9 }));
    const b = new THREE.Box3().setFromObject(o); o.position.y = H - (b.max.y - b.min.y); g.add(o);
  }

  // the back wall: the pass — a walnut-and-steel plating station under heat lamps (Tripo);
  // the sample fridge stands to its right
  if (pass) {
    // 3 m wide (was 4 m, it loomed) and moved right, clear of the four-door fridge in the corner
    const PX = -0.9;
    const o = satin(place(pass, { width: 3.0, x: PX, z: 0 }));
    const b = new THREE.Box3().setFromObject(o); o.position.z = -D / 2 + 0.17 + (b.max.z - b.min.z) / 2;
    g.add(o); solid(o);
    for (let i = 0; i < 3; i++) { const p = new THREE.PointLight(0xffa860, 1.6, 2.2, 2); p.position.set(PX + (i - 1) * 0.9, 1.4, o.position.z + 0.1); g.add(p); } // warm glow of the heat lamps
  }

  // lights
  g.add(new THREE.HemisphereLight(0xfff6ea, 0x6e6458, 1.25));
  const key = new THREE.DirectionalLight(0xfff4e6, 1.2); key.position.set(2, H + 4, 6); g.add(key);
  for (const [x, z] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3], [3.5, 3], [0, 0]]) {
    const p = new THREE.PointLight(0xfff0dc, 5, 10, 1.6); p.position.set(x, H - 0.4, z); g.add(p);
  }

  await addNpc(g, ctx, 'npc_chef', { height: 1.98, x: -3.0, z: 2.2, ry: 0.35, title: T('主厨 · 马可', 'Head Chef · Marco'), line: T('欢迎来到梦幻号的厨房！今晚的海鲜浓汤，是我的拿手菜。', "Welcome to the Dream Star's galley! Tonight's seafood chowder is my speciality.") });

  g.userData.bounds = { x: W / 2 - 0.5, z: D / 2 - 0.5 };
}
