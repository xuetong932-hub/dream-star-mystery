import * as THREE from 'three';
import { CHUNK, FRONT_Z, BACK_Z, seafloorHeight } from './terrain.js';

// Values driven by the weather system.
export const env = { amp: 1 };

// Uniforms shared by every ocean shader so weather/time update them in one place.
export const U = {
  uTime: { value: 0 },
  uAmp: { value: 1 },
  uLight: { value: 1 },
  uSun: { value: new THREE.Vector3(-0.35, 0.62, 0.7).normalize() },
  uSky: { value: new THREE.Color('#bfe8ff') },
  uFog: { value: new THREE.Color('#cdeeff') },
  uFogNear: { value: 220 },
  uFogFar: { value: 900 },
  uShallow: { value: new THREE.Color('#2cb4cc') },
  uDeep: { value: new THREE.Color('#0b4a8c') },
  uZenith: { value: new THREE.Color('#2b7fd8') },
  uHorizon: { value: new THREE.Color('#cdeeff') },
  uSunGlow: { value: 1 },
  uFlash: { value: 0 },
};

const WAVE_GLSL = /* glsl */ `
uniform float uAmp;
float waveH(vec2 p, float t) {
  return uAmp * (0.45 * sin(0.08 * p.x + 0.7 * t)
       + 0.30 * sin(0.13 * p.y + 0.05 * p.x + 1.1 * t)
       + 0.15 * sin(0.31 * p.x - 0.22 * p.y + 1.9 * t));
}`;

export function waveHeight(x, z, t) {
  return env.amp * (0.45 * Math.sin(0.08 * x + 0.7 * t)
       + 0.30 * Math.sin(0.13 * z + 0.05 * x + 1.1 * t)
       + 0.15 * Math.sin(0.31 * x - 0.22 * z + 1.9 * t));
}

export function createSky(radius = 4000) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uSun: U.uSun, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uFlash: U.uFlash },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uZenith, uHorizon; uniform float uSunGlow, uFlash;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
        float s = max(dot(d, normalize(uSun)), 0.0);
        col += vec3(1.0, 0.95, 0.8) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.18) * uSunGlow;
        col += vec3(0.85, 0.9, 1.0) * uFlash;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// One large water sheet that follows the camera; waves are computed in world
