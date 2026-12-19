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
                     north wall; the work 1.20 × 0.90 m at centre y 2.00 m — a
                     mixed-media relief slab 48 mm thick hung directly on the
                     tablet, no frame, 7 mm shadow gap; 4.8 × 3.0 m louvered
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
  createTextures, createMaterials, makeLabelTexture, makeLabelTextureCC, makeLabelTextureW3, makeWallTextTexture,
  makeSeriesWallTextTexture, makeSeriesWallTextTPTexture, makeSilenceWallTextTexture, makeEntrySignTexture,
  makePortalPlateTexture, makePortal3PlateTexture, makePortal4PlateTexture,
  makeRoomPlateTexture, makeInventoryWallTextTexture, makeArchivePlaqueTexture, mulberry32, smoothstep,
} from "./textures.js";
import { WORKS, SERIES, TOTAL } from "./data.js";
import { W4 } from "./layout_w4.js";
import { W4_DECKS, W4_STAIRS, W4_BRIDGE, W4_ML, W4_LAYERS, W4_BRIDGE_LEN } from "./walk_w4.js";
import { ARCHIVE, ARCHIVE_SHEETS } from "./data_w4.js";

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

// 《Frame》 is a mixed-media relief, not paper on a plane: the work is a 3D panel slab
// 1.20 × 0.90 × 0.048 m hung directly on the plaster tablet with a 7 mm shadow gap — no tray, no frame.
export const FRAME_PANEL = { w: 1.2, h: 0.9, depth: 0.048, gap: 0.007 };   // 48 mm side thickness
export const WORK_POS = new THREE.Vector3(0, 2.0, -4.640);   // centre of the art face (front of the slab)
export const WORK_SIZE = { w: 1.2, h: 0.9 };                  // 120 × 90 cm, actual size (front face)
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

  // ---- Wing II — threshold vestibule → Rooms I–III (deep concrete, travertine, bronze) ----
  frameRoomAxis: { pos: [2.45, EYE, -2.7], yaw: -PI / 2, pitch: 0.045 },   // gallery → open east portal
  wing2:    { pos: [4.95, EYE, -2.70], yaw: -PI / 2, pitch: 0.075 },        // inside the threshold, east along the slot
  threshold:{ pos: [4.85, EYE, -2.70], yaw: -PI / 2, pitch: 0.085 },
  thresholdText: { pos: [5.70, EYE, -1.42], yaw: 0.0, pitch: 0.14 },       // series wall text on the north wall
  thresholdWest: { pos: [6.55, EYE, -2.70], yaw: PI / 2, pitch: 0.05 },     // looking back through the bronze reveal
  room1:    { pos: [8.42, EYE, -2.70], yaw: -PI / 2, pitch: 0.055 },
  room1side:{ pos: [9.35, EYE, -1.05], yaw: -0.56, pitch: 0.03 },
  room1bench:{ pos: [10.35, EYE, -1.15], yaw: 0.42, pitch: -0.02 },
  room1seat:{ pos: [12.05, EYE, -2.35], yaw: -2.50, pitch: -0.10 },
  room1ceil: { pos: [10.4, EYE, -2.2], yaw: -1.2, pitch: 0.70 },
  room1niche: { pos: [11.05, EYE, -4.31], yaw: 0.02, pitch: 0.10 },         // cc-03/cc-04 niche close view
  room2:    { pos: [15.58, EYE, -2.70], yaw: -PI / 2, pitch: 0.07 },
  room2side:{ pos: [16.15, EYE, -1.35], yaw: -0.52, pitch: 0.04 },
  room2ceil: { pos: [15.95, EYE, -4.55], yaw: -2.45, pitch: 0.52 },
  room3:    { pos: [21.12, EYE, -2.70], yaw: -PI / 2, pitch: 0.05 },
  room3side:{ pos: [22.1, EYE, -1.25], yaw: -0.56, pitch: 0.03 },
  room3ceil: { pos: [23.6, EYE, -2.7], yaw: -1.57, pitch: 0.60 },
  room3end: { pos: [25.05, EYE, -2.70], yaw: -PI / 2, pitch: 0.05 },
  portal3:  { pos: [25.45, EYE, -2.70], yaw: -PI / 2, pitch: 0.04 },
  portal3b: { pos: [26.25, EYE, -1.50], yaw: -2.02, pitch: 0.03 },
  concrete: { pos: [8.68, EYE, -4.25], yaw: 0.95, pitch: 0.30 },            // concrete tie-hole / formwork close-up

  // ---- Wing III — threshold → Hall of Matter (garden) → Room of Silence → Wing IV portal ----
  wing3:    { pos: [28.30, EYE, -2.70], yaw: -PI / 2, pitch: 0.055 },     // inside the threshold, east to the hall
  w3threshold: { pos: [27.92, EYE, -2.70], yaw: -PI / 2, pitch: 0.05 },
  w3thresholdText: { pos: [28.86, EYE, -1.58], yaw: 0.0, pitch: 0.15 },   // 《무수한 입자의 떨림》 series text, north wall
  w3thresholdBack: { pos: [29.30, EYE, -2.70], yaw: PI / 2, pitch: 0.02 }, // looking back through the opened portal
  w3portalLook: { pos: [26.20, EYE, -2.70], yaw: -PI / 2, pitch: 0.045 }, // Wing II Room III → opened portal
  w3hall:   { pos: [30.95, EYE, -2.70], yaw: -PI / 2, pitch: 0.095 },      // entering the hall: the axis to garden
  w3hallAxis: { pos: [34.00, EYE, -2.70], yaw: -PI / 2, pitch: 0.085 },
  w3hallN:  { pos: [36.90, EYE, -3.05], yaw: 0.0, pitch: 0.035 },          // drawing-in on the north wall
  w3hallS:  { pos: [36.90, EYE, -2.30], yaw: PI, pitch: 0.035 },           // closed-construct on the south wall
  w3hallNE: { pos: [39.20, EYE, -3.40], yaw: -0.85, pitch: 0.06 },         // north-east corner: filling-emptying
  w3hallSE: { pos: [37.70, EYE, -1.55], yaw: -2.35, pitch: 0.04 },         // south wall + passage opening
  w3grazing: { pos: [37.60, EYE, 0.02], yaw: 0.0, pitch: 0.64 },           // perimeter grazing slot, north wall top (from across the hall)
  w3ceiling: { pos: [36.00, EYE, -2.70], yaw: -1.30, pitch: 0.95 },        // the dark slate soffit and its light cove
  w3bench:  { pos: [40.10, EYE, -1.30], yaw: -2.20, pitch: -0.06 },        // hall looking back over the bench
  w3pass:   { pos: [42.00, EYE, -0.40], yaw: PI, pitch: 0.04 },            // looking south through the passage into the silence
  w3silence: { pos: [42.00, EYE, 1.30], yaw: PI, pitch: 0.05 },            // Room of Silence: silhouettes right, field-void left, portal ahead
  w3silWest: { pos: [43.30, EYE, 3.50], yaw: PI / 2, pitch: 0.02 },        // the four silhouettes in a row (west wall)
  w3silEast: { pos: [42.85, EYE, 3.50], yaw: -PI / 2, pitch: 0.035 },      // field-void on the slate panel (east wall)
  w3silPanel: { pos: [42.70, EYE, 2.45], yaw: -2.02, pitch: 0.04 },        // slate panel in the charred wall, angled
  w3silText: { pos: [43.70, EYE, 4.50], yaw: 0.0, pitch: 0.10 },           // 《장과 공》 · 《실루엣》 text on the charred north wall
  w3portal4: { pos: [42.00, EYE, 2.60], yaw: PI, pitch: 0.085 },           // the opened Wing IV portal
  w3portal4b: { pos: [40.35, EYE, 4.60], yaw: 3.02, pitch: -0.02 },        // the 제4관 plate beside the portal
  w3silCeil: { pos: [42.00, EYE, 3.60], yaw: PI, pitch: 0.95 },            // slate ceiling of the silence room

  // ---- Wing IV — threshold slot → 25 m Inventory atrium → south tower wall ----
  wing4:      { pos: [42.00, EYE, 8.60], yaw: PI, pitch: 0.06 },            // inside the slot, toward the hall
  w4threshold:{ pos: [42.00, EYE, 8.20], yaw: PI, pitch: 0.05 },
  w4entry:    { pos: [42.00, EYE, 13.40], yaw: PI, pitch: 0.42 },           // first step into the atrium
  w4atrium:   { pos: [42.00, EYE, 22.00], yaw: PI, pitch: 0.46 },           // mid-nave, the whole tower wall
  w4tower:    { pos: [42.00, EYE, 36.20], yaw: PI, pitch: 0.44 },           // in front of the south tower wall
  w4north:    { pos: [42.00, EYE, 22.00], yaw: 0.0, pitch: 0.34 },          // looking back to the entry wall
  w4west:     { pos: [30.60, EYE, 19.50], yaw: PI / 2, pitch: 0.30 },       // west wall bays
  w4east:     { pos: [53.40, EYE, 19.50], yaw: -PI / 2, pitch: 0.30 },      // east wall bays
  w4cantE:    { pos: [42.60, EYE, 19.50], yaw: -PI / 2, pitch: 0.52 },      // cantilever box E1
  w4cantW:    { pos: [42.60, EYE, 27.50], yaw: PI / 2, pitch: 0.58 },       // cantilever box W1
  w4cantE2:   { pos: [42.60, EYE, 35.30], yaw: -PI / 2, pitch: 0.62 },      // cantilever box E2
  w4towerT1:  { pos: [36.55, EYE, 17.50], yaw: PI, pitch: 0.40 },           // suspended archive tower T1
  w4towerT2:  { pos: [46.45, EYE, 23.00], yaw: PI, pitch: 0.40 },           // suspended archive tower T2
  w4mirror:   { pos: [42.00, EYE, 17.00], yaw: PI, pitch: -0.06 },          // the mirror floor
  w4sky:      { pos: [42.00, EYE, 20.00], yaw: PI, pitch: 0.95 },           // coffered skylights and light shafts
  w4bridge:   { pos: [42.00, EYE, 40.00], yaw: 0.0, pitch: 0.50 },          // the black steel sky bridge crossing the nave, seen from the south
  w4plaque:   { pos: [42.00, EYE, 31.00], yaw: PI, pitch: 0.62 },           // the 1,632 plaque above the tower wall
  // ---- Wing IV multi-level: 2F galleries · 3F galleries · sky bridge (pos[1] = floor + EYE) ----
  w4gallery2: { pos: [28.20, 4.6 + EYE, 21.50], yaw: -2.30, pitch: 0.06 },     // 2F west gallery, across the atrium
  w4gallery2w:{ pos: [28.05, 4.6 + EYE, 18.60], yaw: 1.50, pitch: 0.04 },      // 2F west gallery, close to the west-wall archive
  w4gallery2e:{ pos: [56.00, 4.6 + EYE, 21.50], yaw: 2.30, pitch: 0.05 },      // 2F east gallery
  w4bridgeTop:{ pos: [40.00, 11.0 + EYE, 21.62], yaw: -2.00, pitch: -0.03 },   // 3F sky bridge, toward the east gallery
  w4deck3:    { pos: [28.20, 11.0 + EYE, 31.00], yaw: -2.35, pitch: 0.10 },    // 3F west gallery
  w4deck3e:   { pos: [56.05, 11.0 + EYE, 44.60], yaw: 1.90, pitch: 0.06 }      // 3F east gallery, toward the tower wall
};

/* ------------------------------------------------------------- navigation */

export const NAV_RECTS = [
  { id: "landing", x0: -4.8, x1: 4.8, z0: 18.6, z1: 20.4 },
  { id: "bridge", x0: -0.9, x1: 0.9, z0: 10.2, z1: 18.6 },
  { id: "corridor", x0: -1.8, x1: 1.8, z0: 3.0, z1: 10.2 },
  { id: "portal", x0: -1.2, x1: 1.2, z0: 2.4, z1: 3.0 },
  { id: "gallery", x0: -3.6, x1: 3.6, z0: -4.8, z1: 2.4 },
  // ---- Wing II: opened east portal → threshold → Room I → Room II → Room III → Wing III door ----
  { id: "door2", x0: 3.6, x1: 4.2, z0: -3.578, z1: -1.822 },
  { id: "threshold", x0: 4.2, x1: 7.2, z0: -4.5, z1: -0.9 },
  { id: "portal12", x0: 7.2, x1: 8.1, z0: -3.57, z1: -1.83 },
  { id: "room1", x0: 8.1, x1: 14.4, z0: -5.1, z1: -0.3 },
  { id: "portal23", x0: 14.4, x1: 15.3, z0: -3.87, z1: -1.53 },
  { id: "room2", x0: 15.3, x1: 20.1, z0: -5.1, z1: -0.3 },
  { id: "portal34", x0: 20.1, x1: 20.82, z0: -3.57, z1: -1.83 },
  { id: "room3", x0: 20.82, x1: 27.12, z0: -5.1, z1: -0.3 },
  { id: "portal3", x0: 27.12, x1: 27.72, z0: -3.57, z1: -1.83 },
  // ---- Wing III: threshold → Hall of Matter → passage → Room of Silence → Wing IV portal ----
  { id: "w3th", x0: 27.72, x1: 30.00, z0: -3.90, z1: -1.50 },
  { id: "w3hallin", x0: 30.00, x1: 30.60, z0: -3.90, z1: -1.50 },
  { id: "w3hall", x0: 30.60, x1: 43.20, z0: -5.70, z1: 0.30 },
  { id: "w3pass", x0: 41.33, x1: 42.67, z0: 0.30, z1: 0.90 },
  { id: "w3sil", x0: 39.30, x1: 44.70, z0: 0.90, z1: 6.10 },
  { id: "w3portal4", x0: 40.83, x1: 43.17, z0: 6.10, z1: 6.52 },
  // ---- Wing IV: opened portal → threshold slot → 32 × 36 m Inventory atrium ----
  { id: "w4th", x0: 40.83, x1: 43.17, z0: 6.52, z1: 11.50 },
  { id: "w4hall", x0: 26.00, x1: 58.00, z0: 11.50, z1: 47.50 },
];
export const NAV_BLOCKS = [
  [-1.28, 1.28, -1.17, -0.63],         // bench (Wing I)
  [1.17, 2.4, 5.37, 5.43], [-2.4, -1.17, 5.37, 5.43],     // screen z=5.4
  [1.17, 2.4, 7.77, 7.83], [-2.4, -1.17, 7.77, 7.83],     // screen z=7.8
  [9.95, 12.55, -2.98, -2.42],         // bench on the axis, Room I
  [17.45, 17.95, -3.36, -2.04],        // central travertine monolith, Room II
  [37.00, 39.40, -2.93, -2.47],        // slate bench on the axis, Hall of Matter (facing garden)
  // Wing IV — the six megastructure pillars (plinth 1.9 m square) and the six wall pilasters
  [32.55, 34.45, 14.55, 16.45], [32.55, 34.45, 22.55, 24.45], [32.55, 34.45, 30.55, 32.45],
  [49.55, 51.45, 14.55, 16.45], [49.55, 51.45, 22.55, 24.45], [49.55, 51.45, 30.55, 32.45],
  [26.00, 26.40, 15.05, 15.95], [26.00, 26.40, 23.05, 23.95], [26.00, 26.40, 31.05, 31.95],
  [57.60, 58.00, 15.05, 15.95], [57.60, 58.00, 23.05, 23.95], [57.60, 58.00, 31.05, 31.95],
  // Wing IV — the folded stair: low bodies of the two flights that touch the floor, and the low wing of T1
  // (the stair cells stay walkable through the upper-layer surface query; only the ground path is kept out)
  [32.35, 34.95, 35.95, 40.40],        // swa  lane E, ground → T1 (low body)
  [51.75, 54.55, 38.40, 40.90],        // sea  east stair (low body; its foot cell at z 41.2 stays free)
  [34.95, 37.60, 40.40, 43.40],        // T1 cantilever wing over the mirror floor (soffit + ribs hang to 1.5 m)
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
  if (z > 11.5 && x > 25.0 && x < 59.0) return "w4hall";
  if (x > 27.72) {
    if (z > 11.5) return "w4hall";
    if (z > 6.52) return (x > 40.6 && x < 43.4) ? "w4th" : "w4hall";
    if (x < 30.30) return "w3threshold";
    if (z > 6.08) return "w3portal4";
    if (z > 0.30) return "w3silence";
    return "w3hall";
  }
  if (x > 4.2) {
    if (x > 26.55 && z > -4.05 && z < -1.35) return "portal3";
    if (x < 7.2) return "threshold";
    if (x < 14.4) return "room1";
    if (x < 20.1) return "room2";
    return "room3";
  }
  if (z > 18.6) return "court";
  if (z > 10.2) return "bridge";
  if (z > 3.0) return "framing";
  if (x > 2.25 && z > -4.05 && z < -1.25) return "portal2";
  return "frame";
}

/* ------------------------------------------------------------- utilities */

function worldUV(geo, cx, cy, cz, tile, off = 0) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      const x = pos.getX(i) + cx + off, y = pos.getY(i) + cy + off, z = pos.getZ(i) + cz + off;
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

function subtractAB(r, h) {
  const ia0 = Math.max(r.a0, h.a0), ia1 = Math.min(r.a1, h.a1);
  const ib0 = Math.max(r.b0, h.b0), ib1 = Math.min(r.b1, h.b1);
  if (ia1 <= ia0 + 1e-5 || ib1 <= ib0 + 1e-5) return [r];
  const out = [];
  if (h.a0 > r.a0 + 1e-5) out.push({ a0: r.a0, a1: Math.min(h.a0, r.a1), b0: r.b0, b1: r.b1 });
  if (h.a1 < r.a1 - 1e-5) out.push({ a0: Math.max(h.a1, r.a0), a1: r.a1, b0: r.b0, b1: r.b1 });
  if (h.b0 > r.b0 + 1e-5) out.push({ a0: ia0, a1: ia1, b0: r.b0, b1: Math.min(h.b0, r.b1) });
  if (h.b1 < r.b1 - 1e-5) out.push({ a0: ia0, a1: ia1, b0: Math.max(h.b1, r.b0), b1: r.b1 });
  return out.filter((q) => q.a1 - q.a0 > 1e-4 && q.b1 - q.b0 > 1e-4);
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

/* cove light: the inner face of the upstand, brightest at the ceiling slab (uv.y = 1), fading down the slot */
function glowCoveMaterial(color, opacity, power = 1.5) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uPower: { value: power } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uPower; varying vec2 vUv;
      void main(){
        float f = mix(0.35, 1.0, pow(clamp(vUv.y, 0.0, 1.0), uPower));
        gl_FragColor = vec4(uColor * f * uOpacity, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

/* perimeter grazing wash: brightest along the top edge (uv.y = 1), fading down */
function glowTopMaterial(color, opacity, softX = 0.3, power = 2.4) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity },
      uSoftX: { value: softX }, uPower: { value: power },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uSoftX; uniform float uPower; varying vec2 vUv;
      void main(){
        float ex = clamp(min(vUv.x, 1.0 - vUv.x) / max(uSoftX, 1e-4), 0.0, 1.0);
        float fx = ex * ex * (3.0 - 2.0 * ex);
        float fy = pow(clamp(vUv.y, 0.0, 1.0), uPower);
        gl_FragColor = vec4(uColor * fx * fy * uOpacity, 1.0);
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

/* Wing IV — polished black granite mirror floor: planar reflection, brighter than the honed stone */
function mirrorFloorMaterial(rtTexture, textureMatrix, strength = 0.56) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: rtTexture }, uTextureMatrix: { value: textureMatrix },
      uCamPos: { value: new THREE.Vector3() }, uStrength: { value: strength }, uTime: { value: 0 },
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
        vec3 refl = texture2D(tDiffuse, uv).rgb * 0.50
                  + texture2D(tDiffuse, uv + vec2(0.0011, 0.0011)).rgb * 0.25
                  + texture2D(tDiffuse, uv - vec2(0.0011, 0.0011)).rgb * 0.25;
        vec3 V = normalize(uCamPos - vWorld);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 1.9);
        float k = uStrength * (0.32 + 0.68 * fres);
        gl_FragColor = vec4(refl * k, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true,
  });
}

