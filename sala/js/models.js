/* Vlastné 3D modely nábytku a výzdoby. Opakované kusy sa kreslia cez instancing: rovnaký tvar + materiál = jedno vykreslenie. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TYPES, chairLayout, isTable } from "./catalog.js";
import { seatsOf, decorFor, colorFor } from "./project.js";
import { centerCount } from "./lists.js";
import { extra } from "./models2.js";

const M4 = THREE.Matrix4, V3 = THREE.Vector3;
const rngOf = str => { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; }; };
const TMP = { p: new V3(), q: new THREE.Quaternion(), s: new V3(), e: new THREE.Euler() };
export const mat4 = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => new M4().compose(TMP.p.set(x, y, z), TMP.q.setFromEuler(TMP.e.set(rx, ry, rz, "YXZ")), TMP.s.set(sx, sy, sz));

/* ---------- tvary ---------- */
const bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const rod = (r, a, b, seg = 8) => { const A = new V3(...a), B = new V3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize())); const c = A.add(B).multiplyScalar(0.5); return g.translate(c.x, c.y, c.z); };
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const merge = L => mergeGeometries(L.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); return n; }));
const FIX = {
  box: () => bx(1, 1, 1),
  cyl: () => new THREE.CylinderGeometry(1, 1, 1, 48).translate(0, 0.5, 0),
  cylS: () => new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0),
  sph: () => new THREE.SphereGeometry(1, 14, 10),
  bulb: () => new THREE.SphereGeometry(1, 6, 5),
  plate: () => lathe([[0, 0.006], [0.085, 0.006], [0.1, 0.012], [0.135, 0.02], [0.135, 0.016], [0.1, 0.004], [0, 0]], 24),
  glass: () => lathe([[0, 0], [0.034, 0.002], [0.006, 0.01], [0.004, 0.09], [0.028, 0.11], [0.038, 0.145], [0.034, 0.19], [0.032, 0.19]], 12),
  flute: () => lathe([[0, 0], [0.03, 0.002], [0.005, 0.01], [0.004, 0.08], [0.02, 0.1], [0.025, 0.16], [0.022, 0.22], [0.02, 0.22]], 12),
  tumbler: () => lathe([[0, 0], [0.032, 0], [0.036, 0.1], [0.034, 0.1]], 12),
  napkin: () => { const g = new THREE.ConeGeometry(0.055, 0.12, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.55).translate(0, 0.075, 0); return g; },
  card: () => merge([new THREE.BoxGeometry(0.085, 0.05, 0.002).rotateX(-0.45).translate(0, 0.024, 0.011), new THREE.BoxGeometry(0.085, 0.05, 0.002).rotateX(0.45).translate(0, 0.024, -0.011)]),
  cutlery: () => merge([bx(0.012, 0.004, 0.19, -0.165), bx(0.012, 0.004, 0.19, -0.19), bx(0.012, 0.004, 0.2, 0.165)]),
  vaseLow: () => lathe([[0, 0], [0.05, 0], [0.075, 0.04], [0.07, 0.09], [0.05, 0.12], [0.055, 0.13], [0.05, 0.13], [0.045, 0.11]], 18),
  vaseTall: () => lathe([[0, 0], [0.075, 0], [0.075, 0.012], [0.02, 0.03], [0.016, 0.42], [0.06, 0.52], [0.075, 0.6], [0.07, 0.6]], 18),
  vaseBig: () => lathe([[0, 0], [0.14, 0], [0.2, 0.2], [0.17, 0.45], [0.1, 0.6], [0.13, 0.66], [0.12, 0.66]], 24),
  bloom: () => { // ružička: tri vrstvy okvetných lístkov
    const L = [new THREE.SphereGeometry(0.45, 8, 6)];
    [[6, 0.55, 0.15, 0.7], [7, 0.8, -0.1, 0.35]].forEach(([n, r, y, tilt]) => { for (let i = 0; i < n; i++) L.push(new THREE.SphereGeometry(0.42, 6, 4).scale(1, 1, 0.35).rotateX(-tilt).translate(0, y, r * 0.75).rotateY(i / n * Math.PI * 2 + y * 3)); });
    return merge(L);
  },
  leaf: () => new THREE.SphereGeometry(1, 6, 4).scale(0.28, 0.05, 1).translate(0, 0, 1),
  flame: () => lathe([[0, -0.012], [0.005, -0.004], [0.006, 0.003], [0.003, 0.016], [0, 0.026]], 8),
  balloon: () => lathe([[0, -0.17], [0.012, -0.172], [0.006, -0.155], [0.05, -0.12], [0.11, -0.05], [0.135, 0.03], [0.12, 0.1], [0.07, 0.15], [0, 0.165]], 18),
  // stolička: sedí pri +z, pozerá sa na −z
  chair: () => { const w = 0.2, L = [[-w, 0.19], [w, 0.19]].map(([x, z]) => rod(0.013, [x, 0, z + 0.03], [x, 0.92, z + 0.02], 8)); [[-w, -0.19], [w, -0.19]].forEach(([x, z]) => L.push(rod(0.013, [x, 0, z], [x, 0.45, z], 8)));
    [0.9, 0.79, 0.55].forEach(y => L.push(rod(0.011, [-w, y, 0.21], [w, y, 0.21], 8))); [-0.12, -0.06, 0, 0.06, 0.12].forEach(x => L.push(rod(0.007, [x, 0.55, 0.21], [x, 0.79, 0.21], 6)));
    [[-w, w, 0.19, 0.19], [-w, w, -0.19, -0.19], [-w, -w, -0.19, 0.19], [w, w, -0.19, 0.19]].forEach(([a, b, c, d]) => { L.push(rod(0.009, [a, 0.2, c], [b, 0.2, d], 6), rod(0.012, [a, 0.43, c], [b, 0.43, d], 6)); }); return merge(L); },
  pad: () => new THREE.CylinderGeometry(0.27, 0.28, 0.035, 4, 1).rotateY(Math.PI / 4).translate(0, 0.455, 0),
  cover: () => { const s = new THREE.CylinderGeometry(0.315, 0.35, 0.47, 4, 1).rotateY(Math.PI / 4), b = new THREE.BoxGeometry(0.45, 0.92, 0.07, 1, 1, 1); return merge([s.translate(0, 0.235, 0), b.translate(0, 0.46, 0.215)]); },
  sash: () => merge([bx(0.465, 0.11, 0.09, 0, 0.56, 0.215)]),
  bow: () => merge([new THREE.SphereGeometry(0.07, 8, 6).scale(1.25, 0.75, 0.4).rotateZ(0.35).translate(0.085, 0.63, 0.275), new THREE.SphereGeometry(0.07, 8, 6).scale(1.25, 0.75, 0.4).rotateZ(-0.35).translate(-0.085, 0.63, 0.275), new THREE.SphereGeometry(0.03, 8, 6).translate(0, 0.62, 0.285), bx(0.045, 0.28, 0.008, 0, 0, 0).rotateZ(0.18).translate(0.045, 0.33, 0.275), bx(0.045, 0.28, 0.008, 0, 0, 0).rotateZ(-0.18).translate(-0.045, 0.33, 0.275)]),
  speaker: () => merge([bx(0.42, 0.95, 0.38), new THREE.CylinderGeometry(0.15, 0.15, 0.02, 20).rotateX(Math.PI / 2).translate(0, 0.32, 0.195), new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16).rotateX(Math.PI / 2).translate(0, 0.7, 0.195)]),
  mic: () => merge([new THREE.CylinderGeometry(0.13, 0.13, 0.015, 16).translate(0, 0.008, 0), rod(0.009, [0, 0, 0], [0, 1.45, 0]), new THREE.SphereGeometry(0.03, 8, 6).translate(0, 1.47, 0)]),
  ringlight: () => new THREE.TorusGeometry(0.22, 0.022, 8, 28)
};
let X = null; // ďalšie modely z models2.js
/* tvary podľa rozmerov (kľúč obsahuje čísla) */
function sized(key) {
  const [k, ...a] = key.split(":"), [w, d, h, drop] = a.map(Number);
  if (k === "clothR" || k === "clothB") { // obrus: vrch + zvlnený okraj
    const per = 96, ring = []; const seg = k === "clothR" ? Array.from({ length: per }, (_, i) => { const t = i / per * Math.PI * 2; return [Math.sin(t) * w / 2, Math.cos(t) * w / 2, Math.sin(t), Math.cos(t), t * 9]; }) : boxRing(w, d, per);
    const pos = [], idx = [], rows = 4, flare = drop > 0.4 ? 0.05 : 0.02;
    pos.push(0, h, 0); seg.forEach(([x, z]) => pos.push(x, h, z));
    for (let i = 0; i < seg.length; i++) idx.push(0, 1 + i, 1 + (i + 1) % seg.length);
    const base = pos.length / 3;
    for (let r = 0; r <= rows; r++) { const f = r / rows; seg.forEach(([x, z, nx, nz, ph]) => { const o = f * flare + Math.sin(ph) * 0.022 * f; pos.push(x + nx * o, h - f * drop, z + nz * o); }); }
    const n = seg.length; for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const p = base + r * n + i, q = base + r * n + (i + 1) % n; idx.push(p, p + n, q, q, p + n, q + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  if (k === "drape") { // záves so zvlnením
    const nx = Math.max(12, Math.round(w * 26)), g = new THREE.PlaneGeometry(w, h, nx, 6).translate(0, h / 2, 0), p = g.attributes.position; g.deleteAttribute("uv");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.045 * (0.6 + 0.4 * (1 - p.getY(i) / h)) + Math.sin(p.getX(i) * 7) * 0.02); g.computeVertexNormals(); return g;
  }
  if (k === "wire") { const n = Math.max(2, Math.round(w / 3)), pts = []; for (let i = 0; i <= n * 10; i++) pts.push(new V3(w * i / (n * 10) - w / 2, sag(i / (n * 10), w, n), 0)); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 10, 0.006, 5); g.deleteAttribute("uv"); return g; }
  const g = X.sized(k, w, d, h); if (g) return g;
  throw new Error("Neznámy tvar " + key);
}
function boxRing(w, d, per) { const out = [], L = 2 * (w + d), n = Math.max(48, Math.round(L * 14)), c = [[w / 2, d / 2, 0, 1, -1, 0, w], [-w / 2, d / 2, -1, 0, 0, -1, d], [-w / 2, -d / 2, 0, -1, 1, 0, w], [w / 2, -d / 2, 1, 0, 0, 1, d]]; let ph = 0;
  c.forEach(([x, z, nx, nz, ux, uz, len]) => { const k = Math.max(2, Math.round(n * len / L)); for (let i = 0; i < k; i++) { const t = i / k; out.push([x + ux * len * t, z + uz * len * t, i ? nx : (nx - ux) * 0.7, i ? nz : (nz - uz) * 0.7, ph + t * k * 0.9]); } ph += k * 0.9; }); return out.reverse(); }
