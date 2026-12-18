/* ==========================================================================
   Lee Ji Hwan — A Museum in Four Wings · V5 «Sublime — The Inventory»
   gallery controller
   Renderer, camera (near 0.18 / far 90), walking (click-to-walk A* on a
   0.22 m grid + WASD), drag-to-look, artwork hover & click, wing jump,
   work rail, bilingual panel, high-resolution lightbox, water reflection.
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";
import { WORKS, WORK_BY_ID, ARCHIVE, ARCHIVE_BY_ID, WINGS, ZONES, VIEWS, STR, SERIES, EYE, ARCHIVE_TOTAL, ARCHIVE_SHEETS } from "./data.js";
import { buildMuseum, navQuery, zoneOf } from "./architecture.js";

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
const hoverTip = $("hoverTip");
const wingBtns = Array.from(document.querySelectorAll(".wing-btn"));

const params = new URLSearchParams(location.search);
let lang = rootEl.getAttribute("data-lang") === "ko" ? "ko" : "en";
const isCoarse = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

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
const dpr = Number.isFinite(dprOverride) ? clamp(dprOverride, 0.5, 2) : Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

/* Context-loss guard (attached before any texture exists): while the context is
   lost nothing is rendered; on restore the hooks rebuild whatever is needed
   (the atlas bitmaps) and only then rendering resumes. */
let glLost = false;
const restoreHooks = [];
canvas.addEventListener("webglcontextlost", () => {
  glLost = true;
  setTimeout(() => { if (glLost) location.reload(); }, 12000);   // never restored → start clean
});
canvas.addEventListener("webglcontextrestored", () => {
  (async () => {
    await new Promise((r) => setTimeout(r, 60));
    for (const hook of restoreHooks) { try { await hook(); } catch (e) { /* ignore */ } }
    glLost = false;
  })();
});

const scene = new THREE.Scene();
// depth precision: near 0.18 / far 90
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.18, 95);
camera.rotation.order = "YXZ";

function fovFor(aspect) {
  if (aspect < 0.8) return 72;
  if (aspect < 1.25) return 62;
  return 55;
}
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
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

if (veilFill) veilFill.style.width = "6%";
const images = {};
let imgsOk = 0;
await Promise.all(WORKS.map(async (w) => {
  try { images[w.id] = await loadImage(w.img); } catch (e) { console.warn("image preload problem", w.img, e); }
  imgsOk++;
  if (veilFill) veilFill.style.width = (6 + (imgsOk / WORKS.length) * 62) + "%";
}));

/* Wing IV — 7 atlas sheets (4096² · 16×16 cells of 256² · all 1,632 works).
   Decoded as ImageBitmaps (flipped so v=1 is the top of each cell) and closed right
   after the GPU upload — keeps ~450 MB of decoded bitmaps out of memory. */
const atlases = new Array(ARCHIVE_SHEETS);
const atlasBlobs = new Array(ARCHIVE_SHEETS);
let atlasOk = 0;
await Promise.all(Array.from({ length: ARCHIVE_SHEETS }, async (_, i) => {
  const url = "assets/atlas/atlas_" + String(i).padStart(2, "0") + ".jpg";
  try {
    const blob = await (await fetch(url)).blob();
    atlasBlobs[i] = blob;
    atlases[i] = await createImageBitmap(blob, { imageOrientation: "flipY" });
    atlasOk++;
    if (veilFill) veilFill.style.width = (68 + (atlasOk / ARCHIVE_SHEETS) * 26) + "%";
  } catch (e) { console.warn("atlas preload problem", url, e); }
}));

/* ------------------------------------------------------------ the building */

const api = buildMuseum({ scene, renderer, images, atlases, atlasBlobs });
if (veilFill) veilFill.style.width = "96%";

/* On a context restore, rebuild the atlas bitmaps (closed after their first upload)
   from the fetched blobs and re-upload them — so Three never uploads a detached bitmap. */
restoreHooks.push(async () => {
  for (const rec of api.archiveTextures || []) {
    try {
      if (!rec.blob) continue;
      const bmp = await createImageBitmap(rec.blob, { imageOrientation: "flipY" });
      rec.tex.image = bmp;
      rec.tex.needsUpdate = true;
      renderer.initTexture(rec.tex);
      if (bmp.close) bmp.close();
    } catch (e) { /* ignore */ }
  }
});

/* ============================================================ NAVIGATION */

const SAMPLE = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, 0.7071], [-0.7071, -0.7071],
];
const BODY_R = 0.30;

function pointOk(x, z) { return navQuery(x, z).ok; }

