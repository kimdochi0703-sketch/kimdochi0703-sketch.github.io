/* ==========================================================================
   V6 · Wing IV — MULTI-LEVEL WALK SURFACES (shared by architecture.js and museum.js)
   ——————————————————————————————————————————————————————————————————————————
   Three walkable strata:
     layer 0   atrium floor (y = 0) — the existing navQuery ground
     layer 1   2F galleries        — west deck · west landing · east deck · east landing
                                    + ground→2F stair (west, east)
     layer 2   3F galleries        — west deck · west landing · bridge head · east deck
                                    + 2F→3F stair (west) · inclined-free sky bridge at y 11.0
   Every surface is an axis-aligned rectangle with a linear height (decks are flat,
   stairs are linear in z); the sky bridge is a strip in its own rotated frame.
   Heights here are the finished walking surface (the top face of each slab).
   ========================================================================== */

export const W4_ML = {
  H2: 4.6,          // 2F finished floor
  H3: 11.0,         // 3F finished floor and sky-bridge deck
  SLAB: 0.30,       // deck slab + finish thickness (visible underside at H − 0.30)
  RAIL_H: 1.10,     // balustrade height above the walking surface
  STEP: 0.55,       // maximum foot step between neighbouring samples
};

export const W4_DECKS = [
  // ---- 2F (layer 1) ----
  { id: "w2",  layer: 1, x0: 26.45, x1: 29.45, z0: 12.20, z1: 33.00, y: 4.6 },   // west gallery
  { id: "w2l", layer: 1, x0: 29.45, x1: 32.25, z0: 29.50, z1: 33.00, y: 4.6 },   // west stair landing
  { id: "e2",  layer: 1, x0: 54.55, x1: 57.55, z0: 12.20, z1: 33.00, y: 4.6 },   // east gallery
  { id: "e2l", layer: 1, x0: 51.75, x1: 54.55, z0: 29.50, z1: 33.00, y: 4.6 },   // east stair landing
  // ---- 3F (layer 2) ----
  { id: "w3",  layer: 2, x0: 26.45, x1: 29.45, z0: 12.60, z1: 44.50, y: 11.0 },  // west gallery
  { id: "w3l", layer: 2, x0: 29.45, x1: 32.25, z0: 13.00, z1: 18.90, y: 11.0 },  // west stair landing + bridge head
  { id: "w3p", layer: 2, x0: 32.25, x1: 32.95, z0: 16.70, z1: 18.90, y: 11.0 },  // bridge head plate
  { id: "e3",  layer: 2, x0: 54.55, x1: 57.55, z0: 22.60, z1: 46.50, y: 11.0 },  // east gallery (bridge arrival)
];

/* stairs run along z: y = yTop at z0 (north end) → yBot at z1 (south end). Good for both directions. */
export const W4_STAIRS = [
  { id: "swa", layer: 1, x0: 29.45, x1: 32.25, z0: 33.00, z1: 41.20, yTop: 4.6, yBot: 0.0 },  // ground → 2F west
  { id: "swb", layer: 2, x0: 29.45, x1: 32.25, z0: 18.90, z1: 29.90, yTop: 11.0, yBot: 4.6 }, // 2F → 3F west
  { id: "sea", layer: 1, x0: 51.75, x1: 54.55, z0: 33.00, z1: 41.20, yTop: 4.6, yBot: 0.0 },  // ground → 2F east
];

/* sky bridge — straight, level, 2.0 m wide; leaves the west 3F landing plate and lands on the east 3F gallery.
   The centre line passes between the megastructure pillars: at x 33.5 → z 18.50 (pillar cap ends 16.6) and
   at x 50.5 → z 26.66 (between the caps at 23.5 and 31.5) — min clearance to a cap corner 0.23 m.                                    */
export const W4_BRIDGE = {
  layer: 2, ax: 32.25, az: 17.90, bx: 54.55, bz: 28.60, y: 11.0, half: 0.95, tExt: 0.85,
};

export const W4_BRIDGE_LEN = Math.hypot(W4_BRIDGE.bx - W4_BRIDGE.ax, W4_BRIDGE.bz - W4_BRIDGE.az);

export function w4BridgeCoords(x, z) {
  const B = W4_BRIDGE;
  const L = W4_BRIDGE_LEN;
  const ux = (B.bx - B.ax) / L, uz = (B.bz - B.az) / L;
  const px = x - B.ax, pz = z - B.az;
  return { t: px * ux + pz * uz, s: -px * uz + pz * ux, L, ux, uz };
}

/* height of a surface on layer k (1 = 2F, 2 = 3F) at world (x, z); null when (x, z) is off that surface */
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

/* the closest upper-surface height to yCur at (x, z) (layers 1, 2) — null when none */
export function w4NearestHeight(x, z, yCur) {
  let best = null, bd = Infinity;
  for (let k = 1; k <= 2; k++) {
    const h = w4SurfaceAt(k, x, z);
    if (h != null) { const d = Math.abs(h - yCur); if (d < bd) { bd = d; best = h; } }
  }
  return best;
}
