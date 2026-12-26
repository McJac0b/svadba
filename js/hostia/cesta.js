/* Cesta od vchodu k stoličke a kto sedí vedľa mňa. Čistá matematika bez 3D, používa ju mapa aj animácia. */
import { TYPES, chairLayout, bodyShape, isTable, toWorld } from "../../sala/js/catalog.js";
import { pointInPoly, polyBounds, closestOnPoly, gap, circle, clamp } from "../../sala/js/geom.js";
import { openingPos } from "../../sala/js/project.js";

export const znamy = it => !!TYPES[it?.type];
const visi = it => TYPES[it.type].hang || TYPES[it.type].wall, nizky = it => TYPES[it.type].flat || TYPES[it.type].gate;
export const stolicky = it => isTable(it) ? chairLayout(it, it.seats || 0).map(c => { const [x, z] = toWorld(it, c.x, c.z), [px, pz] = toWorld(it, ...c.plate); return { x, z, px, pz }; }) : [];

/* vchod: najširšie dvere; bez dverí stred najdlhšej steny */
export function vchod(room) {
  const C = room.corners, L = C.map((a, i) => Math.hypot(a[0] - C[(i + 1) % C.length][0], a[1] - C[(i + 1) % C.length][1])), w = L.indexOf(Math.max(...L));
  const D = room.openings.filter(o => o.kind === "door" && o.wall < C.length).sort((a, b) => b.w - a.w)[0] || { wall: w, at: L[w] / 2, w: 1.8 }; return { ...openingPos(room, D), w: D.w };
}
/* najkratšia priechodná cesta po mriežke 25 cm, potom vyhladenie */
export function cesta(plan, ciel, od = vchod(plan.room)) {
  const G = 0.25, P = plan.room.corners, B = polyBounds(P), nx = Math.max(2, Math.min(400, Math.ceil((B.x1 - B.x0) / G) + 1)), nz = Math.max(2, Math.min(400, Math.ceil((B.z1 - B.z0) / G) + 1)), X = i => B.x0 + i * G, Z = j => B.z0 + j * G, cost = new Float32Array(nx * nz);
  const K = plan.items.filter(it => znamy(it) && !visi(it) && !nizky(it)).map(it => ({ s: bodyShape(it), x: it.x, z: it.z, r: Math.hypot(it.w, it.d) / 2 + 1.3, stol: isTable(it) && it.seats > 0, hard: TYPES[it.type].full || !TYPES[it.type].platform }));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X(i), z = Z(j), k = j * nx + i, d = pointInPoly([x, z], P) ? closestOnPoly([x, z], P).d : -1; let c = d < 0.1 ? Infinity : d < 0.3 ? 14 : d < 0.7 ? 2.5 : 1; if (c < Infinity) for (const o of K) { if (Math.hypot(x - o.x, z - o.z) > o.r) continue; const g = gap(circle(x, z, 0.02), o.s).d; c = Math.max(c, g < 0.05 ? 400 : o.stol ? g < 0.72 ? 45 : g < 1.1 ? 4 : 1 : g < 0.3 ? 40 : g < 0.6 ? 3 : 1); } cost[k] = c; }
  const near = (x, z) => { let b = 0, m = Infinity; for (let k = 0; k < cost.length; k++) if (cost[k] < 60) { const d = Math.hypot(X(k % nx) - x, Z(k / nx | 0) - z); if (d < m) { m = d; b = k; } } return b; };
  const a = near(od.x + od.nx * 0.5, od.z + od.nz * 0.5), b = near(ciel.x, ciel.z), D = new Float32Array(nx * nz).fill(Infinity), prev = new Int32Array(nx * nz).fill(-1), H = k => Math.hypot(k % nx - b % nx, (k / nx | 0) - (b / nx | 0)), heap = [[H(a), a]]; D[a] = 0;
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; heap[p] = e; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
  while (heap.length) { const [f, k] = pop(); if (k === b) break; if (f > D[k] + H(k) + 1e-3) continue; const i = k % nx, j = k / nx | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const m = v * nx + u; if (cost[m] === Infinity) continue; const d = D[k] + (di && dj ? 1.4142 : 1) * (cost[k] + cost[m]) / 2; if (d < D[m] - 1e-5) { D[m] = d; prev[m] = k; push([d + H(m), m]); } } }
  const R = []; if (D[b] < Infinity) for (let k = b; k >= 0; k = prev[k]) R.unshift([X(k % nx), Z(k / nx | 0)]); else R.push([X(a % nx), Z(a / nx | 0)], [X(b % nx), Z(b / nx | 0)]);
  // skrátenie rovných úsekov, kde sa dá prejsť priamo a bez zhoršenia
  const at = (x, z) => cost[clamp(Math.round((z - B.z0) / G), 0, nz - 1) * nx + clamp(Math.round((x - B.x0) / G), 0, nx - 1)], rovno = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.12); for (let i = 0; i <= n; i++) if (at(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) > 5) return false; return true; };
  const S = [R[0]]; for (let i = 0; i < R.length - 1;) { let j = R.length - 1; while (j > i + 1 && !rovno(R[i], R[j])) j--; S.push(R[j]); i = j; }
  // svetelná čiara ostane aspoň 25 cm od steny, okrem prechodu dverami
  return vyhlad([[od.x - od.nx * 0.6, od.z - od.nz * 0.6], ...S, [ciel.x, ciel.z]]).map(p => { if (Math.hypot(p[0] - od.x, p[1] - od.z) < 1.2) return p; const q = closestOnPoly(p, P), v = pointInPoly(p, P); if (v && q.d >= 0.25 || q.d < 1e-6) return p; const s = (v ? 1 : -1) / q.d; return [q.pt[0] + (p[0] - q.pt[0]) * s * 0.25, q.pt[1] + (p[1] - q.pt[1]) * s * 0.25]; });
}
/* zaoblenie rohov (Chaikin) a body po 20 cm */
export function vyhlad(P) {
  P = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.05); for (let n = 0; n < 3; n++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (i) Q.push([a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22]); if (i < P.length - 2) Q.push([a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]); } Q.push(P.at(-1)); P = Q; }
  const O = [P[0]]; let rest = 0.2; for (let i = 1; i < P.length; i++) { let [x, z] = P[i - 1]; const [X, Z] = P[i]; let l = Math.hypot(X - x, Z - z); while (l >= rest) { const k = rest / l; x += (X - x) * k; z += (Z - z) * k; O.push([x, z]); l -= rest; rest = 0.2; } rest -= l; } O.push(P.at(-1)); return O;
}
export const dlzka = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0, 0);