/* Wing IV — volumetric light shaft: soft-edged vertical glow plane, brightest under the skylight */
function w4ShaftMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
      void main(){
        float ex = smoothstep(0.0, 0.26, min(vUv.x, 1.0 - vUv.x));
        float fy = pow(clamp(vUv.y, 0.0, 1.0), 1.55) * (0.52 + 0.48 * smoothstep(0.0, 0.22, vUv.y));
        float shimmer = 0.88 + 0.12 * sin(uTime * 0.32 + vUv.y * 9.0 + vUv.x * 5.0);
        gl_FragColor = vec4(uColor * ex * fy * shimmer * uOpacity, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

/* Wing IV — luminous sky seen through the coffered skylights */
function w4SkyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0.60, 0.73, 0.90) }, uBot: { value: new THREE.Color(0.90, 0.94, 0.98) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uBot; varying vec2 vUv;
      void main(){ gl_FragColor = vec4(mix(uBot, uTop, smoothstep(0.0, 1.0, vUv.y)), 1.0); }`,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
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

export function buildMuseum({ scene, renderer, images, atlases = [], atlasBlobs = [], shadowMapSize = 2048 }) {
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
  // Wing II — concrete is shifted 0.15 m so tie holes sit at world ≡ 0.15 (mod 0.6)
  M.concrete.userData = { tile: 2.4, uvOff: 0.15 };
  M.travertine.userData = { tile: 2.4 };
  M.travFloor.userData = { tile: 2.4 };
  // Wing III — stacked gneiss courses (0.15 m) on world y ≡ 0 (mod 0.15); charred boards 0.12 m
  M.gneiss.userData = { tile: 2.4 };
  M.gneissFloor.userData = { tile: 2.4 };
  M.slate.userData = { tile: 2.4 };
  M.charred.userData = { tile: 2.4 };

  const root = new THREE.Group(); root.name = "wing1";
  scene.add(root);
  let floorOverlay = null;
  const G = {
    shell: new THREE.Group(), lining: new THREE.Group(), floor: new THREE.Group(),
    glass: new THREE.Group(), frame: new THREE.Group(), props: new THREE.Group(),
    decal: new THREE.Group(), water: new THREE.Group(), sky: new THREE.Group(), land: new THREE.Group(),
  };
  Object.values(G).forEach((g) => root.add(g));
  G.decal.name = "decals";
  G.floor.name = "floor";
  G.props.name = "props";
  G.land.name = "land";
  G.shell.name = "shell";
  G.lining.name = "lining";
  G.water.name = "water";
  G.sky.name = "sky";

  /* ----------------------------------------------------------- primitives */

  function box(parent, x0, x1, y0, y1, z0, z1, mat, o = {}) {
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const tile = o.tile || (mat.userData && mat.userData.tile);
    const uvOff = o.uvOff != null ? o.uvOff : ((mat.userData && mat.userData.uvOff) || 0);
    if (tile) worldUV(geo, cx, cy, cz, tile, uvOff);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, cy, cz);
    if (o.cast) m.castShadow = true;
    if (o.recv) m.receiveShadow = true;
    if (o.name) m.name = o.name;
    parent.add(m);
    return m;
  }

  // slab in the XY plane (walls along X) with rectangular holes in x / y
  function slabXY(parent, x0, x1, y0, y1, z0, z1, holes, mat, o = {}) {
    let rects = [{ a0: x0, a1: x1, b0: y0, b1: y1 }];
    for (const h of holes || []) {
      const next = [];
      for (const r of rects) next.push(...subtractAB(r, h));
      rects = next;
    }
    return rects.map((r) => box(parent, r.a0, r.a1, r.b0, r.b1, z0, z1, mat, o));
  }

  // slab in the ZY plane (walls along Z) with rectangular holes in z / y
  function slabZY(parent, x0, x1, y0, y1, z0, z1, holes, mat, o = {}) {
    let rects = [{ a0: z0, a1: z1, b0: y0, b1: y1 }];
    for (const h of holes || []) {
      const next = [];
      for (const r of rects) next.push(...subtractAB(r, h));
      rects = next;
    }
    return rects.map((r) => box(parent, x0, x1, r.b0, r.b1, r.a0, r.a1, mat, o));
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

  // 《Frame》 — a mixed-media relief slab, NOT a flat sheet: a 3D panel box 1.20 × 0.90 m,
  // 48 mm thick, hung directly on the plaster tablet with no tray and no frame.
  //   · front (+Z) face = the artwork, exact 1.200 × 0.900 m (120 × 90 cm), centre y 2.00, z −4.640
  //   · the four side faces + back = matte warm stone / beige tone drawn from the work's own grounds
  //   · 7 mm gap to the tablet face (z −4.695) with a dark recess behind it → fine shadow line
  {
    const P = FRAME_PANEL;
    const zBack = TABLET.z1 + P.gap;                      // −4.688 (7 mm off the tablet face)
    const zFront = zBack + P.depth;                       // −4.640
    const geo = new THREE.BoxGeometry(P.w, P.h, P.depth);
    const tex = new THREE.Texture(images.frame);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    const front = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.35,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.10,
      color: 0xffffff,
    });
    const edge = M.frameEdge;                             // matte warm stone/beige side
    // BoxGeometry material order: +X, −X, +Y, −Y, +Z (front), −Z (back)
    const art = new THREE.Mesh(geo, [edge, edge, edge, edge, front, edge]);
    art.position.set(WORK_POS.x, WORK_POS.y, zBack + P.depth / 2);
    art.castShadow = true; art.receiveShadow = true;
    art.name = "work-frame";
    G.props.add(art);
    // dark recess behind the slab, inset 10 mm — the 7 mm gap reads as a crisp shadow line
    box(G.props, -P.w / 2 + 0.01, P.w / 2 - 0.01, WORK_POS.y - P.h / 2 + 0.01, WORK_POS.y + P.h / 2 - 0.01, TABLET.z1 + 0.0005, zBack - 0.0005, M.trimDark, { name: "frame-gap-shadow" });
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
     3. WING II PORTAL (east wall) — OPENED + bronze threshold + entrance plate
     The closed bronze door is gone: the 0.6 m bronze-lined reveal now leads
     straight into the Wing II threshold vestibule (built in section 6b).
     ====================================================================== */
  {
    // bronze reveal lining inside the 0.6 m opening (the deep reveal you pass through)
    box(G.frame, 3.6, 4.2, 0.0, 3.0, -3.6, -3.578, M.bronze, {});
    box(G.frame, 3.6, 4.2, 0.0, 3.0, -1.822, -1.8, M.bronze, {});
    box(G.frame, 3.6, 4.2, 2.978, 3.0, -3.578, -1.822, M.bronze, {});
    // bronze threshold plate through the reveal (6 mm proud of the limestone floor)
    box(G.floor, 3.64, 4.2, -0.3, 0.006, -3.57, -1.83, M.bronze, { name: "threshold-plate" });
    // entrance plaque beside the portal (0.42 × 0.295 m) — now announcing the open wing
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshStandardMaterial({ map: makePortalPlateTexture(SERIES.cc), roughness: 0.52, metalness: 0.35, envMapIntensity: 0.5 }));
    plate.position.set(3.5905, 1.52, -0.62);
    plate.rotation.y = -PI / 2;
    plate.name = "portal-plate";
    G.props.add(plate);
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
  // Steel frame — every member shares one section grid so posts and beams meet flush:
  //   posts / head beams  0.13 (x) × 0.10 (z)  ·  sill  0.13 (x) × 0.06 (y)
  //   post bottom 0.06 = sill top, post top 3.54 = head-beam bottom, head-beam top 3.60 = roof slab soffit.
  const ST_SILL_Y = 0.06, ST_HEAD_Y = 3.54, ST_TOP_Y = 3.60;
  const ST_X0 = 2.335, ST_X1 = 2.465;            // 0.13 wide, centred on the glass plane x = ±2.4
  const ST_D = 0.05;                              // half depth 0.10
  // side sills / head beams (run z 3.0 → 10.15, where the south facade beam takes over)
  box(G.frame, ST_X0, ST_X1, 0.0, ST_SILL_Y, 3.0, 10.15, M.steelFlat, { cast: true });
  box(G.frame, -ST_X1, -ST_X0, 0.0, ST_SILL_Y, 3.0, 10.15, M.steelFlat, { cast: true });
  box(G.frame, ST_X0, ST_X1, ST_HEAD_Y, ST_TOP_Y, 3.0, 10.15, M.steelFlat, {});
  box(G.frame, -ST_X1, -ST_X0, ST_HEAD_Y, ST_TOP_Y, 3.0, 10.15, M.steelFlat, {});
  // side mullions: primary @1.2 (z 3.0, 4.2 … 10.2) 0.13 × 0.10 ; secondary @0.6
  {
    const prim = [], sec = [];
    for (let i = 0; i < 7; i++) {
      const z = 3.0 + i * 1.2;
      // the first post backs onto the gallery wall face at z 3.0 (z 3.0 → 3.10)
      const za = i === 0 ? 3.0 : z - ST_D, zb = i === 0 ? 3.0 + 2 * ST_D : z + ST_D;
      prim.push([ST_X0, ST_X1, ST_SILL_Y, ST_HEAD_Y, za, zb]);
      prim.push([-ST_X1, -ST_X0, ST_SILL_Y, ST_HEAD_Y, za, zb]);
    }
    for (let i = 0; i < 6; i++) {
      const z = 3.6 + i * 1.2;
      sec.push([2.365, 2.435, ST_SILL_Y, ST_HEAD_Y, z - 0.02, z + 0.02]);
      sec.push([-2.435, -2.365, ST_SILL_Y, ST_HEAD_Y, z - 0.02, z + 0.02]);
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
    // sills (left / right of door) — run into the corner posts (x ±2.465) and the door jambs (x ±1.25)
    box(G.frame, -ST_X1, -1.25, 0.0, ST_SILL_Y, 10.15, 10.25, M.steelFlat, { cast: true });
    box(G.frame, 1.25, ST_X1, 0.0, ST_SILL_Y, 10.15, 10.25, M.steelFlat, { cast: true });
    // head beam — same 0.10 × 0.13 section as the posts, one continuous member through both corners
    box(G.frame, -ST_X1, ST_X1, ST_HEAD_Y, ST_TOP_Y, 10.15, 10.25, M.steelFlat, {});
    // door jambs at x = ±1.2 (0.10 × 0.10); the x = ±2.4 corners are the side mullions at z 10.2
    const v = [];
    for (const x of [-1.2, 1.2]) v.push([x - 0.05, x + 0.05, ST_SILL_Y, ST_HEAD_Y, 10.20 - ST_D, 10.20 + ST_D]);
    instances(G.frame, M.steelFlat, v, { cast: true, name: "south-mullions" });
    instances(G.frame, M.steelFlat, [
      [-1.8175, -1.7825, ST_SILL_Y, ST_HEAD_Y, 10.20 - 0.0425, 10.20 + 0.0425],
      [1.7825, 1.8175, ST_SILL_Y, ST_HEAD_Y, 10.20 - 0.0425, 10.20 + 0.0425],
    ], { name: "south-mullions-2" });
    // transom element over the door (2.70..2.80) — spans exactly between the jamb inner faces, same depth as the frame
    box(G.frame, -1.15, 1.15, 2.70, 2.80, 10.15, 10.25, M.steelFlat, { cast: true });
  }

  // ---- cross screens at z = 5.4 and 7.8 (frit glass, 2.4 × 2.7 opening) ----
  for (const zc of [5.4, 7.8]) {
    const gl1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, GLASS_Y1 - GLASS_Y0), M.glassFrit);
    gl1.position.set(-1.8, (GLASS_Y0 + GLASS_Y1) / 2, zc); gl1.renderOrder = 6; gl1.name = "glass-screen"; G.glass.add(gl1);
    const gl2 = gl1.clone(); gl2.position.x = 1.8; G.glass.add(gl2);
    const gl3 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, GLASS_Y1 - 2.80), M.glassFrit);
    gl3.position.set(0, (2.80 + GLASS_Y1) / 2, zc); gl3.renderOrder = 6; gl3.name = "glass-screen"; G.glass.add(gl3);
    // posts, lintel, channels — all 0.10 deep (z), flush: sill top 0.06 → post → lintel 2.70..2.80 → upper jamb → head 3.54..3.60
    box(G.frame, -1.25, -1.15, 0.06, 2.70, zc - 0.05, zc + 0.05, M.steelFlat, { cast: true });
    box(G.frame, 1.15, 1.25, 0.06, 2.70, zc - 0.05, zc + 0.05, M.steelFlat, { cast: true });
    box(G.frame, -1.25, 1.25, 2.70, 2.80, zc - 0.05, zc + 0.05, M.steelFlat, { cast: true });
    box(G.frame, -1.25, -1.15, 2.80, 3.54, zc - 0.05, zc + 0.05, M.steelFlat, { cast: true });
    box(G.frame, 1.15, 1.25, 2.80, 3.54, zc - 0.05, zc + 0.05, M.steelFlat, { cast: true });
    box(G.frame, -2.335, -1.25, 0.0, 0.06, zc - 0.05, zc + 0.05, M.steelFlat, {});
    box(G.frame, 1.25, 2.335, 0.0, 0.06, zc - 0.05, zc + 0.05, M.steelFlat, {});
    box(G.frame, -2.335, 2.335, 3.54, 3.60, zc - 0.05, zc + 0.05, M.steelFlat, {});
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
  {
    const soffit = planeH(G.shell, CN.x0 + 0.01, CN.x1 - 0.01, CN.z0 + 0.005, CN.z1 - 0.01, 2.714, M.alum, { tile: 2.4, name: "soffit" });
    // shift the brushed-metal panel-joint grid by half a module: no joint then runs along x = 0 into 《Frame》
    const uv = soffit.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 0.25);
    uv.needsUpdate = true;
  }
  // soffit aluminium panel joints (thin recessed reveal strips 4 mm below soffit)
  {
    const ribs = [];
    // 1.2 m grid from the axis: x = ±1.2, ±2.4, ±3.6 ; z = 11.4 … 19.8
    // no rib on the axis (x = 0): the soffit joint at x = 0 converged exactly onto 《Frame》 and read as a column through the work
    for (const x of [-3.6, -2.4, -1.2, 1.2, 2.4, 3.6]) ribs.push([x - 0.006, x + 0.006, 2.7102, 2.7142, CN.z0 + 0.06, CN.z1 - 0.06]);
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
     6a-2. EXTERIOR LANDSCAPE — Wing I surroundings
     ----------------------------------------------------------------------
     The court and the glass corridor no longer open onto an empty plane:
       · stone terrace (limestone paving) around the wing, then a basalt-gravel field
       · a 2.6 m limestone boundary wall with granite coping, gate piers on the south approach
       · three nested baffle-wall layers (concrete 2.54 m · limestone 3.52 m · outer wall 6.30 m with a sky slot),
         transverse axis screens, a terminal wall with a vertical slit at the end of the approach, flanking path
         walls and a few free-standing shadow blades — the garden is architecture, not planting
       · three layered ridge silhouettes (62 / 88 / 118 m) fading into the fog + sky dome
     Everything is low-poly, uses existing tiled materials or flat colour (no new textures → no VRAM).
     ====================================================================== */
  {
    const matGravel = new THREE.MeshStandardMaterial({ color: 0x908c85, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.15 });

    // ---- basalt-gravel field (top y −0.040) and the stone terrace around the wing (top y −0.024)
    box(G.land, -40, 40, -0.30, -0.040, -30, 52, matGravel, { recv: true, name: "land-gravel" });
    box(G.land, -13.0, 13.0, -0.09, -0.024, -12.0, 28.0, M.paving, { recv: true, name: "land-terrace" });
    // terrace edge kerb (dark granite, 60 mm) and a basalt band framing the paving
    box(G.land, -13.08, 13.08, -0.09, -0.012, 27.92, 28.08, M.granite, { recv: true, name: "land-kerb" });
    box(G.land, -13.08, -12.92, -0.09, -0.012, -12.0, 28.0, M.granite, { name: "land-kerb" });
    box(G.land, 12.92, 13.08, -0.09, -0.012, -12.0, 28.0, M.granite, { name: "land-kerb" });
    box(G.land, -13.08, 13.08, -0.09, -0.012, -12.08, -11.92, M.granite, { name: "land-kerb" });
    // shallow basalt rill band around the court apron (reads as a dark frame on the pale paving)
    for (const sx of [-1, 1]) {
      box(G.land, sx * 8.2 - 0.35, sx * 8.2 + 0.35, -0.09, -0.014, 10.0, 20.4, M.basalt, { recv: true, tile: 1.2, name: "land-band" });
    }
    // south approach path from the gate to the terrace
    box(G.land, -1.8, 1.8, -0.09, -0.020, 28.0, 46.0, M.paving, { recv: true, name: "land-path" });
    // dark basalt drainage / gravel bands along the inside of the boundary walls (softens the wall base)
    box(G.land, -15.05, -14.05, -0.09, -0.028, -13.0, 29.3, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });
    box(G.land, 14.05, 15.05, -0.09, -0.028, -13.0, 29.3, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });
    box(G.land, -14.05, -1.8, -0.09, -0.028, -13.05, -12.05, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });
    box(G.land, 1.8, 14.05, -0.09, -0.028, -13.05, -12.05, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });
    box(G.land, -14.05, -1.8, -0.09, -0.028, 29.0, 29.5, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });
    box(G.land, 1.8, 24.7, -0.09, -0.028, 29.0, 29.5, M.basalt, { recv: true, tile: 1.2, name: "land-gravel-band" });

    // ---- boundary wall: 2.6 m limestone, 0.45 thick, granite coping; open gate (3.6 m) on the south axis
    // The wall frames the Wing I garden (x −15.5 … 15.5 · z −13.5 … 29.8). Its east return stops at the
    // north face of Wing II and its south run meets the west wall of Wing IV, so it never crosses another wing.
    const WY0 = -0.05, WY1 = 2.60, WT = 0.45;
    const wallZRun = (x0, x1, z) => {
      box(G.land, x0, x1, WY0, WY1, z - WT / 2, z + WT / 2, M.wall, { cast: true, recv: true, tile: 2.4, name: "land-wall" });
      box(G.land, x0 - 0.05, x1 + 0.05, WY1, WY1 + 0.07, z - WT / 2 - 0.05, z + WT / 2 + 0.05, M.granite, { cast: true, name: "land-wall-cap" });
      box(G.land, x0, x1, WY0, 0.06, z - WT / 2 - 0.014, z + WT / 2 + 0.014, M.trimDark, { name: "land-wall-kick" });
    };
    const wallXRun = (z0, z1, x) => {
      box(G.land, x - WT / 2, x + WT / 2, WY0, WY1, z0, z1, M.wall, { cast: true, recv: true, tile: 2.4, name: "land-wall" });
      box(G.land, x - WT / 2 - 0.05, x + WT / 2 + 0.05, WY1, WY1 + 0.07, z0 - 0.05, z1 + 0.05, M.granite, { cast: true, name: "land-wall-cap" });
      box(G.land, x - WT / 2 - 0.014, x + WT / 2 + 0.014, WY0, 0.06, z0, z1, M.trimDark, { name: "land-wall-kick" });
    };
    const WZ_N = -13.5, WZ_S = 29.8, WX = 15.5, WX_E = 15.5;
    wallXRun(WZ_N - WT / 2, WZ_S + WT / 2, -WX);                 // west wall
    wallZRun(-WX - WT / 2, WX_E + WT / 2, WZ_N);                   // north wall
    wallXRun(WZ_N + WT / 2, -5.72, WX_E);                          // east return — meets the north face of Wing II
    // south wall with the 3.6 m gate at the axis; its east end meets the wing IV west wall (x 25.2)
    wallZRun(-WX - WT / 2, -1.8, WZ_S);
    wallZRun(1.8, 25.15, WZ_S);
    // gate piers (limestone, 0.7 × 0.7 × 3.1) with granite caps and a dark bronze reveal
    for (const sx of [-1, 1]) {
      box(G.land, sx * 1.8 - 0.35, sx * 1.8 + 0.35, WY0, 3.10, WZ_S - 0.35, WZ_S + 0.35, M.wall, { cast: true, recv: true, tile: 2.4, name: "land-gate-pier" });
      box(G.land, sx * 1.8 - 0.42, sx * 1.8 + 0.42, 3.10, 3.19, WZ_S - 0.42, WZ_S + 0.42, M.granite, { cast: true, name: "land-gate-cap" });
      box(G.land, sx * 1.8 - 0.352, sx * 1.8 + 0.352, 0.0, 0.06, WZ_S - 0.352, WZ_S + 0.352, M.trimDark, { name: "land-gate-kick" });
      box(G.land, sx * 1.8 - 0.06, sx * 1.8 + 0.06, 0.9, 2.7, WZ_S + 0.35, WZ_S + 0.37, M.bronze, { name: "land-gate-plate" });
    }

    // ---- NESTED COURTYARD WALLS — three baffle layers frame the court, corridor and approach ----------------
    //   No planting: the garden is made of overlapping walls at stepped heights, each with its own openings.
    //   L1  board-formed concrete, top 2.54 m · x ±(8.20…8.80) · eye-level slot 1.56…1.80 · vertical slits
    //   L2  limestone,            top 3.52 m · x ±(11.60…12.20) · upper slot 2.34…2.62 · vertical slits
    //   L3  outer limestone,      top 6.30 m · x ±(19.00…19.60) · sky slot 5.26…5.66 carried on slit piers
    //   plus transverse screens framing the axis between court and gate, a terminal wall with an axial slit at
    //   the end of the approach path, two flanking pairs along that path and a few free-standing shadow blades
    //   in the gaps between the layers. Existing tiled materials only → no new textures, no VRAM cost.
    {
      // board-formed concrete with tie holes — cloned only to lift the shade-side value a touch (no new texture)
      const matConc = M.concrete.clone();
      matConc.color = new THREE.Color(0xffffff); matConc.emissive = new THREE.Color(0x26262b); matConc.emissiveIntensity = 1.0;
      matConc.userData = { tile: 2.4, uvOff: 0.15 };
      const matStone = M.wall;      // limestone
      // z-running baffle wall: x ∈ [xa, xb], z ∈ [z0, z1], base −0.05 … top h
      //   o.slot [y0, y1] : a horizontal light slot with solid ends (o.slotEnd)
      //   o.slits [[z0, z1], …] : full-height vertical slits that split the wall into panels
      //   o.capProj : signed projection of the granite coping toward the court (+x / −x)
      const wallRunZ = (xa, xb, z0, z1, h, mat, o = {}) => {
        const Y0 = -0.05;
        const slits = (o.slits || []).slice().sort((a, b) => a[0] - b[0]);
        const slot = o.slot || null, endPad = o.slotEnd != null ? o.slotEnd : 1.6;
        const segs = []; let cur = z0;
        for (const [s0, s1] of slits) { if (s0 > cur + 0.05) segs.push([cur, s0]); cur = Math.max(cur, s1); }
        if (cur < z1 - 0.05) segs.push([cur, z1]);
        for (const [a, b] of segs) {
          if (slot && (b - a) > 2 * endPad + 0.6) {
            box(G.land, xa, xb, Y0, slot[0], a, b, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, xa, xb, slot[1], h, a, b, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, xa, xb, slot[0], slot[1], a, a + endPad, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, xa, xb, slot[0], slot[1], b - endPad, b, mat, { cast: true, recv: true, name: o.name || "baffle" });
          } else {
            box(G.land, xa, xb, Y0, h, a, b, mat, { cast: true, recv: true, name: o.name || "baffle" });
          }
        }
        box(G.land, xa - 0.012, xb + 0.012, Y0, 0.055, z0, z1, M.trimDark, { name: "baffle-kick" });
        const cp = o.capProj || 0, ch = o.capH != null ? o.capH : 0.10, co = 0.035;
        const cx0 = cp > 0 ? xa - co : xa - co + cp;
        const cx1 = cp > 0 ? xb + co + cp : xb + co;
        box(G.land, cx0, cx1, h, h + ch, z0 - co, z1 + co, M.granite, { cast: true, name: "baffle-cap" });
      };
      // x-running baffle wall: z ∈ [z0, z1], x ∈ [x0, x1] (slits along x, coping projection along ±z)
      const wallRunX = (z0, z1, x0, x1, h, mat, o = {}) => {
        const Y0 = -0.05;
        const slits = (o.slits || []).slice().sort((a, b) => a[0] - b[0]);
        const slot = o.slot || null, endPad = o.slotEnd != null ? o.slotEnd : 1.0;
        const segs = []; let cur = x0;
        for (const [s0, s1] of slits) { if (s0 > cur + 0.05) segs.push([cur, s0]); cur = Math.max(cur, s1); }
        if (cur < x1 - 0.05) segs.push([cur, x1]);
        for (const [a, b] of segs) {
          if (slot && (b - a) > 2 * endPad + 0.5) {
            box(G.land, a, b, Y0, slot[0], z0, z1, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, a, b, slot[1], h, z0, z1, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, a, a + endPad, slot[0], slot[1], z0, z1, mat, { cast: true, recv: true, name: o.name || "baffle" });
            box(G.land, b - endPad, b, slot[0], slot[1], z0, z1, mat, { cast: true, recv: true, name: o.name || "baffle" });
          } else {
            box(G.land, a, b, Y0, h, z0, z1, mat, { cast: true, recv: true, name: o.name || "baffle" });
          }
        }
        box(G.land, x0, x1, Y0, 0.055, z0 - 0.012, z1 + 0.012, M.trimDark, { name: "baffle-kick" });
        const cp = o.capProj || 0, ch = o.capH != null ? o.capH : 0.10, co = 0.035;
        const cz0 = cp > 0 ? z0 - co : z0 - co + cp;
        const cz1 = cp > 0 ? z1 + co + cp : z1 + co;
        box(G.land, x0 - co, x1 + co, h, h + ch, cz0, cz1, M.granite, { cast: true, name: "baffle-cap" });
      };

      // ---- LAYER 1 · inner court baffles — board-formed concrete, top 2.54 m, eye-level slot + slits
      wallRunZ(-8.80, -8.20, -8.20, 24.60, 2.54, matConc, { slot: [1.56, 1.80], slotEnd: 1.35, slits: [[-3.06, -2.80], [13.90, 14.16]], capProj: 0.42, capH: 0.12, name: "baffle-l1" });
      wallRunZ(8.20, 8.80, 1.00, 23.80, 2.54, matConc, { slot: [1.56, 1.80], slotEnd: 1.35, slits: [[8.20, 8.46], [18.60, 18.86]], capProj: -0.42, capH: 0.12, name: "baffle-l1" });
      wallRunZ(8.20, 8.80, -7.80, -6.10, 2.54, matConc, { capProj: -0.42, capH: 0.12, name: "baffle-l1" });

      // ---- LAYER 2 · middle baffles — limestone, top 3.52 m, upper slot + slits
      wallRunZ(-12.20, -11.60, -8.80, 27.40, 3.52, matStone, { slot: [2.34, 2.62], slotEnd: 1.7, slits: [[-1.40, -1.08], [19.30, 19.62]], capProj: 0.55, capH: 0.12, name: "baffle-l2" });
      wallRunZ(11.60, 12.20, 1.80, 26.60, 3.52, matStone, { slot: [2.34, 2.62], slotEnd: 1.7, slits: [[6.40, 6.72], [16.80, 17.12]], capProj: -0.55, capH: 0.12, name: "baffle-l2" });

      // ---- LAYER 3 · outer baffle — limestone, top 6.30 m, a band of sky carried over long horizontal slots
      wallRunZ(-19.60, -19.00, -12.00, 31.00, 6.30, matStone, { slot: [5.26, 5.66], slotEnd: 2.1, slits: [[-5.20, -4.80], [15.20, 15.60], [25.60, 26.00]], capProj: 0.24, capH: 0.12, name: "baffle-l3" });
      wallRunZ(19.00, 19.60, 1.20, 31.00, 6.30, matStone, { slot: [5.26, 5.66], slotEnd: 2.1, slits: [[9.40, 9.80], [24.20, 24.60]], capProj: -0.24, capH: 0.12, name: "baffle-l3" });
      wallRunZ(19.00, 19.60, -11.00, -6.20, 6.30, matStone, { slits: [[-8.80, -8.40]], capProj: -0.24, capH: 0.12, name: "baffle-l3" });

      // ---- transverse screens framing the axis between the court and the gate (with links out to layer 2)
      wallRunX(24.60, 25.10, -11.60, -8.80, 2.30, matConc, { capProj: -0.20, name: "baffle-link" });                  // west link L1 → L2
      wallRunX(24.60, 25.10, -8.80, -2.60, 3.30, matConc, { slot: [2.10, 2.40], slotEnd: 0.85, slits: [[-5.90, -5.62]], capProj: -0.30, capH: 0.12, name: "baffle-screen" });
      wallRunX(23.40, 23.90, 8.80, 11.60, 2.30, matConc, { capProj: -0.20, name: "baffle-link" });                   // east link L1 → L2
      wallRunX(23.40, 23.90, 2.60, 8.80, 3.30, matConc, { slot: [2.10, 2.40], slotEnd: 0.85, slits: [[5.10, 5.38]], capProj: -0.30, capH: 0.12, name: "baffle-screen" });
      // links L2 → L3 (staggered)
      wallRunX(27.40, 27.85, -19.00, -12.20, 2.90, matConc, { capProj: -0.20, name: "baffle-link" });
      wallRunX(26.60, 27.05, 12.20, 19.00, 2.90, matConc, { capProj: -0.20, name: "baffle-link" });

      // ---- free-standing shadow blades standing in the gaps between layer 1 and layer 2
      wallRunZ(-9.95, -9.65, 7.20, 12.60, 2.25, matConc, { capProj: 0.0, name: "baffle-blade" });
      wallRunZ(-10.32, -10.00, 17.80, 22.40, 2.70, matConc, { capProj: 0.0, name: "baffle-blade" });
      wallRunZ(9.65, 9.95, 11.00, 16.60, 2.25, matConc, { capProj: 0.0, name: "baffle-blade" });
      wallRunZ(10.10, 10.42, 19.40, 22.60, 2.70, matConc, { capProj: 0.0, name: "baffle-blade" });

      // ---- the approach: two flanking pairs along the path, closed by a terminal wall with one vertical slit on the axis
      wallRunZ(-4.30, -3.90, 31.40, 44.80, 2.15, matStone, { slot: [1.42, 1.64], slotEnd: 1.3, slits: [[37.40, 37.70]], capProj: 0.25, name: "baffle-path" });
      wallRunZ(3.90, 4.30, 31.80, 45.20, 2.15, matStone, { slot: [1.42, 1.64], slotEnd: 1.3, slits: [[35.20, 35.50]], capProj: -0.25, name: "baffle-path" });
      wallRunZ(-7.70, -7.20, 32.80, 45.60, 3.05, matConc, { slot: [2.05, 2.33], slotEnd: 1.5, slits: [[39.00, 39.30]], capProj: 0.35, name: "baffle-path" });
      wallRunZ(7.20, 7.70, 33.20, 45.60, 3.05, matConc, { slot: [2.05, 2.33], slotEnd: 1.5, slits: [[36.80, 37.10]], capProj: -0.35, name: "baffle-path" });
      wallRunX(45.60, 46.10, -8.60, -0.42, 4.20, matConc, { slot: [2.95, 3.25], slotEnd: 1.2, slits: [[-4.40, -4.10]], capProj: -0.45, capH: 0.12, name: "baffle-terminal" });
      wallRunX(45.60, 46.10, 0.42, 8.60, 4.20, matConc, { slot: [2.95, 3.25], slotEnd: 1.2, slits: [[3.60, 3.90]], capProj: -0.45, capH: 0.12, name: "baffle-terminal" });
      // dark bronze reveals lining the axial slit of the terminal wall
      for (const sx of [-1, 1]) {
        box(G.land, sx * 0.42 - 0.02, sx * 0.42 + 0.02, -0.05, 4.20, 45.58, 45.63, M.trimDark, { name: "baffle-terminal-reveal" });
        box(G.land, sx * 0.42 - 0.02, sx * 0.42 + 0.02, -0.05, 4.20, 46.07, 46.12, M.trimDark, { name: "baffle-terminal-reveal" });
      }
    }
    // ---- layered ridge silhouettes (curtain rings around the whole museum site)
    {
      const ridge = (radius, base, amp, seed, color, cx, cz) => {
        const N = 96, verts = [], idx = [];
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2;
          let h = base + amp * (0.55 * Math.sin(a * 3 + seed) + 0.27 * Math.sin(a * 7 + seed * 2.3) + 0.16 * Math.sin(a * 13 + seed * 4.1) + 0.09 * Math.sin(a * 23 + seed * 1.7));
          h = Math.max(base * 0.45, h);
          const x = cx + Math.cos(a) * radius, z = cz + Math.sin(a) * radius;
          verts.push(x, -2.0, z, x, h, z);
          if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
        g.setIndex(idx);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true, toneMapped: false }));
        m.name = "land-ridge"; m.frustumCulled = false;
        G.land.add(m);
      };
      ridge(70, 4.5, 7.5, 1.3, 0x59665f, 8, 16);     // near ridge — darker, wooded
      ridge(96, 7.0, 11.0, 2.6, 0x87959a, 8, 16);    // middle ridge
      ridge(126, 10.0, 15.0, 4.4, 0xb4c0c9, 8, 16);  // far ridge — dissolving into the haze
    }
  }

  /* ======================================================================
     6b. WING II — 《위임된 의식 / Delegated Consciousness》 23 works
     ----------------------------------------------------------------
     Past the opened east portal (x 4.2, z −3.6…−1.8):
       threshold vestibule  x 4.2…7.2   z −4.5…−0.9  h 4.2   basalt floor, series text
       servant block       x 7.2…8.1   (0.90)  portal 1.8 × 3.0
       Room I   cc-01…07   x 8.1…14.4  z −5.1…−0.3  h 4.8   4 + 3 niches + seat alcove
       servant block       x 14.4…15.3 (0.90)  portal 2.4 × 3.4
       Room II  cc-08…15   x 15.3…20.1              h 5.0   square; 3 + 3 niches + central monolith
       servant block       x 20.1…20.82 (0.72) portal 1.8 × 3.0
       Room III cc-16…23   x 20.82…27.12            h 4.6   4 + 4 niches → closed Wing III portal
     Every room: deep concrete beams (0.30 × 0.60) on the 1.5 m module, a linear
     skylight slot (0.6 m) between the end beams, three suspended aluminium
     reflector fins below them; travertine niche linings 1.2 × 1.5 m (y 0.90–2.40)
     inside bronze 25 mm frames, bronze backplate behind every work.
     ====================================================================== */
  const W2 = {
    zN: -5.1, zS: -0.3, zC: -2.7, zOutN: -5.7, zOutS: 0.3,
    base: 0.03, gap: 0.035, slab: 0.30, edge: 0.025,
    vest: { x0: 4.2, x1: 7.2, z0: -4.5, z1: -0.9, h: 4.2 },
    cw1: { x0: 7.2, x1: 8.1 },
    r1: { x0: 8.1, x1: 14.4, h: 4.8 },
    cw2: { x0: 14.4, x1: 15.3 },
    r2: { x0: 15.3, x1: 20.1, h: 5.0 },
    cw3: { x0: 20.1, x1: 20.82 },
    r3: { x0: 20.82, x1: 27.12, h: 4.6 },
    e: { x0: 27.12, x1: 27.72 },
  };
  const NC = { w: 1.2, h: 1.5, y0: 0.90, y1: 2.40, cy: 1.65, d: 0.22, lin: 0.02, edge: 0.015, bp: 0.014, art: 0.004, frame: 0.025, proud: 0.022 };
  const W2_ROOMS = [
    { id: "r1", zone: "room1", r: W2.r1, bays: [9.0, 10.5, 12.0, 13.5], north: ["cc-01", "cc-02", "cc-03", "cc-04"], south: ["cc-05", "cc-06", "cc-07", null] },
    { id: "r2", zone: "room2", r: W2.r2, bays: [16.2, 17.7, 19.2], north: ["cc-08", "cc-09", "cc-10"], south: ["cc-11", "cc-12", "cc-13"] },
    { id: "r3", zone: "room3", r: W2.r3, bays: [21.72, 23.22, 24.72, 26.22], north: ["cc-16", "cc-17", "cc-18", "cc-19"], south: ["cc-20", "cc-21", "cc-22", "cc-23"] },
  ];
  const W2_MODEL = {};

  const w2TrimZ = (x0, x1, zf, sign, y0, y1, depth, d, mat) => {
    const zb = zf - sign * depth;
    return box(G.lining, x0, x1, y0, y1, Math.min(zb, zb - sign * d), Math.max(zb, zb - sign * d), mat, { name: "w2-trim" });
  };
  const w2TrimX = (z0, z1, xf, sign, y0, y1, depth, d, mat) => {
    const xb = xf - sign * depth;
    return box(G.lining, Math.min(xb, xb - sign * d), Math.max(xb, xb - sign * d), y0, y1, z0, z1, mat, { name: "w2-trim" });
  };

  function viewDistFor(wk) {
    const l = Math.max(wk.w, wk.h);
    if (l >= 0.50) return 1.30;
    if (l >= 0.32) return 1.05;
    if (l >= 0.24) return 0.90;
    return 0.85;
  }

  function addArt(wk, pos, yaw, emissive = 0.10) {
    const im = images[wk.id];
    if (!im) return null;
    const tex = new THREE.Texture(im);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (wk.crop) {
      // UV window [u0, v0, du, dv] — v from the bottom (Texture flipY = true).
      // field-void: the live image is the installation photo of the pair; one panel is shown.
      tex.repeat.set(wk.crop[2], wk.crop[3]);
      tex.offset.set(wk.crop[0], wk.crop[1]);
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.66, metalness: 0.0, envMapIntensity: 0.32,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive, color: 0xffffff,
    });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(wk.w, wk.h), mat);
    art.position.set(pos[0], pos[1], pos[2]);
    art.rotation.y = yaw;
    art.name = "work-" + wk.id;
    G.props.add(art);
    return art;
  }

  function addLabel(wk, cx, cy, z, yaw) {
    const tex = makeLabelTextureCC(wk, TOTAL);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.17), new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0.92, toneMapped: true, color: 0xd9d5cc,
    }));
    m.position.set(cx, cy, z);
    m.rotation.y = yaw;
    m.renderOrder = 3;
    m.name = "w2-label";
    G.props.add(m);
    return m;
  }

  function registerModel(wk, pos, yaw, dist, stand, zone) {
    const pitch = Math.atan((NC.cy - EYE) / dist);
    W2_MODEL[wk.id] = { pos: pos.slice(), yaw, dist, stand: stand.slice(), pitch, zone };
    VIEWS[wk.id] = { pos: [stand[0], EYE, stand[1]], yaw, pitch };
  }

  /* ---- one niche: travertine lining, bronze frame, backplate, art, label, wash ---- */
  function buildNiche(room, wall, cx, id) {
    const wk = WORKS.find((w) => w.id === id);
    if (!wk) return;
    const sign = wall === "N" ? 1 : -1;
    const zf = wall === "N" ? W2.zN : W2.zS;
    const fz = (d) => zf + sign * d;
    const rotY = wall === "N" ? 0 : PI;
    const x0 = cx - NC.w / 2, x1 = cx + NC.w / 2;
    const y0 = NC.y0, y1 = NC.y1, cy = NC.cy;
    const mk = (px0, px1, py0, py1, d0, d1, mat, o = {}) => box(G.props, px0, px1, py0, py1, Math.min(fz(d0), fz(d1)), Math.max(fz(d0), fz(d1)), mat, o);
    // travertine lining (back plate + reveals, front edge 15 mm inside the wall plane)
    const dBack = -NC.d, dLin = -(NC.d - NC.lin), dEdge = -NC.edge;
    mk(x0, x1, y0, y1, dBack, dLin, M.travertine, { recv: true, cast: true, name: "w2-niche-back" });
    mk(x0, x0 + NC.lin, y0, y1, dLin, dEdge, M.travertine, { recv: true, name: "w2-niche-side" });
    mk(x1 - NC.lin, x1, y0, y1, dLin, dEdge, M.travertine, { recv: true, name: "w2-niche-side" });
    mk(x0 + NC.lin, x1 - NC.lin, y0, y0 + NC.lin, dLin, dEdge, M.travertine, { recv: true, name: "w2-niche-sill" });
    mk(x0 + NC.lin, x1 - NC.lin, y1 - NC.lin, y1, dLin, dEdge, M.travertine, { recv: true, name: "w2-niche-head" });
    // bronze frame around the opening, 25 mm band, 22 mm proud of the concrete face
    const fw = NC.frame;
    mk(x0, x0 + fw, y0, y1, 0, NC.proud, M.bronzeFrame, { cast: true, name: "w2-niche-frame" });
    mk(x1 - fw, x1, y0, y1, 0, NC.proud, M.bronzeFrame, { cast: true, name: "w2-niche-frame" });
    mk(x0 + fw, x1 - fw, y0, y0 + fw, 0, NC.proud, M.bronzeFrame, { cast: true, name: "w2-niche-frame" });
    mk(x0 + fw, x1 - fw, y1 - fw, y1, 0, NC.proud, M.bronzeFrame, { cast: true, name: "w2-niche-frame" });
    // recessed linear wash under the travertine head
    mk(cx - 0.50, cx + 0.50, y1 - NC.lin - 0.008, y1 - NC.lin, -0.08, -0.015, M.warmWash, { name: "w2-niche-light" });
    // additive wash behind the backplate (soft pool on the travertine border)
    planeXY(G.decal, x0 + NC.lin, x1 - NC.lin, y0 + NC.lin, y1 - NC.lin, fz(dLin + 0.002), glowRectMaterial(0xffedcf, 0.13, 0.40, 0.34, 1.5), { rotY, order: 2, name: "decal-w2-niche" });
    // bronze backplate, tailored to the work (+70 mm all round)
    const bw = wk.w + 0.14, bh = wk.h + 0.14;
    mk(cx - bw / 2, cx + bw / 2, cy - bh / 2, cy + bh / 2, dLin, dLin + NC.bp, M.bronzeFrame, { cast: true, name: "w2-backplate" });
    // the work — actual size from the data (1 cm = 0.01 m; unrecorded at archive scale)
    const dArt = dLin + NC.bp + NC.art;
    const artPos = [cx, cy, fz(dArt)];
    addArt(wk, artPos, rotY);
    // label on the concrete 0.60 m above the floor
    addLabel(wk, cx, 0.60, fz(0.009), rotY);
    // model
    const dist = viewDistFor(wk);
    registerModel(wk, artPos, rotY, dist, [cx, artPos[2] + sign * dist], room.zone);
  }

  /* ---- a room wall with hole list (niche bays, optional seat alcove) ---- */
  function buildRoomWalls(room) {
    const { x0, x1, h } = room.r;
    const yb = W2.base, yt = h - W2.gap;
    const conO = { cast: true, recv: true, name: "w2-wall" };
    const holesN = [], holesS = [];
    const ab = (i) => ({ a0: room.bays[i] - NC.w / 2, a1: room.bays[i] + NC.w / 2 });
    room.north.forEach((id, i) => { if (id) holesN.push({ ...ab(i), b0: NC.y0, b1: NC.y1 }); });
    room.south.forEach((id, i) => {
      if (id) holesS.push({ ...ab(i), b0: NC.y0, b1: NC.y1 });
      else holesS.push({ ...ab(i), b0: -0.5, b1: NC.y1 });           // seat alcove (full height)
    });
    const xa = x0 + W2.edge, xb = x1 - W2.edge;
    // corner trim columns (25 mm), dark, full height
    box(G.lining, x0, xa, 0, h, W2.zOutN, W2.zN, M.trim, { name: "w2-corner" });
    box(G.lining, xb, x1, 0, h, W2.zOutN, W2.zN, M.trim, { name: "w2-corner" });
    box(G.lining, x0, xa, 0, h, W2.zS, W2.zOutS, M.trim, { name: "w2-corner" });
    box(G.lining, xb, x1, 0, h, W2.zS, W2.zOutS, M.trim, { name: "w2-corner" });

    // ---------- NORTH WALL ----------
    box(G.shell, xa, xb, yb, yt, W2.zOutN, W2.zN - NC.d, M.concrete, conO);
    slabXY(G.shell, xa, xb, yb, yt, W2.zN - NC.d, W2.zN, holesN, M.concrete, conO);
    box(G.lining, xa, xb, -0.3, yb, W2.zOutN, W2.zN - 0.024, M.trim, { name: "w2-kick" });
    w2TrimZ(xa + 0.003, xb - 0.003, W2.zN, 1, h - 0.045, h + 0.004, 0.022, 0.04, M.trimDark);

    // ---------- SOUTH WALL ----------
    const alc = room.south.findIndex((id) => !id);
    if (alc >= 0) {
      const a = ab(alc);
      // back slab split: the alcove digs 0.45 m into the wall (0.22 + 0.23), 0.15 m left behind it
      slabXY(G.shell, xa, xb, yb, yt, W2.zS + NC.d, W2.zS + 0.45, [{ a0: a.a0, a1: a.a1, b0: -0.6, b1: NC.y1 }], M.concrete, conO);
      box(G.shell, xa, xb, yb, yt, W2.zS + 0.45, W2.zOutS, M.concrete, conO);
      // alcove travertine lining + seat block + dark plinth
      box(G.props, a.a0, a.a1, yb, NC.y1, W2.zS + 0.43, W2.zS + 0.45, M.travertine, { recv: true, cast: true, name: "w2-alcove-back" });
      box(G.props, a.a0, a.a0 + NC.lin, yb, NC.y1, W2.zS + 0.015, W2.zS + 0.43, M.travertine, { recv: true, name: "w2-alcove-side" });
      box(G.props, a.a1 - NC.lin, a.a1, yb, NC.y1, W2.zS + 0.015, W2.zS + 0.43, M.travertine, { recv: true, name: "w2-alcove-side" });
      box(G.props, a.a0 + NC.lin, a.a1 - NC.lin, NC.y1 - NC.lin, NC.y1, W2.zS + 0.015, W2.zS + 0.43, M.travertine, { recv: true, name: "w2-alcove-head" });
      // seat slab (top 0.44 m — the bench height of Wing I) and floating dark plinth below it
      box(G.props, a.a0 + NC.lin, a.a1 - NC.lin, 0.30, 0.44, W2.zS + 0.006, W2.zS + 0.43, M.travertine, { recv: true, cast: true, name: "w2-alcove-seat" });
      box(G.lining, a.a0 + 0.03, a.a1 - 0.03, -0.3, 0.30, W2.zS + 0.03, W2.zS + 0.42, M.trim, { name: "w2-alcove-plinth" });
      // bronze frame: two uprights + head (the seat closes the bottom)
      box(G.props, a.a0, a.a0 + NC.frame, 0.44, NC.y1, W2.zS - NC.proud, W2.zS, M.bronzeFrame, { cast: true, name: "w2-alcove-frame" });
      box(G.props, a.a1 - NC.frame, a.a1, 0.44, NC.y1, W2.zS - NC.proud, W2.zS, M.bronzeFrame, { cast: true, name: "w2-alcove-frame" });
      box(G.props, a.a0 + NC.frame, a.a1 - NC.frame, NC.y1 - NC.frame, NC.y1, W2.zS - NC.proud, W2.zS, M.bronzeFrame, { cast: true, name: "w2-alcove-frame" });
      // front layer with the bay open, and the kick split around the bay
      slabXY(G.shell, xa, xb, yb, yt, W2.zS, W2.zS + NC.d, holesS, M.concrete, conO);
      box(G.lining, xa, a.a0, 0.0, yb, W2.zS + 0.024, W2.zOutS, M.trim, { name: "w2-kick" });
      box(G.lining, a.a1, xb, 0.0, yb, W2.zS + 0.024, W2.zOutS, M.trim, { name: "w2-kick" });
    } else {
      box(G.shell, xa, xb, yb, yt, W2.zS + NC.d, W2.zOutS, M.concrete, conO);
      slabXY(G.shell, xa, xb, yb, yt, W2.zS, W2.zS + NC.d, holesS, M.concrete, conO);
      box(G.lining, xa, xb, -0.3, yb, W2.zS + 0.024, W2.zOutS, M.trim, { name: "w2-kick" });
    }
    w2TrimZ(xa + 0.003, xb - 0.003, W2.zS, -1, h - 0.045, h + 0.004, 0.022, 0.04, M.trimDark);
  }

  /* ---- cross blocks (servant) with portal openings, bronze linings and face trims ---- */
  function portalBlock(b) {
    const conO = { cast: true, recv: true, name: "w2-block" };
    const hole = { a0: b.a0, a1: b.a1, b0: -0.6, b1: b.top0 };
    slabZY(G.shell, b.x0, b.x1, W2.base, b.top, W2.zOutN, W2.zOutS, [hole], M.concrete, conO);
    // bronze lining of the deep reveal (30 mm) — two jambs + lintel
    box(G.frame, b.x0, b.x1, 0.0, b.top0, b.a0, b.a0 + 0.03, M.bronze, { name: "w2-reveal" });
    box(G.frame, b.x0, b.x1, 0.0, b.top0, b.a1 - 0.03, b.a1, M.bronze, { name: "w2-reveal" });
    box(G.frame, b.x0, b.x1, b.top0 - 0.03, b.top0, b.a0 + 0.03, b.a1 - 0.03, M.bronze, { name: "w2-reveal" });
    // trims on each room-facing side
    for (const f of b.faces || []) {
      w2TrimX(f.z0 + W2.edge, b.a0 - 0.003, f.xf, f.sign, 0.0, 0.036, 0.024, 0.02, M.trim);
      w2TrimX(b.a1 + 0.003, f.z1 - W2.edge, f.xf, f.sign, 0.0, 0.036, 0.024, 0.02, M.trim);
      w2TrimX(f.z0 + W2.edge + 0.003, f.z1 - W2.edge - 0.003, f.xf, f.sign, f.h - 0.045, f.h + 0.004, 0.022, 0.04, M.trimDark);
    }
  }

  /* ---- ceiling: slab with slot, deep beams, well, suspended reflector fins ---- */
  function buildW2Ceiling(room) {
    const { x0, x1, h } = room.r;
    const centers = [x0 + 0.15];
    for (let i = 0; i < room.bays.length - 1; i++) centers.push((room.bays[i] + room.bays[i + 1]) / 2);
    centers.push(x1 - 0.15);
    const SKY = { x0: centers[0] + 0.15, x1: centers[centers.length - 1] - 0.15, z0: W2.zC - 0.30, z1: W2.zC + 0.30 };
    slabXZ(G.shell, x0, x1, h, h + W2.slab, W2.zOutN, W2.zOutS, [SKY], M.concrete, { recv: true, cast: true, name: "w2-ceiling" });
    for (const c of centers) box(G.shell, c - 0.15, c + 0.15, h - 0.60, h, W2.zN, W2.zS, M.concrete, { recv: true, cast: true, name: "w2-beam" });
    // skylight well (1.4 m) + glowing soffit + roof cap
    const wh = 1.4, wl = 0.07;
    box(G.shell, SKY.x0, SKY.x1, h, h + wh, SKY.z0, SKY.z0 + wl, M.white, { cast: true });
    box(G.shell, SKY.x0, SKY.x1, h, h + wh, SKY.z1 - wl, SKY.z1, M.white, { cast: true });
    box(G.shell, SKY.x0, SKY.x0 + wl, h, h + wh, SKY.z0 + wl, SKY.z1 - wl, M.white, { cast: true });
    box(G.shell, SKY.x1 - wl, SKY.x1, h, h + wh, SKY.z0 + wl, SKY.z1 - wl, M.white, { cast: true });
    planeH(G.shell, SKY.x0 + wl, SKY.x1 - wl, SKY.z0 + wl, SKY.z1 - wl, h + wh - 0.02, M.emissiveWhiteDS, { name: "w2-skyglow" }).castShadow = true;
    box(G.shell, SKY.x0, SKY.x1, h + wh, h + wh + 0.05, SKY.z0, SKY.z1, M.white, { cast: true });
    // suspended linear reflector fins below the beams (three blades along the slot)
    const finZ = [W2.zC - 0.15, W2.zC, W2.zC + 0.15];
    const finY1 = h - 0.60 - 0.06, finY0 = finY1 - 0.42;
    const finX0 = centers[0], finX1 = centers[centers.length - 1];
    for (const fz of finZ) box(G.frame, finX0, finX1, finY0, finY1, fz - 0.014, fz + 0.014, M.reflector, { cast: true, name: "w2-reflector" });
    const rods = [];
    for (const c of centers) for (const fz of finZ) rods.push([c - 0.008, c + 0.008, finY1, h - 0.60, fz - 0.008, fz + 0.008]);
    instances(G.frame, M.steelFlat, rods, { name: "w2-reflector-rods" });
    // additive glow: slot mouth on the ceiling + light pools on the floor under each coffer
    planeH(G.decal, SKY.x0, SKY.x1, W2.zC - 0.58, W2.zC + 0.58, h - 0.003, glowRectMaterial(0xfff2e2, 0.15, 0.26, 0.42, 1.5), { name: "decal-w2-slot" });
    for (const bx of room.bays) {
      planeH(G.decal, bx - 0.50, bx + 0.50, W2.zC - 0.55, W2.zC + 0.55, 0.0075, glowRectMaterial(0xfff1dd, 0.05, 0.42, 0.40, 1.6), { up: true, order: 2, name: "decal-w2-pool" });
    }
    // floor axial bronze inlay (4 mm proud), continuous from the threshold to the Wing III door
    box(G.floor, x0 + 0.002, x1 - 0.002, -0.01, 0.004, W2.zC - 0.0125, W2.zC + 0.0125, M.bronzeFrame, { name: "w2-axis-line" });
  }

  /* ======================================================================
     6b-1. THRESHOLD VESTIBULE — dark concrete, basalt floor, vertical light slot,
           《위임된 의식》 series text on the north wall
     ====================================================================== */
  {
    const V = W2.vest;
    box(G.floor, V.x0, V.x1, -0.3, 0, V.z0, V.z1, M.basalt, { recv: true, name: "w2-floor" });
    const yb = W2.base, yt = V.h - W2.gap;
    const conO = { cast: true, recv: true, name: "w2-vest-wall" };
    // north wall (z −5.1…−4.5) and south wall (z −0.9…−0.3), 25 mm corner clearances
    box(G.shell, V.x0 + W2.edge, V.x1 - W2.edge, yb, yt, V.z0 - 0.6, V.z0, M.concrete, conO);
    box(G.shell, V.x0 + W2.edge, V.x1 - W2.edge, yb, yt, V.z1, V.z1 + 0.6, M.concrete, conO);
    // corner trim columns (25 mm), dark
    box(G.lining, V.x0, V.x0 + W2.edge, 0, V.h, V.z0 - 0.6, V.z0, M.trim, { name: "w2-corner" });
    box(G.lining, V.x1 - W2.edge, V.x1, 0, V.h, V.z0 - 0.6, V.z0, M.trim, { name: "w2-corner" });
    box(G.lining, V.x0, V.x0 + W2.edge, 0, V.h, V.z1, V.z1 + 0.6, M.trim, { name: "w2-corner" });
    box(G.lining, V.x1 - W2.edge, V.x1, 0, V.h, V.z1, V.z1 + 0.6, M.trim, { name: "w2-corner" });
    // base kicks + head trims
    box(G.lining, V.x0 + W2.edge, V.x1 - W2.edge, -0.3, yb, V.z0 - 0.6, V.z0 - 0.024, M.trim, { name: "w2-kick" });
    box(G.lining, V.x0 + W2.edge, V.x1 - W2.edge, -0.3, yb, V.z1 + 0.024, V.z1 + 0.6, M.trim, { name: "w2-kick" });
    w2TrimZ(V.x0 + W2.edge + 0.003, V.x1 - W2.edge - 0.003, V.z0, 1, V.h - 0.045, V.h + 0.004, 0.022, 0.04, M.trimDark);
    w2TrimZ(V.x0 + W2.edge + 0.003, V.x1 - W2.edge - 0.003, V.z1, -1, V.h - 0.045, V.h + 0.004, 0.022, 0.04, M.trimDark);
    // ceiling slab with a single linear slot down the axis, and its well
    const SKYV = { x0: 4.8, x1: 6.6, z0: W2.zC - 0.225, z1: W2.zC + 0.225 };
    slabXZ(G.shell, V.x0, V.x1, V.h, V.h + W2.slab, V.z0 - 0.6, V.z1 + 0.6, [SKYV], M.concrete, { recv: true, cast: true, name: "w2-vest-ceiling" });
    const whv = 1.4, wl = 0.06;
    box(G.shell, SKYV.x0, SKYV.x1, V.h, V.h + whv, SKYV.z0, SKYV.z0 + wl, M.white, { cast: true });
    box(G.shell, SKYV.x0, SKYV.x1, V.h, V.h + whv, SKYV.z1 - wl, SKYV.z1, M.white, { cast: true });
    box(G.shell, SKYV.x0, SKYV.x0 + wl, V.h, V.h + whv, SKYV.z0 + wl, SKYV.z1 - wl, M.white, { cast: true });
    box(G.shell, SKYV.x1 - wl, SKYV.x1, V.h, V.h + whv, SKYV.z0 + wl, SKYV.z1 - wl, M.white, { cast: true });
    planeH(G.shell, SKYV.x0 + wl, SKYV.x1 - wl, SKYV.z0 + wl, SKYV.z1 - wl, V.h + whv - 0.02, M.emissiveWhiteDS, { name: "w2-vest-skyglow" }).castShadow = true;
    box(G.shell, SKYV.x0, SKYV.x1, V.h + whv, V.h + whv + 0.05, SKYV.z0, SKYV.z1, M.white, { cast: true });
    // bright floor pool below the slot (additive)
    planeH(G.decal, SKYV.x0 - 0.1, SKYV.x1 + 0.1, W2.zC - 0.42, W2.zC + 0.42, 0.0075, glowRectMaterial(0xf8f5ee, 0.18, 0.34, 0.40, 1.4), { up: true, order: 2, name: "decal-w2-vest-pool" });
    // series wall text《위임된 의식》 — Korean and English verbatim (1.9 × 2.375 m)
    const wt = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.375), new THREE.MeshBasicMaterial({
      map: makeSeriesWallTextTexture(SERIES.cc), transparent: true, depthWrite: false, opacity: 0.96, toneMapped: true, color: 0xe4e0d7,
    }));
    wt.position.set(5.70, 2.10, V.z0 + 0.014);
    wt.renderOrder = 3;
    wt.name = "w2-walltext";
    G.props.add(wt);
    // bronze threshold strip at the mouth of the vestibule (x 4.2) and axis inlay
    box(G.floor, V.x0 + 0.002, V.x1 - 0.002, -0.01, 0.004, W2.zC - 0.0125, W2.zC + 0.0125, M.bronzeFrame, { name: "w2-axis-line" });
  }

  /* ======================================================================
     6b-2. ROOMS I–III — walls, niches, ceilings, floors
     ====================================================================== */
  for (const room of W2_ROOMS) {
    const { x0, x1, h } = room.r;
    buildRoomWalls(room);
    buildW2Ceiling(room);
    box(G.floor, x0, x1, -0.3, 0, W2.zN, W2.zS, M.travFloor, { recv: true, name: "w2-floor" });
    // niches
    room.north.forEach((id, i) => { if (id) buildNiche(room, "N", room.bays[i], id); });
    room.south.forEach((id, i) => { if (id) buildNiche(room, "S", room.bays[i], id); });
  }

  /* ======================================================================
     6b-3. SERVANT BLOCKS, PORTAL FLOORS, ROOM PLATES, WING III DOOR
     ====================================================================== */
  // cw1: vestibule → Room I (0.90 thick, portal 1.8 × 3.0); bronze threshold floor
  portalBlock({ x0: W2.cw1.x0, x1: W2.cw1.x1, top: W2.r1.h - W2.gap, a0: -3.6, a1: -1.8, top0: 3.0,
    faces: [{ xf: W2.cw1.x0, sign: -1, z0: W2.vest.z0, z1: W2.vest.z1, h: W2.vest.h }, { xf: W2.cw1.x1, sign: 1, z0: W2.zN, z1: W2.zS, h: W2.r1.h }] });
  box(G.floor, W2.cw1.x0, W2.cw1.x1, -0.3, 0, -3.6, -1.8, M.travFloor, { recv: true, name: "w2-floor" });
  // cw2: Room I → Room II (0.90 thick, portal 2.4 × 3.4)
  portalBlock({ x0: W2.cw2.x0, x1: W2.cw2.x1, top: W2.r2.h - W2.gap, a0: -3.9, a1: -1.5, top0: 3.4,
    faces: [{ xf: W2.cw2.x0, sign: -1, z0: W2.zN, z1: W2.zS, h: W2.r1.h }, { xf: W2.cw2.x1, sign: 1, z0: W2.zN, z1: W2.zS, h: W2.r2.h }] });
  box(G.floor, W2.cw2.x0, W2.cw2.x1, -0.3, 0, -3.9, -1.5, M.travFloor, { recv: true, name: "w2-floor" });
  // cw3: Room II → Room III (0.72 thick, portal 1.8 × 3.0)
  portalBlock({ x0: W2.cw3.x0, x1: W2.cw3.x1, top: W2.r2.h - W2.gap, a0: -3.6, a1: -1.8, top0: 3.0,
    faces: [{ xf: W2.cw3.x0, sign: -1, z0: W2.zN, z1: W2.zS, h: W2.r2.h }, { xf: W2.cw3.x1, sign: 1, z0: W2.zN, z1: W2.zS, h: W2.r3.h }] });
  box(G.floor, W2.cw3.x0, W2.cw3.x1, -0.3, 0, -3.6, -1.8, M.travFloor, { recv: true, name: "w2-floor" });
  // axis inlay through the portals
  for (const [ax0, ax1] of [[7.2, 8.1], [14.4, 15.3], [20.1, 20.82]]) {
    box(G.floor, ax0 + 0.002, ax1 - 0.002, -0.01, 0.004, W2.zC - 0.0125, W2.zC + 0.0125, M.bronzeFrame, { name: "w2-axis-line" });
  }
  // e block: Room III → OPENED Wing III portal (0.60 thick, opening 1.8 × 3.0, bronze reveal)
  portalBlock({ x0: W2.e.x0, x1: W2.e.x1, top: W2.r3.h - W2.gap, a0: -3.6, a1: -1.8, top0: 3.0,
    faces: [{ xf: W2.e.x0, sign: -1, z0: W2.zN, z1: W2.zS, h: W2.r3.h }] });
  box(G.floor, W2.e.x0, 27.72, -0.3, 0, -3.6, -1.8, M.travFloor, { recv: true, name: "w2-floor" });
  {
    // the closed bronze door and its seam are gone: the reveal runs straight into the
    // Wing III threshold. A 5 mm bronze strip marks where travertine meets gneiss.
    box(G.floor, 27.60, 27.72, 0.0, 0.005, -3.57, -1.83, M.bronzeDeep, { recv: true, name: "w3-threshold-strip" });
    // plate announcing the open wing《제3관 · 무수한 입자의 떨림》
    const p3 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshStandardMaterial({ map: makePortal3PlateTexture(SERIES.tp, SERIES.fv, SERIES.sil), roughness: 0.52, metalness: 0.35, envMapIntensity: 0.5 }));
    p3.position.set(W2.e.x0 - 0.0095, 1.52, -1.05);
    p3.rotation.y = -PI / 2;
    p3.name = "portal3-plate";
    G.props.add(p3);
  }
  // room plates beside the three deep portals (on the servant block faces, viewer's right)
  for (const [xf, zC, room] of [
    [W2.cw1.x1, -0.95, { eyebrow: "제1실  ·  ROOM I", ko: "시선의 이동", en: "Movement of the Gaze" }],
    [W2.cw2.x1, -0.95, { eyebrow: "제2실  ·  ROOM II", ko: "경계와 대칭", en: "Boundary and Symmetry" }],
    [W2.cw3.x1, -0.95, { eyebrow: "제3실  ·  ROOM III", ko: "비워짐과 채워짐", en: "Emptying and Filling" }],
  ]) {
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.169), new THREE.MeshStandardMaterial({ map: makeRoomPlateTexture(room), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }));
    rp.position.set(xf + 0.0095, 1.52, zC);
    rp.rotation.y = PI / 2;
    rp.name = "room-plate";
    G.props.add(rp);
  }

  /* ======================================================================
     6b-4. BENCH (Room I, on the axis) + CENTRAL MONOLITH (Room II)
     ====================================================================== */
  {
    // bench: travertine slab on two bronze blades + leather pad — 2.40 × 0.46 × 0.44, centred x 11.25, z −2.70
    const cx = 11.25, cz = -2.70;
    box(G.props, cx - 1.20, cx + 1.20, 0.36, 0.43, cz - 0.23, cz + 0.23, M.travertine, { cast: true, recv: true, name: "w2-bench-top" });
    box(G.props, cx - 1.16, cx + 1.16, 0.43, 0.452, cz - 0.165, cz + 0.165, M.leather, { cast: true, name: "w2-bench-pad" });
    box(G.props, cx - 0.86, cx + 0.86, 0.345, 0.36, cz - 0.19, cz + 0.19, M.steelFlat, { name: "w2-bench-frame" });
    box(G.props, cx - 0.925, cx - 0.875, 0.0, 0.345, cz - 0.20, cz + 0.20, M.bronzeFrame, { cast: true, name: "w2-bench-leg" });
    box(G.props, cx + 0.875, cx + 0.925, 0.0, 0.345, cz - 0.20, cz + 0.20, M.bronzeFrame, { cast: true, name: "w2-bench-leg" });
  }
  {
    // central travertine monolith — 1.20 × 0.36 × 3.60 m on a recessed bronze plinth, bronze cap
    const mx0 = 17.52, mx1 = 17.88, mz0 = -3.30, mz1 = -2.10;
    box(G.props, mx0 + 0.04, mx1 - 0.04, -0.0, 0.07, mz0 + 0.04, mz1 - 0.04, M.bronzeFrame, { cast: true, name: "w2-monolith-plinth" });
    box(G.props, mx0, mx1, 0.07, 3.67, mz0, mz1, M.travertine, { cast: true, recv: true, name: "w2-monolith" });
    box(G.props, mx0 - 0.008, mx1 + 0.008, 3.67, 3.695, mz0 - 0.008, mz1 + 0.008, M.bronzeFrame, { cast: true, name: "w2-monolith-cap" });
    // two works: cc-14 on the west face (greets you from the portal), cc-15 on the east face
    const faces = [
      { id: "cc-14", sign: -1, xf: mx0, yaw: -PI / 2 },
      { id: "cc-15", sign: 1, xf: mx1, yaw: PI / 2 },
    ];
    for (const f of faces) {
      const wk = WORKS.find((w) => w.id === f.id);
      if (!wk) continue;
      const cy = NC.cy, cz = W2.zC;
      const bw = wk.w + 0.14, bh = wk.h + 0.14;
      // backplate proud 14 mm; art 4 mm in front of it
      box(G.props, Math.min(f.xf, f.xf + f.sign * 0.014), Math.max(f.xf, f.xf + f.sign * 0.014), cy - bh / 2, cy + bh / 2, cz - bw / 2, cz + bw / 2, M.bronzeFrame, { cast: true, name: "w2-backplate" });
      const artX = f.xf + f.sign * 0.018;
      addArt(wk, [artX, cy, cz], f.yaw);
      // wash glow behind the backplate
      planeXY(G.decal, cz - bw / 2 - 0.20, cz + bw / 2 + 0.20, cy - bh / 2 - 0.22, cy + bh / 2 + 0.22, 0, glowRectMaterial(0xffedcf, 0.20, 0.36, 0.32, 1.5), { order: 2, name: "decal-w2-niche" });
      const gd = G.decal.children[G.decal.children.length - 1];
      gd.geometry.dispose();
      gd.geometry = new THREE.PlaneGeometry(0.78, 0.96);
      gd.position.set(f.xf + f.sign * 0.002, cy, cz);
      gd.rotation.y = f.yaw;
      // bronze label plaque on the monolith 0.60 m above the floor + pale label
      box(G.props, Math.min(f.xf, f.xf + f.sign * 0.015), Math.max(f.xf, f.xf + f.sign * 0.015), 0.515, 0.685, cz - 0.15, cz + 0.15, M.bronzePlate, { cast: true, name: "w2-label-plate" });
      addLabel(wk, f.xf + f.sign * 0.0175, 0.60, cz, f.yaw);
      // linear light bar at the top of the face, washing it downward
      const armX0 = Math.min(f.xf, f.xf + f.sign * 0.22), armX1 = Math.max(f.xf, f.xf + f.sign * 0.22);
      box(G.props, armX0, armX1, 3.30, 3.33, cz - 0.15, cz + 0.15, M.bronzeFrame, { cast: true, name: "w2-light-arm" });
      box(G.props, Math.min(f.xf, f.xf + f.sign * 0.20), Math.max(f.xf, f.xf + f.sign * 0.20), 3.292, 3.30, cz - 0.11, cz + 0.11, M.warmWash, { name: "w2-light-bar" });
      // model
      const dist = viewDistFor(wk);
      registerModel(wk, [artX, cy, cz], f.yaw, dist, [artX + f.sign * dist, cz], "room2");
    }
  }

  /* ======================================================================
     6c. WING III — 《무수한 입자의 떨림》 · 《장과 공》 · 《실루엣》 — 12 works
     ------------------------------------------------------------------------
     Past the opened Wing II → Wing III portal (e 27.12…27.72, 1.8 × 3.0):
       THRESHOLD CLEFT  x 27.72…30.00  z −3.90…−1.50  h 3.40   dark gneiss, axial light slit,
                        《무수한 입자의 떨림》 series text on the north wall
       HALL WEST WALL   x 30.00…30.60  opening z −3.90…−1.50 × 3.00 (bronze reveal)
       HALL OF MATTER   x 30.60…42.00  z −5.70…0.30  h 5.70
                        stacked gneiss walls to 5.28 m; the roof is lifted to 5.70 so a
                        0.42 m perimeter grazing light slot washes every wall. 16-course
                        stacked gneiss (0.15 m courses), bronze crown, corner beads, 30 mm
                        base shadow gap. garden (162 × 130 cm) on the east wall; six 50/30-ho
                        works on the north & south walls at 3.0 m bays; slate bench.
       PASSAGE          x 40.10…41.50  z 0.30…0.90  top 2.60   bronze-lined doorway
       ROOM OF SILENCE  x 38.10…43.50  z 0.90…6.10  h 4.10    charred timber walls,
                        slate floor & ceiling; 4 silhouettes on the west wall, field-void
                        (33.4 × 24.2 cm, UV-cropped) on a slate panel on the east wall.
       WING IV PORTAL   south wall z 6.10…6.70, opening x 39.60…42.00 × 3.00, closed
                        double bronze door at 0.45 m, 14 mm seam of light, 제4관 plate.
     ====================================================================== */
  const W3 = {
    zC: -2.70,
    base: 0.03,
    T:  { x0: 27.72, x1: 30.00, z0: -3.90, z1: -1.50, h: 3.40, top: 3.365 },
    HW: { x0: 30.00, x1: 30.60, z0: -3.90, z1: -1.50, top: 3.00 },
    H:  { x0: 30.60, x1: 43.20, z0: -5.70, z1: 0.30, h: 5.70, top: 5.28 },
    P:  { x0: 41.30, x1: 42.70, top: 2.60 },
    S:  { x0: 39.30, x1: 44.70, z0: 0.90, z1: 6.10, h: 4.10, top: 4.065 },
    P4: { x0: 40.80, x1: 43.20, top: 3.00, depth: 0.45 },
  };
  const W3_MODEL = {};
  const w3op = { cast: true, recv: true };
  const W3_WALL = {
    hallN:  { axis: "z", face: -5.70, into: 1,  yaw: 0 },
    hallS:  { axis: "z", face: 0.30,  into: -1, yaw: PI },
    hallE:  { axis: "x", face: 43.20, into: -1, yaw: -PI / 2 },
    hallW:  { axis: "x", face: 30.60, into: 1,  yaw: PI / 2 },
    silW:   { axis: "x", face: 39.30, into: 1,  yaw: PI / 2 },
    silE:   { axis: "x", face: 44.70, into: -1, yaw: -PI / 2 },
    panelE: { axis: "x", face: 44.670, into: -1, yaw: -PI / 2 },
  };
  const w3At = (wall, d) => (wall.into > 0 ? wall.face + d : wall.face - d);
  function w3Box(parent, wall, a0, a1, y0, y1, dA, dB, mat, o = {}) {
    const p0 = w3At(wall, dA), p1 = w3At(wall, dB);
    if (wall.axis === "z") return box(parent, a0, a1, y0, y1, Math.min(p0, p1), Math.max(p0, p1), mat, o);
    return box(parent, Math.min(p0, p1), Math.max(p0, p1), y0, y1, a0, a1, mat, o);
  }
  function w3Decal(wall, a0, a1, y0, y1, mat, d = 0.006, order = 2, name = "decal-w3") {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a1 - a0, y1 - y0), mat);
    const p = w3At(wall, d);
    if (wall.axis === "z") { m.position.set((a0 + a1) / 2, (y0 + y1) / 2, p); m.rotation.y = wall.into > 0 ? 0 : PI; }
    else { m.position.set(p, (y0 + y1) / 2, (a0 + a1) / 2); m.rotation.y = wall.into > 0 ? PI / 2 : -PI / 2; }
    m.renderOrder = order; m.name = name;
    G.decal.add(m);
    return m;
  }
  function viewDistForW3(wk) {
    const l = Math.max(wk.w, wk.h);
    if (l >= 1.50) return 2.40;      // garden — 162 × 130 cm
    if (l >= 1.10) return 2.30;      // drawing-in, filling-emptying — 117 cm
    if (l >= 0.80) return 1.95;      // 91–92 cm works
    if (l >= 0.50) return 1.30;      // silhouettes — 56 cm archive scale
    if (l >= 0.30) return 1.05;      // field-void — 33.4 × 24.2 cm
    return 0.85;
  }
  function w3Hang(wk, wall, cx, cy, zone, opts = {}) {
    if (!wk) return;
    const m = opts.margin != null ? opts.margin : 0.07;
    const gap = opts.gap != null ? opts.gap : 0.018;      // shadow gap between wall and plate
    const th = opts.plateTh != null ? opts.plateTh : 0.014;
    const bw = wk.w + 2 * m, bh = wk.h + 2 * m;
    const dArt = gap + th + 0.004;
    // dark shadow reveal behind the plate (inset 12 mm, fills the gap)
    w3Box(G.props, wall, cx - bw / 2 + 0.012, cx + bw / 2 - 0.012, cy - bh / 2 + 0.012, cy + bh / 2 - 0.012, -0.002, gap - 0.001, M.trimDark, { name: "w3-shadow" });
    // floating bronze backplate, tailored to the work (+ m all round)
    w3Box(G.props, wall, cx - bw / 2, cx + bw / 2, cy - bh / 2, cy + bh / 2, gap, gap + th, M.bronzeFrame, { cast: true, name: "w3-backplate" });
    // the work — exact data size (1 cm = 0.01 m); field-void carries its UV crop
    const artPos = wall.axis === "z" ? [cx, cy, w3At(wall, dArt)] : [w3At(wall, dArt), cy, cx];
    addArt(wk, artPos, wall.yaw, opts.emissive != null ? opts.emissive : 0.12);
    // wall label — bronze tablet + pale ink plate, 0.60 m above the floor
    const labY = opts.labelY != null ? opts.labelY : 0.60;
    w3Box(G.props, wall, cx - 0.16, cx + 0.16, labY - 0.09, labY + 0.09, 0.004, 0.016, M.bronzePlate, { cast: true, name: "w3-label-plate" });
    {
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.17), new THREE.MeshBasicMaterial({ map: makeLabelTextureW3(wk, TOTAL), transparent: true, depthWrite: false, opacity: 0.97, toneMapped: false, color: 0xe8dfcd }));
      const lp = w3At(wall, 0.0175);
      if (wall.axis === "z") lm.position.set(cx, labY, lp); else lm.position.set(lp, labY, cx);
      lm.rotation.y = wall.yaw; lm.renderOrder = 3; lm.name = "w3-label";
      G.props.add(lm);
    }
    // concealed linear light slot above the work (bronze strip + glowing line)
    const slotW = opts.slotW != null ? opts.slotW : Math.min(1.9, Math.max(0.46, bw + 0.30));
    const slotY = cy + bh / 2 + (opts.slotGap != null ? opts.slotGap : 0.32);
    w3Box(G.props, wall, cx - slotW / 2, cx + slotW / 2, slotY - 0.010, slotY + 0.010, -0.002, 0.006, M.bronzeDeep, { name: "w3-slot-frame" });
    w3Box(G.props, wall, cx - slotW / 2 + 0.03, cx + slotW / 2 - 0.03, slotY - 0.0045, slotY + 0.0045, 0.006, 0.0085, M.slotGlow, { name: "w3-slot-light" });
    // grazing wash falling from the slot + soft pool around the plate (additive)
    w3Decal(wall, cx - slotW / 2 - 0.16, cx + slotW / 2 + 0.16, Math.max(0.2, cy - bh / 2 - 0.50), slotY - 0.012, glowTopMaterial(0xfff0dc, opts.glow != null ? opts.glow : 0.20, opts.softX != null ? opts.softX : 0.34, 2.2), 0.006, 2, "decal-w3-wash");
    w3Decal(wall, cx - bw / 2 - 0.36, cx + bw / 2 + 0.36, cy - bh / 2 - 0.32, slotY - 0.02, glowRectMaterial(0xffedcf, opts.pool != null ? opts.pool : 0.10, 0.40, 0.42, 1.5), 0.008, 2, "decal-w3-pool");
    // standing model
    const dist = opts.dist != null ? opts.dist : viewDistForW3(wk);
    const stand = [artPos[0] + Math.sin(wall.yaw) * dist, artPos[2] + Math.cos(wall.yaw) * dist];
    const pitch = Math.atan((cy - EYE) / dist);
    W3_MODEL[wk.id] = { pos: artPos.slice(), yaw: wall.yaw, dist, stand, pitch, zone, crop: !!wk.crop };
    VIEWS[wk.id] = { pos: [stand[0], EYE, stand[1]], yaw: wall.yaw, pitch };
  }
  const W3W = (id) => WORKS.find((w) => w.id === id);

  /* ---------------- 6c-1. THRESHOLD CLEFT (x 27.72…30.00, z −3.90…−1.50, h 3.40) ---------------- */
  {
    const T = W3.T;
    box(G.floor, T.x0, T.x1, -0.3, 0, T.z0, T.z1, M.gneissFloor, { recv: true, name: "w3-floor" });
    // north and south walls (0.60 thick)
    box(G.shell, T.x0, T.x1, W3.base, T.top, T.z0 - 0.60, T.z0, M.gneiss, { ...w3op, name: "w3-wall" });
    box(G.shell, T.x0, T.x1, W3.base, T.top, T.z1, T.z1 + 0.60, M.gneiss, { ...w3op, name: "w3-wall" });
    // base kicks (recessed 24 mm) + head shadow gap (35 mm)
    box(G.lining, T.x0, T.x1, -0.30, W3.base, T.z0 - 0.60, T.z0 - 0.024, M.trimDark, { name: "w3-kick" });
    box(G.lining, T.x0, T.x1, -0.30, W3.base, T.z1 + 0.024, T.z1 + 0.60, M.trimDark, { name: "w3-kick" });
    box(G.lining, T.x0, T.x1, T.top, T.h, T.z0 - 0.60, T.z0 - 0.024, M.trimDark, { name: "w3-head" });
    box(G.lining, T.x0, T.x1, T.top, T.h, T.z1 + 0.024, T.z1 + 0.60, M.trimDark, { name: "w3-head" });
    // corner beads (25 mm bronze)
    for (const [bx, bz] of [[T.x0, T.z0], [T.x1 - 0.025, T.z0], [T.x0, T.z1 - 0.025], [T.x1 - 0.025, T.z1 - 0.025]]) {
      box(G.props, bx, bx + 0.025, W3.base, T.top, bz, bz + 0.025, M.bronzeDeep, { name: "w3-corner-bead" });
    }
    // ceiling slab with a single axial light slit (0.15 × 1.52 m) and its well
    const SKYT = { x0: 28.10, x1: 29.62, z0: W3.zC - 0.075, z1: W3.zC + 0.075 };
    slabXZ(G.shell, T.x0, T.x1, T.h, T.h + 0.24, T.z0 - 0.60, T.z1 + 0.60, [SKYT], M.slate, { recv: true, cast: true, name: "w3-th-ceiling" });
    const wt = 0.035, wth = 0.46;
    box(G.shell, SKYT.x0, SKYT.x1, T.h, T.h + wth, SKYT.z0, SKYT.z0 + wt, M.white, { cast: true });
    box(G.shell, SKYT.x0, SKYT.x1, T.h, T.h + wth, SKYT.z1 - wt, SKYT.z1, M.white, { cast: true });
    box(G.shell, SKYT.x0, SKYT.x0 + wt, T.h, T.h + wth, SKYT.z0 + wt, SKYT.z1 - wt, M.white, { cast: true });
    box(G.shell, SKYT.x1 - wt, SKYT.x1, T.h, T.h + wth, SKYT.z0 + wt, SKYT.z1 - wt, M.white, { cast: true });
    planeH(G.shell, SKYT.x0 + wt, SKYT.x1 - wt, SKYT.z0 + wt, SKYT.z1 - wt, T.h + wth - 0.02, M.grazingGlow, { name: "w3-th-slotglow" });
    box(G.shell, SKYT.x0 - 0.10, SKYT.x1 + 0.10, T.h + wth, T.h + wth + 0.06, SKYT.z0 - 0.10, SKYT.z1 + 0.10, M.slate, { cast: true });
    // 《무수한 입자의 떨림》 series text (Korean & English verbatim), north wall
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.80), new THREE.MeshBasicMaterial({
      map: makeSeriesWallTextTPTexture(SERIES.tp), transparent: true, depthWrite: false, opacity: 0.96, toneMapped: true, color: 0xe9e4d9,
    }));
    st.position.set(28.86, 1.90, T.z0 + 0.014);
    st.renderOrder = 3; st.name = "w3-walltext";
    G.props.add(st);
    // additive floor pool under the slit
    planeH(G.decal, SKYT.x0 - 0.12, SKYT.x1 + 0.12, W3.zC - 0.44, W3.zC + 0.44, 0.0075, glowRectMaterial(0xf8f5ee, 0.14, 0.30, 0.40, 1.5), { up: true, order: 2, name: "decal-w3-th-pool" });
    // bronze axis inlay: through the reveal (to the threshold strip) and the threshold floor
    box(G.floor, 27.124, 27.60, -0.01, 0.004, W3.zC - 0.0125, W3.zC + 0.0125, M.bronzeFrame, { name: "w3-axis-line" });
    box(G.floor, T.x0 + 0.004, T.x1 - 0.004, -0.01, 0.004, W3.zC - 0.0125, W3.zC + 0.0125, M.bronzeFrame, { name: "w3-axis-line" });
  }

  /* ---------------- 6c-2. HALL OF MATTER (x 30.60…42.00, z −5.70…0.30, h 5.70) ---------------- */
  {
    const H = W3.H;
    // floor through the west opening and the hall
    box(G.floor, W3.HW.x0, W3.HW.x1, -0.3, 0, W3.HW.z0, W3.HW.z1, M.gneissFloor, { recv: true, name: "w3-floor" });
    box(G.floor, H.x0, H.x1, -0.3, 0, H.z0, H.z1, M.gneissFloor, { recv: true, name: "w3-floor" });
    // ---- stacked gneiss walls (0.60 thick, to 5.28 m; the roof is lifted to 5.70) ----
    const wo = { ...w3op, name: "w3-wall" };
    box(G.shell, 30.00, 43.80, W3.base, H.top, -6.30, -5.70, M.gneiss, wo);                                   // north band
    wallX(G.shell, 30.00, 30.60, W3.base, H.top, -5.70, 0.30, M.gneiss, { a0: W3.HW.z0, a1: W3.HW.z1, top: W3.HW.top }, wo);  // west band + entry opening
    box(G.shell, 43.20, 43.80, W3.base, H.top, -5.70, 0.30, M.gneiss, wo);                                   // east band (garden wall)
    box(G.shell, 30.00, 38.70, W3.base, H.top, 0.30, 0.90, M.gneiss, wo);                                    // south band B0
    wallZ(G.shell, 38.70, 43.20, W3.base, H.top, 0.30, 0.90, M.gneiss, { a0: W3.P.x0, a1: W3.P.x1, top: W3.P.top }, wo);       // south band B1 + passage opening
    box(G.shell, 43.20, 45.30, W3.base, H.top, 0.30, 0.90, M.gneiss, wo);                                    // south band B2 (north of Room of Silence, east)
    // ---- 30 mm base shadow gap (dark kick slab 24 mm behind the face) ----
    box(G.lining, 30.60, 43.20, -0.30, W3.base, -6.00, -5.724, M.trimDark, { name: "w3-kick" });            // north face
    box(G.lining, 30.60, W3.P.x0, -0.30, W3.base, 0.324, 0.60, M.trimDark, { name: "w3-kick" });            // south face west of passage
    box(G.lining, W3.P.x1, 43.20, -0.30, W3.base, 0.324, 0.60, M.trimDark, { name: "w3-kick" });            // south face east of passage
    box(G.lining, 30.324, 30.60, -0.30, W3.base, -5.70, W3.HW.z0, M.trimDark, { name: "w3-kick" });         // west face (hall side)
    box(G.lining, 30.324, 30.60, -0.30, W3.base, W3.HW.z1, 0.30, M.trimDark, { name: "w3-kick" });
    box(G.lining, 30.00, 30.276, -0.30, W3.base, -5.70, W3.HW.z0, M.trimDark, { name: "w3-kick" });         // west band, threshold side
    box(G.lining, 30.00, 30.276, -0.30, W3.base, W3.HW.z1, 0.30, M.trimDark, { name: "w3-kick" });
    box(G.lining, 43.224, 43.50, -0.30, W3.base, -5.70, 0.30, M.trimDark, { name: "w3-kick" });             // east face (garden wall)
    // ---- bronze crown along the top inner edge + 25 mm corner beads ----
    box(G.props, 30.64, 43.16, 5.240, 5.280, -5.70, -5.66, M.bronzeDeep, { cast: true, name: "w3-crown" });
    box(G.props, 30.64, 43.16, 5.240, 5.280, 0.26, 0.30, M.bronzeDeep, { cast: true, name: "w3-crown" });
    box(G.props, 30.60, 30.64, 5.240, 5.280, -5.70, 0.30, M.bronzeDeep, { cast: true, name: "w3-crown" });
    box(G.props, 43.16, 43.20, 5.240, 5.280, -5.70, 0.30, M.bronzeDeep, { cast: true, name: "w3-crown" });
    for (const [bx, bz] of [[30.60, -5.70], [43.175, -5.70], [30.60, 0.275], [43.175, 0.275]]) {
      box(G.props, bx, bx + 0.025, W3.base, 5.240, bz, bz + 0.025, M.bronzeDeep, { name: "w3-corner-bead" });
    }
    // ---- roof lifted off the walls: outer upstand ring + dark slate lid (soffit 5.70) ----
    box(G.shell, 30.00, 43.80, H.top, H.h, -6.30, -6.16, M.gneiss, { cast: true, name: "w3-upstand" });
    box(G.shell, 30.00, 43.80, H.top, H.h, 0.76, 0.90, M.gneiss, { cast: true, name: "w3-upstand" });
    box(G.shell, 30.00, 30.14, H.top, H.h, -6.16, 0.76, M.gneiss, { cast: true, name: "w3-upstand" });
    box(G.shell, 43.66, 43.80, H.top, H.h, -6.16, 0.76, M.gneiss, { cast: true, name: "w3-upstand" });
    box(G.shell, 30.00, 43.80, H.h, H.h + 0.26, -6.30, 0.90, M.slate, { cast: true, recv: true, name: "w3-lid" });
    // the light in the cove: the inner faces of the upstand ring glow, seen only through the 0.42 m slot
    const cove = glowCoveMaterial(0xffe9d2, 0.62, 1.35);
    w3Decal({ axis: "z", face: -6.16, into: 1, yaw: 0 }, 30.30, 43.50, 5.30, 5.68, cove, 0.006, 1, "w3-slot-glow");
    w3Decal({ axis: "z", face: 0.76, into: -1, yaw: PI }, 30.30, 43.50, 5.30, 5.68, cove, 0.006, 1, "w3-slot-glow");
    w3Decal({ axis: "x", face: 30.14, into: 1, yaw: PI / 2 }, -5.92, 0.54, 5.30, 5.68, cove, 0.006, 1, "w3-slot-glow");
    w3Decal({ axis: "x", face: 43.66, into: -1, yaw: -PI / 2 }, -5.92, 0.54, 5.30, 5.68, cove, 0.006, 1, "w3-slot-glow");
    // the soffit edge near the north and south slots catches the same light (additive, fading inward)
    planeH(G.decal, 30.62, 43.18, -5.70, -5.05, 5.696, glowTopMaterial(0xffecd6, 0.20, 0.10, 1.6), { up: true, order: 2, name: "decal-w3-soffit" });
    planeH(G.decal, 30.62, 43.18, 0.30, -0.25, 5.696, glowTopMaterial(0xffecd6, 0.20, 0.10, 1.6), { up: false, order: 2, name: "decal-w3-soffit" });
    // grazing wash down every wall from the perimeter slot (additive)
    const gTop = 5.238;
    const grazeN = glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05);
    w3Decal(W3_WALL.hallN, 30.62, 43.18, 2.05, gTop, grazeN, 0.006, 2, "decal-w3-graze");
    w3Decal(W3_WALL.hallS, 30.62, 43.18, 2.05, gTop, glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05), 0.006, 2, "decal-w3-graze");
    w3Decal(W3_WALL.hallE, -5.68, 0.28, 2.05, gTop, glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05), 0.006, 2, "decal-w3-graze");
    // west wall: split around the entry opening
    w3Decal(W3_WALL.hallW, -5.68, W3.HW.z0 - 0.02, 2.05, gTop, glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05), 0.006, 2, "decal-w3-graze");
    w3Decal(W3_WALL.hallW, W3.HW.z1 + 0.02, 0.28, 2.05, gTop, glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05), 0.006, 2, "decal-w3-graze");
    w3Decal(W3_WALL.hallW, W3.HW.z0, W3.HW.z1, W3.HW.top + 0.02, gTop, glowTopMaterial(0xffe8cf, 0.30, 0.26, 2.05), 0.006, 2, "decal-w3-graze");
    // ---- entry opening in the west wall: 30 mm bronze reveal ----
    box(G.frame, 30.00, 30.60, 0.0, W3.HW.top, W3.HW.z0, W3.HW.z0 + 0.03, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, 30.00, 30.60, 0.0, W3.HW.top, W3.HW.z1 - 0.03, W3.HW.z1, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, 30.00, 30.60, W3.HW.top - 0.03, W3.HW.top, W3.HW.z0 + 0.03, W3.HW.z1 - 0.03, M.bronzeDeep, { name: "w3-reveal" });
    // ---- passage (Hall → Room of Silence): 1.40 × 2.60 opening in the south band, bronze lined ----
    box(G.frame, W3.P.x0, W3.P.x0 + 0.03, 0.0, W3.P.top, 0.30, 0.90, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, W3.P.x1 - 0.03, W3.P.x1, 0.0, W3.P.top, 0.30, 0.90, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, W3.P.x0 + 0.03, W3.P.x1 - 0.03, W3.P.top - 0.03, W3.P.top, 0.30, 0.90, M.bronzeDeep, { name: "w3-reveal" });
    box(G.floor, W3.P.x0, W3.P.x1, -0.3, 0, 0.30, 0.90, M.gneissFloor, { recv: true, name: "w3-floor" });
    box(G.floor, W3.P.x0 + 0.03, W3.P.x1 - 0.03, 0.0, 0.005, 0.30, 0.40, M.bronzeDeep, { recv: true, name: "w3-threshold-strip" });
    // ---- the works: 3 bays at 3.0 m pitch on each side; garden on the east wall ----
    const BAYS = [33.90, 36.90, 39.90];
    w3Hang(W3W("flow"), W3_WALL.hallN, BAYS[0], 1.68, "w3hall", {});
    w3Hang(W3W("drawing-in"), W3_WALL.hallN, BAYS[1], 1.68, "w3hall", {});
    w3Hang(W3W("filling-emptying"), W3_WALL.hallN, BAYS[2], 1.68, "w3hall", {});
    w3Hang(W3W("contemplation"), W3_WALL.hallS, BAYS[0], 1.68, "w3hall", {});
    w3Hang(W3W("closed-construct"), W3_WALL.hallS, BAYS[1], 1.68, "w3hall", {});
    w3Hang(W3W("filling-and-emptying"), W3_WALL.hallS, BAYS[2], 1.68, "w3hall", {});
    w3Hang(W3W("garden"), W3_WALL.hallE, W3.zC, 1.90, "w3hall", { glow: 0.26, pool: 0.14, slotW: 2.10, slotGap: 0.34 });
    // ---- slate bench on the axis (2.40 × 0.46 × 0.43 m), facing garden ----
    {
      const cx = 38.20, cz = W3.zC;
      box(G.props, cx - 1.20, cx + 1.20, 0.36, 0.43, cz - 0.23, cz + 0.23, M.gneissFloor, { cast: true, recv: true, name: "w3-bench-top" });
      box(G.props, cx - 1.16, cx + 1.16, 0.43, 0.452, cz - 0.165, cz + 0.165, M.leather, { cast: true, name: "w3-bench-pad" });
      box(G.props, cx - 0.86, cx + 0.86, 0.345, 0.36, cz - 0.19, cz + 0.19, M.steelFlat, { name: "w3-bench-frame" });
      box(G.props, cx - 0.925, cx - 0.875, 0.0, 0.345, cz - 0.20, cz + 0.20, M.bronzeDeep, { cast: true, name: "w3-bench-leg" });
      box(G.props, cx + 0.875, cx + 0.925, 0.0, 0.345, cz - 0.20, cz + 0.20, M.bronzeDeep, { cast: true, name: "w3-bench-leg" });
    }
    // bronze axis inlay from the threshold to the bench (x 30.00…37.00)
    box(G.floor, 30.004, 37.00, -0.01, 0.004, W3.zC - 0.0125, W3.zC + 0.0125, M.bronzeFrame, { name: "w3-axis-line" });
    // room plate at the hall entrance (west wall face, viewer's right = south of the opening)
    {
      const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.169), new THREE.MeshStandardMaterial({ map: makeRoomPlateTexture({ eyebrow: "제3관  ·  물성의 방", ko: "무수한 입자의 떨림", en: "Tremors of Countless Particles" }), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }));
      rp.position.set(30.6095, 1.52, -1.05);
      rp.rotation.y = PI / 2;
      rp.name = "w3-room-plate";
      G.props.add(rp);
    }
    // plate over the passage announcing the Room of Silence
    {
      const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.169), new THREE.MeshStandardMaterial({ map: makeRoomPlateTexture({ eyebrow: "제3관  ·  침묵의 방", ko: "장과 공 · 실루엣", en: "Field and Void · Silhouette" }), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }));
      rp.position.set(42.00, 2.92, 0.2905);
      rp.rotation.y = PI;
      rp.name = "w3-room-plate";
      G.props.add(rp);
    }
  }

  /* ---------------- 6c-3. ROOM OF SILENCE (x 38.10…43.50, z 0.90…6.10, h 4.10) ---------------- */
  {
    const S = W3.S;
    box(G.floor, S.x0, S.x1, -0.3, 0, S.z0, S.z1, M.gneissFloor, { recv: true, name: "w3-floor" });
    // charred timber walls: west & east bands
    box(G.shell, 38.70, 39.30, W3.base, S.top, S.z0, S.z1, M.charred, { ...w3op, name: "w3-sil-wall" });
    box(G.shell, 44.70, 45.30, W3.base, S.top, S.z0, S.z1, M.charred, { ...w3op, name: "w3-sil-wall" });
    // south band (dark gneiss end wall) with the Wing IV portal opening
    wallZ(G.shell, 38.70, 45.30, W3.base, S.top, S.z1, S.z1 + 0.60, M.gneiss, { a0: W3.P4.x0, a1: W3.P4.x1, top: W3.P4.top }, { ...w3op, name: "w3-sil-wall" });
    // charred lining (30 mm) on the shared north wall (face z 0.93), passage opening cut
    box(G.lining, S.x0, W3.P.x0, W3.base, S.top, 0.90, 0.93, M.charred, { recv: true, name: "w3-sil-lining" });
    box(G.lining, W3.P.x1, S.x1, W3.base, S.top, 0.90, 0.93, M.charred, { recv: true, name: "w3-sil-lining" });
    box(G.lining, W3.P.x0, W3.P.x1, W3.P.top, S.top, 0.90, 0.93, M.charred, { recv: true, name: "w3-sil-lining" });
    // base kicks & head shadow gaps
    box(G.lining, 38.70, 39.276, -0.30, W3.base, 0.90, 6.10, M.trimDark, { name: "w3-kick" });
    box(G.lining, 38.70, 39.276, S.top, S.h, 0.90, 6.10, M.trimDark, { name: "w3-head" });
    box(G.lining, 44.724, 45.30, -0.30, W3.base, 0.90, 6.10, M.trimDark, { name: "w3-kick" });
    box(G.lining, 44.724, 45.30, S.top, S.h, 0.90, 6.10, M.trimDark, { name: "w3-head" });
    box(G.lining, 38.70, W3.P4.x0, -0.30, W3.base, 6.124, 6.40, M.trimDark, { name: "w3-kick" });
    box(G.lining, W3.P4.x1, 45.30, -0.30, W3.base, 6.124, 6.40, M.trimDark, { name: "w3-kick" });
    box(G.lining, 38.70, W3.P4.x0, S.top, S.h, 6.124, 6.40, M.trimDark, { name: "w3-head" });
    box(G.lining, W3.P4.x1, 45.30, S.top, S.h, 6.124, 6.40, M.trimDark, { name: "w3-head" });
    box(G.lining, S.x0 + 0.024, W3.P.x0, -0.28, W3.base, 0.870, 0.906, M.trimDark, { name: "w3-kick" });
    box(G.lining, W3.P.x1, S.x1 - 0.024, -0.28, W3.base, 0.870, 0.906, M.trimDark, { name: "w3-kick" });
    box(G.lining, S.x0, S.x1, S.top, S.h, 0.906, 0.93, M.trimDark, { name: "w3-head" });
    // slate ceiling slab (4.10…4.30)
    box(G.shell, 38.70, 45.30, S.h, S.h + 0.20, S.z0, 6.70, M.slate, { recv: true, cast: true, name: "w3-sil-ceiling" });
    // bronze corner beads
    for (const [bx, bz] of [[S.x0, 0.93], [S.x1 - 0.025, 0.93], [S.x0, S.z1 - 0.025], [S.x1 - 0.025, S.z1 - 0.025]]) {
      box(G.props, bx, bx + 0.025, W3.base, S.top, bz, bz + 0.025, M.bronzeDeep, { name: "w3-corner-bead" });
    }
    // slate panel on the east charred wall (1.40 × 2.48 m) carrying field-void, slim bronze frame
    box(G.props, 44.670, 44.702, 0.66, 3.14, 2.80, 4.20, M.slate, { cast: true, recv: true, name: "w3-slate-panel" });
    box(G.props, 44.658, 44.670, 3.14, 3.165, 2.775, 4.225, M.bronzeFrame, { cast: true, name: "w3-panel-frame" });
    box(G.props, 44.658, 44.670, 0.635, 0.66, 2.775, 4.225, M.bronzeFrame, { cast: true, name: "w3-panel-frame" });
    box(G.props, 44.658, 44.670, 0.66, 3.14, 2.775, 2.80, M.bronzeFrame, { cast: true, name: "w3-panel-frame" });
    box(G.props, 44.658, 44.670, 0.66, 3.14, 4.20, 4.225, M.bronzeFrame, { cast: true, name: "w3-panel-frame" });
    // field-void — 33.4 × 24.2 cm, UV-cropped single panel, under one focused slot
    w3Hang(W3W("field-void"), W3_WALL.panelE, 3.50, 1.58, "w3silence", { glow: 0.30, pool: 0.24, softX: 0.22, slotW: 0.52, slotGap: 0.28, labelY: 0.86, emissive: 0.16 });
    // the four silhouettes on the west charred wall (pitch 1.20 m, symmetric about z 3.50)
    for (const [id, cz] of [["ig324", 1.70], ["ig327", 2.90], ["ig330", 4.10], ["ig335", 5.30]]) {
      w3Hang(W3W(id), W3_WALL.silW, cz, 1.62, "w3silence", { glow: 0.30, pool: 0.18, softX: 0.24, slotW: 0.56, slotGap: 0.24, emissive: 0.16 });
    }
    // 《장과 공》 · 《실루엣》 wall text on the charred north lining (east of the passage)
    {
      const wtxt = new THREE.Mesh(new THREE.PlaneGeometry(1.00, 1.333), new THREE.MeshBasicMaterial({
        map: makeSilenceWallTextTexture(SERIES.fv, SERIES.sil), transparent: true, depthWrite: false, opacity: 0.95, toneMapped: true, color: 0xe4e0d7,
      }));
      wtxt.position.set(43.70, 2.02, 0.943);
      wtxt.renderOrder = 3; wtxt.name = "w3-sil-walltext";
      G.props.add(wtxt);
    }
    // ---- WING IV PORTAL — opened: the doors are gone; the slot beyond is built in 6d ----
    box(G.frame, W3.P4.x0, W3.P4.x0 + 0.03, 0.0, W3.P4.top, S.z1, S.z1 + 0.60, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, W3.P4.x1 - 0.03, W3.P4.x1, 0.0, W3.P4.top, S.z1, S.z1 + 0.60, M.bronzeDeep, { name: "w3-reveal" });
    box(G.frame, W3.P4.x0 + 0.03, W3.P4.x1 - 0.03, W3.P4.top - 0.03, W3.P4.top, S.z1, S.z1 + 0.60, M.bronzeDeep, { name: "w3-reveal" });
    box(G.floor, W3.P4.x0, W3.P4.x1, -0.3, 0, S.z1, S.z1 + 0.46, M.gneissFloor, { recv: true, name: "w3-floor" });
    const seamX = 42.00;
    {
      const p4 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshStandardMaterial({ map: makePortal4PlateTexture(), roughness: 0.52, metalness: 0.35, envMapIntensity: 0.5 }));
      p4.position.set(40.45, 1.52, S.z1 - 0.0095);
      p4.rotation.y = PI;
      p4.name = "portal4-plate";
      G.props.add(p4);
    }
    // bronze axis inlay: passage → Room of Silence → opened portal (continues into the threshold slot)
    box(G.floor, seamX - 0.0125, seamX + 0.0125, -0.01, 0.004, 0.40, S.z1 - 0.002, M.bronzeFrame, { name: "w3-axis-line" });
    box(G.floor, seamX - 0.0125, seamX + 0.0125, -0.01, 0.004, S.z1 + 0.002, 6.556, M.bronzeFrame, { name: "w4-axis-line" });
  }

  /* ======================================================================
     6d. WING IV — 〈전작 아카이브 홀 · The Inventory〉 — 1,632 archive works
     ------------------------------------------------------------------------
     Opened behind the Room of Silence: a 25 m atrium, x 26…58, z 11.5…47.5.
       THRESHOLD SLOT   x 40.8…43.2  z 6.70…10.70  h 3.60  dark gneiss, axial slit
       HALL             32 × 36 m, ceiling 25 m; board-formed concrete walls
       6 MEGA PILLARS   x 33.5 / 50.5 · z 15.5 · 23.5 · 31.5 (plinth 1.9 · shaft 1.36 · capital 2.2)
       5 COFFERED SKYLIGHTS  x 38.6…45.4 on the nave axis, each with a light shaft
       MIRROR FLOOR     x 34…50, z 12…46.8 — polished black granite, planar reflection
       4 CANTILEVER BOXES  E1 · W1 · E2 · W2 — archive masses hung off the side walls
       2 SUSPENDED TOWERS  T1 · T2 — hanging monoliths, works on both faces
       SKY BRIDGE        black steel, across the nave (26,17.5,10.6) → (58,26.5,12.2)
       SOUTH TOWER WALL  z 47.5 — 32 × 25 m; four work panels rising 15.5 m + the 1,632 plaque
     ====================================================================== */
  const A4 = W4;
  const A4X0 = A4.X0, A4X1 = A4.X1, A4H = A4.H;
  let w4Spots = [], w4PointA = null, w4PointB = null, w4PointC = null, w4ThLight = null;
  let w4SkyMat = null, w4ShaftMats = [], w4Dust = null, w4DustBase = null;
  {
    // ---- Wing IV material palette (clones of the V6 procedural set) ----
    const w4WallM = M.concrete.clone();
    w4WallM.color = new THREE.Color(0xb4b4bc); w4WallM.roughness = 1.0; w4WallM.metalness = 0.0;
    w4WallM.userData = { tile: 2.4, uvOff: 0.15 };
    const w4WallDark = w4WallM.clone(); w4WallDark.color = new THREE.Color(0x88888f); w4WallDark.userData = { tile: 2.4, uvOff: 0.15 };
    const w4FloorM = M.gneissFloor.clone(); w4FloorM.color = new THREE.Color(0xb8b8c0); w4FloorM.userData = { tile: 2.4 };
    const w4FloorDark = M.gneissFloor.clone(); w4FloorDark.color = new THREE.Color(0x6c6c74); w4FloorDark.userData = { tile: 2.4 };
    const w4RoofM = w4WallM.clone(); w4RoofM.color = new THREE.Color(0x74747e); w4RoofM.userData = { tile: 2.4, uvOff: 0.15 };
    const w4BodyM = w4WallM.clone(); w4BodyM.color = new THREE.Color(0x8e8e98); w4BodyM.userData = { tile: 2.4, uvOff: 0.15 };
    const w4Steel = new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.72, roughness: 0.42, envMapIntensity: 0.9 });
    w4Steel.userData = { tile: 2.4 };
    const w4Deck = new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.55, roughness: 0.58, envMapIntensity: 0.7 });
    const w4Brass = M.bronzeFrame;
    const w4Glow = M.slotGlow;
    const w4GlowCool = new THREE.MeshBasicMaterial({ color: 0xffeed6, toneMapped: false });
    // gallery soffits: pale concrete with a faint self-lit bounce so the underside of a deck reads as a lit ceiling, not a black slab
    const w4SoffitM = w4BodyM.clone(); w4SoffitM.color = new THREE.Color(0xa8a8b0); w4SoffitM.emissive = new THREE.Color(0x4a4a54); w4SoffitM.emissiveIntensity = 1.0;
    const rnd2 = mulberry32(4242);

    // ---------------------------------------------------------- threshold slot
    const TH = A4.threshold;   // x 40.8…43.2, z 6.70…10.70, h 3.60
    box(G.floor, TH.x0, TH.x1, -0.3, 0, 6.56, TH.z1, w4FloorM, { recv: true, name: "w4-th-floor" });
    box(G.shell, TH.x0 - 0.60, TH.x0, 0.03, TH.h, TH.z0, TH.z1, w4WallDark, { cast: true, recv: true, name: "w4-th-wall" });
    box(G.shell, TH.x1, TH.x1 + 0.60, 0.03, TH.h, TH.z0, TH.z1, w4WallDark, { cast: true, recv: true, name: "w4-th-wall" });
    box(G.lining, TH.x0 - 0.60, TH.x0 - 0.024, -0.30, 0.03, TH.z0, TH.z1, M.trimDark, { name: "w4-th-kick" });
    box(G.lining, TH.x1 + 0.024, TH.x1 + 0.60, -0.30, 0.03, TH.z0, TH.z1, M.trimDark, { name: "w4-th-kick" });
    const slit = { x0: 41.925, x1: 42.075, z0: 7.3, z1: 10.1 };
    slabXZ(G.shell, TH.x0 - 0.60, TH.x1 + 0.60, TH.h, TH.h + 0.24, TH.z0, TH.z1, [slit], M.slate, { cast: true, recv: true, name: "w4-th-ceiling" });
    {
      const wth = 0.42, wt = 0.035;
      box(G.shell, slit.x0, slit.x1, TH.h, TH.h + wth, slit.z0, slit.z0 + wt, M.white, { cast: true });
      box(G.shell, slit.x0, slit.x1, TH.h, TH.h + wth, slit.z1 - wt, slit.z1, M.white, { cast: true });
      box(G.shell, slit.x0, slit.x0 + wt, TH.h, TH.h + wth, slit.z0 + wt, slit.z1 - wt, M.white, { cast: true });
      box(G.shell, slit.x1 - wt, slit.x1, TH.h, TH.h + wth, slit.z0 + wt, slit.z1 - wt, M.white, { cast: true });
      planeH(G.shell, slit.x0 + wt, slit.x1 - wt, slit.z0 + wt, slit.z1 - wt, TH.h + wth - 0.02, M.grazingGlow, { name: "w4-th-slotglow" });
      box(G.shell, slit.x0 - 0.10, slit.x1 + 0.10, TH.h + wth, TH.h + wth + 0.06, slit.z0 - 0.10, slit.z1 + 0.10, M.slate, { cast: true });
      planeH(G.decal, 41.62, 42.38, slit.z0 - 0.2, slit.z1 + 0.4, 0.0075, glowRectMaterial(0xf8f5ee, 0.13, 0.30, 0.40, 1.5), { up: true, order: 2, name: "decal-w4-th-pool" });
    }
    // bronze axis inlay through the slot + 5 mm threshold strip at the hall mouth
    box(G.floor, slit.x0 - 0.0625, slit.x0 + 0.0625, -0.01, 0.004, TH.z0 + 0.004, TH.z1 - 0.004, w4Brass, { name: "w4-axis-line" });
    box(G.floor, TH.x0 + 0.03, TH.x1 - 0.03, 0.0, 0.005, 11.47, 11.50, w4Brass, { recv: true, name: "w4-threshold-strip" });
    // 30 mm bronze reveal lining the 0.8 m opening in the north wall
    box(G.frame, TH.x0, TH.x0 + 0.03, 0.0, TH.h, 10.70, 11.50, w4Brass, { name: "w4-reveal" });
    box(G.frame, TH.x1 - 0.03, TH.x1, 0.0, TH.h, 10.70, 11.50, w4Brass, { name: "w4-reveal" });
    box(G.frame, TH.x0 + 0.03, TH.x1 - 0.03, TH.h - 0.03, TH.h, 10.70, 11.50, w4Brass, { name: "w4-reveal" });

    // ---------------------------------------------------------------- the hall
    box(G.floor, A4X0 - 0.80, A4X1 + 0.80, -0.3, 0, 10.70, A4.Z1 + 0.80, w4FloorM, { recv: true, name: "w4-floor" });
    // darker granite under the mirror inlay
    box(G.floor, 33.0, 51.0, -0.01, 0.004, 11.80, 47.20, w4FloorDark, { recv: true, name: "w4-floor-nave" });
    // walls — north (with the entry opening), west, east, south tower wall
    wallZ(G.shell, A4X0 - 0.80, A4X1 + 0.80, 0.0, A4H, 10.70, 11.50, w4WallM, { a0: 40.80, a1: 43.20, top: 3.60 }, { cast: true, recv: true, name: "w4-wall" });
    box(G.shell, A4X0 - 0.80, A4X0, 0.0, A4H, 11.50, A4.Z1, w4WallM, { cast: true, recv: true, name: "w4-wall" });
    box(G.shell, A4X1, A4X1 + 0.80, 0.0, A4H, 11.50, A4.Z1, w4WallM, { cast: true, recv: true, name: "w4-wall" });
    box(G.shell, A4X0 - 0.80, A4X1 + 0.80, 0.0, A4H, A4.Z1, A4.Z1 + 1.0, w4WallM, { cast: true, recv: true, name: "w4-wall" });
    // wall pilasters on the side walls at the three pillar lines
    for (const pz of A4.bays) {
      box(G.shell, A4X0, A4X0 + 0.40, 0.03, A4H, pz - 0.45, pz + 0.45, w4WallDark, { cast: true, recv: true, name: "w4-pilaster" });
      box(G.shell, A4X1 - 0.40, A4X1, 0.03, A4H, pz - 0.45, pz + 0.45, w4WallDark, { cast: true, recv: true, name: "w4-pilaster" });
    }
    // roof slab (25.0…26.0) with the five skylight openings
    const roofHoles = A4.skylights.map(([sx0, sx1, sz0, sz1]) => ({ x0: sx0, x1: sx1, z0: sz0, z1: sz1 }));
    slabXZ(G.shell, A4X0 - 0.80, A4X1 + 0.80, A4H, A4H + 1.0, 10.70, A4.Z1 + 1.0, roofHoles, w4RoofM, { cast: true, recv: true, name: "w4-roof" });

    // ---- skylights: steel fascia, coffered waffle grid, luminous sky, volumetric light shafts ----
    w4SkyMat = w4SkyMaterial();
    const dustPos = [];
    for (const [sx0, sx1, sz0, sz1] of A4.skylights) {
      const cx = (sx0 + sx1) / 2, cz = (sz0 + sz1) / 2, dx = sx1 - sx0, dz = sz1 - sz0;
      box(G.shell, sx0 - 0.35, sx1 + 0.35, A4H - 0.55, A4H - 0.02, sz0 - 0.35, sz0, w4Steel, { cast: true, name: "w4-skylight-frame" });
      box(G.shell, sx0 - 0.35, sx1 + 0.35, A4H - 0.55, A4H - 0.02, sz1, sz1 + 0.35, w4Steel, { cast: true, name: "w4-skylight-frame" });
      box(G.shell, sx0 - 0.35, sx0, A4H - 0.55, A4H - 0.02, sz0, sz1, w4Steel, { cast: true, name: "w4-skylight-frame" });
      box(G.shell, sx1, sx1 + 0.35, A4H - 0.55, A4H - 0.02, sz0, sz1, w4Steel, { cast: true, name: "w4-skylight-frame" });
      // luminous sky plane 1.0 m above the roof
      planeH(G.props, sx0, sx1, sz0, sz1, A4H + 1.02, w4SkyMat, { name: "w4-skylight-sky" });
      // coffered steel waffle grid just below the opening (two depths, never coplanar)
      for (let zz = sz0 + 0.55; zz < sz1 - 0.2; zz += 0.82) box(G.props, sx0, sx1, 24.52, 24.94, zz - 0.05, zz + 0.05, w4Steel, { name: "w4-skylight-bar" });
      for (let xx = sx0 + 0.55; xx < sx1 - 0.2; xx += 0.82) box(G.props, xx - 0.05, xx + 0.05, 24.44, 24.88, sz0, sz1, w4Steel, { name: "w4-skylight-bar" });
      // light shaft — two crossed additive planes; centre stays transparent so works behind are not washed out
      const shaftMat = w4ShaftMaterial(0xffdfb2, 0.30);
      w4ShaftMats.push(shaftMat);
      planeXY(G.decal, sx0 + 0.35, sx1 - 0.35, 0.5, A4H - 0.7, cz, shaftMat, { order: 4, name: "w4-shaft" });
      const p2 = new THREE.Mesh(new THREE.PlaneGeometry(dz - 0.7, A4H - 1.2), shaftMat);
      p2.position.set(cx, 0.5 + (A4H - 1.2) / 2, cz);
      p2.rotation.y = PI / 2; p2.renderOrder = 4; p2.name = "w4-shaft";
      G.decal.add(p2);
      // pool of light on the mirror floor
      planeH(G.decal, sx0 - 0.5, sx1 + 0.5, sz0 - 0.5, sz1 + 0.5, 0.02, glowSpotMaterial(0xffedcf, 0.085, 1.7), { up: true, order: 2, name: "decal-w4-pool" });
      for (let i = 0; i < 44; i++) dustPos.push(cx + (rnd2() - 0.5) * (dx + 0.2), 0.4 + rnd2() * (A4H - 1.0), cz + (rnd2() - 0.5) * (dz + 0.2));
    }

    // ---- six megastructure pillars: plinth · shaft · capital · bronze reveal · roof beams ----
    for (const [px, pz] of A4.pillars) {
      box(G.shell, px - 0.95, px + 0.95, 0.0, 0.56, pz - 0.95, pz + 0.95, w4WallDark, { cast: true, recv: true, name: "w4-pillar-plinth" });
      box(G.shell, px - 0.68, px + 0.68, 0.56, 23.8, pz - 0.68, pz + 0.68, w4WallDark, { cast: true, recv: true, name: "w4-pillar-shaft" });
      box(G.shell, px - 1.10, px + 1.10, 23.8, A4H, pz - 1.10, pz + 1.10, w4WallDark, { cast: true, recv: true, name: "w4-pillar-capital" });
      const sgn = px < 42 ? 1 : -1;
      box(G.props, Math.min(px + sgn * 0.68, px + sgn * 0.695), Math.max(px + sgn * 0.68, px + sgn * 0.695), 1.5, 23.0, pz - 0.035, pz + 0.035, w4Brass, { name: "w4-pillar-reveal" });
    }
    for (const px of [33.5, 50.5]) box(G.shell, px - 0.45, px + 0.45, 24.2, 24.97, 11.62, A4.Z1 - 0.12, w4WallDark, { cast: true, name: "w4-beam" });
    for (const pz of A4.bays) box(G.shell, 33.5, 50.5, 24.24, 24.90, pz - 0.40, pz + 0.40, w4WallDark, { cast: true, name: "w4-beam" });

    // ---- cantilever archive boxes (4): mass, edge girder, underside beams, cove light, rods, label ----
    const CANT = { e1: ["E1", 28], w1: ["W1", 28], e2: ["E2", 28], w2: ["W2", 28] };
    for (const key of ["e1", "w1", "e2", "w2"]) {
      const b = A4.cantilevers[key];
      const east = b.x1 > 55;
      const fx = east ? b.x0 : b.x1;
      const out = east ? -1 : 1;
      box(G.shell, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, w4BodyM, { cast: true, recv: true, name: "w4-cantilever" });
      box(G.shell, Math.min(fx, fx + out * 0.14), Math.max(fx, fx + out * 0.14), b.y0 - 0.18, b.y0, b.z0 - 0.06, b.z1 + 0.06, w4Steel, { cast: true, name: "w4-cantilever-girder" });
      box(G.shell, Math.min(fx, fx + out * 0.10), Math.max(fx, fx + out * 0.10), b.y1, b.y1 + 0.12, b.z0 - 0.05, b.z1 + 0.05, w4Steel, { cast: true, name: "w4-cantilever-cornice" });
      const ux0 = Math.min(fx + out * 0.14, east ? b.x1 : b.x0), ux1 = Math.max(fx + out * 0.14, east ? b.x1 : b.x0);
      for (const t of [0.22, 0.5, 0.78]) {
        const zc = b.z0 + (b.z1 - b.z0) * t;
        box(G.shell, ux0, ux1, b.y0 - 0.30, b.y0 - 0.18, zc - 0.07, zc + 0.07, w4Steel, { cast: true, name: "w4-cantilever-beam" });
      }
      for (const t of [0.36, 0.64]) {
        const zc = b.z0 + (b.z1 - b.z0) * t;
        box(G.props, ux0 + 0.25, ux1 - 0.25, b.y0 - 0.325, b.y0 - 0.305, zc - 0.022, zc + 0.022, w4Glow, { name: "w4-cantilever-cove" });
      }
      for (const t of [0.25, 0.5, 0.75]) {
        const rx = b.x0 + (b.x1 - b.x0) * t;
        box(G.shell, rx - 0.055, rx + 0.055, b.y0 - 0.18, b.y1 + 0.12, b.z0 - 0.11, b.z0, w4Steel, { cast: true, name: "w4-cantilever-rib" });
        box(G.shell, rx - 0.055, rx + 0.055, b.y0 - 0.18, b.y1 + 0.12, b.z1, b.z1 + 0.11, w4Steel, { cast: true, name: "w4-cantilever-rib" });
      }
      box(G.props, Math.min(fx + out * 0.145, fx + out * 0.165), Math.max(fx + out * 0.145, fx + out * 0.165), b.y0 - 0.15, b.y0 - 0.12, b.z0 + 0.15, b.z1 - 0.15, w4Glow, { name: "w4-cantilever-light" });
      for (const rz of [b.z0 + 0.42, b.z1 - 0.42]) {
        const rx = fx - out * 0.25;
        box(G.props, rx - 0.026, rx + 0.026, b.y1 + 0.12, A4H - 0.02, rz - 0.026, rz + 0.026, w4Steel, { name: "w4-cantilever-rod" });
      }
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.90, 0.89), new THREE.MeshStandardMaterial({ map: makeRoomPlateTexture({ eyebrow: `제4관 · 캔틸레버 ${CANT[key][0]}`, ko: "전작 아카이브", en: `${CANT[key][1]} works` }), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }));
      lab.position.set((b.x0 + b.x1) / 2, b.y1 - 0.42, b.z0 - 0.115);
      lab.rotation.y = PI; lab.name = "w4-cantilever-plate";
      G.props.add(lab);
    }

    // ---- suspended archive towers (2): monolith, shoe, glow, cap, four rods to the roof ----
    for (const key of ["t1", "t2"]) {
      const b = A4.towers[key];
      box(G.shell, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, w4BodyM, { cast: true, recv: true, name: "w4-tower" });
      box(G.shell, b.x0 - 0.05, b.x1 + 0.05, b.y0 - 0.09, b.y0, b.z0 - 0.03, b.z1 + 0.03, w4Steel, { cast: true, name: "w4-tower-shoe" });
      box(G.props, b.x0 + 0.14, b.x1 - 0.14, b.y0 - 0.115, b.y0 - 0.09, (b.z0 + b.z1) / 2 - 0.02, (b.z0 + b.z1) / 2 + 0.02, w4Glow, { name: "w4-tower-light" });
      box(G.shell, b.x0 - 0.04, b.x1 + 0.04, b.y1, b.y1 + 0.07, b.z0 - 0.03, b.z1 + 0.03, w4Steel, { cast: true, name: "w4-tower-cap" });
      for (const rx of [b.x0 + 0.18, b.x1 - 0.18]) for (const rz of [b.z0 + 0.075, b.z1 - 0.075]) {
        box(G.props, rx - 0.025, rx + 0.025, b.y1 + 0.07, A4H - 0.02, rz - 0.025, rz + 0.025, w4Steel, { name: "w4-tower-rod" });
      }
    }

    // ---- diagonal black steel sky bridge across the nave ----
    {
      const B = A4.bridge;
      const dx = B.bx - B.ax, dz = B.bz - B.az, L = Math.hypot(dx, dz);
      const phi = Math.atan2(B.by - B.ay, L);
      const g = new THREE.Group(); g.name = "w4-bridge";
      g.position.set((B.ax + B.bx) / 2, (B.ay + B.by) / 2, (B.az + B.bz) / 2);
      g.rotation.y = -Math.atan2(dz, dx);
      root.add(g);
      const tilt = new THREE.Group(); tilt.rotation.z = phi; g.add(tilt);
      const w = B.width, th = B.thick, y0 = th / 2;
      const bb = (x0, x1, ya, yb, z0, z1, mat, nm) => box(tilt, x0, x1, ya, yb, z0, z1, mat, { name: nm });
      bb(-L / 2, L / 2, -th / 2, th / 2, -w / 2, w / 2, w4Deck, "w4-bridge-deck");
      bb(-L / 2, L / 2, -0.60, -0.10, -w / 2, -w / 2 + 0.10, w4Steel, "w4-bridge-girder");
      bb(-L / 2, L / 2, -0.60, -0.10, w / 2 - 0.10, w / 2, w4Steel, "w4-bridge-girder");
      for (let x = -L / 2 + 1.2; x < L / 2 - 0.8; x += 2.4) bb(x - 0.055, x + 0.055, -0.56, -th / 2, -w / 2 + 0.10, w / 2 - 0.10, w4Steel, "w4-bridge-rib");
      for (const z of [-w / 2 + 0.045, w / 2 - 0.045]) {
        bb(-L / 2, L / 2, y0 + 1.03, y0 + 1.08, z - 0.025, z + 0.025, w4Steel, "w4-bridge-rail");
        bb(-L / 2, L / 2, y0 + 0.53, y0 + 0.57, z - 0.018, z + 0.018, w4Steel, "w4-bridge-rail");
        for (let x = -L / 2 + 0.35; x < L / 2 - 0.2; x += 2.05) bb(x - 0.022, x + 0.022, y0 + 0.02, y0 + 1.06, z - 0.022, z + 0.022, w4Steel, "w4-bridge-post");
      }
      bb(-L / 2 + 0.1, L / 2 - 0.1, y0 - 0.02, y0 + 0.015, -w / 2 - 0.012, -w / 2 - 0.002, w4Glow, "w4-bridge-glow");
      bb(-L / 2 + 0.1, L / 2 - 0.1, y0 - 0.02, y0 + 0.015, w / 2 + 0.002, w / 2 + 0.012, w4Glow, "w4-bridge-glow");
      // hangers drop to the two deck edges (never to the middle of the walkway)
      const ux = dx / L, uz = dz / L;
      for (const xw of [38.0, 46.0]) {
        const t = (xw - B.ax) / (B.bx - B.ax);
        const zw = B.az + (B.bz - B.az) * t;
        const yw = B.ay + (B.by - B.ay) * t + 1.08;
        for (const s of [-1, 1]) {
          const hx = xw + s * (-uz) * (w / 2), hz = zw + s * ux * (w / 2);
          box(G.props, hx - 0.035, hx + 0.035, yw, A4H - 0.02, hz - 0.035, hz + 0.035, w4Steel, { name: "w4-bridge-hanger" });
        }
      }
    }

    // ---- south tower wall: the 1,632 bronze plaque + two light slits ----
    {
      const P = A4.plaque;
      box(G.props, P.x0, P.x1, P.y0, P.y1, P.z - 0.12, P.z, M.bronzePlate, { cast: true, name: "w4-plaque-holder" });
      box(G.props, P.x0 - 0.07, P.x1 + 0.07, P.y0 - 0.07, P.y0, P.z - 0.16, P.z - 0.12, w4Brass, { name: "w4-plaque-frame" });
      box(G.props, P.x0 - 0.07, P.x1 + 0.07, P.y1, P.y1 + 0.07, P.z - 0.16, P.z - 0.12, w4Brass, { name: "w4-plaque-frame" });
      box(G.props, P.x0 - 0.07, P.x0, P.y0, P.y1, P.z - 0.16, P.z - 0.12, w4Brass, { name: "w4-plaque-frame" });
      box(G.props, P.x1, P.x1 + 0.07, P.y0, P.y1, P.z - 0.16, P.z - 0.12, w4Brass, { name: "w4-plaque-frame" });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.y1 - P.y0), new THREE.MeshBasicMaterial({ map: makeArchivePlaqueTexture(), toneMapped: true }));
      pm.position.set((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, P.z - 0.124);
      pm.rotation.y = PI; pm.name = "w4-plaque";
      G.props.add(pm);
      for (const sx of [P.x0 - 1.6, P.x1 + 1.6]) {
        const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 5.4), w4GlowCool);
        sl.position.set(sx, 19.4, P.z - 0.012); sl.rotation.y = PI; sl.name = "w4-plaque-slit";
        G.props.add(sl);
      }
    }

    // ---- wall text above the entry (north wall) + room plate beside the opening ----
    {
      const wt = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.3), new THREE.MeshBasicMaterial({ map: makeInventoryWallTextTexture(), transparent: true, depthWrite: false, opacity: 0.96, toneMapped: true, color: 0xe9e4d9 }));
      wt.position.set(42.0, 6.3, 11.512); wt.renderOrder = 3; wt.name = "w4-walltext";
      G.props.add(wt);
      const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.169), new THREE.MeshStandardMaterial({ map: makeRoomPlateTexture({ eyebrow: "제4관 · WING IV", ko: "전작 아카이브 홀", en: "The Inventory" }), roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 }));
      rp.position.set(39.95, 1.52, 11.512); rp.name = "w4-room-plate";
      G.props.add(rp);
    }

    // ---- dust motes in the light shafts ----
    {
      const dustGeo = new THREE.BufferGeometry();
      const dustArr = new Float32Array(dustPos);
      dustGeo.setAttribute("position", new THREE.BufferAttribute(dustArr, 3));
      const dustMat = new THREE.PointsMaterial({ color: 0xffe9c8, size: 0.06, sizeAttenuation: true, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
      w4Dust = new THREE.Points(dustGeo, dustMat);
      w4Dust.frustumCulled = false; w4Dust.name = "w4-dust";
      G.decal.add(w4Dust);
      w4DustBase = dustPos;
    }

    // ================================================================
    // 6d-2. MULTI-LEVEL GALLERIES — THE FOLDED STAIR · terraces · decks · sky bridge
    // Walk data lives in walk_w4.js (W4_DECKS / W4_STAIRS / W4_BRIDGE) — the geometry below
    // is generated from exactly those rectangles so what you see is what you walk on.
    //   west bay  x 29.45…35.25, z 32.6…43.4 : a folded concrete stair monolith — four flights
    //             in two lanes, split by a spine blade · light slits cut in the blades · fine steel treads
    //             with nosing lights · terraces T1 (2.3 m) and T3 (7.8 m) breaking out east to x 37.6
    //             over the mirror floor, each an open framed lookout (T1 also carries a light slot
    //             cut through T3 above it)
    //   east bay  x 51.45…54.85, z 33.0…41.2 : one monolithic flight between two slitted blades
    // ================================================================
    {
      const ML = W4_ML, SL = ML.SLAB, RH = ML.RAIL_H;
      const postRect = [], railBoxes = [], parapetBoxes = [], parapetCaps = [], treads = [], nosings = [];
      // solid cast concrete for the terrace parapets (instanced, flat colour — no map stretch on thin members)
      const w4ParapetM = new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.3 });
      const w4BladeM = w4WallM.clone(); w4BladeM.color = new THREE.Color(0x8f8f97); w4BladeM.roughness = 0.97; w4BladeM.userData = { tile: 2.4, uvOff: 0.15 };

      // a box in the local frame of a slope: (cx, cy, cz) is the slope centre, ang the rotation about X
      // local +x = world x (across) · local +y = normal above the slope · local +z = along the run toward z1
      function slopeBox(parent, mat, cx, cy, cz, ang, lx0, lx1, ly0, ly1, lz0, lz1, o = {}) {
        const sx = lx1 - lx0, sy = ly1 - ly0, sz = lz1 - lz0;
        const geo = new THREE.BoxGeometry(sx, sy, sz);
        const tile = o.tile || (mat.userData && mat.userData.tile) || 2.4;
        const uv = geo.attributes.uv;
        const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
        for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
          const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
        }
        uv.needsUpdate = true;
        const m = new THREE.Mesh(geo, mat);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0));
        const p = new THREE.Vector3((lx0 + lx1) / 2, (ly0 + ly1) / 2, (lz0 + lz1) / 2).applyQuaternion(q);
        m.position.set(cx + p.x, cy + p.y, cz + p.z);
        m.quaternion.copy(q);
        if (o.cast) m.castShadow = true;
        if (o.recv) m.receiveShadow = true;
        if (o.name) m.name = o.name;
        parent.add(m);
        return m;
      }

      // ---- deck slabs: galleries (pale soffit · steel lip · cove lights) and terraces (thick cast slab · ribs · under-glow)
      for (const d of W4_DECKS) {
        const thick = d.terr ? 0.40 : SL;
        box(G.floor, d.x0, d.x1, d.y - thick, d.y, d.z0, d.z1, w4FloorM, { recv: true, cast: true, name: "w4-deck" });
        if (!d.terr) {
          box(G.shell, d.x0 + 0.05, d.x1 - 0.05, d.y - SL - 0.16, d.y - SL, d.z0 + 0.05, d.z1 - 0.05, w4SoffitM, { cast: true, name: "w4-deck-soffit" });
          const covX = d.x0 < 42 ? d.x0 + 0.22 : d.x1 - 0.32;
          box(G.props, covX, covX + 0.06, d.y - SL - 0.185, d.y - SL - 0.16, d.z0 + 0.35, d.z1 - 0.35, w4Glow, { name: "w4-deck-cove" });
          const covX2 = d.x0 < 42 ? d.x1 - 0.28 : d.x0 + 0.22;
          box(G.props, covX2, covX2 + 0.06, d.y - SL - 0.185, d.y - SL - 0.16, d.z0 + 0.35, d.z1 - 0.35, w4Glow, { name: "w4-deck-cove" });
          box(G.shell, d.x0, d.x1, d.y - 0.09, d.y - 0.03, d.z0, d.z1, w4Steel, { name: "w4-deck-edge" });
        } else {
          const yb = d.y - thick;
          box(G.shell, d.x1 > 35.3 ? 35.20 : d.x0 + 0.04, d.x1 - 0.04, yb - 0.035, yb + 0.01, d.z0 + 0.03, d.z1 - 0.03, w4BladeM, { cast: true, name: "w4-terrace-soffit" });
          if (d.x1 > 35.3) {
            // transverse ribs under the cantilevered wing + a downstand edge beam at its tip
            for (let z = d.z0 + 0.40; z < d.z1 - 0.18; z += 1.0) {
              box(G.shell, 35.22, 37.40, yb - 0.36, yb - 0.02, z - 0.065, z + 0.065, w4BladeM, { cast: true, name: "w4-terrace-rib" });
            }
            box(G.shell, 37.36, 37.60, yb - 0.42, d.y - 0.02, d.z0 + 0.02, d.z1 - 0.02, w4BladeM, { cast: true, name: "w4-terrace-beam" });
            box(G.props, 35.32, 37.36, yb - 0.07, yb - 0.04, d.z0 + 0.12, d.z0 + 0.17, w4Glow, { name: "w4-terrace-glow" });
            box(G.props, 35.32, 37.36, yb - 0.07, yb - 0.04, d.z1 - 0.17, d.z1 - 0.12, w4Glow, { name: "w4-terrace-glow" });
          } else {
            // terrace soffit strip light on the outer edge
            box(G.props, d.x0 + 0.12, d.x1 - 0.12, yb - 0.06, yb - 0.035, d.z0 + 0.08, d.z0 + 0.13, w4Glow, { name: "w4-terrace-glow" });
          }
        }
      }

      // ---- steel columns under the galleries (to the atrium floor) — slim 0.16 m square posts
      {
        const cols = [];
        const addCol = (x, z, y0, y1) => cols.push([x - 0.08, x + 0.08, y0, y1, z - 0.08, z + 0.08]);
        for (const z of [13.6, 19.6, 25.6, 31.4]) { addCol(29.2, z, 0, 4.6 - SL); }
        for (const z of [13.6, 19.6, 25.6, 31.4]) { addCol(54.8, z, 0, 4.6 - SL); }
        for (const z of [13.6, 21.0, 28.0, 35.0, 42.0]) { addCol(29.2, z, 0, 11.0 - SL); }
        for (const z of [23.4, 30.0, 36.5, 43.5]) { addCol(54.8, z, 0, 11.0 - SL); }
        instances(G.shell, w4Steel, cols, { cast: true, name: "w4-deck-columns" });
      }

      // ---- steel rails on the galleries (posts instanced, top / mid / kick bars)
      function railRun(x0, z0, x1, z1, y) {
        const alongZ = Math.abs(z1 - z0) >= Math.abs(x1 - x0);
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.05) return;
        const n = Math.max(1, Math.round(len / 1.45));
        for (let i = 0; i <= n; i++) {
          const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
          postRect.push([px - 0.025, px + 0.025, y, y + RH, pz - 0.025, pz + 0.025]);
        }
        const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1);
        if (alongZ) {
          const cx = (x0 + x1) / 2;
          railBoxes.push([cx - 0.035, cx + 0.035, y + RH - 0.05, y + RH, za, zb]);
          railBoxes.push([cx - 0.016, cx + 0.016, y + 0.52, y + 0.56, za, zb]);
          railBoxes.push([cx - 0.012, cx + 0.012, y + 0.04, y + 0.12, za, zb]);
        } else {
          const cz = (z0 + z1) / 2;
          railBoxes.push([xa, xb, y + RH - 0.05, y + RH, cz - 0.035, cz + 0.035]);
          railBoxes.push([xa, xb, y + 0.52, y + 0.56, cz - 0.016, cz + 0.016]);
          railBoxes.push([xa, xb, y + 0.04, y + 0.12, cz - 0.012, cz + 0.012]);
        }
      }
      // 2F west gallery (w2, z 12.2…35.4)
      railRun(29.45, 12.20, 29.45, 32.60, 4.6);          // east edge, north of the 2F landing
      railRun(26.45, 12.20, 29.45, 12.20, 4.6);          // north edge
      railRun(26.45, 35.40, 29.45, 35.40, 4.6);          // south edge
      // 2F east gallery + landing
      railRun(54.55, 12.20, 54.55, 29.50, 4.6);
      railRun(54.55, 12.20, 57.55, 12.20, 4.6);
      railRun(54.55, 33.00, 57.55, 33.00, 4.6);
      railRun(51.75, 29.50, 51.75, 33.00, 4.6);
      railRun(51.75, 29.50, 54.55, 29.50, 4.6);
      // 3F west gallery + bridge landing + head plate
      railRun(29.45, 12.60, 29.45, 13.00, 11.0);
      railRun(29.45, 18.90, 29.45, 32.60, 11.0);         // east edge between bridge landing and stair landing
      railRun(29.45, 35.40, 29.45, 44.50, 11.0);
      railRun(26.45, 12.60, 29.45, 12.60, 11.0);
      railRun(26.45, 44.50, 29.45, 44.50, 11.0);
      railRun(29.45, 13.00, 32.25, 13.00, 11.0);         // landing north edge
      railRun(32.25, 13.00, 32.25, 16.70, 11.0);         // landing east edge (north of the bridge head)
      railRun(29.45, 18.90, 32.25, 18.90, 11.0);         // landing south edge (the old straight flight is gone)
      railRun(32.25, 16.70, 32.95, 16.70, 11.0);         // bridge head plate north edge
      // 3F east gallery
      railRun(54.55, 22.60, 57.55, 22.60, 11.0);
      railRun(54.55, 22.60, 54.55, 27.55, 11.0);
      railRun(54.55, 29.65, 54.55, 46.50, 11.0);
      railRun(54.55, 46.50, 57.55, 46.50, 11.0);
      instances(G.frame, w4Steel, postRect, { cast: true, name: "w4-rail-posts" });
      instances(G.frame, w4Steel, railBoxes, { name: "w4-rail-bars" });

      // ---- solid concrete parapets around the terraces and stair landings (1.06 m high · 0.16 m thick · steel cap)
      function parapetRun(x0, z0, x1, z1, y) {
        const alongZ = Math.abs(z1 - z0) >= Math.abs(x1 - x0);
        const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1);
        const h = 1.06, t = 0.16;
        if (alongZ) {
          const cx = (xa + xb) / 2;
          parapetBoxes.push([cx - t / 2, cx + t / 2, y - 0.10, y + h, za, zb]);
          parapetCaps.push([cx - t / 2 - 0.025, cx + t / 2 + 0.025, y + h, y + h + 0.045, za - 0.02, zb + 0.02]);
        } else {
          const cz = (za + zb) / 2;
          parapetBoxes.push([xa, xb, y - 0.10, y + h, cz - t / 2, cz + t / 2]);
          parapetCaps.push([xa - 0.02, xb + 0.02, y + h, y + h + 0.045, cz - t / 2 - 0.025, cz + t / 2 + 0.025]);
        }
      }
      // 2F landing (w2s)
      parapetRun(29.45, 32.60, 34.95, 32.60, 4.6);
      parapetRun(34.95, 32.60, 34.95, 35.40, 4.6);
      // T1 terrace (y 2.3) — wing parapets + solid edges; the north edge is closed by the stair blades
      parapetRun(29.45, 40.40, 29.45, 43.40, 2.3);
      parapetRun(29.45, 43.40, 37.60, 43.40, 2.3);
      parapetRun(37.60, 40.40, 37.60, 43.40, 2.3);
      parapetRun(35.25, 40.40, 37.60, 40.40, 2.3);
      // T3 terrace (y 7.8) — wing + slot guard (the open slot over T1 is x 29.45–32.05 · z 41.8–43.4)
      parapetRun(35.25, 40.40, 37.60, 40.40, 7.8);
      parapetRun(37.60, 40.40, 37.60, 43.40, 7.8);
      parapetRun(32.35, 43.40, 37.60, 43.40, 7.8);
      parapetRun(29.45, 40.40, 29.45, 41.80, 7.8);
      parapetRun(29.45, 41.80, 32.27, 41.80, 7.8);
      parapetRun(32.35, 41.80, 32.35, 43.40, 7.8);
      // 3F stair landing (w3s)
      parapetRun(29.45, 32.60, 34.95, 32.60, 11.0);
      parapetRun(34.95, 32.60, 34.95, 35.40, 11.0);
      parapetRun(32.35, 35.40, 34.95, 35.40, 11.0);
      instances(G.shell, w4ParapetM, parapetBoxes, { cast: true, recv: true, name: "w4-parapet" });
      instances(G.frame, w4Steel, parapetCaps, { name: "w4-parapet-cap" });

      // ---- stairs: folded concrete flights (W4_STAIRS) ---------------------------------
      //   steel treads with a warm nosing light under each leading edge · concrete flank blades 0.30 m
      //   (vertical light slits with a luminous insert + a thin handrail line light) · dark steel cap
      //   · concrete soffit with transverse ribs under the flight
      W4_STAIRS.forEach((s, si) => {
        const dy = s.yBot - s.yTop, dz = s.z1 - s.z0;
        const rise = Math.abs(dy), len = Math.hypot(dz, dy);
        const ang = Math.atan2(-dy, dz);
        const cx = (s.x0 + s.x1) / 2, cy = (s.yTop + s.yBot) / 2, cz = (s.z0 + s.z1) / 2;
        const w = s.x1 - s.x0;
        const n = Math.round(rise / 0.17);
        const riseStep = rise / n, runStep = dz / n;
        const lowSouth = dy < 0;
        for (let i = 0; i < n; i++) {
          let za, zb, yHi;
          if (lowSouth) { za = s.z1 - (i + 1) * runStep; zb = s.z1 - i * runStep; yHi = s.yBot + (i + 1) * riseStep; }
          else { za = s.z0 + i * runStep; zb = s.z0 + (i + 1) * runStep; yHi = s.yTop + (i + 1) * riseStep; }
          treads.push([s.x0 + 0.015, s.x1 - 0.015, yHi - 0.05, yHi, za + 0.004, zb - 0.004]);
          const ez = lowSouth ? zb - 0.004 : za + 0.004;
          nosings.push([s.x0 + 0.10, s.x1 - 0.10, yHi - 0.088, yHi - 0.050, ez - 0.016, ez + 0.016]);
        }
        const halfLen = len / 2;
        // folded concrete soffit + transverse ribs
        slopeBox(G.shell, w4SoffitM, cx, cy, cz, ang, -(w / 2 + 0.28), (w / 2 + 0.28), -0.46, -0.26, -halfLen, halfLen, { cast: true, recv: true, name: "w4-stair-soffit" });
        for (let z = -halfLen + 0.42; z < halfLen - 0.25; z += 1.12) {
          slopeBox(G.shell, w4BladeM, cx, cy, cz, ang, -(w / 2 + 0.26), (w / 2 + 0.26), -0.74, -0.46, z - 0.085, z + 0.085, { cast: true, name: "w4-stair-rib" });
        }
        // flank blades: one outside each side of the lane; thickness varies by 8 mm per flight so crossing blades never share a face
        const bt = 0.30 - si * 0.008;
        for (const side of [-1, 1]) {
          const bc = side < 0 ? s.x0 - 0.15 : s.x1 + 0.15;         // blade centre line
          const lx0 = bc - bt / 2 - cx, lx1 = bc + bt / 2 - cx;
          const lxm = bc - cx;
          const inner = side < 0 ? lx1 : lx0;                       // face toward the lane
          // lower wall, upper solid band with slits, lintel band, steel cap
          slopeBox(G.shell, w4BladeM, cx, cy, cz, ang, lx0, lx1, -0.46, 0.56, -halfLen, halfLen, { cast: true, recv: true, name: "w4-blade" });
          slopeBox(G.shell, w4BladeM, cx, cy, cz, ang, lx0, lx1, 1.06, 1.16, -halfLen, halfLen, { cast: true, recv: true, name: "w4-blade" });
          slopeBox(G.shell, w4Steel, cx, cy, cz, ang, lx0 - 0.025, lx1 + 0.025, 1.16, 1.205, -halfLen - 0.015, halfLen + 0.015, { cast: true, name: "w4-blade-cap" });
          // upper band split by vertical light slits (0.16 m wide · 0.50 m tall)
          const margin = 0.42, gapW = 0.16;
          const nGap = Math.max(1, Math.floor((len - 2 * margin) / 1.45));
          const first = -halfLen + margin, span = (len - 2 * margin);
          let cur = -halfLen;
          for (let g = 0; g < nGap; g++) {
            const gc = first + (g + 0.5) * span / nGap;
            if (gc - gapW / 2 > cur + 0.05) slopeBox(G.shell, w4BladeM, cx, cy, cz, ang, lx0, lx1, 0.56, 1.06, cur, gc - gapW / 2, { cast: true, recv: true, name: "w4-blade" });
            // luminous insert inside the slit (reads as a blade of light through the concrete)
            slopeBox(G.props, w4Glow, cx, cy, cz, ang, lxm - 0.012, lxm + 0.012, 0.585, 1.035, gc - gapW / 2 + 0.012, gc + gapW / 2 - 0.012, { name: "w4-blade-slit" });
            cur = gc + gapW / 2;
          }
          if (halfLen > cur + 0.05) slopeBox(G.shell, w4BladeM, cx, cy, cz, ang, lx0, lx1, 0.56, 1.06, cur, halfLen, { cast: true, recv: true, name: "w4-blade" });
          // thin handrail line light on the lane face, just under the cap
          const gx0 = side < 0 ? inner - 0.005 : inner - 0.03, gx1 = side < 0 ? inner + 0.03 : inner + 0.005;
          slopeBox(G.props, w4Glow, cx, cy, cz, ang, gx0, gx1, 1.02, 1.045, -halfLen + 0.05, halfLen - 0.05, { name: "w4-blade-line" });
        }
      });
      instances(G.floor, w4Deck, treads, { cast: true, recv: true, name: "w4-stair-treads" });
      instances(G.props, w4Glow, nosings, { name: "w4-stair-nosing" });
    }

    // ---- Wing IV interior light (kept to 5 sources: shader cost in software GL is high) ----
    for (const cz of [17.0, 35.0]) {
      const S = new THREE.SpotLight(0xffefd8, 540, 62, 0.66, 0.92, 1.6);
      S.position.set(42.0, A4H - 0.5, cz);
      S.target.position.set(42.0, 0, cz);
      scene.add(S); scene.add(S.target);
      w4Spots.push(S);
    }
    w4PointA = new THREE.PointLight(0xffe6cc, 175, 44, 2); w4PointA.position.set(42.0, 11.0, 21.0); scene.add(w4PointA);
    w4PointB = new THREE.PointLight(0xffe6cc, 175, 44, 2); w4PointB.position.set(42.0, 12.0, 36.5); scene.add(w4PointB);
    w4PointC = w4PointB;   // kept as an alias for the lighting API (one atrium source per half)
    w4ThLight = new THREE.PointLight(0xfff0dc, 5.0, 9, 2.0); w4ThLight.position.set(42.0, 3.2, 8.7); scene.add(w4ThLight);
  }

  /* Wing IV: 1,632 archive works as 7 atlas InstancedMeshes (7 draw calls).
     The atlas sheets are streamed lazily (see museum.js ensureAtlases): sheets that
     have not arrived yet stay hidden behind a 1×1 placeholder texture, so Wings I–III
     never hold the atlas VRAM at all. */
  const archiveInstanced = buildArchiveInstances(atlases, atlasBlobs, renderer);
  for (const m of archiveInstanced.list) root.add(m);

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

  // ---- Wing IV: polished black granite mirror floor (its own planar reflection RT) ----
  const w4RT = new THREE.WebGLRenderTarget(Math.max(256, Math.round(drawSize.x * 0.5)), Math.max(256, Math.round(drawSize.y * 0.5)), rtOpt);
  const w4TexM = new THREE.Matrix4();
  const w4MirrorMat = mirrorFloorMaterial(w4RT.texture, w4TexM);
  let w4MirrorMesh = null;
  {
    const MR = W4.mirror;
    w4MirrorMesh = new THREE.Mesh(new THREE.PlaneGeometry(MR.x1 - MR.x0, MR.z1 - MR.z0), w4MirrorMat);
    w4MirrorMesh.rotation.x = -PI / 2;
    w4MirrorMesh.position.set((MR.x0 + MR.x1) / 2, MR.y, (MR.z0 + MR.z1) / 2);
    w4MirrorMesh.renderOrder = 2;
    w4MirrorMesh.name = "w4-mirror";
    G.decal.add(w4MirrorMesh);
    // brass inlay boundary around the mirror + transverse lines at the pillar bays
    box(G.floor, MR.x0 - 0.07, MR.x0, -0.04, 0.016, MR.z0, MR.z1, M.bronzeFrame, { name: "w4-mirror-border" });
    box(G.floor, MR.x1, MR.x1 + 0.07, -0.04, 0.016, MR.z0, MR.z1, M.bronzeFrame, { name: "w4-mirror-border" });
    box(G.floor, MR.x0, MR.x1, -0.04, 0.015, MR.z0 - 0.05, MR.z0, M.bronzeFrame, { name: "w4-mirror-border" });
    box(G.floor, MR.x0, MR.x1, -0.04, 0.015, MR.z1, MR.z1 + 0.05, M.bronzeFrame, { name: "w4-mirror-border" });
    for (const pz of W4.bays) box(G.floor, MR.x0, MR.x1, -0.04, 0.0145, pz - 0.016, pz + 0.016, M.bronzeFrame, { name: "w4-mirror-border" });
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
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  const sc = sun.shadow.camera;
  // widened east & south so Wing IV (x up to 58.8, z up to 48.5) stays inside the sun's shadow map
  sc.left = -14; sc.right = 68; sc.top = 48; sc.bottom = -26; sc.near = 5; sc.far = 190;
  sc.updateProjectionMatrix();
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

  // warm seam light at the Wing II door (intensity 0 — kept for the lighting API, not added to the scene)
  const doorLight = new THREE.PointLight(0xffd3a4, 0.0, 2.2, 2.0);
  doorLight.position.set(4.02, 1.45, -2.7);
  // horizon haze for the far podium (interior stays well inside the fog start; ridges fade from 42 m)
  scene.fog = new THREE.Fog(0xd4dde6, 42, 150);

  // corridor soft light (under the linear skylight)
  const corrLight = new THREE.PointLight(0xf4f6f8, 1.6, 9, 1.9);
  corrLight.position.set(0, 3.35, 6.6);
  scene.add(corrLight);

  // ---- Wing II interior light: soft, indirect, falling from the linear slots ----
  // threshold vestibule — one quiet source under the slot, walls stay in shadow
  const w2VestLight = new THREE.PointLight(0xf4f3ee, 4.0, 11, 2.0);
  w2VestLight.position.set(5.70, 3.80, -2.70);
  scene.add(w2VestLight);
  // Room I (h 4.8)
  const w2Room1a = new THREE.PointLight(0xf6f2e9, 13, 14, 2.0);
  w2Room1a.position.set(10.05, 4.05, -2.70);
  scene.add(w2Room1a);
  const w2Room1b = new THREE.PointLight(0xf6f2e9, 13, 14, 2.0);
  w2Room1b.position.set(12.45, 4.05, -2.70);
  scene.add(w2Room1b);
  // Room II (h 5.0) — higher, symmetric
  const w2Room2a = new THREE.PointLight(0xf7f3ea, 15, 15, 2.0);
  w2Room2a.position.set(16.50, 4.25, -2.70);
  scene.add(w2Room2a);
  const w2Room2b = new THREE.PointLight(0xf7f3ea, 15, 15, 2.0);
  w2Room2b.position.set(18.90, 4.25, -2.70);
  scene.add(w2Room2b);
  // Room III (h 4.6)
  const w2Room3a = new THREE.PointLight(0xf6f2e9, 12, 14, 2.0);
  w2Room3a.position.set(22.50, 3.85, -2.70);
  scene.add(w2Room3a);
  const w2Room3b = new THREE.PointLight(0xf6f2e9, 12, 14, 2.0);
  w2Room3b.position.set(25.45, 3.85, -2.70);
  scene.add(w2Room3b);
  // warm seam light at the closed Wing III door (opened — intensity 0; not added to the scene)
  const door3Light = new THREE.PointLight(0xffd3a4, 0.0, 3.0, 2.0);
  door3Light.position.set(27.30, 1.30, -2.70);

  // ---- Wing III interior light: dark gneiss washed from the perimeter slot, one quiet slit ----
  const w3ThLight = new THREE.PointLight(0xfff0dc, 5.0, 8, 2.0);
  w3ThLight.position.set(28.86, 3.02, -2.70);
  scene.add(w3ThLight);
  const w3HallA = new THREE.PointLight(0xfff1de, 30, 17, 2.0);
  w3HallA.position.set(34.20, 4.15, -2.70);
  scene.add(w3HallA);
  const w3HallB = new THREE.PointLight(0xfff1de, 30, 17, 2.0);
  w3HallB.position.set(39.90, 4.15, -2.70);
  scene.add(w3HallB);
  const w3SilLight = new THREE.PointLight(0xffe8cc, 3.6, 8, 2.0);
  w3SilLight.position.set(42.00, 3.60, 3.50);
  scene.add(w3SilLight);
  // focused spots: field-void and the four silhouettes
  const w3FieldSpot = new THREE.SpotLight(0xfff2e2, 22, 7, 0.36, 0.8, 2.0);
  w3FieldSpot.position.set(43.50, 3.80, 3.50);
  w3FieldSpot.target.position.set(44.64, 1.58, 3.50);
  scene.add(w3FieldSpot); scene.add(w3FieldSpot.target);
  const w3SilSpots = [];
  for (const cz of [1.70, 2.90, 4.10, 5.30]) {
    const sp = new THREE.SpotLight(0xfff2e2, 9, 5, 0.20, 0.8, 2.0);
    sp.position.set(40.20, 3.90, cz);
    sp.target.position.set(39.31, 1.62, cz);
    scene.add(sp); scene.add(sp.target);
    w3SilSpots.push(sp);
  }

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
  const podiumMesh = scene.getObjectByName("podium");
  const hideForMirror = () => [G.floor, G.decal, G.water, floorOverlay, podiumMesh].filter(Boolean);

  /* Wing IV mirror pass: no material clipping (avoids a second shader-program set) — the
     floor slabs, podium and decals are hidden instead, so the virtual camera below the
     mirror sees only what stands above the plane. */
  function renderPlanarMirror(rt, planeY, texMatrix, hide, camera) {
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
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, virtualCam);
    renderer.setRenderTarget(prevTarget);
    hide.forEach((o, i) => { o.visible = vis[i]; });
  }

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
    w4MirrorMat.uniforms.uTime.value = time;
    for (const sm of w4ShaftMats) sm.uniforms.uTime.value = time;
    if (w4Dust && w4DustBase) {
      const arr = w4Dust.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = w4DustBase[i], by = w4DustBase[i + 1], bz = w4DustBase[i + 2];
        arr[i] = bx + Math.sin(time * 0.085 + by * 1.3) * 0.26;
        arr[i + 1] = by + Math.sin(time * 0.06 + bx * 1.7) * 0.30;
        arr[i + 2] = bz + Math.cos(time * 0.07 + bx * 1.1) * 0.26;
      }
      w4Dust.geometry.attributes.position.needsUpdate = true;
    }
    if (!camera) return;
    waterMat.uniforms.uCamPos.value.copy(camera.position);
    floorMat.uniforms.uCamPos.value.copy(camera.position);
    w4MirrorMat.uniforms.uCamPos.value.copy(camera.position);
    const pz = camera.position.z;
    const px = camera.position.x;
    if (pz > 3.15 && px < 4.3 && (zoneIsCourtVisible(camera))) {
      renderPlanar(waterRT, WATER_Y, _clipW, waterTexM, hideForWater(), camera);
    }
    if (pz < 4.2 && px < 4.3) {
      renderPlanar(floorRT, 0.0, _clipF, floorTexM, hideForFloor(), camera);
    }
    if (pz > 11.3 && pz < 48.7 && px > 24.5 && px < 59.5) {
      renderPlanarMirror(w4RT, W4.mirror.y, w4TexM, hideForMirror(), camera);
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
    w4RT.setSize(W, H);
  }

  return {
    THREE, root, groups: G, tex: T, materials: M, ticks: { skyMat, waterMat, floorMat, w4MirrorMat, w4SkyMat, w4ShaftMats },
    waterRT, floorRT, waterMat, floorMat, workMeshes: G.props, tick, setSize,
    sun, hemi, graze, down, doorLight, corrLight,
    w2VestLight, w2Room1a, w2Room1b, w2Room2a, w2Room2b, w2Room3a, w2Room3b, door3Light,
    w3ThLight, w3HallA, w3HallB, w3SilLight, w3FieldSpot, w3SilSpots,
    w4Spots, w4PointA, w4PointB, w4PointC, w4ThLight, w4RT, w4MirrorMat, w4MirrorMesh, w4Dust,
    archiveInstanced, archiveTextures: archiveInstanced.textures, archiveInfo: archiveInstanced.info,
    w2Model: W2_MODEL, w3Model: W3_MODEL,
    work: { pos: WORK_POS.clone(), size: WORK_SIZE, view: WORK_VIEW },
  };
}

/* ============================================================ ARCHIVE INSTANCING (Wing IV)
   1,632 works in 7 atlas InstancedMeshes — one draw call per 4096² atlas sheet.
   Each instance is a framed quad (dark steel frame + brass inner lip) with a
   tiny shader that samples its 256² atlas cell; per-instance UV rect, art
   fraction (w / framedW), and image fit (letterbox for listed sizes whose
   aspect differs from the image file). Colours are the raw sRGB atlas values
   (no tone mapping) so the oil pastel is never shifted.                          */
function buildArchiveInstances(atlases, atlasBlobs, renderer) {
  const FRAME_A = new THREE.Color(0x1a1b1f), FRAME_B = new THREE.Color(0x5a5e68);
  const BRASS = new THREE.Color(0x9c7d4b), MATTE = new THREE.Color(0x0b0b0d);
  const bySheet = Array.from({ length: ARCHIVE_SHEETS }, () => []);
  for (const a of ARCHIVE) bySheet[a.atlas[0]].push(a);
  const sheets = [];
  const textures = [];
  const info = { sheets: 0, drawCalls: 0, instances: 0, bySheet: [] };
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // 1×1 neutral placeholder while a sheet has not been streamed yet
  const placeholder = new THREE.DataTexture(new Uint8Array([10, 10, 12, 255]), 1, 1);
  placeholder.colorSpace = THREE.NoColorSpace;
  placeholder.needsUpdate = true;
  for (let s = 0; s < ARCHIVE_SHEETS; s++) {
    const list = bySheet[s];
    if (!list.length) continue;
    const src = (atlases && atlases[s]) || null;
    let tex = null;
    if (src) {
      if (src.isTexture) {
        tex = src;                             // supplied already (eager mode)
      } else {
        tex = new THREE.Texture(src);
        tex.flipY = false;                     // ImageBitmap was decoded with imageOrientation "flipY"
        tex.colorSpace = THREE.NoColorSpace;
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = aniso;
        tex.needsUpdate = true;
        renderer.initTexture(tex);             // upload now …
        if (src && typeof src.close === "function") src.close();   // … then free the decoded bitmap
      }
    }
    const rec = { tex, blob: (atlasBlobs && atlasBlobs[s]) || null, mat: null, mesh: null };
    textures[s] = rec;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex || placeholder }, uFrameA: { value: FRAME_A }, uFrameB: { value: FRAME_B },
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
    mesh.visible = !!tex;                     // stays hidden until the sheet arrives
    const uvArr = new Float32Array(list.length * 4), prArr = new Float32Array(list.length * 4);
    list.forEach((a, i) => {
      const fwW = a.w + a.fw * 2, fwH = a.h + a.fw * 2;
      pos.set(a.pos[0], a.pos[1], a.pos[2]);
      eul.set(0, a.yaw, 0);
      q.setFromEuler(eul);
      scl.set(fwW, fwH, 1);
      M4.compose(pos, q, scl);
      mesh.setMatrixAt(i, M4);
      uvArr.set(a.uv, i * 4);
      prArr[i * 4] = a.w / fwW; prArr[i * 4 + 1] = a.h / fwH;
      prArr[i * 4 + 2] = a.fit[0]; prArr[i * 4 + 3] = a.fit[1];
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    geo.setAttribute("aUvRect", new THREE.InstancedBufferAttribute(uvArr, 4));
    geo.setAttribute("aParams", new THREE.InstancedBufferAttribute(prArr, 4));
    mesh.userData.archiveIds = list.map((a) => a.id);
    mesh.userData.sheet = s;
    rec.mat = mat; rec.mesh = mesh;
    sheets.push(mesh);
    info.sheets++; info.drawCalls++; info.instances += list.length; info.bySheet.push(list.length);
  }
  /* attach a streamed atlas sheet: GPU texture → shader uniform, then reveal the mesh */
  function setSheet(s, tex, blob) {
    const rec = textures[s];
    if (!rec || !tex) return false;
    rec.tex = tex;
    if (blob) rec.blob = blob;
    rec.mat.uniforms.uMap.value = tex;
    rec.mesh.visible = true;
    return true;
  }
  return { sheets, list: sheets, info, textures, setSheet };
}
