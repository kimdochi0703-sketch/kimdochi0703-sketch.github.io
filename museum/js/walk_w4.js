/* ==========================================================================
   V9 · Wing IV — MULTI-LEVEL WALK SURFACES (shared by architecture.js and museum.js)
   ——————————————————————————————————————————————————————————————————————————
   Seven walkable strata (grid layer index = k) — a split-level promenade carved into the
   two southern corner bays of the hall (SW and SE), interlocked at DIFFERENT half-levels:

     layer 0   atrium floor (y = 0) — the existing navQuery ground
     layer 1   split level 1 — SW / SE flight 1 (0 → 2.3) + S landing 2.3 (the low loggias)
     layer 2   2F galleries (y = 4.6) — west gallery · west 2F landing · east gallery · east 2F landing
                + SW / SE flight 2 (2.3 → 4.6)
     layer 3   split level 2 — SW flight 3 (4.6 → 6.5) + S landing 6.5
                              · SE flight 3 (4.6 → 6.2) + S landing 6.2
     layer 4   split level 3 — SW flight 4 (6.5 → 8.4) + N landing 8.4 (Mezzanine 8.4)
                              · SE flight 4 (6.2 → 7.8) + N landing 7.8 (Mezzanine 7.8)
     layer 5   split level 4 — SW flight 5 (8.4 → 9.7) + S landing 9.7
                              · SE flight 5 (7.8 → 9.4) + S landing 9.4
     layer 6   3F galleries · sky bridge (y = 11.0) — west gallery · west 3F landing · east gallery ·
                east 3F landing + SW / SE flight 6 (9.7 / 9.4 → 11.0)

   Each corner core is one L-free rectangular stair hall attached to the outer walls:
     SW core  x 26.20…30.35 (fin 30.35…30.55 faces the atrium) · z 38.65…47.15
       outer lane (west, against the wall)  x 26.20…28.25
       spine wall                            x 28.25…28.50
       inner lane (atrium side)              x 28.50…30.35
       north landing  z 38.65…40.15  ·  flights  z 40.15…45.65 (5.50 m run)  ·  south landing  z 45.65…47.15
     SE core  x 53.65…57.80 (fin 53.45…53.65) · z 38.65…47.15 — the mirror of the SW core.

   Flight rise per 5.50 m run (all gentle architectural stair-ramps):
     SW  F1 0→2.30 · F2 2.30→4.60 · F3 4.60→6.50 · F4 6.50→8.40 · F5 8.40→9.70 · F6 9.70→11.00
     SE  F1 0→2.30 · F2 2.30→4.60 · F3 4.60→6.20 · F4 6.20→7.80 · F5 7.80→9.40 · F6 9.40→11.00
   The two towers therefore land at different heights (6.5 / 8.4 / 9.7  vs  6.2 / 7.8 / 9.4) — seen across
   the atrium the half-levels interlock.

   Every surface is an axis-aligned rectangle with a linear height (decks are flat, stairs are linear in z);
   the sky bridge is a strip in its own rotated frame. Heights here are the finished walking surface (top face).
   Stairs carry yTop at z0 (north edge) and yBot at z1 (south edge) — the formula is linear, both directions work.
   Each flight's walk rectangle is extended 0.30 m past its LOW end (clamped flat at the low height) so it
   overlaps the landing it departs from: that overlap is the vertical A* edge between the two strata.
   ========================================================================== */

export const W4_LAYERS = 7;

export const W4_ML = {
  H1: 2.3, H2: 4.6, H3: 11.0,  // principal strata (low loggia · 2F galleries · 3F galleries + bridge)
  SLAB: 0.34,                   // deck slab thickness (soffit visible at H − SLAB)
  RAIL_H: 1.06,                 // balustrade / parapet height above the walking surface
  STEP: 0.55,                   // maximum foot step between neighbouring samples
  FOOT_EXT: 0.30,               // low-end overlap of a flight into the landing it departs from
};

