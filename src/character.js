// Player character: the Tripo3D T-pose model, auto-rigged in code with a
// humanoid skeleton and animated with procedural idle / walk / run cycles.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Proportions as fractions of the model height (measured on the model).
// Sailor boy (arms hanging down, chibi proportions).
export const HRIG = {
  hip: 0.25, spine: 0.36, chest: 0.50, neck: 0.63, head: 0.70,
  armsDown: true, shoulder: 0.60, elbow: 0.45, hand: 0.31, armX: 0.135, armMinX: 0.125, armBand: [0.26, 0.62],
  // the shorts' side reaches |x| ≈ 0.12 at hand height; the hand starts at ≈ 0.13 and its curled
  // fingers sit further in (|x| 0.105–0.12) but well in front of the body (z > 0.045)
  fingerX: 0.105, fingerZ: 0.045, fingerBand: [0.26, 0.37], cutBelow: 0.40,
  legX: 0.055, knee: 0.12, ankle: 0.04, legTop: 0.26,
  cz: 0.0,
};
// Adult NPC bodies (the role you play: captain, bartender, musician). Their
// arms are fused to the body and some hold things (shaker, guitar), so the arms
// ride with the torso; the legs walk, the hips sway, the head looks around.
export const ADULT = {
  hip: 0.5, spine: 0.6, chest: 0.72, neck: 0.84, head: 0.88,
  noArms: true, shoulder: 0.81, elbow: 0.62, hand: 0.48, armX: 0.17, armBand: [0, 0],
  legX: 0.06, knee: 0.27, ankle: 0.05, legTop: 0.47, legMaxX: 0.11,
  cz: 0.0,
};
// The bartender's player body (chibi, empty hands, arms slightly apart):
// measured on player_bartender.glb — hands hang free of the waistcoat below 0.33.
export const BARTENDER = {
  hip: 0.22, spine: 0.30, chest: 0.40, neck: 0.53, head: 0.60,
  armsDown: true, shoulder: 0.47, elbow: 0.36, hand: 0.27, armX: 0.17, armMinX: 0.125, armBand: [0.21, 0.5],
  fingerX: 9, fingerZ: 9, fingerBand: [0, 0], cutBelow: 0.33,
  legX: 0.06, knee: 0.11, ankle: 0.03, legTop: 0.21,
  cz: 0.0,
};
// Zhe the bartender, adult proportions (regenerated to match the captain;
// measured on zhe_adult.glb): arms hang free of the body below 0.62, hands end ≈ 0.40.
export const ZHE = {
  hip: 0.44, spine: 0.55, chest: 0.68, neck: 0.83, head: 0.86,
  // the arms hang in an A-pose (hand ≈ 0.215 out): bones follow the real joints and
  // armZ / elZ swing the upper arm and forearm in so the arms hang straight at the sides
  armsDown: true, shoulder: 0.77, elbow: 0.60, hand: 0.45, armX: 0.135, elX: 0.165, hdX: 0.215, armZ: -0.2, elZ: -0.12, handY: -1.2,
  armMinX: 0.105, armBand: [0.39, 0.63],
  fingerX: 9, fingerZ: 9, fingerBand: [0, 0], cutBelow: 0.62,
  legX: 0.055, knee: 0.21, ankle: 0.04, legTop: 0.38, legMaxX: 0.17,
  // the model stands with its feet apart, toes out (≈16° / 25°) and one foot back: per leg [x, y, z]
  // rest rotations bring each foot under its hip, pointing straight ahead
  legRest: { 1: [0.06, -0.27, -0.09], [-1]: [-0.055, 0.43, 0.09] },
  cz: 0.0,
};
// Carlos the musician, adult proportions (regenerated to match the captain; measured on
// carlos_adult.glb, height includes the sombrero). His arms hang close to the jacket and the
// serape, fused to it down to the waist, so only the forearm and hand swing (armBand top 0.55);
// the guitar on his back (z < backZ) rides with the torso. Feet: toes out ≈23°, set apart.
export const CARLOS = {
  hip: 0.41, spine: 0.5, chest: 0.62, neck: 0.76, head: 0.79,
  armsDown: true, shoulder: 0.74, elbow: 0.57, hand: 0.45, armX: 0.13, elX: 0.135, hdX: 0.135, armZ: 0.0, elZ: 0.0, handY: 0,
  armMinX: 0.098, armBand: [0.38, 0.55],
  fingerX: 9, fingerZ: 9, fingerBand: [0, 0], cutBelow: 0.55,
  legX: 0.065, knee: 0.2, ankle: 0.037, legTop: 0.355, legMaxX: 0.17,
  legRest: { 1: [0.04, -0.36, -0.09], [-1]: [0.02, 0.36, 0.09] },
  backZ: -0.07,
  cz: 0.0,
};
// Marco the chef (npc_chef.glb, height includes the tall toque): his arms are fused to the jacket
// and apron all the way down, so they ride with the torso; the legs walk, toes turned out ≈30°.
export const CHEF = {
  hip: 0.37, spine: 0.47, chest: 0.58, neck: 0.7, head: 0.73,
  noArms: true, shoulder: 0.68, elbow: 0.55, hand: 0.44, armX: 0.16, armBand: [0, 0],
  legX: 0.06, knee: 0.18, ankle: 0.035, legTop: 0.32, legMaxX: 0.15,
  legRest: { 1: [0, -0.42, -0.1], [-1]: [-0.02, 0.5, 0.06] },
  cz: 0.0,
};
// Long robes and dresses (Ella, Priya, Hamid): only what shows below the hem steps; arms ride
// with the torso. The dress itself hangs on a single centre "skirt" chain (thigh + shin, no
// left/right split, so it never tears): it stays put while walking and folds at the hips and
// knees when sitting, carrying the feet with it. The knee joint sits at a real knee height.
const robe = (legX, legTop, legRest = null, skirtMaxX = 9) => ({
  hip: 0.46, spine: 0.56, chest: 0.68, neck: 0.82, head: 0.85,
  noArms: true, shoulder: 0.8, elbow: 0.62, hand: 0.48, armX: 0.17, armBand: [0, 0],
  legX, knee: 0.28, ankle: 0.025, legTop, legMaxX: 0.14, stride: 0.5, ...(legRest ? { legRest } : {}),
  skirt: true, skirtMaxX,
  cz: 0.0,
});
export const ELLA = robe(0.032, 0.125);
export const PRIYA = robe(0.04, 0.065);
// the whole robe, flared sides included, folds with the skirt chain when he sits (an earlier |x| > 0.14 cut-off
// left the robe's sides and the sandals' outer edges hanging to the floor through the chair)
export const HAMID = robe(0.07, 0.05, { 1: [0, -0.36, -0.06], [-1]: [0, 0.55, 0.08] });
// The musician's player body, from the user's character sheet (guitar slung on
// the back). Measured on player_mariachi2.glb. Anything behind the back
// (z < backZ: guitar body and neck) stays with the torso instead of swinging
// with an arm or a leg.
export const MARIACHI2 = {
  hip: 0.47, spine: 0.55, chest: 0.65, neck: 0.8, head: 0.84,
  armsDown: true, shoulder: 0.73, elbow: 0.57, hand: 0.42, armX: 0.19, armMinX: 0.15, armBand: [0.33, 0.76],
  fingerX: 9, fingerZ: 9, fingerBand: [0, 0], cutBelow: 0.5,
  legX: 0.08, knee: 0.25, ankle: 0.04, legTop: 0.45, legMaxX: 0.14,
  backZ: -0.085,
  cz: 0.0,
};
const _ax = new THREE.Vector3();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function loadCharacter(url, height = 1.7, rig = HRIG) {
  const gltf = await new GLTFLoader().loadAsync(url);
  let src = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  src.updateWorldMatrix(true, false);
  const geo = src.geometry.clone();
  geo.applyMatrix4(src.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  // Normalise: feet on the floor, centred, `height` tall.
  const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  geo.translate(-cx, -bb.min.y, -cz);
  geo.scale(height / H, height / H, height / H);
  const h = height;
  const Y = (f) => f * h;
  const R = rig;

  const mk = (name, x, y, z, parent) => {
    const b = new THREE.Bone();
    b.name = name;
    const pw = parent ? parent.userData.w : new THREE.Vector3();
    b.position.set(x - pw.x, y - pw.y, z - pw.z);
    b.userData.w = new THREE.Vector3(x, y, z);
    parent?.add(b);
    return b;
  };
  const z0 = R.cz * h;
  const hips = mk('hips', 0, Y(R.hip), z0);
  const spine = mk('spine', 0, Y(R.spine), z0, hips);
  const chest = mk('chest', 0, Y(R.chest), z0, spine);
  const neck = mk('neck', 0, Y(R.neck), z0, chest);
  const head = mk('head', 0, Y(R.head), z0, neck);
  const arm = {}, leg = {};
  for (const s of [1, -1]) {
    const sh = mk(`sh${s}`, s * R.armX * h, Y(R.shoulder), z0, chest);
    const el = mk(`el${s}`, s * (R.elX ?? R.armX) * h, Y(R.elbow), z0, sh);
    const hd = mk(`hd${s}`, s * (R.hdX ?? R.armX) * h, Y(R.hand), z0, el);
    arm[s] = { sh, el, hd };
    const up = mk(`up${s}`, s * R.legX * h, Y(R.hip), z0, hips);
    const kn = mk(`kn${s}`, s * R.legX * h, Y(R.knee), z0, up);
    const an = mk(`an${s}`, s * R.legX * h, Y(R.ankle), z0, kn);
    leg[s] = { up, kn, an };
  }
  // the dress chain (robe rigs): hip pivot → knee
  const skirt = R.skirt ? mk('skirt', 0, Y(R.hip), z0, hips) : null;
  const skirtKn = R.skirt ? mk('skirtKn', 0, Y(R.knee), z0, skirt) : null;
  const bones = [hips, spine, chest, neck, head, arm[1].sh, arm[1].el, arm[1].hd, arm[-1].sh, arm[-1].el, arm[-1].hd,
    leg[1].up, leg[1].kn, leg[1].an, leg[-1].up, leg[-1].kn, leg[-1].an, ...(skirt ? [skirt, skirtKn] : [])];
  const idx = (b) => bones.indexOf(b);

  const p = geo.attributes.position;
  const si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
  const set = (i, a, wa, b, wb) => { si[i * 4] = idx(a); sw[i * 4] = wa; si[i * 4 + 1] = idx(b); sw[i * 4 + 1] = wb; };
  const blend = (i, f, chain) => {
    for (let k = 0; k < chain.length - 1; k++) {
      const [a, fa] = chain[k], [b, fb] = chain[k + 1];
      if ((f - fa) * (f - fb) <= 0) { const w = smooth(0.3, 0.7, (f - fa) / (fb - fa)); set(i, a, 1 - w, b, w); return; }
    }
    const end = Math.abs(f - chain[0][1]) < Math.abs(f - chain[chain.length - 1][1]) ? chain[0][0] : chain[chain.length - 1][0];
    set(i, end, 1, end, 0);
  };
  const isArm = new Uint8Array(p.count), fy = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i) / h;
    const f = y / h, ax = Math.abs(x) / h, s = x >= 0 ? 1 : -1;
    fy[i] = f;
    const behind = R.backZ != null && z < R.backZ && f > 0.28;
    const onArm = !R.noArms && !behind && f > R.armBand[0] && f < R.armBand[1] && (ax > R.armMinX || (ax > R.fingerX && z > R.fingerZ && f > R.fingerBand[0] && f < R.fingerBand[1]));
    isArm[i] = onArm ? 1 : 0;
    if (onArm) {
      // hanging arm: weight down the chain by height
      blend(i, f, [[chest, R.armBand[1] + 0.02], [arm[s].sh, R.shoulder - 0.03], [arm[s].el, R.elbow], [arm[s].hd, R.hand]]);
    } else if (f < R.legTop && ax > 0.004 && !(R.legMaxX && ax > R.legMaxX) && !behind) {
      blend(i, f, [[hips, R.legTop], [leg[s].up, R.hip - 0.04], [leg[s].kn, R.knee], [leg[s].an, R.ankle]]);
    } else if (skirt && f < R.hip && !(ax > R.skirtMaxX)) {
      // the dress: pelvis → thigh (bends at the hip) → shin (bends at the knee)
      blend(i, f, [[skirtKn, 0], [skirtKn, R.knee - 0.025], [skirt, R.knee + 0.025], [skirt, R.hip - 0.05], [hips, R.hip]]);
    } else {
      blend(i, f, [[hips, R.hip], [spine, R.spine], [chest, R.chest], [neck, R.neck], [head, R.head]]);
    }
  }
  // Where the hand touches the shorts the mesh is fused: drop the few triangles that
  // bridge an arm vertex to a body vertex below the elbow, so swinging arms never drag
  // the shorts along (and the hand reads as a separate shape at rest).
  if (geo.index && !R.noArms) {
    const ix = geo.index.array, keep = [];
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2];
      const mixed = !(isArm[a] === isArm[b] && isArm[b] === isArm[c]);
      if (mixed && fy[a] < R.cutBelow && fy[b] < R.cutBelow && fy[c] < R.cutBelow) continue;
      keep.push(a, b, c);
    }
    geo.setIndex(keep);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(geo, src.material);
  mesh.add(hips);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  const obj = new THREE.Group();
  obj.add(mesh);
  // soft blob shadow under the feet
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  obj.add(shadow);
  return new Character(obj, { hips, spine, chest, neck, head, arm, leg, skirt, skirtKn }, height, R);
}