const sag = (t, w, n) => { const u = (t * n) % 1; return -Math.min(0.35, w / n * 0.1) * 4 * u * (1 - u); };
const geos = new Map();
export function geometry(key) { if (!geos.has(key)) { const g = FIX[key] ? FIX[key]() : sized(key); if (FIX[key]) g.deleteAttribute("uv"); geos.set(key, g); } return geos.get(key); }

const std = o => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
export const MATS = {
  cloth: std({ roughness: 0.95, side: THREE.DoubleSide }), wood: std({ roughness: 0.55 }), matte: std({ roughness: 0.85 }), metal: std({ roughness: 0.3, metalness: 0.75 }),
  porcelain: std({ roughness: 0.25 }), glass: new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  petal: std({ roughness: 0.9 }), leaf: std({ roughness: 0.8, side: THREE.DoubleSide }), rubber: std({ roughness: 0.3 }), wax: std({ roughness: 0.6, emissive: "#ffb066", emissiveIntensity: 0.05 }),
  glow: new THREE.MeshBasicMaterial({ toneMapped: false }),
  acryl: new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, color: "#eaf2f6" }), glassC: new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  beam: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), sheer: new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
  paper: std({ roughness: 0.9, emissive: "#ffe9c8", emissiveIntensity: 0.22 }), mirror: new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 1, flatShading: true })
};
const NOSHADOW = new Set(["glass", "glow", "acryl", "glassC", "beam"]);

