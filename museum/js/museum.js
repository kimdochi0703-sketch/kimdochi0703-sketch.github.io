/* ==========================================================================
   V6 · 3D 미술관 — Wings I–II controller
   Renderer (r169), camera (near 0.15 / far 340), click-to-walk A* (0.24 m grid,
   body r 0.30 sampled in 9 directions), drag-to-look, WASD, hover & click on the
   24 works (Wing I 《Frame》 + Wing II 《위임된 의식》 cc-01…cc-23), nav jumps,
   prev / next work, bilingual panel, 2× lightbox, planar reflections tick.
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";
import { SERIES, WORK, WORKS, WORK_BY_ID, STR, TOTAL } from "./data.js";
import { ARCHIVE, ARCHIVE_BY_ID, ARCHIVE_TOTAL, ARCHIVE_SHEETS, STR_W4, W4, SURFACES_W4 } from "./data_w4.js";
import { buildMuseum, navQuery, zoneOf, VIEWS, EYE, WORK_VIEW, WORK_POS, WORK_SIZE, NAV_RECTS, NAV_BLOCKS } from "./architecture.js";
import { W4_DECKS, W4_STAIRS, W4_BRIDGE, W4_ML, W4_LAYERS, W4_BRIDGE_LEN, w4SurfaceAt, w4OnBridge, w4BridgeCoords } from "./walk_w4.js";
import { setTextureScale } from "./textures.js";

if (!VIEWS.frame) VIEWS.frame = VIEWS.work;

const $ = (id) => document.getElementById(id);
const rootEl = document.documentElement;
const canvas = $("scene");
const veil = $("veil");
const veilFill = $("veil-fill");
const fade = $("fade");
const panel = $("panel");
const panelBody = $("panel-body");
const lightbox = $("lightbox");
const lightboxImg = $("lightbox-img");
const lightboxCap = $("lightbox-cap");
const lightboxHint = $("lightbox-hint");
const hoverTip = $("hoverTip");
const navBtns = Array.from(document.querySelectorAll(".wing-btn"));
const langBtns = Array.from(document.querySelectorAll("[data-lang-btn]"));
const tourBtn = $("tour-btn");
const tourStatus = $("tour-status");
const tourStatusT = $("tour-status-t");

const params = new URLSearchParams(location.search);
let lang = rootEl.getAttribute("data-lang") === "ko" ? "ko" : "en";
const isCoarse = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
const isMobile = isCoarse || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Mobile memory budget (iOS Safari kills a tab that passes ~1 GB):
   · work textures: longest side ≤ 1024 px (desktop keeps the original image)
   · procedural canvases / labels: half resolution (1/4 of the VRAM per texture)
   · Wing IV atlas sheets: 2048² instead of 4096² (16 MB instead of 64 MB each) */
const WORK_MAX_MOBILE = 1024;
const ATLAS_MAX_MOBILE = 2048;
const TEXTURE_SCALE_MOBILE = 0.5;
const SHADOW_SIZE = isMobile ? 1024 : 2048;

const L = (o) => (o ? (o[lang] != null ? o[lang] : o.en) : "");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* --------------------------------------------------------------- fallback */

function showFallback() {
  veil.classList.add("is-out");
  $("fallback").hidden = false;
}

/* -------------------------------------------------------------- renderer */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas, antialias: !isCoarse, alpha: false, stencil: false,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext();
  if (!gl || (typeof WebGLRenderingContext !== "undefined" && !(gl instanceof WebGLRenderingContext) && !(gl instanceof WebGL2RenderingContext))) {
    throw new Error("no webgl context");
  }
} catch (e) {
  showFallback();
  throw e;
}

const dprOverride = parseFloat(params.get("dpr"));
const dprCap = isMobile ? 1.5 : 2;
const dpr = Number.isFinite(dprOverride) ? clamp(dprOverride, 0.5, 2) : Math.min(window.devicePixelRatio || 1, dprCap);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

let glLost = false;
/* the museum api is created after the work images finish loading (see below) */
let api = null;
canvas.addEventListener("webglcontextlost", () => {
  glLost = true;
  setTimeout(() => { if (glLost) location.reload(); }, 12000);
});
canvas.addEventListener("webglcontextrestored", async () => {
  glLost = false;
  /* atlas bitmaps were closed right after upload — rebuild the ones that were loaded from their blobs */
  try {
    for (const rec of (api && api.archiveTextures) || []) {
      if (!rec || !rec.blob || !rec.tex) continue;
      const bmp = await decodeAtlasBitmap(rec.blob);
      rec.tex.image = bmp; rec.tex.needsUpdate = true;
      renderer.initTexture(rec.tex);
      if (bmp.close) bmp.close();
    }
  } catch (e) { /* ignore */ }
});

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.15, 340);
camera.rotation.order = "YXZ";

function fovFor(aspect) {
  if (aspect < 0.8) return 64;
  if (aspect < 1.25) return 57;
  return 50;
}
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
  if (api && api.setSize) api.setSize(w, h);
}
camera.fov = fovFor(innerWidth / innerHeight);
camera.updateProjectionMatrix();
addEventListener("resize", onResize);

/* -------------------------------------------------------------- preload */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error("image " + src));
    im.src = src;
  });
}
if (veilFill) veilFill.style.width = "8%";
const images = {};
/* phones/tablets: draw a work into a smaller canvas so its 3D texture stays ≤ 1024 px
   (desktop keeps the original image at full resolution; the lightbox always uses the original file) */
function downscaleToCanvas(im, maxSide) {
  const sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height;
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  if (k >= 1) return null;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw * k));
  c.height = Math.max(1, Math.round(sh * k));
  const cx = c.getContext("2d");
  cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
  cx.drawImage(im, 0, 0, c.width, c.height);
  return c;
}
for (let i = 0; i < WORKS.length; i++) {
  const w = WORKS[i];
  try {
    const im = await loadImage(w.img);
    images[w.id] = (isMobile && downscaleToCanvas(im, WORK_MAX_MOBILE)) || im;
  } catch (e) {
    console.warn("work image could not be loaded", w.id, e);
  }
  if (veilFill) veilFill.style.width = Math.round(8 + (i + 1) / WORKS.length * 84) + "%";
}

/* Wing IV — 7 atlas sheets (4096² · 16×16 cells of 256² · all 1,632 works).
   NOT loaded at startup. They are streamed by ensureAtlases() the first time the
   visitor steps into the Room of Silence or Wing IV, so Wings I–III never carry the
   7 × 64 MB = 448 MB of atlas VRAM that used to be uploaded behind the loading veil.
   On phones/tablets each sheet is decoded to 2048² (16 MB instead of 64 MB). */
function atlasUrl(i) { return "assets/atlas/atlas_" + String(i).padStart(2, "0") + ".jpg"; }
let atlasPromise = null;
let atlasLoaded = 0;
let atlasLastAuto = -1e9;
const atlasReady = () => atlasLoaded >= ARCHIVE_SHEETS;

/* shrink a (flipped) bitmap to at most maxSide on its longest side — the pixels stay flipped,
   so the texture still needs flipY = false */
async function shrinkBitmap(bmp, maxSide) {
  const m = Math.max(bmp.width, bmp.height);
  if (m <= maxSide) return bmp;
  const k = maxSide / m;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const cx = c.getContext("2d");
  cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
  cx.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const small = await createImageBitmap(c);
  c.width = 0; c.height = 0;
  return small;
}

async function decodeAtlasBitmap(blob) {
  if (isMobile) {
    let bmp = null;
    try {
      // ask the decoder for the reduced size directly (no full 4096² bitmap ever exists)
      bmp = await createImageBitmap(blob, {
        imageOrientation: "flipY", resizeWidth: ATLAS_MAX_MOBILE, resizeHeight: ATLAS_MAX_MOBILE, resizeQuality: "high",
      });
    } catch (e) { bmp = null; }
    if (!bmp) {
      try { bmp = await createImageBitmap(blob, { imageOrientation: "flipY" }); } catch (e) { bmp = null; }
    }
    if (bmp) return shrinkBitmap(bmp, ATLAS_MAX_MOBILE);   // resize options ignored → shrink through a canvas
  }
  return createImageBitmap(blob, { imageOrientation: "flipY" });
}

function ensureAtlases() {
  if (!atlasPromise) {
    atlasPromise = (async () => {
      for (let i = 0; i < ARCHIVE_SHEETS; i++) {
        const rec = api && api.archiveTextures ? api.archiveTextures[i] : null;
        if (rec && rec.tex) continue;                    // already streamed
        const url = atlasUrl(i);
        try {
          const blob = await (await fetch(url)).blob();
          const bmp = await decodeAtlasBitmap(blob);
          const tex = new THREE.Texture(bmp);
          tex.flipY = false;
          tex.colorSpace = THREE.NoColorSpace;
          tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          tex.anisotropy = 1;
          tex.needsUpdate = true;
          renderer.initTexture(tex);
          if (bmp.close) bmp.close();
          if (api && api.archiveInstanced && api.archiveInstanced.setSheet) api.archiveInstanced.setSheet(i, tex, blob);
          atlasLoaded++;
        } catch (e) {
          console.warn("atlas load problem", url, e);
        }
      }
      if (atlasLoaded < ARCHIVE_SHEETS) atlasPromise = null;   // allow a retry on the next approach
      return atlasLoaded;
    })();
  }
  return atlasPromise;
}

/* ------------------------------------------------------------ the museum */

setTextureScale(isMobile ? TEXTURE_SCALE_MOBILE : 1);
api = buildMuseum({ scene, renderer, images, shadowMapSize: SHADOW_SIZE });
if (veilFill) veilFill.style.width = "92%";

/* work → standing point, gaze and distance (Wing I constants + Wing II / III / IV layout) */
const FRAME_MODEL = { pos: WORK_POS.toArray(), yaw: 0.0, dist: Math.abs(WORK_POS.z - WORK_VIEW.z), stand: [WORK_VIEW.x, WORK_VIEW.z], pitch: 0.193, zone: "frame" };
function modelOf(w) {
  if (w.series === "cc" && api.w2Model[w.id]) return api.w2Model[w.id];
  if (api.w3Model && api.w3Model[w.id]) return api.w3Model[w.id];
  return FRAME_MODEL;
}
/* Wing IV archive work → standing view stored by the layout (pos, yaw, view.pos, view.yaw, view.pitch) */
function arcModel(a) {
  const ev = elevatedViewFor(a);
  if (ev) {
    return { pos: a.pos, yaw: a.yaw, dist: ev.dist, stand: ev.stand, gy: ev.gy, pitch: ev.pitch, viewYaw: ev.viewYaw, zone: zoneOf(ev.stand[0], ev.stand[1]) };
  }
  const vx = a.view.pos[0], vz = a.view.pos[1];
  return {
    pos: a.pos, yaw: a.yaw, dist: Math.hypot(a.pos[0] - vx, a.pos[2] - vz),
    stand: [vx, vz], gy: 0, pitch: a.view.pitch, viewYaw: a.view.yaw, zone: zoneOf(vx, vz),
  };
}