function canStand(x, z) {
  for (let i = 0; i < SAMPLE.length; i++) {
    if (!pointOk(x + SAMPLE[i][0] * BODY_R, z + SAMPLE[i][1] * BODY_R)) return false;
  }
  return true;
}

function zoneAt(x, z) { return zoneOf(x, z); }

/* ------------------------------------------------------------ A* grid map */

const BX0 = -20.8, BX1 = 19.6, BZ0 = -25.9, BZ1 = 39.2;

const GC = 0.24;
const GW = Math.ceil((BX1 - BX0) / GC);
const GH = Math.ceil((BZ1 - BZ0) / GC);
const GN = GW * GH;
const walkable = new Uint8Array(GN);
for (let iz = 0; iz < GH; iz++) {
  for (let ix = 0; ix < GW; ix++) {
    const cx = BX0 + (ix + 0.5) * GC, cz = BZ0 + (iz + 0.5) * GC;
    walkable[iz * GW + ix] = canStand(cx, cz) ? 1 : 0;
  }
}

const cellX = (ix) => BX0 + (ix + 0.5) * GC;
const cellZ = (iz) => BZ0 + (iz + 0.5) * GC;

function cellOf(x, z) {
  const ix = Math.floor((x - BX0) / GC), iz = Math.floor((z - BZ0) / GC);
  if (ix < 0 || iz < 0 || ix >= GW || iz >= GH) return -1;
  const idx = iz * GW + ix;
  return walkable[idx] ? idx : -1;
}

function nearestWalkable(x, z, maxR = 24) {
  const ix0 = clamp(Math.floor((x - BX0) / GC), 0, GW - 1);
  const iz0 = clamp(Math.floor((z - BZ0) / GC), 0, GH - 1);
  let best = -1, bestD = Infinity;
  for (let r = 0; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const ix = ix0 + dx, iz = iz0 + dz;
        if (ix < 0 || iz < 0 || ix >= GW || iz >= GH) continue;
        const idx = iz * GW + ix;
        if (!walkable[idx]) continue;
        const d = (cellX(ix) - x) ** 2 + (cellZ(iz) - z) ** 2;
        if (d < bestD) { bestD = d; best = idx; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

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

const gScore = new Float32Array(GN);
const cameFrom = new Int32Array(GN);
const closed = new Uint8Array(GN);
const NB = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142],
];

function lineWalkable(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(1, Math.ceil(d / 0.09));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!canStand(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

function findPath(sx, sz, tx, tz) {
  let start = cellOf(sx, sz); if (start < 0) start = nearestWalkable(sx, sz, 8);
  let goal = cellOf(tx, tz); if (goal < 0) goal = nearestWalkable(tx, tz, 14);
  if (start < 0 || goal < 0) return null;

  gScore.fill(Infinity); cameFrom.fill(-1); closed.fill(0);
  const gx = goal % GW, gz = (goal / GW) | 0;
  const hfun = (idx) => {
    const ix = idx % GW, iz = (idx / GW) | 0;
    const dx = Math.abs(ix - gx), dz = Math.abs(iz - gz);
    return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz));
  };

  const open = new MinHeap();
  gScore[start] = 0;
  open.push(hfun(start), start);
  let found = false, guard = 0;

  while (open.size && guard++ < 80000) {
    const cur = open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) { found = true; break; }
    const ix = cur % GW, iz = (cur / GW) | 0;
    for (let n = 0; n < 8; n++) {
      const jx = ix + NB[n][0], jz = iz + NB[n][1];
      if (jx < 0 || jz < 0 || jx >= GW || jz >= GH) continue;
      const nb = jz * GW + jx;
      if (!walkable[nb] || closed[nb]) continue;
      if (n >= 4) {
        if (!walkable[iz * GW + jx] || !walkable[jz * GW + ix]) continue;
      }
      const ng = gScore[cur] + NB[n][2];
      if (ng < gScore[nb]) {
        gScore[nb] = ng; cameFrom[nb] = cur;
        open.push(ng + hfun(nb), nb);
      }
    }
  }
  if (!found) return null;

  const pts = [];
  let c = goal;
  while (c >= 0) {
    pts.push({ x: cellX(c % GW), z: cellZ((c / GW) | 0) });
    c = cameFrom[c];
  }
  pts.reverse();

  if (canStand(tx, tz)) {
    const last = pts[pts.length - 1];
    if (Math.hypot(last.x - tx, last.z - tz) > 0.05) pts.push({ x: tx, z: tz });
  }

  const raw = [{ x: sx, z: sz }, ...pts];
  const out = [];
  let i = 0;
  while (i < raw.length - 1) {
    let j = raw.length - 1;
    for (; j > i + 1; j--) {
      if (lineWalkable(raw[i].x, raw[i].z, raw[j].x, raw[j].z)) break;
    }
    out.push(raw[j]);
    i = j;
  }
  if (out.length && Math.hypot(out[0].x - sx, out[0].z - sz) < 0.06) out.shift();
  return out;
}

