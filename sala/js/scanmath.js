/* Výpočty nad meshom zo skenu: podlaha, natočenie, orez, prekážky. Vstup je pole trojuholníkov (9 čísel na trojuholník). */
import { apply, mul, rotToY, rotY, translate, unit, eigSym, polyBounds, circle, gap } from "./geom.js";

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* náhodná vzorka bodov váhovaná plochou: { p:[x,y,z], n:[…], w } */
export function sampleTris(tris, count = 20000, seed = 7) {
  const n = tris.length / 9, cum = new Float64Array(n); let tot = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 9, ux = tris[o + 3] - tris[o], uy = tris[o + 4] - tris[o + 1], uz = tris[o + 5] - tris[o + 2], vx = tris[o + 6] - tris[o], vy = tris[o + 7] - tris[o + 1], vz = tris[o + 8] - tris[o + 2];
    const a = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; tot += isFinite(a) ? a : 0; cum[i] = tot;
  }
  const out = []; if (!(tot > 0)) return { pts: out, area: 0 };
  const rnd = rng(seed);
  for (let k = 0; k < count; k++) {
    const t = (k + rnd()) / count * tot; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
    const o = lo * 9; let r1 = Math.sqrt(rnd()), r2 = rnd(); const a = 1 - r1, b = r1 * (1 - r2), c = r1 * r2;
    const p = [0, 1, 2].map(i => tris[o + i] * a + tris[o + 3 + i] * b + tris[o + 6 + i] * c);
    const u = [0, 1, 2].map(i => tris[o + 3 + i] - tris[o + i]), v = [0, 1, 2].map(i => tris[o + 6 + i] - tris[o + i]);
    out.push({ p, n: unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]) });
  }
  return { pts: out, area: tot };
}

