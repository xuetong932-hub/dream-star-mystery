// Running water for the dining-hall fountain: rippling pools in every bowl,
// water curtains pouring from each rim into the tier below, a jet from the
// crown, and splashes + mist where the water lands. Everything loops.
//
// tiers: from the top down, { y: water level, r: bowl (rim) radius }
// pool:  the basin at the bottom, { y, r0, r1 } (annulus round the pedestal)
import * as THREE from 'three';

const poolMat = (opacity = 0.82) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uTime: { value: 0 }, uR: { value: 1 }, uOpacity: { value: opacity } },
  vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uR, uOpacity; varying vec2 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      float r = length(vP) / uR;
      // rings running outward from where the water falls in, plus a slow drift
      float ring = sin(r * 34.0 - uTime * 5.0) * 0.5 + 0.5;
      float drift = n(vP * 5.0 + vec2(uTime * 0.6, -uTime * 0.4)) * n(vP * 9.0 - uTime * 0.8);
      float glint = smoothstep(0.62, 0.95, ring * 0.55 + drift * 0.9);
      vec3 deep = vec3(0.10, 0.42, 0.52), shallow = vec3(0.38, 0.78, 0.82);
      vec3 col = mix(deep, shallow, 0.35 + 0.4 * drift) + glint * vec3(0.75, 0.95, 1.0) * 0.7;
      gl_FragColor = vec4(col, uOpacity);
      #include <colorspace_fragment>
    }`,
});

// a falling sheet of water: streaks running down an open cylinder
const curtainMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime; varying vec2 vUv;
    float h(float x){ return fract(sin(x * 91.3) * 43758.5453); }
    void main(){
      float u = vUv.x * 90.0, col = floor(u), fu = fract(u);
      float w = 0.25 + 0.5 * h(col);                       // each strand its own width
      float strand = smoothstep(w, w - 0.18, abs(fu - 0.5) * 2.0);
      float v = vUv.y + uTime * (1.1 + 0.6 * h(col + 7.0)); // flowing down
      float band = 0.55 + 0.45 * sin(v * 18.0 + h(col) * 6.28);
      float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
      float a = (0.18 + 0.5 * strand * band) * edge;
      vec3 c = mix(vec3(0.55, 0.85, 0.92), vec3(0.95, 1.0, 1.0), strand * band);
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
});

function dot() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(220,245,255,0.8)'); g.addColorStop(1, 'rgba(200,240,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function addFountainWater(g, { crown, tiers, pool }) {
  const mats = [], tex = dot();
  const flat = (geo, y, mat) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2; g.add(m); mats.push(mat); return m; };

  // still-ish water in each bowl and in the basin
  for (const t of tiers) { const mt = poolMat(0.85); mt.uniforms.uR.value = t.r; flat(new THREE.CircleGeometry(t.r * 0.97, 48), t.y, mt); }
  { const mt = poolMat(0.8); mt.uniforms.uR.value = pool.r1; flat(new THREE.RingGeometry(pool.r0, pool.r1, 64, 1), pool.y, mt); }

  // curtains: from each rim down to the water below
  const levels = [...tiers.map((t) => t.y), pool.y];
  const curtains = tiers.map((t, i) => {
    const drop = t.y - levels[i + 1];
    const geo = new THREE.CylinderGeometry(t.r, t.r + 0.06 + drop * 0.05, drop, 64, 1, true);
    const mt = curtainMat();
    const m = new THREE.Mesh(geo, mt); m.position.y = t.y - drop / 2; m.renderOrder = 3; g.add(m); mats.push(mt);
    return { r: t.r + 0.06 + drop * 0.05, y: levels[i + 1] };
  });

  // particles: the crown jet, splashes at the foot of every curtain, mist
  const N = 900, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), kind = new Uint8Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 0.085, transparent: true, depthWrite: false, opacity: 0.85, color: 0xe8fbff }));
  pts.frustumCulled = false; pts.renderOrder = 4; g.add(pts);
  const spawn = (i) => {
    const k = i % 3 === 0 ? 0 : 1; kind[i] = k;
    if (k === 0) {                       // jet: up out of the crown, arcing back into the top bowl
      const a = Math.random() * Math.PI * 2, s = 0.18 + Math.random() * 0.3;
      pos.set([Math.cos(a) * 0.02, crown, Math.sin(a) * 0.02], i * 3);
      vel.set([Math.cos(a) * s, 3.2 + Math.random() * 0.8, Math.sin(a) * s], i * 3);
      life[i] = 0;
    } else {                             // splash: hops off the water where a curtain lands
      const c = curtains[Math.floor(Math.random() * curtains.length)], a = Math.random() * Math.PI * 2, rr = c.r + (Math.random() - 0.3) * 0.12;
      pos.set([Math.cos(a) * rr, c.y + 0.01, Math.sin(a) * rr], i * 3);
      const s = 0.25 + Math.random() * 0.35;
      vel.set([Math.cos(a) * s, 0.5 + Math.random() * 0.9, Math.sin(a) * s], i * 3);
      life[i] = -Math.random() * 0.6;      // staggered start
    }
  };
  for (let i = 0; i < N; i++) { spawn(i); life[i] = -Math.random() * 1.5; }
  const floorFor = (x, z) => { const r = Math.hypot(x, z); for (let i = 0; i < tiers.length; i++) if (r < tiers[i].r) return tiers[i].y; return pool.y; };

  // soft mist puffs over the basin
  const mistMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.16, depthWrite: false, color: 0xffffff });
  const mist = [];
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(mistMat); s.userData.ph = i / 14; s.userData.a = Math.random() * Math.PI * 2; g.add(s); mist.push(s); }

  let last = null;
  return (t) => {
    const dt = last == null ? 0.016 : Math.min(0.05, t - last); last = t;
    for (const m of mats) m.uniforms.uTime.value = t;
    for (let i = 0; i < N; i++) {
      life[i] += dt;
      if (life[i] < 0) { pos[i * 3 + 1] = -50; continue; }   // not born yet: parked out of sight
      const j = i * 3;
      vel[j + 1] -= 9.8 * dt;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      if (vel[j + 1] < 0 && pos[j + 1] < floorFor(pos[j], pos[j + 2])) spawn(i);
    }
    geo.attributes.position.needsUpdate = true;
    for (const s of mist) {
      const k = (t * 0.15 + s.userData.ph) % 1, a = s.userData.a + t * 0.05, c = curtains[curtains.length - 1];
      s.position.set(Math.cos(a) * c.r, c.y + 0.1 + k * 0.9, Math.sin(a) * c.r);
      s.scale.setScalar(0.4 + k * 0.9); s.material.opacity = 0.16 * (1 - k);
    }
  };
}