/* ---------- skladanie predmetov z dielov ---------- */
function bouquet(add, rnd, y, r, v, c, n) {
  for (let i = 0; i < n; i++) { const a = i * 2.399, t = Math.sqrt((i + 0.5) / n), rr = r * t, h = y + r * (1.05 - t * t * 0.85), s = r * (0.3 + rnd() * 0.12); add("bloom", "petal", rnd() < 0.6 ? c("flower1") : c("flower2"), mat4(Math.sin(a) * rr, h, Math.cos(a) * rr, s, s, s, a, t * 0.9)); }
  for (let i = 0; i < Math.round(n * 0.9); i++) { const a = rnd() * 6.28, l = r * (0.4 + rnd() * 0.25); add("leaf", "leaf", c("green"), mat4(Math.sin(a) * r * 0.5, y + r * 0.35 * rnd(), Math.cos(a) * r * 0.5, l, l, l, a, -0.15 - rnd() * 0.5)); }
}
const candle = (add, x, y, z, h, r = 0.011) => { add("cylS", "wax", "#fffaf0", mat4(x, y, z, r, h, r)); add("flame", "glow", "#ffd27a", mat4(x, y + h + 0.014, z)); };
function pillarCandle(add, x, y, z, h) { add("cylS", "wax", "#fffaf0", mat4(x, y, z, 0.032, h, 0.032)); add("flame", "glow", "#ffd27a", mat4(x, y + h + 0.014, z)); }