/* ============================================================== CAMERA */

const holder = {
  pos: new THREE.Vector3(VIEWS.entry.pos[0], EYE, VIEWS.entry.pos[1]),
  yaw: VIEWS.entry.yaw,
  pitch: VIEWS.entry.pitch,
};

const walk = { active: false, path: [], idx: 0, speed: 2.7, pendingWork: null, align: null };

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function easeYawTo(target, dt, rate) {
  const d = angDiff(target, holder.yaw);
  holder.yaw += d * (1 - Math.exp(-dt * rate));
  if (Math.abs(d) < 0.004) { holder.yaw = target; return true; }
  return false;
}

function cancelWalk() {
  walk.active = false; walk.path = []; walk.idx = 0;
  walk.pendingWork = null; walk.align = null;
}

function applyCamera() {
  camera.position.set(holder.pos.x, EYE, holder.pos.z);
  camera.rotation.set(holder.pitch, holder.yaw, 0, "YXZ");
  camera.updateMatrixWorld();
}

function updateWalk(dt) {
  if (walk.active) {
    let remain = walk.speed * dt;
    let guard = 0;
    while (remain > 0 && walk.idx < walk.path.length && guard++ < 8) {
      const t = walk.path[walk.idx];
      const dx = t.x - holder.pos.x, dz = t.z - holder.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= remain + 1e-4) {
        holder.pos.x = t.x; holder.pos.z = t.z;
        remain -= dist; walk.idx++;
      } else {
        holder.pos.x += (dx / dist) * remain;
        holder.pos.z += (dz / dist) * remain;
        if (!pointer.active) easeYawTo(Math.atan2(-dx, -dz), dt, 4.0);
        remain = 0;
      }
    }
    if (walk.idx >= walk.path.length) {
      walk.active = false;
      if (walk.pendingWork) {
        const pw = walk.pendingWork;
        const v = (pw.place === "archive" ? ARCHIVE_BY_ID[pw.id].view : WORK_BY_ID[pw.id].view);
        walk.align = { yaw: v.yaw, pitch: v.pitch, work: pw.id, place: pw.place, t: 0 };
        walk.pendingWork = null;
      }
    }
  }
  if (walk.align) {
    const a = walk.align;
    const doneY = easeYawTo(a.yaw, dt, 5.5);
    holder.pitch += (a.pitch - holder.pitch) * (1 - Math.exp(-dt * 5.5));
    a.t += dt;
    if ((doneY && Math.abs(a.pitch - holder.pitch) < 0.012) || a.t > 1.2) {
      const id = a.work, pl = a.place || "main"; walk.align = null;
      holder.pitch = a.pitch;
      openPanel(id, pl);
    }
  }
}

const keys = new Set();
function updateKeys(dt) {
  if (pointer.active) return;
  const k = keys;
  const fwd = ((k.has("w") || k.has("arrowup")) ? 1 : 0) - ((k.has("s") || k.has("arrowdown")) ? 1 : 0);
  const strafe = ((k.has("d") || k.has("arrowright")) ? 1 : 0) - ((k.has("a") || k.has("arrowleft")) ? 1 : 0);
  const turn = (k.has("q") ? 1 : 0) - (k.has("e") ? 1 : 0);
  if (turn) { holder.yaw += turn * 1.7 * dt; cancelWalk(); }
  if (!fwd && !strafe) return;
  cancelWalk(); hoverHide();
  const speed = (k.has("shift") ? 4.3 : 2.6) * dt;
  const sy = Math.sin(holder.yaw), cy = Math.cos(holder.yaw);
  let dx = -sy * fwd + cy * strafe;
  let dz = -cy * fwd - sy * strafe;
  const len = Math.hypot(dx, dz) || 1;
  dx = (dx / len) * speed; dz = (dz / len) * speed;
  const x = holder.pos.x, z = holder.pos.z;
  if (canStand(x + dx, z)) holder.pos.x = x + dx;
  if (canStand(holder.pos.x, z + dz)) holder.pos.z = z + dz;
}

/* ============================================================== POINTER */

const pointer = { active: false, id: null, x: 0, y: 0, sx: 0, sy: 0, moved: false, downT: 0, type: "mouse" };

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  pointer.active = true; pointer.id = e.pointerId;
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.sx = e.clientX; pointer.sy = e.clientY;
  pointer.moved = false; pointer.downT = performance.now(); pointer.type = e.pointerType;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});

