/* ==========================================================================
   Lee Ji Hwan — A Museum in Four Wings · Leeum «The Four Courts» · 3D
   architecture

   Four architects' spatial grammars built around one court of still water, in
   the scale the works need (ceilings 2.9–4.3 m in the rooms, viewing distance
   1.35–2.6 m; the salon drum reaches a 7.3 m oculus):

     0 ARRIVAL   a straight arm + a 14° slanted arm, one knife of sky
     1 COURT     still-water court (12.8 × 9.6 m, h 5.2), two light slots over
                 the pools, the floating title wall 「네 개의 관 / 36 WORKS」
     2 WING I    TANIGUCHI — 14° diagonal glass passage (7 m) with a thin
                 cantilevered canopy and water rill; Frame room 6.2 × 4.9 m,
                 h 3.2, one full-height lime-plaster niche under a light slit
     3 WING II   KAHN + CHIPPERFIELD — four chambers (5.4/5.8 × 4.1–4.8 m,
                 spring 2.02, true cycloid vaults crown 3.74–3.87), crown slit
                 + pierced wing reflector, travertine pilasters & floor
     4 WING III  ZUMTHOR — three gneiss rooms (5.0–6.0 × 5.2–5.4 m, h 3.3–3.5)
                 with charred-timber ribs and a warm seam at the wall head
     5 WING IV   BOTTA-STYLE POLYGONAL DRUM — regular hexagonal brick rotunda
                 (R 2.35, apothem 2.035, wall 4.3 m, faceted cone to an
                 oculus at 7.3 m): 5 facets × 2 salon tiers = all 36 works;
                 the north facet carries the portal and the 36-work statistics

   All dimensions in metres. Floor y = 0, north = −Z, east = +X.
   Z-FIGHT POLICY
     · wall boxes start at y = −0.05 so no wall bottom is coplanar with a floor;
     · adjacent floors meet edge-to-edge (door thresholds sit 6 mm higher);
     · wall decals/washes 14 mm off the wall, labels 16 mm, art planes 47 mm
       (backing box 8–40 mm → 7 mm air gap to the facet face);
     · ceiling slots are real holes cut through the slab, sky plane 20 mm above;
     · camera near 0.18 / far 95 (set in museum.js).
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";
import {
  createTextures, createMaterials, makeLabelTexture, makeTitleWallTexture,
  makeSeriesIntroTexture, makePortalPlateTexture, makeChamberPlateTexture,
  makeArchiveTagTexture, makeStatsTexture, makeYearHeaderTexture,
} from "./textures.js";
import {
  WORKS, WORK_BY_ID, ARCHIVE, ARCHIVE_SHEETS, SERIES, W4, W4V5, W4_HEADERS, W4_USABLE,
  FACET_M, facetGeom, w1pt, D2R,
} from "./data.js";

const TILE = 2.4;
const PI = Math.PI;
const WATER_Y = -0.03;

/* ------------------------------------------------------------------ utils */

function uvBox(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const su = dims[f][0] / tile, sv = dims[f][1] / tile;
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv);
    }
  }
  uv.needsUpdate = true;
}

function box(parent, x0, x1, y0, y1, z0, z1, mat, opts = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const geo = new THREE.BoxGeometry(w, h, d);
  if (mat.map && !opts.rawUv) uvBox(geo, w, h, d, opts.tile || TILE);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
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

// Horizontal slab (floor / ceiling) with rectangular holes cut out.
function slabXZ(parent, x0, x1, y0, y1, z0, z1, holes, mat, opts = {}) {
  let rects = [{ x0, x1, z0, z1 }];
  for (const h of holes || []) {
    const next = [];
    for (const r of rects) next.push(...subtractRect(r, h));
    rects = next;
  }
  const out = [];
  for (const r of rects) out.push(box(parent, r.x0, r.x1, y0, y1, r.z0, r.z1, mat, opts));
  return out;
}

// Wall perpendicular to Z (spans x0..x1, thickness z0..z1) with an opening along X.
function wallZ(parent, x0, x1, y0, y1, z0, z1, mat, opening) {
  if (!opening) { box(parent, x0, x1, y0, y1, z0, z1, mat); return; }
  const { a0, a1, top } = opening;
  if (a0 > x0 + 1e-4) box(parent, x0, Math.min(a0, x1), y0, y1, z0, z1, mat);
  if (a1 < x1 - 1e-4) box(parent, Math.max(a1, x0), x1, y0, y1, z0, z1, mat);
  box(parent, Math.max(a0, x0), Math.min(a1, x1), top, y1, z0, z1, mat);
}

// Wall perpendicular to X (spans z0..z1, thickness x0..x1) with an opening along Z.
function wallX(parent, x0, x1, y0, y1, z0, z1, mat, opening) {
  if (!opening) { box(parent, x0, x1, y0, y1, z0, z1, mat); return; }
  const { a0, a1, top } = opening;
  if (a0 > z0 + 1e-4) box(parent, x0, x1, y0, y1, z0, Math.min(a0, z1), mat);
  if (a1 < z1 - 1e-4) box(parent, x0, x1, y0, y1, Math.max(a1, z0), z1, mat);
  box(parent, x0, x1, top, y1, Math.max(a0, z0), Math.min(a1, z1), mat);
}

function planeMesh(parent, w, h, mat, opts = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  if (mat.map && !opts.rawUv) {
    const uv = geo.attributes.uv;
    const su = w / (opts.tile || TILE), sv = h / (opts.tile || TILE);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.order != null) mesh.renderOrder = opts.order;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------ shader bits */

function glowRectMaterial(color, opacity, softX, softY, power = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uSoft: { value: new THREE.Vector2(softX, softY) },
      uPow: { value: power },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform vec2 uSoft; uniform float uPow; varying vec2 vUv;
      float edge(float t, float s){ return smoothstep(0.0, s, t) * smoothstep(0.0, s, 1.0 - t); }
      void main(){
        float a = edge(vUv.x, uSoft.x) * edge(vUv.y, uSoft.y);
        a = pow(a, uPow);
        gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

function glowSpotMaterial(color, opacity, power = 1.8) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPow: { value: power },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uPow; varying vec2 vUv;
      void main(){
        float d = length((vUv - 0.5) * 2.0);
        float a = pow(clamp(1.0 - d, 0.0, 1.0), uPow) * smoothstep(1.0, 0.86, d);
        gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

function beamMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main(){
        float ex = smoothstep(0.0, 0.32, vUv.x) * smoothstep(0.0, 0.32, 1.0 - vUv.x);
        float ey = pow(clamp(vUv.y, 0.0, 1.0), 1.7);
        float streak = 0.82 + 0.18 * sin(vUv.x * 21.0 + vUv.y * 3.0 + uTime * 0.22);
        float a = ex * ey * streak * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

function shaftShellMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorld;
      void main(){
        vec3 V = normalize(cameraPosition - vWorld);
        float f = pow(1.0 - abs(dot(normalize(vNormalW), V)), 1.5);
        float top = pow(clamp(vUv.y, 0.0, 1.0), 0.55);
        float body = mix(0.30, 0.78, top);
        float streak = 0.80 + 0.20 * sin(vUv.x * 37.0 + vUv.y * 3.0 + uTime * 0.12);
        float edgeFade = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.965, vUv.y);
        float a = f * body * streak * edgeFade * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.BackSide, toneMapped: false,
  });
}

function volumetricShaftMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main(){
        float ex = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x);
        float ey = pow(clamp(vUv.y, 0.0, 1.0), 0.55);
        float body = mix(0.55, 1.0, ey);
        // distinct god-ray lanes across the opening, drifting very slowly
        float lane = 0.5 + 0.5 * sin(vUv.x * 36.0 + sin(vUv.y * 2.4 + uTime * 0.10) * 1.1);
        lane = smoothstep(0.46, 0.94, lane);
        float streak = 0.72 + 0.28 * sin(vUv.x * 61.0 + uTime * 0.15);
        float grain = 0.88 + 0.12 * sin(vUv.y * 53.0 + vUv.x * 5.0 + uTime * 0.2);
        float a = ex * body * (0.16 + 0.84 * lane) * streak * grain * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

function aoMaterial(opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: opacity } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; varying vec2 vUv;
      void main(){
        float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.0) * (0.75 + 0.25 * smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x));
        gl_FragColor = vec4(0.0, 0.0, 0.0, a * uOpacity);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
      }
      void main(){
        float g = smoothstep(0.0, 1.0, vUv.y);
        vec3 low = vec3(0.86, 0.83, 0.78);
        vec3 high = vec3(1.0, 0.975, 0.93);
        vec3 col = mix(low, high, g);
        float n = noise(vUv * vec2(4.0, 2.6) + vec2(uTime * 0.010, 0.0)) * 0.62
                + noise(vUv * vec2(9.0, 6.0) - vec2(uTime * 0.018, 0.0)) * 0.38;
        col -= vec3(0.050, 0.048, 0.052) * smoothstep(0.52, 0.88, n);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  });
}

function waterMaterial(rtTexture, textureMatrix) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rtTexture },
      uTextureMatrix: { value: textureMatrix },
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0.006, 0.008, 0.011) },
      uCamPos: { value: new THREE.Vector3() },
    },
    vertexShader: `
      uniform mat4 uTextureMatrix;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vUv4 = uTextureMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep; uniform vec3 uCamPos;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec2 uv = vUv4.xy / vUv4.w;
        float r1 = sin(vWorld.x * 5.2 + uTime * 0.55) * 0.5 + sin(vWorld.z * 3.9 - uTime * 0.42) * 0.5;
        float r2 = sin(vWorld.x * 11.0 - uTime * 0.7 + vWorld.z * 2.0) * 0.5;
        uv += vec2(r1, r2) * 0.0017;
        vec3 refl = texture2D(tDiffuse, uv).rgb;
        vec3 V = normalize(uCamPos - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.3);
        vec3 col = mix(uDeep, refl, clamp(0.54 + 0.42 * fres, 0.0, 0.95));
        col += vec3(0.014, 0.013, 0.011) * (0.5 + 0.5 * r1);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.FrontSide,
  });
}


/* ---------------------------------------------------------------------------
   V5 «Sublime» — mirror floor shader (planar reflection RT shared with court)
   ------------------------------------------------------------------------- */
function mirrorMaterial(rtTexture, textureMatrix) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rtTexture },
      uTextureMatrix: { value: textureMatrix },
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0.008, 0.010, 0.014) },
      uCamPos: { value: new THREE.Vector3() },
    },
    vertexShader: `
      uniform mat4 uTextureMatrix;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vUv4 = uTextureMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep; uniform vec3 uCamPos;
      varying vec4 vUv4; varying vec3 vWorld;
      void main(){
        vec2 uv = vUv4.xy / vUv4.w;
        // almost still polished black granite: only a breath of distortion
        float w1 = sin(vWorld.x * 2.1 + uTime * 0.12) * 0.5 + sin(vWorld.z * 1.6 - uTime * 0.09) * 0.5;
        float w2 = sin(vWorld.x * 1.3 + vWorld.z * 1.9 + uTime * 0.07) * 0.5;
        uv += vec2(w1, w2) * 0.00042;
        vec3 refl = texture2D(tDiffuse, uv).rgb;
        refl *= vec3(0.84, 0.87, 0.93);
        vec3 V = normalize(uCamPos - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
        float k = clamp(0.50 + 0.46 * fres, 0.0, 0.94);
        vec3 col = mix(uDeep, refl, k);
        // very faint large granite seams every 2.72 m (kept almost invisible)
        float sx = abs(fract(vWorld.x / 2.725) - 0.5);
        float sz = abs(fract(vWorld.z / 2.84) - 0.5);
        float seam = smoothstep(0.4985, 0.5, sx) + smoothstep(0.4985, 0.5, sz);
        col *= 1.0 - 0.10 * clamp(seam, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.FrontSide,
  });
}

/* ============================================================ NAVIGATION
   2D walkable polygons (metres, [x,z]) + opaque obstacles (blades, benches).
   Every wing — court, diagonal arrival, Taniguchi passage & room, the four
   Kahn/Chipperfield vault chambers, the three Zumthor gneiss rooms and the
   hexagonal Botta-style salon — is a polygon here; museum.js samples the
   body circle (r 0.30) on them for A* and collision.                         */

export const NAV_POLYS = [];
export const NAV_BLOCKS = [];

function navPoly(zone, pts) { NAV_POLYS.push({ zone, poly: pts }); }
function navRect(zone, x0, x1, z0, z1) { navPoly(zone, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); }
function blockPoly(pts) { NAV_BLOCKS.push(pts); }
function blockRect(x0, x1, z0, z1) { blockPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); }
function xf(ox, oz, c, s, pts) { return pts.map(([lx, lz]) => [ox + lx * c + lz * s, oz - lx * s + lz * c]); }
function navLocal(zone, ox, oz, c, s, x0, x1, z0, z1) {
  navPoly(zone, xf(ox, oz, c, s, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]));
}
function blockLocal(ox, oz, c, s, x0, x1, z0, z1) {
  blockPoly(xf(ox, oz, c, s, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]));
}

/* frames (must mirror js/data.js): Wing I passage, Arrival diagonal arm */
const W1C = Math.cos(76 * Math.PI / 180), W1S = Math.sin(76 * Math.PI / 180);
const W1OX = -6.7, W1OZ = -0.5;
const ARC = -0.24192, ARS = 0.97030;          // 104°: local -Z runs west-south
const AROX = -9.4, AROZ = 3.3;