// space and the mesh snaps to its own grid, so the motion never "slides".
export const WATER_CELL = 4;
export function createWater() {
  const w = 1600;
  const geo = new THREE.PlaneGeometry(w, FRONT_Z + 800, w / WATER_CELL, 170);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (FRONT_Z - 800) / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      ${WAVE_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += waveH(w.xz, uTime);
        w.y += 0.06 * uAmp * sin(1.3 * w.x + 2.7 * uTime) * sin(1.1 * w.z + 2.1 * uTime);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uFogNear, uFogFar, uAmp, uFlash;
      uniform vec3 uSun, uShallow, uDeep, uSky, uFog, uZenith, uHorizon;
      varying vec3 vWorld;
      // Small wind-driven chop: a stack of directional waves (gradients only,
      // so the normal comes out analytically) layered over the big swell.
      vec2 chopGrad(vec2 p, float t, float amp) {
        vec2 g = vec2(0.0);
        float w = 1.0, k = 0.55, sp = 1.0;
        for (int i = 0; i < 9; i++) {
          float a = float(i) * 2.399 + 0.6;            // golden-angle spread of directions
          vec2 d = vec2(cos(a), sin(a) * 0.8 + 0.25);   // mostly down-wind
          d = normalize(d);
          float ph = dot(d, p) * k + t * sp * sqrt(9.8 * k) * 0.55 + float(i) * 1.7;
          // sharpened crests: derivative of exp(sin) style wave
          float s = sin(ph), c = cos(ph);
          float e = exp(s - 1.0);
          g += d * (w * k * c * e);
          w *= 0.72; k *= 1.42; sp *= 1.03;
        }
        return g * amp;
      }
      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
      }
      vec3 skyAt(vec3 r) {
        float h = clamp(r.y, 0.0, 1.0);
        return mix(uHorizon, uZenith, pow(h, 0.5));
      }
      void main() {
        vec3 geoN = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (geoN.y < 0.0) geoN = -geoN;
        float dist = length(cameraPosition - vWorld);
        // fade fine detail with distance so it doesn't shimmer/alias at the horizon
        float detail = 1.0 - smoothstep(60.0, 520.0, dist);
        vec3 v0 = normalize(cameraPosition - vWorld);
        // grazing views get calmer normals, otherwise fresnel turns into white speckle
        float graze = smoothstep(0.03, 0.35, v0.y);
        float chop = (0.10 + 0.07 * uAmp) * (0.25 + 0.75 * detail) * (0.35 + 0.65 * graze);
        vec2 g = chopGrad(vWorld.xz, uTime, chop);
        // extra fine ripples close to the camera for the glitter
        vec2 q = vWorld.xz * 2.6 + vec2(uTime * 0.9, uTime * 0.6);
        g += 0.025 * detail * graze * vec2(cos(q.x + 1.7 * sin(q.y * 0.7)), cos(q.y * 1.3 + 1.3 * sin(q.x * 0.6)));
        vec3 n = normalize(geoN + vec3(-g.x, 0.0, -g.y));

        vec3 v = normalize(cameraPosition - vWorld);
        vec3 L = normalize(uSun);
        float cosV = max(dot(n, v), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);

        // body colour: deep ocean blue, lighter towards the near shallows
        float depthMix = smoothstep(-40.0, -300.0, vWorld.z);
        vec3 deep = uDeep * 0.62;
        vec3 body = mix(mix(uShallow, uDeep, 0.55), deep, 0.35 + 0.65 * depthMix);
        float diff = 0.55 + 0.45 * max(dot(n, L), 0.0);
        body *= diff;
        // sub-surface glow: light passing through the thin tops of waves
        float swell = clamp(vWorld.y / max(uAmp, 0.4) * 0.5 + 0.5, 0.0, 1.0);
        float sss = pow(max(dot(v, -L + n * 0.6), 0.0), 3.0) * swell + swell * swell * 0.35;
        body += uShallow * 0.55 * sss;

        // sky reflection
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 refl = skyAt(r);
        vec3 col = mix(body, refl, fres * 0.72) * uLight;

        // sun: tight highlight + sparkling glitter from the chop
        float rs = max(dot(r, L), 0.0);
        float glint = pow(rs, 1400.0) * 9.0 + pow(rs, 180.0) * 1.1;
        float tw = smoothstep(0.55, 1.0, vnoise(vWorld.xz * 3.0 + uTime * 2.0));
        glint += pow(rs, 90.0) * tw * detail * 1.0;
        col += vec3(1.0, 0.96, 0.86) * glint * uLight * smoothstep(-0.05, 0.15, L.y);

        // whitecaps: patchy foam on the crests, more in rough weather
        float crest = smoothstep(0.45, 1.0, vWorld.y / max(uAmp, 0.5));
        float fn = vnoise(vWorld.xz * 0.35 + vec2(uTime * 0.15, 0.0)) * 0.6 + vnoise(vWorld.xz * 1.4 - uTime * 0.2) * 0.4;
        float foam = smoothstep(0.80 - 0.18 * crest - 0.07 * (uAmp - 1.0), 0.97, fn) * (0.15 + crest);
        foam += smoothstep(0.85, 1.2, length(g) * 1.4) * 0.08 * detail * uAmp;
        foam = clamp(foam * (0.35 + 0.35 * uAmp), 0.0, 0.85);
        col = mix(col, vec3(0.93, 0.97, 1.0) * max(uLight, 0.45), foam);

        col += vec3(0.8, 0.85, 1.0) * uFlash * 0.4;
        float alpha = mix(0.82, 0.97, fres) + foam * 0.2;
        float f = smoothstep(uFogNear, uFogFar, dist);
        col = mix(col, uFog, f);
        alpha = clamp(mix(alpha, 1.0, f), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- per-chunk terrain: sea bed, cutaway glass, soil section ----------
let floorMat, wallMat, soilMat;
function materials() {
  if (floorMat) return;
  floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime, uLight: U.uLight, uFlash: U.uFlash,
      uSand: { value: new THREE.Color('#e8cf95') },
      uSandDark: { value: new THREE.Color('#bfa064') },
      uTint: { value: new THREE.Color('#2a83c2') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uFlash; uniform vec3 uSand, uSandDark, uTint;
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec2 p = vWorld.xz;
        float grain = 0.5 + 0.5 * sin(p.x * 0.8 + sin(p.y * 0.6) * 2.0) * sin(p.y * 0.7 + sin(p.x * 0.5) * 2.0);
        vec3 col = mix(uSandDark, uSand, grain);
        float c = pow(1.0 - abs(sin(p.x * 0.55 + sin(p.y * 0.45 + uTime * 0.9) * 1.4)
                       * sin(p.y * 0.6 + sin(p.x * 0.4 - uTime * 0.7) * 1.4)), 7.0);
        col += vec3(0.75, 1.0, 1.0) * c * 0.45 * uLight;
        float light = 0.55 + 0.45 * max(dot(vN, normalize(vec3(-0.3, 1.0, 0.4))), 0.0);
        col *= light;
        float dist = length(cameraPosition - vWorld);
        col = mix(col, uTint, 0.38 + 0.5 * smoothstep(60.0, 400.0, dist));
        col = mix(col, vec3(0.02, 0.1, 0.25), smoothstep(-14.0, -48.0, vWorld.y) * 0.8);
        col *= uLight;
        col += uFlash * 0.15;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  wallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: U.uTime, uAmp: U.uAmp, uLight: U.uLight,
      uTop: { value: new THREE.Color('#239fca') },
      uDeep: { value: new THREE.Color('#05306e') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      ${WAVE_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float top = step(0.99, uv.y);
        w.y += top * (waveH(w.xz, uTime) + 0.06 * uAmp * sin(1.3 * w.x + 2.7 * uTime) * sin(1.1 * w.z + 2.1 * uTime));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uAmp;
      uniform vec3 uTop, uDeep;
      varying vec3 vWorld;
      void main() {
        float t = clamp((vWorld.y + 22.0) / 22.0, 0.0, 1.0);
        float abyss = smoothstep(-16.0, -44.0, vWorld.y);
        vec3 col = mix(uDeep, uTop, pow(t, 0.8));
        col = mix(col, vec3(0.01, 0.07, 0.2), abyss);
        float ray = pow(max(0.0, sin(vWorld.x * 0.11 + sin(vWorld.x * 0.023 + uTime * 0.25) * 2.5)), 10.0);
        col += vec3(0.6, 0.95, 1.0) * ray * t * t * 0.35;
        col *= uLight;
        float alpha = mix(0.62, 0.30, t);
        alpha = mix(alpha, 0.88, abyss);
        float edge = smoothstep(-0.9, -0.05, vWorld.y - 0.6 * uAmp * sin(0.08 * vWorld.x + 0.7 * uTime));
        col = mix(col, vec3(0.85, 1.0, 1.0) * max(uLight, 0.4), edge * 0.5);
        alpha = max(alpha, edge * 0.45);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  soilMat = new THREE.ShaderMaterial({
    uniforms: { uLight: U.uLight },
    vertexShader: /* glsl */ `attribute float aTop; varying vec3 vW; varying float vTop;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; vTop=aTop; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform float uLight;
      varying vec3 vW; varying float vTop;
      void main(){
        float t = clamp(1.0 - (vTop - vW.y) / 9.0, 0.0, 1.0);
        vec3 col = mix(vec3(0.16,0.12,0.10), vec3(0.62,0.48,0.30), pow(t, 1.5));
        float band = step(0.5, fract(vW.y * 0.6 + sin(vW.x * 0.15) * 0.4));
        col *= 0.88 + 0.12 * band;
        float pebble = step(0.93, fract(sin(floor(vW.x * 1.3) * 12.9 + floor(vW.y * 1.3) * 78.2) * 43758.5));
        col = mix(col, col * 1.5, pebble * t);
        col *= mix(0.5, 1.0, uLight);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildTerrainChunk(x0) {
  materials();
  const group = new THREE.Group();
  const cx = x0 + CHUNK / 2;

  const geo = new THREE.PlaneGeometry(CHUNK, FRONT_Z - BACK_Z, 60, 80);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, (FRONT_Z + BACK_Z) / 2);
  const p = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const e = 0.8;
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, seafloorHeight(x, z));
    // Analytic normals so neighbouring chunks shade seamlessly.
    const dx = seafloorHeight(x + e, z) - seafloorHeight(x - e, z);
    const dz = seafloorHeight(x, z + e) - seafloorHeight(x, z - e);
    n.set(-dx, 2 * e, -dz).normalize();
    nrm.setXYZ(i, n.x, n.y, n.z);
  }
  group.add(new THREE.Mesh(geo, floorMat));

  const wgeo = new THREE.PlaneGeometry(CHUNK, 1, 80, 1);
  wgeo.translate(cx, 0, FRONT_Z);
  const wp = wgeo.attributes.position, wuv = wgeo.attributes.uv;
  for (let i = 0; i < wp.count; i++) wp.setY(i, wuv.getY(i) > 0.5 ? 0 : seafloorHeight(wp.getX(i), FRONT_Z) - 0.4);
  const wall = new THREE.Mesh(wgeo, wallMat);
  wall.renderOrder = 3;
  group.add(wall);

  const sgeo = new THREE.PlaneGeometry(CHUNK, 1, 80, 1);
  sgeo.translate(cx, 0, FRONT_Z + 0.01);
  const sp = sgeo.attributes.position, suv = sgeo.attributes.uv;
  const tops = new Float32Array(sp.count);
  for (let i = 0; i < sp.count; i++) {
    const top = seafloorHeight(sp.getX(i), FRONT_Z);
    tops[i] = top;
    sp.setY(i, suv.getY(i) > 0.5 ? top : -110);
  }
  sgeo.setAttribute('aTop', new THREE.BufferAttribute(tops, 1));
  group.add(new THREE.Mesh(sgeo, soilMat));
  return group;
}

// ---------- particles ----------
function particlePool(max, vertex, fragment, extraUniforms = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3);
  const life = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: extraUniforms, vertexShader: vertex, fragmentShader: fragment });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { geo, pos, life, points, vel: new Float32Array(max * 3), head: 0, max };
}

// Foam particles that trail behind the ship.
export function createWake(max = 600) {
  const P = particlePool(max, /* glsl */ `
      attribute float aLife; varying float vL;
      void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_PointSize = (2.0 + 5.0 * (1.0 - aLife)) * 260.0 / -mv.z; gl_Position = projectionMatrix * mv; }`, /* glsl */ `
      uniform float uLight; varying float vL;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5 || vL <= 0.0) discard;
        gl_FragColor = vec4(vec3(max(uLight, 0.45)), (1.0 - d * 2.0) * vL * 0.75); }`, { uLight: U.uLight });
  return {
    points: P.points,
    spawn(x, y, z, vx, vz) {
      const i = P.head; P.head = (P.head + 1) % max;
      P.pos.set([x, y, z], i * 3); P.vel[i * 3] = vx; P.vel[i * 3 + 2] = vz; P.life[i] = 1;
    },
    update(dt, t) {
      for (let i = 0; i < max; i++) {
        if (P.life[i] <= 0) continue;
        P.life[i] -= dt * 0.45;
        P.pos[i * 3] += P.vel[i * 3] * dt;
        P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
        P.pos[i * 3 + 1] = waveHeight(P.pos[i * 3], P.pos[i * 3 + 2], t) + 0.15;
      }
      P.geo.attributes.position.needsUpdate = true;
      P.geo.attributes.aLife.needsUpdate = true;
    },
  };
}

// Engine smoke from the funnel when the ship breaks down.
export function createSmoke(max = 220) {
  const P = particlePool(max, /* glsl */ `
      attribute float aLife; varying float vL;
      void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_PointSize = (6.0 + 22.0 * (1.0 - aLife)) * 260.0 / -mv.z; gl_Position = projectionMatrix * mv; }`, /* glsl */ `
      varying float vL;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5 || vL <= 0.0) discard;
        gl_FragColor = vec4(vec3(0.25 + 0.3 * (1.0 - vL)), (1.0 - d * 2.0) * vL * 0.6); }`);
  return {
    points: P.points,
    spawn(x, y, z) {
      const i = P.head; P.head = (P.head + 1) % max;
      P.pos.set([x, y, z], i * 3);
      P.vel.set([(Math.random() - 0.5) * 1.5 - 1.5, 2.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5], i * 3);
      P.life[i] = 1;
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        if (P.life[i] <= 0) continue;
        P.life[i] -= dt * 0.35;
        for (let k = 0; k < 3; k++) P.pos[i * 3 + k] += P.vel[i * 3 + k] * dt;
      }
      P.geo.attributes.position.needsUpdate = true;
      P.geo.attributes.aLife.needsUpdate = true;
    },
  };
}
