// Mermaid NPC: auto-rigs the Tripo3D mesh with a code-built skeleton and runs
// a small behaviour loop — sit on a rock, wave at the ship, dive, swim around
// freely, leap out of the water, then come back and climb onto the rock.
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { seafloorHeight } from './terrain.js';
import { waveHeight } from './ocean.js';

// Body proportions as fractions of the model height (measured on the model).
export const RIG = {
  hip: 0.52,        // where the tail meets the torso
  chest: 0.66,
  neck: 0.80,
  head: 0.87,
  shoulder: 0.70,   // shoulder joint height
  shoulderX: 0.10,  // shoulder joint |x| (fraction of height)
  hand: 0.60,       // hand height (A-pose)
  handX: 0.245,     // hand |x|
  armMinX: 0.09,    // vertices beyond this |x| in the arm band belong to arms
  armBand: [0.56, 0.715],
  armMinZ: -0.04,   // hair hangs behind (z < this) and stays with the head
  cz: 0.06,         // depth of the body's centre line
  tailBones: 6,
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- auto-rig ----------
// template: Group returned by models.js (wrap > inner(scale) > gltf scene)
export function rigTemplate(template) {
  let src = null;
  template.traverse((o) => { if (o.isMesh && !src) src = o; });
  if (!src) return null;
  src.updateMatrix();
  const geo = src.geometry.clone();
  geo.applyMatrix4(src.matrix); // bake the mesh's own transform into the geometry
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  const y0 = bb.min.y;
  const cz = RIG.cz * H;
  const Y = (f) => y0 + f * H;

  // Bones (positions are relative to the parent bone).
  const mk = (name, x, y, z, parent) => {
    const b = new THREE.Bone();
    b.name = name;
    const pw = parent ? parent.userData.world : new THREE.Vector3();
    b.position.set(x - pw.x, y - pw.y, z - pw.z);
    b.userData.world = new THREE.Vector3(x, y, z);
    parent?.add(b);
    return b;
  };
  const hips = mk('hips', 0, Y(RIG.hip), cz, null);
  const chest = mk('chest', 0, Y(RIG.chest), cz, hips);
  const neck = mk('neck', 0, Y(RIG.neck), cz, chest);
  const head = mk('head', 0, Y(RIG.head), cz, neck);
  const tail = [];
  let parent = hips;
  for (let i = 1; i <= RIG.tailBones; i++) {
    const f = RIG.hip * (1 - i / RIG.tailBones);
    parent = mk(`tail${i}`, 0, Y(f), cz, parent);
    tail.push(parent);
  }
  const arm = {};
  for (const s of [1, -1]) {
    const sh = mk(`shoulder${s}`, s * RIG.shoulderX * H, Y(RIG.shoulder), cz, chest);
    const ex = s * (RIG.shoulderX + RIG.handX) * 0.5 * H, ey = Y((RIG.shoulder + RIG.hand) / 2);
    const el = mk(`elbow${s}`, ex, ey, cz, sh);
    const hd = mk(`hand${s}`, s * RIG.handX * H, Y(RIG.hand), cz, el);
    arm[s] = { sh, el, hd };
  }
  const bones = [hips, chest, neck, head, ...tail, arm[1].sh, arm[1].el, arm[1].hd, arm[-1].sh, arm[-1].el, arm[-1].hd];
  const idx = (b) => bones.indexOf(b);

  // Skin weights.
  const p = geo.attributes.position;
  const si = new Uint16Array(p.count * 4);
  const sw = new Float32Array(p.count * 4);
  const spine = [[hips, RIG.hip], [chest, RIG.chest], [neck, RIG.neck], [head, RIG.head]];
  const tailChain = [[hips, RIG.hip], ...tail.map((b, i) => [b, RIG.hip * (1 - (i + 1) / RIG.tailBones)])];
  const set = (i, a, wa, b, wb) => { si[i * 4] = idx(a); sw[i * 4] = wa; si[i * 4 + 1] = idx(b); sw[i * 4 + 1] = wb; };
  const chainWeights = (i, chain, f, descending) => {
    // chain sorted by height; find the segment containing f and blend.
    const c = descending ? chain : chain;
    for (let k = 0; k < c.length - 1; k++) {
      const [ba, fa] = c[k], [bb2, fb] = c[k + 1];
      const lo = Math.min(fa, fb), hi = Math.max(fa, fb);
      if (f >= lo && f <= hi) {
        const t = (f - fa) / (fb - fa);
        const w = smooth(0.25, 0.75, t);
        set(i, ba, 1 - w, bb2, w);
        return;
      }
    }
    const end = f > c[0][1] === (c[0][1] > c[c.length - 1][1]) ? c[0][0] : c[c.length - 1][0];
    set(i, end, 1, end, 0);
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = (y - y0) / H, ax = Math.abs(x) / H;
    const inArmBand = f > RIG.armBand[0] && f < RIG.armBand[1] && z / H > RIG.armMinZ;
    if (inArmBand && ax > RIG.armMinX) {
      const s = x > 0 ? 1 : -1;
      const A = arm[s];
      const shW = A.sh.userData.world, hdW = A.hd.userData.world;
      const seg = new THREE.Vector2(hdW.x - shW.x, hdW.y - shW.y);
      const t = THREE.MathUtils.clamp(((x - shW.x) * seg.x + (y - shW.y) * seg.y) / seg.lengthSq(), 0, 1);
      if (t < 0.12) set(i, chest, 1 - t / 0.12, A.sh, t / 0.12);
      else { const w = smooth(0.4, 0.6, t); set(i, A.sh, 1 - w, A.el, w); }
    } else if (f >= RIG.hip) {
      chainWeights(i, spine, f);
    } else {
      chainWeights(i, tailChain, f);
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));

  const mesh = new THREE.SkinnedMesh(geo, src.material);
  mesh.add(hips);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;

  // Replace the static mesh under the same scaled parent.
  const holder = src.parent;
  holder.remove(src);
  holder.add(mesh);
  template.userData.rig = { H, y0 };
  return template;
}

// ---------- NPC ----------
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

export class Mermaid {
  // template: rigged group; perch: {x, y(top), z}; area: {x0, x1}
  constructor(template, perch, area, rnd) {
    this.r = rnd;
    this.model = skeletonClone(template);
    this.model.traverse((o) => { if (o.isSkinnedMesh) this.mesh = o; });
    // Pivot at the hips so turning and sitting happen around the waist.
    this.obj = new THREE.Group();
    this.obj.add(this.model);
    const b = (n) => this.mesh.skeleton.getBoneByName(n);
    this.bones = {
      hips: b('hips'), chest: b('chest'), neck: b('neck'), head: b('head'),
      tail: [1, 2, 3, 4, 5, 6].map((i) => b(`tail${i}`)),
      sh: { 1: b('shoulder1'), [-1]: b('shoulder-1') }, el: { 1: b('elbow1'), [-1]: b('elbow-1') },
    };
    // World-space height of the model and of its hips (after the template's scaling).
    const box = new THREE.Box3().setFromObject(template);
    this.height = box.max.y - box.min.y;
    this.hipH = this.height * RIG.hip;
    this.model.position.y = -this.hipH;
    this.perch = perch;
    this.area = area;
    this.pos = new THREE.Vector3(perch.x, perch.y, perch.z);
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.pose = { sit: 1, swim: 0, wave: 0, look: 0, kick: 0 };
    this.state = 'sit';
    this.timer = 4 + rnd() * 8;
    this.phase = rnd() * 10;
    this.target = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.waveCooldown = 0;
    this.obj.position.copy(this.pos);
  }

  pickWaypoint() {
    const x = this.area.x0 + 10 + this.r() * (this.area.x1 - this.area.x0 - 20);
    const z = -22 + this.r() * 40;
    const floor = seafloorHeight(x, z);
    const y = THREE.MathUtils.lerp(floor + 3, -2.5, 0.2 + this.r() * 0.8);
    this.target.set(x, Math.min(y, -2.5), z);
  }

  update(t, dt, shipX) {
    const r = this.r;
    this.timer -= dt;
    this.waveCooldown -= dt;
    // Sit on the front edge of the rock's cap stone so the tail drapes over it.
    const seatPos = new THREE.Vector3(this.perch.x, this.perch.y + (this.perch.seat ?? 2.2), this.perch.z + 1.3);
    let goal = { sit: 0, swim: 1, wave: 0, look: 0 };
    let faceDir = null;

    switch (this.state) {
      case 'sit': {
        goal = { sit: 1, swim: 0, wave: 0, look: 0 };
        this.pos.lerp(seatPos, 1 - Math.exp(-dt * 4));
        const near = Math.abs(shipX - this.perch.x) < 40;
        if (near) {
          goal.look = 1;
          if (this.waveCooldown < 0) { this.waveT = 2.5; this.waveCooldown = 6; }
        }
        if (this.waveT > 0) { this.waveT -= dt; goal.wave = 1; }
        if (this.timer < 0 && !(this.waveT > 0)) {
          this.state = 'dive'; this.timer = 1.6;
          this.from.copy(this.pos);
          this.target.set(this.perch.x + (r() < 0.5 ? -8 : 8), -5, this.perch.z + (this.perch.z < 0 ? 6 : -6));
        }
        break;
      }
      case 'dive': {
        const k = 1 - this.timer / 1.6;
        const p = new THREE.Vector3().lerpVectors(this.from, this.target, k);
        p.y += Math.sin(k * Math.PI) * 3;
        this.vel.subVectors(p, this.pos).divideScalar(Math.max(dt, 1e-3));
        this.pos.copy(p);
        faceDir = this.vel.clone();
        goal.sit = Math.max(0, 1 - k * 2);
        if (this.timer < 0) { this.state = 'swim'; this.timer = 12 + r() * 14; this.pickWaypoint(); }
        break;
      }
      case 'swim':
      case 'return': {
        const tgt = this.state === 'return' ? new THREE.Vector3(this.perch.x, -3, this.perch.z + (this.perch.z < 0 ? 4 : -4)) : this.target;
        const desired = tgt.clone().sub(this.pos);
        const dist = desired.length();
        const speed = this.state === 'return' ? 5 : 3.5 + Math.sin(t * 0.3 + this.phase) * 1.2;
        desired.setLength(speed);
        this.vel.lerp(desired, 1 - Math.exp(-dt * 1.2));
        this.pos.addScaledVector(this.vel, dt);
        const floor = seafloorHeight(this.pos.x, this.pos.z) + 2.5;
        if (this.pos.y < floor) this.pos.y = floor;
        if (this.state === 'swim') {
          if (dist < 3) this.pickWaypoint();
          // Occasionally leap out of the water when cruising near the surface.
          if (this.pos.y > -4 && this.vel.y > -0.5 && r() < dt * 0.25) {
            this.state = 'leap'; this.timer = 1.4; this.from.copy(this.pos);
            const d = this.vel.clone().setY(0).normalize();
            this.target.copy(this.pos).addScaledVector(d, 12).setY(-3);
          }
          if (this.timer < 0) this.state = 'return';
        } else if (dist < 2) {
          this.state = 'climb'; this.timer = 1.4; this.from.copy(this.pos);
        }
        faceDir = this.vel.clone();
        break;
      }
      case 'leap': {
        const k = 1 - this.timer / 1.4;
        const p = new THREE.Vector3().lerpVectors(this.from, this.target, k);
        p.y = THREE.MathUtils.lerp(this.from.y, this.target.y, k) + Math.sin(k * Math.PI) * 7;
        this.vel.subVectors(p, this.pos).divideScalar(Math.max(dt, 1e-3));
        this.pos.copy(p);
        faceDir = this.vel.clone();
        if (this.timer < 0) { this.state = 'swim'; this.vel.multiplyScalar(0.3); }
        break;
      }
      case 'climb': {
        const k = 1 - this.timer / 1.4;
        const e = k * k * (3 - 2 * k);
        this.pos.lerpVectors(this.from, seatPos, e);
        this.pos.y += Math.sin(k * Math.PI) * 1.5;
        goal = { sit: e, swim: 1 - e, wave: 0, look: 0 };
        if (this.timer < 0) { this.state = 'sit'; this.timer = 6 + r() * 10; }
        break;
      }
    }

    // Blend pose weights.
    const kb = 1 - Math.exp(-dt * 3);
    for (const key of ['sit', 'swim', 'wave', 'look']) this.pose[key] += (goal[key] - this.pose[key]) * kb;

    // Orientation: upright facing the camera when seated, head-first along the
    // velocity (belly down) when swimming.
    const seated = new THREE.Quaternion().setFromAxisAngle(UP, Math.sin(t * 0.3 + this.phase) * 0.25);
    let q = seated;
    if (faceDir && faceDir.lengthSq() > 1e-4) {
      const yAxis = faceDir.clone().normalize();
      const zAxis = new THREE.Vector3(0, -1, 0).addScaledVector(yAxis, yAxis.y).normalize();
      if (zAxis.lengthSq() < 1e-4) zAxis.set(0, 0, 1);
      const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
      zAxis.crossVectors(xAxis, yAxis);
      tmpM.makeBasis(xAxis, yAxis, zAxis);
      const swimQ = new THREE.Quaternion().setFromRotationMatrix(tmpM);
      q = swimQ.slerp(seated, this.pose.sit);
    }
    this.quat.slerp(q, 1 - Math.exp(-dt * 5));
    this.obj.quaternion.copy(this.quat);
    this.obj.position.copy(this.pos);

    this.animateBones(t, shipX);
  }

  animateBones(t, shipX) {
    const B = this.bones, P = this.pose;
    const ph = this.phase;
    const sit = P.sit, swim = P.swim;
    // Tail: seated → bend forward at the hips and drape, with a lazy flick;
    // swimming → travelling dolphin-kick wave down the tail.
    B.tail.forEach((b, i) => {
      const seatBend = i === 0 ? -1.35 : i < 3 ? 0.18 : 0.05;
      const flick = Math.sin(t * 1.6 + ph - i * 0.6) * 0.08 * (i / 5) + (i === 5 ? Math.sin(t * 2.2 + ph) * 0.25 : 0);
      const kick = Math.sin(t * 5.5 + ph - i * 0.75) * (0.12 + i * 0.05);
      b.rotation.x = sit * (seatBend + flick) + swim * kick;
      b.rotation.z = sit * Math.sin(t * 0.9 + ph + i) * 0.04;
    });
    // Spine & head.
    B.chest.rotation.x = swim * Math.sin(t * 5.5 + ph + 1.2) * 0.05 + sit * Math.sin(t * 0.8 + ph) * 0.04;
    B.chest.rotation.z = sit * Math.sin(t * 0.6 + ph) * 0.05;
    const lookYaw = THREE.MathUtils.clamp((shipX - this.pos.x) * 0.03, -0.7, 0.7);
    B.head.rotation.y = P.look * lookYaw + (1 - P.look) * Math.sin(t * 0.5 + ph) * 0.3 * sit;
    B.head.rotation.x = sit * Math.sin(t * 0.7 + ph) * 0.06 - swim * 0.35;
    B.neck.rotation.z = sit * Math.sin(t * 0.45 + ph) * 0.05;
    // Arms: relaxed / waving / streamlined.
    for (const s of [1, -1]) {
      const waveArm = s === 1 ? P.wave : 0;
      const idle = Math.sin(t * 1.1 + ph + s) * 0.08;
      const stroke = Math.sin(t * 2.6 + ph + (s > 0 ? 0 : Math.PI)) * 0.25;
      B.sh[s].rotation.z = s * (sit * (-0.55 + idle) + swim * (-0.95 + stroke * 0.35)) + s * waveArm * 2.6;
      B.sh[s].rotation.x = swim * 0.6 + sit * 0.25 - waveArm * 0.2;
      B.el[s].rotation.z = s * waveArm * (0.4 + Math.sin(t * 9) * 0.45) + s * swim * 0.1;
    }
  }
}
