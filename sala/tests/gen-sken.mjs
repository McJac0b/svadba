/* Vymyslený sken sály s typickými chybami: diery v stenách, zlé natočenie, posunutý stred, zlá mierka, nerovná podlaha, zvyšky nábytku.
   node sala/tests/gen-sken.mjs            → sala/ukazka/sken-ukazka.glb a .spz (súbory, ktoré načíta tlačidlo „Ukážkový sken“)
   import { buildScan, toGlb, toSpz, toPly } → testy si z neho robia ďalšie varianty. */
import { gzipSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mul, apply, translate, scaleM, rotY } from "../js/geom.js";

export const TRUE = { w: 16, d: 11, h: 3.6, cube: { x: 5, z: 3, s: 1 } }; // skutočné rozmery v metroch
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const deg = Math.PI / 180;
export const SCAN_SCALE = 0.93; // sken je o 7 % menší než skutočnosť
export const MESH_M = mul(translate(3.4, -1.3, 5.2), mul(rotX(6 * deg), mul(rotY(23 * deg), scaleM(SCAN_SCALE))));
export const SPLAT_M = mul(translate(-2, 0.8, 1.5), mul(rotX(-4 * deg), mul(rotY(-51 * deg), scaleM(0.41)))); // splat má vlastnú mierku aj natočenie

const rng = (s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(42);
/* trojuholníky v skutočných súradniciach: { p:[[x,y,z]×3], c:[r,g,b] } */
export function buildScan({ holes = true, furniture = true, noise = 0.008, wavy = 0.025, step = 0.25 } = {}) {
  const T = [], { w, d, h, cube } = TRUE, bump = (x, z) => wavy * (Math.sin(x * 0.7) * Math.cos(z * 0.9) + 0.3 * Math.sin(x * 2.1 + z)) / 1.3;
  const memo = new Map(), jig = p => { const k = p.map(v => v.toFixed(3)).join(); if (!memo.has(k)) memo.set(k, p.map(v => v + (rng() - 0.5) * 2 * noise)); return memo.get(k); };
  // plocha: roh o, smery u a v, dĺžky; hole(s,t) = diera
  const sheet = (o, u, v, lu, lv, col, { hole = () => false, fn = p => p, st = step } = {}) => {
    const nu = Math.max(1, Math.round(lu / st)), nv = Math.max(1, Math.round(lv / st)), at = (i, j) => jig(fn([0, 1, 2].map(k => o[k] + u[k] * lu * i / nu + v[k] * lv * j / nv)));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const s = (i + 0.5) / nu * lu, t = (j + 0.5) / nv * lv; if (hole(s, t)) continue;
      const k = 0.92 + rng() * 0.12, c = (typeof col === "function" ? col(s, t) : col).map(x => Math.min(1, x * k)), a = at(i, j), b = at(i + 1, j), e = at(i + 1, j + 1), f = at(i, j + 1);
      T.push({ p: [a, b, e], c }, { p: [a, e, f], c });
    }
  };
  const blob = (s, t, L) => holes && L.some(([x, y, r]) => Math.hypot(s - x, t - y) < r);
  const plank = (s, t) => (Math.floor(t / 0.5) % 2 ? [0.62, 0.45, 0.3] : [0.68, 0.5, 0.34]);
  sheet([-w / 2, 0, d / 2], [1, 0, 0], [0, 0, -1], w, d, plank, { fn: p => [p[0], bump(p[0], p[2]), p[2]], hole: (s, t) => blob(s, t, [[2, 9, 0.7], [11, 4, 0.5]]) });
  sheet([-w / 2, h, -d / 2], [1, 0, 0], [0, 0, 1], w, d, [0.93, 0.92, 0.9], { hole: (s, t) => blob(s, t, [[4, 3, 1.4], [10, 7, 1.8], [13, 2, 0.9]]) });
  const win = (s, t) => [3, 7, 11].some(x => s > x && s < x + 1.75 && t > 0.9 && t < 2.6), wall = [0.9, 0.86, 0.8];
  sheet([-w / 2, 0, -d / 2], [1, 0, 0], [0, 1, 0], w, h, wall, { hole: (s, t) => win(s, t) || blob(s, t, [[14.5, 2.8, 0.6]]) });
  sheet([w / 2, 0, d / 2], [-1, 0, 0], [0, 1, 0], w, h, wall, { hole: (s, t) => s > 7 && s < 9 && t < 2.2 || blob(s, t, [[3, 1.6, 0.9], [12, 2.6, 1.1]]) });
  sheet([-w / 2, 0, d / 2], [0, 0, -1], [0, 1, 0], d, h, wall, { hole: (s, t) => blob(s, t, [[5, 2, 0.8]]) });
  sheet([w / 2, 0, -d / 2], [0, 0, 1], [0, 1, 0], d, h, wall, { hole: (s, t) => s > 8 && s < 9 && t < 2.05 || blob(s, t, [[2, 3, 0.7]]) });
  const box = (x, z, sx, sy, sz, y0, col, st = 0.3) => {
    const a = x - sx / 2, b = x + sx / 2, e = z - sz / 2, f = z + sz / 2;
    sheet([a, y0 + sy, f], [1, 0, 0], [0, 0, -1], sx, sz, col, { st }); sheet([a, y0, f], [1, 0, 0], [0, 1, 0], sx, sy, col, { st }); sheet([b, y0, e], [-1, 0, 0], [0, 1, 0], sx, sy, col, { st });
    sheet([a, y0, e], [0, 0, 1], [0, 1, 0], sz, sy, col, { st }); sheet([b, y0, f], [0, 0, -1], [0, 1, 0], sz, sy, col, { st });
  };
  if (furniture) { // zvyšky nábytku, ktoré v sále nebudú
    box(-5, 2.5, 1.9, 0.08, 0.85, 0.68, [0.55, 0.38, 0.24]); [[-5.8, 2.2], [-4.2, 2.2], [-5.8, 2.8], [-4.2, 2.8]].forEach(([x, z]) => box(x, z, 0.08, 0.68, 0.08, 0, [0.4, 0.28, 0.2], 0.5));
    box(-4.8, 3.6, 0.45, 0.9, 0.45, 0, [0.35, 0.2, 0.2]); box(-6.2, 3.5, 0.45, 0.9, 0.45, 0, [0.35, 0.2, 0.2]);
  }
  const n0 = noise; noise = 0; memo.clear(); box(cube.x, cube.z, cube.s, cube.s, cube.s, 0, [0.15, 0.4, 0.85], 1); noise = n0; // kontrolný kváder presne 1 m
  return T;
}
export const trisArray = (T, m) => { const o = new Float32Array(T.length * 9); T.forEach((t, i) => t.p.forEach((p, k) => o.set(apply(m, p), i * 9 + k * 3))); return o; };

