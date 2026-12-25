/* Scéna, kamery, svetlá a vykresľovanie. Kreslí sa len pri zmene, aby notebook nehučal. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ContentLayer } from "./models.js";
import { Room3D } from "./room3d.js";
import { Scan3D } from "./scan3d.js";
import { Labels } from "./labels.js";
import { isTable } from "./catalog.js";
import { polyBounds, circle, pointInPoly } from "./geom.js";

const LIGHT = {
  day:     { env: 0.55, hemi: 1.15, sky: "#ffffff", gnd: "#d9c9b8", sun: 2.1, sunC: "#fff3e0", dir: [6, 11, -9], pts: 0, bg: "#eee7e9", tint: "#ffffff", win: "#e6f1f8" },
  golden:  { env: 0.42, hemi: 0.8, sky: "#ffe9cf", gnd: "#c9a98a", sun: 2.9, sunC: "#ffc27e", dir: [9, 5.5, -6], pts: 0, bg: "#f3dfcf", tint: "#ffe6cc", win: "#ffdcb0" },
  dusk:    { env: 0.26, hemi: 0.62, sky: "#b9c4ea", gnd: "#5c5060", sun: 0.55, sunC: "#b7c2f2", dir: [6, 11, -9], pts: 13, ptC: "#ffd3a0", hang: true, bg: "#5b5f7d", tint: "#a9a9c8", win: "#7f8fc4" },
  evening: { env: 0.2, hemi: 0.35, sky: "#ffe2bd", gnd: "#5b4a4a", sun: 0.75, sunC: "#ffe0bb", dir: [2, 12, 3], pts: 17, ptC: "#ffdcb0", hang: true, bg: "#2b252c", tint: "#b99a80", win: "#27324a" },
  candles: { env: 0.1, hemi: 0.28, sky: "#ffd9b0", gnd: "#4a3632", sun: 0.12, sunC: "#aab4d8", dir: [5, 11, -7], pts: 7, ptC: "#ffb877", hang: true, low: 1.9, bg: "#1a1518", tint: "#6b5446", win: "#141a2c" },
  party:   { env: 0.07, hemi: 0.2, sky: "#8f86d8", gnd: "#2a2030", sun: 0.1, sunC: "#8898ff", dir: [2, 12, 3], pts: 3, ptC: "#ffb070", spots: 160, bg: "#141119", tint: "#4a4058", win: "#0f1322" }
};
const PARTY = ["#ff3f8e", "#3f8cff", "#a24bff", "#ffb13f"];

export class View {
  constructor(host, assets) {
    this.host = host;
    try { this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch (e) { throw new Error("Prehliadač nevie zobraziť 3D (WebGL 2). Aktualizujte ho alebo zapnite hardvérovú akceleráciu."); }
    const r = this.r; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.domElement.className = "scene"; r.domElement.tabIndex = 0; r.domElement.setAttribute("aria-label", "3D sála. Predmety sa dajú posúvať myšou alebo šípkami."); host.append(r.domElement); this.el = r.domElement;
    this.el.addEventListener("webglcontextlost", e => { e.preventDefault(); this.onLost?.(); });
    this.scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.p3 = new THREE.PerspectiveCamera(48, 1, 0.05, 400); this.p3.position.set(0, 13, 17); this.top = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 300); this.top.position.set(0, 100, 0); this.top.up.set(0, 0, -1); this.top.lookAt(0, 0, 0); this.walk = new THREE.PerspectiveCamera(68, 1, 0.05, 400); this.walk.rotation.order = "YXZ";
    this.c3 = new OrbitControls(this.p3, this.el); Object.assign(this.c3, { maxPolarAngle: Math.PI * 0.495, minDistance: 1, maxDistance: 90, enableDamping: true, dampingFactor: 0.12, zoomToCursor: true, screenSpacePanning: false }); this.c3.target.set(0, 0.6, 0);
    this.cT = new OrbitControls(this.top, this.el); Object.assign(this.cT, { enableRotate: false, zoomToCursor: true, minZoom: 0.3, maxZoom: 30, enableDamping: false, mouseButtons: { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }, touches: { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN } }); this.cT.target.set(0, 0, 0);
    this.c3.addEventListener("change", () => this.invalidate()); this.cT.addEventListener("change", () => this.invalidate());
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.scene.add(this.hemi, this.sun, this.sun.target);
    this.pts = Array.from({ length: 6 }, () => { const l = new THREE.PointLight("#fff", 0, 12, 1.6); this.scene.add(l); return l; }); this.spots = PARTY.map(c => { const l = new THREE.SpotLight(c, 0, 26, 0.42, 0.6, 1.3); this.scene.add(l, l.target); return l; });
    this.room = new Room3D(assets); this.scan = new Scan3D(r, () => this.invalidate()); this.layer = new ContentLayer(assets); this.other = null; this.assets = assets;
    this.labels = new Labels(false, 20); this.names = new Labels(true, 19, 9.5); this.tool = new THREE.Group(); this.tool.renderOrder = 15; this.toolLabels = new Labels(false, 22);
    this.text = new THREE.Group(); this.text.renderOrder = 30; this.text.add(this.names.mesh, this.labels.mesh, this.toolLabels.mesh); this.scene.add(this.room.group, this.scan.group, this.layer.group, this.tool, this.text); // skupina má vyššie poradie, inak by čiary prekryli popisy
    this.mode = "3d"; this.what = "room"; this.opts = { ceiling: false, autoWalls: true }; this.split = false; this.size = { w: 1, h: 1 }; this.anim = false; this.ray = new THREE.Raycaster(); this.handles = []; this.dirty = 2; this.frames = 0; this.time = 0;
    new ResizeObserver(() => this.resize()).observe(host); this.resize(); this.syncControls(); let last = performance.now();
    const loop = t => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; this.onFrame?.(dt); if (this.mode === "3d") this.c3.update(); if (this.anim) { this.time += dt; this.dirty = Math.max(this.dirty, 1); } if (this.dirty > 0 && !this.hold) { this.dirty--; this.render(); } };
    this.raf = requestAnimationFrame(loop);
  }
  get cam() { return this.mode === "top" ? this.top : this.mode === "walk" ? this.walk : this.p3; }
  invalidate(n) { this.dirty = Math.max(this.dirty, n || (this.what === "splat" ? 4 : 1)); }
  resize() { const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight); this.size = { w, h }; this.r.setSize(w, h, false); this.aspect(w / h); this.invalidate(); }
  /* panel zakrýva kus scény, preto sa stred obrazu posunie do voľnej časti */
  shift() { const { w, h } = this.size, p = this.pad, on = p && !this.split && !this.film && !this.noPad, dx = on ? (p.l - p.r) / 2 : 0, dy = on ? ((p.b || 0) - (p.t || 0)) / 2 : 0; for (const c of [this.p3, this.walk, this.top]) { const x = c === this.top ? 0 : dx, y = c === this.walk ? 0 : dy; x || y ? c.setViewOffset(w, h, -x, y, w, h) : c.clearViewOffset(); } }
  aspect(a) { if (this.split) a /= 2; for (const c of [this.p3, this.walk]) { c.aspect = a; c.updateProjectionMatrix(); } this.shift(); const H = this.topH || 8; Object.assign(this.top, { top: H, bottom: -H, left: -H * a, right: H * a }); this.top.updateProjectionMatrix(); }
  syncControls() { this.c3.enabled = this.mode === "3d"; this.cT.enabled = this.mode === "top"; }
  setMode(m) { this.mode = m; this.syncControls(); this.invalidate(2); }
  /* celá sála do záberu */
  frame(corners, which = "both") {
    const b = polyBounds(corners), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, a = this.size.w / this.size.h / (this.split ? 2 : 1), pad = this.pad || { l: 0, r: 0 }, us = Math.max(0.4, 1 - (pad.l + pad.r) / this.size.w), uh = Math.max(0.4, 1 - ((pad.b || 0) + (pad.t || 0)) / this.size.h), tall = a * us < 0.9 && w > d;
    if (which !== "3d") { this.topH = Math.max((d / 2 + 0.8) / uh, (w / 2 + 0.8) / (a * us)); this.top.zoom = 1; const off = (pad.r - pad.l) / 2 / this.size.w * this.topH * a * 2; this.cT.target.set(cx + off, 0, cz); this.top.position.set(cx + off, 100, cz); this.aspect(this.size.w / this.size.h); }
    if (which !== "top") { // odstup, pri ktorom sa všetky rohy zmestia do voľnej časti obrazu
      this.shift(); const H = Math.min(1.6, this.p?.room.height || 1.6), dir = (tall ? new THREE.Vector3(1, 1.1, 0.12) : new THREE.Vector3(0.12, 0.86, 1)).normalize(), t = this.c3.target.set(cx, 0.4, cz), ty = Math.tan(this.p3.fov * Math.PI / 360), tx = ty * a * us, f = dir.clone().negate(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f); let D = 3;
      for (const c of corners) for (const y of [0, H]) { const q = new THREE.Vector3(c[0], y, c[1]).sub(t), z = q.dot(f); D = Math.max(D, Math.abs(q.dot(r)) / (tx * 0.96) - z, Math.abs(q.dot(u)) / (ty * uh * 0.86) - z); }
      this.p3.position.copy(t).addScaledVector(dir, D); this.c3.update();
    }
    this.invalidate(2);
  }
  /* ---------- obsah ---------- */
  setContent(p, v, planner, other = null) {
    this.p = p; this.v = v; this.layer.build(p, v, planner); this.other?.clear(); if (this.other) { this.scene.remove(this.other.group); this.other = null; }
    if (other) { this.other = new ContentLayer(this.assets); this.other.build(p, other, planner); this.otherV = other; this.scene.add(this.other.group); }
    this.room.build(p.room); this.lightFor(v); this.r.shadowMap.needsUpdate = true; this.invalidate(2);
  }
  moved(it) { this.layer.move(it); this.other?.byItem.has(it.id) && this.other.move(it); this.r.shadowMap.needsUpdate = true; this.invalidate(); }
  lightFor(v) {
    const L0 = LIGHT[v.light] || LIGHT.day, q = v.bright || 1, L = q === 1 ? L0 : { ...L0, env: L0.env * q, hemi: L0.hemi * q, sun: L0.sun * q, pts: L0.pts * q }, c = this.p.room.corners, b = polyBounds(c), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, H = this.p.room.height, R = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 1;
    this.scene.environmentIntensity = L.env; this.hemi.intensity = L.hemi; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.gnd); this.sun.intensity = L.sun; this.sun.color.set(L.sunC); this.sun.position.set(cx + L.dir[0], L.dir[1], cz + L.dir[2]); this.sun.target.position.set(cx, 0, cz);
    const s = this.sun.shadow.camera; if (s.right !== R) { Object.assign(s, { left: -R, right: R, top: R, bottom: -R, near: 0.5, far: 60 }); s.updateProjectionMatrix(); }
    // teplé svetlá: večer pod stropom, pri sviečkach nad stolmi
    const tabs = this.p.items.filter(isTable), at = []; if (L.hang || !tabs.length) for (let i = 0; i < 6; i++) at.push([b.x0 + (b.x1 - b.x0) * (0.2 + 0.3 * (i % 3)), L.low || H - 0.7, b.z0 + (b.z1 - b.z0) * (i < 3 ? 0.27 : 0.73)]); else for (let i = 0; i < 6; i++) { const t = tabs[Math.floor(i * tabs.length / 6)]; at.push([t.x, 1.35, t.z]); }
    this.pts.forEach((l, i) => { l.intensity = L.pts; if (L.pts) { l.color.set(L.ptC); l.position.set(...at[i]); } l.distance = L.hang ? 16 : 11; });
    this.dance = this.p.items.find(i => i.type === "dance") || { x: cx, z: cz, w: 6 }; this.spots.forEach((l, i) => { l.intensity = L.spots || 0; l.position.set(cx + (i % 2 ? 1 : -1) * (b.x1 - b.x0) * 0.22, H - 0.15, cz + (i < 2 ? 1 : -1) * (b.z1 - b.z0) * 0.22); });
    this.bg = new THREE.Color(L.bg); this.scan.setTint(new THREE.Color(L.tint)); this.room.glass?.color.set(L.win); this.party = !!L.spots; this.anim = this.party && !this.still;
  }
  animateParty() { const t = this.time; this.spots.forEach((l, i) => { const a = t * (0.5 + i * 0.13) + i * 1.7; l.target.position.set(this.dance.x + Math.cos(a) * this.dance.w * 0.55, 0, this.dance.z + Math.sin(a * 1.3) * this.dance.w * 0.55); l.target.updateMatrixWorld(); l.color.set(PARTY[(i + Math.floor(t / 4)) % 4]); }); }
  show(what) { this.what = what; this.room.group.visible = what === "room"; this.scan.show(what); this.invalidate(6); }
  render(cam = this.cam) {
    if (!this.p) return; const r = this.r, full = this.mode === "walk" || this.film; this.renderCount = (this.renderCount || 0) + 1;
    const o = { ceiling: this.mode === "top" ? false : this.opts.ceiling, auto: this.opts.autoWalls || this.mode === "top", all: full, height: this.p.room.height };
    const pos = cam.position; if (this.what === "room") this.room.cull(pos, o); else this.scan.cull(this.mode === "top" ? { x: (this.scan.box.min[0] + this.scan.box.max[0]) / 2, y: 100, z: (this.scan.box.min[2] + this.scan.box.max[2]) / 2 } : pos, o);
    if (this.party) this.animateParty();
    const S = r.getDrawingBufferSize(new THREE.Vector2()), pr = r.getPixelRatio();
    if (this.split && this.other) {
      const w = S.x / pr, h = S.y / pr, half = w / 2; r.setScissorTest(true);
      [[this.layer, this.v, 0], [this.other, this.otherV, half]].forEach(([l, v, x]) => { this.layer.group.visible = l === this.layer; this.other.group.visible = l === this.other; this.lightFor(v); if (this.party) this.animateParty(); r.shadowMap.needsUpdate = true; r.setClearColor(this.bg); r.setViewport(x, 0, half, h); r.setScissor(x, 0, half, h); r.render(this.scene, cam); });
      r.setScissorTest(false); r.setViewport(0, 0, w, h); this.layer.group.visible = true; this.lightFor(this.v); return;
    }
    r.setClearColor(this.bg); r.render(this.scene, cam);
  }
  /* ---------- výber bodov ---------- */
  ndc(x, y) { const b = this.el.getBoundingClientRect(); let u = (x - b.left) / b.width; if (this.split) u = (u * 2) % 1; return new THREE.Vector2(u * 2 - 1, -((y - b.top) / b.height) * 2 + 1); }
  rayAt(x, y) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(this.ndc(x, y), this.cam); return this.ray; }
  floorAt(x, y, h = 0) { const R = this.rayAt(x, y).ray, t = (h - R.origin.y) / R.direction.y; if (!(t > 0) || t > 300) return null; return [R.origin.x + R.direction.x * t, R.origin.z + R.direction.z * t]; }
  /* najbližší zásah v zozname tvarov s výškou: { shape, y0, y1, id } */
  hitShapes(x, y, L) {
    const R = this.rayAt(x, y).ray, o = R.origin, d = R.direction; let best = null;
    for (const q of L) {
      const s = q.shape, inside = (X, Z) => s.k === "c" ? (X - s.x) ** 2 + (Z - s.z) ** 2 <= s.r * s.r : pointInPoly([X, Z], s.pts); let t0 = null;
      for (const h of [q.y1, q.y0]) { const t = (h - o.y) / d.y; if (t > 0 && inside(o.x + d.x * t, o.z + d.z * t)) t0 = Math.min(t0 ?? Infinity, t); }
      if (s.k === "c") { const a = d.x * d.x + d.z * d.z, b = (o.x - s.x) * d.x + (o.z - s.z) * d.z, c = (o.x - s.x) ** 2 + (o.z - s.z) ** 2 - s.r * s.r, D = b * b - a * c; if (a > 1e-9 && D > 0) { const t = (-b - Math.sqrt(D)) / a, h = o.y + d.y * t; if (t > 0 && h >= q.y0 && h <= q.y1) t0 = Math.min(t0 ?? Infinity, t); } }
      else for (let i = 0; i < s.pts.length; i++) { const p = s.pts[i], e = s.pts[(i + 1) % s.pts.length], ex = e[0] - p[0], ez = e[1] - p[1], den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) continue; const t = ((p[0] - o.x) * ez - (p[1] - o.z) * ex) / den, u = ((p[0] - o.x) * d.z - (p[1] - o.z) * d.x) / den, h = o.y + d.y * t; if (t > 0 && u >= 0 && u <= 1 && h >= q.y0 && h <= q.y1) t0 = Math.min(t0 ?? Infinity, t); }
      if (t0 != null) { t0 += q.back || 0; if (!best || t0 < best.t) best = { t: t0, id: q.id }; }
    }
    return best;
  }
  screen(p) { const v = new THREE.Vector3(...p).project(this.cam), b = this.el.getBoundingClientRect(), k = this.split ? 0.5 : 1; return v.z > 1 ? null : [b.left + (v.x + 1) / 2 * b.width * k, b.top + (1 - v.y) / 2 * b.height]; }
  hitHandle(x, y, R = 16) { let best = null, bd = R; for (const h of this.handles) { const s = this.screen(h.p); if (!s) continue; const d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = h; } } return best; }

  /* ---------- pomocná grafika: obrysy, čiary, úchytky ---------- */
  drawTool({ outlines = [], lines = [], fills = [], handles = [], labels = [], boxes = [] }) {
    this.tool.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.tool.clear(); this.handles = handles;
    const mat = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const strip = (pts, w, y, close) => { const P = []; const n = pts.length; for (let i = 0; i < (close ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, ex = (b[0] - a[0]) / l * w / 2, ez = (b[1] - a[1]) / l * w / 2; const A = [a[0] - ex, a[1] - ez], B = [b[0] + ex, b[1] + ez]; P.push(A[0] + nx, y, A[1] + nz, B[0] + nx, y, B[1] + nz, B[0] - nx, y, B[1] - nz, A[0] + nx, y, A[1] + nz, B[0] - nx, y, B[1] - nz, A[0] - nx, y, A[1] - nz); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g; };
    const pts = s => s.k === "p" ? s.pts : Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 2; return [s.x + Math.cos(a) * s.r, s.z + Math.sin(a) * s.r]; });
    const add = (g, m, o) => { const k = new THREE.Mesh(g, m); k.renderOrder = o; k.frustumCulled = false; this.tool.add(k); return k; };
    fills.forEach(f => { const s = new THREE.Shape(pts(f.shape).map(([x, z]) => new THREE.Vector2(x, -z))); add(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, f.y || 0.03, 0), mat(f.color, f.op ?? 0.18), 14); });
    outlines.forEach(o => add(strip(pts(o.shape), o.w || 0.045, o.y || 0.035, true), mat(o.color, o.op ?? 1), 16));
    lines.forEach(l => { if (l.p3) { const a = new THREE.Vector3(...l.p3[0]), b = new THREE.Vector3(...l.p3[1]), L = a.distanceTo(b); if (L < 1e-4) return; const m = add(new THREE.CylinderGeometry(l.w || 0.012, l.w || 0.012, L, 6), mat(l.color), 17); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); } else add(strip(l.pts, l.w || 0.025, l.y || 0.04, false), mat(l.color, l.op ?? 1), 17); });
    boxes.forEach(b => { const m = add(new THREE.BoxGeometry(...b.s), mat(b.color, 0.16), 14); m.position.set(...b.c); m.rotation.y = b.rot || 0; const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...b.s)), new THREE.LineBasicMaterial({ color: b.color, depthTest: false, toneMapped: false })); e.position.copy(m.position); e.rotation.y = b.rot || 0; e.renderOrder = 17; this.tool.add(e); });
    handles.forEach(h => { const k = h.r || 0.13; const out = add(new THREE.SphereGeometry(k, 16, 12), mat("#ffffff"), 20), inn = add(new THREE.SphereGeometry(k * 0.72, 16, 12), mat(h.color || "#b5476f"), 21); out.position.set(...h.p); inn.position.set(...h.p); });
    this.toolLabels.set(labels); this.invalidate();
  }
  dispose() { cancelAnimationFrame(this.raf); }
}
export { circle };
