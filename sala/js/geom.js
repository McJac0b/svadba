/* Čistá geometria bez závislostí (metre, radiány). Pôdorys je v rovine x/z, otočenie `rot` je okolo osi Y ako v three.js. */
export const EPS = 1e-9;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rotPt = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; };
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const normAngle = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

/* ---------- 2D tvary: kruh { k:"c", x, z, r } alebo konvexný mnohouholník { k:"p", pts } ---------- */
export const circle = (x, z, r) => ({ k: "c", x, z, r });
export function rect(x, z, w, d, rot = 0, ox = 0, oz = 0) {
  const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  return { k: "p", pts: c.map(([px, pz]) => { const [rx, rz] = rotPt(px + ox, pz + oz, rot); return [x + rx, z + rz]; }) };
}
export const centerOf = s => s.k === "c" ? [s.x, s.z] : [s.pts.reduce((n, p) => n + p[0], 0) / s.pts.length, s.pts.reduce((n, p) => n + p[1], 0) / s.pts.length];
export function boundsOf(s) {
  if (s.k === "c") return { x0: s.x - s.r, x1: s.x + s.r, z0: s.z - s.r, z1: s.z + s.r };
  return polyBounds(s.pts);
}
export function polyBounds(pts) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, x1, z0, z1 };
}
export function closestOnSeg(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
  const t = l < EPS ? 0 : clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l, 0, 1);
  return { pt: [a[0] + t * dx, a[1] + t * dz], t };
}
export function pointInPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export const polyArea = poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
/* Pretína mnohouholník sám seba? (nesprávne obkreslená miestnosť) */
export function selfIntersects(poly) {
  const n = poly.length, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = poly[i], b = poly[(i + 1) % n], c = poly[j], d = poly[(j + 1) % n];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}
/* najbližší bod na obvode */
export function closestOnPoly(p, poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const c = closestOnSeg(p, poly[i], poly[(i + 1) % poly.length]), d = dist(p, c.pt);
    if (!best || d < best.d) best = { d, pt: c.pt, i, t: c.t };
  }
  return best;
}

function satDepth(a, b) { // > 0 = prienik (najmenší posun), ≤ 0 = oddelené
  let depth = Infinity;
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    let nx = q[1] - p[1], nz = p[0] - q[0]; const l = Math.hypot(nx, nz); if (l < EPS) continue; nx /= l; nz /= l;
    const pr = pts => { let mn = Infinity, mx = -Infinity; for (const v of pts) { const d = v[0] * nx + v[1] * nz; mn = Math.min(mn, d); mx = Math.max(mx, d); } return [mn, mx]; };
    const [a0, a1] = pr(a), [b0, b1] = pr(b);
    depth = Math.min(depth, Math.min(a1, b1) - Math.max(a0, b0));
    if (depth <= 0) return depth;
  }
  return depth;
}
/* Vzdialenosť dvoch tvarov: d > 0 medzera, d < 0 hĺbka prekrytia; a, b = najbližšie body. */
export function gap(s1, s2) {
  if (s1.k === "c" && s2.k === "c") {
    const D = Math.hypot(s2.x - s1.x, s2.z - s1.z), ux = D < EPS ? 1 : (s2.x - s1.x) / D, uz = D < EPS ? 0 : (s2.z - s1.z) / D;
    return { d: D - s1.r - s2.r, a: [s1.x + ux * s1.r, s1.z + uz * s1.r], b: [s2.x - ux * s2.r, s2.z - uz * s2.r] };
  }
  if (s1.k === "p" && s2.k === "c") { const g = gap(s2, s1); return { d: g.d, a: g.b, b: g.a }; }
  if (s1.k === "c") {
    const c = [s1.x, s1.z], q = closestOnPoly(c, s2.pts), inside = pointInPoly(c, s2.pts);
    const l = q.d < EPS ? 1 : q.d, ux = (q.pt[0] - c[0]) / l, uz = (q.pt[1] - c[1]) / l;
    return { d: inside ? -(q.d + s1.r) : q.d - s1.r, a: [c[0] + ux * s1.r, c[1] + uz * s1.r], b: q.pt };
  }
  const depth = satDepth(s1.pts, s2.pts);
  let best = null;
  s1.pts.forEach(p => { const q = closestOnPoly(p, s2.pts); if (!best || q.d < best.d) best = { d: q.d, a: p, b: q.pt }; });
  s2.pts.forEach(p => { const q = closestOnPoly(p, s1.pts); if (q.d < best.d) best = { d: q.d, a: q.pt, b: p }; });
  return depth > 0 ? { ...best, d: -depth } : best;
}
/* Voľný priestor tvaru k obvodu miestnosti; záporné = trčí von. */
export function roomSlack(s, poly) {
  if (s.k === "c") { const q = closestOnPoly([s.x, s.z], poly); return (pointInPoly([s.x, s.z], poly) ? q.d : -q.d) - s.r; }
  let min = Infinity;
  for (const p of s.pts) { const q = closestOnPoly(p, poly); min = Math.min(min, pointInPoly(p, poly) ? q.d : -q.d); }
  // vnútorný roh miestnosti zasahuje do tvaru
  for (const c of poly) if (pointInPoly(c, s.pts)) min = Math.min(min, -closestOnPoly(c, s.pts).d);
  return min;
}
/* najbližšia stena k tvaru: { d, a (na tvare), b (na stene), i } */
export function nearestWall(s, poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const seg = { k: "p", pts: [poly[i], poly[(i + 1) % poly.length]] };
    const g = s.k === "c" ? (() => { const q = closestOnSeg([s.x, s.z], ...seg.pts), D = dist([s.x, s.z], q.pt) || EPS; return { d: D - s.r, a: [s.x + (q.pt[0] - s.x) / D * s.r, s.z + (q.pt[1] - s.z) / D * s.r], b: q.pt }; })()
      : (() => { let m = null; s.pts.forEach(p => { const q = closestOnSeg(p, ...seg.pts), d = dist(p, q.pt); if (!m || d < m.d - 1e-6) m = { d, a: p, b: q.pt }; }); return m; })();
    if (!best || g.d < best.d) best = { ...g, i };
  }
  return best;
}

