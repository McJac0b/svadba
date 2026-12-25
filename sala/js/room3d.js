/* Zjednodušená miestnosť: podlaha, steny s dverami a oknami, strop. Steny medzi kamerou a sálou sa samy skryjú. */
import * as THREE from "three";
import { dist, polyArea } from "./geom.js";
import { openingPos } from "./project.js";

const T = 0.12; // hrúbka steny smerom von
function floorTexture(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (kind === "wood") { x.fillStyle = "#8f6a45"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { const o = Math.floor(r() * 512), cut = 200 + Math.floor(r() * 110); for (const [p, w] of [[o, cut], [o + cut, 512 - cut]]) { x.fillStyle = `hsl(${29 + r() * 5},${30 + r() * 7}%,${58 + r() * 7}%)`; for (const q of [p, p - 512]) x.fillRect(q, i * 32, w - 1, 31); } x.strokeStyle = "rgba(90,60,30,.07)"; for (let k = 0; k < 3; k++) { const y = i * 32 + 3 + r() * 26; x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); } } }
  else if (kind === "tile") { x.fillStyle = "#c9c2ba"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = `hsl(32,14%,${84 + r() * 5}%)`; x.fillRect(i * 256 + 2, j * 256 + 2, 252, 252); } }
  else if (kind === "dark") { x.fillStyle = "#2c1d14"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { const cut = Math.floor(r() * 512); for (const [p, w] of [[cut, 300], [cut + 300, 212]]) { x.fillStyle = `hsl(${22 + r() * 6},${32 + r() * 8}%,${24 + r() * 8}%)`; for (const q of [p, p - 512]) x.fillRect(q, i * 64, w - 1, 62); } x.strokeStyle = "rgba(0,0,0,.14)"; for (let k = 0; k < 6; k++) { const y = i * 64 + 4 + r() * 54; x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); } } }
  else if (kind === "herring") { x.fillStyle = "#7d5c3c"; x.fillRect(0, 0, 512, 512); const w = 32, n = 4, L = w * n; for (let i = -10; i < 26; i++) for (let j = -10; j < 26; j++) { const m = ((i - j) % (2 * n) + 2 * n) % (2 * n), I = (i + 32) % 16, J = (j + 32) % 16, c = q => `hsl(${29 + q * 2},${32 + q * 3}%,${56 + q * 2 + ((I * 7 + J * 11) % 5) * 1.5}%)`; if (m === 0) { x.fillStyle = c(0.3); x.fillRect(i * w, j * w, L - 1.5, w - 1.5); } if (m === 2 * n - 1) { x.fillStyle = c(0.8); x.fillRect(i * w, j * w, w - 1.5, L - 1.5); } } }
  else if (kind === "marble") { x.fillStyle = "#d3cec9"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(88,80,80,${0.07 + r() * 0.2})`; x.lineWidth = 0.6 + r() * 3; let a = r() * 512, b = r() * 512; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 9; k++) { a += 20 + r() * 40; b += (r() - 0.4) * 60; x.lineTo(a, b); } x.stroke(); } x.strokeStyle = "rgba(110,100,96,.6)"; x.lineWidth = 3; x.strokeRect(0, 0, 512, 512); }
  else if (kind === "checker") { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? "#3a3538" : "#f3efea"; x.fillRect(i * 256, j * 256, 256, 256); } }
  else if (kind === "stone") { x.fillStyle = "#8d867d"; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 4; j++) { let a = 0; const o = j % 2 ? 60 : 0, W = j % 2 ? [190, 140, 182] : [150, 202, 160]; for (const w of W) { x.fillStyle = `hsl(${30 + r() * 12},${8 + r() * 6}%,${62 + r() * 12}%)`; for (const q of [a + o, a + o - 512]) x.fillRect(q + 3, j * 128 + 3, w - 6, 122); a += w; } } for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},.05)`; x.fillRect(r() * 512, r() * 512, 4, 4); } }
  else if (kind === "grass") { x.fillStyle = "#5f7a45"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 16000; i++) { x.fillStyle = `hsla(${78 + r() * 30},${28 + r() * 18}%,${22 + r() * 22}%,.5)`; x.fillRect(r() * 512, r() * 512, 2, 3 + r() * 6); } }
  else { x.fillStyle = kind === "carpet" ? "#a59aa3" : "#b7b4b0"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${kind === "carpet" ? 0.09 : 0.04})`; x.fillRect(r() * 512, r() * 512, 3, 3); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = { wood: 2.4, dark: 2.4, herring: 1.6, stone: 2.2, grass: 2, marble: 1 }[kind] || 1.2; t.repeat.set(1 / m, 1 / m); return t;
}
/* povrch stien: svetlý vzor, ktorý sa násobí zvolenou farbou; súradnice textúry sú v metroch */
function wallTexture(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = (a, b) => { const v = Math.round(a + r() * b); return `rgb(${v},${v},${v})`; };
  if (kind === "brick") { x.fillStyle = "#b5b1ad"; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 14; j++) for (let i = -1; i < 5; i++) { x.fillStyle = g(205, 48); const h = 512 / 14; x.fillRect(i * 128 + (j % 2 ? 64 : 0) + 2, j * h + 2, 124, h - 4); } }
  else if (kind === "stone") { x.fillStyle = "#a39e98"; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 7; j++) { const h = 512 / 7, W = j % 2 ? [120, 180, 90, 122] : [170, 110, 140, 92]; let a = j * 37 % 100; for (const w of W) { x.fillStyle = g(186, 62); for (const q of [a, a - 512]) { x.beginPath(); x.roundRect(q + 3, j * h + 3, w - 6, h - 6, 11); x.fill(); } a += w; } } }
  else { for (let i = 0; i < 8; i++) { x.fillStyle = g(214, 34); x.fillRect(i * 64, 0, 64, 512); x.fillStyle = "rgba(60,40,20,.35)"; x.fillRect(i * 64, 0, 2, 512); x.strokeStyle = "rgba(90,60,30,.1)"; for (let k = 0; k < 4; k++) { const a = i * 64 + 8 + r() * 48; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, 512); x.stroke(); } } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const WALL_M = { brick: 1.05, stone: 1.9, boards: 1.2 };
export class Room3D {
  constructor(assets = null) { this.assets = assets; this.group = new THREE.Group(); this.walls = []; this.key = ""; this.tex = new Map(); }
  build(room) {
    const key = JSON.stringify(room); if (key === this.key) return; this.key = key;
    this.group.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== this.shadowMat) o.material.dispose(); }); this.group.clear(); this.walls = [];
    const C = room.corners, H = room.height, s = polyArea(C) > 0 ? 1 : -1, shape = new THREE.Shape(C.map(([x, z]) => new THREE.Vector2(x, -z)));
    if (!this.tex.has(room.floor)) this.tex.set(room.floor, floorTexture(room.floor));
    const fg = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: this.tex.get(room.floor), color: room.floorTint || "#ffffff", roughness: { marble: 0.25, checker: 0.3, dark: 0.45, grass: 1, stone: 0.9 }[room.floor] || 0.62 })); this.floor.receiveShadow = true;
    this.ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, H, 0), new THREE.MeshStandardMaterial({ color: room.ceil || "#f8f5f0", roughness: 1, side: THREE.DoubleSide }));
    // priestor z fotky: obrázky plôch sa načítajú z prehliadača a doplnia sa do materiálov
    const X0 = Math.min(...C.map(c => c[0])), X1 = Math.max(...C.map(c => c[0])), Z0 = Math.min(...C.map(c => c[1])), Z1 = Math.max(...C.map(c => c[1])), on = room.photoOn !== false && !room.open && this.assets ? room.photo || [] : [], foto = k => on.find(f => f.s === k && (k > 3 || C.length === 4));
    const skin = (f, m) => { this.assets.texture(f.file).then(t => { if (!t || this.key !== key) return; m.map = t; m.color.set("#ffffff"); m.needsUpdate = true; this.assets.changed?.(); }); return m; };
    for (const [k, mesh] of [[4, this.floor], [5, this.ceil]]) { const f = foto(k); if (!f) continue; const uv = mesh.geometry.attributes.uv, ps = mesh.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) - X0) / (X1 - X0), 1 - (ps.getZ(i) - Z0) / (Z1 - Z0)); if (k === 4) { mesh.material.map = null; mesh.material.color.set("#c9b8a4"); } skin(f, mesh.material); }
    this.group.add(this.floor, this.ceil);
    if (room.beams) { // trámy naprieč kratším smerom, orezané tvarom miestnosti
      const X = C.map(c => c[0]), Z = C.map(c => c[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), ax = x1 - x0 > z1 - z0, lo = ax ? x0 : z0, hi = ax ? x1 : z1, n = Math.max(1, Math.round((hi - lo) / 1.8)), bm = new THREE.MeshStandardMaterial({ color: "#6f4d33", roughness: 0.8 });
      for (let i = 0; i < n; i++) { const q = lo + (i + 0.5) / n * (hi - lo), a = ax ? 0 : 1, o = 1 - a, cut = []; C.forEach((c, k) => { const e = C[(k + 1) % C.length]; if ((c[a] > q) !== (e[a] > q)) cut.push(c[o] + (e[o] - c[o]) * (q - c[a]) / (e[a] - c[a])); }); cut.sort((u, v) => u - v); for (let k = 0; k + 1 < cut.length; k += 2) { const L = cut[k + 1] - cut[k], m = new THREE.Mesh(new THREE.BoxGeometry(ax ? 0.16 : L, 0.2, ax ? L : 0.16), bm), mid = (cut[k] + cut[k + 1]) / 2; m.position.set(ax ? q : mid, H - 0.1, ax ? mid : q); this.ceil.add(m); } }
    }
    this.open = !!room.open; if (this.open) { const gr = "grass"; if (!this.tex.has(gr)) this.tex.set(gr, floorTexture(gr)); const m = new THREE.Mesh(new THREE.CircleGeometry(70, 48).rotateX(-Math.PI / 2).translate(C[0][0], -0.03, C[0][1]), new THREE.MeshStandardMaterial({ map: this.tex.get(gr), roughness: 1 })), uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 140, uv.getY(i) * 140); m.receiveShadow = true; this.group.add(m); this.ceil.visible = false; return; }
    const ws = WALL_M[room.wallStyle] ? room.wallStyle : ""; if (ws && !this.tex.has("w-" + ws)) this.tex.set("w-" + ws, wallTexture(ws)); const panel = room.wallStyle === "panel";
    const wallMat = new THREE.MeshStandardMaterial({ color: room.wall, roughness: 0.95, ...(ws ? { map: this.tex.get("w-" + ws) } : {}) }), trim = new THREE.MeshStandardMaterial({ color: "#fbf8f3", roughness: 0.6 }), door = new THREE.MeshStandardMaterial({ color: "#b08b66", roughness: 0.55 }), glass = new THREE.MeshBasicMaterial({ color: "#dcebf5" });
    this.glass = glass;
    C.forEach((a, i) => {
      const b = C[(i + 1) % C.length], L = dist(a, b); if (L < 0.01) return; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * s, nz = ux * s, g = new THREE.Group(), ry = Math.atan2(-uz, ux), pf = foto(i), pm = pf && skin(pf, new THREE.MeshStandardMaterial({ color: room.wall, roughness: 1, side: THREE.DoubleSide }));
      // diel steny: od–do pozdĺž, výška od–do; diely sa o pár mm prekrývajú, aby medzi nimi nepresvitalo pozadie
      const seg = (t0, t1, y0, y1, mat = wallMat, th = T, out = T / 2) => { if (t1 - t0 < 0.005 || y1 - y0 < 0.005) return; const m = new THREE.Mesh(new THREE.BoxGeometry(t1 - t0 + 0.004, y1 - y0 + 0.004, th), mat); const t = (t0 + t1) / 2; m.position.set(a[0] + ux * t - nx * out, (y0 + y1) / 2, a[1] + uz * t - nz * out); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
        if (pm && mat === wallMat) { const q = new THREE.Mesh(new THREE.PlaneGeometry(t1 - t0, y1 - y0), pm), uv = q.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (t0 + uv.getX(k) * (t1 - t0)) / L, (y0 + uv.getY(k) * (y1 - y0)) / H); q.position.set(a[0] + ux * t + nx * 0.004, m.position.y, a[1] + uz * t + nz * 0.004); q.rotation.y = ry; q.receiveShadow = true; g.add(q); return; }
        if (ws && mat === wallMat) { const G = m.geometry, uv = G.attributes.uv, ps = G.attributes.position, k = 1 / WALL_M[ws]; for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + t + ps.getZ(i)) * k, (ps.getY(i) + m.position.y) * k); }
        if (panel && mat === wallMat && t1 - t0 > 0.5 && y1 - y0 > 1.2) { const n = Math.max(1, Math.round((t1 - t0) / 1.15)), W = (t1 - t0) / n, bar = (a0, a1, b0, b1) => seg(a0, a1, b0, b1, trim, 0.018, -0.009); for (let i = 0; i < n; i++) { const a0 = t0 + i * W + 0.12, a1 = t0 + (i + 1) * W - 0.12; if (a1 - a0 < 0.15) continue; const lo = Math.max(y0, 0), mid = lo < 0.5 ? 0.95 : lo; for (const [p, q] of [...(lo < 0.5 ? [[0.2, 0.8]] : []), [mid + 0.08, y1 - 0.18]]) { if (q - p < 0.25) continue; bar(a0, a1, p, p + 0.03); bar(a0, a1, q - 0.03, q); bar(a0, a0 + 0.03, p, q); bar(a1 - 0.03, a1, p, q); } } if (y0 < 0.1) seg(t0, t1, 0.86, 0.91, trim, 0.03, -0.015); } };
      const ops = room.openings.filter(o => o.wall === i && !(pm && o.ph)).map(o => { const q = openingPos(room, o); return { o, t0: Math.max(0, q.at - o.w / 2), t1: Math.min(L, q.at + o.w / 2), y0: o.kind === "door" ? 0 : Math.min(o.y, H - 0.1), y1: Math.min(H, (o.kind === "door" ? 0 : o.y) + o.h) }; }).sort((p, q) => p.t0 - q.t0);
      let cur = 0; // prekrývajúce sa otvory sa orežú, stena tak nikdy nemá dvojité diely
      for (const q of ops) { const t0 = Math.max(q.t0, cur); if (q.t1 <= t0) continue; seg(cur, t0, 0, H); seg(t0, q.t1, 0, q.y0); seg(t0, q.t1, q.y1, H); cur = q.t1;
        const f = 0.07; seg(t0, t0 + f, q.y0, q.y1, trim, T + 0.05); seg(q.t1 - f, q.t1, q.y0, q.y1, trim, T + 0.05); seg(t0, q.t1, q.y1 - f, q.y1, trim, T + 0.05);
        if (q.o.kind === "window") { seg(t0, q.t1, q.y0, q.y0 + f, trim, T + 0.12, T / 2 - 0.02); seg(t0 + f, q.t1 - f, q.y0 + f, q.y1 - f, glass, 0.01, T * 0.7); const mid = (t0 + q.t1) / 2; seg(mid - 0.025, mid + 0.025, q.y0, q.y1, trim, 0.06, T * 0.5); }
        else { const wide = q.t1 - t0 > 1.25, mid = (t0 + q.t1) / 2; seg(t0 + f, wide ? mid - 0.006 : q.t1 - f, 0.005, q.y1 - f, door, 0.05, T * 0.55); if (wide) seg(mid + 0.006, q.t1 - f, 0.005, q.y1 - f, door, 0.05, T * 0.55); }
      }
      seg(cur, L, 0, H);
      // soklová lišta
      let k = 0; if (!pm) { for (const q of ops.filter(q => q.o.kind === "door")) { seg(k, q.t0, 0, 0.09, trim, 0.02, -0.01); k = q.t1; } seg(k, L, 0, 0.09, trim, 0.02, -0.01); }
      this.group.add(g); this.walls.push({ g, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx, nz });
    });
  }
  /* skryť strop a steny, ktoré prekážajú vo výhľade */
  cull(cam, { ceiling, auto, height, all }) {
    if (this.ceil) this.ceil.visible = !this.open && (all || (ceiling && cam.y < height));
    for (const w of this.walls) w.g.visible = all || !auto || (cam.x - w.x) * w.nx + (cam.z - w.z) * w.nz > -0.05;
  }
}