/* ---- elevated viewing points for the upper works of Wing IV ----
   Works hung high (the four cantilever faces c_e1 · c_w1 · c_e2 · c_w2, and the upper rows of the side-wall bays)
   are viewed from the 2F / 3F galleries or the sky bridge: the nearest walkable platform spot in front of the work,
   with the gaze aimed at the work centre and the height solved for the eye on that floor. */
const ELEV_CANT = new Set(["c_e1", "c_w1", "c_e2", "c_w2"]);
const SIDE_BAY = /^[we]_b[0-3]$/;
const elevSpots = [];
{
  /* viewing spots live only on the gallery decks (gal: true) — 2F galleries + 2F landings (layer 2 · tier 2)
     and 3F galleries + 3F landings + the two split-level mezzanines (layer 6 / layer 4 · tier 3) · sky bridge */
  const addDeckSpots = (layer, tier) => {
    for (const d of W4_DECKS) {
      if (d.layer !== layer || !d.gal) continue;
      const x0 = d.x0 + 0.31, x1 = d.x1 - 0.31, z0 = d.z0 + 0.31, z1 = d.z1 - 0.31;
      for (let z = z0; z <= z1 + 1e-6; z += 1.0) for (let x = x0; x <= x1 + 1e-6; x += 1.0) elevSpots.push({ x, z, y: d.y, layer, tier });
    }
  };
  addDeckSpots(2, 2);
  addDeckSpots(4, 3);   // split-level mezzanines 8.4 (SW) / 7.8 (SE) — high lookouts for the cantilever works
  addDeckSpots(6, 3);
  // sky bridge centre line
  const B = W4_BRIDGE;
  const ux = (B.bx - B.ax) / W4_BRIDGE_LEN, uz = (B.bz - B.az) / W4_BRIDGE_LEN;
  for (let t = 1.2; t <= W4_BRIDGE_LEN - 1.0; t += 0.7) elevSpots.push({ x: B.ax + ux * t, z: B.az + uz * t, y: B.y, layer: B.layer, tier: 3, br: true });
}
const elevCache = new Map();
/* does the sight line eye → work cross the sky-bridge band (deck + balustrades)? */
function bridgeBlocksSeg(ax, ay, az, bx, by, bz) {
  const B = W4_BRIDGE, L = W4_BRIDGE_LEN;
  const ux = (B.bx - B.ax) / L, uz = (B.bz - B.az) / L;
  for (let i = 2; i < 48; i++) {
    const t = i / 48;
    const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
    if (y < 10.45 || y > 12.25) continue;
    const px = x - B.ax, pz = z - B.az;
    const bb = px * ux + pz * uz, s = -px * uz + pz * ux;
    if (bb >= -0.1 && bb <= L + 0.1 && Math.abs(s) <= B.half + 0.10) return true;
  }
  return false;
}
function elevatedViewFor(a) {
  if (elevCache.has(a.id)) return elevCache.get(a.id);
  let res = null;
  const cant = ELEV_CANT.has(a.surface);
  const side = SIDE_BAY.test(a.surface) && a.pos[1] > 4.4;
  if (cant || side) {
    const nx = Math.sin(a.yaw), nz = Math.cos(a.yaw);       // outward normal of the work plane
    const wx = a.pos[0], wy = a.pos[1], wz = a.pos[2];
    const cands = [];
    for (const c of elevSpots) {
      if (side && c.tier !== 2) continue;
      if (cant && c.tier !== 3) continue;
      if (cant && c.br) continue;                               // the bridge's own balustrade would cross a close cantilever view
      if ((c.x - wx) * nx + (c.z - wz) * nz < 1.25) continue;   // must stand in front of the work
      const d = Math.hypot(c.x - wx, c.z - wz, wy - (c.y + EYE));
      cands.push([d, c]);
    }
    cands.sort((p, q) => p[0] - q[0]);
    let best = null;
    for (const [, c] of cands) {
      if (cant && bridgeBlocksSeg(c.x, c.y + EYE, c.z, wx, wy, wz)) continue;
      best = c; break;
    }
    if (best) {
      const dx = wx - best.x, dz = wz - best.z, hd = Math.hypot(dx, dz);
      res = { stand: [best.x, best.z], gy: best.y, viewYaw: Math.atan2(-dx, -dz), pitch: Math.atan2(wy - (best.y + EYE), hd), dist: hd };
    }
  }
  elevCache.set(a.id, res);
  return res;
}
const arcModelCache = new Map();
function arcModelCached(a) { let m = arcModelCache.get(a.id); if (!m) { m = arcModel(a); arcModelCache.set(a.id, m); } return m; }
const arcById = (id) => (Object.prototype.hasOwnProperty.call(ARCHIVE_BY_ID, id) ? ARCHIVE_BY_ID[id] : null);

/* ============================================================ STATE */

const state = {
  x: VIEWS.start.pos[0], z: VIEWS.start.pos[2], y: 0,
  yaw: VIEWS.start.yaw, pitch: VIEWS.start.pitch,
  targetYaw: null, targetPitch: null,
  path: [], pathIdx: 0,
  bob: 0, bobAmp: 0,
  zone: null,
  paused: false,
  panelWork: null,
  panelPlace: "main",
  currentWork: "frame",
  currentPlace: "main",
  lbWork: null,
  lbPlace: "main",
  t: 0,
};

/* ============================================================ NAVIGATION */

const SAMPLE = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, 0.7071], [-0.7071, -0.7071],
];
const BODY_R = 0.30;
const STEP = W4_ML.STEP;              // max foot step across neighbouring samples (m)

/* ---- foot height: the highest walkable surface reachable from yCur at (x, z) ----
   layer 0 = atrium floor (y 0 wherever navQuery allows) · layer 1 = 2F galleries · layer 2 = 3F galleries + sky bridge.
   A surface counts only when it lies within one step of yCur; among those the highest wins, so stepping onto a stair
   foot (which lies over the ground) lifts the visitor onto the stair instead of leaving them on the floor beneath.
   Returns null when nothing is within one step — a deck edge can never be stepped off into the void. */
function footAt(x, z, yCur) {
  let best = null;
  if (navQuery(x, z).ok && Math.abs(yCur) <= STEP) best = 0;
  for (let k = 1; k < NLAYER; k++) {
    const h = w4SurfaceAt(k, x, z);
    if (h != null && Math.abs(h - yCur) <= STEP && (best == null || h > best)) best = h;
  }
  return best;
}
function pointOk(x, z) { return navQuery(x, z).ok; }
function canStandAt(x, z, y) {
  for (let i = 0; i < SAMPLE.length; i++) {
    const h = footAt(x + SAMPLE[i][0] * BODY_R, z + SAMPLE[i][1] * BODY_R, y);
    if (h == null || Math.abs(h - y) > STEP) return false;
  }
  return true;
}
function canStand(x, z, y = 0) { return canStandAt(x, z, y); }

const BX0 = -5.6, BX1 = 59.6, BZ0 = -6.2, BZ1 = 48.5;
const GC = 0.24;
const GW = Math.ceil((BX1 - BX0) / GC), GH = Math.ceil((BZ1 - BZ0) / GC), GN = GW * GH;
const NLAYER = W4_LAYERS;
const walkL = [], yL = [];
for (let k = 0; k < NLAYER; k++) { walkL.push(new Uint8Array(GN)); yL.push(new Float32Array(GN)); }
for (let iz = 0; iz < GH; iz++) {
  for (let ix = 0; ix < GW; ix++) {
    const cx = BX0 + (ix + 0.5) * GC, cz = BZ0 + (iz + 0.5) * GC;
    walkL[0][iz * GW + ix] = canStand(cx, cz, 0) ? 1 : 0;
    for (let k = 1; k < NLAYER; k++) {
      const h0 = w4SurfaceAt(k, cx, cz);
      if (h0 == null) continue;
      let ok = true;
      for (let s = 0; s < SAMPLE.length; s++) {
        const xx = cx + SAMPLE[s][0] * BODY_R, zz = cz + SAMPLE[s][1] * BODY_R;
        let hit = navQuery(xx, zz).ok && Math.abs(h0) <= STEP;
        if (!hit) for (let kk = 1; kk < NLAYER; kk++) {
          const h = w4SurfaceAt(kk, xx, zz);
          if (h != null && Math.abs(h - h0) <= STEP) { hit = true; break; }
        }
        if (!hit) { ok = false; break; }
      }
      if (ok) { walkL[k][iz * GW + ix] = 1; yL[k][iz * GW + ix] = h0; }
    }
  }
}
const cellX = (ix) => BX0 + (ix + 0.5) * GC;
const cellZ = (iz) => BZ0 + (iz + 0.5) * GC;
const cellOfL = (layer, x, z) => {
  const ix = Math.floor((x - BX0) / GC), iz = Math.floor((z - BZ0) / GC);
  if (ix < 0 || iz < 0 || ix >= GW || iz >= GH) return -1;
  const idx = iz * GW + ix;
  return walkL[layer][idx] ? idx : -1;
};
function cellOf(x, z) { return cellOfL(0, x, z); }
function nearestWalkableL(layer, x, z, maxR = 30) {
  const ix0 = clamp(Math.floor((x - BX0) / GC), 0, GW - 1);
  const iz0 = clamp(Math.floor((z - BZ0) / GC), 0, GH - 1);
  const wl = walkL[layer];
  let best = -1, bestD = Infinity;
  for (let r = 0; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const ix = ix0 + dx, iz = iz0 + dz;
        if (ix < 0 || iz < 0 || ix >= GW || iz >= GH) continue;
        const idx = iz * GW + ix;
        if (!wl[idx]) continue;
        const d = (cellX(ix) - x) ** 2 + (cellZ(iz) - z) ** 2;
        if (d < bestD) { bestD = d; best = idx; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}
function nearestWalkable(x, z, maxR = 30, layer = 0) { return nearestWalkableL(layer, x, z, maxR); }

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= k[i]) break;
      [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]];
      i = p;
    }
  }
  pop() {
    const k = this.k, v = this.v;
    const topV = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < k.length && k[l] < k[m]) m = l;
        if (r < k.length && k[r] < k[m]) m = r;
        if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]];
        i = m;
      }
    }
    return topV;
  }
}

function lineWalkable3D(ax, az, ay, bx, bz, by) {
  // the line is checked with a body clearance either side (0.26 m) so a string-pulled shortcut can never
  // graze a stair spine or a landing edge that the walker would step off
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / 0.10));
  const nx = d > 1e-6 ? -(bz - az) / d : 0, nz = d > 1e-6 ? (bx - ax) / d : 0;
  const CLR = 0.26;
  for (const off of [0, CLR, -CLR]) {
    let y = ay;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t + nx * off, z = az + (bz - az) * t + nz * off, yLine = ay + (by - ay) * t;
      let best = null;
      if (navQuery(x, z).ok && Math.abs(yLine) <= 0.35 && Math.abs(y) <= 0.45) best = 0;
      for (let k = 1; k < NLAYER; k++) {
        const h = w4SurfaceAt(k, x, z);
        if (h != null && Math.abs(h - yLine) <= 0.35 && Math.abs(h - y) <= 0.45 && (best == null || h > best)) best = h;
      }
      if (best == null) return false;
      y = best;
    }
  }
  return true;
}