/* --- Court of Still Water (centre of the plan) ---------------------------- */
navRect("court", -6.4, 6.4, -4.6, -3.0);      // north strip
navRect("court", -6.4, 6.4, 2.6, 5.0);        // south strip
navRect("court", -6.4, -4.6, -3.0, 2.6);      // west strip
navRect("court", 4.6, 6.4, -3.0, 2.6);        // east strip
navRect("court", -0.9, 0.9, -3.0, 2.6);       // causeway between the pools
/* portals */
navRect("court", -1.05, 1.05, -5.52, -4.6);   // north → Wing II
navRect("w2a", -2.56, 2.56, -9.16, -5.34);
navRect("w2a", -1.05, 1.05, -5.52, -4.60);
navRect("court", -1.00, 1.00, 5.0, 5.70);     // south → Wing IV
navRect("w4", -1.00, 1.00, 5.0, 6.45);
navRect("court", -6.70, -6.40, -1.85, 0.85);  // west → Wing I
navRect("court", 6.40, 7.90, -1.50, 0.50);    // east → Wing III

/* --- Arrival: threshold arm + 14° rotated diagonal arm -------------------- */
navRect("entry", -9.55, -7.0, 2.45, 4.15);
navRect("entry", -7.0, -6.4, 2.45, 4.15);
navLocal("entry", AROX, AROZ, ARC, ARS, -0.86, 0.86, -5.35, 0.80);

/* --- Wing I: passage + Frame room (rotated 14° off the west axis) --------- */
navLocal("w1c", W1OX, W1OZ, W1C, W1S, -1.20, 1.20, 0.60, -7.00);
navLocal("w1c", W1OX, W1OZ, W1C, W1S, -1.20, 1.20, -7.00, -7.50);
navLocal("w1", W1OX, W1OZ, W1C, W1S, -2.85, 2.85, -12.25, -7.50);
blockLocal(W1OX, W1OZ, W1C, W1S, 1.55, 2.95, -8.45, -7.90);   // bench

/* --- Wing II: four vaulted chambers --------------------------------------- */
navRect("w2a", -2.56, 2.56, -9.16, -5.34);
navRect("w2b", -0.85, 0.85, -10.12, -9.02);
navRect("w2b", -2.76, 2.76, -14.16, -10.04);
blockRect(0.62, 0.98, -13.26, -11.14);        // free-standing blade (No.11 · No.12)
navRect("w2c", -0.85, 0.85, -15.12, -14.02);
navRect("w2c", -2.76, 2.76, -19.16, -15.04);
navRect("w2d", -0.85, 0.85, -20.12, -19.02);
navRect("w2d", -2.56, 2.56, -24.56, -20.04);

/* --- Wing III: three gneiss rooms ----------------------------------------- */
navRect("w3a", 7.74, 13.46, -3.06, 2.06);
navRect("w3b", 9.45, 11.15, 1.95, 2.95);
navRect("w3b", 8.24, 12.96, 2.84, 7.76);
navRect("w3c", 12.85, 13.85, 4.35, 6.25);
navRect("w3c", 13.74, 18.46, 2.84, 7.96);
blockRect(8.20, 9.45, 0.55, 0.98);            // Room A bench
blockRect(9.25, 10.45, 5.36, 5.80);           // Room B bench
blockRect(14.40, 15.45, 2.96, 3.36);          // Room C bench

/* --- Wing IV (V5 «Sublime — The Inventory»): 24.4 x 30.0 m atrium, z 6..36.
       Walkable = the hall floor (x ±11.85, z 6.35..35.55) joined to the court
       through the portal corridor; obstacles = the 8 megastructure pillar plinths. */
navRect("w4", -11.85, 6.45, 6.35, 35.55);
navRect("w4", 6.35, 11.85, 8.80, 35.55);
navRect("w4", -1.0, 1.0, 5.0, 6.5);
for (const pt of W4V5.pillars) blockRect(pt[0] - 0.97, pt[0] + 0.97, pt[1] - 0.97, pt[1] + 0.97);