export const PARTS = {
  table(it, add, ctx) {
    const d = ctx.decor, c = r => colorFor(ctx.v, d, r), circ = TYPES[it.type].round, round = circ || it.type === "oval", bar = it.type === "cocktail", kid = it.type === "kids" ? 0.74 : 1, n = ctx.seats, H = it.h, rnd = rngOf(it.id), th = 0.035;
    if (d.cloth === "none") {
      const wood = it.color || c("wood");
      if (round) { add("cyl", "wood", wood, mat4(0, H - th, 0, it.w / 2, th, it.d / 2)); for (const x of circ ? [0] : [-it.w * 0.24, it.w * 0.24]) { add("cylS", "metal", "#77706a", mat4(x, 0, 0, 0.05, H - th, 0.05)); add("cyl", "metal", "#77706a", mat4(x, 0, 0, it.d * 0.22, 0.03, it.d * 0.22)); } }
      else { add("box", "wood", wood, mat4(0, H - th, 0, it.w, th, it.d)); for (const x of [-1, 1]) for (const z of [-1, 1]) add("cylS", "metal", "#77706a", mat4(x * (it.w / 2 - 0.07), 0, z * (it.d / 2 - 0.07), 0.022, H - th, 0.022)); }
    } else if (bar && d.cloth === "long") { add(`stretch:${r3(it.w)}:0:${r3(H)}`, "cloth", c("cloth"), mat4()); add("cylS", "cloth", c("runner"), mat4(0, H * 0.47, 0, it.w * 0.275, 0.07, it.w * 0.275)); }
    else { const drop = d.cloth === "long" ? H - 0.012 : d.cloth === "mid" ? H * 0.55 : Math.min(0.28, H * 0.5); add(`${round ? "clothR" : "clothB"}:${r3(it.w + 0.02)}:${r3(it.d + 0.02)}:${r3(H)}:${r3(drop)}`, "cloth", c("cloth"), mat4()); if (d.overlay && !bar) add(`${round ? "clothR" : "clothB"}:${r3(it.w + 0.045)}:${r3(it.d + 0.045)}:${r3(H + 0.003)}:${r3(Math.min(0.2, drop * 0.7))}`, "cloth", c("runner"), mat4()); if (d.cloth !== "long") { if (round) { add("cylS", "metal", "#77706a", mat4(0, 0, 0, 0.05, H - 0.02, 0.05)); add("cyl", "metal", "#77706a", mat4(0, 0, 0, it.d * 0.22, 0.03, it.d * 0.22)); } else for (const x of [-1, 1]) for (const z of [-1, 1]) add("cylS", "metal", "#77706a", mat4(x * (it.w / 2 - 0.07), 0, z * (it.d / 2 - 0.07), 0.022, H - 0.02, 0.022)); } }
    const y = H + (d.overlay ? 0.006 : 0.002);
    if (d.runner && !bar) { const L = round ? it.w + 0.03 : it.w + 0.05, W = round ? Math.min(0.4, it.w * 0.25) : Math.min(0.36, it.d * 0.4); add("box", "cloth", c("runner"), mat4(0, y, 0, L, 0.004, W)); for (const s of [-1, 1]) add("box", "cloth", c("runner"), mat4(s * (L / 2 + 0.012), H - 0.22, 0, 0.006, 0.225, W)); }
    const top = d.runner && !bar ? y + 0.004 : y;
    for (const s of chairLayout(it, n)) {
      const m = mat4(s.x, 0, s.z, kid, kid, kid, s.rot);
      if (bar) { add("stool", "wood", c("chair"), mat4(s.x * 1.12, 0, s.z * 1.12, 1, 1, 1, s.rot)); continue; }
      if (d.cover === "cover" || d.cover === "sash") add("cover", "cloth", c("cloth"), m); else X.chair(add, d, c, m);
      if (d.cover === "sash") { add("sash", "cloth", c("napkin"), m); add("bow", "cloth", c("napkin"), m); } else if (d.cover === "bow") add("bow", "cloth", c("napkin"), m);
      const [px, pz] = s.plate, at = (x, z, k = 1) => mat4(px, y, pz, 1, 1, 1, s.rot).multiply(mat4(x, 0, z, k));
      if (d.plates) { if (d.charger) add("plate", "metal", c("metal"), at(0, 0, 1.12)); add("plate", "porcelain", c("plate"), mat4(px, y + 0.006, pz)); add("cutlery", "metal", "#d5d2cc", at(0, 0)); }
      if (d.napkins && d.fold === "flat") add("napFlat", "cloth", c("napkin"), at(-0.178, 0)); else if (d.napkins && d.fold === "roll") { add("napRoll", "cloth", c("napkin"), mat4(px, y + (d.plates ? 0.012 : 0), pz, 1, 1, 1, s.rot + 0.5)); add("ring", "metal", c("metal"), mat4(px, y + (d.plates ? 0.034 : 0.022), pz, 0.024, 0.024, 0.5, s.rot + 0.5)); } else if (d.napkins) add("napkin", "cloth", c("napkin"), mat4(px, y + (d.plates ? 0.01 : -0.012), pz, 1, 1, 1, s.rot));
      if (d.menu) add("menu", "matte", "#fffdf8", d.plates && (!d.napkins || d.fold !== "cone") ? mat4(px, y + 0.026, pz, 1, 1, 1, s.rot) : at(0.235, 0)); if (d.favors) { add("box", "matte", c("runner"), at(-0.13, -0.17, 0.05)); add("sph", "petal", c("flower1"), at(-0.13, -0.17).multiply(mat4(0, 0.058, 0, 0.016, 0.01, 0.016))); }
      if (d.glasses > 0) add("glass", "glass", "#ffffff", at(0.13, -0.15)); if (d.glasses > 1) add("flute", "glass", "#ffffff", at(0.06, -0.19)); if (d.glasses > 2) add("tumbler", "glass", "#ffffff", at(0.2, -0.11));
      if (d.cards) add("card", "matte", "#fffdf8", at(-0.02, -0.19));
    }
    if (d.petals && !bar) X.spill(add, rnd, c, Math.min(60, Math.round(it.w * 14)), it.w * (round ? 0.5 : 0.85), it.d * (round ? 0.45 : 0.35), top + 0.004, 0.02);
    if (bar) { if (d.center === "candles") pillarCandle(add, 0, y, 0, 0.09); else if (d.center !== "none") { add("bud", "porcelain", "#fbf7f1", mat4(0, y, 0, 1.3)); add("cylS", "leaf", c("green"), mat4(0, y + 0.1, 0, 0.004, 0.17, 0.004)); add("bloom", "petal", c("flower1"), mat4(0, y + 0.28, 0, 0.055)); add("leaf", "leaf", c("green"), mat4(0, y + 0.2, 0, 0.07, 0.07, 0.07, 1, -0.6)); } return; }
    const K = centerCount(it);
    for (let k = 0; k < K; k++) {
      const x0 = circ ? 0 : (k + 0.5) / K * it.w - it.w / 2, side = (i, m, R) => { const a = i / m * Math.PI * 2 + 0.4; return circ ? [Math.sin(a) * R, Math.cos(a) * R] : [x0 + (i % 2 ? 1 : -1) * (0.17 + Math.floor(i / 2) * 0.12), i % 4 < 2 ? 0.05 : -0.05]; };
      const at = (g, m, col, M) => add(g, m, col, mat4(x0, 0, 0).multiply(M));
      if (d.center === "low" || d.center === "mix") { at("vaseLow", "porcelain", "#fbf7f1", mat4(0, top, 0)); bouquet(at, rnd, top + 0.1, 0.13, ctx.v, c, 13); }
      if (X.CENTER[d.center]) X.CENTER[d.center](at, rnd, top, c, K); if (d.center === "tall") { at("vaseTall", "metal", c("metal"), mat4(0, top, 0)); bouquet(at, rnd, top + 0.56, 0.24, ctx.v, c, 26); }
      if (d.center === "mix" || d.center === "candles") for (let i = 0; i < d.candles; i++) { const [x, z] = side(i, d.candles, d.center === "mix" ? 0.24 : 0.12); if (d.center === "mix") { add("cylS", "metal", c("metal"), mat4(x, top, z, 0.03, 0.012, 0.03)); candle(add, x, top + 0.012, z, 0.16 + (i % 3) * 0.05); } else pillarCandle(add, x, top, z, 0.08 + (i % 3) * 0.05); }
      if (d.center === "green") for (let i = 0; i < d.candles; i++) { const [x, z] = side(i, d.candles, it.w * 0.2); pillarCandle(add, x, top, z, 0.07 + (i % 3) * 0.04); }
    }
    if (d.center === "green") { const L = round ? Math.PI * 2 * it.w * 0.2 : it.w * 0.9, m = Math.round(L * 34); for (let i = 0; i < m; i++) { const t = i / m, a = t * Math.PI * 2, x = round ? Math.sin(a) * it.w * 0.2 : (t - 0.5) * L, z = round ? Math.cos(a) * it.d * 0.2 : Math.sin(t * 14) * 0.03, l = 0.05 + rnd() * 0.035; add("leaf", "leaf", c("green"), mat4(x, top + 0.01 + rnd() * 0.02, z, l, l, l, rnd() * 6.28, -0.2 * rnd())); if (i % 9 === 4) add("bloom", "petal", c(rnd() < 0.5 ? "flower1" : "flower2"), mat4(x, top + 0.035, z, 0.036, 0.036, 0.036, rnd() * 6)); } }
  },
  clothed(it, add, ctx) {
    const c = r => ctx.v.palette[r], round = it.type === "cake", H = it.h, rnd = rngOf(it.id);
    add(`${round ? "clothR" : "clothB"}:${r3(it.w)}:${r3(it.d)}:${r3(H)}:${r3(H - 0.012)}`, "cloth", it.color || c("cloth"), mat4());
    if (it.type === "cake") { let y = H; [[0.2, 0.13], [0.145, 0.12], [0.095, 0.11]].forEach(([r, h]) => { add("cyl", "matte", "#fffaf3", mat4(0, y, 0, r, h, r)); add("cyl", "matte", c("runner"), mat4(0, y, 0, r + 0.003, 0.018, r + 0.003)); y += h; }); bouquet(add, rnd, y - 0.02, 0.07, ctx.v, c, 7); for (let i = 0; i < 6; i++) { const a = i * 0.45 + 0.4; add("bloom", "petal", c(i % 2 ? "flower1" : "flower2"), mat4(Math.sin(a) * 0.17, H + 0.13 + i * 0.03, Math.cos(a) * 0.17, 0.032)); } return; }
    if (it.type === "gifts") { for (let i = 0; i < 7; i++) { const s = 0.14 + rnd() * 0.16, x = (i / 6 - 0.5) * (it.w - 0.35), z = (rnd() - 0.5) * (it.d - 0.35), h = s * (0.6 + rnd() * 0.5), col = [c("runner"), c("napkin"), c("accent"), "#fffaf3"][i % 4]; add("box", "matte", col, mat4(x, H, z, s, h, s * 0.8, rnd())); add("box", "cloth", c("metal"), mat4(x, H, z, 0.02, h + 0.004, s * 0.81, 0)); } return; }
    if (it.type === "buffet") { const k = Math.max(1, Math.floor((it.w - 0.2) / 0.55)); for (let i = 0; i < k; i++) { const x = (i + 0.5) / k * (it.w - 0.1) - (it.w - 0.1) / 2; add("box", "metal", "#d4d2ce", mat4(x, H, 0.06, 0.42, 0.13, Math.min(0.34, it.d * 0.45))); add("cylS", "metal", "#e5e3df", mat4(x - 0.2, H + 0.13, 0.06, 0.15, 0.4, Math.min(0.15, it.d * 0.2), 0, 0, -Math.PI / 2)); add("cylS", "metal", c("metal"), mat4(x, H + 0.26, 0.2, 0.012, 0.04, 0.012)); }
      for (const s of [-1, 1]) add("plate", "porcelain", "#ffffff", mat4(s * (it.w / 2 - 0.16), H + 0.01, -it.d * 0.28)); return; }
    // candy bar: etažéry, misky a zákusky
    const k = Math.max(2, Math.floor(it.w / 0.45)); for (let i = 0; i < k; i++) { const x = (i + 0.5) / k * (it.w - 0.1) - (it.w - 0.1) / 2, tall = i % 2 === 0;
      if (tall) [0, 0.17, 0.32].forEach((y, q) => { const r = 0.16 - q * 0.035; add("cyl", "porcelain", "#ffffff", mat4(x, H + 0.04 + y, 0, r, 0.008, r)); add("cylS", "metal", c("metal"), mat4(x, H, 0, 0.007, 0.06 + y, 0.007)); for (let j = 0; j < 7 - q; j++) { const a = j / (7 - q) * 6.28; add("sph", "matte", [c("flower1"), c("napkin"), "#fff6e6"][(j + q) % 3], mat4(x + Math.sin(a) * r * 0.72, H + 0.068 + y, Math.cos(a) * r * 0.72, 0.024, 0.02, 0.024)); } });
      else { add("tumbler", "glass", "#ffffff", mat4(x, H, -0.12, 2.2, 2, 2.2)); for (let j = 0; j < 14; j++) add("sph", "rubber", [c("accent"), c("flower1"), c("metal")][j % 3], mat4(x + (rnd() - 0.5) * 0.09, H + 0.02 + rnd() * 0.12, -0.12 + (rnd() - 0.5) * 0.09, 0.016)); for (let j = 0; j < 6; j++) add("box", "matte", j % 2 ? "#6b4630" : "#f7e6cf", mat4(x + (j % 3 - 1) * 0.07, H + 0.012, 0.13 + Math.floor(j / 3) * 0.08, 0.05, 0.035, 0.05)); } }
  },
  bar(it, add, ctx) { const w = it.w, d = it.d, H = it.h, c = r => ctx.v.palette[r]; add("box", "wood", it.color || "#7c5a40", mat4(0, 0, 0, w, H - 0.05, d)); add("box", "wood", "#4e3626", mat4(0, H - 0.05, 0.04, w + 0.08, 0.05, d + 0.12)); const k = Math.max(2, Math.round(w / 0.6)); for (let i = 0; i < k; i++) add("box", "wood", "#8f6a4b", mat4((i + 0.5) / k * w - w / 2, 0.12, d / 2 + 0.004, w / k - 0.1, H - 0.32, 0.02)); add("cylS", "metal", c("metal"), mat4(-w / 2, 0.2, d / 2 + 0.12, 0.018, w, 0.018, 0, 0, -Math.PI / 2));
    const bott = ["#2f4a34", "#6b3a26", "#d8c28a", "#7c2338", "#e9e4d8"]; for (let i = 0; i < Math.round(w * 4); i++) { const x = (i + 0.5) / Math.round(w * 4) * (w - 0.3) - (w - 0.3) / 2; add("cylS", "porcelain", bott[i % 5], mat4(x, H, -d * 0.28, 0.035, 0.2, 0.035)); add("cylS", "porcelain", bott[i % 5], mat4(x, H + 0.2, -d * 0.28, 0.013, 0.09, 0.013)); } for (let i = 0; i < Math.round(w * 3); i++) add("glass", "glass", "#ffffff", mat4((i + 0.5) / Math.round(w * 3) * (w * 0.6) - w * 0.3, H, d * 0.15)); },
  dance(it, add) { const n = Math.max(1, Math.round(it.w)), m = Math.max(1, Math.round(it.d)), a = it.color || "#d9b98c"; const dark = new THREE.Color(a).multiplyScalar(0.8).getStyle(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) add("box", "wood", (i + j) % 2 ? a : dark, mat4((i + 0.5) / n * it.w - it.w / 2, 0.002, (j + 0.5) / m * it.d - it.d / 2, it.w / n, it.h, it.d / m)); },
  dj(it, add, ctx) { const w = it.w, d = it.d; add("box", "matte", it.color || "#2c2a30", mat4(0, 0, 0, w - 0.9 > 0.8 ? w - 0.9 : w, it.h, d * 0.7)); add("box", "metal", "#4a4852", mat4(0, it.h, 0, 1, 0.07, 0.42)); for (const s of [-1, 1]) { add("cyl", "metal", "#1d1c20", mat4(s * 0.3, it.h + 0.07, 0, 0.15, 0.015, 0.15)); if (w >= 1.7) add("speaker", "matte", "#1f1e22", mat4(s * (w / 2 - 0.22), 0, 0, 1, 1.4, 1)); } add("box", "glow", ctx.v.palette.accent, mat4(0, it.h * 0.45, d * 0.35 + 0.004, Math.min(1, w * 0.5), 0.03, 0.01)); },
  band(it, add) { add("box", "matte", it.color || "#3a3438", mat4(0, 0, 0, it.w, it.h, it.d)); const y = it.h, w = it.w, d = it.d; add("cyl", "rubber", "#a8323a", mat4(0, y + 0.28, -d * 0.12, 0.28, 0.4, 0.28, 0, Math.PI / 2)); [[-0.35, 0.55, 0.16], [0.35, 0.55, 0.16], [0.55, 0.35, 0.2]].forEach(([x, h, r]) => add("cyl", "rubber", "#a8323a", mat4(x, y + h - 0.1, -d * 0.2, r, 0.22, r))); [[-0.6, 1], [0.65, 1.05]].forEach(([x, h]) => { add("cyl", "metal", "#d8b45a", mat4(x, y + h, -d * 0.22, 0.22, 0.008, 0.22, 0, 0.15)); add("cylS", "metal", "#888", mat4(x, y, -d * 0.22, 0.01, h, 0.01)); });
    for (const x of [-w * 0.3, w * 0.02, w * 0.3]) add("mic", "metal", "#3d3b40", mat4(x, y, d * 0.28)); for (const s of [-1, 1]) add("speaker", "matte", "#1f1e22", mat4(s * (w / 2 - 0.26), y, d * 0.3)); add("box", "matte", "#26242a", mat4(w * 0.3, y, -d * 0.2, 0.6, 0.55, 0.35)); },
  photo(it, add, ctx) { const c = r => ctx.v.palette[r]; for (const s of [-1, 1]) add("cylS", "metal", c("metal"), mat4(s * it.w / 2, 0, -it.d / 2 + 0.05, 0.018, it.h, 0.018)); add("cylS", "metal", c("metal"), mat4(-it.w / 2, it.h, -it.d / 2 + 0.05, 0.018, it.w, 0.018, 0, 0, -Math.PI / 2)); add(`drape:${r3(it.w - 0.06)}:0:${r3(it.h - 0.02)}`, "cloth", it.color || c("runner"), mat4(0, 0, -it.d / 2 + 0.05)); add("cylS", "metal", "#444", mat4(0, 0, it.d / 2 - 0.15, 0.015, 1.45, 0.015)); add("cyl", "metal", "#444", mat4(0, 0, it.d / 2 - 0.15, 0.18, 0.02, 0.18)); add("ringlight", "glow", "#fff4dd", mat4(0, 1.6, it.d / 2 - 0.15)); add("box", "matte", "#222", mat4(0, 1.53, it.d / 2 - 0.15, 0.1, 0.14, 0.05)); },
  stage(it, add) { add("box", "matte", "#4a4046", mat4(0, 0, 0, it.w, it.h - 0.03, it.d)); add("box", "wood", it.color || "#a98a68", mat4(0, it.h - 0.03, 0, it.w + 0.02, 0.03, it.d + 0.02)); if (it.h > 0.25) add("box", "wood", "#8a6f52", mat4(it.w / 2 - 0.5, 0, it.d / 2 + 0.15, 0.8, it.h / 2, 0.3)); },
  solid(it, add, ctx) { const h = it.h || ctx.roomH, col = it.color || ctx.wall; if (it.type === "pillarR") add("cyl", "matte", col, mat4(0, 0, 0, it.w / 2, h, it.w / 2)); else add("box", "matte", col, mat4(0, 0, 0, it.w, h, it.d)); },
  arch(it, add, ctx) { const c = r => ctx.v.palette[r], rnd = rngOf(it.id), w = it.w, h = it.h; for (const s of [-1, 1]) for (const z of [-1, 1]) add("cylS", "metal", c("metal"), mat4(s * w / 2, 0, z * it.d / 2, 0.018, h, 0.018)); for (const z of [-1, 1]) add("cylS", "metal", c("metal"), mat4(-w / 2, h, z * it.d / 2, 0.018, w, 0.018, 0, 0, -Math.PI / 2)); for (const s of [-1, 1]) add("cylS", "metal", c("metal"), mat4(s * w / 2, h, -it.d / 2, 0.018, it.d, 0.018, 0, Math.PI / 2));
    const path = t => t < 0.35 ? [-w / 2, h * (0.45 + 0.55 * t / 0.35)] : t < 0.8 ? [-w / 2 + w * (t - 0.35) / 0.45, h] : [w / 2, h - h * 0.35 * (t - 0.8) / 0.2]; const n = Math.round(60 * (w + h) / 4.6); for (let i = 0; i < n; i++) { const [x, y] = path((i + rnd()) / n), s = 0.07 + rnd() * 0.07; add("bloom", "petal", rnd() < 0.55 ? c("flower1") : c("flower2"), mat4(x + (rnd() - 0.5) * 0.22, y + (rnd() - 0.5) * 0.2, it.d / 2 + (rnd() - 0.4) * 0.16, s, s, s, rnd() * 6, rnd() * 2)); if (i % 2) { const l = 0.1 + rnd() * 0.1; add("leaf", "leaf", c("green"), mat4(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, it.d / 2, l, l, l, rnd() * 6, (rnd() - 0.5) * 2)); } }
    for (const s of [-1, 1]) add(`drape:0.5:0:${r3(h - 0.05)}`, "cloth", it.color || c("cloth"), mat4(s * (w / 2 - 0.2), 0, -it.d / 2 + 0.02)); },
  flowers(it, add, ctx) { const c = r => r === "flower1" && it.color ? it.color : ctx.v.palette[r], r = it.w / 2, y = Math.max(0.3, it.h - r * 1.7); add("cyl", "metal", ctx.v.palette.metal, mat4(0, 0, 0, r * 0.6, 0.02, r * 0.6)); add("cylS", "metal", ctx.v.palette.metal, mat4(0, 0, 0, 0.02, y, 0.02)); add("cyl", "metal", ctx.v.palette.metal, mat4(0, y, 0, r * 0.55, 0.02, r * 0.55)); bouquet(add, rngOf(it.id), y, r, ctx.v, c, 34); },
  bigvase(it, add, ctx) { const c = r => r === "flower1" && it.color ? it.color : ctx.v.palette[r], k = it.h / 1.1; add("vaseBig", "porcelain", "#f7f2ea", mat4(0, 0, 0, k)); bouquet(add, rngOf(it.id), 0.6 * k, it.w * 0.5, ctx.v, c, 30); },
  balloons(it, add, ctx) { const rnd = rngOf(it.id), c = [it.color || ctx.v.palette.accent, ctx.v.palette.flower1, "#fffaf5", ctx.v.palette.metal]; add("cylS", "matte", "#fffaf5", mat4(0, 0, 0, 0.05, 0.08, 0.05)); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? it.w * 0.33 : 0, y = it.h - 0.17 - (i % 3) * 0.24; const x = Math.sin(a) * r, z = Math.cos(a) * r; add("balloon", "rubber", c[i % 4], mat4(x, y, z, 1, 1, 1, rnd() * 6)); add("cylS", "matte", "#d8d0c8", new M4().compose(new V3(0, 0.08, 0), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(x, y - 0.24, z).normalize()), new V3(0.002, Math.hypot(x, y - 0.24, z), 0.002))); } },
  lanterns(it, add, ctx) { const w = it.w, H = it.h; [[-w * 0.25, 0, H], [w * 0.2, it.d * 0.2, H * 0.7], [w * 0.22, -it.d * 0.25, H * 0.5]].forEach(([x, z, h]) => { const s = h * 0.36; const col = it.color || ctx.v.palette.metal; add("box", "metal", col, mat4(x, 0, z, s, 0.02, s)); add("box", "metal", col, mat4(x, h * 0.78, z, s, 0.02, s)); add("cylS", "metal", col, mat4(x, h * 0.8, z, s * 0.25, h * 0.12, s * 0.25)); for (const a of [-1, 1]) for (const b of [-1, 1]) add("box", "metal", col, mat4(x + a * s * 0.46, 0, z + b * s * 0.46, 0.012, h * 0.78, 0.012)); add("cylS", "wax", "#fffaf0", mat4(x, 0.02, z, s * 0.22, h * 0.35, s * 0.22)); add("flame", "glow", "#ffd27a", mat4(x, 0.04 + h * 0.35, z, 1.5)); }); },
  lights(it, add) { const n = Math.max(2, Math.round(it.w / 3)), k = Math.round(it.w / 0.28); add(`wire:${r3(it.w)}`, "matte", "#4b433c", mat4(0, it.h, 0)); for (let i = 0; i <= k; i++) { const t = i / k; add("bulb", "glow", it.color || "#ffdf9e", mat4(t * it.w - it.w / 2, it.h + sag(t, it.w, n) - 0.035, 0, 0.024)); } },
  drape(it, add, ctx) { add(`drape:${r3(it.w)}:0:${r3(it.h)}`, "cloth", it.color || ctx.v.palette.runner, mat4()); add("cylS", "metal", ctx.v.palette.metal, mat4(-it.w / 2 - 0.05, it.h, 0, 0.014, it.w + 0.1, 0.014, 0, 0, -Math.PI / 2)); },
  picture(it, add, ctx) { if (it.wall) return; const m = ctx.v.palette.metal, b = 0.75; for (const s of [-1, 1]) add("cylS", "wood", "#a07c55", mat4(s * it.w * 0.3, 0, 0.06, 0.014, b + it.h * 0.7, 0.014, 0, -0.06)); add("cylS", "wood", "#a07c55", mat4(0, 0, -0.45, 0.012, b + it.h * 0.55, 0.012, 0, 0.32)); add("box", "wood", "#a07c55", mat4(0, b - 0.03, 0.04, it.w * 0.8, 0.025, 0.06)); },
  model() { }
};
function r3(v) { return Math.round(v * 1000) / 1000; }
X = extra({ bx, rod, lathe, merge, mat4, rngOf, bouquet, candle, pillarCandle, r3 }); Object.assign(FIX, X.FIX); for (const k of Object.keys(X.PARTS)) PARTS[k] ||= X.PARTS[k];
const BUILD = { round: "table", rect: "table", head: "table", oval: "table", square: "table", cocktail: "table", kids: "table", buffet: "clothed", candy: "clothed", cake: "clothed", gifts: "clothed", pillar: "solid", pillarR: "solid", wall: "solid" };