canvas.addEventListener("pointermove", (e) => {
  if (pointer.active && e.pointerId === pointer.id) {
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (!pointer.moved && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 5) {
      pointer.moved = true;
      canvas.classList.add("is-dragging");
      cancelWalk(); hoverHide();
    }
    if (pointer.moved) {
      holder.yaw += dx * 0.0032;
      holder.pitch = clamp(holder.pitch + dy * 0.0026, -1.05, 1.05);
    }
  } else {
    hoverAt(e);
  }
});

function endPointer(e) {
  if (!pointer.active || e.pointerId !== pointer.id) return;
  pointer.active = false;
  canvas.classList.remove("is-dragging");
  const dt = performance.now() - pointer.downT;
  if (!pointer.moved && dt < 800) handleClick(e);
  if (pointer.type !== "mouse") hoverHide();
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", (e) => {
  if (pointer.id === e.pointerId) { pointer.active = false; canvas.classList.remove("is-dragging"); }
});
canvas.addEventListener("pointerleave", () => { if (!pointer.active) hoverHide(); });

/* ------------------------------------------------------------- raycasting */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ART_LIST = api.artMeshes.map((a) => a.mesh);
const ARC_LIST = api.archiveInstanced.list;
const workOf = (id) => WORK_BY_ID[id] || ARCHIVE_BY_ID[id];

function pick(e, list) {
  const r = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(list, false);
}

function hitWork(e) {
  const hits = pick(e, ART_LIST);
  if (hits.length) {
    const nm = hits[0].object.name;
    return { id: nm.replace("work-", ""), place: "main" };
  }
  /* Wing IV — the 1,632 works live in 7 InstancedMeshes; instanceId → archive work */
  const ah = pick(e, ARC_LIST);
  if (ah.length) {
    const h = ah[0];
    const id = h.object.userData.archiveIds[h.instanceId];
    if (id) return { id, place: "archive", instanceId: h.instanceId, sheet: h.object.userData.sheet };
  }
  return null;
}
function hitFloor(e) {
  const hits = pick(e, api.floorMeshes);
  return hits.length ? hits[0] : null;
}

/* ------------------------------------------------------------ actions */

let activeSeq = 0;  // index into WORKS for the rail
let activeArchiveId = null;  // set when an archive-only work (no own page) is active

function setActiveWork(seq) {
  activeArchiveId = null;
  activeSeq = ((seq % WORKS.length) + WORKS.length) % WORKS.length;
  const w = WORKS[activeSeq];
  $("work-count").textContent = w.no + " / " + String(WORKS.length).padStart(2, "0");
  $("work-name").textContent = L(w.short || w.title);
  document.title = L(STR.docTitle);
}

function setActiveArchive(id) {
  const a = ARCHIVE_BY_ID[id];
  if (!a) return;
  activeArchiveId = id;
  $("work-count").textContent = String(a.i + 1).padStart(4, "0") + " / " + ARCHIVE_TOTAL.toLocaleString("en-US");
  $("work-name").textContent = L(a.title);
  document.title = L(STR.docTitle);
}

function goToWork(id, opts = {}) {
  const work = WORK_BY_ID[id], arc = ARCHIVE_BY_ID[id];
  const place = opts.place === "archive" ? "archive" : "main";
  if (place === "archive" ? !arc : !work) return;
  const v = place === "archive" ? arc.view : work.view;
  if (place === "archive" && !work) setActiveArchive(id); else setActiveWork(work.seq - 1);
  if (opts.jump) { jumpToView(v, id, place); return; }
  const dist = Math.hypot(holder.pos.x - v.pos[0], holder.pos.z - v.pos[1]);
  if (dist < 0.35) {
    cancelWalk(); hoverHide();
    holder.yaw = v.yaw; holder.pitch = v.pitch; applyCamera();
    openPanel(id, place); return;
  }
  const path = findPath(holder.pos.x, holder.pos.z, v.pos[0], v.pos[1]);
  if (!path || path.length === 0) { jumpToView(v, id, place); return; }
  closePanel(); hoverHide();
  walk.path = path; walk.idx = 0; walk.speed = 2.75;
  walk.active = true; walk.pendingWork = { id, place }; walk.align = null;
}

function goToPoint(tx, tz) {
  const path = findPath(holder.pos.x, holder.pos.z, tx, tz);
  if (!path || !path.length) return false;
  closePanel(); hoverHide();
  walk.path = path; walk.idx = 0; walk.speed = 2.6;
  walk.active = true; walk.pendingWork = null; walk.align = null;
  return true;
}

