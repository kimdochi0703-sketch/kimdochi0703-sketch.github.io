/* ==========================================================================
   V8 · Wing IV — MULTI-LEVEL WALK SURFACES (shared by architecture.js and museum.js)
   ——————————————————————————————————————————————————————————————————————————
   Five walkable strata (grid layer index = k):
     layer 0   atrium floor (y = 0) — the existing navQuery ground
     layer 1   south terrace T1       (y 2.3)  — half landing of the grand flight + cantilevered lookout
     layer 2   2F galleries           (y 4.6)  — west gallery · 2F landing (foot of the upper stair) · east gallery · east landing
     layer 3   upper terrace T3       (y 7.8)  — half landing between the two upper flights + cantilevered lookout
     layer 4   3F galleries · bridge  (y 11.0) — west gallery · bridge landing + head plate · stair arrival landing · east gallery
                                                 + the sky bridge at y 11.0

   THE WEST STAIR — a folded concrete monolith in the south-west bay of the atrium (z 32.6…43.4):
     footprint x 29.45…35.25  [ west blade 29.45–29.75 · lane W 29.75–32.05 · spine blade 32.05–32.35 · lane E 32.35–34.95 · east blade 34.95–35.25 ]
     the terraces T1 / T3 break out of that footprint and cantilever east to x 37.60 over the mirror floor.
       swa  ground → T1   lane E  z 35.4 → 40.4   (ascends south)   y 0.0 → 2.3
       swb  T1 → 2F       lane W  z 40.9 → 35.4   (ascends north)   y 2.3 → 4.6   (foot overlaps T1 by 0.5 m → vertical A* edge)
       swc  2F → T3       lane E  z 34.9 → 40.4   (ascends south)   y 4.6 → 7.8   (foot overlaps the 2F landing by 0.5 m)
       swd  T3 → 3F       lane W  z 40.9 → 35.4   (ascends north)   y 7.8 → 11.0  (foot overlaps T3 by 0.5 m)
     the east stair (sea) stays in its bay: x 51.75…54.55, z 33.0 → 41.2 (y 4.6 → 0.0), walked clear between its own blades.
   Every surface is an axis-aligned rectangle with a linear height (decks are flat, stairs are linear in z);
   the sky bridge is a strip in its own rotated frame. Heights here are the finished walking surface (top face).
   Stairs carry yTop at z0 (north edge) and yBot at z1 (south edge) — the formula is linear, both directions work.
   ========================================================================== */

export const W4_LAYERS = 5;

export const W4_ML = {
  H1: 2.3,          // T1 terrace finished floor
  H2: 4.6,          // 2F finished floor
  H3: 7.8,          // T3 terrace finished floor
  H4: 11.0,         // 3F finished floor and sky-bridge deck
  SLAB: 0.30,       // deck slab + finish thickness (visible underside at H − 0.30)
  RAIL_H: 1.10,     // balustrade height above the walking surface
  STEP: 0.55,       // maximum foot step between neighbouring samples
};

/* deck flags:  gal = viewing gallery (elevated work-view spots) · terr = terrace / landing (solid parapet) */
export const W4_DECKS = [
  // ---- layer 1 · T1 terrace (2.3 m) — cantilevered lookout over the mirror floor ----
  { id: "t1",  layer: 1, x0: 29.45, x1: 37.60, z0: 40.40, z1: 43.40, y: 2.3, terr: true },
  // ---- layer 2 · 2F (4.6 m) ----
  { id: "w2",  layer: 2, x0: 26.45, x1: 29.45, z0: 12.20, z1: 35.40, y: 4.6, gal: true },   // west gallery
  { id: "w2s", layer: 2, x0: 29.45, x1: 34.95, z0: 32.60, z1: 35.40, y: 4.6, terr: true },  // 2F landing (arrival of swb · foot of swc)
  { id: "e2",  layer: 2, x0: 54.55, x1: 57.55, z0: 12.20, z1: 33.00, y: 4.6, gal: true },   // east gallery
  { id: "e2l", layer: 2, x0: 51.75, x1: 54.55, z0: 29.50, z1: 33.00, y: 4.6, gal: true },   // east stair landing
  // ---- layer 3 · T3 terrace (7.8 m) — strip landing + cantilevered lookout; open light slot over T1 at x 29.45–32.05 · z 41.8–43.4 ----
  { id: "t3a", layer: 3, x0: 29.45, x1: 37.60, z0: 40.40, z1: 41.80, y: 7.8, terr: true },
  { id: "t3b", layer: 3, x0: 32.35, x1: 37.60, z0: 41.80, z1: 43.40, y: 7.8, terr: true },
  // ---- layer 4 · 3F (11.0 m) + bridge ----
  { id: "w3",  layer: 4, x0: 26.45, x1: 29.45, z0: 12.60, z1: 44.50, y: 11.0, gal: true },  // west gallery
  { id: "w3l", layer: 4, x0: 29.45, x1: 32.25, z0: 13.00, z1: 18.90, y: 11.0, gal: true },  // bridge landing
  { id: "w3p", layer: 4, x0: 32.25, x1: 32.95, z0: 16.70, z1: 18.90, y: 11.0, gal: true },  // bridge head plate
  { id: "w3s", layer: 4, x0: 29.45, x1: 34.95, z0: 32.60, z1: 35.40, y: 11.0, gal: true },  // 3F stair arrival landing
  { id: "e3",  layer: 4, x0: 54.55, x1: 57.55, z0: 22.60, z1: 46.50, y: 11.0, gal: true },  // east gallery (bridge arrival)
];