export function toGlb(T, m = MESH_M) {
  const map = new Map(), pos = [], col = [], idx = [];
  T.forEach(t => t.p.forEach(p => { const q = apply(m, p), k = q.map(v => v.toFixed(4)).join() + t.c.map(v => v.toFixed(2)).join(); let i = map.get(k); if (i === undefined) { i = pos.length / 3; map.set(k, i); pos.push(...q); col.push(...t.c.map(v => Math.round(Math.pow(v, 2.2) * 255)), 255); } idx.push(i); }));
  const n = pos.length / 3, P = Buffer.from(new Float32Array(pos).buffer), C = Buffer.from(Uint8Array.from(col)), I = Buffer.from(new Uint32Array(idx).buffer), bin = Buffer.concat([P, C, I]);
  const mm = [0, 1, 2].map(k => { let a = Infinity, b = -Infinity; for (let i = k; i < pos.length; i += 3) { a = Math.min(a, pos[i]); b = Math.max(b, pos[i]); } return [Math.fround(a), Math.fround(b)]; });
  const json = { asset: { version: "2.0", generator: "svadba-sala vymyslený sken" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "sken" }], meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: C.length }, { buffer: 0, byteOffset: P.length + C.length, byteLength: I.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: n, type: "VEC3", min: mm.map(v => v[0]), max: mm.map(v => v[1]) }, { bufferView: 1, componentType: 5121, normalized: true, count: n, type: "VEC4" }, { bufferView: 2, componentType: 5125, count: idx.length, type: "SCALAR" }] };
  return packGlb(json, bin);
}
export function packGlb(json, bin) {
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); bin = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const h = Buffer.alloc(12), a = Buffer.alloc(8), b = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + bin.length, 8); a.writeUInt32LE(j.length, 0); a.writeUInt32LE(0x4e4f534a, 4); b.writeUInt32LE(bin.length, 0); b.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, a, j, b, bin]);
}
/* splaty rozhodené po plochách: { p, c, s } v súradniciach splatu */
export function splats(T, count = 45000, m = SPLAT_M) {
  const k = Math.hypot(m[0], m[1], m[2]), out = [], area = t => { const [a, b, c] = t.p, u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
  const tot = T.reduce((s, t) => s + area(t), 0);
  for (const t of T) { let n = area(t) / tot * count; n = Math.floor(n) + (rng() < n % 1 ? 1 : 0); for (let i = 0; i < n; i++) { let a = rng(), b = rng(); if (a + b > 1) { a = 1 - a; b = 1 - b; } out.push({ p: apply(m, [0, 1, 2].map(q => t.p[0][q] * (1 - a - b) + t.p[1][q] * a + t.p[2][q] * b)), c: t.c, s: 0.07 * k * (0.8 + rng() * 0.5) }); } }
  return out;
}
export function toSpz(S) {
  const n = S.length, h = Buffer.alloc(16), P = Buffer.alloc(n * 9), A = Buffer.alloc(n, 235), C = Buffer.alloc(n * 3), Z = Buffer.alloc(n * 3), R = Buffer.alloc(n * 3, 128), b = v => Math.max(0, Math.min(255, Math.round(v)));
  h.writeUInt32LE(0x5053474e, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(n, 8); h[13] = 12;
  S.forEach((s, i) => { for (let k = 0; k < 3; k++) { P.writeIntLE(Math.round(s.p[k] * 4096), i * 9 + k * 3, 3); C[i * 3 + k] = b(((s.c[k] - 0.5) / 0.282095 * 0.15 + 0.5) * 255); Z[i * 3 + k] = b((Math.log(s.s) + 10) * 16); } });
  return gzipSync(Buffer.concat([h, P, A, C, Z, R]), { level: 9 });
}
export function toPly(S) {
  const f = ["x", "y", "z", "f_dc_0", "f_dc_1", "f_dc_2", "opacity", "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"], d = new Float32Array(S.length * 14);
  S.forEach((s, i) => d.set([...s.p, ...s.c.map(c => (c - 0.5) / 0.282095), 2.5, ...Array(3).fill(Math.log(s.s)), 1, 0, 0, 0], i * 14));
  return Buffer.concat([Buffer.from(`ply\nformat binary_little_endian 1.0\nelement vertex ${S.length}\n${f.map(x => `property float ${x}\n`).join("")}end_header\n`), Buffer.from(d.buffer)]);
}
/* formát .splat: poloha, veľkosť, farba s krytím, otočenie; 32 bajtov na bod */
export function toSplat(S) { const b = Buffer.alloc(S.length * 32); S.forEach((s, i) => { const o = i * 32; for (let k = 0; k < 3; k++) { b.writeFloatLE(s.p[k], o + k * 4); b.writeFloatLE(s.s, o + 12 + k * 4); b[o + 24 + k] = Math.max(0, Math.min(255, Math.round(s.c[k] * 255))); b[o + 29 + k] = 128; } b[o + 27] = 235; b[o + 28] = 255; }); return b; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL("../ukazka/", import.meta.url); mkdirSync(dir, { recursive: true });
  const T = buildScan(), g = toGlb(T), s = toSpz(splats(T)); writeFileSync(new URL("sken-ukazka.glb", dir), g); writeFileSync(new URL("sken-ukazka.spz", dir), s);
  console.log(`trojuholníky ${T.length}, GLB ${(g.length / 1024).toFixed(0)} kB, SPZ ${(s.length / 1024).toFixed(0)} kB`);
}
