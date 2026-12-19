/* ==========================================================================
   V6 · 제1관 《Frame》 — procedural textures & materials
   Everything is generated on canvases at load: no external texture files.
     · limestone (wall / tablet plaster / honed floor / exterior paving) with
       tileable colour + normal + roughness maps, 2 x 2 panel modules per tile
       and a recessed 5 mm joint (aligned to world metres by architecture.js)
     · basalt, dark granite (bridge)
     · brushed aluminium / matte black steel
     · fritted glass (halftone ceramic-dot gradient, dense below → sparse above)
     · typographic canvases: wall label, series wall text, entry sign, Wing II plate
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";

export const SERIF = '"Cormorant Garamond","Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Liberation Serif","Noto Serif CJK KR","Noto Serif KR","AppleMyungjo",serif';
export const SANS = '"Pretendard Variable",Pretendard,"Helvetica Neue",Helvetica,Arial,"Liberation Sans","Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo",sans-serif';

/* ------------------------------------------------------------------ utils */

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/* Global texture scale — 1 on desktop (full resolution), 0.5 on phones/tablets.
   Generators always paint at their design resolution and toTex() downsamples the
   finished canvas before it becomes a texture, so mobile keeps the same look with
   1/4 of the GPU VRAM and 1/4 of the canvas backing store. */
let TEX_SCALE = 1;
export function setTextureScale(s) {
  TEX_SCALE = Math.min(1, Math.max(0.25, Number(s) || 1));
}
export function getTextureScale() { return TEX_SCALE; }

function toTex(c, renderer, { srgb = false, repeat = true, aniso = 8 } = {}) {
  let src = c;
  if (TEX_SCALE < 1) {
    const w = Math.max(1, Math.round(c.width * TEX_SCALE));
    const h = Math.max(1, Math.round(c.height * TEX_SCALE));
    if (w < c.width || h < c.height) {
      const d = canvas(w, h);
      const dctx = d.getContext("2d");
      dctx.imageSmoothingEnabled = true; dctx.imageSmoothingQuality = "high";
      dctx.drawImage(c, 0, 0, w, h);
      try { c.width = 0; c.height = 0; } catch (e) { /* release the full-size backing store */ }
      src = d;
    }
  }
  const t = new THREE.CanvasTexture(src);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = renderer ? Math.min(aniso, renderer.capabilities.getMaxAnisotropy()) : 1;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/* Tileable value-noise lattice: sample with x in [0, N) lattice units. */
function lattice(seed, N) {
  const r = mulberry32(seed);
  const a = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) a[i] = r();
  return { a, N };
}

function sampleL(lat, x, y) {
  const N = lat.N, a = lat.a;
  let x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  x0 = ((x0 % N) + N) % N; y0 = ((y0 % N) + N) % N;
  const x1 = (x0 + 1) % N, y1 = (y0 + 1) % N;
  const v00 = a[y0 * N + x0], v10 = a[y0 * N + x1], v01 = a[y1 * N + x0], v11 = a[y1 * N + x1];
  return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
}

/* tileable fbm over u,v in [0,1): frequencies f, 2f, 4f ... each an integer
   period lattice so the result wraps in both directions. */
function makeFbm(seed, baseF, oct) {
  const lats = [];
  for (let k = 0; k < oct; k++) lats.push(lattice(seed + k * 131, baseF << k));
  const weights = []; let wsum = 0;
  for (let k = 0; k < oct; k++) { const w = Math.pow(0.55, k); weights.push(w); wsum += w; }
  return (u, v) => {
    let s = 0;
    for (let k = 0; k < oct; k++) {
      const f = baseF << k;
      s += weights[k] * sampleL(lats[k], u * f + k * 5.17, v * f + k * 2.71);
    }
    return s / wsum;
  };
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/* ----------------------------------------------------------- stone builder */

/*
  o = {
    size, base:[r,g,b] (sRGB 0-255), seed,
    panels (modules per tile side), jointPx (half width in px), jointDark(0-1),
    mottle, grain, vein {amp, freq, sharp}, pores, streakLen,
    normalStrength, rough {base, var, joint}, heightJoint
  }
*/
function makeStone(renderer, o) {
  const S = o.size || 512;
  const panels = o.panels || 2;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = o.seed || 7;

  const fCloud = makeFbm(seed, 3, 4);
  const fMid = makeFbm(seed + 11, 12, 3);
  const fFine = makeFbm(seed + 29, 64, 2);
  const fVein = makeFbm(seed + 47, 5, 4);
  const fStreak = o.streak ? makeFbm(seed + 71, 3, 3) : null;
  const rnd = mulberry32(seed + 3);

  const [br, bg, bb] = o.base;
  const jointPx = o.jointPx != null ? o.jointPx : Math.max(1.2, S * 0.0022 * (2 / panels));
  const panelTone = [];
  const pr = mulberry32(seed + 101);
  for (let i = 0; i < panels * panels; i++) panelTone.push(0.972 + pr() * 0.056);

  const mottle = o.mottle != null ? o.mottle : 0.10;
  const grain = o.grain != null ? o.grain : 0.05;
  const veinAmp = o.vein ? o.vein.amp : 0.06;
  const veinFreq = o.vein ? o.vein.freq : 5;
  const veinSharp = o.vein ? o.vein.sharp : 9;
  const pores = o.pores != null ? o.pores : 0.004;
  const nStr = o.normalStrength != null ? o.normalStrength : 2.4;
  const jointDark = o.jointDark != null ? o.jointDark : 0.42;
  const jointDepth = o.heightJoint != null ? o.heightJoint : 0.55;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const i = y * S + x;
      // panel coordinates
      const pu = (u * panels);
      const pv = (v * panels);
      const ipu = Math.floor(pu) % panels, ipv = Math.floor(pv) % panels;
      const tone = panelTone[ipv * panels + ipu];
      const lu = pu - Math.floor(pu), lv = pv - Math.floor(pv);
      // distance to panel joint in pixels
      const dx = Math.min(lu, 1 - lu) * (S / panels);
      const dy = Math.min(lv, 1 - lv) * (S / panels);
      const dj = Math.min(dx, dy);
      const joint = 1 - smoothstep(jointPx * 0.55, jointPx * 1.25, dj); // 1 inside joint

      const cloud = fCloud(u, v);
      const mid = fMid(u, v);
      const fine = fFine(u, v);
      // veins: thin ridges from warped noise
      const vv = fVein(u + mid * 0.07, v + cloud * 0.05);
      const ridge = Math.pow(1 - Math.min(1, Math.abs(vv * 2 - 1) * 1.9), veinSharp);
      let streak = 0;
      if (fStreak) {
        const s1 = fStreak(u * 0.35 + 0.11, v * 1.0);
        streak = Math.pow(1 - Math.min(1, Math.abs(s1 * 2 - 1) * 1.6), 16);
      }
      const h = rnd();
      const pore = h < pores ? 1 : 0;

      // colour (sRGB)
      let m = tone * (1 + mottle * (cloud - 0.5) * 2 + 0.045 * (mid - 0.5) + grain * (fine - 0.5) * 2);
      m *= 1 - veinAmp * ridge - (o.streak ? 0.05 * streak : 0);
      if (pore) m *= 0.88;
      m *= 1 - jointDark * joint;
      const r = Math.max(0, Math.min(255, br * m));
      const g = Math.max(0, Math.min(255, bg * m * 1.004));
      const b = Math.max(0, Math.min(255, bb * m * 1.012));
      cd[i * 4] = r; cd[i * 4 + 1] = g; cd[i * 4 + 2] = b; cd[i * 4 + 3] = 255;

      // height (0..1)
      let hh = 0.62 + 0.22 * (cloud - 0.5) + 0.10 * (mid - 0.5) + 0.08 * (fine - 0.5)
        + 0.10 * ridge + (o.streak ? 0.05 * streak : 0) - (pore ? 0.22 : 0) - jointDepth * joint;
      H[i] = hh;

      // roughness
      const rb = (o.rough.base + (o.rough.var || 0) * (cloud - 0.5) * 2 + (o.rough.var ? 0.05 * (mid - 0.5) : 0)
        - (o.rough.vein || 0) * ridge + (o.rough.joint || 0) * joint + (pore ? 0.08 : 0));
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }

  // normals from height (Sobel; +u → +x, image y down → v up via flipY of CanvasTexture)
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);

  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* ------------------------------------------------------ board-formed concrete */

