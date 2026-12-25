/* Priestor z fotky – čistá matematika bez DOM, aby sa dala testovať v Node.
   Miestnosť je kváder v metroch: x −W/2…W/2, z −D/2…D/2, y 0…H. Steny: 0 oproti (z = −D/2), 1 vpravo, 2 za chrbtom, 3 vľavo.
   Každá fotka sa díva na jednu stenu; jej 4 rohy na fotke (vľavo hore, vpravo hore, vpravo dole, vľavo dole) určia polohu fotoaparátu. */
import { clamp } from "./geom.js";

export const FACES = [["0", "Oproti (hlavná fotka)"], ["1", "Stena vpravo"], ["2", "Stena za chrbtom"], ["3", "Stena vľavo"]];
/* svet → súradnice pri pohľade na stenu k: X doprava, Z k divákovi */
export const toFace = (k, x, z) => k === 0 ? [x, z] : k === 1 ? [z, -x] : k === 2 ? [-x, -z] : [-z, x];
export const faceSize = (k, W, D) => k % 2 ? [D, W] : [W, D]; // [šírka steny, hĺbka od nej]

function rot(a, b, c) { // R = Rz(c)·Rx(a)·Ry(b)·diag(1,−1,−1)
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const M = [[cb, 0, sb], [sa * sb, ca, -sa * cb], [-ca * sb, sa, ca * cb]], R = [M[0].map((v, i) => cc * v - sc * M[1][i]), M[0].map((v, i) => sc * v + cc * M[1][i]), M[2]];
  return R.map(r => [r[0], -r[1], -r[2]]);
}
/* premietne bod (X, Y, Z v súradniciach steny) na fotku; null, keď je za fotoaparátom */
export function project(cam, X, Y, Z) {
  const R = cam.R, t = cam.t, z = R[2][0] * X + R[2][1] * Y + R[2][2] * Z + t[2]; if (z < 0.05) return null;
  return [cam.cx + cam.f * (R[0][0] * X + R[0][1] * Y + R[0][2] * Z + t[0]) / z, cam.cy + cam.f * (R[1][0] * X + R[1][1] * Y + R[1][2] * Z + t[1]) / z, z];
}
function solve(A, b) { // malá sústava rovníc, Gaussova eliminácia
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-14) return null; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x;
}
/* poloha fotoaparátu. quad: 4 rohy v pixeloch, w/h: rozmery fotky, f0: odhad ohniska v pixeloch, S/H: šírka a výška steny, Q: hĺbka miestnosti, inside: fotograf stál v miestnosti (spresní objektív) */
export function solveCamera(quad, w, h, f0, S, H, Q, inside = false) {
  const long = Math.max(w, h), P = [[-S / 2, H], [S / 2, H], [S / 2, 0], [-S / 2, 0]], cx = w / 2, cy = h / 2, Z = -Q / 2;
  const camOf = q => { const R = rot(q[0], q[1], q[2]), f = f0 * Math.exp(q[6]), z = Math.exp(q[5]); // t: kam sa premietne stred steny
    const t = [q[3] * z, q[4] * z, z], c = [0, H / 2, Z]; return { R, f, cx, cy, t: t.map((v, i) => v - R[i][0] * c[0] - R[i][1] * c[1] - R[i][2] * c[2]) }; };
  const res = q => { const c = camOf(q), r = []; P.forEach(([X, Y], i) => { const u = project(c, X, Y, Z); r.push(u ? (u[0] - quad[i][0]) / long : 5, u ? (u[1] - quad[i][1]) / long : 5); }); const dist = -(c.R[0][2] * c.t[0] + c.R[1][2] * c.t[1] + c.R[2][2] * c.t[2]) - Z; r.push(inside ? Math.max(0, dist / Q - 0.98) * 0.3 : 0, q[6] * 0.03, q[0] * 0.004, q[2] * 0.004, q[1] * 0.0005); return r; };
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), hp = (len(quad[0], quad[3]) + len(quad[1], quad[2])) / 2, mx = quad.reduce((s, p) => s + p[0], 0) / 4, my = quad.reduce((s, p) => s + p[1], 0) / 4;
  const cost = r => r.reduce((s, v) => s + v * v, 0); let best = null;
  for (const yaw of [0, 0.6, -0.6]) {
    let q = [0, yaw, 0, (mx - cx) / f0, (my - cy) / f0, Math.log(Math.max(0.3, f0 * H / Math.max(hp, 1))), 0], r = res(q), c = cost(r), lam = 1e-3;
    for (let it = 0; it < 80; it++) {
      const J = q.map((v, i) => { const e = 1e-5, p = q.slice(); p[i] += e; return res(p).map((x, k) => (x - r[k]) / e); }), A = J.map(a => J.map(b => a.reduce((s, v, k) => s + v * b[k], 0))), g = J.map(a => -a.reduce((s, v, k) => s + v * r[k], 0));
      const d = solve(A.map((row, i) => row.map((v, k) => i === k ? v * (1 + lam) + 1e-12 : v)), g); if (!d) break;
      const n = q.map((v, i) => v + clamp(d[i], -0.5, 0.5)), rn = res(n), cn = cost(rn); if (cn < c) { const gain = c - cn; q = n; r = rn; c = cn; lam = Math.max(lam / 5, 1e-9); if (gain < 1e-13) break; } else { lam *= 6; if (lam > 1e8) break; }
    }
    if (!best || c < best.c) best = { c, q, err: Math.sqrt(cost(r.slice(0, 8)) / 4) };
  }
  const cam = camOf(best.q), pos = [0, 1, 2].map(i => -(cam.R[0][i] * cam.t[0] + cam.R[1][i] * cam.t[1] + cam.R[2][i] * cam.t[2]));
  return { ...cam, w, h, err: best.err, pos, dist: pos[2] - Z };
}
/* hrany kvádra na fotke ako úsečky [[x, y], [x, y]], orezané za fotoaparátom */
export function boxLines(cam, S, H, Q) {
  const a = S / 2, z0 = -Q / 2, z1 = Q / 2, L = []; const seg = (p, q) => { const out = []; let prev = null; for (let i = 0; i <= 40; i++) { const t = i / 40, u = project(cam, ...p.map((v, k) => v + (q[k] - v) * t)); if (u && prev) out.push([prev, u]); prev = u; } if (out.length) L.push([out[0][0].slice(0, 2), out.at(-1)[1].slice(0, 2)]); };
  for (const y of [0, H]) { seg([-a, y, z0], [a, y, z0]); seg([-a, y, z0], [-a, y, z1]); seg([a, y, z0], [a, y, z1]); } for (const x of [-a, a]) seg([x, 0, z0], [x, H, z0]); return L;
}
/* bod plochy s (0–3 steny, 4 podlaha, 5 strop) pre podiel u, v zľava a zhora; steny sa čítajú zvnútra zľava doprava */
export function surfacePoint(s, u, v, W, D, H) {
  if (s === 0) return [-W / 2 + u * W, H * (1 - v), -D / 2]; if (s === 1) return [W / 2, H * (1 - v), -D / 2 + u * D]; if (s === 2) return [W / 2 - u * W, H * (1 - v), D / 2]; if (s === 3) return [-W / 2, H * (1 - v), D / 2 - u * D];
  return [-W / 2 + u * W, s === 4 ? 0 : H, -D / 2 + v * D];
}
const median = L => { if (!L.length) return null; return [0, 1, 2].map(i => L.map(p => p[i]).sort((a, b) => a - b)[L.length >> 1]); };
/* photos: [{ cam, face, data (RGBA), w, h }]. Vráti funkciu, ktorá pre bod vo svete dá [r, g, b, istota 0–1]. */
export function sampler(photos) {
  const n = photos.length, out = [0, 0, 0, 0];
  return (x, y, z) => {
    let r = 0, g = 0, b = 0, s = 0, top = 0;
    for (let i = 0; i < n; i++) {
      const p = photos[i], q = toFace(p.face, x, z), u = project(p.cam, q[0], y, q[1]); if (!u) continue; const px = u[0], py = u[1]; if (px < 0 || py < 0 || px >= p.w - 1 || py >= p.h - 1) continue;
      const edge = Math.min(px / p.w, 1 - px / p.w, py / p.h, 1 - py / p.h), a = Math.min(1, edge / 0.05); if (a <= 0) continue;
      const k = Math.pow(a * p.cam.f / u[2] / p.w, 7) + 1e-12, X = px | 0, Y = py | 0, fx = px - X, fy = py - Y, o = (Y * p.w + X) * 4, d = p.data, e = o + p.w * 4, A = (1 - fx) * (1 - fy), B = fx * (1 - fy), C = (1 - fx) * fy, E = fx * fy;
      r += k * (d[o] * A + d[o + 4] * B + d[e] * C + d[e + 4] * E); g += k * (d[o + 1] * A + d[o + 5] * B + d[e + 1] * C + d[e + 5] * E); b += k * (d[o + 2] * A + d[o + 6] * B + d[e + 2] * C + d[e + 6] * E); s += k; if (a > top) top = a;
    }
    if (s) { out[0] = r / s; out[1] = g / s; out[2] = b / s; } out[3] = s ? top : 0; return out;
  };
}
/* farby plôch: mediány stien, podlahy a stropu a priebeh farby steny po výške (doplní sa ním to, čo na fotkách nevidno) */
export function analyse(photos, W, D, H, rows = 96) {
  const at = sampler(photos), cover = [0, 0, 0, 0, 0, 0], N = 48, bands = Array.from({ length: rows }, () => []), flat = [[], [], []];
  for (let s = 0; s < 4; s++) for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const c = at(...surfacePoint(s, (i + 0.5) / N, (j + 0.5) / rows, W, D, H)); if (c[3] > 0.5) { const q = [c[0], c[1], c[2]]; cover[s] += 1 / N / rows; bands[j].push(q); if (i % 3 === 0 && j % 3 === 0) flat[0].push(q); } }
  for (const s of [4, 5]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = at(...surfacePoint(s, (i + 0.5) / N, (j + 0.5) / N, W, D, H)); if (c[3] > 0.5) { cover[s] += 1 / N / N; flat[s - 3].push([c[0], c[1], c[2]]); } }
  const wall = median(flat[0]) || [236, 228, 218], B = bands.map(b => b.length >= 12 ? median(b) : null); let last = B.find(Boolean) || wall; const prof = B.map(b => last = b || last);
  return { cover, wall, floor: median(flat[1]), ceil: median(flat[2]), prof: prof.map((_, i) => [0, 1, 2].map(k => { let s = 0, n = 0; for (let j = Math.max(0, i - 1); j <= Math.min(rows - 1, i + 1); j++) { s += prof[j][k]; n++; } return s / n; })) };
}
/* nakreslí plochu s do RGBA poľa pw × ph */
export function bake(photos, an, s, W, D, H, pw, ph) {
  const at = sampler(photos), out = new Uint8ClampedArray(pw * ph * 4), base = s === 4 ? an.floor || [180, 160, 140] : s === 5 ? an.ceil || [245, 242, 237] : null, n = an.prof.length;
  for (let j = 0; j < ph; j++) { const y = (j + 0.5) / ph * n - 0.5, a = clamp(Math.floor(y), 0, n - 1), b = Math.min(n - 1, a + 1), t = clamp(y - a, 0, 1), F = base || [0, 1, 2].map(k => an.prof[a][k] * (1 - t) + an.prof[b][k] * t);
    for (let i = 0; i < pw; i++) { const c = at(...surfacePoint(s, (i + 0.5) / pw, (j + 0.5) / ph, W, D, H)), k = c[3], o = (j * pw + i) * 4; for (let q = 0; q < 3; q++) out[o + q] = F[q] * (1 - k) + c[q] * k; out[o + 3] = 255; } }
  return out;
}
export const hex = c => "#" + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
/* ohnisko prepočítané na 35 mm film z EXIF-u JPEG fotky, alebo null */
export function exifFocal(buf) {
  try {
    const d = new DataView(buf); if (d.getUint16(0) !== 0xffd8) return null; let p = 2;
    while (p < d.byteLength - 12) {
      const m = d.getUint16(p), n = d.getUint16(p + 2); if (m >> 8 !== 0xff || m === 0xffda) return null;
      if (m === 0xffe1 && d.getUint32(p + 4) === 0x45786966) {
        const t = p + 10, le = d.getUint16(t) === 0x4949, u16 = o => d.getUint16(t + o, le), u32 = o => d.getUint32(t + o, le), find = (ifd, tag) => { const c = u16(ifd); for (let i = 0; i < c; i++) if (u16(ifd + 2 + i * 12) === tag) return ifd + 2 + i * 12; return 0; };
        const e = find(u32(4), 0x8769); if (!e) return null; const f = find(u32(e + 8), 0xa405); const v = f ? u16(f + 8) : 0; return v >= 8 && v <= 200 ? v : null;
      }
      p += 2 + n;
    }
  } catch (e) { } return null;
}
