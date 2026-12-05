// ΔE00 (CIEDE2000) entre dos colores sRGB "#rrggbb" o [r, g, b] (I5b2,
// docs/plan-I5b.md §7). Sin dependencias; lo prueba tests/humo/color.test.ts
// con los pares de Sharma, Wu y Dalal (2005).

/** @typedef {string | number[]} Color */

/**
 * "#rrggbb" o "rgb(r, g, b)" → [r, g, b].
 * @param {Color} c
 * @returns {number[]}
 */
export function aRgb(c) {
  if (Array.isArray(c)) return c;
  const s = String(c).trim();
  const h = /^#([0-9a-f]{6})$/i.exec(s);
  if (h) return [0, 2, 4].map((i) => parseInt((h[1] ?? "").slice(i, i + 2), 16));
  const r = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(s);
  if (r) return [r[1], r[2], r[3]].map(Number);
  throw new Error(`Color que no entiendo: ${s}`);
}

/**
 * sRGB (0–255) → CIELAB (D65).
 * @param {Color} c
 * @returns {number[]}
 */
export function aLab(c) {
  const [r, g, b] = aRgb(c).map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (/** @type {number} */ t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [f(X), f(Y), f(Z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const rad = (/** @type {number} */ g) => (g * Math.PI) / 180;
const grados = (/** @type {number} */ r) => (r * 180) / Math.PI;

/**
 * ΔE00 entre dos colores en Lab ([L, a, b]).
 * @param {number[]} lab1
 * @param {number[]} lab2
 */
export function deltaE00Lab(lab1, lab2) {
  const [L1 = 0, a1 = 0, b1 = 0] = lab1;
  const [L2 = 0, a2 = 0, b2 = 0] = lab2;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h = (/** @type {number} */ b, /** @type {number} */ a) => (b === 0 && a === 0 ? 0 : (grados(Math.atan2(b, a)) + 360) % 360);
  const h1 = h(b1, a1p);
  const h2 = h(b2, a2p);
  const dL = L2 - L1;
  const dC = C2p - C1p;
  let dh = 0;
  if (C1p * C2p !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dh / 2));
  const Lm = (L1 + L2) / 2;
  const Cmp = (C1p + C2p) / 2;
  let hm = h1 + h2;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1 - h2) <= 180) hm = (h1 + h2) / 2;
    else hm = h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos(rad(hm - 30)) + 0.24 * Math.cos(rad(2 * hm)) + 0.32 * Math.cos(rad(3 * hm + 6)) - 0.2 * Math.cos(rad(4 * hm - 63));
  const dt = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const SC = 1 + 0.045 * Cmp;
  const SH = 1 + 0.015 * Cmp * T;
  const RT = -Math.sin(rad(2 * dt)) * Rc;
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

/** ΔE00 entre dos colores sRGB. */
export const deltaE00 = (/** @type {Color} */ a, /** @type {Color} */ b) => deltaE00Lab(aLab(a), aLab(b));