class Character {
  constructor(obj, b, height, rig) {
    this.obj = obj;
    this.rig = rig;
    this.legLen = (rig.hip - rig.ankle) * height;   // hip joint to ankle
    this.b = b;
    this.height = height;
    this.phase = 0;
    this.moveW = 0;
    this.runW = 0;
    this.pose = null;   // 'sit' | 'lie' | 'recline' | null
    this.poseW = 0;     // 0 = standing animation, 1 = fully in pose
    this.shownPose = null;
  }

  setPose(p) {
    if (p) this.shownPose = p;
    this.pose = p;
  }

  // Blend the bones toward a held pose (sitting / lying) by poseW.
  applyPose(t) {
    const w = this.poseW, B = this.b, P = this.shownPose;
    if (w <= 0 || !P) return;
    const mix = (o, k, v) => { o[k] += (v - o[k]) * w; };
    const breathe = Math.sin(t * 1.6) * 0.025;
    const sit = P === 'sit';
    for (const s of [1, -1]) {
      const L = B.leg[s], A = B.arm[s];
      mix(L.up.rotation, 'x', sit ? -1.45 : P === 'recline' ? -0.1 : 0);
      mix(L.up.rotation, 'z', s * (sit ? (B.skirt ? 0 : 0.1) : 0.04));
      mix(L.kn.rotation, 'x', sit ? 1.45 : P === 'recline' ? 0.25 : 0.04);
      mix(L.an.rotation, 'x', sit ? -0.15 : 0.3);
      // seated: the upper arm hangs a little forward from its own rest angle (an A-pose model keeps its
      // armZ, so the arms don't flare out) and the forearm comes forward so the hands rest on the thighs
      const restZ = this.rig.armZ ?? 0.11;
      mix(A.sh.rotation, 'x', sit ? -0.32 : -0.08);
      mix(A.sh.rotation, 'z', s * (sit ? restZ - 0.04 : 0.18));
      mix(A.el.rotation, 'x', sit ? -0.85 : -0.12);
      mix(A.el.rotation, 'z', sit ? s * (this.rig.elZ ?? 0) : A.el.rotation.z);
    }
    if (B.skirt) { mix(B.skirt.rotation, 'x', sit ? -1.45 : P === 'recline' ? -0.1 : 0); mix(B.skirtKn.rotation, 'x', sit ? 1.45 : P === 'recline' ? 0.25 : 0.04); }
    mix(B.hips.rotation, 'y', 0);
    mix(B.chest.rotation, 'y', 0);
    const rec = P === 'recline'; // lying back with the upper body propped up
    mix(B.spine.rotation, 'x', sit ? 0.04 + breathe : rec ? 0.45 + breathe * 0.5 : breathe * 0.5);
    mix(B.chest.rotation, 'x', sit ? 0 : rec ? 0.15 : -breathe);
    mix(B.head.rotation, 'x', sit ? 0.05 : rec ? 0.15 : -0.1);
    mix(B.head.rotation, 'y', Math.sin(t * 0.4) * (sit ? 0.25 : 0.1));
    if (B.hips.userData.restY !== undefined) mix(B.hips.position, 'y', B.hips.userData.restY);
  }