function inPoly(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

const bboxOf = (poly) => {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return [x0, x1, z0, z1];
};
const POLY_BB = NAV_POLYS.map((p) => bboxOf(p.poly));
const BLOCK_BB = NAV_BLOCKS.map(bboxOf);

/** point test: inside any walkable polygon and outside every block */
export function navQuery(x, z) {
  for (let i = 0; i < NAV_POLYS.length; i++) {
    const b = POLY_BB[i];
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue;
    const p = NAV_POLYS[i];
    if (inPoly(p.poly, x, z)) {
      for (let k = 0; k < NAV_BLOCKS.length; k++) {
        const q = BLOCK_BB[k];
        if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue;
        if (inPoly(NAV_BLOCKS[k], x, z)) return { ok: false, zone: null };
      }
      return { ok: true, zone: p.zone };
    }
  }
  return { ok: false, zone: null };
}
export function zoneOf(x, z) {
  const q = navQuery(x, z);
  return q.ok ? q.zone : "court";
}

/* ============================================================== builder */

export function buildMuseum({ scene, renderer, images = {}, atlases = [], atlasBlobs = [] }) {
  const tex = createTextures(renderer);
  const M = createMaterials(renderer, tex);
  M.frameBrass = new THREE.MeshStandardMaterial({ color: 0x6f5836, roughness: 0.44, metalness: 0.68, envMapIntensity: 0.6 });
  M.poolBasin = new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.2 });
  M.plaque = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.52, metalness: 0.3, envMapIntensity: 0.35 });
  scene.environment = tex.env;
  scene.environmentIntensity = 0.34;
  scene.background = new THREE.Color(0x050506);

  const root = new THREE.Group();
  root.name = "museum-leeum";
  scene.add(root);

  const G = { shell: new THREE.Group(), prop: new THREE.Group(), decal: new THREE.Group(), art: new THREE.Group(), dyn: new THREE.Group() };
  Object.values(G).forEach((g) => root.add(g));

  const floorMeshes = [];
  const artMeshes = [];
  const beamMats = [];
  const skyMats = [];
  const workInfo = {};
  const extraHidden = [];   // meshes that sample the water RT (hidden in the mirror pass)

  /* ---------------------------------------------------------- local helpers */
  function boxL(parent, x0, x1, y0, y1, z0, z1, mat, opts = {}) { return box(parent, x0, x1, y0, y1, z0, z1, mat, opts); }
  function addFloorSlab(x0, x1, z0, z1, mat, holes = [], yTop = 0, thick = 0.30) {
    const meshes = slabXZ(G.shell, x0, x1, yTop - thick, yTop, z0, z1, holes, mat);
    for (const m of meshes) { m.userData.floor = true; floorMeshes.push(m); }
    return meshes;
  }
  function addFloorBox(x0, x1, z0, z1, mat, yTop = 0, thick = 0.30) {
    const m = box(G.shell, x0, x1, yTop - thick, yTop, z0, z1, mat);
    m.userData.floor = true; floorMeshes.push(m);
    return m;
  }
  function floorLocal(parent, x0, x1, z0, z1, mat, yTop = 0, thick = 0.30) {
    const m = boxL(parent, x0, x1, yTop - thick, yTop, z0, z1, mat);
    m.userData.floor = true; floorMeshes.push(m);
    return m;
  }
  function ao(x, z, nx, nz, width, height = 0.6, opacity = 0.42, y = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), aoMaterial(opacity));
    m.position.set(x + nx * 0.013, y + height / 2, z + nz * 0.013);
    m.rotation.y = Math.atan2(nx, nz);
    m.renderOrder = 1;
    G.decal.add(m);
    return m;
  }
  function wallWash(x, y, z, nx, nz, w, h, color, opacity, power = 1.8) {
    return planeMesh(G.decal, w, h, glowSpotMaterial(color, opacity, power), { pos: [x + nx * 0.014, y, z + nz * 0.014], rot: [0, Math.atan2(nx, nz), 0], rawUv: true, order: 2 });
  }
  function textPlane(w, h, texture, pos, rotY, order = 3) {
    const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: true });
    return planeMesh(G.art, w, h, mat, { pos, rot: [0, rotY, 0], rawUv: true, order });
  }
  function textPlaneL(parent, w, h, texture, pos, rotY, order = 3) {
    const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: true });
    return planeMesh(parent, w, h, mat, { pos, rot: [0, rotY, 0], rawUv: true, order });
  }
  function skyStrip(x, z, w, d, y) { return planeMesh(G.prop, w, d, M.skyStrip, { pos: [x, y, z], rot: [PI / 2, 0, 0], rawUv: true }); }
  function floorBlade(x, z, w, d, color, opacity, softX, softY, y = 0.014) {
    return planeMesh(G.decal, w, d, glowRectMaterial(color, opacity, softX, softY), { pos: [x, y, z], rot: [-PI / 2, 0, 0], rawUv: true, order: 2 });
  }
  function floorPool(x, z, w, d, color, opacity, power = 1.6, y = 0.014) {
    return planeMesh(G.decal, w, d, glowSpotMaterial(color, opacity, power), { pos: [x, y, z], rot: [-PI / 2, 0, 0], rawUv: true, order: 2 });
  }
  function beamYZ(x, y, z, lenZ, height, color, opacity, parent = G.dyn) {
    const bm = beamMaterial(color, opacity); beamMats.push(bm);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lenZ, height), bm);
    m.position.set(x, y, z); m.rotation.y = PI / 2; parent.add(m); return m;
  }
  function beamXZ(x, y, z, lenX, height, color, opacity, parent = G.dyn) {
    const bm = beamMaterial(color, opacity); beamMats.push(bm);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lenX, height), bm);
    m.position.set(x, y, z); parent.add(m); return m;
  }

  /* ================================================================ 0. ARRIVAL
     A slanted approach: threshold arm + diagonal arm turned 14° off the axis. */
  // threshold arm (axis-aligned, meets the court west wall)
  addFloorBox(-9.55, -7.0, 2.45, 4.15, M.courtFloor, 0, 0.5);
  addFloorBox(-7.0, -6.4, 2.45, 4.15, M.courtFloor, 0.006, 0.3);
  box(G.shell, -9.55, -7.0, -0.05, 2.9, 2.10, 2.45, M.arrivalWall);
  box(G.shell, -9.55, -7.0, -0.05, 2.9, 4.15, 4.50, M.arrivalWall);
  slabXZ(G.shell, -9.55, -7.0, 2.90, 3.25, 2.10, 4.50, [{ x0: -9.3, x1: -7.3, z0: 3.22, z1: 3.38 }], M.arrivalWall);
  skyStrip(-8.3, 3.30, 1.8, 0.7, 3.27);
  floorBlade(-8.3, 3.30, 1.9, 0.34, 0xfff0d8, 0.30, 0.42, 0.05);
  beamXZ(-8.3, 1.55, 3.30, 2.0, 2.7, 0xfff0d8, 0.05);
  ao(-8.3, 2.45, 0, 1, 2.5, 0.55, 0.45);
  ao(-8.3, 4.15, 0, -1, 2.5, 0.55, 0.45);
  { const L = new THREE.PointLight(0xffeddc, 3.4, 8, 2); L.position.set(-8.3, 2.2, 3.3); scene.add(L); }

  // diagonal arm — its own rotated group
  {
    const g = new THREE.Group();
    g.position.set(AROX, 0, AROZ);
    g.rotation.y = Math.atan2(ARS, ARC);
    root.add(g);
    floorLocal(g, -0.95, 0.95, -5.6, 0.80, M.courtFloor, 0.004, 0.4);
    boxL(g, -1.25, -0.95, -0.30, 2.9, -5.6, 0.50, M.arrivalWall);
    boxL(g, 0.95, 1.25, -0.30, 2.9, -5.6, 0.50, M.arrivalWall);
    boxL(g, -1.25, 1.25, -0.30, 2.9, -5.95, -5.6, M.arrivalWall);
    slabXZ(g, -1.25, 1.25, 2.90, 3.25, -5.95, 0.40, [{ x0: -0.07, x1: 0.07, z0: -5.2, z1: -0.6 }], M.arrivalWall);
    // sky strip inside the slit
    planeMesh(g, 0.5, 4.6, M.skyStrip, { pos: [0, 3.27, -2.9], rot: [PI / 2, 0, 0], rawUv: true });
    planeMesh(g, 0.42, 4.3, glowRectMaterial(0xfff0d8, 0.30, 0.38, 0.06), { pos: [0, 0.018, -2.9], rot: [-PI / 2, 0, 0], rawUv: true, order: 2 });
    const bm = beamMaterial(0xfff0d8, 0.055); beamMats.push(bm);
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6), bm);
    bp.position.set(0, 1.5, -2.9); g.add(bp);
    // a hairline of light in the wall behind the visitor
    planeMesh(g, 1.5, 0.05, M.baseLight, { pos: [0, 1.55, -5.58], rot: [0, 0, 0], rawUv: true });
    // local AOs
    for (const sx of [-0.95, 0.95]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 0.55), aoMaterial(0.45));
      m.position.set(sx - Math.sign(sx) * 0.013, 0.275, -2.55); m.rotation.y = sx > 0 ? -PI / 2 : PI / 2; g.add(m);
    }
    const L = new THREE.PointLight(0xffeddc, 3.0, 8, 2);
    const wp = w1WorldOfGroup(g, 0, -2.7); L.position.set(wp[0], 2.2, wp[1]); scene.add(L);
    const L2 = new THREE.PointLight(0xffeddc, 2.0, 7, 2);
    const wp2 = w1WorldOfGroup(g, 0, -4.6); L2.position.set(wp2[0], 2.0, wp2[1]); scene.add(L2);
  }

  /* ================================================================ 1. COURT
     Still water, two light slots, the floating title wall 《네 개의 관 / 36 WORKS》 */
  const POOL_W = { x0: -4.6, x1: -0.9, z0: -3.0, z1: 2.6 };
  const POOL_E = { x0: 0.9, x1: 4.6, z0: -3.0, z1: 2.6 };
  const courtFloorMeshes = [
    ...addFloorSlab(-6.4, 6.4, -4.6, -3.0, M.courtFloor, [], 0, 0.5),
    ...addFloorSlab(-6.4, 6.4, 2.6, 5.0, M.courtFloor, [], 0, 0.5),
    ...addFloorSlab(-6.4, -4.6, -3.0, 2.6, M.courtFloor, [], 0, 0.5),
    ...addFloorSlab(4.6, 6.4, -3.0, 2.6, M.courtFloor, [], 0, 0.5),
    ...addFloorSlab(-0.9, 0.9, -3.0, 2.6, M.courtFloor, [], 0, 0.5),
    // pool basins
    ...addFloorSlab(POOL_W.x0, POOL_W.x1, POOL_W.z0, POOL_W.z1, M.poolBasin, [], -0.42, 0.08),
    ...addFloorSlab(POOL_E.x0, POOL_E.x1, POOL_E.z0, POOL_E.z1, M.poolBasin, [], -0.42, 0.08),
  ];
  // pool-coping inlays 25 mm above the floor (brass line)
  for (const P of [POOL_W, POOL_E]) {
    box(G.prop, P.x0, P.x0 + 0.05, 0.0, 0.022, P.z0, P.z1, M.brass);
    box(G.prop, P.x1 - 0.05, P.x1, 0.0, 0.022, P.z0, P.z1, M.brass);
    box(G.prop, P.x0 + 0.05, P.x1 - 0.05, 0.0, 0.022, P.z0, P.z0 + 0.05, M.brass);
    box(G.prop, P.x0 + 0.05, P.x1 - 0.05, 0.0, 0.022, P.z1 - 0.05, P.z1, M.brass);
  }
  // portal thresholds
  addFloorBox(-1.05, 1.05, -5.2, -4.6, M.courtFloor, 0.006, 0.3);
  addFloorBox(-7.0, -6.4, -1.9, 0.9, M.courtFloor, 0.006, 0.3);
  addFloorBox(6.4, 7.6, -1.5, 0.5, M.courtFloor, 0.006, 0.3);
  addFloorBox(-1.0, 1.0, 5.0, 6.20, M.courtFloor, 0.006, 0.3);

  // court walls (0.6 m thick, h 5.2)
  wallZ(G.shell, -6.4, 6.4, -0.05, 5.2, -5.2, -4.6, M.courtWall, { a0: -1.05, a1: 1.05, top: 2.9 });     // north
  wallZ(G.shell, -6.4, 6.4, -0.05, 5.2, 5.0, 5.6, M.courtWall, { a0: -1.0, a1: 1.0, top: 2.9 });           // south
  // west wall with two openings (Wing I portal + arrival portal)
  box(G.shell, -7.0, -6.4, -0.05, 5.2, -4.6, -1.9, M.courtWall);
  box(G.shell, -7.0, -6.4, 2.9, 5.2, -1.9, 0.9, M.courtWall);
  box(G.shell, -7.0, -6.4, -0.05, 5.2, 0.9, 2.4, M.courtWall);
  box(G.shell, -7.0, -6.4, 2.75, 5.2, 2.4, 4.2, M.courtWall);
  box(G.shell, -7.0, -6.4, -0.05, 5.2, 4.2, 5.0, M.courtWall);
  // east wall (Wing III portal)
  wallX(G.shell, 6.4, 7.0, -0.05, 5.2, -4.6, 5.0, M.courtWall, { a0: -1.5, a1: 0.5, top: 2.65 });

  // roof slab with two light slots over the pools
  slabXZ(G.shell, -7.0, 7.0, 5.2, 5.9, -5.2, 5.6, [
    { x0: -3.7, x1: -2.7, z0: -2.6, z1: 2.2 },
    { x0: 2.7, x1: 3.7, z0: -2.6, z1: 2.2 },
  ], M.courtWall);
  const skyMat = skyMaterial(); skyMats.push(skyMat);
  { const s1 = planeMesh(G.prop, 1.6, 5.6, skyMat, { pos: [-3.2, 5.92, -0.2], rot: [PI / 2, 0, 0], rawUv: true });
    const s2 = planeMesh(G.prop, 1.6, 5.6, skyMat, { pos: [3.2, 5.92, -0.2], rot: [PI / 2, 0, 0], rawUv: true });
    s1.renderOrder = -2; s2.renderOrder = -2; }

  // the floating title wall (hangs over the north end of the pools)
  box(G.prop, -2.7, 2.7, 2.05, 4.55, -2.74, -2.44, M.blade);
  for (const rx of [-2.3, -0.8, 0.8, 2.3]) box(G.prop, rx - 0.016, rx + 0.016, 4.55, 5.2, -2.61, -2.578, M.steel);
  wallWash(0, 3.3, -2.44, 0, 1, 5.2, 2.4, 0xfff0da, 0.16);
  textPlane(4.84, 4.84 * (700 / 1400), makeTitleWallTexture(), [0, 3.30, -2.44 + 0.016], 0, 3);
  // back face: quiet wing mark
  textPlane(1.5, 1.5 * (256 / 1024), makeChamberPlateTexture("1,632 WORKS · 2020–2026", "네 개의 관", "FOUR WINGS · A MUSEUM IN FOUR WINGS"), [0, 3.3, -2.74 - 0.016], PI, 3);

  // light shafts under the two slots
  beamYZ(-3.2, 2.7, -0.2, 4.9, 5.2, 0xfff0d8, 0.05);
  beamYZ(3.2, 2.7, -0.2, 4.9, 5.2, 0xfff0d8, 0.05);
  beamXZ(-3.2, 2.7, -0.2, 1.0, 5.2, 0xfff0d8, 0.035);
  beamXZ(3.2, 2.7, -0.2, 1.0, 5.2, 0xfff0d8, 0.035);
  floorBlade(-3.2, -0.2, 0.9, 4.6, 0xfff0d8, 0.16, 0.42, 0.08, -0.028);
  floorBlade(3.2, -0.2, 0.9, 4.6, 0xfff0d8, 0.16, 0.42, 0.08, -0.028);

  // water — two reflecting pools (shared reflection RT)
  const rtSize = 512;
  const waterRT = new THREE.WebGLRenderTarget(rtSize, rtSize, { depthBuffer: true });
  waterRT.texture.minFilter = THREE.LinearFilter;
  waterRT.texture.magFilter = THREE.LinearFilter;
  waterRT.texture.generateMipmaps = false;
  const textureMatrix = new THREE.Matrix4();
  const waterMat = waterMaterial(waterRT.texture, textureMatrix);
  const waterW = planeMesh(G.dyn, POOL_W.x1 - POOL_W.x0, POOL_W.z1 - POOL_W.z0, waterMat,
    { pos: [(POOL_W.x0 + POOL_W.x1) / 2, WATER_Y, (POOL_W.z0 + POOL_W.z1) / 2], rot: [-PI / 2, 0, 0], rawUv: true });
  const waterE = planeMesh(G.dyn, POOL_E.x1 - POOL_E.x0, POOL_E.z1 - POOL_E.z0, waterMat,
    { pos: [(POOL_E.x0 + POOL_E.x1) / 2, WATER_Y, (POOL_E.z0 + POOL_E.z1) / 2], rot: [-PI / 2, 0, 0], rawUv: true });
  waterW.renderOrder = 0; waterE.renderOrder = 0;
  const virtualCam = new THREE.PerspectiveCamera();
  virtualCam.layers.enableAll();

  // dust in the court light
  const dust = (() => {
    const N = 64;
    const pos = new Float32Array(N * 3), base = new Float32Array(N * 3);
    let sd = 4242; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < N; i++) {
      base[i * 3] = -4 + rnd() * 8; base[i * 3 + 1] = 0.4 + rnd() * 4.8; base[i * 3 + 2] = -4 + rnd() * 6.5;
      pos[i * 3] = base[i * 3]; pos[i * 3 + 1] = base[i * 3 + 1]; pos[i * 3 + 2] = base[i * 3 + 2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfff4e4, size: 0.024, map: tex.glow, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; G.dyn.add(pts);
    return { pts, base };
  })();

  // court AO along the wall bases
  ao(-2.7, 5.0, 0, -1, 3.2, 0.9, 0.42); ao(2.7, 5.0, 0, -1, 3.2, 0.9, 0.42);
  ao(-2.6, -4.6, 0, 1, 3.6, 0.9, 0.42); ao(2.6, -4.6, 0, 1, 3.6, 0.9, 0.42);
  ao(-6.4, -3.2, 1, 0, 2.7, 0.9, 0.42); ao(-6.4, 3.3, 1, 0, 3.2, 0.9, 0.42);
  ao(6.4, -3.0, -1, 0, 3.1, 0.9, 0.42); ao(6.4, 2.75, -1, 0, 4.4, 0.9, 0.42);

  // portal plates on the court walls
  textPlane(2.0, 2.0 * (320 / 1024), makePortalPlateTexture("I", "FRAME", "제1관 · 《Frame》 — 우리는 늘 갇혀 있다"),
    [-6.4 + 0.016, 3.58, -0.5], PI / 2, 3);
  textPlane(2.6, 2.6 * (320 / 1024), makePortalPlateTexture("II", "DELEGATED CONSCIOUSNESS", "제2관 · 《위임된 의식》 — 2026 · 23점"),
    [0, 3.72, -4.6 + 0.016], 0, 3);
  textPlane(2.3, 2.3 * (320 / 1024), makePortalPlateTexture("III", "MATERIAL ROOMS", "제3관 · 《무수한 입자의 떨림》 · 《장과 공》 · 《실루엣》"),
    [6.4 - 0.016, 3.42, -0.5], -PI / 2, 3);
  textPlane(2.6, 2.6 * (320 / 1024), makePortalPlateTexture("IV", "THE INVENTORY · OMA / KOOLHAAS", "제4관 · 전작 아카이브 홀 — 1,632점"),
    [0, 3.68, 5.0 - 0.016], PI, 3);

  // court light
  {
    const L = new THREE.PointLight(0xfff0dc, 42, 26, 2); L.position.set(0, 3.0, -0.2); scene.add(L);
    const D = new THREE.DirectionalLight(0xfff3e2, 0.24); D.position.set(-3, 9, 1); D.target.position.set(0, 1, -0.5); scene.add(D); scene.add(D.target);
    const L2 = new THREE.PointLight(0xffe8d0, 5, 9, 2); L2.position.set(0, 2.4, 3.4); scene.add(L2);
    const L3 = new THREE.PointLight(0xffe8d0, 4, 9, 2); L3.position.set(0, 2.4, -3.4); scene.add(L3);
  }

  /* ================================================================ 2. WING I
     TANIGUCHI — a 14° diagonal glass passage with a thin cantilevered canopy,
     a water rill at the walkway's level, then a dark stone room whose only
     bright thing is one full-height lime-plaster niche under a light slit.   */
  {
    const g = new THREE.Group();
    g.position.set(W1OX, 0, W1OZ);
    g.rotation.y = Math.atan2(W1S, W1C);   // local -Z → 14° north of west
    root.add(g);
    const wxz = (lx, lz) => w1pt(lx, lz);

    // floors: passage, threshold, room
    floorLocal(g, -1.35, 1.35, -7.0, 0.45, M.w1Floor, 0, 0.45);
    floorLocal(g, -1.35, 1.35, -7.5, -7.0, M.w1Floor, 0.006, 0.30);
    floorLocal(g, -3.1, 3.1, -12.4, -7.5, M.w1Floor, 0, 0.30);
    // rill beside the passage (local +x) + outer basalt curb
    boxL(g, 1.40, 2.55, -0.50, -0.42, -7.0, 0.0, M.poolBasin);
    boxL(g, 2.55, 2.90, -0.05, 0.52, -7.0, 0.0, M.w1Floor);
    // local water plane (shares the court reflection matrix — same height)
    extraHidden.push(planeMesh(g, 1.15, 7.0, waterMat, { pos: [1.975, WATER_Y, -3.5], rot: [-PI / 2, 0, 0], rawUv: true }));
    // glass curtain walls, thin solid-steel mullions, granite base
    for (const sx of [-1.35, 1.35]) {
      boxL(g, sx - 0.015, sx + 0.015, 0.06, 2.84, -7.0, 0.0, M.glass);
      for (let i = 0; i <= 5; i++) {
        const z = -i * 1.4;
        boxL(g, sx - 0.028, sx + 0.028, -0.02, 2.86, z - 0.028, z + 0.028, M.steel);
      }
      boxL(g, sx - 0.03, sx + 0.03, 2.80, 2.86, -7.0, 0.0, M.steel);
      boxL(g, sx - 0.04, sx + 0.04, 0.0, 0.08, -7.0, 0.0, M.steel);
    }
    // the thin cantilevered canopy (one folded horizontal plane)
    boxL(g, -2.15, 2.90, 2.86, 3.06, -6.98, 0.62, M.canopy);
    boxL(g, -2.17, -2.11, 2.82, 3.10, -6.98, 0.62, M.steel);
    boxL(g, 2.86, 2.92, 2.82, 3.10, -6.98, 0.62, M.steel);
    boxL(g, -0.05, 0.05, 2.80, 2.86, -6.98, 0.62, M.steel);

    // Frame room
    boxL(g, -3.6, 3.6, -0.05, 3.2, -12.9, -12.4, M.w1Wall);          // north
    boxL(g, -3.6, -3.1, -0.05, 3.2, -12.4, -7.0, M.w1Wall);          // west
    boxL(g, 3.1, 3.6, -0.05, 3.2, -12.4, -7.0, M.w1Wall);            // east
    boxL(g, -3.6, -1.35, -0.05, 3.2, -7.5, -7.0, M.w1Wall);          // south left
    boxL(g, 1.35, 3.6, -0.05, 3.2, -7.5, -7.0, M.w1Wall);            // south right
    boxL(g, -1.35, 1.35, 2.72, 3.2, -7.5, -7.0, M.w1Wall);           // lintel
    slabXZ(g, -3.6, 3.6, 3.2, 3.55, -12.9, -7.0, [{ x0: -1.95, x1: 1.95, z0: -12.30, z1: -12.13 }], M.w1Wall);
    planeMesh(g, 4.0, 0.5, M.skyStrip, { pos: [0, 3.57, -12.215], rot: [PI / 2, 0, 0], rawUv: true });
    // the luminous lime-plaster niche wall (full height) + slit light
    boxL(g, -2.15, 2.15, 0.0, 3.2, -12.40, -12.368, M.limePlaster);
    planeMesh(g, 4.2, 1.0, glowRectMaterial(0xfff1de, 0.032, 0.42, 0.22), { pos: [0, 2.95, -12.36], rot: [0, 0, 0], rawUv: true, order: 2 });
    planeMesh(g, 3.8, 2.0, glowSpotMaterial(0xfff1de, 0.03, 1.7), { pos: [0, 1.9, -12.35], rot: [0, 0, 0], rawUv: true, order: 2 });
    // floor pool + soft beam from the slit
    planeMesh(g, 2.8, 2.6, glowSpotMaterial(0xfff1de, 0.15, 1.6), { pos: [0, 0.016, -10.9], rot: [-PI / 2, 0, 0], rawUv: true, order: 2 });
    { const bm = beamMaterial(0xfff1de, 0.09); beamMats.push(bm);
      const bp = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), bm); bp.position.set(0, 2.1, -12.1); g.add(bp); }
    // room text: series note on the east wall, wing plate on the west wall
    textPlaneL(g, 2.1, 2.1 * (768 / 1024), makeSeriesIntroTexture("frame"), [3.1 - 0.016, 1.76, -9.85], -PI / 2, 3);
    textPlaneL(g, 1.25, 1.25 * (256 / 1024), makeChamberPlateTexture("WING I · TANIGUCHI · 2026 · 1 WORK", "Frame — We Are Always Confined", "우리는 늘 갇혀 있다"),
      [-3.1 + 0.016, 1.95, -9.55], PI / 2, 3);
    // stone bench along the east wall
    boxL(g, 1.55, 2.95, 0.0, 0.44, -8.45, -7.90, M.benchStone);
    // local AOs
    for (const [ax, az, nx, nz, w, h] of [
      [-3.1, -9.95, 1, 0, 4.6, 0.6], [3.1, -9.95, -1, 0, 4.6, 0.6],
      [-2.0, -12.4, 0, 1, 2.2, 0.6], [2.0, -12.4, 0, 1, 2.2, 0.6],
      [-2.1, -7.5, 0, 1, 2.3, 0.6], [2.1, -7.5, 0, 1, 2.3, 0.6],
    ]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), aoMaterial(0.42));
      m.position.set(ax + nx * 0.013, h / 2, az + nz * 0.013); m.rotation.y = Math.atan2(nx, nz); g.add(m);
    }
    // lights (world positions from the local frame)
    const lp = wxz(0, -9.7), sp = wxz(0, -12.1), ft = WORK_BY_ID.frame.pos;
    const L = new THREE.PointLight(0xffeedd, 4.6, 11, 2); L.position.set(lp[0], 2.7, lp[1]); scene.add(L);
    const spx = wxz(0, -10.1);
    const S = new THREE.SpotLight(0xfff4e6, 26, 10, 0.34, 0.9, 2);
    S.position.set(spx[0], 3.15, spx[1]); S.target.position.set(ft[0], 1.68, ft[2]); scene.add(S); scene.add(S.target);
    const cp = wxz(0, -3.6);
    const L2 = new THREE.PointLight(0xffe8d0, 4.0, 9, 2); L2.position.set(cp[0], 2.3, cp[1]); scene.add(L2);
    const dp = wxz(0, -6.4);
    const L3 = new THREE.PointLight(0xffe8d0, 2.4, 7, 2); L3.position.set(dp[0], 2.3, dp[1]); scene.add(L3);
  }

  /* ================================================================ 3. WING II
     KAHN + CHIPPERFIELD — four chambers of cycloid vaults. A crown slit runs
     the length of each vault; a pierced-metal wing reflector hangs below it
     and throws the light up onto the concrete shell. Pilasters carry the
     springing line; walls are rough lime plaster, the floor travertine.     */
  const W2_SPRING = 2.02;
  function cycloidVault(parent, cx, cz, W2, D, spring, mat, slitHalf = 0.085) {
    const a = W2 / (2 * Math.PI), HW = W2 / 2, N = 16;
    const yOf = (t) => spring + a * (1 - Math.cos(t));
    const tAt = (xT) => { let lo = 0, hi = Math.PI; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (a * (m - Math.sin(m)) - HW < xT) lo = m; else hi = m; } return (lo + hi) / 2; };
    const tL = tAt(-slitHalf), tR = tAt(slitHalf);
    const ranges = [[0, tL], [tR, 2 * Math.PI]];
    const pos = [], uv = [], idx = []; let base = 0;
    for (const [ta, tb] of ranges) {
      for (let i = 0; i <= N; i++) {
        const t = ta + (tb - ta) * (i / N);
        const x = cx + a * (t - Math.sin(t)) - HW, y = yOf(t);
        pos.push(x, y, cz - D / 2, x, y, cz + D / 2);
        uv.push(x / TILE, (cz - D / 2) / TILE, x / TILE, (cz + D / 2) / TILE);
      }
      for (let i = 0; i < N; i++) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      base += (N + 1) * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat); parent.add(mesh);
    return { crown: yOf(Math.PI), a };
  }
  function wingReflector(parent, cx, cz, D, crown) {
    // a shallow curved aluminium wing hanging under the crown slit
    const half = 0.62, y0 = crown - 0.46, drop = 0.17, N = 8, L = D - 0.9, z0 = cz - L / 2, z1 = cz + L / 2;
    const pos = [], uv = [], idx = []; let k = 0;
    for (let i = 0; i <= N; i++) {
      const u = -1 + 2 * i / N; const x = cx + half * u; const y = y0 + drop * (u * u);
      pos.push(x, y, z0, x, y, z1); uv.push(i / N, 0, i / N, 1);
      if (i < N) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      k += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    parent.add(new THREE.Mesh(geo, M.reflector));
    // suspension rods down from the crown
    for (const dz of [-L / 2 + 0.2, 0, L / 2 - 0.2]) {
      box(parent, cx - 0.012, cx + 0.012, y0 + drop - 0.02, crown - 0.06, cz + dz - 0.012, cz + dz + 0.012, M.steel);
    }
  }
  function vaultFloat(parent, cx, cz, D, crown) {
    // the luminous slit itself + additive wash on the shell + shaft
    planeMesh(parent, 0.22, D - 0.5, M.skyStrip, { pos: [cx, crown - 0.025, cz], rot: [PI / 2, 0, 0], rawUv: true });
    planeMesh(parent, 1.25, D - 0.7, glowRectMaterial(0xfff2dc, 0.14, 0.45, 0.1), { pos: [cx, crown - 0.06, cz], rot: [PI / 2, 0, 0], rawUv: true, order: 2 });
    floorBlade(cx, cz, 0.5, D - 1.0, 0xfff0da, 0.26, 0.42, 0.06);
    beamYZ(cx, 2.4, cz, D - 1.1, 3.0, 0xfff0da, 0.04);
  }
  function pilaster(parent, x, z, side, zdir) {
    // side: +1 means the wall is on the −x side (pilaster projects toward +x)
    const px0 = side > 0 ? x : x - 0.10, px1 = side > 0 ? x + 0.10 : x;
    box(parent, px0, px1, 0.0, W2_SPRING - 0.03, z - 0.15, z + 0.15, M.w2Wall);
    box(parent, px0 - 0.03, px1 + 0.03, W2_SPRING - 0.16, W2_SPRING - 0.02, z - 0.19, z + 0.19, M.travertine);
  }
  function corniceX(parent, x, side, z0, z1) {
    const px0 = side > 0 ? x : x - 0.06, px1 = side > 0 ? x + 0.06 : x;
    box(parent, px0, px1, W2_SPRING - 0.12, W2_SPRING - 0.03, z0 + 0.2, z1 - 0.2, M.travertine);
  }
  function archedWallZ(parent, x0, x1, yTop, z0, z1, archW, archSpring, mat) {
    // wall perpendicular to Z with a semicircular arch opening (extruded shape)
    const w = x1 - x0, h = yTop, r = archW / 2, cx = (x0 + x1) / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x0, 0); shape.lineTo(x1, 0); shape.lineTo(x1, h); shape.lineTo(x0, h); shape.lineTo(x0, 0);
    const hole = new THREE.Path();
    hole.moveTo(cx - r, 0); hole.lineTo(cx - r, archSpring);
    hole.absarc(cx, archSpring, r, Math.PI, 0, true);
    hole.lineTo(cx + r, 0); hole.lineTo(cx - r, 0);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 18 });
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, z0);
    parent.add(mesh);
    return mesh;
  }

  // floors (travertine)
  addFloorBox(-2.7, 2.7, -9.3, -5.2, M.w2Floor, 0, 0.30);
  addFloorBox(-0.85, 0.85, -9.9, -9.3, M.w2Floor, 0.006, 0.30);
  addFloorBox(-2.9, 2.9, -14.3, -9.9, M.w2Floor, 0, 0.30);
  addFloorBox(-0.85, 0.85, -14.9, -14.3, M.w2Floor, 0.006, 0.30);
  addFloorBox(-2.9, 2.9, -19.3, -14.9, M.w2Floor, 0, 0.30);
  addFloorBox(-0.85, 0.85, -19.9, -19.3, M.w2Floor, 0.006, 0.30);
  addFloorBox(-2.7, 2.7, -24.7, -19.9, M.w2Floor, 0, 0.30);

  // chamber A — walls to the springing line, pilasters, vault, reflector
  box(G.shell, -3.2, -2.7, -0.05, W2_SPRING, -9.3, -5.2, M.w2Wall);
  box(G.shell, 2.7, 3.2, -0.05, W2_SPRING, -9.3, -5.2, M.w2Wall);
  pilaster(G.shell, -2.7, -9.02, +1); pilaster(G.shell, -2.7, -5.48, +1);
  pilaster(G.shell, 2.7, -9.02, -1); pilaster(G.shell, 2.7, -5.48, -1);
  corniceX(G.shell, -2.7, +1, -9.0, -5.5); corniceX(G.shell, 2.7, -1, -9.0, -5.5);
  { const v = cycloidVault(G.shell, 0, -7.25, 5.4, 4.1, W2_SPRING, M.vault); wingReflector(G.shell, 0, -7.25, 4.1, v.crown); vaultFloat(G.shell, 0, -7.25, 4.1, v.crown); }
  box(G.prop, 1.05, 2.35, 0.0, 0.44, -5.65, -5.25, M.benchStone);
  wallWash(-2.7, 1.55, -7.25, 1, 0, 4.2, 2.4, 0xfff0da, 0.14);
  wallWash(2.7, 1.55, -7.25, -1, 0, 4.2, 2.4, 0xfff0da, 0.14);
  ao(-2.7, -7.25, 1, 0, 3.8, 0.6, 0.42); ao(2.7, -7.25, -1, 0, 3.8, 0.6, 0.42);
  { const L = new THREE.PointLight(0xfff0da, 17, 10, 2); L.position.set(0, 2.75, -7.25); scene.add(L); }

  // partition A | B
  archedWallZ(G.shell, -3.4, 3.4, 3.90, -9.9, -9.3, 1.7, 2.30, M.w2Wall);
  textPlane(1.35, 1.35 * (256 / 1024), makeChamberPlateTexture("WING II · CHAMBER I — No.01–06 · KAHN + CHIPPERFIELD", "Delegated Consciousness", "위임된 의식"),
    [0, 3.52, -9.3 + 0.016], 0, 3);

  // chamber B — wider (5.8), blade + series wall on the east
  box(G.shell, -3.4, -2.9, -0.05, W2_SPRING, -14.3, -9.9, M.w2Wall);
  box(G.shell, 2.9, 3.4, -0.05, W2_SPRING, -14.3, -9.9, M.w2Wall);
  pilaster(G.shell, -2.9, -14.02, +1); pilaster(G.shell, -2.9, -10.18, +1);
  pilaster(G.shell, 2.9, -14.02, -1); pilaster(G.shell, 2.9, -10.18, -1);
  corniceX(G.shell, -2.9, +1, -14.0, -10.2); corniceX(G.shell, 2.9, -1, -14.0, -10.2);
  { const v = cycloidVault(G.shell, 0, -12.1, 5.8, 4.4, W2_SPRING, M.vault); wingReflector(G.shell, 0, -12.1, 4.4, v.crown); vaultFloat(G.shell, 0, -12.1, 4.4, v.crown); }
  // the free-standing blade carrying No.11 and No.12
  box(G.prop, 0.68, 0.92, 0.0, 3.05, -13.2, -11.2, M.blade);
  planeMesh(G.decal, 0.56, 1.75, glowRectMaterial(0xfff0da, 0.28, 0.35, 0.08), { pos: [-0.02, 2.36, -12.2], rot: [PI / 2, 0, 0], rawUv: true, order: 2 });
  floorPool(-0.2, -12.15, 1.3, 2.3, 0xfff0da, 0.13, 1.6);
  wallWash(-2.9, 1.55, -12.1, 1, 0, 4.4, 2.4, 0xfff0da, 0.12);
  // series note (square) on the east wall
  textPlane(1.68, 1.68, makeSeriesIntroTexture("cc"), [2.9 - 0.016, 1.19, -12.0], -PI / 2, 3);
  ao(-2.9, -12.1, 1, 0, 4.1, 0.6, 0.42); ao(2.9, -12.1, -1, 0, 4.1, 0.6, 0.42);
  { const L = new THREE.PointLight(0xfff0da, 16, 10, 2); L.position.set(0, 2.78, -12.1); scene.add(L); }

  // partition B | C
  archedWallZ(G.shell, -3.4, 3.4, 3.90, -14.9, -14.3, 1.7, 2.30, M.w2Wall);
  textPlane(1.35, 1.35 * (256 / 1024), makeChamberPlateTexture("WING II · CHAMBER II — No.07–12 · KAHN + CHIPPERFIELD", "Delegated Consciousness", "위임된 의식"),
    [0, 3.52, -14.3 + 0.016], 0, 3);

  // chamber C
  box(G.shell, -3.4, -2.9, -0.05, W2_SPRING, -19.3, -14.9, M.w2Wall);
  box(G.shell, 2.9, 3.4, -0.05, W2_SPRING, -19.3, -14.9, M.w2Wall);
  pilaster(G.shell, -2.9, -19.02, +1); pilaster(G.shell, -2.9, -15.18, +1);
  pilaster(G.shell, 2.9, -19.02, -1); pilaster(G.shell, 2.9, -15.18, -1);
  corniceX(G.shell, -2.9, +1, -19.0, -15.2); corniceX(G.shell, 2.9, -1, -19.0, -15.2);
  { const v = cycloidVault(G.shell, 0, -17.1, 5.8, 4.4, W2_SPRING, M.vault); wingReflector(G.shell, 0, -17.1, 4.4, v.crown); vaultFloat(G.shell, 0, -17.1, 4.4, v.crown); }
  wallWash(-2.9, 1.55, -17.1, 1, 0, 4.4, 2.4, 0xfff0da, 0.12);
  wallWash(2.9, 1.55, -17.1, -1, 0, 4.4, 2.4, 0xfff0da, 0.12);
  ao(-2.9, -17.1, 1, 0, 4.1, 0.6, 0.42); ao(2.9, -17.1, -1, 0, 4.1, 0.6, 0.42);
  { const L = new THREE.PointLight(0xfff0da, 16, 10, 2); L.position.set(0, 2.78, -17.1); scene.add(L); }

  // partition C | D
  archedWallZ(G.shell, -3.4, 3.4, 3.90, -19.9, -19.3, 1.7, 2.30, M.w2Wall);
  textPlane(1.35, 1.35 * (256 / 1024), makeChamberPlateTexture("WING II · CHAMBER III — No.13–18 · KAHN + CHIPPERFIELD", "Delegated Consciousness", "위임된 의식"),
    [0, 3.52, -19.3 + 0.016], 0, 3);

  // chamber D — the finale (5.4 wide, 4.8 deep): No.23 on the end wall
  box(G.shell, -3.2, -2.7, -0.05, W2_SPRING, -24.7, -19.9, M.w2Wall);
  box(G.shell, 2.7, 3.2, -0.05, W2_SPRING, -24.7, -19.9, M.w2Wall);
  box(G.shell, -3.2, 3.2, -0.05, 3.90, -25.3, -24.7, M.w2Wall);       // end wall
  pilaster(G.shell, -2.7, -24.42, +1); pilaster(G.shell, -2.7, -20.18, +1);
  pilaster(G.shell, 2.7, -24.42, -1); pilaster(G.shell, 2.7, -20.18, -1);
  corniceX(G.shell, -2.7, +1, -24.4, -20.2); corniceX(G.shell, 2.7, -1, -24.4, -20.2);
  { const v = cycloidVault(G.shell, 0, -22.3, 5.4, 4.8, W2_SPRING, M.vault); wingReflector(G.shell, 0, -22.3, 4.8, v.crown); vaultFloat(G.shell, 0, -22.3, 4.8, v.crown); }
  wallWash(-2.7, 1.58, -22.3, 1, 0, 4.2, 2.4, 0xfff0da, 0.14);
  wallWash(2.7, 1.58, -22.3, -1, 0, 4.2, 2.4, 0xfff0da, 0.14);
  wallWash(0, 1.62, -24.7, 0, 1, 2.4, 2.3, 0xfff0da, 0.18);
  textPlane(1.35, 1.35 * (256 / 1024), makeChamberPlateTexture("WING II · CHAMBER IV — No.19–23 · FINALE", "Delegated Consciousness", "위임된 의식"),
    [0, 3.28, -24.7 + 0.016], 0, 3);
  ao(-2.7, -22.3, 1, 0, 4.4, 0.6, 0.42); ao(2.7, -22.3, -1, 0, 4.4, 0.6, 0.42);
  ao(0, -24.7, 0, 1, 4.2, 0.6, 0.42);
  { const L = new THREE.PointLight(0xfff0da, 17, 10, 2); L.position.set(0, 2.75, -22.3); scene.add(L); }

  // the roof slab above the vaults (closes the wing, carries nothing else)
  box(G.shell, -3.45, 3.45, 3.90, 4.12, -25.3, -5.2, M.w2Wall);

  /* ================================================================ 4. WING III
     ZUMTHOR — three gneiss rooms, charred timber ribs, a thin seam of warm
     light where wall meets ceiling, and one small slot. Close, dark, quiet. */
  function timberRibs(x0, x1, z0, z1, yFloor, spacing = 0.52) {
    const n = Math.floor((z1 - z0) / spacing);
    for (let i = 1; i <= n; i++) {
      const z = z0 + (z1 - z0) * i / (n + 1);
      box(G.shell, x0, x1, yFloor - 0.22, yFloor, z - 0.055, z + 0.055, M.timberCeil);
    }
  }
  // --- Room A : 7.6..13.6 × −3.2..2.2, h 3.5
  addFloorBox(7.6, 13.6, -3.2, 2.2, M.gneissFloor, 0, 0.30);
  box(G.shell, 7.0, 14.1, -0.05, 3.5, -3.7, -3.2, M.gneiss);                        // north
  wallX(G.shell, 7.0, 7.6, -0.05, 3.5, -3.2, 2.2, M.gneiss, { a0: -1.5, a1: 0.5, top: 2.65 });   // west (door)
  box(G.shell, 13.6, 14.1, -0.05, 3.5, -3.2, 2.2, M.gneiss);                        // east
  wallZ(G.shell, 7.0, 13.6, -0.05, 3.5, 2.2, 2.7, M.gneiss, { a0: 9.5, a1: 11.1, top: 2.5 });    // south (door to B; meets Room C north wall)
  slabXZ(G.shell, 7.0, 14.1, 3.5, 3.8, -3.7, 2.7, [
    { x0: 10.0, x1: 12.5, z0: -3.06, z1: -2.76 },
    { x0: 12.32, x1: 12.62, z0: -1.6, z1: 0.6 },
  ], M.timberCeil);
  skyStrip(11.25, -2.91, 2.9, 0.8, 3.82);
  skyStrip(12.47, -0.5, 0.8, 2.6, 3.82);
  timberRibs(7.6, 13.6, -3.2, 2.2, 3.5);
  planeMesh(G.prop, 5.9, 0.05, M.baseLight, { pos: [10.6, 3.39, -3.2 + 0.012], rot: [0, 0, 0], rawUv: true });
  planeMesh(G.prop, 5.9, 0.05, M.baseLight, { pos: [10.6, 3.39, 2.2 - 0.012], rot: [0, PI, 0], rawUv: true });
  floorPool(10.7, -0.5, 3.4, 3.4, 0xffd9b0, 0.14, 1.6);
  textPlane(1.32, 1.32 * (256 / 1024), makeChamberPlateTexture("WING III · ROOM A · ZUMTHOR", "Tremors of Countless Particles", "무수한 입자의 떨림 · 《정원》 · 《채움, 비움》"),
    [8.78, 2.02, -3.2 + 0.016], 0, 3);
  textPlane(1.5, 1.5 * (768 / 1024), makeSeriesIntroTexture("tp"), [8.56, 1.74, 2.2 - 0.016], PI, 3);
  box(G.prop, 8.20, 9.45, 0.0, 0.42, 0.55, 0.98, M.benchDark);
  ao(7.6, 0.4, 1, 0, 2.4, 0.55, 0.5); ao(13.6, -0.5, -1, 0, 5.0, 0.55, 0.5);
  ao(10.4, -3.2, 0, 1, 2.6, 0.55, 0.5);
  { const L = new THREE.PointLight(0xffd9b0, 8.5, 9.5, 2); L.position.set(10.4, 2.7, -0.5); scene.add(L);
    const S = new THREE.SpotLight(0xffe0bc, 24, 8, 0.6, 0.92, 2); S.position.set(12.75, 3.25, -0.55); S.target.position.set(13.55, 1.78, -0.55); scene.add(S); scene.add(S.target);
    const S2 = new THREE.SpotLight(0xffe0bc, 16, 8, 0.58, 0.92, 2); S2.position.set(10.4, 3.3, -2.6); S2.target.position.set(10.4, 1.64, -3.15); scene.add(S2); scene.add(S2.target); }

  // --- Room B : 8.1..13.1 × 2.7..7.9, h 3.4
  addFloorBox(8.1, 13.1, 2.7, 7.9, M.gneissFloor, 0, 0.30);
  box(G.shell, 7.6, 8.1, -0.05, 3.4, 2.7, 7.9, M.gneiss);                          // west
  wallX(G.shell, 13.1, 13.6, -0.05, 3.4, 2.7, 7.9, M.gneiss, { a0: 4.4, a1: 6.2, top: 2.45 });    // east (door to C)
  box(G.shell, 7.6, 13.6, -0.05, 3.4, 7.9, 8.4, M.gneiss);                          // south
  slabXZ(G.shell, 7.6, 13.6, 3.4, 3.7, 2.7, 8.4, [{ x0: 12.08, x1: 12.38, z0: 4.4, z1: 6.0 }], M.timberCeil);
  skyStrip(12.23, 5.2, 0.8, 2.1, 3.72);
  timberRibs(8.1, 13.1, 2.7, 7.9, 3.4);
  planeMesh(G.prop, 4.7, 0.05, M.baseLight, { pos: [10.6, 3.29, 2.7 + 0.012], rot: [0, 0, 0], rawUv: true });
  floorPool(10.6, 5.3, 3.0, 3.2, 0xffd9b0, 0.13, 1.6);
  textPlane(1.5, 1.5 * (256 / 1024), makeChamberPlateTexture("WING III · ROOM B · ZUMTHOR", "Contemplation · Flow · Drawing In · Field and Void", "사색 · 흐름 · 끌어들임 · 장과 공"),
    [10.6, 2.02, 7.9 - 0.016], PI, 3);
  box(G.prop, 9.25, 10.45, 0.0, 0.42, 5.36, 5.80, M.benchDark);
  ao(8.1, 5.3, 1, 0, 4.3, 0.55, 0.5); ao(13.1, 5.3, -1, 0, 4.3, 0.55, 0.5);
  ao(10.6, 7.9, 0, -1, 4.4, 0.55, 0.5);
  { const L = new THREE.PointLight(0xffd9b0, 8.0, 9, 2); L.position.set(10.6, 2.65, 5.3); scene.add(L);
    const S = new THREE.SpotLight(0xffe0bc, 24, 8, 0.6, 0.92, 2); S.position.set(12.7, 3.15, 5.2); S.target.position.set(13.05, 1.68, 5.2); scene.add(S); scene.add(S.target);
    const S2 = new THREE.SpotLight(0xffe0bc, 16, 7, 0.58, 0.92, 2); S2.position.set(8.6, 3.15, 5.0); S2.target.position.set(8.15, 1.64, 5.0); scene.add(S2); scene.add(S2.target); }

  // --- Room C : 13.6..18.6 × 2.7..8.1, h 3.3 (Silhouette 2020, four works)
  addFloorBox(13.6, 18.6, 2.7, 8.1, M.oakFloor, 0, 0.30);
  box(G.shell, 13.6, 18.6, -0.05, 3.3, 2.2, 2.7, M.gneiss);                          // north
  box(G.shell, 18.6, 19.1, -0.05, 3.3, 2.2, 8.1, M.gneiss);                          // east
  box(G.shell, 13.6, 19.1, -0.05, 3.3, 8.1, 8.6, M.gneiss);                          // south
  slabXZ(G.shell, 13.6, 19.1, 3.3, 3.6, 2.2, 8.6, [{ x0: 18.22, x1: 18.48, z0: 4.15, z1: 6.95 }], M.timberCeil);
  skyStrip(18.35, 5.55, 0.8, 3.2, 3.62);
  timberRibs(13.6, 18.6, 2.7, 8.1, 3.3);
  planeMesh(G.prop, 4.9, 0.05, M.baseLight, { pos: [16.1, 3.19, 2.7 + 0.012], rot: [0, 0, 0], rawUv: true });
  floorPool(16.1, 5.4, 3.0, 3.2, 0xffd9b0, 0.12, 1.6);
  textPlane(1.52, 1.52 * (256 / 1024), makeChamberPlateTexture("WING III · ROOM C · SILHOUETTE (2020)", "선택 · 운명 · 걱정 · 꿈", "실루엣 연작 — 치수 미기록 · 아카이브 스케일"),
    [15.55, 2.2, 2.7 + 0.016], 0, 3);
  textPlane(1.45, 1.45 * (768 / 1024), makeSeriesIntroTexture("sil"), [16.3, 1.78, 8.1 - 0.016], PI, 3);
  box(G.prop, 14.40, 15.45, 0.0, 0.42, 2.96, 3.36, M.benchDark);
  ao(18.6, 5.4, -1, 0, 4.6, 0.55, 0.5); ao(16.1, 8.1, 0, -1, 4.4, 0.55, 0.5);
  { const L = new THREE.PointLight(0xffd9b0, 6.5, 8, 2); L.position.set(16.1, 2.6, 5.4); scene.add(L);
    const S = new THREE.SpotLight(0xffe0bc, 22, 8, 0.62, 0.92, 2); S.position.set(17.9, 3.05, 5.4); S.target.position.set(18.55, 1.55, 5.55); scene.add(S); scene.add(S.target); }

  /* ================================================================ 5. WING IV
     V5 «SUBLIME — THE INVENTORY» — 21.5 m cathedral atrium for 1,632 works.
     Built by buildW4Sublime() below: megastructure pillars, coffered skylights,
     volumetric shafts, mirror floor, cantilever boxes, suspended towers,
     diagonal sky bridge and the north tower wall.                            */
  const w4Sublime = buildW4Sublime({ G, root, scene, renderer, M, tex, waterRT, textureMatrix, extraHidden, floorMeshes });

  /* ============================================================ 6. AMBIENT */
  scene.add(new THREE.HemisphereLight(0xece6da, 0x15130f, 0.16));

  /* ============================================================ 7. WORKS */
  const loadTex = (id) => {
    const t = new THREE.Texture(images[id]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    return t;
  };
  function addArtwork(work, arc) {
    const isArc = !!arc;
    const pos = isArc ? arc.pos : work.pos;
    const yaw = isArc ? arc.yaw : work.yaw;
    const [mx, my, mz] = pos;
    const nx = Math.sin(yaw), nz = Math.cos(yaw);
    const rotY = yaw;
    const [w, h] = [work.w, work.h];
    const g = new THREE.Group(); G.art.add(g);

    const map = loadTex(work.id);
    if (work.crop) {
      map.repeat.set(work.crop[2], work.crop[3]); map.offset.set(work.crop[0], work.crop[1]);
    } else {
      const img = images[work.id];
      const imgAspect = img ? img.width / img.height : w / h;
      const artAspect = w / h;
      if (img && Math.abs(imgAspect - artAspect) / artAspect > 0.005) {
        if (imgAspect > artAspect) { const s = artAspect / imgAspect; map.repeat.set(s, 1); map.offset.set((1 - s) / 2, 0); }
        else { const s = imgAspect / artAspect; map.repeat.set(1, s); map.offset.set(0, (1 - s) / 2); }
      }
    }
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    map.needsUpdate = true;

    const style = isArc ? "arc" : work.wing;
    const frameW = style === "w3" ? 0.045 : style === "arc" ? 0.026 : style === "w1" ? 0.036 : 0.030;
    const backingMat = style === "w3" ? M.frameOak : style === "arc" ? M.frameBrass : M.frameDark;
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + frameW * 2, h + frameW * 2, 0.032), backingMat);
    back.position.set(mx - nx * 0.024, my, mz - nz * 0.024);
    back.rotation.y = rotY;
    g.add(back);

    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: true, color: 0xfafafa }));
    art.position.set(mx, my, mz);
    art.rotation.y = rotY;
    art.name = (isArc ? "arc-" : "work-") + work.id;
    g.add(art);
    artMeshes.push({ mesh: art, id: work.id, place: isArc ? "archive" : "main" });

    // wall wash behind the work (14 mm off the wall = 33 mm behind the art plane)
    const op = style === "w3" ? 0.34 : style === "w2" ? 0.34 : style === "arc" ? 0.16 : 0.22;
    const glowW = Math.max(w + 1.0, 1.1), glowH = Math.max(h + 0.9, 1.0);
    planeMesh(G.decal, glowW, glowH, glowSpotMaterial(style === "w1" ? 0xfff4e8 : 0xfff0da, op, 1.8), {
      pos: [mx - nx * 0.033, my + 0.04, mz - nz * 0.033], rot: [0, rotY, 0], rawUv: true, order: 2,
    });

    let label = null;
    if (isArc) {
      label = planeMesh(g, 0.175, 0.066, new THREE.MeshBasicMaterial({ map: makeArchiveTagTexture(work), toneMapped: true }), {
        pos: [mx - nx * 0.035, my - h / 2 - 0.055, mz - nz * 0.035], rot: [0, rotY, 0], rawUv: true,
      });
    } else {
      const side = work.labelSide || 1;
      const rx = nz * side, rz = -nx * side;
      const off = w / 2 + frameW + 0.12 + 0.16;
      label = planeMesh(g, 0.27, 0.135, new THREE.MeshBasicMaterial({ map: makeLabelTexture(work), toneMapped: true, color: 0xe4dfd4 }), {
        pos: [mx + rx * off + nx * 0.016, 1.30, mz + rz * off + nz * 0.016], rot: [0, rotY, 0], rawUv: true,
      });
    }

    workInfo[(isArc ? "arc:" : "main:") + work.id] = {
      id: work.id, mesh: art, center: new THREE.Vector3(mx, my, mz),
      normal: new THREE.Vector3(nx, 0, nz), width: w, height: h, label, place: isArc ? "archive" : "main",
    };
  }
  for (const work of WORKS) addArtwork(work, null);
  /* Wing IV: 1,632 works as 7 atlas InstancedMeshes (≤ 7 draw calls) */
  const archiveInstanced = buildArchiveInstances(atlases, atlasBlobs, renderer);
  for (const m of archiveInstanced.list) G.art.add(m);

  /* ============================================================ 8. TICK */
  const REFLECT_HIDDEN = [G.dyn, G.decal, ...courtFloorMeshes, ...extraHidden];
  const _n = new THREE.Vector3(), _rp = new THREE.Vector3(), _cp = new THREE.Vector3();
  const _view = new THREE.Vector3(), _look = new THREE.Vector3(), _target = new THREE.Vector3();
  const _rot = new THREE.Matrix4();

  function renderReflection(camera) {
    const p = camera.position;
    const inCourt = p.z > -6.8 && p.z < 5.3 && p.x > -14.5 && p.x < 7.6;
    const inW4 = p.z >= 5.0 && p.z < 38.0 && p.x > -15.0 && p.x < 15.0;
    if (!inCourt && !inW4) return;
    camera.updateMatrixWorld();
    waterW.updateMatrixWorld();
    _n.set(0, 0, 1).applyMatrix4(_rot.extractRotation(waterW.matrixWorld));
    _rp.setFromMatrixPosition(waterW.matrixWorld);
    _cp.setFromMatrixPosition(camera.matrixWorld);
    _view.copy(_rp).sub(_cp);
    if (_view.dot(_n) > 0) return;
    _view.reflect(_n).negate().add(_rp);
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(_cp);
    _target.copy(_rp).sub(_look).reflect(_n).negate().add(_rp);
    virtualCam.position.copy(_view);
    virtualCam.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n);
    virtualCam.lookAt(_target);
    virtualCam.near = camera.near; virtualCam.far = camera.far;
    virtualCam.updateMatrixWorld();
    virtualCam.projectionMatrix.copy(camera.projectionMatrix);
    virtualCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCam.projectionMatrix);
    textureMatrix.multiply(virtualCam.matrixWorldInverse);
    const wasVisible = REFLECT_HIDDEN.map((o) => o.visible);
    REFLECT_HIDDEN.forEach((o) => { o.visible = false; });
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(waterRT);
    renderer.clear();
    renderer.render(scene, virtualCam);
    renderer.setRenderTarget(prevTarget);
    REFLECT_HIDDEN.forEach((o, i) => { o.visible = wasVisible[i]; });
  }

  function tick(time, camera) {
    for (const sm of skyMats) sm.uniforms.uTime.value = time;
    waterMat.uniforms.uTime.value = time;
    if (camera) waterMat.uniforms.uCamPos.value.copy(camera.position);
    if (w4Sublime) {
      w4Sublime.mirrorMat.uniforms.uTime.value = time;
      if (camera) w4Sublime.mirrorMat.uniforms.uCamPos.value.copy(camera.position);
      w4Sublime.tick(time);
    }
    for (const bm of beamMats) bm.uniforms.uTime.value = time;
    const arr = dust.pts.geometry.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = dust.base[i], by = dust.base[i + 1], bz = dust.base[i + 2];
      arr[i] = bx + Math.sin(time * 0.11 + by * 1.7) * 0.22;
      arr[i + 1] = by + Math.sin(time * 0.07 + bx * 2.3) * 0.28;
      arr[i + 2] = bz + Math.cos(time * 0.09 + bx * 1.3) * 0.22;
    }
    dust.pts.geometry.attributes.position.needsUpdate = true;
    if (camera) renderReflection(camera);
  }

  return {
    root, groups: G, tex, materials: M, workInfo, floorMeshes, artMeshes,
    archiveInstanced, archiveSheets: archiveInstanced.sheets, archiveStats: archiveInstanced.info,
    archiveTextures: archiveInstanced.textures,
    tick, water: waterW, dust, skyMat, sublime: w4Sublime,
  };
}