function jumpToView(v, workId = null, place = "main") {
  cancelWalk(); hoverHide();
  const apply = () => {
    holder.pos.set(v.pos[0], EYE, v.pos[1]);
    holder.yaw = v.yaw; holder.pitch = v.pitch;
    applyCamera();
    updateZoneUI(zoneAt(holder.pos.x, holder.pos.z));
    if (workId) openPanel(workId, place); else closePanel();
  };
  if (reducedMotion) { apply(); return; }
  fade.classList.add("is-on");
  setTimeout(() => {
    apply();
    setTimeout(() => fade.classList.remove("is-on"), 80);
  }, 270);
}

function handleClick(e) {
  if (fade.classList.contains("is-on")) return;
  const w = hitWork(e);
  if (w) { goToWork(w.id, { place: w.place }); return; }
  const f = hitFloor(e);
  if (f) goToPoint(f.point.x, f.point.z);
}

function hoverAt(e) {
  if (pointer.active) return;
  if (e.pointerType && e.pointerType !== "mouse") return;
  const w = hitWork(e);
  if (w) {
    canvas.classList.add("is-hover");
    showHoverTip(w.id);
  } else {
    canvas.classList.remove("is-hover");
    hoverHide();
  }
}

let hoverId = null;
function showHoverTip(id) {
  if (hoverId === id) return;
  hoverId = id;
  const w = workOf(id);
  if (!w) return;
  $("hoverTip-n").textContent = w.no ? w.no : w.year;
  $("hoverTip-t").textContent = L(w.title);
  hoverTip.classList.add("is-on");
}
function hoverHide() {
  if (hoverId === null) return;
  hoverId = null;
  hoverTip.classList.remove("is-on");
  canvas.classList.remove("is-hover");
}

/* ================================================================ PANEL */

let panelWork = null;
let panelPlace = "main";

function wingLine(work, place) {
  const wing = WINGS[place === "archive" ? "w4" : work.wing];
  return lang === "ko" ? wing.name.ko : wing.name.en;
}

function buildPanelHTML(work, place = "main") {
  const s = SERIES[work.series];
  const primary = lang === "en" ? work.title.en : work.title.ko;
  const other = lang === "en" ? work.title.ko : work.title.en;
  const paras = s.text[lang].map((p) => `<p>${esc(p)}</p>`).join("");
  const install = work.install
    ? `<dt>${esc(L(STR.install))}</dt><dd>${esc(L(work.install))}</dd>` : "";
  return `
    <p class="p-top">No. ${work.no} · ${esc(wingLine(work, place))}</p>
    <h2 class="p-title" id="panel-title">${esc(primary)}</h2>
    <p class="p-alt">${esc(other)}</p>
    <button type="button" class="p-figure" id="p-figure" aria-label="${esc(L(STR.viewImage))}">
      <img src="${esc(work.img)}" alt="${esc(work.title.en)}, ${esc(work.year)}">
    </button>
    <p class="p-figcap">${esc(L(STR.imageHint))}</p>
    <dl class="p-meta">
      <dt>${esc(L(STR.year))}</dt><dd>${esc(work.year)}</dd>
      <dt>${esc(L(STR.medium))}</dt><dd>${esc(L(work.medium))}</dd>
      <dt>${esc(L(STR.dims))}</dt><dd>${esc(L(work.dims))}</dd>
      <dt>${esc(L(STR.series))}</dt><dd>${esc(L(s.name))} — ${esc(L(s.sub))}</dd>
      ${install}
    </dl>
    <p class="p-sec-label">${lang === "ko" ? "연작 노트" : "Series note"}</p>
    <p class="p-series-name">${esc(L(s.name))}</p>
    <p class="p-series-sub">${esc(L(s.sub))} · ${esc(L(s.meta))}</p>
    <div class="p-note">${paras}</div>
    <div class="p-links">
      <a class="p-link" href="${esc(work.url)}" target="_blank" rel="noopener">${esc(L(STR.onSite))} <span aria-hidden="true">↗</span></a>
      <a class="p-link" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(L(STR.seriesPage))}</a>
    </div>
    <p class="p-figcap" style="margin-top:18px">${esc(L(STR.scaleNote))}</p>
  `;
}

