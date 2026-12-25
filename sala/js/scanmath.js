/* Výpočty nad meshom zo skenu: podlaha, natočenie, orez, prekážky. Vstup je pole trojuholníkov (9 čísel na trojuholník). */
import { apply, mul, rotToY, rotY, translate, scaleM, unit, eigSym, polyBounds, circle, gap } from "./geom.js";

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

/* Zo splatu (len body) urobí náhradné plôšky: priestor rozdelí na kocky a v každej obsadenej preloží rovinu cez okolité body.
   Výsledok je rovnaké pole trojuholníkov ako z meshu, takže podlaha, orez aj prekážky sa počítajú tým istým kódom. */
export function surfels(P) {
  const n = P.length / 3; if (n < 200) throw new Error("Splat má príliš málo bodov.");
  const st = Math.max(1, Math.floor(n / 30000)), ax = [0, 1, 2].map(k => { const v = []; for (let i = 0; i < n; i += st) v.push(P[i * 3 + k]); v.sort((a, b) => a - b); return [v[Math.floor(v.length * 0.01)], v[Math.ceil(v.length * 0.99) - 1]]; });
  const e = ax.map(([a, b]) => Math.max(1e-6, b - a)), area = 2 * (e[0] * e[1] + e[1] * e[2] + e[0] * e[2]), cell = Math.max(Math.max(...e) / 130, Math.sqrt(4 * area / n));
  const lo = ax.map(([a], k) => a - e[k] * 0.15 - cell * 2), N = ax.map(([a, b], k) => Math.ceil((b + e[k] * 0.15 - lo[k]) / cell) + 3), M = new Map();
  for (let i = 0; i < n; i++) {
    const x = P[i * 3] - lo[0], y = P[i * 3 + 1] - lo[1], z = P[i * 3 + 2] - lo[2], a = Math.floor(x / cell), b = Math.floor(y / cell), c = Math.floor(z / cell); if (!(a > 0 && b > 0 && c > 0 && a < N[0] - 1 && b < N[1] - 1 && c < N[2] - 1)) continue;
    const k = (c * N[1] + b) * N[0] + a; let m = M.get(k); if (!m) M.set(k, m = new Float64Array(10)); m[0]++; m[1] += x; m[2] += y; m[3] += z; m[4] += x * x; m[5] += y * y; m[6] += z * z; m[7] += x * y; m[8] += x * z; m[9] += y * z;
  }
  const near = []; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) near.push((c * N[1] + b) * N[0] + a);
  const out = new Float32Array(M.size * 9), s = new Float64Array(10), R = cell * 0.877; let o = 0;
  for (const [k, m] of M) {
    s.fill(0); for (const d of near) { const q = M.get(k + d); if (q) for (let i = 0; i < 10; i++) s[i] += q[i]; } if (s[0] < 6) continue; // osamotené body vo vzduchu
    const w = s[0], x = s[1] / w, y = s[2] / w, z = s[3] / w, xy = s[7] / w - x * y, xz = s[8] / w - x * z, yz = s[9] / w - y * z, E = eigSym([[s[4] / w - x * x, xy, xz], [xy, s[5] / w - y * y, yz], [xz, yz, s[6] / w - z * z]]);
    const i = E.val.indexOf(Math.min(...E.val)), nn = unit(E.vec.map(r => r[i])), t = Math.abs(nn[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], u = unit([nn[1] * t[2] - nn[2] * t[1], nn[2] * t[0] - nn[0] * t[2], nn[0] * t[1] - nn[1] * t[0]]), v = [nn[1] * u[2] - nn[2] * u[1], nn[2] * u[0] - nn[0] * u[2], nn[0] * u[1] - nn[1] * u[0]], c = [m[1] / m[0] + lo[0], m[2] / m[0] + lo[1], m[3] / m[0] + lo[2]];
    for (const [p, q] of [[1, 0], [-0.5, 0.866], [-0.5, -0.866]]) for (let j = 0; j < 3; j++) out[o++] = c[j] + R * (u[j] * p + v[j] * q);
  }
  if (o < 900) throw new Error("Splat je príliš riedky, sála sa z neho nedá spoznať."); return out.slice(0, o);
}
/* Splaty nemajú dohodnuté, kde je hore. Nábytok stojí na podlahe, takže pri strope má byť bodov v strede sály menej. */
export function upsideDown(tris, m) {
  const b = robustBounds(tris, m), H = b.max[1] - b.min[1], in0 = (v, k) => v > b.min[k] + (b.max[k] - b.min[k]) * 0.12 && v < b.max[k] - (b.max[k] - b.min[k]) * 0.12; let lo = 0, hi = 0;
  for (const q of sampleTris(tris, 12000, 9).pts) { const p = apply(m, q.p); if (!in0(p[0], 0) || !in0(p[2], 2)) continue; const t = (p[1] - b.min[1]) / H; if (t > 0.06 && t < 0.4) lo++; if (t > 0.6 && t < 0.94) hi++; }
  return hi > 40 && hi > lo * 1.6;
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
/* Predbežné zarovnanie bodov splatu na mesh: nájde podlahu, vyrovná steny, odhadne mierku a zo 4 otočení vyberie to, ktoré mesh najlepšie pokrýva.
   P = body splatu (x,y,z,…), up = približný smer nahor v jeho súradniciach, ref = body meshu vo svete, box = orez sály. Presnosť dodajú až označené body. */
export function alignPoints(P, up, ref, box, seed = 3) {
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, n = P.length / 3, S = []; if (n < 200) return null;
  for (let i = 0; i < Math.min(5000, n); i++) { const k = Math.floor(rnd() * n) * 3; S.push([P[k], P[k + 1], P[k + 2]]); }
  const pct = (L, q) => L[Math.min(L.length - 1, Math.floor(L.length * q))], ext = (L, f) => { const v = L.map(f).sort((a, b) => a - b); return [pct(v, 0.01), pct(v, 0.99)]; };
  const diag = Math.hypot(...[0, 1, 2].map(k => { const e = ext(S, p => p[k]); return e[1] - e[0]; })), tol = diag * 0.006; let best = null;
  for (let t = 0; t < 700; t++) { const a = S[Math.floor(rnd() * S.length)], b = S[Math.floor(rnd() * S.length)], c = S[Math.floor(rnd() * S.length)], u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); let m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...m); if (l < diag * diag * 0.01) continue; m = m.map(v => v / l); const s = m[0] * up[0] + m[1] * up[1] + m[2] * up[2]; if (Math.abs(s) < 0.75) continue; if (s < 0) m = m.map(v => -v); const d = m[0] * a[0] + m[1] * a[1] + m[2] * a[2]; let k = 0; for (let i = 0; i < S.length; i += 2) if (Math.abs(m[0] * S[i][0] + m[1] * S[i][1] + m[2] * S[i][2] - d) < tol) k++; if (!best || k > best.k) best = { k, m, d }; }
  if (!best || best.k < S.length * 0.02) return null;
  let H = rotToY(best.m), Q = S.map(p => apply(H, p));
  for (let r = 0; r < 3; r++) { const L = Q.filter(p => Math.abs(p[1] - best.d) < tol * 1.5), o = [0, 1, 2].map(k => L.reduce((s, p) => s + p[k], 0) / L.length); let xx = 0, zz = 0, xz = 0, xy = 0, zy = 0; for (const p of L) { const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2]; xx += x * x; zz += z * z; xz += x * z; xy += x * y; zy += z * y; } const D = xx * zz - xz * xz; if (L.length < 20 || D < 1e-12) break; H = mul(rotToY(unit([-(xy * zz - zy * xz) / D, 1, -(zy * xx - xy * xz) / D])), H); Q = S.map(p => apply(H, p)); best.d = apply(rotToY(unit([-(xy * zz - zy * xz) / D, 1, -(zy * xx - xy * xz) / D])), o)[1]; }
  const side = a => { const c = Math.cos(a), s = Math.sin(a), x = ext(Q, p => p[0] * c + p[2] * s), z = ext(Q, p => -p[0] * s + p[2] * c); return { x, z, A: (x[1] - x[0]) * (z[1] - z[0]) }; };
  let yaw = 0, A = Infinity; for (let a = 0; a < 90; a += 1.5) { const v = side(a * Math.PI / 180).A; if (v < A) { A = v; yaw = a; } } for (let a = yaw - 1.5, y0 = yaw; a <= y0 + 1.5; a += 0.15) { const v = side(a * Math.PI / 180).A; if (v < A) { A = v; yaw = a; } }
  const W = box.max[0] - box.min[0], D = box.max[2] - box.min[2], cell = 0.3, key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`, set = new Set(); for (const p of ref) for (const dy of [0, cell]) set.add(key(p[0], p[1] + dy - cell / 2, p[2]));
  const y0 = ext(Q, p => p[1])[0], k = Math.sqrt(W * D / A), mid = [(box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2]; let out = null;
  for (let r = 0; r < 4; r++) { const R = mul(rotY(yaw * Math.PI / 180 + r * Math.PI / 2), H), q = S.map(p => apply(R, p)), x = ext(q, p => p[0]), z = ext(q, p => p[2]), m = mul(translate(mid[0] - (x[0] + x[1]) / 2 * k, -y0 * k, mid[1] - (z[0] + z[1]) / 2 * k), mul(scaleM(k), R)); let hit = 0; for (let i = 0; i < S.length; i += 2) { const p = apply(m, S[i]); if (set.has(key(...p))) hit++; } if (!out || hit > out.hit) out = { hit, m }; }
  return out.m;
}