/* decks: gal = viewing gallery (elevated work-view spots) · land = landing / split-level loggia */
export const W4_DECKS = [
  // ---- layer 2 · 2F galleries (4.6 m) ----
  { id: "w2",  layer: 2, x0: 26.20, x1: 29.45, z0: 15.30, z1: 38.65, y: 4.6, gal: true },
  { id: "w2n", layer: 2, x0: 26.20, x1: 30.35, z0: 38.65, z1: 40.15, y: 4.6, gal: true, land: true },
  { id: "e2",  layer: 2, x0: 54.55, x1: 57.80, z0: 15.30, z1: 38.65, y: 4.6, gal: true },
  { id: "e2n", layer: 2, x0: 53.65, x1: 57.80, z0: 38.65, z1: 40.15, y: 4.6, gal: true, land: true },
  // ---- layer 6 · 3F galleries (11.0 m) ----
  { id: "w3",  layer: 6, x0: 26.20, x1: 29.45, z0: 15.30, z1: 38.65, y: 11.0, gal: true },
  { id: "w3n", layer: 6, x0: 26.20, x1: 30.35, z0: 38.65, z1: 40.15, y: 11.0, gal: true, land: true },
  { id: "e3",  layer: 6, x0: 54.55, x1: 57.80, z0: 22.60, z1: 38.65, y: 11.0, gal: true },
  { id: "e3n", layer: 6, x0: 53.65, x1: 57.80, z0: 38.65, z1: 40.15, y: 11.0, gal: true, land: true },
  // ---- SW split-level landings ----
  { id: "sw_s1", layer: 1, x0: 26.20, x1: 30.35, z0: 45.65, z1: 47.15, y: 2.3, land: true },   // Loggia 2.3
  { id: "sw_s3", layer: 3, x0: 26.20, x1: 30.35, z0: 45.65, z1: 47.15, y: 6.5, land: true },
  { id: "sw_n4", layer: 4, x0: 26.20, x1: 30.35, z0: 38.65, z1: 40.15, y: 8.4, gal: true, land: true },  // Mezzanine 8.4
  { id: "sw_s5", layer: 5, x0: 26.20, x1: 30.35, z0: 45.65, z1: 47.15, y: 9.7, land: true },
  // ---- SE split-level landings ----
  { id: "se_s1", layer: 1, x0: 53.65, x1: 57.80, z0: 45.65, z1: 47.15, y: 2.3, land: true },   // Loggia 2.3 (east)
  { id: "se_s3", layer: 3, x0: 53.65, x1: 57.80, z0: 45.65, z1: 47.15, y: 6.2, land: true },
  { id: "se_n4", layer: 4, x0: 53.65, x1: 57.80, z0: 38.65, z1: 40.15, y: 7.8, gal: true, land: true },  // Mezzanine 7.8
  { id: "se_s5", layer: 5, x0: 53.65, x1: 57.80, z0: 45.65, z1: 47.15, y: 9.4, land: true },
];

/* stairs run along z: y = yTop at z0 (north edge) → yBot at z1 (south edge), linear both ways.
   z0/z1 include the 0.30 m low-end overlap; w4SurfaceAt clamps the height to [yTop, yBot] there. */
const FE = W4_ML.FOOT_EXT;
export const W4_STAIRS = [
  // ---- SW corner stair hall (west wall side) ----
  { id: "sw1", layer: 1, x0: 28.50, x1: 30.35, z0: 40.15 - FE, z1: 45.65,       yTop: 0.0,  yBot: 2.3  },   // ground → Loggia 2.3 (ascends south)
  { id: "sw2", layer: 2, x0: 26.20, x1: 28.25, z0: 40.15,       z1: 45.65 + FE, yTop: 4.6,  yBot: 2.3  },   // 2.3 → 2F landing (ascends north)
  { id: "sw3", layer: 3, x0: 28.50, x1: 30.35, z0: 40.15 - FE, z1: 45.65,       yTop: 4.6,  yBot: 6.5  },
  { id: "sw4", layer: 4, x0: 26.20, x1: 28.25, z0: 40.15,       z1: 45.65 + FE, yTop: 8.4,  yBot: 6.5  },
  { id: "sw5", layer: 5, x0: 28.50, x1: 30.35, z0: 40.15 - FE, z1: 45.65,       yTop: 8.4,  yBot: 9.7  },
  { id: "sw6", layer: 6, x0: 26.20, x1: 28.25, z0: 40.15,       z1: 45.65 + FE, yTop: 11.0, yBot: 9.7  },
  // ---- SE corner stair hall (east wall side) ----
  { id: "se1", layer: 1, x0: 53.65, x1: 55.50, z0: 40.15 - FE, z1: 45.65,       yTop: 0.0,  yBot: 2.3  },
  { id: "se2", layer: 2, x0: 55.75, x1: 57.80, z0: 40.15,       z1: 45.65 + FE, yTop: 4.6,  yBot: 2.3  },
  { id: "se3", layer: 3, x0: 53.65, x1: 55.50, z0: 40.15 - FE, z1: 45.65,       yTop: 4.6,  yBot: 6.2  },
  { id: "se4", layer: 4, x0: 55.75, x1: 57.80, z0: 40.15,       z1: 45.65 + FE, yTop: 7.8,  yBot: 6.2  },
  { id: "se5", layer: 5, x0: 53.65, x1: 55.50, z0: 40.15 - FE, z1: 45.65,       yTop: 7.8,  yBot: 9.4  },
  { id: "se6", layer: 6, x0: 55.75, x1: 57.80, z0: 40.15,       z1: 45.65 + FE, yTop: 11.0, yBot: 9.4  },
];

