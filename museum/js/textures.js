/* ==========================================================================
   Lee Ji Hwan — A Museum in Three Wings · V2 «Chambers of Compressed Light»
   procedural textures & materials
   No external texture, model, HDR or font file is loaded. Every surface and
   every wall text is drawn on a 2D canvas at run time:
     · Court & arrival — board-formed dark concrete, honed black basalt
     · Wing I          — dark concrete + one luminous pale lime-plaster niche
     · Wing II         — rough dark lime plaster, dark honed stone floor
     · Wing III        — Vals-like layered gneiss, charred timber, dark oak
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";
import { SERIES, SITE, FACTS } from "./data.js";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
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

const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Liberation Serif","Times New Roman","Noto Serif CJK KR","AppleMyungjo",serif';
const SANS = '"Helvetica Neue",Helvetica,"Inter","Segoe UI",Roboto,"Liberation Sans","Noto Sans CJK KR","Apple SD Gothic Neo",Arial,sans-serif';

/* -------------------------------------------------------------- surfaces */

function surfaceTexture(renderer, o) {
  const S = o.size || 512;
  const c = canvas(S, S);
  const ctx = c.getContext("2d");
  const r = rng(o.seed || 1);

  ctx.fillStyle = o.base;
  ctx.fillRect(0, 0, S, S);

  // soft mottles, wrapped so the tile repeats without hard seams
  const n = o.mottles == null ? 90 : o.mottles;
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S;
    const rad = (0.04 + Math.pow(r(), 1.8) * 0.32) * S;
    const col = r() > 0.5 ? o.light : o.dark;
    const a = (o.mottleAlpha || 0.05) * (0.5 + r() * 0.8);
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (x + ox + rad < 0 || x + ox - rad > S || y + oy + rad < 0 || y + oy - rad > S) continue;
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        g.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
  }

  // faint vertical streaks
  if (o.streaks) {
    for (let i = 0; i < o.streaks; i++) {
      const x = r() * S, w = 1 + r() * 3;
      ctx.fillStyle = `rgba(${r() > 0.5 ? o.light : o.dark},${(0.015 + r() * 0.03).toFixed(3)})`;
      ctx.fillRect(x, 0, w, S);
    }
  }

  // board-form seams + tie holes (board-formed concrete)
  if (o.seams) {
    const step = S / (o.seamsPer || 2);
    ctx.lineWidth = Math.max(1, S / 380);
    for (let i = 0; i < o.seamsPer; i++) {
      const p = Math.round(i * step) + 0.5;
      ctx.strokeStyle = "rgba(0,0,0,0.20)";
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.055)";
      ctx.beginPath(); ctx.moveTo(0, p + 2); ctx.lineTo(S, p + 2); ctx.stroke();
      if (o.verticalSeams) {
        ctx.strokeStyle = "rgba(0,0,0,0.11)";
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
      }
    }
  }
  if (o.tieHoles) {
    const n2 = o.tieHoles;
    const cell = S / n2;
    for (let iy = 0; iy < n2; iy++) {
      for (let ix = 0; ix < n2; ix++) {
        const x = cell * (ix + 0.5), y = cell * (iy + 0.5);
        ctx.fillStyle = "rgba(0,0,0,0.26)";
        ctx.beginPath(); ctx.arc(x, y, S / 115, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath(); ctx.arc(x, y, S / 260, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.10)";
        ctx.lineWidth = Math.max(1, S / 512);
        ctx.beginPath(); ctx.arc(x, y, S / 100, 0.4, 2.2); ctx.stroke();
      }
    }
  }

  // layered stone courses (Vals gneiss)
  if (o.strata) {
    let y = 0;
    while (y < S) {
      const h = Math.max(4, Math.round((0.035 + r() * 0.085) * S));
      const tone = (r() - 0.5) * 2;
      const lv = (o.strataBase || 58) + tone * 14;
      ctx.fillStyle = `rgb(${Math.round(lv + 4)},${Math.round(lv + 2)},${Math.round(lv - 3)})`;
      ctx.fillRect(0, y, S, h);
      const joints = r() > 0.45 ? 2 : 1;
      for (let j = 0; j < joints; j++) {
        const x = r() * S;
        ctx.fillStyle = "rgba(6,6,6,0.6)";
        ctx.fillRect(x, y, 1.6, h);
        ctx.fillStyle = "rgba(200,192,176,0.12)";
        ctx.fillRect(x + 2, y, 1, h);
      }
      ctx.fillStyle = `rgba(${r() > 0.5 ? o.light : o.dark},${(0.06 + r() * 0.09).toFixed(3)})`;
      ctx.fillRect(0, y + (r() * h * 0.6), S, 1 + r() * 2);
      ctx.fillStyle = "rgba(4,4,4,0.68)";
      ctx.fillRect(0, y, S, 1.6);
      ctx.fillStyle = "rgba(212,204,186,0.10)";
      ctx.fillRect(0, y + 2, S, 1);
      y += h;
    }
    for (let i = 0; i < (o.flecks || 300); i++) {
      ctx.fillStyle = `rgba(220,212,194,${(0.08 + r() * 0.3).toFixed(3)})`;
      const s = 0.6 + r() * 1.8;
      ctx.fillRect(r() * S, r() * S, s, s);
    }
  }

  // timber slats (running along the planks)
  if (o.slats) {
    const count = o.slats;
    const sw = S / count;
    for (let i = 0; i < count; i++) {
      const tone = (r() - 0.5) * 2;
      const rr = (o.slatBase || 54) + tone * 12, gg = (o.slatBase || 54) * 0.74 + tone * 9, bb = (o.slatBase || 54) * 0.5 + tone * 6;
      ctx.fillStyle = `rgb(${Math.round(rr)},${Math.round(gg)},${Math.round(bb)})`;
      ctx.fillRect(i * sw, 0, sw - 2, S);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = `rgba(${r() > 0.5 ? "138,106,68" : "10,8,6"},${(0.05 + r() * 0.10).toFixed(3)})`;
        ctx.fillRect(i * sw + r() * (sw - 3), 0, 1 + r() * 2.5, S);
      }
      ctx.fillStyle = "rgba(4,3,2,0.86)";
      ctx.fillRect(i * sw + sw - 2, 0, 2, S);
    }
  }

  // terracotta brick courses (Wing IV — the polygonal drum)
  if (o.bricks) {
    const rowsN = o.bricksRows || 16;
    const colsN = o.bricksCols || 6;
    const bh = S / rowsN, bw = S / colsN;
    const bb = o.brickBase || [128, 60, 40];
    ctx.fillStyle = o.mortar || "rgb(26,17,13)";
    ctx.fillRect(0, 0, S, S);
    for (let ry = 0; ry < rowsN; ry++) {
      const off = (ry % 2) * bw * 0.5;
      for (let bx = -1; bx <= colsN; bx++) {
        const x = bx * bw + off, y = ry * bh;
        const tone = (r() - 0.5) * 2;
        const rr = Math.round(bb[0] + tone * 24), gg = Math.round(bb[1] + tone * 13), bl = Math.round(bb[2] + tone * 9);
        ctx.fillStyle = `rgb(${rr},${gg},${bl})`;
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(${r() > 0.5 ? "255,190,150" : "18,8,5"},${(0.03 + r() * 0.05).toFixed(3)})`;
          ctx.fillRect(x + 2, y + 2 + r() * (bh - 4), bw - 4, 1);
        }
        ctx.fillStyle = "rgba(255,196,150,0.06)";
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, 1.5);
      }
    }
  }

  // floor tile joints
  if (o.tiles) {
    const step = S / o.tiles;
    ctx.lineWidth = Math.max(1, S / 400);
    for (let i = 0; i < o.tiles; i++) {
      const p = Math.round(i * step) + 0.5;
      ctx.strokeStyle = o.tileColor || "rgba(0,0,0,0.24)";
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    }
  }

  // grain
  if (o.grain) {
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = (r() - 0.5) * o.grain;
      d[i] += g; d[i + 1] += g; d[i + 2] += g;
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/* --------------------------------------------------------------- sky env */

function environmentTexture(renderer) {
  const c = canvas(1024, 512);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#57524a");
  g.addColorStop(0.3, "#2c2a27");
  g.addColorStop(0.5, "#141312");
  g.addColorStop(0.62, "#0b0b0a");
  g.addColorStop(1.0, "#050505");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  const sg = ctx.createRadialGradient(320, 120, 0, 320, 120, 220);
  sg.addColorStop(0, "rgba(255,240,215,0.75)");
  sg.addColorStop(1, "rgba(255,240,215,0)");
  ctx.fillStyle = sg;
  ctx.fillRect(40, 0, 560, 340);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function glowTexture() {
  const S = 128;
  const c = canvas(S, S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.85)");
  g.addColorStop(0.45, "rgba(255,255,255,0.22)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ----------------------------------------------------------- typography */

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur); cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function spaced(ctx, text, x, y, spacing, align) {
  if (ctx.letterSpacing !== undefined) {
    ctx.letterSpacing = spacing + "px";
    ctx.textAlign = align || "left";
    ctx.fillText(text, x, y);
    ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    return;
  }
  const chars = [...text];
  let total = 0;
  for (const ch of chars) total += ctx.measureText(ch).width + spacing;
  total -= spacing;
  let cx = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
  ctx.textAlign = "left";
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function toTex(c, renderer, aniso = 8) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(aniso, renderer ? renderer.capabilities.getMaxAnisotropy() : 8);
  tex.needsUpdate = true;
  return tex;
}

/* ---------------------------------------------------------- work labels */

export function makeLabelTexture(work) {
  const W = 1024, H = 512;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#efece4";
  ctx.fillRect(0, 0, W, H);
  const r = rng(work.seq * 131 + 7);
  ctx.fillStyle = "rgba(120,112,100,0.05)";
  for (let i = 0; i < 900; i++) ctx.fillRect(r() * W, r() * H, 1.4, 1.4);

  const ink = "#181613";
  const soft = "rgba(24,22,19,0.64)";
  const accent = "#7a5a35";

  ctx.fillStyle = accent;
  ctx.font = `400 30px ${SANS}`;
  spaced(ctx, work.no, 52, 70, 3);

  ctx.fillStyle = soft;
  ctx.font = `400 25px ${SANS}`;
  ctx.textAlign = "right";
  spaced(ctx, work.year, W - 52, 70, 2.5, "right");
  ctx.textAlign = "left";

  ctx.fillStyle = ink;
  ctx.font = `400 38px ${SERIF}`;
  let lines = wrapLines(ctx, work.title.en, W - 104);
  let y = 130;
  for (const ln of lines) { ctx.fillText(ln, 50, y); y += 43; }

  ctx.font = `400 28px ${SERIF}`;
  ctx.fillStyle = "rgba(24,22,19,0.85)";
  ctx.fillText(work.title.ko, 52, y + 4);
  y += 46;

  ctx.strokeStyle = "rgba(24,22,19,0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(W - 52, y); ctx.stroke();
  y += 36;

  ctx.fillStyle = soft;
  ctx.font = `400 22px ${SANS}`;
  ctx.fillText(work.medium.en + " · " + work.medium.ko, 52, y); y += 32;
  if (work.unrecorded) {
    // honest: no listed size — never invent centimetres
    ctx.fillStyle = accent;
    ctx.font = `500 24px ${SANS}`;
    ctx.fillText("치수 미기록 · Dimensions unrecorded", 52, y); y += 32;
    ctx.fillStyle = soft;
    ctx.font = `400 21px ${SANS}`;
    ctx.fillText("archive scale · long side 56 cm · image aspect kept", 52, y); y += 30;
  } else {
    ctx.fillText(work.dims.en, 52, y); y += 32;
    ctx.fillText(work.dims.ko, 52, y); y += 30;
  }

  ctx.fillStyle = "rgba(24,22,19,0.42)";
  ctx.font = `400 20px ${SANS}`;
  ctx.fillText("studio-ezy.com · " + SERIES[work.series].name.en, 52, H - 34);

  return toTex(c, null, 8);
}

/* ------------------------------------------- small archive tag (Wing IV) */

export function makeArchiveTagTexture(work) {
  const W = 512, H = 192;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#15100c";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(198,164,112,0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = "rgba(198,164,112,0.95)";
  ctx.font = `500 40px ${SANS}`;
  spaced(ctx, work.no, 26, 62, 2);
  ctx.fillStyle = "rgba(238,232,218,0.92)";
  ctx.font = `400 34px ${SERIF}`;
  const t = work.title.en.length > 26 ? work.title.en.slice(0, 25) + "…" : work.title.en;
  ctx.fillText(t, 26, 116);
  ctx.fillStyle = work.unrecorded ? "rgba(214,170,110,0.9)" : "rgba(226,219,204,0.55)";
  ctx.font = `400 24px ${SANS}`;
  ctx.fillText(work.unrecorded ? "치수 미기록 · unrecorded" : work.year, 26, 162);
  return toTex(c, null, 8);
}

/* ------------------------------------- the court title wall (engraved) */
export function makeTitleWallTexture() {
  const W = 1400, H = 700;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const ink = "rgba(234,228,214,0.94)";
  const soft = "rgba(226,219,204,0.62)";
  const accent = "rgba(198,164,112,0.95)";

  ctx.fillStyle = soft;
  ctx.font = `400 20px ${SANS}`;
  spaced(ctx, "LEE JI HWAN   ·   STUDIO-EZY.COM", 62, 58, 4);

  ctx.fillStyle = ink;
  ctx.font = `400 100px ${SERIF}`;
  ctx.fillText("네 개의 관", 52, 168);

  ctx.fillStyle = accent;
  ctx.font = `400 32px ${SERIF}`;
  spaced(ctx, "FOUR WINGS  ·  1,632 WORKS", 60, 222, 5);
  ctx.fillStyle = soft;
  ctx.font = `400 21px ${SANS}`;
  spaced(ctx, "2020 – 2026", 62, 256, 3);

  ctx.fillStyle = accent;
  ctx.fillRect(60, 282, 72, 3);
  ctx.strokeStyle = "rgba(226,219,204,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(60, 300); ctx.lineTo(W - 60, 300); ctx.stroke();

  const rows = [
    ["I", "FRAME · TANIGUCHI", "제1관 · 《Frame》", "1 work · 2026 — the 14° glass passage & the luminous niche"],
    ["II", "DELEGATED CONSCIOUSNESS · KAHN + CHIPPERFIELD", "제2관 · 《위임된 의식》", "23 works · 2026 — four cycloid-vault chambers"],
    ["III", "TREMORS · FIELD AND VOID · SILHOUETTE · ZUMTHOR", "제3관 · 물성실", "12 works · 2020–2024 — gneiss & charred timber"],
    ["IV", "THE INVENTORY · OMA / KOOLHAAS", "제4관 · 전작 아카이브 홀", "1,632 works · 2020–2026 — floor to ceiling in a 12-sided steel hall"],
  ];
  let y = 344;
  for (const [n, en, kr, sub] of rows) {
    ctx.fillStyle = accent;
    ctx.font = `400 30px ${SERIF}`;
    ctx.fillText(n, 62, y);
    ctx.fillStyle = ink;
    ctx.font = `400 ${en.length > 38 ? 24 : 28}px ${SERIF}`;
    spaced(ctx, en, 128, y, 2.2);
    ctx.fillStyle = soft;
    ctx.font = `400 22px ${SERIF}`;
    ctx.fillText(kr, 130, y + 32);
    ctx.fillStyle = "rgba(226,219,204,0.46)";
    ctx.font = `400 18px ${SANS}`;
    ctx.fillText(sub, 130, y + 58);
    ctx.strokeStyle = "rgba(226,219,204,0.14)";
    ctx.beginPath(); ctx.moveTo(60, y + 74); ctx.lineTo(W - 60, y + 74); ctx.stroke();
    y += 80;
  }

  ctx.fillStyle = "rgba(226,219,204,0.44)";
  ctx.font = `400 17px ${SANS}`;
  ctx.fillText("32 works at their listed H × W cm · 1,600 works at archive scale (long side 56 cm), marked 치수 미기록 (Dimensions unrecorded)", 62, H - 14);

  return toTex(c, null, 8);
}

/* ---------------------------------------------- Wing IV TOTAL WORKS plaque */
export function makeStatsTexture() {
  const W = 1400, H = 800;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const ink = "rgba(240,232,216,0.96)";
  const soft = "rgba(232,222,204,0.68)";
  const accent = "rgba(214,176,120,0.98)";

  ctx.fillStyle = accent;
  ctx.font = `400 24px ${SANS}`;
  spaced(ctx, "WING IV   ·   THE INVENTORY   ·   OMA / KOOLHAAS", 60, 58, 4);

  ctx.fillStyle = ink;
  ctx.font = `400 138px ${SERIF}`;
  ctx.fillText("1,632", 54, 196);
  ctx.font = `400 52px ${SERIF}`;
  ctx.fillText("TOTAL WORKS", 430, 142);
  ctx.fillStyle = soft;
  ctx.font = `400 30px ${SERIF}`;
  ctx.fillText("1,603 works · 2020–2026   +   29 album artwork", 432, 190);

  ctx.strokeStyle = "rgba(232,222,204,0.26)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(60, 232); ctx.lineTo(W - 60, 232); ctx.stroke();

  // by year (all works; an album cover is counted in its own year)
  const yrs = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"];
  let x = 62;
  for (const yr of yrs) {
    ctx.fillStyle = accent;
    ctx.font = `400 24px ${SANS}`;
    ctx.fillText(yr, x, 278);
    ctx.fillStyle = ink;
    ctx.font = `400 46px ${SERIF}`;
    ctx.fillText(String(FACTS.years[yr] || 0), x, 328);
    x += 186;
  }

  ctx.strokeStyle = "rgba(232,222,204,0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(60, 356); ctx.lineTo(W - 60, 356); ctx.stroke();

  const rows = [
    ["23", "Delegated Consciousness", "위임된 의식"],
    ["1", "Frame", "Frame"],
    ["7", "Tremors of Countless Particles", "무수한 입자의 떨림"],
    ["9", "Silhouette", "실루엣"],
    ["8", "Like a Bird with a Broken Leg", "다리가 부러진 새처럼"],
    ["8", "Fragments", "편린"],
    ["20", "Short series", "소연작 모음"],
    ["29", "Album artwork", "앨범 아트워크"],
    ["1,527", "Year groups 2020–2026", "연도 구분 2020–2026"],
  ];
  for (let i = 0; i < rows.length; i++) {
    const col = i < 5 ? 0 : 1;
    const row = i < 5 ? i : i - 5;
    const bx = col === 0 ? 60 : 740;
    const by = 410 + row * 44;
    ctx.fillStyle = accent;
    ctx.font = `400 32px ${SERIF}`;
    ctx.textAlign = "right";
    ctx.fillText(rows[i][0], bx + 96, by);
    ctx.textAlign = "left";
    ctx.fillStyle = ink;
    ctx.font = `400 25px ${SERIF}`;
    ctx.fillText(rows[i][1], bx + 112, by - 4);
    ctx.fillStyle = soft;
    ctx.font = `400 22px ${SERIF}`;
    ctx.fillText(rows[i][2], bx + 112, by + 22);
  }

  ctx.strokeStyle = "rgba(232,222,204,0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(60, H - 128); ctx.lineTo(W - 60, H - 128); ctx.stroke();
  ctx.fillStyle = "rgba(232,222,204,0.70)";
  ctx.font = `400 24px ${SANS}`;
  ctx.fillText("실측 32점은 기재 치수(H × W) 그대로  ·  치수 미기록 1,600점은 아카이브 스케일(긴 변 56 cm)", 60, H - 86);
  ctx.fillStyle = "rgba(232,222,204,0.50)";
  ctx.font = `400 22px ${SERIF}`;
  ctx.fillText("32 works hang at their listed dimensions (H × W)  ·  1,600 at archive scale, dimensions unrecorded (치수 미기록)", 60, H - 44);
  return toTex(c, null, 8);
}

/* ------------------------------------------- year / section header band */
export function makeYearHeaderTexture(sec, count, total) {
  const W = 1024, H = 128;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const ink = "rgba(236,229,214,0.95)";
  const accent = "rgba(214,176,120,0.98)";
  const soft = "rgba(232,222,204,0.62)";
  if (sec === "album") {
    ctx.fillStyle = accent;
    ctx.font = `400 22px ${SANS}`;
    spaced(ctx, "ALBUM ARTWORK  ·  앨범 아트워크", 8, 36, 3);
    ctx.fillStyle = ink;
    ctx.font = `400 52px ${SERIF}`;
    ctx.fillText("29 album covers", 6, 100);
    ctx.fillStyle = soft;
    ctx.font = `400 26px ${SANS}`;
    ctx.textAlign = "right";
    ctx.fillText("29 works · 2020–2026", W - 8, 96);
    ctx.textAlign = "left";
    return toTex(c, null, 8);
  }
  ctx.fillStyle = accent;
  ctx.font = `400 84px ${SERIF}`;
  ctx.fillText(sec, 4, 96);
  ctx.fillStyle = ink;
  ctx.font = `400 34px ${SERIF}`;
  ctx.fillText(total + " works", 250, 92);
  ctx.fillStyle = soft;
  ctx.font = `400 25px ${SANS}`;
  ctx.textAlign = "right";
  ctx.fillText("이 벽면 " + count + "점 · this wall " + count, W - 8, 92);
  ctx.textAlign = "left";
  return toTex(c, null, 8);
}

/* ------------------------------------------- series intro walls (texts) */

export function makeSeriesIntroTexture(seriesKey) {
  const s = SERIES[seriesKey];
  const W = 1024, H = seriesKey === "cc" ? 1024 : 768;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  const ink = "rgba(232,226,212,0.92)";
  const soft = "rgba(226,219,204,0.62)";
  const accent = "rgba(198,164,112,0.95)";

  let y = 70;
  ctx.fillStyle = accent;
  ctx.font = `400 22px ${SANS}`;
  spaced(ctx, s.meta.en.toUpperCase(), 70, y, 3.4);

  y += 76;
  ctx.fillStyle = ink;
  ctx.font = `400 ${seriesKey === "tp" ? 50 : 62}px ${SERIF}`;
  ctx.fillText(s.name.en, 66, y);
  y += 56;
  ctx.fillStyle = soft;
  ctx.font = `400 33px ${SERIF}`;
  ctx.fillText(s.name.ko + " — " + s.sub.ko, 68, y);
  y += 22;
  ctx.strokeStyle = "rgba(226,219,204,0.24)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(68, y); ctx.lineTo(W - 68, y); ctx.stroke();
  y += 48;

  ctx.fillStyle = "rgba(232,226,212,0.82)";
  for (const p of s.text.en) {
    ctx.font = `400 25px ${SERIF}`;
    const lines = wrapLines(ctx, p, W - 136);
    for (const ln of lines) { ctx.fillText(ln, 68, y); y += 34; }
    y += 8;
  }
  y += 6;
  ctx.fillStyle = "rgba(232,226,212,0.70)";
  for (const p of s.text.ko) {
    ctx.font = `400 25px ${SERIF}`;
    const lines = wrapLines(ctx, p, W - 136);
    for (const ln of lines) { ctx.fillText(ln, 68, y); y += 35; }
    y += 10;
  }

  y = H - 86;
  ctx.strokeStyle = "rgba(226,219,204,0.2)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(68, y - 30); ctx.lineTo(W - 68, y - 30); ctx.stroke();
  ctx.fillStyle = soft;
  ctx.font = `400 21px ${SANS}`;
  let foot = "studio-ezy.com · " + s.name.en;
  let footKo = "";
  if (seriesKey === "cc") {
    foot = "23 works — 12 hung at their listed size · 11 unrecorded, archive scale (long side 56 cm)";
    footKo = "23점 중 치수 기재 12점은 실측 그대로, 치수 미기록 11점은 아카이브 스케일(긴 변 56 cm)로.";
  } else if (seriesKey === "tp") {
    foot = "7 works, 2023–2024 — all hung at their listed size (H × W)";
    footKo = "2023–2024년 7점 — 모두 기재된 실측 치수 그대로.";
  } else if (seriesKey === "frame") {
    foot = "1 work, 2026 — hung at its listed size, 90 × 120 cm";
    footKo = "2026년 1점 — 기재된 실측 치수 90 × 120 cm 그대로.";
  } else if (seriesKey === "sil") {
    foot = "4 works from the 2020 Silhouette series (ig324, ig327, ig330, ig335) — dimensions unrecorded";
    footKo = "2020년 《실루엣》 연작 중 4점(ig324, ig327, ig330, ig335) — 치수 미기록, 아카이브 스케일.";
  } else if (seriesKey === "fv") {
    foot = "1 work (two panels), 2026 — hung at its listed size, 33.4 × 24.2 cm";
    footKo = "2026년 1점(두 패널) — 기재된 실측 치수 33.4 × 24.2 cm 그대로.";
  }
  ctx.fillText(foot, 68, y);
  if (footKo) {
    ctx.font = `400 21px ${SERIF}`;
    ctx.fillText(footKo, 68, y + 30);
  }
  return toTex(c, null, 8);
}

/* -------------------------------------------------- court portal plates */

export function makePortalPlateTexture(numeral, en, ko) {
  const W = 1024, H = 320;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(198,164,112,0.95)";
  ctx.font = `400 132px ${SERIF}`;
  ctx.fillText(numeral, 10, 190);
  ctx.fillStyle = "rgba(234,228,214,0.94)";
  ctx.font = `400 58px ${SERIF}`;
  const x0 = numeral.length > 2 ? 250 : 180;
  ctx.fillText(en, x0, 126);
  ctx.fillStyle = "rgba(226,219,204,0.62)";
  ctx.font = `400 38px ${SERIF}`;
  ctx.fillText(ko, x0 + 2, 190);
  ctx.strokeStyle = "rgba(226,219,204,0.26)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0 + 2, 232); ctx.lineTo(W - 24, 232); ctx.stroke();
  return toTex(c, null, 8);
}

/* ------------------------------------------ small chamber / room plates */

export function makeChamberPlateTexture(top, en, kr) {
  const W = 1024, H = 256;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(198,164,112,0.95)";
  ctx.font = `400 24px ${SANS}`;
  spaced(ctx, top, 16, 50, 3.2);
  ctx.fillStyle = "rgba(234,228,214,0.94)";
  ctx.font = `400 62px ${SERIF}`;
  ctx.fillText(en, 14, 132);
  ctx.fillStyle = "rgba(226,219,204,0.60)";
  ctx.font = `400 38px ${SERIF}`;
  ctx.fillText(kr, 16, 190);
  ctx.strokeStyle = "rgba(226,219,204,0.26)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(16, 218); ctx.lineTo(W - 20, 218); ctx.stroke();
  return toTex(c, null, 8);
}

/* ----------------------------------------------------- export: textures */

export function createTextures(renderer) {
  const t = {};

  /* board-formed dark concrete — arrival corridor, court, Wing I */
  t.concreteDeep = surfaceTexture(renderer, {
    seed: 11, base: "rgb(74,72,68)", light: "104,100,93", dark: "40,38,36",
    mottles: 130, mottleAlpha: 0.08, seams: true, seamsPer: 2, verticalSeams: true,
    tieHoles: 2, grain: 7,
  });
  t.concreteDark = surfaceTexture(renderer, {
    seed: 23, base: "rgb(92,89,84)", light: "124,119,110", dark: "50,48,45",
    mottles: 120, mottleAlpha: 0.075, seams: true, seamsPer: 2, verticalSeams: true,
    tieHoles: 2, grain: 7,
  });

  /* honed black basalt floor (court, arrival, Wing I) */
  t.basaltFloor = surfaceTexture(renderer, {
    seed: 31, base: "rgb(44,44,45)", light: "70,70,72", dark: "22,22,23",
    mottles: 100, mottleAlpha: 0.07, tiles: 2, tileColor: "rgba(0,0,0,0.30)", grain: 5,
  });

  /* pale lime plaster — the one luminous niche of Wing I */
  t.limePlaster = surfaceTexture(renderer, {
    seed: 41, base: "rgb(228,221,206)", light: "246,240,228", dark: "196,188,172",
    mottles: 80, mottleAlpha: 0.05, streaks: 60, grain: 4,
  });

  /* rough dark lime plaster — Wing II chambers */
  t.roughPlaster = surfaceTexture(renderer, {
    seed: 43, base: "rgb(62,59,53)", light: "90,85,76", dark: "30,28,25",
    mottles: 150, mottleAlpha: 0.085, streaks: 90, grain: 9,
  });

  /* dark honed stone floor — Wing II */
  t.darkStoneFloor = surfaceTexture(renderer, {
    seed: 51, base: "rgb(56,55,52)", light: "82,80,76", dark: "30,29,27",
    mottles: 110, mottleAlpha: 0.07, tiles: 2, tileColor: "rgba(0,0,0,0.26)", grain: 6,
  });

  /* Vals-like layered gneiss — Wing III walls */
  t.gneiss = surfaceTexture(renderer, {
    seed: 61, base: "rgb(62,60,55)", light: "132,126,112", dark: "10,10,9",
    strata: true, strataBase: 54, flecks: 420, grain: 6,
  });
  t.gneissFloor = surfaceTexture(renderer, {
    seed: 71, base: "rgb(50,49,46)", light: "84,82,76", dark: "22,21,20",
    mottles: 90, mottleAlpha: 0.07, tiles: 2, tileColor: "rgba(0,0,0,0.32)", grain: 5,
  });

  /* charred timber ceiling + dark oak floor — Wing III Room C */
  t.charTimber = surfaceTexture(renderer, {
    seed: 81, base: "rgb(44,35,26)", light: "104,80,54", dark: "10,8,6",
    slats: 14, slatBase: 58, grain: 4,
  });
  t.oakFloor = surfaceTexture(renderer, {
    seed: 91, base: "rgb(66,52,39)", light: "102,82,60", dark: "32,25,18",
    mottles: 80, mottleAlpha: 0.06, streaks: 80, tiles: 2, tileColor: "rgba(8,6,4,0.38)", grain: 5,
  });

  /* Wing IV — OMA / KOOLHAAS · THE INVENTORY — dark steel & concrete archive hall (no brick, no terracotta) */
  t.archiveWall = surfaceTexture(renderer, {
    seed: 101, base: "rgb(70,70,74)", light: "108,108,114", dark: "30,30,33",
    mottles: 100, mottleAlpha: 0.06, seams: true, seamsPer: 3, verticalSeams: true, grain: 5,
  });
  t.steelDark = surfaceTexture(renderer, {
    seed: 103, base: "rgb(46,47,52)", light: "96,99,106", dark: "14,14,16",
    mottles: 70, mottleAlpha: 0.05, streaks: 260, grain: 3,
  });
  t.archiveFloor = surfaceTexture(renderer, {
    seed: 107, base: "rgb(54,54,58)", light: "84,84,90", dark: "22,22,24",
    mottles: 100, mottleAlpha: 0.055, tiles: 2, tileColor: "rgba(0,0,0,0.26)", grain: 4,
  });
  t.steelTread = surfaceTexture(renderer, {
    seed: 109, base: "rgb(32,33,36)", light: "74,76,82", dark: "8,8,10",
    mottles: 40, mottleAlpha: 0.05, streaks: 120, grain: 3,
  });

  /* Chipperfield / Kahn — honed travertine (Wing II floor + plinths) */
  t.travertine = surfaceTexture(renderer, {
    seed: 111, base: "rgb(150,138,118)", light: "196,182,158", dark: "96,86,72",
    mottles: 110, mottleAlpha: 0.075, streaks: 70, tiles: 1, tileColor: "rgba(40,32,24,0.16)", grain: 6,
  });
  t.travertineBand = surfaceTexture(renderer, {
    seed: 113, base: "rgb(134,122,104)", light: "180,166,144", dark: "84,74,62",
    mottles: 90, mottleAlpha: 0.08, seams: true, seamsPer: 1, verticalSeams: false, grain: 6,
  });

  t.glow = glowTexture();
  t.env = environmentTexture(renderer);

  return t;
}

/* ----------------------------------------------------- export: materials */

export function createMaterials(renderer, t) {
  const std = (map, o) => new THREE.MeshStandardMaterial(Object.assign({
    map, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.28,
  }, o));

  const m = {};

  /* court, arrival, links */
  m.courtFloor = std(t.basaltFloor, { roughness: 0.3, metalness: 0.06, envMapIntensity: 0.6 });
  m.courtWall = std(t.concreteDeep, { roughness: 0.6, envMapIntensity: 0.28 });
  m.arrivalWall = std(t.concreteDeep, { color: 0xa8a6a2, roughness: 0.64, envMapIntensity: 0.24 });
  m.linkWall = std(t.concreteDark, { color: 0x8f8d89, roughness: 0.66, envMapIntensity: 0.2 });
  m.blade = std(t.concreteDeep, { color: 0xc9c7c2, roughness: 0.58, envMapIntensity: 0.3 });

  /* Wing I */
  m.w1Wall = std(t.concreteDark, { color: 0x9d9a95, roughness: 0.68, envMapIntensity: 0.24 });
  m.w1Floor = std(t.basaltFloor, { roughness: 0.34, metalness: 0.05, envMapIntensity: 0.5 });
  m.limePlaster = std(t.limePlaster, { roughness: 0.95, envMapIntensity: 0.12 });

  /* Wing II */
  m.w2Wall = std(t.roughPlaster, { roughness: 0.9, envMapIntensity: 0.14 });
  m.w2Floor = std(t.travertine, { roughness: 0.46, metalness: 0.03, envMapIntensity: 0.42 });
  m.vault = std(t.roughPlaster, { color: 0xd6d2c8, roughness: 0.86, envMapIntensity: 0.16 });
  m.travertine = std(t.travertineBand, { roughness: 0.52, envMapIntensity: 0.35 });
  m.reflector = new THREE.MeshStandardMaterial({ color: 0xc9c4b6, roughness: 0.36, metalness: 0.58, envMapIntensity: 0.8, emissive: 0x4a4132, emissiveIntensity: 0.26, side: THREE.DoubleSide });

  /* Wing IV — OMA / KOOLHAAS: dark concrete, black steel, tread steel */
  m.archiveWall = std(t.archiveWall, { roughness: 0.64, metalness: 0.04, envMapIntensity: 0.22 });
  m.archiveFloor = std(t.archiveFloor, { roughness: 0.34, metalness: 0.08, envMapIntensity: 0.5 });
  m.archiveSteel = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.38, metalness: 0.82, envMapIntensity: 0.75 });
  m.archiveSteelDeck = std(t.steelDark, { color: 0xb4b8c2, roughness: 0.46, metalness: 0.55, envMapIntensity: 0.7 });
  m.archiveRamp = std(t.steelTread, { color: 0xb8bcc6, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.65 });
  m.archiveRoof = std(t.steelDark, { color: 0xffffff, roughness: 0.68, metalness: 0.1, envMapIntensity: 0.55, emissive: 0x24262c, emissiveIntensity: 1.0, side: THREE.DoubleSide });
  m.archiveGrid = new THREE.MeshStandardMaterial({ color: 0x212227, roughness: 0.42, metalness: 0.78, envMapIntensity: 0.6 });
  m.brass = new THREE.MeshStandardMaterial({ color: 0xc6a470, roughness: 0.38, metalness: 0.72, envMapIntensity: 0.8 });

  /* Taniguchi — glass, steel, water */
  m.steel = new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.34, metalness: 0.82, envMapIntensity: 0.8 });
  m.glass = new THREE.MeshStandardMaterial({ color: 0xbfd0d4, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.16, envMapIntensity: 1.0, depthWrite: false, side: THREE.DoubleSide });
  m.canopy = new THREE.MeshStandardMaterial({ color: 0x9e9b93, roughness: 0.52, metalness: 0.32, envMapIntensity: 0.3 });

  /* Wing III */
  m.gneiss = std(t.gneiss, { roughness: 0.8, envMapIntensity: 0.22 });
  m.gneissFloor = std(t.gneissFloor, { roughness: 0.38, metalness: 0.05, envMapIntensity: 0.5 });
  m.timberCeil = std(t.charTimber, { roughness: 0.72, envMapIntensity: 0.2 });
  m.oakFloor = std(t.oakFloor, { roughness: 0.42, metalness: 0.03, envMapIntensity: 0.5 });

  /* common */
  m.frameDark = new THREE.MeshStandardMaterial({ color: 0x151413, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.5 });
  m.frameOak = new THREE.MeshStandardMaterial({ color: 0x8b7350, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.4 });
  m.benchStone = std(t.concreteDark, { color: 0x77756f, roughness: 0.5, envMapIntensity: 0.3 });
  m.benchOak = new THREE.MeshStandardMaterial({ color: 0x6e5a41, roughness: 0.6, metalness: 0.03, envMapIntensity: 0.3 });
  m.benchDark = new THREE.MeshStandardMaterial({ color: 0x241f19, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.25 });

  m.skyStrip = new THREE.MeshBasicMaterial({ color: 0xfff6e8, toneMapped: false, side: THREE.DoubleSide });
  m.baseLight = new THREE.MeshBasicMaterial({ color: 0xffe9c9, toneMapped: false, side: THREE.DoubleSide });

  return m;
}