/* Najväčšia vodorovná plocha. Vráti normálu hore, výšku a nerovnosť (v jednotkách skenu). */
export function detectFloor(tris, { tol, flip = false } = {}) {
  const { pts, area } = sampleTris(tris, 16000);
  if (pts.length < 100) throw new Error("Sken neobsahuje žiadne plochy, z ktorých by sa dala nájsť podlaha.");
  const ext = [0, 1, 2].map(i => { let a = Infinity, b = -Infinity; for (const q of pts) { a = Math.min(a, q.p[i]); b = Math.max(b, q.p[i]); } return b - a; });
  const size = Math.max(...ext), eps = tol || size * 0.004, rnd = rng(11), sub = pts.filter((_, i) => i % 4 === 0);
  const score = (n, d) => { let c = 0; for (const q of sub) if (Math.abs(q.n[0] * n[0] + q.n[1] * n[1] + q.n[2] * n[2]) > 0.93 && Math.abs(q.p[0] * n[0] + q.p[1] * n[1] + q.p[2] * n[2] - d) < eps) c++; return c; };
  let best = null;
  for (let k = 0; k < 500; k++) {
    const q = pts[Math.floor(rnd() * pts.length)], n = q.n, d = q.p[0] * n[0] + q.p[1] * n[1] + q.p[2] * n[2];
    const s = score(n, d) * (Math.abs(n[1]) > 0.75 ? 1.5 : 1); // GLB má os Y hore, mierne ju uprednostniť
    if (!best || s > best.s) best = { s, n, d };
  }
  // spresnenie: metóda najmenších štvorcov cez body v rovine
  let n = best.n, d = best.d;
  const fit = (n0, d0, e) => {
    const inl = pts.filter(q => Math.abs(q.p[0] * n0[0] + q.p[1] * n0[1] + q.p[2] * n0[2] - d0) < e && Math.abs(q.n[0] * n0[0] + q.n[1] * n0[1] + q.n[2] * n0[2]) > 0.85);
    if (inl.length < 20) return null;
    const c = [0, 1, 2].map(i => inl.reduce((s, q) => s + q.p[i], 0) / inl.length);
    const C = [0, 1, 2].map(i => [0, 1, 2].map(j => inl.reduce((s, q) => s + (q.p[i] - c[i]) * (q.p[j] - c[j]), 0)));
    const E = eigSym(C), k = E.val.indexOf(Math.min(...E.val)); let m = E.vec.map(r => r[k]);
    if (m[0] * n0[0] + m[1] * n0[1] + m[2] * n0[2] < 0) m = m.map(v => -v);
    return { n: m, d: m[0] * c[0] + m[1] * c[1] + m[2] * c[2], inl };
  };
  let F = null;
  for (let i = 0; i < 5; i++) { const f = fit(n, d, eps * (i < 3 ? 2.5 : 2)); if (!f) break; F = f; n = f.n; d = f.d; }
  // kladná os = tá istá pologuľa ako +Y (alebo +Z pri skene s osou Z hore)
  const main = Math.abs(n[1]) > 0.5 ? n[1] : Math.abs(n[2]) > 0.5 ? n[2] : n[0];
  if (main < 0) { n = n.map(v => -v); d = -d; }
  if (flip) { n = n.map(v => -v); d = -d; }
  // strop a podlaha sú rovnobežné: podlaha je tá nižšia. Najnižšia výrazná rovnobežná plocha.
  const h = pts.filter(q => Math.abs(q.n[0] * n[0] + q.n[1] * n[1] + q.n[2] * n[2]) > 0.9).map(q => q.p[0] * n[0] + q.p[1] * n[1] + q.p[2] * n[2]).sort((a, b) => a - b);
  const bin = eps * 4, cnt = new Map(); h.forEach(v => { const k = Math.round(v / bin); cnt.set(k, (cnt.get(k) || 0) + 1); });
  const near = k => (cnt.get(k) || 0) + (cnt.get(k + 1) || 0) + (cnt.get(k - 1) || 0), top = Math.max(...[...cnt.keys()].map(near));
  const lows = [...cnt.keys()].sort((a, b) => a - b).filter(k => near(k) > top * 0.45);
  if (lows.length && lows[0] * bin < d - size * 0.05) {
    let g = fit(n, lows[0] * bin, bin * 1.6); for (let i = 0; g && i < 2; i++) g = fit(g.n, g.d, eps * 2.2) || g;
    if (g) { F = g; n = g.n; d = g.d; }
  }
  const dev = (F ? F.inl : []).map(q => q.p[0] * n[0] + q.p[1] * n[1] + q.p[2] * n[2] - d);
  const rms = Math.sqrt(dev.reduce((s, v) => s + v * v, 0) / (dev.length || 1)), abs = dev.map(Math.abs).sort((a, b) => a - b);
  return { n, d, rms, max: abs[Math.floor(abs.length * 0.98)] || 0, share: dev.length / pts.length, area: area * dev.length / pts.length, size };
}

/* natočenie stien do osí: uhol okolo Y, ktorým treba sken otočiť (−45° až 45°) */
export function wallYaw(tris, m) {
  const { pts } = sampleTris(tris, 12000, 5); let s = 0, c = 0, tot = 0;
  for (const q of pts) {
    const a = apply(m, q.p), b = apply(m, [q.p[0] + q.n[0], q.p[1] + q.n[1], q.p[2] + q.n[2]]), n = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (Math.abs(n[1]) > 0.25) continue;
    const t = Math.atan2(n[0], n[2]) * 4; s += Math.sin(t); c += Math.cos(t); tot++;
  }
  if (tot < 50 || Math.hypot(s, c) / tot < 0.15) return 0; // nejednoznačné (napr. okrúhla sála)
  return -Math.atan2(s, c) / 4;
}

