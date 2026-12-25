/* Zjednodušená miestnosť: podlaha, steny s dverami a oknami, strop. Steny medzi kamerou a sálou sa samy skryjú. */
import * as THREE from "three";
import { dist, polyArea } from "./geom.js";
import { openingPos } from "./project.js";

const T = 0.12; // hrúbka steny smerom von
function floorTexture(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (kind === "wood") { x.fillStyle = "#8f6a45"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { const o = Math.floor(r() * 512), cut = 200 + Math.floor(r() * 110); for (const [p, w] of [[o, cut], [o + cut, 512 - cut]]) { x.fillStyle = `hsl(${29 + r() * 5},${30 + r() * 7}%,${58 + r() * 7}%)`; for (const q of [p, p - 512]) x.fillRect(q, i * 32, w - 1, 31); } x.strokeStyle = "rgba(90,60,30,.07)"; for (let k = 0; k < 3; k++) { const y = i * 32 + 3 + r() * 26; x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); } } }
  else if (kind === "tile") { x.fillStyle = "#c9c2ba"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = `hsl(32,14%,${84 + r() * 5}%)`; x.fillRect(i * 256 + 2, j * 256 + 2, 252, 252); } }
  else { x.fillStyle = kind === "carpet" ? "#a59aa3" : "#b7b4b0"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${kind === "carpet" ? 0.09 : 0.04})`; x.fillRect(r() * 512, r() * 512, 3, 3); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = kind === "wood" ? 2.4 : 1.2; t.repeat.set(1 / m, 1 / m); return t;
}
export class Room3D {
  constructor() { this.group = new THREE.Group(); this.walls = []; this.key = ""; this.tex = new Map(); }
  build(room) {
    const key = JSON.stringify(room); if (key === this.key) return; this.key = key;
    this.group.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== this.shadowMat) o.material.dispose(); }); this.group.clear(); this.walls = [];
    const C = room.corners, H = room.height, s = polyArea(C) > 0 ? 1 : -1, shape = new THREE.Shape(C.map(([x, z]) => new THREE.Vector2(x, -z)));
    if (!this.tex.has(room.floor)) this.tex.set(room.floor, floorTexture(room.floor));
    const fg = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: this.tex.get(room.floor), roughness: 0.62 })); this.floor.receiveShadow = true;
    this.ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, H, 0), new THREE.MeshStandardMaterial({ color: "#f8f5f0", roughness: 1, side: THREE.DoubleSide }));
    this.group.add(this.floor, this.ceil);
    const wallMat = new THREE.MeshStandardMaterial({ color: room.wall, roughness: 0.95 }), trim = new THREE.MeshStandardMaterial({ color: "#fbf8f3", roughness: 0.6 }), door = new THREE.MeshStandardMaterial({ color: "#b08b66", roughness: 0.55 }), glass = new THREE.MeshBasicMaterial({ color: "#dcebf5" });
    this.glass = glass;
    C.forEach((a, i) => {
      const b = C[(i + 1) % C.length], L = dist(a, b); if (L < 0.01) return; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * s, nz = ux * s, g = new THREE.Group(), ry = Math.atan2(-uz, ux);
      // diel steny: od–do pozdĺž, výška od–do; diely sa o pár mm prekrývajú, aby medzi nimi nepresvitalo pozadie
      const seg = (t0, t1, y0, y1, mat = wallMat, th = T, out = T / 2) => { if (t1 - t0 < 0.005 || y1 - y0 < 0.005) return; const m = new THREE.Mesh(new THREE.BoxGeometry(t1 - t0 + 0.004, y1 - y0 + 0.004, th), mat); const t = (t0 + t1) / 2; m.position.set(a[0] + ux * t - nx * out, (y0 + y1) / 2, a[1] + uz * t - nz * out); m.rotation.y = ry; m.receiveShadow = true; g.add(m); };
      const ops = room.openings.filter(o => o.wall === i).map(o => { const q = openingPos(room, o); return { o, t0: Math.max(0, q.at - o.w / 2), t1: Math.min(L, q.at + o.w / 2), y0: o.kind === "door" ? 0 : Math.min(o.y, H - 0.1), y1: Math.min(H, (o.kind === "door" ? 0 : o.y) + o.h) }; }).sort((p, q) => p.t0 - q.t0);
      let cur = 0; // prekrývajúce sa otvory sa orežú, stena tak nikdy nemá dvojité diely
      for (const q of ops) { const t0 = Math.max(q.t0, cur); if (q.t1 <= t0) continue; seg(cur, t0, 0, H); seg(t0, q.t1, 0, q.y0); seg(t0, q.t1, q.y1, H); cur = q.t1;
        const f = 0.07; seg(t0, t0 + f, q.y0, q.y1, trim, T + 0.05); seg(q.t1 - f, q.t1, q.y0, q.y1, trim, T + 0.05); seg(t0, q.t1, q.y1 - f, q.y1, trim, T + 0.05);
        if (q.o.kind === "window") { seg(t0, q.t1, q.y0, q.y0 + f, trim, T + 0.12, T / 2 - 0.02); seg(t0 + f, q.t1 - f, q.y0 + f, q.y1 - f, glass, 0.01, T * 0.7); const mid = (t0 + q.t1) / 2; seg(mid - 0.025, mid + 0.025, q.y0, q.y1, trim, 0.06, T * 0.5); }
        else { const wide = q.t1 - t0 > 1.25, mid = (t0 + q.t1) / 2; seg(t0 + f, wide ? mid - 0.006 : q.t1 - f, 0.005, q.y1 - f, door, 0.05, T * 0.55); if (wide) seg(mid + 0.006, q.t1 - f, 0.005, q.y1 - f, door, 0.05, T * 0.55); }
      }
      seg(cur, L, 0, H);
      // soklová lišta
      let k = 0; for (const q of ops.filter(q => q.o.kind === "door")) { seg(k, q.t0, 0, 0.09, trim, 0.02, -0.01); k = q.t1; } seg(k, L, 0, 0.09, trim, 0.02, -0.01);
      this.group.add(g); this.walls.push({ g, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx, nz });
    });
  }
  /* skryť strop a steny, ktoré prekážajú vo výhľade */
  cull(cam, { ceiling, auto, height, all }) {
    if (this.ceil) this.ceil.visible = all || (ceiling && cam.y < height);
    for (const w of this.walls) w.g.visible = all || !auto || (cam.x - w.x) * w.nx + (cam.z - w.z) * w.nz > -0.05;
  }
}