/* ===========================================================================
   V5 «SUBLIME — THE INVENTORY» · Wing IV
   A 24.4 x 30.0 x 21.5 m cathedral atrium for 1,632 works:
     · 8 megastructure pillars (1.9 m plinth, 1.44 m shaft, 2.24 m capital) on a
       6 m bay rhythm, concrete beams, 5 coffered steel skylights at 21.5 m;
     · 5 volumetric light shafts falling 20 m to a polished black granite mirror
       floor (planar reflection RT);
     · 4 cantilevered black-steel archive boxes hung from the roof by tension rods;
     · 2 suspended archive towers — vertical monoliths carrying works on both faces;
     · one diagonal sky bridge cutting across the nave at 9–10.6 m;
     · a 24.4 m wide north tower wall carrying 640 works, crowned by a bronze
       1,632 TOTAL WORKS plaque at 18 m.
   =========================================================================== */
function buildW4Sublime({ G, root, scene, renderer, M, tex, waterRT, textureMatrix, extraHidden, floorMeshes }) {
  const A = W4V5;
  const X0 = A.X0, X1 = A.X1, Z0 = A.Z0, Z1 = A.Z1, H = A.H;
  const PI = Math.PI;

  const concrete = new THREE.MeshStandardMaterial({ map: tex.archiveWall, color: 0x7e7e8a, roughness: 0.74, metalness: 0.06, envMapIntensity: 0.32 });
  const concreteCol = new THREE.MeshStandardMaterial({ map: tex.concreteDark, color: 0x85858f, roughness: 0.70, metalness: 0.05, envMapIntensity: 0.30 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.basaltFloor, color: 0x8d8f99, roughness: 0.34, metalness: 0.12, envMapIntensity: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.archiveWall, color: 0x666671, roughness: 0.8, metalness: 0.03, envMapIntensity: 0.15 });
  const bodyMat = new THREE.MeshStandardMaterial({ map: tex.steelDark, color: 0x7b8192, roughness: 0.42, metalness: 0.62, envMapIntensity: 0.55 });
  const northMat = new THREE.MeshStandardMaterial({ map: tex.archiveWall, color: 0x6c6c77, roughness: 0.76, metalness: 0.05, envMapIntensity: 0.22 });
  const steel = M.archiveSteel;
  const deck = M.archiveSteelDeck;
  const brass = M.brass;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd6a0, toneMapped: false });
  const glowMatCool = new THREE.MeshBasicMaterial({ color: 0xffe8c8, toneMapped: false });

  const localBeams = [];
  const skyM = skyMaterial();

  /* ------------------------------------------------------------------ FLOOR */
  const NX = A.notchX, RZ = A.returnZ;
  // L-shaped hall floor: x > 6.8, z < 8.45 is removed (Wing III occupies that corner)
  const mainFloorParts = slabXZ(G.shell, X0 - 1.3, X1 + 1.3, -0.55, 0, Z0 - 0.45, Z1 + 1.25,
    [{ x0: NX - 0.006, x1: X1 + 1.3, z0: Z0 - 0.50, z1: RZ - 0.285 }], floorMat);
  for (const m of mainFloorParts) { m.userData.floor = true; floorMeshes.push(m); extraHidden.push(m); }

  const mirrorMat = mirrorMaterial(waterRT.texture, textureMatrix);
  const MR = A.mirror;
  const mirror = planeMesh(G.shell, MR.x1 - MR.x0, MR.z1 - MR.z0, mirrorMat, {
    pos: [(MR.x0 + MR.x1) / 2, MR.y, (MR.z0 + MR.z1) / 2], rot: [-PI / 2, 0, 0], rawUv: true, name: "w4-mirror",
  });
  mirror.userData.floor = true; floorMeshes.push(mirror); extraHidden.push(mirror);

  // brass inlay boundary around the mirror floor + transverse bay lines
  box(G.prop, MR.x0 - 0.07, MR.x0, -0.04, 0.016, MR.z0, MR.z1, brass);
  box(G.prop, MR.x1, MR.x1 + 0.07, -0.04, 0.016, MR.z0, MR.z1, brass);
  box(G.prop, MR.x0, MR.x1, -0.04, 0.015, MR.z0 - 0.05, MR.z0, brass);
  box(G.prop, MR.x0, MR.x1, -0.04, 0.015, MR.z1, MR.z1 + 0.05, brass);
  for (const pz of A.pillars.map((p) => p[1]).filter((v, i, a) => a.indexOf(v) === i)) {
    box(G.prop, MR.x0, MR.x1, -0.04, 0.0145, pz - 0.016, pz + 0.016, brass);
  }

  /* ------------------------------------------------------------------ WALLS */
  const ph = A.portal.halfW, ptop = A.portal.h;
  // south wall (interior face z = Z0) — spans only x X0..6.8 (the hall is L-shaped)
  box(G.shell, X0, -ph, -0.05, H + 0.48, Z0 - 0.38, Z0, concrete);
  box(G.shell, ph, NX, -0.05, H + 0.48, Z0 - 0.38, Z0, concrete);
  box(G.shell, -ph, ph, ptop, H + 0.48, Z0 - 0.38, Z0, concrete);
  // notch side wall x = 6.8 (z 5.62..8.50), facing the hall on its west side
  box(G.shell, NX, NX + 0.30, -0.04, H + 0.46, Z0 - 0.38, RZ - 0.28, concrete);
  // east return wall above Wing III (interior face z = 8.78, faces north)
  box(G.shell, NX + 0.30, X1, -0.06, H + 0.50, RZ - 0.28, RZ, concrete);
  // east wall starts at the return wall; west wall runs full length
  box(G.shell, X1, X1 + 1.2, -0.07, H + 0.50, RZ - 0.28, Z1 + 1.2, concrete);
  box(G.shell, X0 - 1.2, X0, -0.08, H + 0.51, Z0 - 0.38, Z1 + 1.2, concrete);
  // north tower wall (interior face z = Z1)
  box(G.shell, X0, X1, -0.09, H + 0.52, Z1, Z1 + 1.2, northMat);

  // bronze portal reveal (inside the opening)
  box(G.prop, -ph, -ph + 0.045, -0.01, ptop, Z0 - 0.40, Z0 + 0.03, brass);
  box(G.prop, ph - 0.045, ph, -0.01, ptop, Z0 - 0.40, Z0 + 0.03, brass);
  box(G.prop, -ph + 0.045, ph - 0.045, ptop - 0.045, ptop, Z0 - 0.40, Z0 + 0.03, brass);
  // threshold shadow line (dark steel) inside the portal
  box(G.prop, -ph + 0.02, ph - 0.02, -0.02, 0.010, Z0 - 0.05, Z0 + 0.06, steel);

  /* ---------------------------------------------------------------- PILLARS */
  for (const [px, pz] of A.pillars) {
    // plinth, shaft, capital
    box(G.shell, px - 0.97, px + 0.97, -0.06, 0.56, pz - 0.97, pz + 0.97, concreteCol);
    box(G.shell, px - 0.72, px + 0.72, 0.56, 20.0, pz - 0.72, pz + 0.72, concreteCol);
    box(G.shell, px - 1.12, px + 1.12, 19.6, 20.26, pz - 1.12, pz + 1.12, concreteCol);
    // vertical bronze reveal on the nave-facing side
    if (px > 0) box(G.prop, px - 0.735, px - 0.72, 1.5, 19.25, pz - 0.035, pz + 0.035, brass);
    else box(G.prop, px + 0.72, px + 0.735, 1.5, 19.25, pz - 0.035, pz + 0.035, brass);
    // horizontal bronze band (south face, visible from the entry)
    box(G.prop, px - 0.70, px + 0.70, 5.52, 5.58, pz - 0.745, pz - 0.72, brass);
    // longitudinal tie beam running north–south over the pillar line
    box(G.shell, px - 0.45, px + 0.45, 20.0, H, Z0, Z1, concreteCol);
    // soft base AO decal (three sides)
    for (const [nx, nz, w] of [[0, -1, 1.9], [1, 0, 1.9], [-1, 0, 1.9]]) {
      if (px > 0 && nx > 0) continue;
      if (px < 0 && nx < 0) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.7), aoMaterial(0.5));
      m.position.set(px + nx * 0.975, 0.35, pz + nz * 0.975);
      m.rotation.y = Math.atan2(nx, nz); m.renderOrder = 1; G.decal.add(m);
    }
  }
  // wall pilasters on east / west walls at every bay line
  for (const pz of [12, 18, 24, 30]) {
    box(G.shell, X1 - 0.36, X1, -0.06, H, pz - 0.45, pz + 0.45, concreteCol);
    box(G.shell, X0, X0 + 0.36, -0.06, H, pz - 0.45, pz + 0.45, concreteCol);
    // pilaster capital
    box(G.shell, X1 - 0.50, X1 + 0.01, 5.34, 5.52, pz - 0.56, pz + 0.56, concreteCol);
    box(G.shell, X0 - 0.01, X0 + 0.50, 5.34, 5.52, pz - 0.56, pz + 0.56, concreteCol);
  }
  // transverse concrete beams across the nave at bay lines
  for (const pz of [12, 18, 24, 30]) {
    box(G.shell, -6.38, 6.38, 19.86, H - 0.02, pz - 0.40, pz + 0.40, concreteCol);
  }

  /* ---------------------------------------------------- ROOF + SKYLIGHTS */
  const holes = A.skylights.map(([sx0, sx1, sz0, sz1]) => ({ x0: sx0, x1: sx1, z0: sz0, z1: sz1 }));
  holes.push({ x0: NX - 0.05, x1: X1 + 1.15, z0: Z0 - 0.34, z1: RZ });   // notch above Wing III
  slabXZ(G.shell, X0 - 1.15, X1 + 1.15, H, H + 1.0, Z0 - 0.34, Z1 + 1.15, holes, roofMat);

  const dustBase = [], dustPos = [];
  let rngState = 90731;
  const rnd = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };

  for (const [sx0, sx1, sz0, sz1] of A.skylights) {
    const cx = (sx0 + sx1) / 2, cz = (sz0 + sz1) / 2, dx = sx1 - sx0, dz = sz1 - sz0;
    // deep concrete / steel fascia frame around each opening
    box(G.shell, sx0 - 0.44, sx1 + 0.44, H - 0.58, H, sz0 - 0.44, sz0, steel);
    box(G.shell, sx0 - 0.44, sx1 + 0.44, H - 0.58, H, sz1, sz1 + 0.44, steel);
    box(G.shell, sx0 - 0.44, sx0, H - 0.58, H - 0.004, sz0, sz1, steel);
    box(G.shell, sx1, sx1 + 0.44, H - 0.58, H - 0.004, sz0, sz1, steel);
    // brass bead on the inner edge of the frame
    box(G.prop, sx0, sx0 + 0.03, H - 0.54, H - 0.47, sz0, sz1, brass);
    box(G.prop, sx1 - 0.03, sx1, H - 0.54, H - 0.47, sz0, sz1, brass);

    // luminous sky plane set 0.86 m above the roof
    planeMesh(G.prop, dx, dz, skyM, { pos: [cx, H + 0.86, cz], rot: [PI / 2, 0, 0], rawUv: true, order: -2 });
    // warm glow just under the opening
    planeMesh(G.prop, dx - 0.3, dz - 0.3, glowRectMaterial(0xfff2dc, 0.15, 0.20, 0.20, 1.0), {
      pos: [cx, H - 0.60, cz], rot: [PI / 2, 0, 0], rawUv: true, order: 2,
    });

    // deep steel waffle-grid (coffered skylight): beams along X (top H-0.02) and along Z (top H-0.06)
    for (let zz = sz0 + 0.52; zz < sz1 - 0.2; zz += 0.78) {
      box(G.prop, sx0, sx1, H - 0.40, H - 0.02, zz - 0.055, zz + 0.055, steel);
    }
    for (let xx = sx0 + 0.52; xx < sx1 - 0.2; xx += 0.78) {
      box(G.prop, xx - 0.055, xx + 0.055, H - 0.42, H - 0.06, sz0, sz1, steel);
    }

    // ---- VOLUMETRIC LIGHT SHAFT: four crossed additive planes, 20 m tall
    // hollow frustum shell (square prism, 4 radial segments rotated 45°): fresnel edges glow,
    // the centre of the column stays transparent so the works behind are never washed out.
    const shellMat = shaftShellMaterial(0xffdfb2, 0.42);
    localBeams.push(shellMat);
    const sh = 20.4;
    const cgeo = new THREE.CylinderGeometry(1.0, 1.16, 1.0, 4, 1, true);
    cgeo.rotateY(PI / 4);
    const shell = new THREE.Mesh(cgeo, shellMat);
    shell.position.set(cx, 0.25 + sh / 2, cz);
    shell.scale.set((dx / 2) * Math.SQRT2, sh, (dz / 2) * Math.SQRT2);
    shell.renderOrder = 4;
    G.dyn.add(shell);
    // a breath of inner body + one crossed plane so the column reads from every angle
    const bodyMatS = shaftShellMaterial(0xffdfb2, 0.10);
    const bm = volumetricShaftMaterial(0xffdfb2, 0.17);
    localBeams.push(bodyMatS, bm);
    const core = planeMesh(G.dyn, dx - 0.7, sh, bm, { pos: [cx, 0.25 + sh / 2, cz], rot: [0, 0, 0], rawUv: true, order: 4 });
    const core2 = planeMesh(G.dyn, dz - 0.5, sh, bm, { pos: [cx, 0.25 + sh / 2, cz], rot: [0, PI / 2, 0], rawUv: true, order: 4 });

    // pool of light on the mirror floor
    planeMesh(G.decal, dx + 1.0, dz + 1.0, glowSpotMaterial(0xffedcf, 0.16, 1.7), {
      pos: [cx, 0.019, cz], rot: [-PI / 2, 0, 0], rawUv: true, order: 2,
    });

    // dust motes drifting in the shaft
    for (let i = 0; i < 90; i++) {
      dustBase.push(cx + (rnd() - 0.5) * (dx + 0.2), 0.3 + rnd() * 19.6, cz + (rnd() - 0.5) * (dz + 0.2));
    }
  }

  /* ------------------------------------------------------ CANTILEVER BOXES */
  const cantDefs = [
    ["c_e1", A.cantilevers.e1, "CANTILEVER E1 · 2024–2025 · 35 works", "Stack E1 — 2024–2025", "캔틸레버 E1 · 35점"],
    ["c_w1", A.cantilevers.w1, "CANTILEVER W1 · 2025 · 35 works", "Stack W1 — 2025", "캔틸레버 W1 · 35점"],
    ["c_e2", A.cantilevers.e2, "CANTILEVER E2 · 2025–2026 · 28 works", "Stack E2 — 2025–2026", "캔틸레버 E2 · 28점"],
    ["c_w2", A.cantilevers.w2, "CANTILEVER W2 · 2025–2026 · 28 works", "Stack W2 — 2025–2026", "캔틸레버 W2 · 28점"],
  ];
  for (const [cid, b, pTop, pEn, pKo] of cantDefs) {
    const east = b.x1 > 0;                    // east boxes front face is x0; west boxes front face is x1
    const fx = east ? b.x0 : b.x1;            // nave-facing work face
    const out = east ? -1 : 1;                // direction from box toward the nave
    // main volume
    box(G.shell, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, bodyMat);
    // edge girder under the work face + top cornice
    box(G.shell, Math.min(fx, fx + out * 0.14), Math.max(fx, fx + out * 0.14), b.y0 - 0.16, b.y0, b.z0 - 0.06, b.z1 + 0.06, steel);
    box(G.shell, Math.min(fx, fx + out * 0.10), Math.max(fx, fx + out * 0.10), b.y1, b.y1 + 0.10, b.z0 - 0.05, b.z1 + 0.05, steel);
    // deep longitudinal plate beams under the cantilever (so the underside reads as structure, not a void)
    const ux0 = Math.min(fx - out * 0.14, east ? b.x1 : b.x0);
    const ux1 = Math.max(fx - out * 0.14, east ? b.x1 : b.x0);
    for (const t of [0.22, 0.5, 0.78]) {
      const zc = b.z0 + (b.z1 - b.z0) * t;
      box(G.shell, ux0, ux1, b.y0 - 0.26, b.y0 - 0.004, zc - 0.07, zc + 0.07, steel);
    }
    // two warm cove strips under the slab
    for (const t of [0.35, 0.65]) {
      const zc = b.z0 + (b.z1 - b.z0) * t;
      box(G.prop, ux0 + 0.2, ux1 - 0.2, b.y0 - 0.285, b.y0 - 0.265, zc - 0.02, zc + 0.02, glowMat);
    }
    // vertical steel ribs on south and north faces (away from the work plane)
    for (const t of [0.25, 0.5, 0.75]) {
      const rx = b.x0 + (b.x1 - b.x0) * t;
      box(G.shell, rx - 0.055, rx + 0.055, b.y0 - 0.16, b.y1 + 0.10, b.z0 - 0.11, b.z0, steel);
      box(G.shell, rx - 0.055, rx + 0.055, b.y0 - 0.16, b.y1 + 0.10, b.z1, b.z1 + 0.11, steel);
    }
    // a warm linear light under the front edge
    box(G.prop, Math.min(fx + out * 0.145, fx + out * 0.165), Math.max(fx + out * 0.145, fx + out * 0.165),
      b.y0 - 0.15, b.y0 - 0.12, b.z0 + 0.12, b.z1 - 0.12, glowMat);
    // suspension tension rods to the roof
    for (const rz of [b.z0 + 0.42, b.z1 - 0.42]) {
      const rx = fx + out * -0.16;   // 16 cm inside the front edge
      box(G.prop, rx - 0.026, rx + 0.026, b.y1 + 0.10, H - 0.03, rz - 0.026, rz + 0.026, steel);
    }
    // bronze-bordered label plate on the south face
    const lw = 2.05, lh = lw * (256 / 1024), lx = (b.x0 + b.x1) / 2;
    const labelMat = new THREE.MeshBasicMaterial({ map: makeChamberPlateTexture(pTop, pEn, pKo), transparent: true, depthWrite: false, toneMapped: true });
    planeMesh(G.art, lw, lh, labelMat, { pos: [lx, b.y1 - 0.42, b.z0 - 0.115], rot: [0, PI, 0], rawUv: true, order: 3 });
    // 2 small warm spot lights grazing the cantilever from below (only for the two lower boxes)
    if (b.y0 < 12) {
      const L = new THREE.PointLight(0xffd9ae, 26, 11, 2);
      L.position.set(fx + out * 1.8, b.y0 - 1.4, (b.z0 + b.z1) / 2 + 1.0);
      scene.add(L);
    }
  }

  /* ------------------------------------------------- SUSPENDED TOWERS T1/T2 */
  for (const key of ["t1", "t2"]) {
    const b = A.towers[key];
    box(G.shell, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, bodyMat);
    // steel shoe under the monolith + warm underside line
    box(G.shell, b.x0 - 0.05, b.x1 + 0.05, b.y0 - 0.09, b.y0, b.z0 - 0.03, b.z1 + 0.03, steel);
    box(G.prop, b.x0 + 0.12, b.x1 - 0.12, b.y0 - 0.115, b.y0 - 0.09, (b.z0 + b.z1) / 2 - 0.022, (b.z0 + b.z1) / 2 + 0.022, glowMat);
    // cap
    box(G.shell, b.x0 - 0.04, b.x1 + 0.04, b.y1, b.y1 + 0.07, b.z0 - 0.03, b.z1 + 0.03, steel);
    // four suspension rods: T1 hangs from the underside of cantilever W2 above it; T2 from the roof
    const topY = key === "t1" ? (A.cantilevers.w2.y0 - 0.07) : (H - 0.03);
    for (const rx of [b.x0 + 0.18, b.x1 - 0.18]) {
      for (const rz of [b.z0 + 0.075, b.z1 - 0.075]) {
        box(G.prop, rx - 0.025, rx + 0.025, b.y1 + 0.07, topY, rz - 0.025, rz + 0.025, steel);
      }
    }
    // hairline vertical bronze seams at the outer edges (frames the two work faces)
    box(G.prop, b.x0 - 0.012, b.x0, b.y0, b.y1, (b.z0 + b.z1) / 2 - 0.018, (b.z0 + b.z1) / 2 + 0.018, brass);
    box(G.prop, b.x1, b.x1 + 0.012, b.y0, b.y1, (b.z0 + b.z1) / 2 - 0.018, (b.z0 + b.z1) / 2 + 0.018, brass);
  }

  /* ------------------------------------------------------ DIAGONAL SKY BRIDGE */
  {
    const B = A.bridge;
    const dx = B.bx - B.ax, dz = B.bz - B.az, L = Math.hypot(dx, dz);
    const phi = Math.atan2(B.by - B.ay, L);
    const g = new THREE.Group();
    g.position.set((B.ax + B.bx) / 2, (B.ay + B.by) / 2, (B.az + B.bz) / 2);
    g.rotation.y = -Math.atan2(dz, dx);
    root.add(g);
    const tilt = new THREE.Group(); tilt.rotation.z = phi; g.add(tilt);
    const w = B.width, th = B.thick, y0 = th / 2;
    const bb = (x0, x1, ya, yb, z0, z1, mat) => box(tilt, x0, x1, ya, yb, z0, z1, mat);
    // deck
    bb(-L / 2, L / 2, -th / 2, th / 2, -w / 2, w / 2, deck);
    // side plate girders
    bb(-L / 2, L / 2, -0.60, -0.10, -w / 2, -w / 2 + 0.10, steel);
    bb(-L / 2, L / 2, -0.60, -0.10, w / 2 - 0.10, w / 2, steel);
    // cross ribs under the deck
    for (let x = -L / 2 + 1.2; x < L / 2 - 0.8; x += 2.4) {
      bb(x - 0.055, x + 0.055, -0.56, -th / 2, -w / 2 + 0.10, w / 2 - 0.10, steel);
    }
    // railings both sides
    const zs = [-w / 2 + 0.045, w / 2 - 0.045];
    for (const z of zs) {
      bb(-L / 2, L / 2, y0 + 1.03, y0 + 1.08, z - 0.025, z + 0.025, steel);
      bb(-L / 2, L / 2, y0 + 0.53, y0 + 0.57, z - 0.018, z + 0.018, steel);
      bb(-L / 2, L / 2, y0 + 0.04, y0 + 0.15, z - 0.012, z + 0.012, deck);
      for (let x = -L / 2 + 0.35; x < L / 2 - 0.2; x += 2.05) {
        bb(x - 0.022, x + 0.022, y0 + 0.02, y0 + 1.06, z - 0.022, z + 0.022, steel);
      }
    }
    // warm hairline along both deck edges (under the railing)
    bb(-L / 2 + 0.1, L / 2 - 0.1, y0 - 0.02, y0 + 0.015, -w / 2 - 0.012, -w / 2 - 0.002, glowMat);
    bb(-L / 2 + 0.1, L / 2 - 0.1, y0 - 0.02, y0 + 0.015, w / 2 + 0.002, w / 2 + 0.012, glowMat);
    // two slender hangers from the roof
    for (const xw of [-6.0, 6.0]) {
      const t = (xw - B.ax) / (B.bx - B.ax);
      const zw = B.az + (B.bz - B.az) * t;
      const yw = B.ay + (B.by - B.ay) * t + 0.35;
      box(G.prop, xw - 0.035, xw + 0.035, yw, H - 0.03, zw - 0.035, zw + 0.035, steel);
    }
  }

  /* --------------------------------------------- NORTH WALL MONUMENT PLAQUE */
  {
    const y0 = 15.8, y1 = 20.32, px = 3.92;
    box(G.prop, -px, px, y0, y1, Z1 - 0.10, Z1, M.plaque);
    box(G.prop, -px - 0.07, px + 0.07, y0 - 0.07, y0, Z1 - 0.15, Z1 - 0.10, brass);
    box(G.prop, -px - 0.07, px + 0.07, y1, y1 + 0.07, Z1 - 0.15, Z1 - 0.10, brass);
    box(G.prop, -px - 0.07, -px, y0, y1, Z1 - 0.145, Z1 - 0.10, brass);
    box(G.prop, px, px + 0.07, y0, y1, Z1 - 0.145, Z1 - 0.10, brass);
    const tw = 7.2, th = tw * (800 / 1400);
    const plaqueTexMat = new THREE.MeshBasicMaterial({ map: makeStatsTexture(), transparent: true, depthWrite: false, toneMapped: true });
    planeMesh(G.art, tw, th, plaqueTexMat, { pos: [0, (y0 + y1) / 2, Z1 - 0.163], rot: [0, PI, 0], rawUv: true, order: 3 });
    // two tall light slits flanking the plaque
    for (const sx of [-4.75, 4.75]) {
      planeMesh(G.prop, 0.17, 4.8, glowMatCool, { pos: [sx, 18.1, Z1 - 0.06], rot: [0, PI, 0], rawUv: true });
    }
  }

  /* --------------------------------------- CLERESTORY LIGHT SLITS (high walls) */
  for (const sx of [-9.4, -5.4, 5.4, 9.4]) {
    planeMesh(G.prop, 0.18, 8.6, glowMatCool, { pos: [sx, 15.2, Z0 + 0.015], rot: [0, 0, 0], rawUv: true });
  }
  for (const sz of [21.0, 27.0, 33.0]) {
    planeMesh(G.prop, 0.18, 7.4, glowMatCool, { pos: [X1 - 0.015, 15.4, sz], rot: [0, -PI / 2, 0], rawUv: true });
  }
  for (const sz of [9.0, 21.0, 33.0]) {
    planeMesh(G.prop, 0.18, 7.4, glowMatCool, { pos: [X0 + 0.015, 15.4, sz], rot: [0, PI / 2, 0], rawUv: true });
  }

  /* ------------------------------------------------------------------ DUST */
  const dustGeo = new THREE.BufferGeometry();
  const dustArr = new Float32Array(dustBase);
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustArr, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xffe9c8, size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  G.dyn.add(dust);

  /* ----------------------------------------------------------------- LIGHTS */
  for (const [, , sz0, sz1] of A.skylights) {
    const cz = (sz0 + sz1) / 2;
    const S = new THREE.SpotLight(0xffefd8, 1250, 60, 0.72, 0.92, 1.7);
    S.position.set(0, H - 0.35, cz);
    S.target.position.set(0, 0, cz);
    scene.add(S); scene.add(S.target);
  }
  {
    const L1 = new THREE.PointLight(0xffe6cc, 145, 32, 2); L1.position.set(0, 9.0, 14.0); scene.add(L1);
    const L2 = new THREE.PointLight(0xffe6cc, 145, 32, 2); L2.position.set(0, 9.0, 28.0); scene.add(L2);
    for (const [lx, lz] of [[9.2, 14.0], [-9.2, 14.0], [9.2, 28.0], [-9.2, 28.0]]) {
      const L3 = new THREE.PointLight(0xffdcb4, 44, 15, 2); L3.position.set(lx, 3.0, lz); scene.add(L3);
    }
    const L4 = new THREE.PointLight(0xffe2c0, 95, 20, 2); L4.position.set(0, 13.5, 32.5); scene.add(L4);
  }
  // cool sky fill from above, warm lamp pools from below
  scene.add(new THREE.HemisphereLight(0xbfd2f0, 0x191410, 0.24));
  const skyFill = new THREE.DirectionalLight(0xb9cdf0, 0.38);
  skyFill.position.set(-4, 26, 12); skyFill.target.position.set(0, 4, 21); scene.add(skyFill); scene.add(skyFill.target);

  function tick(time) {
    for (const bm of localBeams) bm.uniforms.uTime.value = time;
    skyM.uniforms.uTime.value = time;
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = dustBase[i], by = dustBase[i + 1], bz = dustBase[i + 2];
      arr[i] = bx + Math.sin(time * 0.085 + by * 1.3) * 0.28;
      arr[i + 1] = by + Math.sin(time * 0.06 + bx * 1.7) * 0.35;
      arr[i + 2] = bz + Math.cos(time * 0.07 + bx * 1.1) * 0.28;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  return { mirrorMat, mirror, tick };
}