/* multi-layer A* — node = layer * GN + cell.
   Edges: 8-way inside one layer, plus vertical edges where two layers meet (stair foot / stair top, ±0.5 m). */
function findPath(sx, sz, tx, tz, sy = 0, ty = null) {
  const startNodes = [];
  for (let k = 0; k < NLAYER; k++) {
    const idx = cellOfL(k, sx, sz);
    if (idx < 0) continue;
    const yy = yL[k][idx];
    if (Math.abs(yy - sy) <= 0.6) startNodes.push([Math.abs(yy - sy), k * GN + idx]);
  }
  if (!startNodes.length) {
    for (let k = 0; k < NLAYER; k++) {
      const idx = nearestWalkableL(k, sx, sz, 10);
      if (idx >= 0 && Math.abs(yL[k][idx] - sy) <= 1.2) startNodes.push([Math.abs(yL[k][idx] - sy), k * GN + idx]);
    }
  }
  if (!startNodes.length) return null;
  startNodes.sort((a, b) => a[0] - b[0]);
  const wantY = ty != null ? ty : sy;
  let gNode = -1, gBest = Infinity;
  for (let k = 0; k < NLAYER; k++) {
    let idx = cellOfL(k, tx, tz);
    if (idx < 0) idx = nearestWalkableL(k, tx, tz, 6);
    if (idx < 0) continue;
    const hy = yL[k][idx];
    if (ty != null && Math.abs(hy - wantY) > 0.7) continue;
    const d = Math.abs(hy - wantY) + Math.hypot(cellX(idx % GW) - tx, cellZ((idx / GW) | 0) - tz) * 0.02;
    if (d < gBest) { gBest = d; gNode = k * GN + idx; }
  }
  if (gNode < 0) return null;
  const gk = (gNode / GN) | 0, gIdx = gNode - gk * GN;
  const gY = yL[gk][gIdx];
  const NNONE = NLAYER * GN;
  if (!findPath._g) { findPath._g = new Float32Array(NNONE); findPath._came = new Int32Array(NNONE); findPath._closed = new Uint8Array(NNONE); }
  const gScore = findPath._g, came = findPath._came, closed = findPath._closed;
  gScore.fill(Infinity); came.fill(-1); closed.fill(0);
  const gIx = gIdx % GW, gIz = (gIdx / GW) | 0;
  const hfn = (node) => {
    const k = (node / GN) | 0, idx = node - k * GN;
    const ix = idx % GW, iz = (idx / GW) | 0;
    const dx = Math.abs(ix - gIx), dz = Math.abs(iz - gIz);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz) + Math.abs(yL[k][idx] - gY) * 0.15;
  };
  const heap = new MinHeap();
  for (const [, node] of startNodes) { gScore[node] = 0; heap.push(hfn(node), node); }
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === gNode) break;
    const k = (cur / GN) | 0, idx = cur - k * GN;
    const cix = idx % GW, ciz = (idx / GW) | 0;
    const yCur = yL[k][idx];
    for (const [dx, dz, cost] of NB) {
      const nx = cix + dx, nz = ciz + dz;
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
      const ni = nz * GW + nx;
      if (!walkL[k][ni] || closed[k * GN + ni]) continue;
      if (Math.abs(yL[k][ni] - yCur) > 0.45) continue;
      if (dx && dz) {
        if (!walkL[k][ciz * GW + nx] || !walkL[k][nz * GW + cix]) continue;
        if (Math.abs(yL[k][ciz * GW + nx] - yCur) > 0.45 || Math.abs(yL[k][nz * GW + cix] - yCur) > 0.45) continue;
      }
      const ng = gScore[cur] + cost;
      const nn = k * GN + ni;
      if (ng < gScore[nn]) { gScore[nn] = ng; came[nn] = cur; heap.push(ng + hfn(nn) * 1.02, nn); }
    }
    // vertical transition (stair foot / stair top) to the other layer at the same cell
    for (let k2 = 0; k2 < NLAYER; k2++) {
      if (k2 === k) continue;
      const nn = k2 * GN + idx;
      if (!walkL[k2][idx] || closed[nn]) continue;
      if (Math.abs(yL[k2][idx] - yCur) > 0.5) continue;
      const ng = gScore[cur] + 0.3;
      if (ng < gScore[nn]) { gScore[nn] = ng; came[nn] = cur; heap.push(ng + hfn(nn) * 1.02, nn); }
    }
  }
  if (!closed[gNode]) return null;
  const raw = [];
  for (let c = gNode; c !== -1; c = came[c]) { const k = (c / GN) | 0, i = c - k * GN; raw.push({ x: cellX(i % GW), z: cellZ((i / GW) | 0), y: yL[k][i] }); }
  raw.reverse();
  if (cellOfL(gk, tx, tz) >= 0) raw[raw.length - 1] = { x: tx, z: tz, y: gY };
  // string-pull with a height-aware line of sight
  const out = [];
  let i = 0;
  while (i < raw.length - 1) {
    let j = raw.length - 1;
    while (j > i + 1 && !lineWalkable3D(raw[i].x, raw[i].z, raw[i].y, raw[j].x, raw[j].z, raw[j].y)) j--;
    out.push(raw[j]);
    i = j;
  }
  if (!out.length) out.push(raw[raw.length - 1]);
  return out.map((p) => [p.x, p.z]);
}

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function easeYawTo(target, dt, rate = 5.2) {
  const d = angDiff(state.yaw, target);
  if (Math.abs(d) < 0.002) { state.yaw = target; return true; }
  state.yaw += d * Math.min(1, dt * rate);
  return false;
}

let onArrive = null;
function cancelWalk() { state.path = []; state.pathIdx = 0; onArrive = null; }

function updateWalk(dt) {
  let moving = false;
  // keyboard
  const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const strafe = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  if (fwd || strafe) {
    if (state.path.length) cancelWalk();
    state.targetYaw = null; state.targetPitch = null;
    const speed = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 3.4 : 2.15) * dt;
    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    // forward = (−sin yaw, −cos yaw) ; right = (cos yaw, −sin yaw)
    let mx = (-sinY * fwd + cosY * strafe), mz = (-cosY * fwd - sinY * strafe);
    const len = Math.hypot(mx, mz) || 1;
    mx = mx / len * speed; mz = mz / len * speed;
    const nx = state.x + mx, nz = state.z + mz;
    const stepTo = (qx, qz) => {
      if (!canStandAt(qx, qz, state.y)) return false;
      const h = footAt(qx, qz, state.y);
      if (h == null) return false;
      state.x = qx; state.z = qz; state.y = h; return true;
    };
    if (stepTo(nx, nz)) moving = true;
    else if (stepTo(nx, state.z)) moving = true;
    else if (stepTo(state.x, nz)) moving = true;
  }
  // path following
  if (state.path.length) {
    let remain = (tour.on && tour.phase === "walk" ? tour.speed : 2.25) * dt;
    while (remain > 0 && state.pathIdx < state.path.length) {
      const [tx, tz] = state.path[state.pathIdx];
      const dx = tx - state.x, dz = tz - state.z;
      const d = Math.hypot(dx, dz);
      const stepLen = Math.min(d, remain);
      if (d > 0.0001) {
        state.x += dx / d * stepLen; state.z += dz / d * stepLen;
        const hh = footAt(state.x, state.z, state.y);
        if (hh == null) { state.path = []; state.pathIdx = 0; onArrive = null; break; }
        state.y = hh;
        if (!state.targetYaw) state.yaw += angDiff(state.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 6.5);
        moving = true;
      }
      remain -= stepLen;
      if (d <= remain + 1e-4 || d < 0.03) { state.pathIdx++; remain -= d; }
      else break;
    }
    if (state.path.length && state.pathIdx >= state.path.length) {
      state.path = []; state.pathIdx = 0;
      if (onArrive) { const cb = onArrive; onArrive = null; cb(); }
    }
  }
  // ease look targets
  if (state.targetYaw != null) {
    const done = easeYawTo(state.targetYaw, dt, 6.0);
    if (done) state.targetYaw = null;
  }
  if (state.targetPitch != null) {
    const d = state.targetPitch - state.pitch;
    if (Math.abs(d) < 0.003) { state.pitch = state.targetPitch; state.targetPitch = null; }
    else state.pitch += d * Math.min(1, dt * 6.0);
  }
  // head bob
  const targetAmp = moving ? 1 : 0;
  state.bobAmp += (targetAmp - state.bobAmp) * Math.min(1, dt * 6);
  if (moving) state.bob += dt * 7.4;
}

function applyCamera() {
  camera.position.set(state.x, state.y + EYE + Math.sin(state.bob) * 0.008 * state.bobAmp, state.z);
  camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");
  camera.updateMatrixWorld();
}

function simulate(dt) {
  updateWalk(dt);
  updateTour(dt);
  applyCamera();
  updateZoneUI();
  const cw = pickCurrentWork();
  if (cw.id !== state.currentWork || cw.place !== state.currentPlace) { state.currentWork = cw.id; state.currentPlace = cw.place; updateWorkChip(); }
}

/* ============================================================ RAYCASTING */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const artMeshes = [];
const artById = {};
scene.traverse((o) => {
  if (o.isMesh && typeof o.name === "string" && o.name.startsWith("work-")) {
    artMeshes.push(o);
    artById[o.name.slice(5)] = o;
  }
});
/* Wing IV — the 1,632 archive works are 7 InstancedMeshes (arcsheet-0…6) */
const arcSheets = [];
scene.traverse((o) => {
  if (o.isInstancedMesh && typeof o.name === "string" && o.name.startsWith("arcsheet-")) arcSheets.push(o);
});
/* every walkable floor mesh lives in the named group "floor" (Wings I–IV floors, and the Wing IV 2F/3F decks,
   stair treads and sloped soffits), so one group lookup catches all of them — including the Wing III gneiss floors
   (“w3-floor”) that used to be missing from the old hard-coded name list. */
const floorPick = [];
{
  let floorGroup = null;
  scene.traverse((o) => { if (!floorGroup && o.isGroup && o.name === "floor") floorGroup = o; });
  if (floorGroup) floorGroup.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.name || "";
    if (n.startsWith("decal")) return;
    floorPick.push(o);
  });
  // safety net: named floor meshes wherever they sit in the hierarchy (the sky-bridge deck lives in its own tilted group)
  const extra = new Set(["floor", "w2-floor", "corr-floor", "apron", "bridge", "w3-floor", "w4-floor", "w4-th-floor", "w4-floor-nave", "w4-bridge-deck", "w4-deck", "w4-stair-tread"]);
  scene.traverse((o) => { if (o.isMesh && extra.has(o.name || "") && !floorPick.includes(o)) floorPick.push(o); });
}