/* solid geometry constants of the two stair halls (used by architecture.js — kept here so walk and build agree) */
export const W4_CORE = {
  sw: { x0: 26.20, x1: 30.35, fin0: 30.35, fin1: 30.55, outer: [26.20, 28.25], spine: [28.25, 28.50], inner: [28.50, 30.35], zN0: 38.65, zN1: 40.15, zF0: 40.15, zF1: 45.65, zS0: 45.65, zS1: 47.15 },
  se: { x0: 53.65, x1: 57.80, fin0: 53.45, fin1: 53.65, outer: [55.75, 57.80], spine: [55.50, 55.75], inner: [53.65, 55.50], zN0: 38.65, zN1: 40.15, zF0: 40.15, zF1: 45.65, zS0: 45.65, zS1: 47.15 },
};

/* sky bridge — straight, level, 1.9 m wide; leaves the west 3F gallery edge and lands on the east 3F gallery edge.
   The centre line passes between the megastructure pillars: at x 33.5 → z 19.04 and at x 50.5 → z 26.76 — clear of
   every pillar shaft and of the suspended towers. */
export const W4_BRIDGE = {
  layer: 6, ax: 29.45, az: 17.20, bx: 54.55, bz: 28.60, y: 11.0, half: 0.95, tExt: 0.55,
};

export const W4_BRIDGE_LEN = Math.hypot(W4_BRIDGE.bx - W4_BRIDGE.ax, W4_BRIDGE.bz - W4_BRIDGE.az);

export function w4BridgeCoords(x, z) {
  const B = W4_BRIDGE;
  const L = W4_BRIDGE_LEN;
  const ux = (B.bx - B.ax) / L, uz = (B.bz - B.az) / L;
  const px = x - B.ax, pz = z - B.az;
  return { t: px * ux + pz * uz, s: -px * uz + pz * ux, L, ux, uz };
}

/* height of a surface on layer k at world (x, z); null when off that surface */
export function w4SurfaceAt(layer, x, z) {
  for (let i = 0; i < W4_DECKS.length; i++) {
    const d = W4_DECKS[i];
    if (d.layer === layer && x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) return d.y;
  }
  for (let i = 0; i < W4_STAIRS.length; i++) {
    const s = W4_STAIRS[i];
    if (s.layer === layer && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) {
      const h = s.yTop + (s.yBot - s.yTop) * (z - s.z0) / (s.z1 - s.z0);
      const lo = Math.min(s.yTop, s.yBot), hi = Math.max(s.yTop, s.yBot);
      return Math.max(lo, Math.min(hi, h));            // flat low-end overlap into the landing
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

/* the closest upper-surface height to yCur at (x, z) (layers 1–6) — null when none */
export function w4NearestHeight(x, z, yCur) {
  let best = null, bd = Infinity;
  for (let k = 1; k < W4_LAYERS; k++) {
    const h = w4SurfaceAt(k, x, z);
    if (h != null) { const d = Math.abs(h - yCur); if (d < bd) { bd = d; best = h; } }
  }
  return best;
}