  animate(dt, t, speed) {
    const B = this.b;
    const walking = THREE.MathUtils.clamp(speed / 2.4, 0, 1);
    const running = THREE.MathUtils.clamp((speed - 2.6) / 2.4, 0, 1);
    this.moveW += (walking - this.moveW) * Math.min(1, dt * 8);
    this.runW += (running - this.runW) * Math.min(1, dt * 6);
    const m = this.moveW, r = this.runW, l = this.legLen;
    // Foot-locked walk. Each leg's own phase p (0..2π): stance for p < π, when its foot is planted
    // and slides back under the body at exactly the walking speed (offset x goes +X → −X linearly),
    // then a swing that carries the foot forward again with the knee bent. One half cycle = one step
    // of 2X, so the phase advances with distance walked and the planted foot never slips.
    const A = (0.3 + 0.12 * Math.min(speed, 2.4) + r * 0.2) * m * (this.rig.stride ?? 1);
    const X = l * Math.sin(Math.max(A, 0.12));
    this.phase += speed > 0.05 ? dt * speed * Math.PI / (2 * X) : dt * 2 * m;
    const ph = this.phase, TAU = Math.PI * 2;
    let drop = 0;
    for (const s of [1, -1]) {
      const L = B.leg[s];
      const p = ((ph + (s > 0 ? 0 : Math.PI)) % TAU + TAU) % TAU;
      const stance = p < Math.PI;
      const x = (stance ? 1 - 2 * p / Math.PI : -Math.cos(p - Math.PI)) * X;   // foot offset ahead of the hip
      const th = Math.asin(Math.max(-0.95, Math.min(0.95, x / l)));
      if (stance) drop = l - Math.sqrt(l * l - x * x);                        // hips come down so this foot stays on the floor
      const lr = this.rig.legRest?.[s] || [0, 0, 0];
      L.up.rotation.x = -th + lr[0];
      L.up.rotation.y = lr[1];
      const knee = stance ? 0.04 * m : Math.sin(p - Math.PI) * (0.8 + r * 0.6) * m;
      const ankle = -(L.up.rotation.x + knee) * (stance ? 1 : 0.6);
      if (lr[1]) {
        // the thigh is twisted (rest y) so the toes face forward: bend knee and ankle about the
        // un-twisted side axis, or the shin would swing out sideways
        L.up.rotation.order = 'XZY';
        _ax.set(Math.cos(lr[1]), 0, Math.sin(lr[1]));
        L.kn.quaternion.setFromAxisAngle(_ax, knee);
        L.an.quaternion.setFromAxisAngle(_ax, ankle);
      } else {
        L.kn.rotation.set(knee, 0, 0);
        L.an.rotation.set(ankle, 0, 0);
      }
      L.up.rotation.z = lr[2];
    }
    const swing = Math.cos(ph) * A;                                         // arm / torso sway
    // arms: from T-pose down to the sides, swinging opposite to the legs
    const breathe = Math.sin(t * 2) * 0.03;
    for (const s of [1, -1]) {
      const A = B.arm[s];
      A.sh.rotation.z = s * ((this.rig.armZ ?? 0.11) + breathe + r * 0.1); // rest angle: out a little (chibi) or in from an A-pose
      // pendulum swing from the shoulder; the elbow bends a little more on the forward swing
      const fwd = -swing * s;                                  // > 0 while this arm swings forward
      A.sh.rotation.x = swing * s * (0.75 + r * 0.4);
      A.el.rotation.x = -(0.06 + Math.max(0, fwd) * 0.6 + r * 0.7);
      A.el.rotation.z = s * (this.rig.elZ ?? 0);
      A.hd.rotation.y = s * (this.rig.handY ?? 0);              // turn open palms toward the thighs
      A.el.rotation.y = 0;
    }
    // torso bob & lean
    B.hips.position.y = B.hips.userData.restY ??= B.hips.position.y;
    // the planted leg is straight at angle `swing`: drop the hips so its foot stays on the floor
    B.hips.position.y = B.hips.userData.restY - drop - 0.01 * m;
    B.hips.rotation.y = Math.cos(ph) * 0.12 * m;
    B.spine.rotation.x = 0.06 * m + 0.12 * r + breathe * (1 - m);
    B.chest.rotation.y = -Math.cos(ph) * 0.18 * m;
    B.head.rotation.y = Math.sin(t * 0.5) * 0.15 * (1 - m);
    B.head.rotation.x = -0.05 * r;
    if (B.skirt) { B.skirt.rotation.set(0, 0, 0); B.skirtKn.rotation.set(0, 0, 0); }
    // ease in / out of a held pose
    this.poseW += ((this.pose ? 1 : 0) - this.poseW) * Math.min(1, dt * 6);
    if (!this.pose && this.poseW < 0.01) { this.poseW = 0; this.shownPose = null; }
    this.applyPose(t);
  }
}