function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
}
function hitWork(e) {
  if (!artMeshes.length && !arcSheets.length) return null;
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  // archive sheets stay hidden until their atlas has streamed in — an invisible sheet is not clickable
  const hits = raycaster.intersectObjects([...artMeshes, ...arcSheets], false).filter((h) => h.object.visible);
  if (!hits.length) return null;
  const h0 = hits[0];
  if (h0.object.isInstancedMesh) {
    if (h0.distance > 45) return null;
    const ids = h0.object.userData.archiveIds;
    const id = ids && ids[h0.instanceId];
    if (!id) return null;
    return { id, place: "archive", distance: h0.distance, instanceId: h0.instanceId, sheet: h0.object.userData.sheet };
  }
  if (h0.distance > 14) return null;
  const id = h0.object.name.slice(5);
  return { id, place: "main", distance: h0.distance };
}
function hitFloor(e) {
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(floorPick, false);
  if (!hits.length) return null;
  const h = hits[0];
  const p = h.point;
  // the walkable surface just under the hit point (ground = 0, or an upper 2F/3F deck / stair / bridge)
  let bestK = -1, bestDy = Infinity;
  for (let k = 0; k < NLAYER; k++) {
    const sh = k === 0 ? 0 : w4SurfaceAt(k, p.x, p.z);
    if (sh == null) continue;
    const dy = p.y - sh;
    if (dy < -0.10) continue;                       // that surface lies above the click
    if (dy < bestDy) { bestDy = dy; bestK = k; }
  }
  if (bestK < 0) return null;
  let idx = cellOfL(bestK, p.x, p.z);
  if (idx < 0) idx = nearestWalkableL(bestK, p.x, p.z, 8);
  if (idx < 0) return null;
  const ix = idx % GW, iz = (idx / GW) | 0;
  return new THREE.Vector3(cellX(ix), yL[bestK][idx], cellZ(iz));
}

/* ============================================================ ACTIONS */

function goToPoint(tx, tz, cb = null, ty = null) {
  const p = findPath(state.x, state.z, tx, tz, state.y, ty);
  if (!p || !p.length) return false;
  state.path = p; state.pathIdx = 0;
  state.targetYaw = null; state.targetPitch = null;
  onArrive = cb;
  return true;
}

function faceWork(id, place = "main", pitch) {
  const m = modelFor(id, place) || FRAME_MODEL;
  state.targetYaw = m.viewYaw != null ? m.viewYaw : m.yaw;
  state.targetPitch = pitch != null ? pitch : m.pitch;
}

/* where id lives: "main" (Wings I–III, 36) or "archive" (Wing IV, 1,632) */
function resolvePlace(id, place) {
  if (place === "archive") return arcById(id) ? "archive" : null;
  if (place === "main") return WORK_BY_ID[id] ? "main" : null;
  if (WORK_BY_ID[id]) return "main";
  if (arcById(id)) return "archive";
  return null;
}
function modelFor(id, place) {
  if (place === "archive") { const a = arcById(id); return a ? arcModelCached(a) : null; }
  const w = WORK_BY_ID[id];
  return w ? modelOf(w) : null;
}

function goToWork(id = "frame", opts = {}) {
  if (id && typeof id === "object") { opts = id; id = opts.id || state.currentWork || "frame"; }
  const place = resolvePlace(id, opts.place);
  if (!place) return;
  const m = modelFor(id, place);
  const wantOpen = opts.open !== false;
  const mgy = m.gy != null ? m.gy : 0;
  const d = Math.hypot(state.x - m.stand[0], state.z - m.stand[1], state.y - mgy);
  if (d < 0.25) {
    faceWork(id, place);
    state.currentWork = id; state.currentPlace = place;
    if (wantOpen) setTimeout(() => openPanel(id, place), 420);
    return;
  }
  const ok = goToPoint(m.stand[0], m.stand[1], () => {
    faceWork(id, place);
    state.currentWork = id; state.currentPlace = place;
    if (wantOpen) setTimeout(() => openPanel(id, place), 420);
  }, mgy);
  if (!ok) {
    // cannot walk there (e.g. from another room far away) — fade-jump instead
    jumpViewTo(m, () => { if (wantOpen) setTimeout(() => openPanel(id, place), 260); });
    state.currentWork = id; state.currentPlace = place;
  }
}

/* jump straight to a work's standing view (fade) and open its panel — prev / next */
function goToWorkNow(id, place) {
  const pl = resolvePlace(id, place);
  if (!pl) return;
  const m = modelFor(id, pl);
  if (!m) return;
  state.currentWork = id; state.currentPlace = pl;
  jumpViewTo(m, () => { ensurePanel(id, pl); });
}
function stepWork(dir) {
  /* when an archive work is showing, ‹ › walk the 1,632 works in order; otherwise the 36 main works */
  const inArchive = state.panelPlace === "archive" || (!state.panelWork && state.currentPlace === "archive");
  if (inArchive) {
    const cur = arcById(state.panelWork || state.currentWork);
    const n = ((cur ? cur.i : 0) + dir + ARCHIVE_TOTAL) % ARCHIVE_TOTAL;
    const a = ARCHIVE[n];
    if (a) goToWorkNow(a.id, "archive");
    return;
  }
  const cur = state.panelWork || state.currentWork || "frame";
  let i = WORKS.findIndex((w) => w.id === cur);
  if (i < 0) i = 0;
  const n = (i + dir + WORKS.length) % WORKS.length;
  goToWorkNow(WORKS[n].id, "main");
}

/* fade-jump to a model { stand, viewYaw / yaw, pitch } */
function jumpViewTo(m, cb = null) {
  cancelWalk();
  const doJump = () => {
    state.x = m.stand[0]; state.z = m.stand[1]; state.y = m.gy != null ? m.gy : 0;
    state.yaw = m.viewYaw != null ? m.viewYaw : m.yaw;
    state.pitch = m.pitch;
    state.targetYaw = null; state.targetPitch = null;
    state.bob = 0; state.bobAmp = 0;
    applyCamera(); updateZoneUI();
    if (cb) cb();
  };
  if (reducedMotion) { doJump(); return; }
  fade.classList.add("is-on");
  setTimeout(() => {
    doJump();
    setTimeout(() => fade.classList.remove("is-on"), 40);
  }, 240);
}

function jumpView(name, cb = null) {
  const v = VIEWS[name];
  if (!v) return;
  cancelWalk();
  const doJump = () => {
    setViewImmediate(v);
    if (cb) cb();
  };
  if (reducedMotion) { doJump(); return; }
  fade.classList.add("is-on");
  setTimeout(() => {
    doJump();
    setTimeout(() => fade.classList.remove("is-on"), 40);
  }, 240);
}

function setViewImmediate(v) {
  state.x = v.pos[0]; state.z = v.pos[2]; state.y = Math.max(0, v.pos[1] - EYE);
  state.yaw = v.yaw; state.pitch = v.pitch;
  state.targetYaw = null; state.targetPitch = null;
  state.bob = 0; state.bobAmp = 0;
  applyCamera(); updateZoneUI();
}

/* view jumps into Wing IV wait for the streamed atlas sheets behind the black curtain,
   so the visitor never lands in an empty archive hall */
const needsAtlases = (name) => name === "wing4" || name === "w4threshold" || name === "w4atrium" || name === "w4tower" || name === "w4entry" ||
  name === "w4gallery2" || name === "w4gallery2w" || name === "w4gallery2e" || name === "w4bridgeTop" || name === "w4deck3" || name === "w4deck3e" ||
  name === "w4loggia" || name === "w4loggiaE" || name === "w4mezz" || name === "w4mezzE" || name === "w4stairSW" || name === "w4stairSE";
async function jumpViewGated(name, cb = null) {
  const v = VIEWS[name];
  if (!v) return;
  if (!needsAtlases(name) || atlasReady()) { jumpView(name, cb); return; }
  cancelWalk();
  if (reducedMotion) {
    await ensureAtlases();
    setViewImmediate(v); if (cb) cb();
    return;
  }
  fade.classList.add("is-on");
  try { await ensureAtlases(); } catch (e) { /* ignore */ }
  setTimeout(() => {
    setViewImmediate(v); if (cb) cb();
    setTimeout(() => fade.classList.remove("is-on"), 40);
  }, 220);
}

function teleport(name) {
  // instant (used by verification)
  const v = VIEWS[name];
  if (!v) return false;
  cancelWalk();
  state.x = v.pos[0]; state.z = v.pos[2]; state.y = Math.max(0, v.pos[1] - EYE);
  state.yaw = v.yaw; state.pitch = v.pitch;
  state.targetYaw = null; state.targetPitch = null;
  state.bob = 0; state.bobAmp = 0;
  applyCamera(); updateZoneUI();
  return true;
}

/* ============================================================ PANEL */

function scaleNote(w) {
  if (w.unrecorded) return STR.panel.scaleUnrecorded[lang];
  if (w.series === "frame") return STR.panel.scale[lang];
  return STR.panel.scaleMeasured[lang].replace("{s}", `${w.w} × ${w.h}`);
}

function workPanelHTML(w) {
  const s = SERIES[w.series] || SERIES.frame;
  const ko = lang === "ko";
  const title1 = ko ? w.title.ko : w.title.en;
  const title2 = ko ? w.title.en : w.title.ko;
  // series note — every line of the series text after the title/meta lines, verbatim
  const srcNote = (s.text && s.text[lang]) || [];
  const note = s.id === "fv" ? srcNote.slice() : srcNote.slice(2);
  const wing = (STR.wingOf[w.series] || STR.wingOf.frame)[lang];
  const meta = [
    [STR.panel.year[lang], w.year],
    [STR.panel.medium[lang], ko ? w.medium.ko : w.medium.en],
    [STR.panel.dims[lang], w.dims[lang]],
    [STR.panel.series[lang], `${s.name[lang]} — ${s.sub[lang]} · ${s.meta[lang]}`],
  ];
  const install = w.install ? `
    <p class="p-sec-label p-sec-gap">${esc(STR.panel.install[lang])}</p>
    <p class="p-install">${esc(w.install[lang])}</p>` : "";
  // cropped works (field-void): the panel shows the same single panel that hangs on the wall
  let fig;
  if (w.crop) {
    const [u0, v0, du, dv] = w.crop;
    const st = `left:${(-u0 / du * 100).toFixed(3)}%;top:${(-(1 - v0 - dv) / dv * 100).toFixed(3)}%;width:${(100 / du).toFixed(3)}%`;
    const ar = `${w.w} / ${w.h}`;
    fig = `<figure class="p-figure has-crop" id="p-figure" role="button" tabindex="0" aria-label="${esc(STR.panel.view2x[lang])}">
      <div class="p-crop" style="aspect-ratio:${ar}"><img id="p-img" src="${esc(w.img)}" alt="${esc(w.title[lang])}" style="${st}"></div>
    </figure>
    <p class="p-cropnote">${esc(STR.panel.cropNote[lang])}</p>`;
  } else {
    fig = `<figure class="p-figure" id="p-figure" role="button" tabindex="0" aria-label="${esc(STR.panel.view2x[lang])}">
      <img id="p-img" src="${esc(w.img)}" alt="${esc(w.title[lang])}">
    </figure>`;
  }
  return `
    <p class="p-top">${esc(wing)} &nbsp;—&nbsp; ${w.no} / ${TOTAL}</p>
    <h2 class="p-title" id="panel-title">${esc(title1)}</h2>
    <p class="p-alt">${esc(title2)}</p>
    ${fig}
    <p class="p-figcap">${ko ? "이지환" : "Lee Ji Hwan"}, <i>${esc(w.title[lang])}</i>, ${w.year}. ${esc(ko ? w.medium.ko : w.medium.en)}, ${esc(w.dims[lang].split(" · ")[0])}.</p>
    <p class="p-install">${esc(scaleNote(w))}</p>
    <dl class="p-meta" style="margin-top:16px">
      ${meta.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}
    </dl>
    <p class="p-sec-label">${esc(STR.panel.note[lang])}</p>
    <div class="p-note">${note.map((t) => `<p>${esc(t)}</p>`).join("")}</div>${install}
    <div class="p-links">
      <button class="p-link" id="p-zoom" type="button">${esc(STR.panel.view2x[lang])} &nbsp;⤢</button>
      <a class="p-link" href="${esc(w.url)}" target="_blank" rel="noopener">${esc(STR.panel.workPage[lang])} ↗</a>
      <a class="p-link" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(STR.panel.seriesPage[lang])} ↗</a>
    </div>
    <div class="p-nav">
      <button class="p-link" id="p-prev" type="button">← ${esc(STR.panel.prev[lang])}</button>
      <button class="p-link" id="p-next" type="button">${esc(STR.panel.next[lang])} →</button>
    </div>`;
}