function buildArchivePanelHTML(a) {
  const primary = lang === "en" ? a.title.en : a.title.ko;
  const other = lang === "en" ? a.title.ko : a.title.en;
  const pos = a.surfaceText ? (lang === "ko" ? a.surfaceText.ko : a.surfaceText.en) : (lang === "ko" ? ("벽면 " + (a.facet + 1)) : ("wall " + (a.facet + 1)));
  return `
    <p class="p-top">${esc(L(STR.archiveIndex))} ${String(a.i + 1).padStart(4, "0")} / ${ARCHIVE_TOTAL.toLocaleString("en-US")} · ${esc(L(WINGS.w4.name))}</p>
    <h2 class="p-title" id="panel-title">${esc(primary)}</h2>
    <p class="p-alt">${esc(other)}</p>
    <button type="button" class="p-figure" id="p-figure" aria-label="${esc(L(STR.viewImage))}">
      <img src="${esc(a.img)}" alt="${esc(a.title.en)}, ${esc(a.year)}">
    </button>
    <p class="p-figcap">${esc(L(STR.imageHint))}</p>
    <dl class="p-meta">
      <dt>${esc(L(STR.year))}</dt><dd>${esc(a.year)}</dd>
      <dt>${esc(L(STR.groupQ))}</dt><dd>${esc(L(a.group))}</dd>
      <dt>${esc(L(STR.medium))}</dt><dd>${esc(L(a.medium))}</dd>
      <dt>${esc(L(STR.dims))}</dt><dd>${esc(L(a.dims))}</dd>
      <dt>${esc(L(STR.archiveIndex))}</dt><dd>${esc(L(WINGS.w4.name))} · ${esc(pos)}</dd>
    </dl>
    <p class="p-sec-label">${lang === "ko" ? "안내" : "Note"}</p>
    <div class="p-note"><p>${esc(L(STR.archiveOnlyNote))}</p></div>
    <div class="p-links">
      <a class="p-link" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(L(STR.allWorks))}</a>
    </div>
    <p class="p-figcap" style="margin-top:18px">${esc(L(STR.scaleNote))}</p>
  `;
}

function openPanel(id, place = "main") {
  const work = WORK_BY_ID[id], arc = ARCHIVE_BY_ID[id];
  if (!work && !arc) return;
  panelWork = id; panelPlace = place;
  if (place === "archive" && !work) panelBody.innerHTML = buildArchivePanelHTML(arc);
  else panelBody.innerHTML = buildPanelHTML(work, place);
  panelBody.scrollTop = 0;
  panel.classList.add("is-open");
  panel.setAttribute("aria-hidden", "false");
  document.body.classList.add("panel-open");
  if (place === "archive" && !work) setActiveArchive(id); else setActiveWork(work.seq - 1);
  const fig = $("p-figure");
  if (fig) fig.addEventListener("click", () => openLightbox(id));
}

function closePanel() {
  if (!panelWork) return;
  panelWork = null;
  panel.classList.remove("is-open");
  panel.setAttribute("aria-hidden", "true");
  document.body.classList.remove("panel-open");
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
}

/* ============================================================== LIGHTBOX */

let lbOpen = false;
let lbZoom = false;
let lbWork = null;

function openLightbox(id) {
  const work = workOf(id);
  if (!work) return;
  lbWork = id; lbOpen = true; lbZoom = false;
  lightboxImg.src = work.img;
  lightboxImg.alt = work.title.en + ", " + work.year;
  lightbox.classList.add("is-open");
  lightbox.classList.remove("is-zoom");
  lightbox.setAttribute("aria-hidden", "false");
  lightboxImg.style.width = ""; lightboxImg.style.maxWidth = ""; lightboxImg.style.maxHeight = "";
  $("lightbox-cap").textContent = (lang === "ko" ? work.title.ko : work.title.en) + " · " + work.year + " · " + L(work.dims);
  $("lightbox-hint").textContent = L(STR.lightboxHint);
  $("lightbox-zoom").textContent = "2×";
}

function closeLightbox() {
  if (!lbOpen) return;
  lbOpen = false; lbZoom = false;
  lightbox.classList.remove("is-open");
  lightbox.setAttribute("aria-hidden", "true");
}

function toggleLbZoom() {
  if (!lbOpen) return;
  lbZoom = !lbZoom;
  if (lbZoom) {
    const r = lightboxImg.getBoundingClientRect();
    lightbox.style.setProperty("--lw", r.width + "px");
    lightbox.classList.add("is-zoom");
    lightboxImg.style.maxWidth = "none"; lightboxImg.style.maxHeight = "none";
    lightboxImg.style.width = Math.round(r.width * 2) + "px";
    $("lightbox-zoom").textContent = L(STR.lightboxFit);
    const sc = $("lightbox-scroll");
    sc.scrollLeft = Math.max(0, (sc.scrollWidth - sc.clientWidth) / 2);
    sc.scrollTop = Math.max(0, (sc.scrollHeight - sc.clientHeight) / 2);
  } else {
    lightbox.classList.remove("is-zoom");
    lightbox.style.removeProperty("--lw");
    lightboxImg.style.width = ""; lightboxImg.style.maxWidth = ""; lightboxImg.style.maxHeight = "";
    $("lightbox-zoom").textContent = "2×";
  }
}

