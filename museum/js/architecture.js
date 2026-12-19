/* ==========================================================================
   V6 · 제1관 《Frame》 — architecture
   ——————————————————————————————————————————————————————————————————————————
   A single wing, designed as three nested frames around one work:

   0  WATER COURT     z 10.2 … 20.4   shallow basin 7.2 × 8.4 m, a 1.8 m bridge
                     at ±0 level, six 160 mm steel columns standing in the
                     water, a low 9.6 × 9.54 m canopy (soffit 2.70 m) of brushed
                     aluminium on a 1.2 m module, horizon walls 1.0 m high.
   1  FRAMING GALLERY  z 3.0 … 10.2   a 4.8 × 7.2 × 3.6 m fritted-glass box.
                     Steel T-mullions on 0.6 m; two cross screens with 2.4 × 2.7 m
                     openings; two layered frit blades each side in open light
                     wells; still-water rills along the walkway; linear skylight.
   2  FRAME GALLERY   x −3.6…3.6, z −4.8…2.4, h 5.40 m.  Lined limestone walls
                     with 20 mm corner / 25 mm base / 30 mm head shadow gaps;
                     a floating 2.4 × 3.394 m (1:√2) limestone tablet on the
                     north wall; the work 1.20 × 0.90 m at centre y 2.00 m on an
                     anodised tray, 64 mm proud of the wall; 4.8 × 3.0 m louvered
                     skylight (16 blades) + 3.0 × 0.3 m grazing slot; bench
                     2.4 × 0.46 × 0.44 m; closed bronze portal to Wing II in the
                     east wall with a 12 mm seam of light.
   ——————————————————————————————————————————————————————————————————————————
   Coordinates: metres · floor y = 0 · north = −Z · east = +X · module M = 1.2 m
   Z-FIGHT POLICY: coplanar same-facing faces never overlap — every attachment
   is offset ≥ 3 mm, every abutting member differs in transverse depth, walls
   float 25 mm over the floor and 30 mm under the ceiling, corners keep 20 mm.
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";
import {
  createTextures, createMaterials, makeLabelTexture, makeWallTextTexture,
  makeEntrySignTexture, makePortalPlateTexture, mulberry32, smoothstep,
} from "./textures.js";

const PI = Math.PI;

/* --------------------------------------------------------------- constants */

export const EYE = 1.58;
export const WATER_Y = -0.04;

export const GAL = { x0: -3.6, x1: 3.6, z0: -4.8, z1: 2.4, h: 5.4, t: 0.6 };
export const COR = { x0: -2.4, x1: 2.4, z0: 3.0, z1: 10.2, h: 3.6 };
export const COURT = { x0: -5.1, x1: 5.1, z0: 10.2, z1: 20.4 };
export const BASIN = { x0: -3.6, x1: 3.6, z0: 10.2, z1: 18.6 };
export const BRIDGE = { x0: -0.9, x1: 0.9, z0: 10.2, z1: 18.6, y0: -0.2 };
export const CANOPY = { x0: -4.8, x1: 4.8, z0: 10.26, z1: 19.8, yb: 2.70, yt: 3.0 };
export const TABLET = { x0: -1.2, x1: 1.2, y0: 0.303, y1: 3.697, z0: -4.775, z1: -4.695 };

export const WORK_POS = new THREE.Vector3(0, 2.0, -4.651);   // centre of the art plane
export const WORK_SIZE = { w: 1.2, h: 0.9 };                  // 120 × 90 cm, actual size
export const WORK_VIEW = { x: 0, z: -2.50 };                  // 2.15 m in front of the work

/* ------------------------------------------------------------------- views */

export const VIEWS = {
  start:    { pos: [0, EYE, 19.45], yaw: 0.0, pitch: 0.075 },
  court:    { pos: [0, EYE, 19.30], yaw: 0.0, pitch: 0.085 },
  bridge:   { pos: [0, EYE, 15.30], yaw: 0.0, pitch: 0.105 },
  reflect:  { pos: [0.55, EYE, 17.2], yaw: -0.16, pitch: 0.02 },
  facade:   { pos: [0.45, EYE, 15.4], yaw: -0.32, pitch: 0.17 },
  corridor: { pos: [0, EYE, 9.55], yaw: 0.0, pitch: 0.035 },
  screens:  { pos: [0, EYE, 9.0], yaw: 0.0, pitch: 0.045 },
  side:     { pos: [-1.05, EYE, 8.85], yaw: 0.92, pitch: 0.03 },
  portal:   { pos: [0, EYE, 4.25], yaw: 0.0, pitch: 0.06 },
  room:     { pos: [0, EYE, 2.75], yaw: 0.0, pitch: 0.115 },
  work:     { pos: [WORK_VIEW.x, EYE, WORK_VIEW.z], yaw: 0.0, pitch: 0.193 },
  detail:   { pos: [1.50, EYE, -2.40], yaw: 0.245, pitch: 0.085 },
  bench:    { pos: [0.74, EYE, 2.16], yaw: 0.10, pitch: -0.095 },
  corner:   { pos: [-1.85, EYE, 0.35], yaw: -0.60, pitch: 0.09 },
  rill:     { pos: [1.15, EYE, 8.6], yaw: 0.55, pitch: -0.11 },
  ceiling:  { pos: [0.3, EYE, 0.9], yaw: 0.12, pitch: 0.62 },
  portal2:  { pos: [-0.20, EYE, -1.60], yaw: -1.326, pitch: 0.035 },
  portal2b: { pos: [1.0, EYE, -0.3], yaw: -1.40, pitch: 0.05 },
  east:     { pos: [-1.6, EYE, -2.4], yaw: -1.35, pitch: 0.05 },
  lookback: { pos: [0, EYE, -3.9], yaw: PI, pitch: 0.10 },
};

/* ------------------------------------------------------------- navigation */

export const NAV_RECTS = [
  { id: "landing", x0: -4.8, x1: 4.8, z0: 18.6, z1: 20.4 },
  { id: "bridge", x0: -0.9, x1: 0.9, z0: 10.2, z1: 18.6 },
  { id: "corridor", x0: -1.8, x1: 1.8, z0: 3.0, z1: 10.2 },
  { id: "portal", x0: -1.2, x1: 1.2, z0: 2.4, z1: 3.0 },
  { id: "gallery", x0: -3.6, x1: 3.6, z0: -4.8, z1: 2.4 },
];
export const NAV_BLOCKS = [
  [-1.28, 1.28, -1.17, -0.63],         // bench
  [1.17, 2.4, 5.37, 5.43], [-2.4, -1.17, 5.37, 5.43],     // screen z=5.4
  [1.17, 2.4, 7.77, 7.83], [-2.4, -1.17, 7.77, 7.83],     // screen z=7.8
];

export function navQuery(x, z) {
  let inside = false;
  for (let i = 0; i < NAV_RECTS.length; i++) {
    const r = NAV_RECTS[i];
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { inside = true; break; }
  }
  if (!inside) return { ok: false, zone: null };
  for (let i = 0; i < NAV_BLOCKS.length; i++) {
    const b = NAV_BLOCKS[i];
    if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return { ok: false, zone: null };
  }
  return { ok: true, zone: zoneOf(x, z) };
}

export function zoneOf(x, z) {
  if (z > 18.6) return "court";
  if (z > 10.2) return "bridge";
  if (z > 3.0) return "framing";
  if (x > 2.25 && z > -4.05 && z < -1.25) return "portal2";
  return "frame";
}

/* ------------------------------------------------------------- utilities */

function worldUV(geo, cx, cy, cz, tile) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
      let u, v;
      if (f < 2) { u = z; v = y; }
      else if (f < 4) { u = x; v = z; }
      else { u = x; v = y; }
      uv.setXY(i, u / tile, v / tile);
    }
  }
  uv.needsUpdate = true;
}