/* ---- Wing IV archive work panel — Korean & English, original image, 1,632 index ---- */
function archivePanelHTML(a) {
  const ko = lang === "ko";
  const W = STR_W4;
  const primary = ko ? a.title.ko : a.title.en;
  const other = ko ? a.title.en : a.title.ko;
  const idx = String(a.i + 1).padStart(4, "0");
  const posTxt = a.surfaceText ? (ko ? a.surfaceText.ko : a.surfaceText.en) : "";
  const meta = [
    [W.yearQ[lang], a.year],
    [W.groupQ[lang], ko ? a.group.ko : a.group.en],
    [W.mediumQ[lang], ko ? a.medium.ko : a.medium.en],
    [W.dimsQ[lang], a.dims[lang]],
    [W.zoneQ[lang], `${W.wingNameShort[lang]} · ${posTxt}`],
  ];
  const scaleLine = a.unrecorded ? STR.panel.scaleUnrecorded[lang] : STR.panel.scaleMeasured[lang].replace("{s}", `${a.w} × ${a.h}`);
  return `
    <p class="p-top">${esc(W.archiveIndex[lang])} ${idx} / ${ARCHIVE_TOTAL.toLocaleString("en-US")} · ${esc(W.wingName[lang])}</p>
    <h2 class="p-title" id="panel-title">${esc(primary)}</h2>
    <p class="p-alt">${esc(other)}</p>
    <figure class="p-figure" id="p-figure" role="button" tabindex="0" aria-label="${esc(W.view2x[lang])}">
      <img id="p-img" src="${esc(a.img)}" alt="${esc(a.title[lang])}">
    </figure>
    <p class="p-figcap">${ko ? "이지환" : "Lee Ji Hwan"}, <i>${esc(a.title[lang])}</i>, ${a.year}. ${esc(ko ? a.medium.ko : a.medium.en)}, ${esc(a.dims[lang].split(" · ")[0])}.</p>
    <p class="p-install">${esc(scaleLine)}</p>
    <dl class="p-meta" style="margin-top:16px">
      ${meta.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}
    </dl>
    <p class="p-sec-label">${ko ? "안내" : "Note"}</p>
    <div class="p-note"><p>${esc(W.archiveNote[lang])}</p></div>
    <p class="p-install" style="margin-top:12px">${esc(W.scaleNote[lang])}</p>
    <div class="p-links">
      <button class="p-link" id="p-zoom" type="button">${esc(STR.panel.view2x[lang])} &nbsp;⤢</button>
      <a class="p-link" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(W.allWorks[lang])}</a>
    </div>
    <div class="p-nav">
      <button class="p-link" id="p-prev" type="button">← ${esc(STR.panel.prev[lang])}</button>
      <button class="p-link" id="p-next" type="button">${esc(STR.panel.next[lang])} →</button>
    </div>`;
}

function wirePanel(id, place = "main") {
  const fig = $("p-figure");
  if (fig) {
    fig.addEventListener("click", () => openLightbox(id, place));
    fig.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(id, place); } });
  }
  const z = $("p-zoom");
  if (z) z.addEventListener("click", () => openLightbox(id, place));
  const pv = $("p-prev"), nx = $("p-next");
  if (pv) pv.addEventListener("click", () => stepWork(-1));
  if (nx) nx.addEventListener("click", () => stepWork(1));
}

function openPanel(id = "frame", place) {
  const pl = resolvePlace(id, place);
  if (!pl) return;
  if (state.panelWork === id && state.panelPlace === pl && panel.classList.contains("is-open")) return;
  state.panelWork = id; state.panelPlace = pl;
  state.currentWork = id; state.currentPlace = pl;
  panelBody.innerHTML = pl === "archive" ? archivePanelHTML(arcById(id)) : workPanelHTML(WORK_BY_ID[id]);
  panelBody.scrollTop = 0;
  panel.classList.add("is-open");
  panel.setAttribute("aria-hidden", "false");
  document.body.classList.add("panel-open");
  wirePanel(id, pl);
  updateWorkChip();
  updateZoneUI();
}
/* open id if the panel is closed, or swap its content if another work is showing */
function ensurePanel(id, place) {
  if (state.panelWork === id && state.panelPlace === (place || state.panelPlace) && panel.classList.contains("is-open")) return;
  openPanel(id, place);
}
function closePanel() {
  panel.classList.remove("is-open");
  panel.setAttribute("aria-hidden", "true");
  document.body.classList.remove("panel-open");
  state.panelWork = null;
}

/* ============================================================ LIGHTBOX */

state.lbZoom = false;
function lbSource(id, place) {
  if (place === "archive") {
    const a = arcById(id);
    if (!a) return null;
    return { id, place: "archive", img: a.img, title: a.title, year: a.year, medium: a.medium, dims: a.dims, nat: a.nat, w: a.w, h: a.h, crop: null };
  }
  const w = WORK_BY_ID[id];
  if (!w) return null;
  return { id, place: "main", img: w.img, title: w.title, year: w.year, medium: w.medium, dims: w.dims, nat: w.nat, w: w.w, h: w.h, crop: w.crop || null };
}
function lbCaptionOf(src) {
  return `이지환, ${src.title[lang]}, ${src.year}. ${src.medium[lang]}, ${src.dims[lang].split(" · ")[0]}`;
}
function lbCaption(w) {
  return `이지환, ${w.title[lang]}, ${w.year}. ${w.medium[lang]}, ${w.dims[lang].split(" · ")[0]}`;
}
function openLightbox(id, place) {
  const src = lbSource(id, place || state.panelPlace || "main");
  if (!src) return;
  state.lbWork = id; state.lbPlace = src.place;
  lightboxImg.src = src.img;
  lightboxImg.alt = src.title[lang];
  lightboxCap.textContent = lbCaptionOf(src);
  lightboxHint.textContent = src.place === "archive" ? STR_W4.lightboxHint[lang] : STR.panel.lightboxHint[lang];
  const cropBox = $("lb-crop");
  if (src.crop) {
    // the crop window [u0, v0, du, dv] (v from the bottom) applied to the lightbox image too
    const [u0, v0, du, dv] = src.crop;
    if (cropBox) { cropBox.classList.add("is-crop"); cropBox.style.setProperty("--ar", `${src.w} / ${src.h}`); }
    lightboxImg.style.width = (100 / du).toFixed(3) + "%";
    lightboxImg.style.left = (-u0 / du * 100).toFixed(3) + "%";
    lightboxImg.style.top = (-(1 - v0 - dv) / dv * 100).toFixed(3) + "%";
    const cw = Math.max(1, Math.round(du * ((src.nat && src.nat[0]) || 1400)));
    lightbox.style.setProperty("--lw", cw + "px");
  } else {
    if (cropBox) { cropBox.classList.remove("is-crop"); cropBox.style.removeProperty("--ar"); }
    lightboxImg.style.width = ""; lightboxImg.style.left = ""; lightboxImg.style.top = "";
    lightbox.style.setProperty("--lw", ((src.nat && src.nat[0]) || 1100) + "px");
  }
  lightbox.classList.remove("is-zoom");
  state.lbZoom = false;
  const b = $("lightbox-zoom");
  if (b) b.textContent = "2×";
  lightbox.classList.add("is-open");
  lightbox.setAttribute("aria-hidden", "false");
  const sc = lightbox.querySelector(".lb__scroll");
  sc.scrollTop = 0; sc.scrollLeft = 0;
}
function closeLightbox() {
  lightbox.classList.remove("is-open", "is-zoom");
  lightbox.setAttribute("aria-hidden", "true");
  state.lbZoom = false;
}
function toggleLbZoom() {
  state.lbZoom = !state.lbZoom;
  lightbox.classList.toggle("is-zoom", state.lbZoom);
  const b = $("lightbox-zoom");
  if (b) b.textContent = state.lbZoom ? "1×" : "2×";
  if (!state.lbZoom) { const sc = lightbox.querySelector(".lb__scroll"); sc.scrollTop = 0; sc.scrollLeft = 0; }
  else {
    // centre the zoomed image
    requestAnimationFrame(() => {
      const sc = lightbox.querySelector(".lb__scroll");
      sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
      sc.scrollTop = (sc.scrollHeight - sc.clientHeight) / 2;
    });
  }
}

/* ============================================================ LANGUAGE & UI */

function setLang(l) {
  lang = l === "ko" ? "ko" : "en";
  rootEl.setAttribute("data-lang", lang);
  rootEl.setAttribute("lang", lang);
  try { localStorage.setItem("ezy.lang", lang); } catch (e) {}
  langBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-lang-btn") === lang)));
  document.querySelectorAll("[data-en]").forEach((el) => {
    const t = el.getAttribute("data-" + lang);
    if (t != null) el.textContent = t;
  });
  updateWorkChip();
  if (state.panelWork) {
    const sc = panelBody.scrollTop;
    if (state.panelPlace === "archive" && arcById(state.panelWork)) panelBody.innerHTML = archivePanelHTML(arcById(state.panelWork));
    else panelBody.innerHTML = workPanelHTML(WORK_BY_ID[state.panelWork]);
    panelBody.scrollTop = sc;
    wirePanel(state.panelWork, state.panelPlace);
  }
  if (lightbox.classList.contains("is-open") && state.lbWork) {
    const src = lbSource(state.lbWork, state.lbPlace);
    if (src) {
      lightboxCap.textContent = lbCaptionOf(src);
      lightboxHint.textContent = src.place === "archive" ? STR_W4.lightboxHint[lang] : STR.panel.lightboxHint[lang];
    }
  }
  if (tour.on && tour.label) setTourStatus(tour.label);
  updateZoneUI();
}

function updateWorkChip() {
  const c = $("work-count"), n = $("work-name");
  if (state.currentPlace === "archive") {
    const a = arcById(state.currentWork) || ARCHIVE[0];
    if (c) c.textContent = `${String(a.i + 1).padStart(4, "0")} / ${ARCHIVE_TOTAL.toLocaleString("en-US")}`;
    if (n) n.textContent = a.title[lang];
    return;
  }
  const w = WORK_BY_ID[state.currentWork] || WORK;
  if (c) c.textContent = `${w.no} / ${TOTAL}`;
  if (n) n.textContent = w.title[lang];
}