/* world position of a point inside a rotated group (used only while building) */
function w1WorldOfGroup(g, lx, lz) {
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c];
}

/* ============================================================ ARCHIVE INSTANCING (Wing IV)
   1,632 works in 7 atlas InstancedMeshes — one draw call per 4096² atlas sheet.
   Each instance is a framed quad (dark steel frame + brass inner lip) with a
   tiny shader that samples its 256² atlas cell; per-instance UV rect, art
   fraction (w / framedW), and image fit (letterbox for listed sizes whose
   aspect differs from the image file). Colours are the raw sRGB atlas values
   (no tone mapping) so the oil pastel is never shifted.                     */
function buildArchiveInstances(atlases, atlasBlobs, renderer) {
  const FRAME_A = new THREE.Color(0x1a1b1f), FRAME_B = new THREE.Color(0x5a5e68);
  const BRASS = new THREE.Color(0x9c7d4b), MATTE = new THREE.Color(0x0b0b0d);
  const bySheet = Array.from({ length: ARCHIVE_SHEETS }, () => []);
  for (const a of ARCHIVE) bySheet[a.atlas[0]].push(a);
  const sheets = [];
  const textures = [];
  const info = { sheets: 0, drawCalls: 0, instances: 0, bySheet: [] };
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), M4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (let s = 0; s < ARCHIVE_SHEETS; s++) {
    const list = bySheet[s];
    if (!list.length) continue;
    const img = atlases[s];
    if (!img) throw new Error("atlas sheet missing: " + s);
    const tex = new THREE.Texture(img);
    tex.flipY = false;                       // ImageBitmap was decoded with imageOrientation "flipY"
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    renderer.initTexture(tex);               // upload now …
    if (img && typeof img.close === "function") img.close();   // … then free the 64 MB decoded bitmap
    textures.push({ tex, blob: atlasBlobs[s] });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex }, uFrameA: { value: FRAME_A }, uFrameB: { value: FRAME_B },
        uBrass: { value: BRASS }, uMatte: { value: MATTE },
      },
      vertexShader: `
        attribute vec4 aUvRect;
        attribute vec4 aParams;
        varying vec2 vUv;
        varying vec4 vUvRect;
        varying vec4 vParams;
        void main() {
          vUv = uv; vUvRect = aUvRect; vParams = aParams;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uFrameA, uFrameB, uBrass, uMatte;
        varying vec2 vUv;
        varying vec4 vUvRect;
        varying vec4 vParams;
        void main() {
          vec2 p = vUv - 0.5;
          vec2 artFrac = vParams.xy;
          vec2 fit = vParams.zw;
          vec2 q = p / artFrac;
          vec3 col;
          if (abs(q.x) < 0.5 && abs(q.y) < 0.5) {
            vec2 r = q / fit;
            if (abs(r.x) < 0.5 && abs(r.y) < 0.5) {
              vec2 auv = vUvRect.xy + (r + 0.5) * vUvRect.zw;
              col = texture2D(uMap, auv).rgb;
            } else {
              col = uMatte;
            }
          } else {
            vec2 e = abs(p) - artFrac * 0.5;
            vec2 fw = (1.0 - artFrac) * 0.5;
            float t = clamp(max(e.x / fw.x, e.y / fw.y), 0.0, 1.0);
            col = t < 0.16 ? uBrass : mix(uFrameA, uFrameB, smoothstep(0.16, 1.0, t));
            col *= 0.88 + 0.16 * vUv.y + 0.08 * smoothstep(0.55, 1.0, t);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
      toneMapped: false, side: THREE.FrontSide,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = "arcsheet-" + s;
    const uvArr = new Float32Array(list.length * 4), prArr = new Float32Array(list.length * 4);
    list.forEach((a, i) => {
      const fwW = a.w + a.fw * 2, fwH = a.h + a.fw * 2;
      pos.set(a.pos[0], a.pos[1], a.pos[2]);
      q.setFromEuler(new THREE.Euler(0, a.yaw, 0));
      scl.set(fwW, fwH, 1);
      M4.compose(pos, q, scl);
      mesh.setMatrixAt(i, M4);
      uvArr.set(a.uv, i * 4);
      prArr[i * 4] = a.w / fwW; prArr[i * 4 + 1] = a.h / fwH;
      prArr[i * 4 + 2] = a.fit[0]; prArr[i * 4 + 3] = a.fit[1];
    });
    mesh.instanceMatrix.needsUpdate = true;
    geo.setAttribute("aUvRect", new THREE.InstancedBufferAttribute(uvArr, 4));
    geo.setAttribute("aParams", new THREE.InstancedBufferAttribute(prArr, 4));
    mesh.computeBoundingSphere();
    mesh.userData.archiveIds = list.map((a) => a.id);
    mesh.userData.sheet = s;
    sheets.push(mesh);
    info.sheets++; info.drawCalls++; info.instances += list.length; info.bySheet.push(list.length);
  }
  return { sheets, list: sheets, info, textures };
}