function worldUVPlane(geo, cx, cz, tile, axis, sign = 1) {
  // horizontal plane: axis 'x' → u = x/tile, v = z/tile ; 'z' → u = z/tile, v = x/tile
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getY(i) * sign + cz;
    if (axis === "x") uv.setXY(i, x / tile, z / tile);
    else uv.setXY(i, z / tile, x / tile);
  }
  uv.needsUpdate = true;
}

function subtractRect(r, h) {
  const ix0 = Math.max(r.x0, h.x0), ix1 = Math.min(r.x1, h.x1);
  const iz0 = Math.max(r.z0, h.z0), iz1 = Math.min(r.z1, h.z1);
  if (ix1 <= ix0 + 1e-5 || iz1 <= iz0 + 1e-5) return [r];
  const out = [];
  if (h.x0 > r.x0 + 1e-5) out.push({ x0: r.x0, x1: Math.min(h.x0, r.x1), z0: r.z0, z1: r.z1 });
  if (h.x1 < r.x1 - 1e-5) out.push({ x0: Math.max(h.x1, r.x0), x1: r.x1, z0: r.z0, z1: r.z1 });
  if (h.z0 > r.z0 + 1e-5) out.push({ x0: ix0, x1: ix1, z0: r.z0, z1: Math.min(h.z0, r.z1) });
  if (h.z1 < r.z1 - 1e-5) out.push({ x0: ix0, x1: ix1, z0: Math.max(h.z1, r.z0), z1: r.z1 });
  return out.filter((q) => q.x1 - q.x0 > 1e-4 && q.z1 - q.z0 > 1e-4);
}

/* ------------------------------------------------------------ glow shaders */