/* which work the counter shows: the open panel, else the nearest standing view */
function pickCurrentWork() {
  if (state.panelWork) return { id: state.panelWork, place: state.panelPlace };
  const z = zoneOf(state.x, state.z);
  if (z === "court" || z === "bridge" || z === "framing") return { id: "frame", place: "main" };
  let best = state.currentWork || "frame", bd = Infinity, bpl = state.currentPlace || "main";
  for (const w of WORKS) {
    const m = modelOf(w);
    const d = Math.hypot(state.x - m.stand[0], state.z - m.stand[1], (state.y - (m.gy || 0)) * 2.5);
    if (d < bd) { bd = d; best = w.id; bpl = "main"; }
  }
  if (z === "w4hall" || z === "w4th") {
    for (const a of ARCHIVE) {
      const m = arcModelCached(a);
      const d = Math.hypot(state.x - m.stand[0], state.z - m.stand[1], (state.y - m.gy) * 2.5);
      if (d < bd) { bd = d; best = a.id; bpl = "archive"; }
    }
  }
  if (bd <= 4.2) return { id: best, place: bpl };
  return { id: state.currentWork || best, place: state.currentPlace || bpl };
}

let lastZone = null;
const roomBtns = Array.from(document.querySelectorAll(".room-btn"));
const roomNav = $("roomnav");
const roomBtn3 = Array.from(document.querySelectorAll(".room-btn3"));
const roomNav3 = $("roomnav3");
const roomBtn4 = Array.from(document.querySelectorAll(".room-btn4"));
const roomNav4 = $("roomnav4");
const W3_ZONES = ["w3threshold", "w3hall", "w3silence", "w3portal4"];
const W4_ZONES = ["w4th", "w4hall"];
function updateZoneUI() {
  const z = zoneOf(state.x, state.z);
  // Wing IV atlases stream in as soon as the visitor steps into the Room of Silence
  // (or is already in the threshold / atrium); Wings I–II never load them.
  if (!atlasPromise && !atlasReady() && performance.now() - atlasLastAuto > 15000 &&
      (z === "w3silence" || z === "w3portal4" || z === "w4th" || z === "w4hall")) {
    atlasLastAuto = performance.now();
    ensureAtlases();
  }
  if (z !== lastZone) {
    lastZone = z;
    const zs = STR.zones[z] || { en: "", ko: "" };
    $("zone-en").textContent = zs.en; $("zone-ko").textContent = zs.ko;
  }
  navBtns.forEach((b) => {
    const id = b.getAttribute("data-view");
    const active = (id === "court" && z === "court") || (id === "corridor" && (z === "framing" || z === "bridge")) || (id === "frame" && (z === "frame" || z === "portal2")) || (id === "wing2" && (z === "threshold" || z === "room1" || z === "room2" || z === "room3" || z === "portal3")) || (id === "wing3" && W3_ZONES.includes(z)) || (id === "wing4" && W4_ZONES.includes(z));
    b.classList.toggle("is-active", active);
  });
  if (roomNav) {
    const inW2 = z === "threshold" || z === "room1" || z === "room2" || z === "room3" || z === "portal3";
    roomNav.hidden = !inW2;
    roomBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-roomview") === z));
  }
  if (roomNav3) {
    const inW3 = W3_ZONES.includes(z);
    roomNav3.hidden = !inW3;
    const act = z === "w3portal4" ? "w3silence" : z;
    roomBtn3.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-w3view") === act));
  }
  if (roomNav4) {
    const inW4 = W4_ZONES.includes(z);
    roomNav4.hidden = !inW4;
    let act;
    if (z === "w4th") act = "w4threshold";
    else if (state.y > 9.0) act = "w4bridgeTop";
    else if (state.y > 1.5) act = "w4gallery2";
    else act = state.z >= 32.0 ? "w4tower" : "w4atrium";
    roomBtn4.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-w4view") === act));
  }
}

function showHover(h) {
  hoverTip.classList.add("is-on");
  if (h.place === "archive") {
    const a = arcById(h.id);
    if (!a) return;
    $("hoverTip-n").textContent = String(a.i + 1).padStart(4, "0");
    $("hoverTip-t").textContent = `${a.year} · ${a.title[lang]}`;
  } else {
    const w = WORK_BY_ID[h.id];
    if (!w) return;
    $("hoverTip-n").textContent = w.no;
    $("hoverTip-t").textContent = w.title[lang];
  }
  canvas.classList.add("is-hover");
}
function hideHover() {
  hoverTip.classList.remove("is-on");
  canvas.classList.remove("is-hover");
}

/* ============================================================ AUTO TOUR */

/* A cinematic waypoint tour that walks the real navigation graph — through Wings I–IV, into the entry throat,
   up the SW perimeter stair hall (Loggia 2.3 · 2F gallery · Mezzanine 8.4 · 3F gallery) and across the sky bridge
   — pausing at highlights to turn toward the framed view. Any manual input
   (drag, click, work click, WASD / arrows, wheel, the tour button again) stops it at once and hands control back. */
const TOUR_GATE_LABEL = { ko: "제4관 준비 중 · 1,632점 아카이브 불러오는 중", en: "Preparing Wing IV · loading the 1,632 archive" };
const TOUR_STOPS = [
  // ---- stage 0 · Wing I — water court · framing gallery · 《Frame》 ----
  { stage: 0, x: 0.00,  z: 19.30, y: 0,    yaw: 0.00,  pitch: 0.085, dwell: 3.2, ko: "제1관 · 수반 마당", en: "Wing I · Water Court" },
  { stage: 0, x: 0.00,  z: 15.40, y: 0,    yaw: 1.35,  pitch: 0.020, dwell: 2.4, ko: "제1관 · 물 위의 수평선", en: "Wing I · Horizon over the Water" },
  { stage: 0, x: 0.00,  z: 9.55,  y: 0,    yaw: 0.00,  pitch: 0.035, dwell: 2.4, ko: "제1관 · 빛의 프레이밍 회랑", en: "Wing I · Framing Gallery" },
  { stage: 0, x: 0.00,  z: -2.50, y: 0,    yaw: 0.00,  pitch: 0.193, dwell: 4.2, ko: "제1관 · 《Frame》", en: "Wing I · Frame" },
  // ---- stage 1 · Wing II — 《위임된 의식》 ----
  { stage: 1, x: 4.95,  z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.075, dwell: 2.2, ko: "제2관 · 전이 전실", en: "Wing II · Threshold" },
  { stage: 1, x: 8.42,  z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.055, dwell: 3.0, ko: "제2관 · 《위임된 의식》 제1실", en: "Wing II · Delegated Consciousness, Room I" },
  { stage: 1, x: 15.58, z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.070, dwell: 2.8, ko: "제2관 · 제2실", en: "Wing II · Room II" },
  { stage: 1, x: 21.12, z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.050, dwell: 2.8, ko: "제2관 · 제3실", en: "Wing II · Room III" },
  // ---- stage 2 · Wing III — Hall of Matter · Room of Silence → the Wing IV portal ----
  { stage: 2, x: 27.92, z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.050, dwell: 2.0, ko: "제3관 · 전이 틈", en: "Wing III · Threshold" },
  { stage: 2, x: 30.95, z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.095, dwell: 3.0, ko: "제3관 · 물성의 방", en: "Wing III · Hall of Matter" },
  { stage: 2, x: 34.00, z: -2.70, y: 0,    yaw: -Math.PI / 2, pitch: 0.085, dwell: 2.4, ko: "제3관 · 《무수한 입자의 떨림》", en: "Wing III · Tremors of Countless Particles" },
  { stage: 2, x: 42.00, z: 1.30,  y: 0,    yaw: Math.PI,      pitch: 0.050, dwell: 3.0, ko: "제3관 · 침묵의 방", en: "Wing III · Room of Silence" },
  { stage: 2, x: 42.00, z: 4.60,  y: 0,    yaw: Math.PI,      pitch: 0.085, dwell: 1.0, gate: true, ko: "제4관 · 입장 준비", en: "Wing IV · Preparing" },
  // ---- stage 3 · Wing IV — threshold · entry throat · atrium release · SW stair hall (Loggia 2.3 · 2F ·
  //      Mezzanine 8.4) · 3F gallery · sky bridge · SE 3F gallery toward the 1,632 tower wall ----
  { stage: 3, x: 42.00, z: 8.60,  y: 0,    yaw: Math.PI,      pitch: 0.050, dwell: 1.4, ko: "제4관 · 문턱", en: "Wing IV · Threshold" },
  { stage: 3, x: 42.00, z: 13.30, y: 0,    yaw: Math.PI,      pitch: 0.120, dwell: 1.8, ko: "제4관 · 좁은 문턱 통로", en: "Wing IV · Compressed Threshold" },
  { stage: 3, x: 42.00, z: 19.30, y: 0,    yaw: Math.PI,      pitch: 0.420, dwell: 3.0, ko: "제4관 · 전작 아카이브 홀", en: "Wing IV · The Inventory" },
  { stage: 3, x: 42.00, z: 24.00, y: 0,    yaw: Math.PI,      pitch: 0.460, dwell: 2.6, ko: "제4관 · 25 m 아트리움", en: "Wing IV · 25 m Atrium" },
  { stage: 3, x: 42.00, z: 36.20, y: 0,    yaw: Math.PI,      pitch: 0.440, dwell: 2.8, ko: "제4관 · 1,632점 타워 월", en: "Wing IV · The 1,632 Tower Wall" },
  { stage: 3, x: 29.35, z: 37.80, y: 0,    yaw: Math.PI,      pitch: 0.160, dwell: 2.2, ko: "제4관 · 외벽 계단탑", en: "Wing IV · Perimeter Stair" },
  { stage: 3, x: 29.30, z: 46.45, y: 2.3,  yaw: -1.55,        pitch: 0.040, dwell: 2.6, ko: "제4관 · 2.3 m 로지아", en: "Wing IV · Loggia 2.3 m" },
  { stage: 3, x: 28.00, z: 21.50, y: 4.6,  yaw: -2.30,        pitch: 0.060, dwell: 2.6, ko: "제4관 · 2층 서측 갤러리", en: "Wing IV · 2F West Gallery" },
  { stage: 3, x: 29.30, z: 39.40, y: 8.4,  yaw: -1.00,        pitch: -0.020, dwell: 2.6, ko: "제4관 · 8.4 m 메자닌", en: "Wing IV · Split-Level Mezzanine" },
  { stage: 3, x: 28.00, z: 31.00, y: 11.0, yaw: -2.35,        pitch: 0.100, dwell: 2.6, ko: "제4관 · 3층 갤러리 전망대", en: "Wing IV · 3F Gallery Lookout" },
  { stage: 3, x: 40.00, z: 21.99, y: 11.0, yaw: -2.00,        pitch: -0.100, dwell: 2.6, ko: "제4관 · 스카이 브리지", en: "Wing IV · Sky Bridge" },
  { stage: 3, x: 56.20, z: 37.20, y: 11.0, yaw: 2.05,         pitch: -0.080, dwell: 4.0, ko: "제4관 · 3층 동측 갤러리", en: "Wing IV · 3F East Gallery & Tower Wall" },
];
const tour = { on: false, idx: 0, phase: "idle", t: 0, speed: 1.75, faded: false, label: null };