/* ---------- vrstva s obsahom jedného variantu ---------- */
export class ContentLayer {
  constructor(assets) { this.group = new THREE.Group(); this.assets = assets; this.buckets = new Map(); this.byItem = new Map(); this.extra = new Map(); this.stats = { parts: 0, calls: 0 }; }
  static local(it) { return mat4(it.x, it.y || 0, it.z, 1, 1, 1, it.rot); }
  build(p, v, planner) {
    this.clear(); const bk = new Map(), ctx0 = { v, planner, roomH: p.room.height, wall: p.room.wall }; const col = new THREE.Color();
    for (const it of [...p.items, ...v.items]) {
      const refs = [], add = (geo, mat, color, m) => { const k = geo + "|" + mat; if (!bk.has(k)) bk.set(k, { geo, mat, L: [], C: [] }); const b = bk.get(k); refs.push([k, b.L.length, m]); b.L.push(m); b.C.push(color); };
      const ctx = { ...ctx0, ...(it.cols ? { v: { ...v, palette: { ...v.palette, ...it.cols } } } : {}), decor: isTable(it) ? decorFor(v, it.id) : null, seats: isTable(it) ? seatsOf(it, planner) : 0 };
      PARTS[BUILD[it.type] || it.type](it, add, ctx); this.byItem.set(it.id, refs);
      if (it.type === "picture" || it.type === "model" || TYPES[it.type].text) { const g = new THREE.Group(); this.extra.set(it.id, g); this.group.add(g); this.assets?.fill(it, g, v); }
    }
    for (const [k, b] of bk) {
      const mesh = new THREE.InstancedMesh(geometry(b.geo), MATS[b.mat], b.L.length); mesh.frustumCulled = false; mesh.castShadow = !NOSHADOW.has(b.mat); mesh.receiveShadow = !NOSHADOW.has(b.mat);
      b.C.forEach((c, i) => mesh.setColorAt(i, col.set(c))); if (NOSHADOW.has(b.mat) && b.mat !== "glow") mesh.renderOrder = 3; this.buckets.set(k, mesh); this.group.add(mesh); this.stats.parts += b.L.length;
    }
    this.stats.calls = this.buckets.size + this.extra.size;
    for (const it of [...p.items, ...v.items]) this.move(it);
  }
  /* len presun: prepíše matice dielov jedného predmetu */
  move(it) {
    const M = ContentLayer.local(it), t = new M4();
    for (const [k, i, m] of this.byItem.get(it.id) || []) { const mesh = this.buckets.get(k); mesh.setMatrixAt(i, t.multiplyMatrices(M, m)); mesh.instanceMatrix.needsUpdate = true; }
    const g = this.extra.get(it.id); if (g) { g.position.set(it.x, it.y || 0, it.z); g.rotation.y = it.rot; }
  }
  clear() { this.buckets.forEach(m => { this.group.remove(m); m.dispose(); }); this.extra.forEach(g => { this.group.remove(g); if (g.userData.own) g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }); this.buckets.clear(); this.byItem.clear(); this.extra.clear(); this.stats = { parts: 0, calls: 0 };
    // rozmerové tvary (obrusy, závesy) sa pri zmene veľkosti hromadia
    if (geos.size > 160) for (const [k, g] of geos) if (k.includes(":")) { g.dispose(); geos.delete(k); } }
}
export const heightOf = (it, roomH) => TYPES[it.type].full ? it.h || roomH : it.type === "picture" && !it.wall ? 0.75 + it.h : it.h;