/* Hranice bez odletených zvyškov: percentily bodov váhovaných plochou. */
export function robustBounds(tris, m, q = 0.004) {
  const { pts } = sampleTris(tris, 12000, 3), P = pts.map(o => apply(m, o.p));
  const ax = i => { const v = P.map(p => p[i]).sort((a, b) => a - b); return [v[Math.floor(v.length * q)], v[Math.ceil(v.length * (1 - q)) - 1]]; };
  const [x, y, z] = [ax(0), ax(1), ax(2)];
  return { min: [x[0], y[0], z[0]], max: [x[1], y[1], z[1]] };
}

/* Celé automatické vyrovnanie: podlaha do y = 0, steny rovnobežne s osami, stred v počiatku. */
export function autoAlign(tris, { flip = false, normal = null, point = null, base = null } = {}) {
  let floor = null, n = normal, d;
  if (n) d = n[0] * point[0] + n[1] * point[1] + n[2] * point[2];
  else { floor = detectFloor(tris, { flip }); n = floor.n; d = floor.d; }
  let m = rotToY(n); m = mul(translate(0, -d, 0), m);
  m = mul(rotY(wallYaw(tris, m)), m);
  const b = robustBounds(tris, m);
  m = mul(translate(-(b.min[0] + b.max[0]) / 2, 0, -(b.min[2] + b.max[2]) / 2), m);
  if (base) m = mul(base, m);
  return { m, floor, bounds: robustBounds(tris, m) };
}

/* ---------- prekážky zo skenu: mriežka v pôdoryse ---------- */
export function buildGrid(tris, m, { cell = 0.1, y0 = 0.2, y1 = 1.8, keep = () => true, bounds }) {
  const x0 = bounds.min[0] - 1, z0 = bounds.min[2] - 1, nx = Math.ceil((bounds.max[0] + 1 - x0) / cell), nz = Math.ceil((bounds.max[2] + 1 - z0) / cell);
  if (!(nx > 0 && nz > 0) || nx * nz > 4e6) return null;
  const cells = new Uint8Array(nx * nz), n = tris.length / 9;
  const mark = p => { if (p[1] < y0 || p[1] > y1 || !keep(p)) return; const i = Math.floor((p[0] - x0) / cell), j = Math.floor((p[2] - z0) / cell); if (i >= 0 && j >= 0 && i < nx && j < nz) { const k = j * nx + i; if (cells[k] < 255) cells[k]++; } };
  for (let t = 0; t < n; t++) {
    const o = t * 9, a = apply(m, [tris[o], tris[o + 1], tris[o + 2]]), b = apply(m, [tris[o + 3], tris[o + 4], tris[o + 5]]), c = apply(m, [tris[o + 6], tris[o + 7], tris[o + 8]]);
    if (Math.max(a[1], b[1], c[1]) < y0 || Math.min(a[1], b[1], c[1]) > y1) continue;
    const L = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]));
    const k = Math.min(200, Math.max(1, Math.ceil(L / (cell * 0.6))));
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v; mark([a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v]); }
  }
  return { x0, z0, nx, nz, cell, cells };
}
/* koľko obsadených buniek zasahuje do tvaru (o `inset` zmenšeného) */
export function gridHits(shape, g, inset = 0.05) {
  if (!g) return 0;
  const b = shape.k === "c" ? { x0: shape.x - shape.r, x1: shape.x + shape.r, z0: shape.z - shape.r, z1: shape.z + shape.r } : polyBounds(shape.pts);
  let hits = 0; const r = g.cell / 2;
  for (let j = Math.max(0, Math.floor((b.z0 - g.z0) / g.cell)); j <= Math.min(g.nz - 1, (b.z1 - g.z0) / g.cell); j++)
    for (let i = Math.max(0, Math.floor((b.x0 - g.x0) / g.cell)); i <= Math.min(g.nx - 1, (b.x1 - g.x0) / g.cell); i++)
      if (g.cells[j * g.nx + i] > 1 && gap(circle(g.x0 + (i + 0.5) * g.cell, g.z0 + (j + 0.5) * g.cell, r), shape).d < -inset - r) hits++;
  return hits;
}