function setTourStatus(label) {
  if (!tourStatus || !tourStatusT) return;
  tour.label = label || null;
  if (!label) { tourStatus.classList.remove("is-on"); return; }
  tourStatusT.textContent = lang === "ko" ? label.ko : label.en;
  tourStatus.classList.add("is-on");
}
function setTourButton() {
  if (!tourBtn) return;
  tourBtn.classList.toggle("is-on", tour.on);
  tourBtn.setAttribute("aria-pressed", String(tour.on));
  document.body.classList.toggle("tour-on", tour.on);
}
function beginTourLeg() {
  const s = TOUR_STOPS[tour.idx];
  if (!s) { stopTour(); return; }
  setTourStatus(s);
  state.targetYaw = null; state.targetPitch = null;
  const here = Math.hypot(state.x - s.x, state.z - s.z, (state.y - s.y) * 1.4);
  if (here < 0.35) { state.targetYaw = s.yaw; state.targetPitch = s.pitch; tour.phase = "look"; tour.t = 0; return; }
  const p = findPath(state.x, state.z, s.x, s.z, state.y, s.y);
  if (!p || !p.length) {
    // unreachable stop → try the next one (bounded by the stop list)
    tour.idx++;
    if (tour.idx >= TOUR_STOPS.length) { stopTour(); return; }
    beginTourLeg(); return;
  }
  state.path = p; state.pathIdx = 0; onArrive = null;
  tour.phase = "walk"; tour.t = 0;
}
function advanceTour() {
  const cur = TOUR_STOPS[tour.idx];
  if (cur && cur.gate && !atlasReady()) {
    // hold behind the fade while the Wing IV archive atlas streams in
    tour.phase = "gate"; tour.t = 0; tour.faded = true;
    fade.classList.add("is-on");
    setTourStatus(TOUR_GATE_LABEL);
    ensureAtlases().then(() => {
      if (!tour.on || tour.phase !== "gate") return;
      fade.classList.remove("is-on"); tour.faded = false;
      tour.idx++;
      if (tour.idx >= TOUR_STOPS.length) { stopTour(); return; }
      beginTourLeg();
    }).catch(() => {
      if (!tour.on || tour.phase !== "gate") return;
      fade.classList.remove("is-on"); tour.faded = false;
      tour.idx++;
      if (tour.idx >= TOUR_STOPS.length) { stopTour(); return; }
      beginTourLeg();
    });
    return;
  }
  tour.idx++;
  if (tour.idx >= TOUR_STOPS.length) { stopTour(); return; }
  beginTourLeg();
}
function updateTour(dt) {
  if (!tour.on) return;
  const s = TOUR_STOPS[tour.idx];
  if (!s) { stopTour(); return; }
  if (tour.phase === "walk") {
    state.targetYaw = null;                 // the walker turns toward the path on its own; look ahead to the arriving gaze
    state.targetPitch = s.pitch;
    if (state.path.length === 0) {
      state.targetYaw = s.yaw; state.targetPitch = s.pitch;
      tour.phase = "look"; tour.t = 0;
    }
  } else if (tour.phase === "look") {
    state.targetYaw = s.yaw; state.targetPitch = s.pitch;
    tour.t += dt;
    const done = Math.abs(angDiff(state.yaw, s.yaw)) < 0.03 && Math.abs(state.pitch - s.pitch) < 0.04;
    if (done || tour.t > 2.4) { tour.phase = "dwell"; tour.t = 0; }
  } else if (tour.phase === "dwell") {
    tour.t += dt;
    if (tour.t >= s.dwell) advanceTour();
  }
}
function startTour() {
  if (tour.on) { stopTour(); return; }
  if (lightbox.classList.contains("is-open")) closeLightbox();
  if (panel.classList.contains("is-open")) closePanel();
  cancelWalk(); state.targetYaw = null; state.targetPitch = null; keys.clear(); hideHover();
  const z = zoneOf(state.x, state.z);
  let stage = 0;
  if (z === "w4th" || z === "w4hall") stage = 3;
  else if (W3_ZONES.includes(z)) stage = 2;
  else if (["threshold", "room1", "room2", "room3", "portal3"].includes(z)) stage = 1;
  // join the tour at the nearest reachable highlight of the current wing
  let best = -1, bestD = Infinity;
  for (let i = 0; i < TOUR_STOPS.length; i++) {
    const s = TOUR_STOPS[i];
    if (s.stage !== stage) continue;
    const d3 = Math.hypot(state.x - s.x, state.z - s.z, (state.y - s.y) * 1.6);
    if (d3 < bestD && findPath(state.x, state.z, s.x, s.z, state.y, s.y)) { bestD = d3; best = i; }
  }
  if (best < 0) { best = TOUR_STOPS.findIndex((s) => s.stage >= stage); if (best < 0) best = 0; }
  else if (bestD < 0.9 && best + 1 < TOUR_STOPS.length && TOUR_STOPS[best + 1].stage === stage) best += 1;
  tour.on = true; tour.idx = best; tour.phase = "idle"; tour.t = 0; tour.faded = false;
  setTourButton();
  beginTourLeg();
}
function stopTour() {
  if (!tour.on) return;
  tour.on = false; tour.phase = "idle"; tour.idx = 0; tour.t = 0;
  if (tour.faded) { fade.classList.remove("is-on"); tour.faded = false; }
  cancelWalk(); state.targetYaw = null; state.targetPitch = null;
  setTourButton();
  setTourStatus(null);
}

/* ============================================================ INPUT */

const keys = new Set();
addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (lightbox.classList.contains("is-open")) { closeLightbox(); return; }
    if (panel.classList.contains("is-open")) { closePanel(); return; }
    if (tour.on) { stopTour(); return; }
    cancelWalk();
    return;
  }
  if (e.key === "Tab" || e.metaKey || e.ctrlKey || e.altKey) return;
  if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(e.code)) {
    if (tour.on) stopTour();
    keys.add(e.code);
    if (e.code.startsWith("Arrow") || e.code === "KeyW" || e.code === "KeyS") e.preventDefault();
  }
});
addEventListener("keyup", (e) => { keys.delete(e.code); });
addEventListener("blur", () => keys.clear());

let drag = null;
const pointers = new Map();
let pinch = null;

canvas.addEventListener("pointerdown", (e) => {
  if (tour.on) stopTour();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), fov: camera.fov };
    drag = null;
    return;
  }
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0, yaw: state.yaw, pitch: state.pitch };
  canvas.classList.add("is-dragging");
});
canvas.addEventListener("pointermove", (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    camera.fov = clamp(pinch.fov * (pinch.d / d), 32, 76);
    camera.updateProjectionMatrix();
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5) {
      // grab-the-world drag: pulling the scene right moves the view left, pulling it down moves the view up
      // (both yaw and pitch are inverted relative to a mouse-look camera; touch and mouse share this handler)
      state.yaw = drag.yaw + (e.clientX - drag.sx) * 0.0027;
      state.pitch = clamp(drag.pitch + (e.clientY - drag.sy) * 0.0022, -0.55, 0.95);
      state.targetYaw = null; state.targetPitch = null;
      hideHover();
    }
    return;
  }
  if (e.pointerType === "mouse" && !e.buttons) {
    const hw = hitWork(e);
    if (hw) showHover(hw); else hideHover();
  }
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pinch && pointers.size < 2) {
    pinch = null;
    camera.fov = fovFor(camera.aspect);
    camera.updateProjectionMatrix();
    drag = null;
    return;
  }
  canvas.classList.remove("is-dragging");
  if (!drag) return;
  const wasDrag = drag; drag = null;
  if (wasDrag.moved > 7) return;
  // a click
  if (lightbox.classList.contains("is-open")) return;
  const w = hitWork(e);
  if (w) { hideHover(); goToWork(w.id, { open: true, place: w.place }); return; }
  const p = hitFloor(e);
  if (p) {
    const d = Math.hypot(p.x - state.x, p.z - state.z, p.y - state.y);
    if (d > 0.12) goToPoint(p.x, p.z, null, p.y);
  }
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("pointerleave", () => hideHover());
canvas.addEventListener("wheel", (e) => {
  // optional gentle zoom with the wheel (clamped)
  if (tour.on) stopTour();
  e.preventDefault();
  camera.fov = clamp(camera.fov + e.deltaY * 0.02, 32, 76);
  camera.updateProjectionMatrix();
}, { passive: false });

/* ---- DOM buttons ---- */
document.querySelectorAll("[id]").forEach((el) => {});
$("brand").addEventListener("click", () => jumpView("start"));
if ($("zone")) $("zone").addEventListener("click", () => {});
navBtns.forEach((b) => b.addEventListener("click", () => {
  const v = b.getAttribute("data-view");
  if (v === "court") jumpView("court");
  else if (v === "corridor") jumpView("corridor");
  else if (v === "frame") jumpView("frame");
  else if (v === "wing2") jumpView("wing2");
  else if (v === "wing3") jumpView("wing3");
  else if (v === "wing4") jumpViewGated("wing4");
}));
roomBtns.forEach((b) => b.addEventListener("click", () => { if (b.dataset.roomview) jumpView(b.dataset.roomview); }));
roomBtn3.forEach((b) => b.addEventListener("click", () => { if (b.dataset.w3view) jumpView(b.dataset.w3view); }));
roomBtn4.forEach((b) => b.addEventListener("click", () => { if (b.dataset.w4view) jumpViewGated(b.dataset.w4view); }));
langBtns.forEach((b) => b.addEventListener("click", () => setLang(b.getAttribute("data-lang-btn"))));
if (tourBtn) tourBtn.addEventListener("click", () => { if (tour.on) stopTour(); else startTour(); });
$("panel-close").addEventListener("click", closePanel);
$("lightbox-close").addEventListener("click", closeLightbox);
$("lightbox-zoom").addEventListener("click", toggleLbZoom);
lightboxImg.addEventListener("click", toggleLbZoom);
$("work-chip").addEventListener("click", () => goToWork(state.currentWork || "frame", { open: true, place: state.currentPlace || "main" }));
if ($("work-prev")) $("work-prev").addEventListener("click", () => stepWork(-1));
if ($("work-next")) $("work-next").addEventListener("click", () => stepWork(1));
document.querySelectorAll("[data-jump]").forEach((el) => el.addEventListener("click", () => { if (el.dataset.jump) teleport(el.dataset.jump); }));

// lightbox drag-to-pan while zoomed
{
  const sc = lightbox.querySelector(".lb__scroll");
  let lbDrag = null;
  sc.addEventListener("pointerdown", (e) => {
    if (!state.lbZoom) return;
    lbDrag = { x: e.clientX, y: e.clientY, sl: sc.scrollLeft, st: sc.scrollTop };
    sc.setPointerCapture(e.pointerId);
  });
  sc.addEventListener("pointermove", (e) => {
    if (!lbDrag) return;
    sc.scrollLeft = lbDrag.sl - (e.clientX - lbDrag.x);
    sc.scrollTop = lbDrag.st - (e.clientY - lbDrag.y);
  });
  sc.addEventListener("pointerup", () => { lbDrag = null; });
  sc.addEventListener("pointercancel", () => { lbDrag = null; });
}