/*
  1024² tile = 2.4 m of exposed, board-formed concrete.
    · horizontal form boards 0.15 m (16 per tile) with a 1–2 px groove and a
      per-board tone
    · formwork panel joints: vertical every 1.2 m, stronger horizontal every 0.6 m
    · tie-rod holes on a 0.6 m grid at the cell centres (u,v = 0.3, 0.9, 1.5, 2.1 m)
      — a recessed cone with a soft drip stain below
    · bug holes, cloud mottle, fine aggregate grain
  Exposed concrete maps are read with world coordinates; architecture.js shifts
  them so the tie holes sit at world coordinates ≡ 0.15 m (mod 0.6 m) and never
  collide with the niche openings.
*/
function makeConcrete(renderer) {
  const S = 1024, TILE = 2.4, PPM = S / TILE;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = 401;
  const fCloud = makeFbm(seed, 2, 4);
  const fMid = makeFbm(seed + 13, 8, 3);
  const fFine = makeFbm(seed + 29, 48, 2);
  const fStreak = makeFbm(seed + 53, 20, 2);
  const rnd = mulberry32(seed + 7);

  // per-board tone (16 boards of 0.15 m, 64 px each) and per-panel tone
  const boards = 16, bpx = S / boards;
  const boardTone = [];
  for (let i = 0; i < boards; i++) boardTone.push(1 + (rnd() - 0.5) * 0.07);
  // tie holes: 4 × 4 per tile at 0.3, 0.9, 1.5, 2.1 m
  const holes = [];
  for (let iy = 0; iy < 4; iy++) for (let ix = 0; ix < 4; ix++) {
    const cx = (0.3 + ix * 0.6) * PPM, cy = (0.3 + iy * 0.6) * PPM;
    holes.push({ cx, cy, r: 0.0155 * PPM, drip: (0.03 + rnd() * 0.11) * PPM, seed: rnd() * 100 });
  }
  const base = [116, 111, 104];
  const [br, bg, bb] = base;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const vpx = (y + 0.5);
    const bi = Math.min(boards - 1, Math.floor(vpx / bpx));
    const bt = boardTone[bi];
    // board groove: distance (px) to the nearest board line
    const dv = vpx % bpx;
    const db = Math.min(dv, bpx - dv);
    const boardGroove = 1 - smoothstep(0.6, 2.2, db);
    // deeper horizontal panel joint every 0.6 m (every 4 boards)
    const dp = vpx % (bpx * 4);
    const dpj = Math.min(dp, bpx * 4 - dp);
    const panelH = 1 - smoothstep(0.7, 3.0, dpj);
    for (let x = 0; x < S; x++) {
      const u = x / S, i = y * S + x;
      // vertical formwork joint every 1.2 m (512 px)
      const du = (x + 0.5) % 512;
      const dvj = Math.min(du, 512 - du);
      const panelV = 1 - smoothstep(0.7, 3.0, dvj);
      const joint = Math.max(boardGroove * 0.52, panelH * 0.85, panelV * 0.85);

      const cloud = fCloud(u, v);
      const mid = fMid(u, v);
      const fine = fFine(u, v);
      const streak = fStreak(u * 0.22 + 0.37, v * 2.2);   // horizontal pulp grain

      // tie holes
      let hole = 0, holeRim = 0, drip = 0;
      for (let k = 0; k < holes.length; k++) {
        const h = holes[k];
        let dx = Math.abs(x + 0.5 - h.cx); if (dx > S / 2) dx = S - dx;
        let dy = y + 0.5 - h.cy;
        const dyw = Math.abs(dy) > S / 2 ? (dy > 0 ? dy - S : dy + S) : dy;
        const d = Math.hypot(dx, dyw);
        if (d < h.r * 1.9) {
          if (d < h.r) hole = Math.max(hole, 1 - smoothstep(h.r * 0.72, h.r, d));
          else holeRim = Math.max(holeRim, 1 - smoothstep(h.r, h.r * 1.85, d));
        }
        if (dx < 4.5 && dy > 0 && dy < h.drip) {
          drip = Math.max(drip, (1 - dx / 4.5) * (1 - dy / h.drip));
        }
      }

      // bug holes (small voids)
      const hv = rnd();
      const bug = hv < 0.0045 ? 1 : 0;

      // colour
      let m = bt * (1 + 0.075 * (cloud - 0.5) * 2 + 0.04 * (mid - 0.5) * 2 + 0.03 * (streak - 0.5) * 2 + 0.025 * (fine - 0.5) * 2);
      m *= 1 - 0.24 * joint;
      m *= 1 - 0.10 * holeRim - 0.60 * hole - 0.07 * drip;
      if (bug) m *= 0.88;
      // faint cool/warm drift
      const drift = (cloud - 0.5) * 0.035;
      cd[i * 4] = Math.max(0, Math.min(255, br * m * (1 + drift)));
      cd[i * 4 + 1] = Math.max(0, Math.min(255, bg * m));
      cd[i * 4 + 2] = Math.max(0, Math.min(255, bb * m * (1 - drift * 1.4)));
      cd[i * 4 + 3] = 255;

      // height 0..1
      let hh = 0.60 + 0.14 * (cloud - 0.5) + 0.08 * (mid - 0.5) + 0.05 * (fine - 0.5) + 0.04 * (streak - 0.5)
        - 0.16 * boardGroove - 0.26 * Math.max(panelH, panelV) - 0.12 * holeRim - 0.55 * hole - (bug ? 0.20 : 0);
      H[i] = hh;

      // roughness
      const rb = 0.86 + 0.055 * (cloud - 0.5) * 2 + 0.03 * (mid - 0.5) + 0.09 * Math.max(panelH, panelV, boardGroove) + 0.10 * hole + (bug ? 0.06 : 0);
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }
  const nStr = 2.3;
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* --------------------------------------------------------------- travertine */

/*
  1024² tile = 2.4 m of honed travertine: long horizontal strata (thin 1–3 px
  bands), elongated vapour pits, soft cloud. Optional 1.2 m slab joints for floors.
*/
function makeTravertine(renderer, o = {}) {
  const S = 1024, TILE = 2.4, PPM = S / TILE;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = o.seed || 733;
  const fCloud = makeFbm(seed, 2, 4);
  const fMid = makeFbm(seed + 17, 8, 3);
  const fFine = makeFbm(seed + 31, 40, 2);
  const fGrain = makeFbm(seed + 47, 24, 2);
  const fBand = makeFbm(seed + 61, 6, 3);
  const fPit = makeFbm(seed + 79, 40, 2);
  const rnd = mulberry32(seed + 3);
  const base = o.base || [186, 174, 154];
  const [br, bg, bb] = base;
  const joints = !!o.joints;            // 1.2 m slabs (2 × 2 per tile)
  const jointPx = o.jointPx != null ? o.jointPx : 2.4;
  const jointDark = o.jointDark != null ? o.jointDark : 0.32;
  const roughBase = o.rough != null ? o.rough : 0.68;
  const tone2 = joints ? [[1.0, 1.012], [0.988, 1.004]] : [[1, 1], [1, 1]];

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S, i = y * S + x;
      const cloud = fCloud(u, v);
      const mid = fMid(u, v);
      const fine = fFine(u, v);
      // gentle horizontal strata: wide bands warped slowly along u
      const band = fBand(u * 0.16 + mid * 0.06, v * 2.6 + cloud * 0.20);
      // fine horizontal grain (long along u, thin in v)
      const grain = fGrain(u * 0.45 + 0.13, v * 11.0);
      // tiny vapour pits: short dashes ~5 cm × 6 mm, sparse
      const p = fPit(u * 1.1 + 0.2, v * 12.0 + mid * 0.2);
      const pit = p > 0.742 ? Math.min(1, (p - 0.742) / 0.05) : 0;
      const speck = rnd() < 0.0016 ? 1 : 0;

      let joint = 0;
      if (joints) {
        const ddx = Math.min((x + 0.5) % 512, 512 - (x + 0.5) % 512);
        const ddy = Math.min((y + 0.5) % 512, 512 - (y + 0.5) % 512);
        joint = 1 - smoothstep(jointPx * 0.5, jointPx * 1.15, Math.min(ddx, ddy));
      }
      const tone = tone2[Math.floor(y / 512) % 2][Math.floor(x / 512) % 2];
      let m = tone * (1 + 0.045 * (cloud - 0.5) * 2 + 0.028 * (mid - 0.5) * 2 + 0.018 * (band - 0.5) * 2
        + 0.024 * (grain - 0.5) * 2 + 0.016 * (fine - 0.5) * 2);
      m *= 1 - 0.08 * pit - (speck ? 0.10 : 0);
      m *= 1 - jointDark * joint;
      cd[i * 4] = Math.max(0, Math.min(255, br * m));
      cd[i * 4 + 1] = Math.max(0, Math.min(255, bg * m * 1.006));
      cd[i * 4 + 2] = Math.max(0, Math.min(255, bb * m * 1.012));
      cd[i * 4 + 3] = 255;

      const hh = 0.62 + 0.025 * (band - 0.5) + 0.05 * (cloud - 0.5) + 0.03 * (mid - 0.5)
        + 0.035 * (grain - 0.5) + 0.02 * (fine - 0.5) - 0.16 * pit - (speck ? 0.12 : 0) - 0.55 * joint;
      H[i] = hh;
      const rb = roughBase + 0.045 * (cloud - 0.5) * 2 + 0.02 * (band - 0.5) + 0.10 * pit + (joints ? 0.20 * joint : 0);
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }
  const nStr = 1.1;
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* ------------------------------------------------- stacked gneiss (Wing III) */

/*
  1024² tile = 2.4 m of horizontally stacked dark gneiss / slate.
    · 16 horizontal courses (0.15 m each); each course is 2–3 slabs (0.8–1.2 m)
      with straight vertical joints staggered course by course
    · fine foliation: warped mica-rich / felsic bands running along the courses
    · mica flecks (light) and pits (dark) — the mineral grain of gneiss
    · 3 px course joints (≈ 7 mm) and 2 px vertical joints (≈ 5 mm)
  World UVs: courses sit on world y ≡ 0 (mod 0.15 m), u along the wall.
*/
function makeGneiss(renderer, o = {}) {
  const S = 1024, TILE = 2.4, PPM = S / TILE;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = o.seed || 911;
  const CO = 16, CH = S / CO;                     // 64 px = 0.15 m course
  const base = o.base || [60, 60, 64];
  const [br, bg, bb] = base;
  const fCloud = makeFbm(seed, 2, 4);
  const fMid = makeFbm(seed + 13, 8, 3);
  const fFine = makeFbm(seed + 29, 48, 2);
  const fFol = makeFbm(seed + 47, 4, 4);          // broad foliation (sampled v*8)
  const fFol2 = makeFbm(seed + 59, 12, 3);        // fine bands (sampled v*10)
  const fSpeck = makeFbm(seed + 83, 96, 2);       // mineral speckle (very fine)
  const rnd = mulberry32(seed + 7);

  // per course: slab joints (px, tileable — start at 0 and sum to S) + slab tone + temperature
  const courses = [];
  for (let c = 0; c < CO; c++) {
    const rr = rnd();
    const n = rr < 0.28 ? 1 : (rr < 0.78 ? 2 : 3);   // 1 (a single 2.4 m slab), 2 or 3 slabs per course
    let lens = [];
    let sum = 0;
    for (let i = 0; i < n; i++) { const l = 0.55 + rnd(); lens.push(l); sum += l; }
    const js = [0];
    for (let i = 0; i < n; i++) js.push(js[i] + lens[i] / sum * S);
    const tones = [];
    for (let i = 0; i < n; i++) tones.push(0.80 + rnd() * 0.42);
    courses.push({ js, tones, n, warm: (rnd() - 0.5) * 2, cTone: 0.94 + rnd() * 0.12 });
  }

  const nStr = o.normalStrength != null ? o.normalStrength : 2.6;
  const roughBase = o.rough != null ? o.rough : 0.62;
  const flakeSheen = (a, b) => Math.max(0, (a - 0.5) * (b - 0.5)) * 40;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const cyf = (y + 0.5) / CH;
    const ci = Math.floor(cyf) % CO;
    const ly = (y + 0.5) - Math.floor(cyf) * CH;
    const cr = courses[ci];
    const dy = Math.min(ly, CH - ly);
    const jointH = 1 - smoothstep(0.8, 2.6, dy);
    for (let x = 0; x < S; x++) {
      const u = x / S, i = y * S + x;
      const fx = x + 0.5;
      let k = 0;
      while (k < cr.n - 1 && fx >= cr.js[k + 1]) k++;
      const dx = Math.min(fx - cr.js[k], cr.js[k + 1] - fx);
      const jointV = 1 - smoothstep(0.6, 2.0, dx);
      const joint = Math.max(jointH, jointV * (cr.n > 1 ? 0.62 : 0));

      const cloud = fCloud(u, v);
      const mid = fMid(u, v);
      const fine = fFine(u, v);
      const band = fFol(u + cloud * 0.06, v * 8 + mid * 0.12);
      const band2 = fFol2(u + cloud * 0.03, v * 10 + mid * 0.10);
      const speck = fSpeck(u, v);
      const strata = (band - 0.5) * 2 * 0.30 + (band2 - 0.5) * 2 * 0.14 + (speck - 0.5) * 2 * 0.09;
      const r = rnd();
      const mica = r < 0.010 ? 1 : (r > 0.990 ? -1 : 0);

      let m = cr.tones[k] * cr.cTone * (1 + 0.12 * (cloud - 0.5) * 2 + 0.06 * (mid - 0.5) * 2 + 0.04 * (fine - 0.5) * 2 + strata);
      m *= 1 - 0.34 * joint;
      if (mica > 0) m *= 1.55; else if (mica < 0) m *= 0.66;
      const warm = (band - 0.5) * 0.035 + cr.warm * 0.014;
      cd[i * 4] = Math.max(0, Math.min(255, br * m * (1 + warm) + 6 * flakeSheen(band, mid)));
      cd[i * 4 + 1] = Math.max(0, Math.min(255, bg * m * (1 + warm * 0.35)));
      cd[i * 4 + 2] = Math.max(0, Math.min(255, bb * m * (1 - warm * 1.3)));
      cd[i * 4 + 3] = 255;

      const hh = 0.62 + 0.09 * (band - 0.5) + 0.05 * (band2 - 0.5) + 0.06 * (cloud - 0.5) + 0.04 * (fine - 0.5) + 0.02 * (speck - 0.5)
        + mica * 0.06 - 0.46 * joint;
      H[i] = hh;
      const rb = roughBase + 0.13 * (band - 0.5) * 2 + 0.07 * (fine - 0.5) + 0.07 * (speck - 0.5) + 0.14 * joint - (mica > 0 ? 0.18 : 0) + (mica < 0 ? 0.12 : 0);
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* ---------------------------------------- honed dark slate floor / ceiling */

/*
  1024² tile = 2.4 m: 2 × 2 honed slate slabs (1.2 m joints), fine mineral
  banding and faint pale veins. Roughness about 0.46 (a quiet sheen).
*/
function makeSlateSlab(renderer, o = {}) {
  const S = 1024, TILE = 2.4;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = o.seed || 1301;
  const base = o.base || [50, 50, 54];
  const [br, bg, bb] = base;
  const fCloud = makeFbm(seed, 2, 4);
  const fMid = makeFbm(seed + 13, 8, 3);
  const fFine = makeFbm(seed + 29, 48, 2);
  const fFol = makeFbm(seed + 47, 4, 4);
  const fVein = makeFbm(seed + 71, 6, 4);
  const rnd = mulberry32(seed + 5);
  const tones = [1, 1, 1, 1].map(() => 0.93 + rnd() * 0.14);
  const jpx = o.jointPx != null ? o.jointPx : 2.2;
  const roughBase = o.rough != null ? o.rough : 0.46;
  const nStr = o.normalStrength != null ? o.normalStrength : 1.3;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const dy = Math.min((y + 0.5) % 512, 512 - (y + 0.5) % 512);
    for (let x = 0; x < S; x++) {
      const u = x / S, i = y * S + x;
      const dx = Math.min((x + 0.5) % 512, 512 - (x + 0.5) % 512);
      const joint = 1 - smoothstep(jpx * 0.5, jpx * 1.2, Math.min(dx, dy));
      const tone = tones[(y >= 512 ? 2 : 0) + (x >= 512 ? 1 : 0)];
      const cloud = fCloud(u, v), mid = fMid(u, v), fine = fFine(u, v);
      const band = fFol(u + cloud * 0.08, v * 7 + mid * 0.15);
      const vv = fVein(u + cloud * 0.1, v * 2 + mid * 0.08);
      const vein = Math.pow(1 - Math.min(1, Math.abs(vv * 2 - 1) * 2.2), 12);
      let m = tone * (1 + 0.10 * (cloud - 0.5) * 2 + 0.05 * (mid - 0.5) * 2 + 0.03 * (fine - 0.5) * 2 + 0.16 * (band - 0.5) * 2 + 0.20 * vein);
      m *= 1 - 0.55 * joint;
      cd[i * 4] = Math.max(0, Math.min(255, br * m));
      cd[i * 4 + 1] = Math.max(0, Math.min(255, bg * m));
      cd[i * 4 + 2] = Math.max(0, Math.min(255, bb * m * 1.02));
      cd[i * 4 + 3] = 255;
      H[i] = 0.62 + 0.06 * (band - 0.5) + 0.05 * (cloud - 0.5) + 0.02 * (fine - 0.5) + 0.04 * vein - 0.55 * joint;
      const rb = roughBase + 0.10 * (cloud - 0.5) * 2 + 0.05 * (band - 0.5) - 0.06 * vein + 0.22 * joint;
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* ------------------------------------------------ charred timber (Wing III) */

/*
  1024² tile = 2.4 m: 20 vertical charred boards (0.12 m each), each with its own
  char depth. Alligator cracks run along the grain (thin dark fissures), raised
  flaked ridges catch a warm brown sheen, board joints are 2–3 px dark grooves.
*/
function makeCharredTimber(renderer, o = {}) {
  const S = 1024, TILE = 2.4;
  const col = canvas(S, S), rgh = canvas(S, S), nrm = canvas(S, S);
  const cctx = col.getContext("2d"), rctx = rgh.getContext("2d"), nctx = nrm.getContext("2d");
  const cimg = cctx.createImageData(S, S), rimg = rctx.createImageData(S, S), nimg = nctx.createImageData(S, S);
  const cd = cimg.data, rd = rimg.data, nd = nimg.data;
  const H = new Float32Array(S * S);
  const seed = o.seed || 1717;
  const BO = 20, BW = S / BO;                    // 51.2 px = 0.12 m board
  const base = o.base || [26, 22, 20];
  const [br, bg, bb] = base;
  const fCloud = makeFbm(seed, 2, 4);
  const fMid = makeFbm(seed + 13, 8, 3);
  const fFine = makeFbm(seed + 29, 64, 2);
  const fCrack = makeFbm(seed + 41, 16, 3);      // sampled (u, v*0.125) — long along the grain
  const fCrack2 = makeFbm(seed + 53, 24, 2);     // shorter fissures, also along the grain
  const fGrain = makeFbm(seed + 67, 64, 2);      // sampled (u, v*0.0625) — vertical grain
  const rnd = mulberry32(seed + 3);
  const tones = []; const jw = [];
  for (let i = 0; i < BO; i++) { tones.push(0.80 + rnd() * 0.42); jw.push(1.6 + rnd() * 1.8); }
  const nStr = o.normalStrength != null ? o.normalStrength : 2.4;
  const roughBase = o.rough != null ? o.rough : 0.72;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S, i = y * S + x;
      const bf = (x + 0.5) / BW;
      const bi = Math.floor(bf) % BO;
      const lx = (bf - Math.floor(bf)) * BW;      // px inside board
      const dx = Math.min(lx, BW - lx);
      const joint = 1 - smoothstep(jw[bi] * 0.5, jw[bi] * 1.25, dx);
      const cloud = fCloud(u, v), mid = fMid(u, v), fine = fFine(u, v);
      // alligator char: thin fissures running along the grain, patchy
      const patch = smoothstep(0.36, 0.64, fMid(u * 1 + 0.3, v * 2 + 0.1));
      const c1 = fCrack(u + cloud * 0.01, v * 0.125 + mid * 0.02);
      const c2 = fCrack2(u + cloud * 0.02, v * 0.25 + 0.3);
      const cr1 = 1 - smoothstep(0.0, 0.030, Math.abs(c1 - 0.5));
      const cr2 = (1 - smoothstep(0.0, 0.024, Math.abs(c2 - 0.5))) * 0.75;
      const crack = Math.max(cr1, cr2) * (0.30 + 0.70 * patch);
      const grain = fGrain(u + cloud * 0.01, v * 0.0625);
      const g2 = (grain - 0.5) * 2;
      const flake = Math.max(0, g2);               // raised flaked ridge (slight warm sheen)
      let m = tones[bi] * (1 + 0.20 * (cloud - 0.5) * 2 + 0.10 * (mid - 0.5) * 2 + 0.16 * g2);
      m *= 1 - 0.70 * crack;
      m *= 1 - 0.55 * joint;
      const fl = flake * flake;
      cd[i * 4] = Math.max(0, Math.min(255, (br + 6 * fl) * m));
      cd[i * 4 + 1] = Math.max(0, Math.min(255, (bg + 3.5 * fl) * m));
      cd[i * 4 + 2] = Math.max(0, Math.min(255, (bb + 1.5 * fl) * m));
      cd[i * 4 + 3] = 255;
      const hh = 0.58 + 0.09 * (cloud - 0.5) + 0.08 * g2 * 0.5 + 0.07 * fl - 0.40 * crack - 0.50 * joint;
      H[i] = hh;
      const rb = roughBase + 0.10 * (cloud - 0.5) * 2 - 0.14 * fl + 0.14 * crack + 0.16 * joint;
      const rv = Math.max(0, Math.min(255, rb * 255));
      rd[i * 4] = rv; rd[i * 4 + 1] = rv; rd[i * 4 + 2] = rv; rd[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < S; y++) {
    const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const x0 = (x - 1 + S) % S, x1 = (x + 1) % S;
      const gx = (H[y * S + x0] - H[y * S + x1]) * nStr * 5.0;
      const gy = (H[y0 * S + x] - H[y1 * S + x]) * nStr * 5.0;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const i = (y * S + x) * 4;
      nd[i] = (gx * inv * 0.5 + 0.5) * 255;
      nd[i + 1] = (gy * inv * 0.5 + 0.5) * 255;
      nd[i + 2] = (inv * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  return {
    map: toTex(col, renderer, { srgb: true }),
    roughnessMap: toTex(rgh, renderer, { srgb: false }),
    normalMap: toTex(nrm, renderer, { srgb: false }),
  };
}

/* ----------------------------------------------------------- brushed metal */

function makeBrushed(renderer, { seed = 5, size = 512, base = 205, streak = 22 } = {}) {
  const S = size;
  const c = canvas(S, S), ctx = c.getContext("2d");
  const img = ctx.createImageData(S, S), d = img.data;
  const rnd = mulberry32(seed);
  const row = new Float32Array(S);
  for (let y = 0; y < S; y++) row[y] = (rnd() - 0.5) * 2;
  const row2 = new Float32Array(S);
  for (let y = 0; y < S; y++) row2[y] = (rnd() - 0.5);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const n = row[y] * 0.7 + row2[y] * 0.3;
      const line = Math.sin(x * 0.0 + y * 12.9898) * 0.0; // keep flat
      let v = base + n * streak;
      // panel joint every 256 px (1.2 m module on a 2.4 m tile)
      const jx = Math.min(x % (S / 2), S / 2 - (x % (S / 2)));
      const jy = Math.min(y % (S / 2), S / 2 - (y % (S / 2)));
      const dj = Math.min(jx, jy);
      const j = 1 - smoothstep(0, 1.7, dj);
      v = v * (1 - 0.5 * j) + line;
      d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, v)); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTex(c, renderer, { srgb: true }) };
}

/* ------------------------------------------------------------ frit texture */

function makeFrit(renderer) {
  const W = 1024, H = 2048;
  const a = new Float32Array(W * H); // alpha 0..1
  const cell = 5.6;
  const covAt = (v) => {            // v: 0 top → 1 bottom
    let c = 0.05 + 0.64 * Math.pow(Math.max(0, Math.min(1, (v - 0.05) / 0.83)), 1.5);
    const clear = smoothstep(0.885, 0.925, v);   // clear vision band at the bottom
    c = c * (1 - clear) + 0.04 * clear;
    const top = 1 - smoothstep(0.0, 0.05, v);
    c = c * (1 - top) + 0.03 * top;
    return c;
  };
  const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const cx = (rx + 0.5) * cell, cy = (ry + 0.5) * cell;
      const cov = covAt(cy / H);
      const rad = Math.sqrt(cov) * cell * 0.60;
      if (rad < 0.3) continue;
      const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(W - 1, Math.ceil(cx + rad));
      const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(H - 1, Math.ceil(cy + rad));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          const al = 1 - smoothstep(rad - 0.7, rad + 0.5, d);
          const k = y * W + x;
          if (al > a[k]) a[k] = al;
        }
      }
    }
  }
  const c = canvas(W, H), ctx = c.getContext("2d");
  const img = ctx.createImageData(W, H), d = img.data;
  // a faint base veil so the pane reads as frosted glass even between dots
  for (let i = 0; i < W * H; i++) {
    const v = Math.round(Math.min(1, 0.12 + 0.84 * a[i]) * 255);
    d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = toTex(c, renderer, { srgb: false, repeat: false });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------------------------------------------------------- canvas helpers */

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = []; let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function wrapKo(ctx, text, maxWidth) {
  // Korean: break between words (eojeol); only split by syllable if a word is longer than the line
  const lines = []; let cur = "";
  for (const w of text.split(" ")) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width <= maxWidth) { cur = t; continue; }
    if (cur) { lines.push(cur); cur = ""; }
    if (ctx.measureText(w).width <= maxWidth) { cur = w; continue; }
    for (const ch of Array.from(w)) {
      if (ctx.measureText(cur + ch).width > maxWidth && cur) { lines.push(cur); cur = ch; } else cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function spacedFit(ctx, text, x, y, sp, maxWidth, fontFor, px, minPx = 16) {
  let size = px, spacing = sp;
  for (;;) {
    ctx.font = fontFor(size);
    let total = 0;
    for (const ch of Array.from(text)) total += ctx.measureText(ch).width + spacing;
    total -= spacing;
    if (total <= maxWidth || size <= minPx) break;
    size -= 1; spacing = Math.max(0.6, spacing * 0.95);
  }
  spaced(ctx, text, x, y, spacing);
}

function spaced(ctx, text, x, y, sp, align = "left") {
  const chars = Array.from(text);
  let total = 0;
  for (const ch of chars) total += ctx.measureText(ch).width + sp;
  total -= sp;
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  for (const ch of chars) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp; }
  return total;
}

/* --------------------------------------------------------------- frit + sky */

export function createTextures(renderer) {
  const T = {};
  // limestone wall — 2 x 2 modules (2.4 m) per tile, 1024 px
  T.wall = makeStone(renderer, {
    size: 1024, base: [215, 208, 194], seed: 21, panels: 2, jointPx: 2.1, jointDark: 0.30, jointDepth: 0.5,
    mottle: 0.075, grain: 0.035, vein: { amp: 0.045, freq: 5, sharp: 8 }, pores: 0.0035,
    normalStrength: 1.5, rough: { base: 0.905, var: 0.045, vein: 0.02, joint: 0.06 },
  });
  // tablet — fine honed lime plaster, no joints (2.4 m tile)
  T.plaster = makeStone(renderer, {
    size: 1024, base: [228, 223, 210], seed: 33, panels: 1, jointPx: 0.01, jointDark: 0.0, jointDepth: 0.0,
    mottle: 0.07, grain: 0.03, vein: { amp: 0.045, freq: 3, sharp: 6 }, pores: 0.002,
    normalStrength: 0.9, rough: { base: 0.86, var: 0.05, vein: 0.02, joint: 0 },
  });
  // honed limestone floor — semi polished (roughness ~0.5), 2 x 2 modules / tile
  T.floor = makeStone(renderer, {
    size: 1024, base: [196, 190, 177], seed: 57, panels: 2, jointPx: 2.1, jointDark: 0.36, jointDepth: 0.7,
    mottle: 0.085, grain: 0.03, vein: { amp: 0.06, freq: 4, sharp: 7 }, pores: 0.002,
    normalStrength: 1.1, rough: { base: 0.52, var: 0.10, vein: 0.08, joint: 0.30 },
  });
  // exterior paving — sand blasted, 2 x 2 modules / tile
  T.paving = makeStone(renderer, {
    size: 512, base: [203, 198, 187], seed: 71, panels: 2, jointPx: 2.2, jointDark: 0.34, jointDepth: 0.6,
    mottle: 0.07, grain: 0.06, vein: { amp: 0.035, freq: 4, sharp: 6 }, pores: 0.006,
    normalStrength: 2.0, rough: { base: 0.80, var: 0.07, vein: 0.02, joint: 0.08 },
  });
  // dark granite for the bridge — 2 x 0.6 m? tile = 1.2 m with 2 panels
  T.granite = makeStone(renderer, {
    size: 512, base: [138, 134, 127], seed: 89, panels: 2, jointPx: 2.0, jointDark: 0.45, jointDepth: 0.8,
    mottle: 0.13, grain: 0.11, vein: { amp: 0.03, freq: 6, sharp: 5 }, pores: 0.01,
    normalStrength: 2.2, rough: { base: 0.44, var: 0.12, vein: 0.04, joint: 0.35 },
  });
  // black basalt lining — tile 1.2 m
  T.basalt = makeStone(renderer, {
    size: 512, base: [30, 31, 34], seed: 97, panels: 1, jointPx: 0.01, jointDark: 0, jointDepth: 0,
    mottle: 0.25, grain: 0.16, vein: { amp: 0.02, freq: 8, sharp: 5 }, pores: 0.02,
    normalStrength: 1.6, rough: { base: 0.5, var: 0.14, vein: 0.03, joint: 0.1 },
  });
  // white plaster for skylight wells
  T.white = makeStone(renderer, {
    size: 256, base: [241, 239, 233], seed: 111, panels: 1, jointPx: 0.01, jointDark: 0, jointDepth: 0,
    mottle: 0.035, grain: 0.02, vein: { amp: 0.01, freq: 3, sharp: 4 }, pores: 0.001,
    normalStrength: 0.6, rough: { base: 0.93, var: 0.03, vein: 0.01, joint: 0 },
  });
  // dark roof stone
  T.roof = makeStone(renderer, {
    size: 256, base: [156, 154, 149], seed: 123, panels: 2, jointPx: 0.01, jointDark: 0, jointDepth: 0,
    mottle: 0.09, grain: 0.07, vein: { amp: 0.02, freq: 4, sharp: 5 }, pores: 0.01,
    normalStrength: 1.6, rough: { base: 0.85, var: 0.06, vein: 0.01, joint: 0 },
  });
  // exposed board-formed concrete — 2.4 m tile (tie holes on the 0.6 m grid)
  T.concrete = makeConcrete(renderer);
  // honed travertine — wall / niche / monolith (no joints) and floor (1.2 m slabs)
  T.travertine = makeTravertine(renderer, { seed: 733, rough: 0.70, joints: false });
  T.travFloor = makeTravertine(renderer, { seed: 811, rough: 0.55, joints: true });
  T.brushed = makeBrushed(renderer, { seed: 5, size: 512, base: 208, streak: 16 });
  T.steel = makeBrushed(renderer, { seed: 9, size: 256, base: 120, streak: 10 });
  T.frit = makeFrit(renderer);
  // ---- Wing III: stacked dark gneiss, honed slate slabs, charred timber ----
  T.gneiss = makeGneiss(renderer, { seed: 911, base: [58, 57, 61] });
  T.gneissFloor = makeSlateSlab(renderer, { seed: 1301, base: [46, 46, 50], rough: 0.46 });
  T.charred = makeCharredTimber(renderer, { seed: 1717, base: [27, 23, 20], rough: 0.72 });
  return T;
}

/* -------------------------------------------------------------- materials */

export function createMaterials(renderer, T) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {};
  M.wall = std({ map: T.wall.map, normalMap: T.wall.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: T.wall.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.35 });
  M.plaster = std({ map: T.plaster.map, normalMap: T.plaster.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: T.plaster.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.35 });
  M.floor = std({ map: T.floor.map, normalMap: T.floor.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: T.floor.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.75 });
  M.paving = std({ map: T.paving.map, normalMap: T.paving.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: T.paving.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.3 });
  M.granite = std({ map: T.granite.map, normalMap: T.granite.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: T.granite.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.9 });
  M.basalt = std({ map: T.basalt.map, normalMap: T.basalt.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: T.basalt.roughnessMap, roughness: 1.0, metalness: 0.05, envMapIntensity: 0.5 });
  M.white = std({ map: T.white.map, normalMap: T.white.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.95, metalness: 0.0, envMapIntensity: 0.4, emissive: 0x2a2824, emissiveIntensity: 0.35 });
  M.roof = std({ map: T.roof.map, roughnessMap: T.roof.roughnessMap, normalMap: T.roof.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1.0, metalness: 0.0, envMapIntensity: 0.3 });
  M.steel = std({ map: T.steel.map, color: 0x24262a, metalness: 0.55, roughness: 0.56, roughnessMap: T.steel.map, envMapIntensity: 0.85 });
  M.steelFlat = std({ color: 0x22242a, metalness: 0.5, roughness: 0.52, envMapIntensity: 0.95 });
  M.trim = std({ color: 0x35373b, metalness: 0.8, roughness: 0.42, envMapIntensity: 1.0 });
  M.trimDark = std({ color: 0x0d0e10, metalness: 0.2, roughness: 0.92, envMapIntensity: 0.1 });
  M.alum = std({ map: T.brushed.map, color: 0xdfe2e4, metalness: 0.62, roughness: 0.40, roughnessMap: T.brushed.map, envMapIntensity: 1.3 });
  M.alumFin = std({ color: 0xd2d6d9, metalness: 0.58, roughness: 0.44, envMapIntensity: 1.2 });
  M.bronze = std({ color: 0x584b40, metalness: 0.62, roughness: 0.52, envMapIntensity: 1.0 });
  M.leather = std({ color: 0x2b2826, metalness: 0.0, roughness: 0.7, envMapIntensity: 0.25, normalMap: T.steel.map, normalScale: new THREE.Vector2(0.25, 0.25) });
  M.glassFrit = new THREE.MeshStandardMaterial({
    map: null, color: 0xe6eaea, roughness: 0.66, metalness: 0.0,
    transparent: true, alphaMap: T.frit, opacity: 0.98, side: THREE.DoubleSide, depthWrite: false,
    envMapIntensity: 0.45, emissive: 0xaab3b7, emissiveIntensity: 0.60,
  });
  M.podium = std({ color: 0xa8a8a4, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.2 });
  M.emissiveWhite = new THREE.MeshBasicMaterial({ color: 0xfbfaf5, toneMapped: false });
  M.emissiveWhiteDS = new THREE.MeshBasicMaterial({ color: 0xfbfaf5, toneMapped: false, side: THREE.DoubleSide });
  M.warmSeam = new THREE.MeshBasicMaterial({ color: 0xffcf9a, toneMapped: false });
  M.dark = std({ color: 0x0a0a0b, roughness: 0.95, metalness: 0.0 });
  // ---- Wing II materials: exposed concrete, travertine, bronze frames, reflectors ----
  M.concrete = std({ map: T.concrete.map, normalMap: T.concrete.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: T.concrete.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.28 });
  M.travertine = std({ map: T.travertine.map, normalMap: T.travertine.normalMap, normalScale: new THREE.Vector2(0.34, 0.34), roughnessMap: T.travertine.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.42 });
  M.travFloor = std({ map: T.travFloor.map, normalMap: T.travFloor.normalMap, normalScale: new THREE.Vector2(0.32, 0.32), roughnessMap: T.travFloor.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.62 });
  M.bronzeFrame = std({ color: 0x3a3128, metalness: 0.66, roughness: 0.46, envMapIntensity: 1.05 });
  M.reflector = std({ map: T.brushed.map, color: 0xe8eaec, metalness: 0.66, roughness: 0.30, roughnessMap: T.brushed.map, envMapIntensity: 1.5, emissive: 0x4c4f52, emissiveIntensity: 0.55 });
  M.warmWash = new THREE.MeshBasicMaterial({ color: 0xfff0d8, toneMapped: false });
  M.warmWashCool = new THREE.MeshBasicMaterial({ color: 0xf4f2ec, toneMapped: false });
  M.bronzePlate = std({ color: 0x2c251f, metalness: 0.58, roughness: 0.5, envMapIntensity: 0.9 });
  // ---- Wing III materials: stacked gneiss, slate, charred timber, deep bronze ----
  M.gneiss = std({ map: T.gneiss.map, normalMap: T.gneiss.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: T.gneiss.roughnessMap, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.34 });
  M.gneissFloor = std({ map: T.gneissFloor.map, normalMap: T.gneissFloor.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: T.gneissFloor.roughnessMap, roughness: 1.0, metalness: 0.04, envMapIntensity: 0.72 });
  M.slate = std({ map: T.gneissFloor.map, normalMap: T.gneissFloor.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: T.gneissFloor.roughnessMap, roughness: 1.0, metalness: 0.03, envMapIntensity: 0.5 });
  M.charred = std({ map: T.charred.map, normalMap: T.charred.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: T.charred.roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.3 });
  M.bronzeDeep = std({ color: 0x2b241e, metalness: 0.62, roughness: 0.48, envMapIntensity: 0.95 });
  // 《Frame》 panel sides — matte warm stone / beige sampled from the work's own ground (not a metal frame)
  M.frameEdge = std({ color: 0xb3a284, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.3 });
  M.slotGlow = new THREE.MeshBasicMaterial({ color: 0xffe4bd, toneMapped: false });
  M.grazingGlow = new THREE.MeshBasicMaterial({ color: 0xffeed8, toneMapped: false, side: THREE.DoubleSide });
  return M;
}

/* ------------------------------------------------------- typographic maps */

const INK = "rgba(34,30,25,0.94)";
const INK_SOFT = "rgba(34,30,25,0.62)";

export function makeLabelTexture(work) {
  const W = 768, H = 435;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  ctx.font = `400 50px ${SERIF}`;
  ctx.fillText(work.title.ko.replace(" – ", " – "), 10, 78);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `italic 400 36px ${SERIF}`;
  ctx.fillText(work.title.en, 10, 132);
  ctx.fillStyle = "rgba(34,30,25,.28)";
  ctx.fillRect(10, 168, W - 20, 2);
  ctx.fillStyle = INK;
  ctx.font = `500 28px ${SANS}`;
  spaced(ctx, "2026  ·  " + work.medium.ko + "  ·  " + work.medium.en.toUpperCase(), 10, 226, 2.2);
  ctx.font = `400 34px ${SERIF}`;
  ctx.fillText(work.dims.ko, 10, 290);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `400 24px ${SANS}`;
  spaced(ctx, "WING I  ·  FRAME  ·  01", 10, 362, 3.2);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeWallTextTexture(series) {
  const W = 1024, H = 1024;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const x = 74;
  // eyebrow
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 25px ${SANS}`;
  spaced(ctx, "제1관  ·  연작 01  —  WING I · SERIES 01", x, 92, 4.4);
  // title
  ctx.fillStyle = INK;
  ctx.font = `400 168px ${SERIF}`;
  ctx.fillText("Frame", x - 6, 248);
  ctx.font = `400 56px ${SERIF}`;
  ctx.fillText(series.sub.ko, x, 322);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `italic 400 40px ${SERIF}`;
  ctx.fillText(series.sub.en, x, 372);
  ctx.fillStyle = "rgba(34,30,25,.26)";
  ctx.fillRect(x, 408, W - x * 2, 2);
  // Korean note — 3 sentences
  ctx.fillStyle = INK;
  ctx.font = `400 39px ${SERIF}`;
  let y = 478;
  for (const s of series.text.ko.slice(2)) {
    for (const line of wrapKo(ctx, s, W - x * 2 - 10)) { ctx.fillText(line, x, y); y += 56; }
    y += 12;
  }
  y += 14;
  ctx.fillStyle = INK_SOFT;
  ctx.font = `italic 400 31px ${SERIF}`;
  for (const s of series.text.en.slice(2)) {
    for (const line of wrapLines(ctx, s, W - x * 2 - 30)) { ctx.fillText(line, x, y); y += 42; }
    y += 8;
  }
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 24px ${SANS}`;
  spaced(ctx, "FRAME — WE ARE ALWAYS CONFINED  ·  2026  ·  90 × 120 CM", x, H - 42, 3.0);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeEntrySignTexture() {
  const W = 1024, H = 242;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#1d1e20";
  ctx.fillRect(0, 0, W, H);
  // hairline frame
  ctx.strokeStyle = "rgba(233,228,214,.22)"; ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = "#e9e4d6";
  ctx.font = `500 25px ${SANS}`;
  spaced(ctx, "LEE JI HWAN  —  3D MUSEUM  ·  V6", 46, 70, 4.6);
  ctx.font = `400 78px ${SERIF}`;
  ctx.fillText("제1관 · Frame", 44, 158);
  ctx.fillStyle = "rgba(233,228,214,.72)";
  ctx.font = `400 32px ${SERIF}`;
  ctx.fillText("윤곽의 회랑 — The Corridor of Contours", 48, 206);
  ctx.textAlign = "right";
  ctx.font = `400 96px ${SERIF}`;
  ctx.fillStyle = "#b79a6e";
  ctx.fillText("01", W - 46, 150);
  ctx.textAlign = "left";
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makePortalPlateTexture(series = null) {
  // entrance plate at the open Wing I → Wing II portal (now open: 23 works)
  const W = 768, H = 540;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#22201d";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(233,228,214,.20)"; ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.fillStyle = "#b79a6e";
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, "제2관  ·  WING II", 54, 100, 5.0);
  ctx.fillStyle = "#ece7d9";
  ctx.font = `400 96px ${SERIF}`;
  ctx.fillText("위임된 의식", 50, 236);
  ctx.fillStyle = "rgba(236,231,217,.72)";
  ctx.font = `italic 400 50px ${SERIF}`;
  ctx.fillText("Delegated Consciousness", 52, 316);
  ctx.fillStyle = "rgba(236,231,217,.26)";
  ctx.fillRect(52, 360, W - 104, 2);
  ctx.fillStyle = "rgba(236,231,217,.78)";
  ctx.font = `400 34px ${SERIF}`;
  ctx.fillText("2026 — 진행 중 · 23점", 52, 428);
  ctx.fillStyle = "rgba(236,231,217,.5)";
  ctx.font = `500 24px ${SANS}`;
  spaced(ctx, "THRESHOLD → ROOMS I–III", 52, 488, 3.2);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makePortal3PlateTexture(tp, fv = null, sil = null) {
  // entrance plate at the opened Wing II → Wing III portal (Wing III: 12 works)
  const W = 768, H = 540;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#22201d";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(233,228,214,.20)"; ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.fillStyle = "#b79a6e";
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, "제3관  ·  WING III", 54, 100, 5.0);
  ctx.fillStyle = "#ece7d9";
  const ko = (tp && tp.name && tp.name.ko) || "";
  let size = 96;
  for (;;) { ctx.font = `400 ${size}px ${SERIF}`; if (ctx.measureText(ko).width <= W - 104 || size <= 40) break; size -= 4; }
  ctx.fillText(ko, 50, 236);
  ctx.fillStyle = "rgba(236,231,217,.72)";
  const en = (tp && tp.name && tp.name.en) || "";
  let es = 46;
  for (;;) { ctx.font = `italic 400 ${es}px ${SERIF}`; if (ctx.measureText(en).width <= W - 104 || es <= 24) break; es -= 2; }
  ctx.fillText(en, 52, 316);
  ctx.fillStyle = "rgba(236,231,217,.26)";
  ctx.fillRect(52, 360, W - 104, 2);
  ctx.fillStyle = "rgba(236,231,217,.78)";
  ctx.font = `400 34px ${SERIF}`;
  const meta = (tp && tp.meta && tp.meta.ko) || "";
  const extra = [fv && fv.name && fv.name.ko, sil && sil.name && sil.name.ko].filter(Boolean).join("  ·  ");
  ctx.fillText(meta + (extra ? "  ·  " + extra : ""), 52, 428);
  ctx.fillStyle = "rgba(236,231,217,.5)";
  ctx.font = `500 23px ${SANS}`;
  spacedFit(ctx, "THRESHOLD  →  HALL OF MATTER  ·  ROOM OF SILENCE", 52, 488, 2.8, W - 104, (s) => `500 ${s}px ${SANS}`, 23, 14);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makePortal4PlateTexture() {
  // Wing IV portal at the end of the Room of Silence — opened: the inventory hall is entered here
  const W = 768, H = 540;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#22201d";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(233,228,214,.20)"; ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.fillStyle = "#b79a6e";
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, "제4관  ·  WING IV", 54, 100, 5.0);
  ctx.fillStyle = "#ece7d9";
  ctx.font = `400 84px ${SERIF}`;
  ctx.fillText("전작 아카이브 홀", 50, 236);
  ctx.fillStyle = "rgba(236,231,217,.72)";
  ctx.font = `italic 400 58px ${SERIF}`;
  ctx.fillText("The Inventory", 52, 316);
  ctx.fillStyle = "rgba(236,231,217,.26)";
  ctx.fillRect(52, 360, W - 104, 2);
  ctx.fillStyle = "rgba(236,231,217,.78)";
  ctx.font = `400 36px ${SERIF}`;
  ctx.fillText("2020 — 2026  ·  1,632점", 52, 428);
  ctx.fillStyle = "rgba(236,231,217,.5)";
  ctx.font = `500 23px ${SANS}`;
  spaced(ctx, "WING IV  ·  THE INVENTORY  ·  1,632 WORKS", 52, 488, 3.0);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeRoomPlateTexture(room) {
  // small bronze room plate beside each deep portal in Wing II
  const W = 768, H = 360;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#2c251f";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(233,228,214,.18)"; ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = "#b79a6e";
  ctx.font = `500 26px ${SANS}`;
  spaced(ctx, room.eyebrow, 46, 82, 4.2);
  ctx.fillStyle = "#ece7d9";
  ctx.font = `400 82px ${SERIF}`;
  ctx.fillText(room.ko, 44, 196);
  ctx.fillStyle = "rgba(236,231,217,.68)";
  ctx.font = `italic 400 38px ${SERIF}`;
  ctx.fillText(room.en, 46, 272);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeWallSignTexture() {
  // engraved text on the curator's plate beside the work — transparent BG
  const W = 512, H = 320;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.font = `400 50px ${SERIF}`;
  ctx.fillText("제1관 · Frame", 8, 70);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `italic 400 34px ${SERIF}`;
  ctx.fillText("The Corridor of Contours", 8, 122);
  return toTex(c, null, { srgb: true, repeat: false });
}

/* ---- Wing II typographic maps (pale ink for concrete / bronze) ---- */

const PALE = "rgba(236,231,219,0.95)";
const PALE_SOFT = "rgba(236,231,219,0.64)";

export function makeLabelTextureCC(work, total = 24) {
  const W = 768, H = 435;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALE;
  ctx.font = `400 50px ${SERIF}`;
  ctx.fillText(work.title.ko, 10, 78);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 36px ${SERIF}`;
  ctx.fillText(work.title.en, 10, 132);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(10, 168, W - 20, 2);
  ctx.fillStyle = PALE;
  // medium line, auto-fitted
  let ms = 26;
  const med = `2026  ·  ${work.medium.ko}  ·  ${work.medium.en.toUpperCase()}`;
  for (;;) { ctx.font = `500 ${ms}px ${SANS}`; if (ctx.measureText(med).width <= W - 20 || ms <= 15) break; ms -= 1; }
  spaced(ctx, med, 10, 224, 1.8);
  // dimensions line, auto-fitted
  let ds = 34;
  const dims = work.dims.ko;
  for (;;) { ctx.font = `400 ${ds}px ${SERIF}`; if (ctx.measureText(dims).width <= W - 20 || ds <= 17) break; ds -= 1; }
  ctx.fillText(dims, 10, 290);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `400 22px ${SANS}`;
  spaced(ctx, `WING II  ·  위임된 의식  ·  ${work.no} / ${total}`, 10, 366, 2.6);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeSeriesWallTextTexture(series) {
  // 《위임된 의식》 series text in full — Korean and English, verbatim
  const W = 1024, H = 1280;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const x = 74;
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "제2관  ·  연작 02  —  WING II · SERIES 02", x, 96, 4.2, W - x * 2, (s) => `500 ${s}px ${SANS}`, 25, 16);
  ctx.fillStyle = PALE;
  ctx.font = `400 132px ${SERIF}`;
  ctx.fillText(series.name.ko, x - 4, 262);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 50px ${SERIF}`;
  ctx.fillText(series.name.en, x, 338);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(x, 386, W - x * 2, 2);
  // Korean note — two paragraphs, verbatim
  ctx.fillStyle = PALE;
  ctx.font = `400 36px ${SERIF}`;
  let y = 470;
  for (const s of series.text.ko.slice(2)) {
    for (const line of wrapKo(ctx, s, W - x * 2 - 10)) { ctx.fillText(line, x, y); y += 54; }
    y += 20;
  }
  y += 26;
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 29px ${SERIF}`;
  for (const s of series.text.en.slice(2)) {
    for (const line of wrapLines(ctx, s, W - x * 2 - 26)) { ctx.fillText(line, x, y); y += 40; }
    y += 14;
  }
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "위임된 의식 — DELEGATED CONSCIOUSNESS  ·  2026 — ONGOING  ·  23 WORKS", x, H - 46, 2.4, W - x * 2, (s) => `500 ${s}px ${SANS}`, 22, 14);
  return toTex(c, null, { srgb: true, repeat: false });
}

export { toTex, canvas, smoothstep };

/* ---- Wing III typographic maps ---- */

export function makeLabelTextureW3(work, total = 36) {
  const W = 768, H = 435;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALE;
  let ts = 50;
  const tko = work.title.ko;
  for (;;) { ctx.font = `400 ${ts}px ${SERIF}`; if (ctx.measureText(tko).width <= W - 20 || ts <= 26) break; ts -= 2; }
  ctx.fillText(tko, 10, 78);
  ctx.fillStyle = PALE_SOFT;
  let es = 36;
  const ten = work.title.en;
  for (;;) { ctx.font = `italic 400 ${es}px ${SERIF}`; if (ctx.measureText(ten).width <= W - 20 || es <= 20) break; es -= 1; }
  ctx.fillText(ten, 10, 132);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(10, 168, W - 20, 2);
  ctx.fillStyle = PALE;
  let ms = 26;
  const med = `${work.year}  ·  ${work.medium.ko}  ·  ${work.medium.en.toUpperCase()}`;
  for (;;) { ctx.font = `500 ${ms}px ${SANS}`; if (ctx.measureText(med).width <= W - 20 || ms <= 15) break; ms -= 1; }
  spaced(ctx, med, 10, 224, 1.8);
  let ds = 34;
  const dims = work.dims.ko;
  for (;;) { ctx.font = `400 ${ds}px ${SERIF}`; if (ctx.measureText(dims).width <= W - 20 || ds <= 17) break; ds -= 1; }
  ctx.fillText(dims, 10, 290);
  ctx.fillStyle = PALE_SOFT;
  const wings = { tp: "위임된 의식", fv: "장과 공", sil: "실루엣" };
  const ser = work.series === "tp" ? "무수한 입자의 떨림" : (work.series === "fv" ? "장과 공" : "실루엣");
  spacedFit(ctx, `WING III  ·  ${ser}  ·  ${work.no} / ${total}`, 10, 366, 2.4, W - 20, (s) => `400 ${s}px ${SANS}`, 22, 13);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeSeriesWallTextTPTexture(tp) {
  // 《무수한 입자의 떨림》 series text on the threshold north wall — Korean and English, verbatim
  const W = 1024, H = 1365;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const x = 74;
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "제3관  ·  연작 — WING III · SERIES", x, 96, 4.2, W - x * 2, (s) => `500 ${s}px ${SANS}`, 25, 16);
  ctx.fillStyle = PALE;
  let ts = 118;
  for (;;) { ctx.font = `400 ${ts}px ${SERIF}`; if (ctx.measureText(tp.name.ko).width <= W - x * 2 + 12 || ts <= 56) break; ts -= 4; }
  ctx.fillText(tp.name.ko, x - 4, 262);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 46px ${SERIF}`;
  ctx.fillText(tp.name.en, x, 338);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(x, 386, W - x * 2, 2);
  ctx.fillStyle = PALE;
  ctx.font = `400 40px ${SERIF}`;
  let y = 480;
  for (const s of tp.text.ko.slice(2)) {
    for (const line of wrapKo(ctx, s, W - x * 2 - 10)) { ctx.fillText(line, x, y); y += 62; }
    y += 24;
  }
  y += 40;
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 34px ${SERIF}`;
  for (const s of tp.text.en.slice(2)) {
    for (const line of wrapLines(ctx, s, W - x * 2 - 20)) { ctx.fillText(line, x, y); y += 48; }
    y += 16;
  }
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "무수한 입자의 떨림 — TREMORS OF COUNTLESS PARTICLES  ·  2023–2024 · 7 WORKS", x, H - 52, 2.4, W - x * 2, (s) => `500 ${s}px ${SANS}`, 22, 13);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeSilenceWallTextTexture(fv, sil) {
  // 《장과 공》 · 《실루엣》 — notes verbatim, for the Room of Silence
  const W = 1024, H = 1365;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const x = 74;
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "제3관  ·  침묵의 방 — WING III · ROOM OF SILENCE", x, 96, 3.4, W - x * 2, (s) => `500 ${s}px ${SANS}`, 24, 14);
  // 장과 공
  ctx.fillStyle = PALE;
  ctx.font = `400 92px ${SERIF}`;
  ctx.fillText(fv.name.ko, x - 4, 236);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 44px ${SERIF}`;
  ctx.fillText(fv.name.en, x, 298);
  ctx.fillStyle = PALE;
  ctx.font = `400 33px ${SERIF}`;
  let y = 372;
  for (const s of fv.text.ko) for (const line of wrapKo(ctx, s, W - x * 2 - 10)) { ctx.fillText(line, x, y); y += 50; }
  y += 12;
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 28px ${SERIF}`;
  for (const s of fv.text.en) for (const line of wrapLines(ctx, s, W - x * 2 - 20)) { ctx.fillText(line, x, y); y += 40; }
  y += 26;
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(x, y, W - x * 2, 2);
  y += 78;
  // 실루엣
  ctx.fillStyle = PALE;
  ctx.font = `400 92px ${SERIF}`;
  ctx.fillText(sil.name.ko, x - 4, y);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 44px ${SERIF}`;
  ctx.fillText(sil.name.en, x, y + 62);
  y += 130;
  ctx.fillStyle = PALE;
  ctx.font = `400 33px ${SERIF}`;
  for (const s of sil.text.ko.slice(2)) for (const line of wrapKo(ctx, s, W - x * 2 - 10)) { ctx.fillText(line, x, y); y += 50; }
  y += 10;
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 28px ${SERIF}`;
  for (const s of sil.text.en.slice(2)) for (const line of wrapLines(ctx, s, W - x * 2 - 20)) { ctx.fillText(line, x, y); y += 40; }
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "장과 공 · 실루엣 — FIELD AND VOID · SILHOUETTE  ·  WING III · ROOM OF SILENCE", x, H - 46, 2.2, W - x * 2, (s) => `500 ${s}px ${SANS}`, 21, 12);
  return toTex(c, null, { srgb: true, repeat: false });
}

/* ---- Wing IV typographic maps ---- */

export function makeInventoryWallTextTexture() {
  // wall text above the entry to the Inventory hall — Korean & English
  const W = 1024, H = 1536;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const x = 84;
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "제4관  —  WING IV", x, 110, 5.0, W - x * 2, (s) => `500 ${s}px ${SANS}`, 30, 18);
  ctx.fillStyle = PALE;
  ctx.strokeStyle = "rgba(20,18,15,.55)"; ctx.lineWidth = 6;
  let ts2 = 132;
  for (;;) { ctx.font = `400 ${ts2}px ${SERIF}`; if (ctx.measureText("전작 아카이브 홀").width <= W - x * 2 + 12 || ts2 <= 60) break; ts2 -= 4; }
  ctx.strokeText("전작 아카이브 홀", x - 6, 320);
  ctx.fillText("전작 아카이브 홀", x - 6, 320);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 74px ${SERIF}`;
  ctx.lineWidth = 4; ctx.strokeText("The Inventory", x, 430);
  ctx.fillText("The Inventory", x, 430);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(x, 500, W - x * 2, 2);
  ctx.fillStyle = PALE;
  ctx.font = `400 250px ${SERIF}`;
  ctx.lineWidth = 8; ctx.strokeText("1,632", x - 8, 790);
  ctx.fillText("1,632", x - 8, 790);
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `500 40px ${SANS}`;
  ctx.lineWidth = 4; ctx.strokeText("WORKS  ·  2020 — 2026", x, 880);
  spaced(ctx, "WORKS  ·  2020 — 2026", x, 880, 5.0);
  ctx.fillStyle = "rgba(236,231,219,.26)";
  ctx.fillRect(x, 950, W - x * 2, 2);
  ctx.fillStyle = PALE;
  ctx.font = `400 46px ${SERIF}`;
  ctx.strokeStyle = "rgba(20,18,15,.45)"; ctx.lineWidth = 4;
  const lines = ["2020년부터 2026년까지의 전작 1,632점을", "한 공간에 세운 아카이브 홀.", "북쪽 벽에서 2020년이 시작되어", "서쪽 벽·동쪽 벽을 지나", "남쪽 타워 월의 2026년에 이른다."];
  let y = 1070;
  for (const l of lines) { ctx.strokeText(l, x, y); ctx.fillText(l, x, y); y += 74; }
  ctx.fillStyle = PALE_SOFT;
  ctx.font = `italic 400 34px ${SERIF}`;
  const en = ["All 1,632 works of 2020–2026 raised in one hall.", "The years begin on the north wall, pass along the west and east walls,", "and reach 2026 on the south tower wall."];
  y += 24;
  for (const l of en) { ctx.fillText(l, x, y); y += 48; }
  ctx.fillStyle = PALE_SOFT;
  spacedFit(ctx, "THE INVENTORY  ·  1,632 WORKS  ·  WING IV", x, H - 60, 3.0, W - x * 2, (s) => `500 ${s}px ${SANS}`, 24, 14);
  return toTex(c, null, { srgb: true, repeat: false });
}

export function makeArchivePlaqueTexture() {
  // the 10 × 5.7 m bronze monument above the tower wall — 1,632 total works
  const W = 1400, H = 800;
  const c = canvas(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#1d1b18";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(183,154,110,.55)"; ctx.lineWidth = 5;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.strokeStyle = "rgba(183,154,110,.22)"; ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.fillStyle = "#b79a6e";
  ctx.font = `500 42px ${SANS}`;
  spacedFit(ctx, "제4관  ·  WING IV  ·  THE INVENTORY", 90, 128, 7.0, W - 180, (s) => `500 ${s}px ${SANS}`, 42, 24);
  ctx.fillStyle = "#ece7d9";
  let ns = 320;
  for (;;) { ctx.font = `400 ${ns}px ${SERIF}`; if (ctx.measureText("1,632").width <= W - 180 || ns <= 160) break; ns -= 6; }
  ctx.fillText("1,632", 82, 452);
  ctx.fillStyle = "rgba(236,231,217,.84)";
  ctx.font = `400 86px ${SERIF}`;
  ctx.fillText("전작 아카이브 홀", 96, 578);
  ctx.fillStyle = "rgba(236,231,217,.55)";
  ctx.font = `italic 400 54px ${SERIF}`;
  ctx.fillText("The Inventory", 100, 654);
  ctx.fillStyle = "rgba(183,154,110,.85)";
  ctx.font = `500 32px ${SANS}`;
  spacedFit(ctx, "TOTAL WORKS  ·  2020 — 2026  ·  ARCHIVE HALL", 96, 738, 5.0, W - 190, (s) => `500 ${s}px ${SANS}`, 32, 18);
  return toTex(c, null, { srgb: true, repeat: false });
}