$("lightbox-close").addEventListener("click", closeLightbox);
$("lightbox-zoom").addEventListener("click", (e) => { e.stopPropagation(); toggleLbZoom(); });
lightboxImg.addEventListener("click", (e) => { e.stopPropagation(); toggleLbZoom(); });
lightbox.addEventListener("click", (e) => { if (e.target === lightbox || e.target === $("lightbox-scroll")) closeLightbox(); });

/* =============================================================== LANGUAGE */

function setLang(l) {
  lang = l === "ko" ? "ko" : "en";
  rootEl.setAttribute("data-lang", lang);
  rootEl.setAttribute("lang", lang);
  document.title = L(STR.docTitle);
  document.querySelectorAll("[data-lang-btn]").forEach((b) => {
    b.setAttribute("aria-pressed", b.getAttribute("data-lang-btn") === lang ? "true" : "false");
  });
  try { localStorage.setItem("ezy.lang", lang); } catch (e) {}
  updateZoneUI(currentZone);
  setActiveWork(activeSeq);
  if (panelWork) {
    const id = panelWork;
    if (panelPlace === "archive" && !WORK_BY_ID[id]) panelBody.innerHTML = buildArchivePanelHTML(ARCHIVE_BY_ID[id]);
    else panelBody.innerHTML = buildPanelHTML(WORK_BY_ID[id], panelPlace);
    const fig = $("p-figure");
    if (fig) fig.addEventListener("click", () => openLightbox(id));
  }
  if (lbOpen && lbWork) {
    const w = workOf(lbWork);
    $("lightbox-cap").textContent = (lang === "ko" ? w.title.ko : w.title.en) + " · " + w.year + " · " + L(w.dims);
    $("lightbox-hint").textContent = L(STR.lightboxHint);
  }
  const hd = $("hint").querySelector(".hint-d");
  if (hd) hd.setAttribute("aria-hidden", "false");
}

document.querySelectorAll("[data-lang-btn]").forEach((b) => {
  b.addEventListener("click", () => setLang(b.getAttribute("data-lang-btn")));
});

/* ================================================================ ZONE UI */

let currentZone = "entry";

function updateZoneUI(z) {
  currentZone = z;
  const zz = ZONES[z] || ZONES.court;
  $("zone-en").textContent = zz.en;
  $("zone-ko").textContent = zz.ko;
  wingBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.wing === zz.wing));
  const cur = WORKS[activeSeq];
  if (cur && cur.zone !== z) {
    const first = WORKS.find((w) => w.zone === z);
    if (first) setActiveWork(first.seq - 1);
  }
}

/* =============================================================== BUTTONS */

panel.addEventListener("click", (e) => {
  if (e.target.closest("#panel-close")) closePanel();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (lbOpen) closeLightbox(); else closePanel();
  }
});

wingBtns.forEach((b) => {
  b.addEventListener("click", () => {
    const wing = b.dataset.wing;
    const target = WINGS[wing].jump;
    const v = VIEWS[target];
    if (v) jumpToView(v, null);
    if (wing !== "lobby") {
      const first = WORKS.find((w) => w.wing === wing);
      if (first) setActiveWork(first.seq - 1);
    }
  });
});

function stepArchive(delta) {
  const cur = ARCHIVE_BY_ID[activeArchiveId];
  if (!cur) return false;
  const n = (cur.i + delta + ARCHIVE_TOTAL) % ARCHIVE_TOTAL;
  goToWork(ARCHIVE[n].id, { jump: true, place: "archive" });
  return true;
}
$("prev").addEventListener("click", () => { if (!stepArchive(-1)) goToWork(WORKS[(activeSeq - 1 + WORKS.length) % WORKS.length].id, { jump: true }); });
$("next").addEventListener("click", () => { if (!stepArchive(1)) goToWork(WORKS[(activeSeq + 1) % WORKS.length].id, { jump: true }); });
$("work-chip").addEventListener("click", () => {
  if (activeArchiveId) {
    if (panelWork === activeArchiveId) { closePanel(); return; }
    goToWork(activeArchiveId, { jump: true, place: "archive" }); return;
  }
  const w = WORKS[activeSeq];
  if (panelWork === w.id) { closePanel(); return; }
  const d = Math.hypot(holder.pos.x - w.view.pos[0], holder.pos.z - w.view.pos[1]);
  if (d < 12) goToWork(w.id); else goToWork(w.id, { jump: true });
});
$("brand").addEventListener("click", () => { setActiveWork(0); jumpToView(VIEWS.entry, null); });