/* ============================================================ FRAME LOOP */

let lastNow = 0;
let rafId = 0;
function frame(now) {
  rafId = requestAnimationFrame(frame);
  if (state.paused) return;
  const dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016);
  lastNow = now;
  state.t = now / 1000;
  if (!glLost) {
    simStep(dt);
    renderFrame(state.t);
  }
}
function simStep(dt) { simulate(dt); }
function renderFrame(t) {
  api.tick(t, camera);
  renderer.render(scene, camera);
}

/* ============================================================ INIT */

setLang(lang);
applyCamera();
updateWorkChip();
updateZoneUI();
// warm-up renders (shadow map once, env, program compile)
try {
  api.tick(0, camera);
  renderer.render(scene, camera);
  renderer.shadowMap.needsUpdate = false;
  renderer.render(scene, camera);
} catch (e) { console.warn("warmup", e); }

requestAnimationFrame((n) => {
  lastNow = n;
  veil.classList.add("is-out");
  rafId = requestAnimationFrame(frame);
  setTimeout(() => { window.__EZY6__.ready = true; }, 60);
});

/* ============================================================ VERIFY API */

window.__EZY6__ = {
  ready: false,
  THREE, scene, camera, renderer, api,
  views: VIEWS,
  nav: { rects: NAV_RECTS, blocks: NAV_BLOCKS, zoneOf },
  state: () => ({ x: state.x, y: state.y, z: state.z, yaw: state.yaw, pitch: state.pitch, zone: zoneOf(state.x, state.z), path: state.path.length, fov: camera.fov, panel: state.panelWork, panelPlace: state.panelPlace, currentWork: state.currentWork, currentPlace: state.currentPlace, lang }),
  info: () => ({
    fov: camera.fov, aspect: camera.aspect, dpr, dprCap, isMobile, textureScale: isMobile ? TEXTURE_SCALE_MOBILE : 1,
    atlasLoaded, atlasPending: !!atlasPromise, atlasReady: atlasReady(), atlasSheet: isMobile ? ATLAS_MAX_MOBILE : 4096,
    shadowSize: SHADOW_SIZE, workMax: isMobile ? WORK_MAX_MOBILE : null,
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries,
    workSize: WORK_SIZE, workPos: WORK_POS.toArray(), work: WORK.title,
    works: WORKS.length, artMeshes: artMeshes.length,
    archive: ARCHIVE.length, archiveInstances: api.archiveInfo.instances, archiveDrawCalls: api.archiveInfo.drawCalls,
    archiveSheets: api.archiveInfo.sheets, archiveBySheet: api.archiveInfo.bySheet, archiveMeshes: arcSheets.length,
  }),
  loadAtlases: () => ensureAtlases(),
  atlasState: () => ({ atlasLoaded, atlasPending: !!atlasPromise, ready: atlasReady(), visibleSheets: arcSheets.filter((m) => m.visible).length }),
  archive: (from = 0, count = ARCHIVE.length) => ARCHIVE.slice(from, from + count).map((a) => ({
    i: a.i, id: a.id, year: a.year, series: a.series, title: a.title, group: a.group, medium: a.medium,
    dims: a.dims, H_cm: a.H_cm, W_cm: a.W_cm, w: a.w, h: a.h, fw: a.fw, unrecorded: a.unrecorded, nat: a.nat,
    img: a.img, url: a.url, feat: a.feat, atlas: a.atlas, uv: a.uv, fit: a.fit,
    pos: a.pos, yaw: a.yaw, view: a.view, surface: a.surface, surfaceText: a.surfaceText,
  })),
  archiveInfo: () => ({
    total: ARCHIVE.length, sheets: ARCHIVE_SHEETS, drawCalls: api.archiveInfo.drawCalls, instances: api.archiveInfo.instances,
    bySheet: api.archiveInfo.bySheet, sheetNames: arcSheets.map((m) => m.name), w4: W4, surfaces: SURFACES_W4.length,
  }),
  works: () => WORKS.map((w) => {
    const m = modelOf(w);
    const mesh = artById[w.id];
    return {
      id: w.id, no: w.no, series: w.series, title: w.title, year: w.year, medium: w.medium, dims: w.dims,
      w: w.w, h: w.h, unrecorded: !!w.unrecorded, nat: w.nat, img: w.img, url: w.url, hasInstall: !!w.install,
      model: m,
      mesh: mesh ? { w: mesh.geometry.parameters.width, h: mesh.geometry.parameters.height, pos: mesh.position.toArray(), yaw: mesh.rotation.y, name: mesh.name } : null,
    };
  }),
  teleport,
  canStand,
  pathPoints: () => state.path.map((p) => [Number(p[0].toFixed(2)), Number(p[1].toFixed(2))]),
  setPose: (x, z, yaw = 0, pitch = 0, y = 0) => { cancelWalk(); state.x = x; state.z = z; state.y = y; state.yaw = yaw; state.pitch = pitch; state.targetYaw = null; state.targetPitch = null; state.bob = 0; state.bobAmp = 0; applyCamera(); updateZoneUI(); },
  footAt: (x, z, y) => footAt(x, z, y),
  layerCells: (k) => { let c = 0; const w = walkL[k] || []; for (let i = 0; i < w.length; i++) c += w[i]; return c; },
  layerAt: (x, z) => { const r = []; for (let k = 0; k < NLAYER; k++) { const i = cellOfL(k, x, z); r.push(i < 0 ? null : +yL[k][i].toFixed(3)); } return r; },
  surfaceAt: (layer, x, z) => w4SurfaceAt(layer, x, z),
  onBridge: (x, z) => w4OnBridge(x, z),
  jumpView,
  startTour, stopTour,
  tourStops: () => TOUR_STOPS.map((s) => ({ stage: s.stage, x: s.x, z: s.z, y: s.y, yaw: s.yaw, pitch: s.pitch, dwell: s.dwell, gate: !!s.gate, ko: s.ko, en: s.en })),
  tourState: () => ({ on: tour.on, idx: tour.idx, phase: tour.phase, stops: TOUR_STOPS.length, x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +state.y.toFixed(2), label: tour.label ? tour.label[lang] : null, statusText: tourStatusT ? tourStatusT.textContent : "", buttonOn: tourBtn ? tourBtn.classList.contains("is-on") : false }),
  goToWork, goToWorkNow, stepWork,
  arcModel: (id) => { const a = arcById(id); return a ? arcModelCached(a) : null; },
  walkTo: (x, z, ty = null) => { const ok = goToPoint(x, z, null, ty); return ok; },
  openPanel, closePanel, openLightbox, closeLightbox, toggleLbZoom, setLang,
  pause: () => { state.paused = true; cancelAnimationFrame(rafId); },
  resume: () => { state.paused = false; lastNow = 0; cancelAnimationFrame(rafId); rafId = requestAnimationFrame(frame); },
  step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) { simStep(dt); } },
  renderOnce: (t = 1.0) => { renderFrame(t); },
  renderAt: (viewName) => { teleport(viewName); renderFrame(1.0); },
  clickAt: (clientX, clientY) => { // programmatic click through the same handlers
    const w = hitWork({ clientX, clientY });
    if (w) { goToWork(w.id, { open: true, place: w.place }); return "work:" + w.id; }
    const p = hitFloor({ clientX, clientY });
    if (p) { const ok = goToPoint(p.x, p.z, null, p.y); return ok ? `floor:${p.x.toFixed(2)},${p.z.toFixed(2)}` : "floor-nopath"; }
    return "none";
  },
  hitAt: (clientX, clientY) => hitWork({ clientX, clientY }),
  project: (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, z: v.z };
  },
  lighting: () => ({
    exposure: renderer.toneMappingExposure,
    sun: api.sun.intensity, hemi: api.hemi.intensity, fill: 0, graze: api.graze.intensity, down: api.down.intensity,
    env: scene.environmentIntensity,
    w2VestLight: api.w2VestLight.intensity, w2Room1: api.w2Room1a.intensity, w2Room2: api.w2Room2a.intensity, w2Room3: api.w2Room3a.intensity, door3Light: api.door3Light.intensity,
    w3ThLight: api.w3ThLight.intensity, w3HallA: api.w3HallA.intensity, w3HallB: api.w3HallB.intensity, w3SilLight: api.w3SilLight.intensity,
    w3FieldSpot: api.w3FieldSpot.intensity, w3SilSpots: api.w3SilSpots.map((s) => s.intensity),
    w4Spots: api.w4Spots.map((s) => s.intensity), w4PointA: api.w4PointA.intensity, w4PointB: api.w4PointB.intensity, w4PointC: api.w4PointC.intensity, w4ThLight: api.w4ThLight.intensity,
    w4StairLightA: api.w4StairLightA.intensity, w4StairLightB: api.w4StairLightB.intensity, w4ThroatLight: api.w4ThroatLight.intensity,
  }),
  setExposure: (v) => { renderer.toneMappingExposure = v; },
  setLight: (name, v) => {
    if (name === "hemi") api.hemi.intensity = v;
    else if (name === "sun") api.sun.intensity = v;
    else if (name === "graze") api.graze.intensity = v;
    else if (name === "down") api.down.intensity = v;
    else if (name === "exposure") renderer.toneMappingExposure = v;
    else if (name === "env") scene.environmentIntensity = v;
    else if (name === "corrLight") api.corrLight.intensity = v;
    else if (name === "doorLight") api.doorLight.intensity = v;
    else if (name === "w2VestLight") api.w2VestLight.intensity = v;
    else if (name === "w2Room1a") api.w2Room1a.intensity = v;
    else if (name === "w2Room1b") api.w2Room1b.intensity = v;
    else if (name === "w2Room2a") api.w2Room2a.intensity = v;
    else if (name === "w2Room2b") api.w2Room2b.intensity = v;
    else if (name === "w2Room3a") api.w2Room3a.intensity = v;
    else if (name === "w2Room3b") api.w2Room3b.intensity = v;
    else if (name === "door3Light") api.door3Light.intensity = v;
    else if (name === "w3ThLight") api.w3ThLight.intensity = v;
    else if (name === "w3HallA") api.w3HallA.intensity = v;
    else if (name === "w3HallB") api.w3HallB.intensity = v;
    else if (name === "w3SilLight") api.w3SilLight.intensity = v;
    else if (name === "w3FieldSpot") api.w3FieldSpot.intensity = v;
    else if (name === "w3SilSpots") api.w3SilSpots.forEach((s) => { s.intensity = v; });
    else if (name === "w4Spots") api.w4Spots.forEach((s) => { s.intensity = v; });
    else if (name === "w4PointA") api.w4PointA.intensity = v;
    else if (name === "w4PointB") api.w4PointB.intensity = v;
    else if (name === "w4PointC") api.w4PointC.intensity = v;
    else if (name === "w4ThLight") api.w4ThLight.intensity = v;
    else if (name === "w4StairLightA") api.w4StairLightA.intensity = v;
    else if (name === "w4StairLightB") api.w4StairLightB.intensity = v;
    else if (name === "w4ThroatLight") api.w4ThroatLight.intensity = v;
  },
};