function glowRectMaterial(color, opacity, softX, softY, power = 1.4) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity },
      uSoft: { value: new THREE.Vector2(softX, softY) }, uPower: { value: power },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform vec2 uSoft; uniform float uPower; varying vec2 vUv;
      void main(){
        vec2 e = min(vUv, 1.0 - vUv) / max(uSoft, vec2(1e-4));
        float f = pow(clamp(e.x, 0.0, 1.0), uPower) * pow(clamp(e.y, 0.0, 1.0), uPower);
        gl_FragColor = vec4(uColor * f * uOpacity, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

function glowSpotMaterial(color, opacity, power = 1.8) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uPower: { value: power } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uPower; varying vec2 vUv;
      void main(){
        vec2 d = (vUv - 0.5) * 2.0; float r = length(d);
        float f = pow(clamp(1.0 - r, 0.0, 1.0), uPower);
        gl_FragColor = vec4(uColor * f * uOpacity, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

function waterMaterial(rtTexture, textureMatrix) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rtTexture }, uTextureMatrix: { value: textureMatrix },
      uTime: { value: 0 }, uCamPos: { value: new THREE.Vector3() },
      uDeep: { value: new THREE.Color(0.012, 0.014, 0.016) },
      uStrength: { value: 0.93 },
    },
    vertexShader: `
      uniform mat4 uTextureMatrix; varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz; vUv4 = uTextureMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep; uniform vec3 uCamPos; uniform float uStrength;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec2 uv = vUv4.xy / vUv4.w;
        float r1 = sin(vWorld.z * 2.6 + uTime * 0.30) * 0.55 + sin(vWorld.x * 1.9 - uTime * 0.22 + vWorld.z * 0.8) * 0.45;
        float r2 = sin(vWorld.x * 3.1 - uTime * 0.26) * 0.5 + sin(vWorld.z * 3.6 + uTime * 0.19) * 0.5;
        uv += vec2(r1, r2) * 0.00048;
        vec3 refl = texture2D(tDiffuse, uv).rgb;
        vec3 V = normalize(uCamPos - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.2);
        float k = clamp(0.46 + 0.50 * fres, 0.0, 0.97) * uStrength;
        vec3 col = mix(uDeep, refl, k);
        col += vec3(0.010, 0.012, 0.013) * (0.5 + 0.5 * r1);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.FrontSide,
  });
}

function floorReflectionMaterial(rtTexture, textureMatrix) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rtTexture }, uTextureMatrix: { value: textureMatrix },
      uCamPos: { value: new THREE.Vector3() }, uStrength: { value: 0.17 },
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform mat4 uTextureMatrix; varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz; vUv4 = uTextureMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec3 uCamPos; uniform float uStrength; uniform float uTime;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec2 uv = vUv4.xy / vUv4.w;
        // honed stone: reflection is a touch soft and broken (3 taps)
        vec3 refl = texture2D(tDiffuse, uv).rgb * 0.5
                  + texture2D(tDiffuse, uv + vec2(0.0, 0.0028)).rgb * 0.25
                  + texture2D(tDiffuse, uv - vec2(0.0, 0.0028)).rgb * 0.25;
        vec3 V = normalize(uCamPos - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.6);
        float k = uStrength * (0.25 + 0.75 * fres);
        gl_FragColor = vec4(refl * k, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true,
  });
}

function skyMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(0.090, 0.210, 0.470) },
      uMid: { value: new THREE.Color(0.300, 0.470, 0.720) },
      uHorizon: { value: new THREE.Color(0.720, 0.790, 0.860) },
      uSunCol: { value: new THREE.Color(1.0, 0.88, 0.70) },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){ vDir = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon, uSunCol, uSunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -1.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.20, h));
        col = mix(col, uTop, smoothstep(0.14, 0.80, h));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sd, 280.0) * 1.6 + pow(sd, 14.0) * 0.36 + pow(sd, 3.0) * 0.12);
        col = mix(col, vec3(0.60, 0.66, 0.72), smoothstep(0.0, -0.10, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
}

/* ==========================================================================
   buildMuseum
   ========================================================================== */

export function buildMuseum({ scene, renderer, images }) {
  const T = createTextures(renderer);
  const M = createMaterials(renderer, T);
  // material → world tile size (metres per texture repeat)
  M.wall.userData = { tile: 2.4 };
  M.plaster.userData = { tile: 2.4 };
  M.floor.userData = { tile: 2.4 };
  M.paving.userData = { tile: 2.4 };
  M.granite.userData = { tile: 1.2 };
  M.basalt.userData = { tile: 1.2 };
  M.white.userData = { tile: 2.4 };
  M.roof.userData = { tile: 2.4 };
  M.alum.userData = { tile: 2.4 };
  M.steel.userData = { tile: 2.4 };

  const root = new THREE.Group(); root.name = "wing1";
  scene.add(root);
  let floorOverlay = null;
  const G = {
    shell: new THREE.Group(), lining: new THREE.Group(), floor: new THREE.Group(),
    glass: new THREE.Group(), frame: new THREE.Group(), props: new THREE.Group(),
    decal: new THREE.Group(), water: new THREE.Group(), sky: new THREE.Group(),
  };
  Object.values(G).forEach((g) => root.add(g));
  G.decal.name = "decals";

  /* ----------------------------------------------------------- primitives */

  function box(parent, x0, x1, y0, y1, z0, z1, mat, o = {}) {
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const tile = o.tile || (mat.userData && mat.userData.tile);
    if (tile) worldUV(geo, cx, cy, cz, tile);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, cy, cz);
    if (o.cast) m.castShadow = true;
    if (o.recv) m.receiveShadow = true;
    if (o.name) m.name = o.name;
    parent.add(m);
    return m;
  }

  function slabXZ(parent, x0, x1, y0, y1, z0, z1, holes, mat, o = {}) {
    let rects = [{ x0, x1, z0, z1 }];
    for (const h of holes || []) {
      const next = [];
      for (const r of rects) next.push(...subtractRect(r, h));
      rects = next;
    }
    return rects.map((r) => box(parent, r.x0, r.x1, y0, y1, r.z0, r.z1, mat, o));
  }

  function wallZ(parent, x0, x1, y0, y1, z0, z1, mat, opening, o = {}) {
    if (!opening) return [box(parent, x0, x1, y0, y1, z0, z1, mat, o)];
    const out = [];
    const { a0, a1, top } = opening;
    if (a0 > x0 + 1e-4) out.push(box(parent, x0, Math.min(a0, x1), y0, y1, z0, z1, mat, o));
    if (a1 < x1 - 1e-4) out.push(box(parent, Math.max(a1, x0), x1, y0, y1, z0, z1, mat, o));
    if (top < y1 - 1e-4) out.push(box(parent, Math.max(a0, x0), Math.min(a1, x1), top, y1, z0, z1, mat, o));
    return out;
  }

  function wallX(parent, x0, x1, y0, y1, z0, z1, mat, opening, o = {}) {
    if (!opening) return [box(parent, x0, x1, y0, y1, z0, z1, mat, o)];
    const out = [];
    const { a0, a1, top } = opening;
    if (a0 > z0 + 1e-4) out.push(box(parent, x0, x1, y0, y1, z0, Math.min(a0, z1), mat, o));
    if (a1 < z1 - 1e-4) out.push(box(parent, x0, x1, y0, y1, Math.max(a1, z0), z1, mat, o));
    if (top < y1 - 1e-4) out.push(box(parent, x0, x1, top, y1, Math.max(a0, z0), Math.min(a1, z1), mat, o));
    return out;
  }

  function instances(parent, mat, rects, o = {}) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const im = new THREE.InstancedMesh(geo, mat, rects.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    rects.forEach((r, i) => {
      s.set(r[1] - r[0], r[3] - r[2], r[5] - r[4]);
      p.set((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, (r[4] + r[5]) / 2);
      mtx.compose(p, q, s);
      im.setMatrixAt(i, mtx);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = !!o.cast; im.receiveShadow = !!o.recv;
    im.name = o.name || "inst";
    parent.add(im);
    return im;
  }

  // plane helper: plane in XY at given z (faces +Z), or XZ horizontal (faces up/down)
  function planeXY(parent, x0, x1, y0, y1, z, mat, o = {}) {
    const w = x1 - x0, h = y1 - y0;
    const geo = new THREE.PlaneGeometry(w, h);
    if (o.tile) worldUVPlane2(geo, (x0 + x1) / 2, (y0 + y1) / 2, z, o.tile);
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    if (o.rotY) m.rotation.y = o.rotY;
    if (o.order != null) m.renderOrder = o.order;
    if (o.name) m.name = o.name;
    parent.add(m);
    return m;
  }
  function worldUVPlane2(geo, cx, cy, cz, tile) {
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + cx) / tile, (pos.getY(i) + cy) / tile);
    }
    uv.needsUpdate = true;
  }
  function planeH(parent, x0, x1, z0, z1, y, mat, o = {}) {
    // horizontal plane; faces up when up=true, down otherwise
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d);
    if (o.tile) worldUVPlane(geo, (x0 + x1) / 2, (z0 + z1) / 2, o.tile, "x", o.up ? -1 : 1);
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.rotation.x = o.up ? -PI / 2 : PI / 2;
    if (o.order != null) m.renderOrder = o.order;
    if (o.name) m.name = o.name;
    parent.add(m);
    return m;
  }

  /* ======================================================================
     1. GALLERY 《Frame》 — lining, body, ceiling, floor
     ====================================================================== */

  const G0 = GAL; // x ±3.6, z −4.8..2.4, h 5.4, wall 0.6
  const BODY_T = 0.56;                 // body wall thickness (lining 0.04 + body 0.56 = 0.60)
  const LIN_T = 0.04;
  const LIN_Y0 = 0.025;                // 25 mm base shadow gap
  const LIN_Y1 = 5.37;                 // 30 mm head shadow gap
  const BODY_Y0 = -0.35;
  const PORTAL = { a0: -1.2, a1: 1.2, top: 3.0 };
  const DOOR2 = { a0: -3.6, a1: -1.8, top: 3.0 };

  // ---- structural body (also exterior stone faces) ----
  const bodyO = { cast: true, recv: true, name: "body" };
  // north body: z −5.4..−4.84
  box(G.shell, -4.2, 4.2, BODY_Y0, LIN_Y1, -5.4, -4.84, M.wall, bodyO);
  // east body: x 3.64..4.2, z −4.84..2.44 with door
  wallX(G.shell, 3.64, 4.2, BODY_Y0, LIN_Y1, -4.84, 2.44, M.wall, DOOR2, bodyO);
  // west body
  box(G.shell, -4.2, -3.64, BODY_Y0, LIN_Y1, -4.84, 2.44, M.wall, bodyO);
  // south body: z 2.44..3.0 with portal
  wallZ(G.shell, -4.2, 4.2, BODY_Y0, LIN_Y1, 2.44, 3.0, M.wall, PORTAL, bodyO);

  // ---- interior lining (inner faces at x ±3.6, z −4.8 / 2.4) ----
  const linO = { recv: true, cast: true, name: "lining" };
  // north lining: z −4.84..−4.8, full width through corners
  box(G.lining, -3.62, 3.62, LIN_Y0, LIN_Y1, -4.84, -4.8, M.wall, linO);
  // east lining: x 3.6..3.64, z −4.78..2.38 (20 mm gaps to N/S linings)
  wallX(G.lining, 3.6, 3.64, LIN_Y0, LIN_Y1, -4.78, 2.38, M.wall, DOOR2, linO);
  // west lining
  box(G.lining, -3.64, -3.6, LIN_Y0, LIN_Y1, -4.78, 2.38, M.wall, linO);
  // south lining: z 2.4..2.44 with portal
  wallZ(G.lining, -3.62, 3.62, LIN_Y0, LIN_Y1, 2.4, 2.44, M.wall, PORTAL, linO);

  // ---- base shadow-gap trims (dark stainless, 20 mm behind lining face) ----
  const trimO = { name: "trim" };
  const trY0 = 0.0, trY1 = 0.027, trD = 0.014;
  // dark stainless strips set 20 mm behind the lining faces (visible in the 25 mm base gap)
  box(G.lining, -3.6, 3.6, trY0, trY1, -4.838, -4.838 + trD, M.trim, trimO);
  box(G.lining, 3.638, 3.638 + trD, trY0, trY1, -4.8, -3.605, M.trim, trimO);
  box(G.lining, 3.638, 3.638 + trD, trY0, trY1, -1.795, 2.4, M.trim, trimO);
  box(G.lining, -3.638 - trD, -3.638, trY0, trY1, -4.8, 2.4, M.trim, trimO);
  box(G.lining, -3.6, -1.205, trY0, trY1, 2.438, 2.438 + trD, M.trim, trimO);
  box(G.lining, 1.205, 3.6, trY0, trY1, 2.438, 2.438 + trD, M.trim, trimO);

  // ---- head shadow-gap trims (dark, 22 mm behind lining face) ----
  const hd = 0.04;
  box(G.lining, -3.6, 3.6, 5.36, 5.404, -4.82, -4.82 + hd, M.trimDark, trimO);
  box(G.lining, 3.62, 3.62 + hd, 5.36, 5.404, -4.8, 2.4, M.trimDark, trimO);
  box(G.lining, -3.62 - hd, -3.62, 5.36, 5.404, -4.8, 2.4, M.trimDark, trimO);
  box(G.lining, -3.60, -1.22, 5.36, 5.39, 2.42 - hd, 2.42, M.trimDark, trimO);
  box(G.lining, 1.22, 3.60, 5.36, 5.39, 2.42 - hd, 2.42, M.trimDark, trimO);

  // ---- portal steel reveal (south wall opening, 0.6 m deep) ----
  box(G.frame, -1.2, -1.18, 0.0, 2.98, 2.4, 3.0, M.steelFlat, { cast: true });
  box(G.frame, 1.18, 1.2, 0.0, 2.98, 2.4, 3.0, M.steelFlat, { cast: true });
  box(G.frame, -1.18, 1.18, 2.98, 3.0, 2.4, 3.0, M.steelFlat, { cast: true });

  // ---- gallery floor (extends under lining to the body faces) ----
  box(G.floor, -3.64, 3.64, -0.3, 0, -4.84, 2.44, M.floor, { recv: true, name: "floor" });
  // portal floor (through the wall)
  box(G.floor, -1.2, 1.2, -0.3, 0, 2.44, 3.0, M.floor, { recv: true });

  // ---- ceiling slab (y 5.40..5.64) with 4.8×3.0 skylight + 3.0×0.3 grazing slot ----
  const SKY_A = { x0: -2.4, x1: 2.4, z0: -2.7, z1: 0.3 };
  const SKY_B = { x0: -1.5, x1: 1.5, z0: -4.56, z1: -4.26 };
  slabXZ(G.shell, -4.21, 4.21, 5.40, 5.64, -5.41, 3.01, [SKY_A, SKY_B], M.plaster, { recv: true, cast: true, name: "ceiling" });

  // roof edge fascia (aluminium knife edge around the gallery roof)
  const FAS_Y0 = 5.375, FAS_Y1 = 5.675;
  box(G.shell, -4.27, 4.27, FAS_Y0, FAS_Y1, 3.0, 3.06, M.alum, { cast: true });
  box(G.shell, -4.27, 4.27, FAS_Y0, FAS_Y1, -5.46, -5.40, M.alum, { cast: true });
  box(G.shell, 4.20, 4.26, FAS_Y0, FAS_Y1, -5.40, 3.0, M.alum, { cast: true });
  box(G.shell, -4.26, -4.20, FAS_Y0, FAS_Y1, -5.40, 3.0, M.alum, { cast: true });

  // ---- skylight A well + lantern + louvers ----
  {
    const { x0, x1, z0, z1 } = SKY_A;
    const wl = 0.07; // liner thickness
    box(G.shell, x0, x1, 5.40, 6.60, z0, z0 + wl, M.white);
    box(G.shell, x0, x1, 5.40, 6.60, z1 - wl, z1, M.white);
    box(G.shell, x0, x0 + wl, 5.40, 6.60, z0 + wl, z1 - wl, M.white);
    box(G.shell, x1 - wl, x1, 5.40, 6.60, z0 + wl, z1 - wl, M.white);
    // bright sky glass at the top of the well
    planeH(G.shell, x0 + wl, x1 - wl, z0 + wl, z1 - wl, 6.58, M.emissiveWhite, { name: "skylight-glow" });
    // exterior lantern above the roof
    const lx0 = x0 - 0.30, lx1 = x1 + 0.30, lz0 = z0 - 0.30, lz1 = z1 + 0.30, lt = 0.15, ly0 = 5.64, ly1 = 6.86;
    box(G.shell, lx0, lx1, ly0, ly1, lz0, lz0 + lt, M.white, { cast: true });
    box(G.shell, lx0, lx1, ly0, ly1, lz1 - lt, lz1, M.white, { cast: true });
    box(G.shell, lx0, lx0 + lt, ly0, ly1, lz0 + lt, lz1 - lt, M.white, { cast: true });
    box(G.shell, lx1 - lt, lx1, ly0, ly1, lz0 + lt, lz1 - lt, M.white, { cast: true });
    box(G.shell, lx0 - 0.03, lx1 + 0.03, ly1, ly1 + 0.035, lz0 - 0.03, lz0 + lt + 0.02, M.alum);
    box(G.shell, lx0 - 0.03, lx1 + 0.03, ly1, ly1 + 0.035, lz1 - lt - 0.02, lz1 + 0.03, M.alum);
    box(G.shell, lx0 - 0.03, lx0 + lt + 0.02, ly1, ly1 + 0.035, lz0 + lt + 0.02, lz1 - lt - 0.02, M.alum);
    box(G.shell, lx1 - lt - 0.02, lx1 + 0.03, ly1, ly1 + 0.035, lz0 + lt + 0.02, lz1 - lt - 0.02, M.alum);
    // 16 aluminium louver blades (0.04 × 0.14, @0.30 m) along z
    const blades = [];
    for (let i = 0; i < 16; i++) {
      const bx = -2.25 + i * 0.30;
      blades.push([bx - 0.02, bx + 0.02, 5.53, 5.67, z0 + 0.02, z1 - 0.02]);
    }
    instances(G.frame, M.alumFin, blades, { cast: true, name: "louvers" });
  }

  // ---- grazing slot B well + lantern ----
  {
    const { x0, x1, z0, z1 } = SKY_B;
    const wl = 0.035;
    box(G.shell, x0, x1, 5.40, 6.60, z0, z0 + wl, M.white);
    box(G.shell, x0, x1, 5.40, 6.60, z1 - wl, z1, M.white);
    box(G.shell, x0, x0 + wl, 5.40, 6.60, z0 + wl, z1 - wl, M.white);
    box(G.shell, x1 - wl, x1, 5.40, 6.60, z0 + wl, z1 - wl, M.white);
    planeH(G.shell, x0 + wl, x1 - wl, z0 + wl, z1 - wl, 6.57, M.emissiveWhite, { name: "slot-glow" });
    const lx0 = x0 - 0.15, lx1 = x1 + 0.15, lz0 = z0 - 0.15, lz1 = z1 + 0.15, lt = 0.10, ly0 = 5.64, ly1 = 5.98;
    box(G.shell, lx0, lx1, ly0, ly1, lz0, lz0 + lt, M.white);
    box(G.shell, lx0, lx1, ly0, ly1, lz1 - lt, lz1, M.white);
    box(G.shell, lx0, lx0 + lt, ly0, ly1, lz0 + lt, lz1 - lt, M.white);
    box(G.shell, lx1 - lt, lx1, ly0, ly1, lz0 + lt, lz1 - lt, M.white);
    box(G.shell, lx0 - 0.025, lx1 + 0.025, ly1, ly1 + 0.03, lz0 - 0.025, lz0 + lt + 0.015, M.alum);
    box(G.shell, lx0 - 0.025, lx1 + 0.025, ly1, ly1 + 0.03, lz1 - lt - 0.015, lz1 + 0.025, M.alum);
    box(G.shell, lx0 - 0.025, lx0 + lt + 0.015, ly1, ly1 + 0.03, lz0 + lt + 0.015, lz1 - lt - 0.015, M.alum);
    box(G.shell, lx1 - lt - 0.015, lx1 + 0.025, ly1, ly1 + 0.03, lz0 + lt + 0.015, lz1 - lt - 0.015, M.alum);
  }

  /* ======================================================================
     2. THE WORK — tablet, tray, art plane, label, wall text
     ====================================================================== */

  // floating tablet 2.40 × 3.394 m (1 : √2), 80 mm thick, 25 mm off the wall
  box(G.props, TABLET.x0, TABLET.x1, TABLET.y0, TABLET.y1, TABLET.z0, TABLET.z1, M.plaster, { cast: true, recv: true, name: "tablet" });
  // hidden stand-offs
  const standoffs = [];
  for (const sx of [-0.95, 0.95]) for (const sy of [0.62, 3.38]) standoffs.push([sx - 0.03, sx + 0.03, sy - 0.03, sy + 0.03, -4.8, -4.77]);
  instances(G.props, M.steelFlat, standoffs, { name: "standoffs" });

  // anodised tray (1.24 × 0.94 × 40 mm) — gives a 4 mm shadow silhouette around the work
  box(G.props, -0.62, 0.62, 1.63, 2.57, -4.695, -4.655, M.bronze, { cast: true, name: "tray" });
  // the artwork plane — EXACT 1.200 × 0.900 m (120 × 90 cm), centre y 2.00
  {
    const geo = new THREE.PlaneGeometry(WORK_SIZE.w, WORK_SIZE.h);
    const tex = new THREE.Texture(images.frame);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.35,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.10,
      color: 0xffffff,
    });
    const art = new THREE.Mesh(geo, mat);
    art.position.copy(WORK_POS);
    art.name = "work-frame";
    G.props.add(art);
  }

  // wall label (300 × 170 mm, 9 mm off the wall, to the right of the tablet)
  {
    const lab = planeXY(G.props, 1.46, 1.76, 1.365, 1.535, -4.7905, new THREE.MeshBasicMaterial({
      map: makeLabelTexture({ title: { ko: "Frame – 우리는 늘 갇혀 있다", en: "Frame – We Are Always Confined" }, medium: { ko: "혼합매체", en: "Mixed media" }, dims: { ko: "90 × 120 cm · 35.4 × 47.2 in" } }),
      transparent: true, depthWrite: false, toneMapped: true,
    }), { order: 3, name: "label" });
    lab.name = "label";
  }

  // series wall text on the west wall (1.9 × 1.9 m)
  {
    const t = makeWallTextTexture({
      sub: { ko: "우리는 늘 갇혀 있다", en: "We Are Always Confined" },
      text: {
        ko: ["", "", "틀의 실체는 보이지 않는다. 우리는 표면에 드러난 윤곽을 통해서만 그 존재를 짐작한다.", "한 화면이 크고 작은 면으로 나뉠 때마다 각 조각은 저마다의 우주가 된다.", "어디로든 갈 수 있다고 믿으면서도, 우리는 끝내 그 구획된 자리 안에서 움직인다."],
        en: ["", "", "The frame itself is never seen. We know it only through the contours it leaves on the surface.", "Each time one screen divides into planes large and small, every piece becomes a universe of its own.", "Believing we can go anywhere, we end up moving inside that divided place."],
      },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.94, toneMapped: true }));
    m.position.set(-3.5905, 2.12, 0.85);
    m.rotation.y = PI / 2;
    m.renderOrder = 3; m.name = "walltext";
    G.props.add(m);
  }

  /* ======================================================================
     3. WING II PORTAL (east wall) + plate
     ====================================================================== */
  {
    // bronze reveal lining inside the 0.6 m opening
    box(G.frame, 3.6, 4.2, 0.0, 3.0, -3.6, -3.578, M.bronze, {});
    box(G.frame, 3.6, 4.2, 0.0, 3.0, -1.822, -1.8, M.bronze, {});
    box(G.frame, 3.6, 4.2, 2.978, 3.0, -3.578, -1.822, M.bronze, {});
    // door — closed, recessed 0.54 m
    box(G.props, 4.14, 4.19, 0.0, 2.972, -3.574, -1.826, M.bronze, { name: "door2" });
    // 12 mm vertical seam of warm light + 10 mm floor seam
    box(G.props, 4.132, 4.14, 0.012, 2.960, -2.706, -2.694, M.warmSeam, { name: "door2-seam" });
    box(G.props, 3.60, 4.136, 0.008, 0.02, -2.706, -2.694, M.warmSeam, { name: "door2-seam-h" });
    // plaque beside the door (0.42 × 0.295 m)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshStandardMaterial({ map: makePortalPlateTexture(), roughness: 0.52, metalness: 0.35, envMapIntensity: 0.5 }));
    plate.position.set(3.5905, 1.52, -0.62);
    plate.rotation.y = -PI / 2;
    plate.name = "portal-plate";
    G.props.add(plate);
    // soft warm pool on the floor in front of the door
    const pool = planeH(G.decal, 2.55, 4.13, -4.05, -1.35, 0.004, glowRectMaterial(0xffc98c, 0.20, 0.42, 0.3, 1.5), { up: true, order: 2 });
    pool.name = "decal-door-pool";
    // soft warm halo around the 12 mm seam (additive, no specular hotspot)
    const halo = planeXY(G.decal, -2.70, -2.70, 0.02, 2.96, 0, glowRectMaterial(0xffc98c, 0.22, 0.5, 0.05, 1.3), { order: 2 });
    halo.geometry.dispose();
    halo.geometry = new THREE.PlaneGeometry(0.62, 2.94);
    halo.position.set(4.128, 1.48, -2.7);
    halo.rotation.y = -PI / 2;
    halo.name = "decal-door-halo";
  }

  /* ======================================================================
     4. BENCH — steel blades + honed stone slab + leather pad (2.40 m)
     ====================================================================== */
  {
    const bx0 = -1.2, bx1 = 1.2, bz0 = -1.13, bz1 = -0.67;
    box(G.props, bx0, bx1, 0.36, 0.43, bz0, bz1, M.plaster, { cast: true, recv: true, name: "bench-top" });
    box(G.props, bx0 + 0.04, bx1 - 0.04, 0.43, 0.452, -1.065, -0.735, M.leather, { cast: true, name: "bench-pad" });
    box(G.props, -0.86, 0.86, 0.345, 0.36, -1.09, -0.71, M.steelFlat, { name: "bench-frame" });
    box(G.props, -0.925, -0.875, 0.0, 0.345, -1.10, -0.70, M.steelFlat, { cast: true, name: "bench-leg" });
    box(G.props, 0.875, 0.925, 0.0, 0.345, -1.10, -0.70, M.steelFlat, { cast: true, name: "bench-leg" });
  }

  /* ======================================================================
     5. FRAMING GALLERY — glass box, rills, mullions, cross screens, blades
     ====================================================================== */
  const C0 = COR; // x ±2.4, z 3.0..10.2, h 3.6
  const GLASS_Y0 = 0.06, GLASS_Y1 = 3.54;

  // walkway floor (x ±1.8) and rill-end floor caps
  box(G.floor, -1.8, 1.8, -0.3, 0, 3.0, 10.2, M.floor, { recv: true, name: "corr-floor" });
  box(G.floor, -2.4, -1.8, -0.3, 0, 3.0, 3.3, M.floor, { recv: true });
  box(G.floor, 1.8, 2.4, -0.3, 0, 3.0, 3.3, M.floor, { recv: true });
  box(G.floor, -2.4, -1.8, -0.3, 0, 9.9, 10.2, M.floor, { recv: true });
  box(G.floor, 1.8, 2.4, -0.3, 0, 9.9, 10.2, M.floor, { recv: true });
  // rill lining (dark basalt) — water surface y = −0.04, floor of rill at −0.30
  box(G.water, -2.4, -1.8, -0.34, -0.30, 3.3, 9.9, M.basalt, { name: "rill-liner" });
  box(G.water, 1.8, 2.4, -0.34, -0.30, 3.3, 9.9, M.basalt, { name: "rill-liner" });
  // rill inner walls: walkway slab edge at x ±1.8 already stone; outer side: basalt liner under glass sill
  box(G.water, -2.42, -2.4, -0.30, 0.0, 3.3, 9.9, M.basalt, { name: "rill-liner" });
  box(G.water, 2.4, 2.42, -0.30, 0.0, 3.3, 9.9, M.basalt, { name: "rill-liner" });
  // steel water edge strips (25 mm) along the rill inner edge
  instances(G.frame, M.trim, [
    [-1.812, -1.788, -0.006, 0.004, 3.3, 9.9],
    [1.788, 1.812, -0.006, 0.004, 3.3, 9.9],
  ], { name: "rill-edge" });

  // corridor side aprons (light wells ground) x 2.4..4.3
  box(G.floor, 2.42, 4.3, -0.3, 0, 3.0, 10.2, M.paving, { recv: true });
  box(G.floor, -4.3, -2.42, -0.3, 0, 3.0, 10.2, M.paving, { recv: true });
  // apron front curb at z 10.14..10.2 for x 2.4..4.3 (retains the court edge)
  box(G.shell, 2.42, 4.3, 0.001, 0.10, 10.06, 10.2, M.granite, { cast: true });
  box(G.shell, -4.3, -2.42, 0.001, 0.10, 10.06, 10.2, M.granite, { cast: true });

  // ---- side glass walls (x = ±2.4) ----
  for (const sx of [-1, 1]) {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(7.2, GLASS_Y1 - GLASS_Y0), M.glassFrit);
    gp.position.set(sx * 2.4, (GLASS_Y0 + GLASS_Y1) / 2, 6.6);
    gp.rotation.y = sx * PI / 2;
    gp.name = "glass-side"; gp.renderOrder = 5;
    G.glass.add(gp);
  }
  // side sills / head channels
  box(G.frame, 2.36, 2.44, 0.0, 0.06, 3.0, 10.15, M.steelFlat, { cast: true });
  box(G.frame, -2.44, -2.36, 0.0, 0.06, 3.0, 10.15, M.steelFlat, { cast: true });
  box(G.frame, 2.36, 2.44, 3.54, 3.60, 3.0, 10.15, M.steelFlat, {});
  box(G.frame, -2.44, -2.36, 3.54, 3.60, 3.0, 10.15, M.steelFlat, {});
  // side mullions: primary @1.2 (z 3.0, 4.2 … 10.2) 0.10 × 0.13 ; secondary @0.6
  {
    const prim = [], sec = [];
    for (let i = 0; i < 7; i++) {
      const z = 3.0 + i * 1.2;
      prim.push([2.335, 2.465, 0.063, 3.537, z - 0.05, z + 0.05]);
      prim.push([-2.465, -2.335, 0.063, 3.537, z - 0.05, z + 0.05]);
    }
    for (let i = 0; i < 6; i++) {
      const z = 3.6 + i * 1.2;
      sec.push([2.365, 2.435, 0.066, 3.534, z - 0.0175, z + 0.0175]);
      sec.push([-2.435, -2.365, 0.066, 3.534, z - 0.0175, z + 0.0175]);
    }
    instances(G.frame, M.steelFlat, prim, { cast: true, name: "mullions-primary" });
    instances(G.frame, M.steelFlat, sec, { name: "mullions-secondary" });
  }

  // ---- south glass facade (z = 10.2) with 2.4 × 2.7 doorway ----
  {
    const g1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, GLASS_Y1 - GLASS_Y0), M.glassFrit);
    g1.position.set(-1.8, (GLASS_Y0 + GLASS_Y1) / 2, 10.2); g1.name = "glass-south"; g1.renderOrder = 5; G.glass.add(g1);
    const g2 = g1.clone(); g2.position.x = 1.8; G.glass.add(g2);
    const g3 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, GLASS_Y1 - 2.80), M.glassFrit);
    g3.position.set(0, (2.80 + GLASS_Y1) / 2, 10.2); g3.name = "glass-south"; g3.renderOrder = 5; G.glass.add(g3);
    // sills (left / right of door)
    box(G.frame, -2.44, -1.2, 0.0, 0.06, 10.16, 10.24, M.steelFlat, { cast: true });
    box(G.frame, 1.2, 2.44, 0.0, 0.06, 10.16, 10.24, M.steelFlat, { cast: true });
    // head channel
    box(G.frame, -2.44, 2.44, 3.54, 3.60, 10.16, 10.24, M.steelFlat, {});
    // vertical mullions: primaries at x = −2.4, 0, 1.2, −1.2, 2.4 (jambs 0.10 × 0.14), secondary ±1.8
    const v = [];
    for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) v.push([x - 0.05, x + 0.05, 0.06, 3.54, 10.13, 10.27]);
    instances(G.frame, M.steelFlat, v, { cast: true, name: "south-mullions" });
    instances(G.frame, M.steelFlat, [
      [-1.8175, -1.7825, 0.06, 3.54, 10.145, 10.255],
      [1.7825, 1.8175, 0.06, 3.54, 10.145, 10.255],
    ], { name: "south-mullions-2" });
    // transom bar over the door (2.70..2.80)
    box(G.frame, -1.2, 1.2, 2.70, 2.80, 10.125, 10.275, M.steelFlat, { cast: true });
  }

  // ---- cross screens at z = 5.4 and 7.8 (frit glass, 2.4 × 2.7 opening) ----
  for (const zc of [5.4, 7.8]) {
    const gl1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, GLASS_Y1 - GLASS_Y0), M.glassFrit);
    gl1.position.set(-1.8, (GLASS_Y0 + GLASS_Y1) / 2, zc); gl1.renderOrder = 6; gl1.name = "glass-screen"; G.glass.add(gl1);
    const gl2 = gl1.clone(); gl2.position.x = 1.8; G.glass.add(gl2);
    const gl3 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, GLASS_Y1 - 2.79), M.glassFrit);
    gl3.position.set(0, (2.79 + GLASS_Y1) / 2, zc); gl3.renderOrder = 6; gl3.name = "glass-screen"; G.glass.add(gl3);
    // posts, lintel, channels
    box(G.frame, -1.235, -1.165, 0.06, 2.70, zc - 0.065, zc + 0.065, M.steelFlat, { cast: true });
    box(G.frame, 1.165, 1.235, 0.06, 2.70, zc - 0.065, zc + 0.065, M.steelFlat, { cast: true });
    box(G.frame, -1.2, 1.2, 2.70, 2.79, zc - 0.08, zc + 0.08, M.steelFlat, { cast: true });
    box(G.frame, -2.36, -1.235, 0.0, 0.06, zc - 0.035, zc + 0.035, M.steelFlat, {});
    box(G.frame, 1.235, 2.36, 0.0, 0.06, zc - 0.035, zc + 0.035, M.steelFlat, {});
    box(G.frame, -2.36, 2.36, 3.54, 3.60, zc - 0.03, zc + 0.03, M.steelFlat, {});
  }

  // ---- corridor roof slab (y 3.60..3.84) with 0.6 × 6.0 linear skylight ----
  {
    const SKYC = { x0: -0.3, x1: 0.3, z0: 3.6, z1: 9.6 };
    slabXZ(G.shell, -2.55, 2.55, 3.60, 3.84, 3.0, 10.2, [SKYC], M.plaster, { recv: true, cast: true, name: "corr-ceiling" });
    // well liner
    box(G.shell, SKYC.x0, SKYC.x0 + 0.04, 3.60, 4.14, SKYC.z0, SKYC.z1, M.white);
    box(G.shell, SKYC.x1 - 0.04, SKYC.x1, 3.60, 4.14, SKYC.z0, SKYC.z1, M.white);
    box(G.shell, SKYC.x0 + 0.04, SKYC.x1 - 0.04, 3.60, 4.14, SKYC.z0, SKYC.z0 + 0.04, M.white);
    box(G.shell, SKYC.x0 + 0.04, SKYC.x1 - 0.04, 3.60, 4.14, SKYC.z1 - 0.04, SKYC.z1, M.white);
    // glowing frosted diffuser
    planeH(G.shell, SKYC.x0 + 0.04, SKYC.x1 - 0.04, SKYC.z0 + 0.04, SKYC.z1 - 0.04, 4.10, M.emissiveWhite, { name: "corr-skyglow" });
    // thin aluminium reveal frame under the slot
    box(G.frame, SKYC.x0 - 0.045, SKYC.x0 - 0.006, 3.582, 3.598, SKYC.z0 - 0.03, SKYC.z1 + 0.03, M.alumFin, {});
    box(G.frame, SKYC.x1 + 0.006, SKYC.x1 + 0.045, 3.582, 3.598, SKYC.z0 - 0.03, SKYC.z1 + 0.03, M.alumFin, {});
    box(G.frame, SKYC.x0 - 0.006, SKYC.x1 + 0.006, 3.580, 3.596, SKYC.z0 - 0.045, SKYC.z0 - 0.006, M.alumFin, {});
    box(G.frame, SKYC.x0 - 0.006, SKYC.x1 + 0.006, 3.580, 3.596, SKYC.z1 + 0.006, SKYC.z1 + 0.045, M.alumFin, {});
    // roof fascia (aluminium)
    box(G.shell, 2.55, 2.61, 3.60, 3.86, 3.0, 10.2, M.alum, { cast: true });
    box(G.shell, -2.61, -2.55, 3.60, 3.86, 3.0, 10.2, M.alum, { cast: true });
    box(G.shell, -2.61, 2.61, 3.60, 3.86, 10.2, 10.26, M.alum, { cast: true });
  }

  // ---- outer frit blades at x = ±3.3 (h 4.2) and ±4.2 (h 4.8) ----
  for (const sx of [-1, 1]) {
    const gA = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.15), M.glassFrit);
    gA.position.set(sx * 3.3, 0.05 + 4.15 / 2, 6.6); gA.rotation.y = sx * PI / 2; gA.name = "glass-blade-a"; gA.renderOrder = 4; G.glass.add(gA);
    const gB = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.75), M.glassFrit);
    gB.position.set(sx * 4.2, 0.05 + 4.75 / 2, 6.6); gB.rotation.y = sx * PI / 2; gB.name = "glass-blade-b"; gB.renderOrder = 3; G.glass.add(gB);
    // fins (aluminium) — offset 0.3 / 0.0 modules
    const fa = [], fb = [];
    for (let i = 0; i < 12; i++) {
      const z = 3.3 + i * 0.6;
      fa.push([sx * 3.3 - 0.016, sx * 3.3 + 0.016, 0.05, 4.20, z - 0.04, z + 0.04]);
    }
    for (let i = 0; i < 13; i++) {
      const z = 3.0 + i * 0.6;
      fb.push([sx * 4.2 - 0.016, sx * 4.2 + 0.016, 0.05, 4.80, z - 0.04, z + 0.04]);
    }
    instances(G.frame, M.alumFin, fa, { cast: true, name: "blade-fins-a" });
    instances(G.frame, M.alumFin, fb, { cast: true, name: "blade-fins-b" });
    box(G.frame, sx * 3.3 - 0.022, sx * 3.3 + 0.022, 4.16, 4.21, 3.0, 10.2, M.alumFin, {});
    box(G.frame, sx * 3.3 - 0.022, sx * 3.3 + 0.022, 0.0, 0.05, 3.0, 10.05, M.alumFin, {});
    box(G.frame, sx * 4.2 - 0.022, sx * 4.2 + 0.022, 4.76, 4.81, 3.0, 10.2, M.alumFin, {});
    box(G.frame, sx * 4.2 - 0.022, sx * 4.2 + 0.022, 0.0, 0.05, 3.0, 10.05, M.alumFin, {});
  }

  /* ======================================================================
     6. WATER COURT — apron, basin, bridge, canopy, columns, horizon walls
     ====================================================================== */
  const A0 = COURT, BS = BASIN, BR = BRIDGE, CN = CANOPY;

  // apron slab with basin hole
  slabXZ(G.floor, A0.x0, A0.x1, -0.30, 0, A0.z0, A0.z1, [BS], M.paving, { recv: true, name: "apron" });

  // basin lining (basalt) under apron level
  box(G.water, BS.x0 - 0.06, BS.x1 + 0.06, -0.96, -0.90, BS.z0 - 0.06, BS.z1 + 0.06, M.basalt, { name: "basin-floor" });
  box(G.water, BS.x0 - 0.06, BS.x1 + 0.06, -0.90, -0.30, BS.z1, BS.z1 + 0.06, M.basalt, {});
  box(G.water, BS.x0 - 0.06, BS.x1 + 0.06, -0.90, -0.30, BS.z0 - 0.06, BS.z0, M.basalt, {});
  box(G.water, BS.x0 - 0.06, BS.x0, -0.90, -0.30, BS.z0, BS.z1, M.basalt, {});
  box(G.water, BS.x1, BS.x1 + 0.06, -0.90, -0.30, BS.z0, BS.z1, M.basalt, {});

  // bridge — dark honed granite slab, top y = 0, thickness 0.20
  box(G.floor, BR.x0, BR.x1, BR.y0, 0, BR.z0, BR.z1, M.granite, { recv: true, cast: true, name: "bridge" });
  // steel edge nosings (30 mm, +2 mm)
  box(G.floor, BR.x0 + 0.001, BR.x0 + 0.028, -0.02, 0.002, BR.z0 + 0.001, BR.z1 - 0.001, M.trim, { name: "bridge-nose" });
  box(G.floor, BR.x1 - 0.028, BR.x1 - 0.001, -0.02, 0.002, BR.z0 + 0.001, BR.z1 - 0.001, M.trim, { name: "bridge-nose" });

  // canopy: slab 9.6 × 9.54, y 2.72..3.00, soffit plane at 2.714, aluminium fascia
  box(G.shell, CN.x0, CN.x1, 2.72, CN.yt, CN.z0, CN.z1, M.roof, { cast: true, recv: true, name: "canopy" });
  planeH(G.shell, CN.x0 + 0.01, CN.x1 - 0.01, CN.z0 + 0.005, CN.z1 - 0.01, 2.714, M.alum, { tile: 2.4, name: "soffit" });
  // soffit aluminium panel joints (thin recessed reveal strips 4 mm below soffit)
  {
    const ribs = [];
    // 1.2 m grid from the axis: x = ±1.2, ±2.4, ±3.6 ; z = 11.4 … 19.8
    for (const x of [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6]) ribs.push([x - 0.006, x + 0.006, 2.7102, 2.7142, CN.z0 + 0.06, CN.z1 - 0.06]);
    for (const z of [11.4, 12.6, 13.8, 15.0, 16.2, 17.4, 18.6]) ribs.push([CN.x0 + 0.06, CN.x1 - 0.06, 2.7113, 2.7153, z - 0.006, z + 0.006]);
    instances(G.frame, M.steelFlat, ribs, { name: "soffit-joints" });
  }
  // aluminium fascia 60 mm, 40 mm below the soffit
  box(G.shell, CN.x0 - 0.06, CN.x1 + 0.06, 2.68, 3.02, CN.z1, CN.z1 + 0.06, M.alum, { cast: true });
  box(G.shell, CN.x0 - 0.06, CN.x1 + 0.06, 2.68, 3.02, CN.z0 - 0.06, CN.z0, M.alum, { cast: true });
  box(G.shell, CN.x0 - 0.06, CN.x0, 2.68, 3.02, CN.z0, CN.z1, M.alum, { cast: true });
  box(G.shell, CN.x1, CN.x1 + 0.06, 2.68, 3.02, CN.z0, CN.z1, M.alum, { cast: true });

  // six 160 mm steel columns standing in the water (x ±1.8 ; z 11.4, 13.8, 16.2)
  {
    const cols = [], caps = [];
    for (const sx of [-1.8, 1.8]) for (const cz of [11.4, 13.8, 16.2]) {
      cols.push([sx - 0.08, sx + 0.08, -0.60, 2.70, cz - 0.08, cz + 0.08]);
      caps.push([sx - 0.115, sx + 0.115, 2.685, 2.705, cz - 0.115, cz + 0.115]);
    }
    instances(G.shell, M.steelFlat, cols, { cast: true, name: "columns" });
    instances(G.shell, M.steelFlat, caps, { cast: true, name: "column-caps" });
  }

  // horizon walls x ±(4.8..5.1), z 10.2..19.8, h 1.0 with base reveal + aluminium cap
  for (const sx of [-1, 1]) {
    const wx0 = sx > 0 ? 4.8 : -5.1, wx1 = sx > 0 ? 5.1 : -4.8;
    box(G.shell, wx0, wx1, 0.025, 1.0, 10.2, 19.8, M.wall, { cast: true, recv: true, name: "horizon-wall" });
    // recessed plinth (20 mm in, both faces) from −0.08 to 0.025
    box(G.shell, sx > 0 ? 4.82 : -5.12, sx > 0 ? 5.12 : -4.82, -0.08, 0.025, 10.205, 19.795, M.wall, { recv: true });
    // aluminium cap
    box(G.shell, wx0 - 0.02, wx1 + 0.02, 1.0, 1.03, 10.2, 19.8, M.alum, { cast: true });
  }

  // entry sign plate on the east horizon wall (faces −X into the court)
  {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshStandardMaterial({ map: makeEntrySignTexture(), roughness: 0.5, metalness: 0.4, envMapIntensity: 0.6 }));
    sign.position.set(4.789, 0.70, 18.55);
    sign.rotation.y = -PI / 2;
    sign.name = "entry-sign";
    G.props.add(sign);
  }

  // podium ground — a vast pale plane at y = −0.05
  {
    const geo = new THREE.PlaneGeometry(260, 260);
    const m = new THREE.Mesh(geo, M.podium);
    m.rotation.x = -PI / 2;
    m.position.set(0, -0.05, 4);
    m.receiveShadow = true;
    m.name = "podium";
    G.shell.add(m);
  }

  /* ======================================================================
     7. WATER SURFACES + floor reflection overlay (RT targets)
     ====================================================================== */
  const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rtOpt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false };
  const waterRT = new THREE.WebGLRenderTarget(Math.max(256, Math.round(drawSize.x * 0.5)), Math.max(256, Math.round(drawSize.y * 0.5)), rtOpt);
  const floorRT = new THREE.WebGLRenderTarget(Math.max(256, Math.round(drawSize.x * 0.5)), Math.max(256, Math.round(drawSize.y * 0.5)), rtOpt);
  const waterTexM = new THREE.Matrix4();
  const floorTexM = new THREE.Matrix4();
  const waterMat = waterMaterial(waterRT.texture, waterTexM);
  const floorMat = floorReflectionMaterial(floorRT.texture, floorTexM);

  function waterQuad(x0, x1, z0, z1) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(geo, waterMat);
    m.rotation.x = -PI / 2;
    m.position.set((x0 + x1) / 2, WATER_Y, (z0 + z1) / 2);
    m.name = "water";
    G.water.add(m);
    waterMeshes.push(m);
  }
  const waterMeshes = [];
  waterQuad(BS.x0, BS.x1, BS.z0, BS.z1);          // basin 7.2 × 8.4
  waterQuad(-2.4, -1.8, 3.3, 9.9);                 // west rill
  waterQuad(1.8, 2.4, 3.3, 9.9);                   // east rill

  // floor reflection overlay (additive) 4 mm above the honed floor
  {
    const geo = new THREE.PlaneGeometry(7.2, 7.2);
    const m = new THREE.Mesh(geo, floorMat);
    m.rotation.x = -PI / 2;
    m.position.set(0, 0.004, -1.2);
    m.renderOrder = 2;
    m.name = "floor-reflection";
    G.decal.add(m);
    floorOverlay = m;
  }

  /* ======================================================================
     8. SKY + LIGHTING
     ====================================================================== */
  const SUN_POS = new THREE.Vector3(-11, 62, 27);     // south-west, elevation ≈ 64°
  const sunDir = SUN_POS.clone().normalize();
  const skyMat = skyMaterial(sunDir);
  {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), skyMat);
    sky.name = "sky";
    G.sky.add(sky);
  }

  // environment map from the sky (once)
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMaterial(sunDir));
    envScene.add(envSky);
    const envRT = pmrem.fromScene(envScene, 0.03);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();
  } catch (e) { /* env is optional */ }

  // hemisphere sky / ground bounce
  const hemi = new THREE.HemisphereLight(0xdfe9f5, 0xbcb3a2, 0.50);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0xfff4e6, 0.20);
  scene.add(amb);
  // soft fill from the south (bounce off the court)
  const fill = new THREE.DirectionalLight(0xf3efe6, 0.28);
  fill.position.set(-6, 8, 26); fill.target.position.set(0, 1.6, 2);
  scene.add(fill); scene.add(fill.target);

  // sun — shadows updated once
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
  sun.position.copy(SUN_POS).add(new THREE.Vector3(0, 0, 6));
  sun.target.position.set(0, 0, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -15; sc.right = 15; sc.top = 17; sc.bottom = -17; sc.near = 5; sc.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.028;
  scene.add(sun); scene.add(sun.target);

  // interior grazing spot on the work wall (from the slot, soft and wide)
  const graze = new THREE.SpotLight(0xfff3e2, 11, 16, 0.86, 1.0, 1.35);
  graze.position.set(0, 5.45, -3.05);
  graze.target.position.set(0, 2.1, -4.8);
  scene.add(graze); scene.add(graze.target);

  // soft downlight under the skylight (centre of the gallery)
  const down = new THREE.SpotLight(0xf2f4f8, 9, 14, 1.05, 1.0, 1.4);
  down.position.set(0, 5.25, -1.2);
  down.target.position.set(0, 0, -1.6);
  scene.add(down); scene.add(down.target);

  // warm seam light at the Wing II door
  const doorLight = new THREE.PointLight(0xffd3a4, 0.0, 2.2, 2.0);
  doorLight.position.set(4.02, 1.45, -2.7);
  scene.add(doorLight);
  // horizon haze for the far podium (interior stays well inside the fog start)
  scene.fog = new THREE.Fog(0xd4dde6, 55, 140);

  // corridor soft light (under the linear skylight)
  const corrLight = new THREE.PointLight(0xf4f6f8, 1.6, 9, 1.9);
  corrLight.position.set(0, 3.35, 6.6);
  scene.add(corrLight);

  // additive accents — grazing wash on the north wall above/beside the tablet
  {
    const wash = planeXY(G.decal, -1.5, 1.5, 2.6, 5.36, -4.797, glowRectMaterial(0xfff1dc, 0.07, 0.42, 0.25, 1.6), { order: 2 });
    wash.name = "decal-wallwash";
  }

  /* ======================================================================
     9. SHADOWS: flags on what should cast / receive
     ====================================================================== */
  // (cast/recv were passed per mesh; nothing more to do)

  /* ======================================================================
     10. TICK — planar reflections
     ====================================================================== */
  const virtualCam = new THREE.PerspectiveCamera();
  virtualCam.matrixAutoUpdate = true;
  const _dir = new THREE.Vector3();
  const _clipW = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y + 0.002);
  const _clipF = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0 - 0.0005);
  const hideForWater = () => [...waterMeshes, floorOverlay, G.decal];
  const hideForFloor = () => [floorOverlay, G.decal, ...waterMeshes];

  function renderPlanar(rt, planeY, clipPlane, texMatrix, hide, camera) {
    camera.updateMatrixWorld();
    const p = camera.position;
    virtualCam.position.set(p.x, 2 * planeY - p.y, p.z);
    camera.getWorldDirection(_dir);
    const tx = p.x + _dir.x, ty = p.y + _dir.y, tz = p.z + _dir.z;
    virtualCam.up.set(0, -1, 0);
    virtualCam.lookAt(tx, 2 * planeY - ty, tz);
    virtualCam.near = camera.near; virtualCam.far = camera.far;
    virtualCam.updateMatrixWorld();
    virtualCam.projectionMatrix.copy(camera.projectionMatrix);
    virtualCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    texMatrix.multiply(virtualCam.projectionMatrix);
    texMatrix.multiply(virtualCam.matrixWorldInverse);
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    const prevTarget = renderer.getRenderTarget();
    const prevClip = renderer.clippingPlanes;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, virtualCam);
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = prevClip;
    hide.forEach((o, i) => { o.visible = vis[i]; });
  }

  let lastTime = 0;
  function tick(time, camera) {
    lastTime = time;
    waterMat.uniforms.uTime.value = time;
    floorMat.uniforms.uTime.value = time;
    if (!camera) return;
    waterMat.uniforms.uCamPos.value.copy(camera.position);
    floorMat.uniforms.uCamPos.value.copy(camera.position);
    const pz = camera.position.z;
    if (pz > 3.15 && (zoneIsCourtVisible(camera))) {
      renderPlanar(waterRT, WATER_Y, _clipW, waterTexM, hideForWater(), camera);
    }
    if (pz < 4.2) {
      renderPlanar(floorRT, 0.0, _clipF, floorTexM, hideForFloor(), camera);
    }
  }
  function zoneIsCourtVisible(camera) {
    // water is visible from the court, the corridor and through the portal
    return camera.position.z > 3.2;
  }

  function setSize(w, h) {
    const dpr = renderer.getPixelRatio();
    const W = Math.max(256, Math.round(w * dpr * 0.5)), H = Math.max(256, Math.round(h * dpr * 0.5));
    waterRT.setSize(W, H);
    floorRT.setSize(W, H);
  }

  return {
    THREE, root, groups: G, tex: T, materials: M, ticks: { skyMat, waterMat, floorMat },
    waterRT, floorRT, waterMat, floorMat, workMeshes: G.props, tick, setSize,
    sun, hemi, graze, down, doorLight, corrLight,
    work: { pos: WORK_POS.clone(), size: WORK_SIZE, view: WORK_VIEW },
  };
}