/* =============================================================== KEYBOARD */

const KEYNAMES = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", "q", "e"]);
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (lbOpen) return;
  const k = e.key.toLowerCase();
  if (KEYNAMES.has(k)) {
    keys.add(k);
    if (k.startsWith("arrow")) e.preventDefault();
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

/* ================================================================= LOOP */

let last = performance.now();
let elapsed = 0;
let firstFrame = true;
let running = true;
let rafId = 0;

function simulate(dt) {
  elapsed += dt;
  updateWalk(dt);
  updateKeys(dt);
  applyCamera();
  api.tick(elapsed, camera);

  const z = zoneAt(holder.pos.x, holder.pos.z);
  if (z !== currentZone) updateZoneUI(z);
}

function frame(now) {
  if (!running) return;
  rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (glLost) return;

  simulate(dt);
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    if (veilFill) veilFill.style.width = "100%";
    setTimeout(reveal, 360);
  }
}

function reveal() {
  veil.classList.add("is-out");
}

applyCamera();
updateZoneUI(zoneAt(holder.pos.x, holder.pos.z));
setLang(lang);
setActiveWork(0);

/* ============================================================== DEBUG API */

window.__EZY3D__ = {
  ready: true,
  THREE,
  pause() { running = false; cancelAnimationFrame(rafId); },
  resume() {
    if (running) return;
    running = true; last = performance.now();
    rafId = requestAnimationFrame(frame);
  },
  step(dt = 0.5) {
    simulate(dt);
    if (!glLost) renderer.render(scene, camera);
    applyCamera();
  },
  advance(dt = 0.1, skipVisual = false) { if (skipVisual) { elapsed += dt; updateWalk(dt); applyCamera(); } else simulate(dt); },
  state: holder,
  camera, renderer, scene, api, walk,
  zone: () => currentZone,
  teleport(name) {
    const v = typeof name === "string" ? VIEWS[name] : name;
    if (!v) return false;
    cancelWalk(); hoverHide(); closePanel();
    holder.pos.set(v.pos[0], EYE, v.pos[1]);
    holder.yaw = v.yaw; holder.pitch = v.pitch;
    applyCamera();
    updateZoneUI(zoneAt(holder.pos.x, holder.pos.z));
    return true;
  },
  setView(pos, yaw, pitch) {
    cancelWalk();
    holder.pos.set(pos[0], EYE, pos[2]);
    holder.yaw = yaw; holder.pitch = pitch;
    applyCamera();
    updateZoneUI(zoneAt(holder.pos.x, holder.pos.z));
  },
  walkTo(x, z) { return goToPoint(x, z); },
  goToWork(id, place = "main") { goToWork(id, { place }); },
  openWork(id, place = "main") { goToWork(id, { jump: true, place }); },
  openArchive(id) { goToWork(id, { jump: true, place: "archive" }); },
  openPanel(id, place = "main") { openPanel(id, place); },
  closePanel() { closePanel(); },
  openLightbox(id) { openLightbox(id); },
  closeLightbox() { closeLightbox(); },
  setLang,
  setActiveWork,
  works: WORKS,
  archive: ARCHIVE,
  views: VIEWS,
  workInfo: api.workInfo,
  info() {
    return {
      zone: currentZone, pos: [holder.pos.x, holder.pos.z], yaw: holder.yaw, pitch: holder.pitch,
      calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries,
      walking: walk.active, panel: panelWork, panelPlace, activeArchiveId, lang,
      near: camera.near, far: camera.far,
    };
  },
  canStand, findPath,
  glLost: () => glLost,
  archiveStats: api.archiveStats,
  archiveSheets: api.archiveInstanced.list.map((m) => ({ name: m.name, count: m.count, sheet: m.userData.sheet })),
  hitWorkAt(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((x - r.left) / r.width) * 2 - 1;
    ndc.y = -((y - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const ah = raycaster.intersectObjects(ARC_LIST, false);
    if (!ah.length) return null;
    const h = ah[0];
    return { id: h.object.userData.archiveIds[h.instanceId], instanceId: h.instanceId, sheet: h.object.userData.sheet, dist: h.distance };
  },
};

if (glLost) await new Promise((res) => { const t0 = performance.now(); const iv = setInterval(() => { if (!glLost || performance.now() - t0 > 12000) { clearInterval(iv); res(); } }, 100); });
requestAnimationFrame(frame);