/* ---------- 3D pomocné: matice 4×4 po stĺpcoch ako v three.js ---------- */
export const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export const translate = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const scaleM = s => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
export function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
export const scaleOf = m => Math.hypot(m[0], m[1], m[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
export const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/* otočenie, ktoré premení smer n na +Y */
export function rotToY(n) {
  n = unit(n); const c = n[1];
  if (c < -0.999999) return [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1];
  const [vx, vy, vz] = cross(n, [0, 1, 0]), k = 1 / (1 + c);
  return [vx * vx * k + c, vy * vx * k + vz, vz * vx * k - vy, 0, vx * vy * k - vz, vy * vy * k + c, vz * vy * k + vx, 0, vx * vz * k + vy, vy * vz * k - vx, vz * vz * k + c, 0, 0, 0, 0, 1];
}
/* rovina cez 3 body, normála hore (kladné y) */
export function plane3(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = cross(u, v);
  if (Math.hypot(...n) < 1e-6) return null; // body v jednej priamke
  const m = unit(n); return m[1] < 0 ? m.map(x => -x) : m;
}
/* vlastné čísla symetrickej matice (Jacobi) → { val, vec[stĺpce] } */
export function eigSym(A) {
  const n = A.length, a = A.map(r => r.slice()), v = a.map((_, i) => a.map((_, j) => +(i === j)));
  for (let it = 0; it < 60; it++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-18) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  return { val: a.map((r, i) => r[i]), vec: v };
}
/* Zarovnanie zhodných bodov (Horn): dst ≈ s·R·src + t. Potrebuje aspoň 3 body, ktoré neležia na jednej priamke. */
export function fitSimilarity(src, dst) {
  const n = src.length;
  if (n < 3 || dst.length !== n) throw new Error("Treba aspoň 3 dvojice bodov.");
  const mean = P => [0, 1, 2].map(i => P.reduce((s, p) => s + p[i], 0) / n);
  const cs = mean(src), cd = mean(dst), a = src.map(p => p.map((v, i) => v - cs[i])), b = dst.map(p => p.map((v, i) => v - cd[i]));
  for (const P of [a, b]) {
    const C = [0, 1, 2].map(i => [0, 1, 2].map(j => P.reduce((s, p) => s + p[i] * p[j], 0) / n)), e = eigSym(C).val.sort((x, y) => y - x);
    if (e[0] < 1e-6 || Math.sqrt(Math.max(0, e[1]) / e[0]) < 0.05) throw new Error("Body ležia príliš blízko alebo na jednej priamke. Zvoľte body ďalej od seba, napríklad v rôznych rohoch.");
  }
  const S = [0, 1, 2].map(i => [0, 1, 2].map(j => a.reduce((s, p, k) => s + p[i] * b[k][j], 0)));
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, -xx + yy - zz, yz + zy], [xy - yx, zx + xz, yz + zy, -xx - yy + zz]];
  const e = eigSym(N), k = e.val.indexOf(Math.max(...e.val)), [w, x, y, z] = e.vec.map(r => r[k]);
  const R = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];
  let numr = 0, den = 0; a.forEach((p, i) => { numr += dot3(apply(R, p), b[i]); den += dot3(p, p); });
  const s = numr / den, c = apply(R, cs).map(v => v * s), m = mul(translate(cd[0] - c[0], cd[1] - c[1], cd[2] - c[2]), mul(R, scaleM(s)));
  const err = src.map((p, i) => dist3(apply(m, p), dst[i]));
  return { m, scale: s, err, rms: Math.sqrt(err.reduce((q, v) => q + v * v, 0) / n) };
}