/* všetko o mojom mieste: stolička, cesta, susedia vľavo a vpravo z pohľadu sediaceho */
export function moje(m) {
  const plan = { ...m.plan, items: m.plan.items.filter(znamy) }, it = m.stol && plan.items.find(i => i.ref === m.stol.id); if (!it) return { plan, it: null, vchod: vchod(plan.room) };
  const S = stolicky(it), ja = m.ja >= 0 ? S[m.ja] : null, dvere = vchod(plan.room); let ciel, chair = null;
  if (ja) { const dx = ja.x - ja.px, dz = ja.z - ja.pz, l = Math.hypot(dx, dz) || 1; chair = { x: ja.x + dx / l * 0.22, z: ja.z + dz / l * 0.22, dx: dx / l, dz: dz / l }; const d = [0.75, 0.55, 0.4, 0.2].find(d => pointInPoly([ja.x + dx / l * (d + 0.1), ja.z + dz / l * (d + 0.1)], plan.room.corners)) ?? 0; ciel = { x: ja.x + dx / l * d, z: ja.z + dz / l * d }; } else ciel = { x: it.x, z: it.z };
  let vlavo = null, vpravo = null; if (ja) for (const s of m.spolu) { if (s.ja || s.i < 0 || !S[s.i]) continue; const q = S[s.i], vx = q.x - ja.x, vz = q.z - ja.z, d = Math.hypot(vx, vz); if (d > 1.35) continue; const strana = -chair.dx * vz + chair.dz * vx; if (Math.abs(strana) < 0.05) continue; if (strana > 0) { if (!vpravo || d < vpravo.d) vpravo = { m: s.m, d }; } else if (!vlavo || d < vlavo.d) vlavo = { m: s.m, d }; }
  return { plan, it, stolicky: S, chair, vchod: dvere, cesta: cesta(plan, ciel, dvere), vlavo: vlavo?.m || "", vpravo: vpravo?.m || "" };
}