/* stairs run along z: y = yTop at z0 (north edge) → yBot at z1 (south edge). Linear both ways. */
export const W4_STAIRS = [
  { id: "swa", layer: 1, x0: 32.35, x1: 34.95, z0: 35.40, z1: 40.40, yTop: 0.0,  yBot: 2.3,  dir: "S" },  // ground → T1 (ascends south)
  { id: "swb", layer: 2, x0: 29.75, x1: 32.05, z0: 35.40, z1: 40.90, yTop: 4.6,  yBot: 2.3,  dir: "N" },  // T1 → 2F landing (ascends north)
  { id: "swc", layer: 3, x0: 32.35, x1: 34.95, z0: 34.90, z1: 40.40, yTop: 4.6,  yBot: 7.8,  dir: "S" },  // 2F landing → T3 (ascends south)
  { id: "swd", layer: 4, x0: 29.75, x1: 32.05, z0: 35.40, z1: 40.90, yTop: 11.0, yBot: 7.8,  dir: "N" },  // T3 → 3F landing (ascends north)
  { id: "sea", layer: 2, x0: 51.75, x1: 54.55, z0: 33.00, z1: 41.20, yTop: 4.6,  yBot: 0.0,  dir: "N" },  // ground → 2F east (ascends north)
];

/* solid concrete flank blades (outside the walking lanes) — drawn around the flights, never walked on */
export const W4_BLADES = [
  { x0: 29.45, x1: 29.75 },   // west blade
  { x0: 32.05, x1: 32.35 },   // spine blade between the lanes
  { x0: 34.95, x1: 35.25 },   // east blade (atrium face)
];
export const W4_EAST_BLADES = [
  { x0: 51.45, x1: 51.75 },
  { x0: 54.55, x1: 54.85 },
];

/* sky bridge — straight, level, 2.0 m wide; leaves the west 3F landing plate and lands on the east 3F gallery.
   The centre line passes between the megastructure pillars: at x 33.5 → z 18.50 (pillar cap ends 16.6) and
   at x 50.5 → z 26.66 (between the caps at 23.5 and 31.5) — min clearance to a cap corner 0.23 m. */
export const W4_BRIDGE = {
  layer: 4, ax: 32.25, az: 17.90, bx: 54.55, bz: 28.60, y: 11.0, half: 0.95, tExt: 0.85,
};

export const W4_BRIDGE_LEN = Math.hypot(W4_BRIDGE.bx - W4_BRIDGE.ax, W4_BRIDGE.bz - W4_BRIDGE.az);

export function w4BridgeCoords(x, z) {
  const B = W4_BRIDGE;
  const L = W4_BRIDGE_LEN;
  const ux = (B.bx - B.ax) / L, uz = (B.bz - B.az) / L;
  const px = x - B.ax, pz = z - B.az;
  return { t: px * ux + pz * uz, s: -px * uz + pz * ux, L, ux, uz };
}

/* height of a surface on layer k (1 = T1 · 2 = 2F · 3 = T3 · 4 = 3F/bridge) at world (x, z); null when off that surface */
export function w4SurfaceAt(layer, x, z) {
  for (let i = 0; i < W4_DECKS.length; i++) {
    const d = W4_DECKS[i];
    if (d.layer === layer && x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) return d.y;
  }
  for (let i = 0; i < W4_STAIRS.length; i++) {
    const s = W4_STAIRS[i];
    if (s.layer === layer && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) {
      return s.yTop + (s.yBot - s.yTop) * (z - s.z0) / (s.z1 - s.z0);
    }
  }
  const B = W4_BRIDGE;
  if (layer === B.layer) {
    const c = w4BridgeCoords(x, z);
    if (c.t >= -B.tExt && c.t <= c.L && Math.abs(c.s) <= B.half) return B.y;
  }
  return null;
}

/* whether (x, z) is on the sky bridge strip (for zone / UI state) */
export function w4OnBridge(x, z) {
  const B = W4_BRIDGE;
  const c = w4BridgeCoords(x, z);
  return c.t > 0.35 && c.t < c.L && Math.abs(c.s) <= B.half + 0.1;
}

/* the closest upper-surface height to yCur at (x, z) (layers 1–4) — null when none */
export function w4NearestHeight(x, z, yCur) {
  let best = null, bd = Infinity;
  for (let k = 1; k < W4_LAYERS; k++) {
    const h = w4SurfaceAt(k, x, z);
    if (h != null) { const d = Math.abs(h - yCur); if (d < bd) { bd = d; best = h; } }
  }
  return best;
}
