/* Projekt 3D sály: vlastný kľúč v prehliadači, oddelený od stavu plánovača. Mená hostí sa sem neukladajú, len ich id. */
import { TYPES, DEFAULT_DECOR, PALETTES, isDecor, CLOTHS, CENTERS, COVERS, LIGHTS, COLOR_ROLES, CHAIRS, FOLDS } from "./catalog.js";
import { clamp, polyArea, ident, dist } from "./geom.js";

export const VERSION = 1;
export const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));

export const FLOORS = [["wood", "Dubové parkety"], ["dark", "Tmavé drevo"], ["herring", "Rybia kosť"], ["tile", "Dlažba"], ["marble", "Mramor"], ["checker", "Šachovnica"], ["stone", "Kameň"], ["carpet", "Koberec"], ["concrete", "Betón"], ["grass", "Tráva"]];
export const WALLS = [["plain", "Hladké"], ["panel", "S lištami"], ["brick", "Tehla"], ["stone", "Kameň"], ["boards", "Drevo"]];
export const DEMO_ROOM = {
  height: 3.8, corners: [[-10, -6.5], [10, -6.5], [10, 6.5], [-10, 6.5]], wall: "#f3ece4", floor: "wood", floorTint: "#ffffff", wallStyle: "plain", ceil: "#f8f5f0", beams: false, open: false, photo: [], photoOn: true,
  openings: [
    { id: "o1", kind: "door", wall: 2, at: 10, w: 1.8, h: 2.2, y: 0 }, { id: "o2", kind: "door", wall: 3, at: 2.2, w: 0.9, h: 2.05, y: 0 },
    { id: "o3", kind: "window", wall: 0, at: 3, w: 1.8, h: 1.8, y: 0.9 }, { id: "o4", kind: "window", wall: 0, at: 6.5, w: 1.8, h: 1.8, y: 0.9 }, { id: "o5", kind: "window", wall: 0, at: 13.5, w: 1.8, h: 1.8, y: 0.9 }, { id: "o6", kind: "window", wall: 0, at: 17, w: 1.8, h: 1.8, y: 0.9 }
  ]
};
export const newVariant = (name, pal = 0) => ({ id: uid("v"), name, palette: { ...PALETTES[pal] }, light: "day", bright: 1, base: { ...DEFAULT_DECOR }, tables: {}, items: [] });
export const freshProject = () => {
  const v = newVariant("Variant A");
  return { app: "svadba-sala", v: VERSION, name: "Naša sála", updated: 0, room: clone(DEMO_ROOM), view: "room", scan: { mesh: null, splat: null }, items: [], variants: [v], active: v.id, templates: [], seating: {}, rules: [],
    settings: { aisle: 0.6, door: 1.2, grid: 0.1, snap: true, dists: true, names: true, labels: true, grid3d: false, ceiling: false, autoWalls: true, scanObstacles: true } };
};

/* ---------- kontrola a oprava načítaných dát ---------- */
const N = (v, d, a = -1e4, b = 1e4) => typeof v === "number" && isFinite(v) ? clamp(v, a, b) + 0 : d; // + 0 zmení −0 na 0
const STR = (v, d = "", n = 80) => typeof v === "string" ? v.slice(0, n) : d;
const ID = (v, p) => typeof v === "string" && /^[\w:.-]{1,80}$/.test(v) ? v : uid(p);
const COL = (v, d) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const ONE = (v, pairs, d) => pairs.some(p => p[0] === v) ? v : d;
const ARR = v => Array.isArray(v) ? v : [];
const OBJ = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const MAT = m => Array.isArray(m) && m.length === 16 && m.every(x => typeof x === "number" && isFinite(x)) ? m.slice() : ident();
const V3 = (v, d) => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === "number" && isFinite(x)) ? v.slice() : d;

export function cleanDecor(d, full) {
  d = OBJ(d); const o = full ? { ...DEFAULT_DECOR } : {};
  if ("cloth" in d) o.cloth = ONE(d.cloth, CLOTHS, DEFAULT_DECOR.cloth);
  if ("center" in d) o.center = ONE(d.center, CENTERS, DEFAULT_DECOR.center);
  if ("cover" in d) o.cover = ONE(d.cover, COVERS, DEFAULT_DECOR.cover);
  if ("chair" in d) o.chair = ONE(d.chair, CHAIRS, DEFAULT_DECOR.chair);
  if ("fold" in d) o.fold = ONE(d.fold, FOLDS, DEFAULT_DECOR.fold);
  for (const k of ["runner", "plates", "napkins", "cards", "charger", "overlay", "menu", "favors", "petals"]) if (k in d) o[k] = !!d[k];
  if ("glasses" in d) o.glasses = Math.round(N(d.glasses, 2, 0, 3));
  if ("candles" in d) o.candles = Math.round(N(d.candles, 3, 0, 12));
  const c = {}; for (const [k] of COLOR_ROLES) { const v = COL(OBJ(d.colors)[k], ""); if (v) c[k] = v; }
  if (Object.keys(c).length) o.colors = c;
  return o;
}
function cleanItem(it) {
  it = OBJ(it); const t = Object.hasOwn(TYPES, it.type) ? TYPES[it.type] : null; if (!t) return null;
  const o = { id: ID(it.id, "i"), type: it.type, x: N(it.x, 0, -500, 500), z: N(it.z, 0, -500, 500), rot: N(it.rot, 0, -100, 100), w: N(it.w, t.w, t.min, t.max), d: N(it.d, t.d, 0.02, t.max), h: N(it.h, t.h, 0, 12) };
  if (t.round) o.d = o.w;
  if (t.table) { o.seats = it.seats == null ? null : Math.round(N(it.seats, t.seats, 0, 40)); if (typeof it.ref === "string" && it.ref) o.ref = it.ref.slice(0, 80); if (it.ref == null && o.seats == null) o.seats = t.seats; if (it.ends) o.ends = true; }
  if (it.name) o.name = STR(it.name);
  if (it.locked) o.locked = true;
  if (it.y) o.y = N(it.y, 0, -5, 20);
  if (it.color) { const c = COL(it.color, ""); if (c) o.color = c; }
  if (it.cols && t.roles) { const c = {}; for (const k of t.roles) { const v = COL(OBJ(it.cols)[k], ""); if (v) c[k] = v; } if (Object.keys(c).length) o.cols = c; }
  if (t.text) o.text = STR(it.text, t.text, 80);
  if (typeof it.g === "string" && /^[\w-]{1,40}$/.test(it.g)) o.g = it.g; // skupina predmetov, ktoré sa hýbu spolu
  if (it.lit) o.lit = true;
  if (it.file) o.file = ID(it.file, "f");
  if (it.wall) o.wall = true;
  if (it.k) o.k = N(it.k, 1, 1e-5, 1e5);
  return o;
}
/* sken, z ktorého sa berie podlaha, orez a prekážky: mesh, alebo samostatný splat (vtedy má vlastný orez) */
export const scanBase = p => p.scan.mesh || (p.scan.splat?.crop ? p.scan.splat : null);
/* zmení rozmery miestnosti okolo jej stredu; dvere a okná ostanú na rovnakom pomernom mieste */
export function resizeRoom(p, w, d) {
  const C = p.room.corners, xs = C.map(q => q[0]), zs = C.map(q => q[1]), old = C.map((q, j) => dist(q, C[(j + 1) % C.length]));
  [[xs, w, 0], [zs, d, 1]].forEach(([L, v, i]) => { if (!(v > 0)) return; const a = Math.min(...L), b = Math.max(...L), m = (a + b) / 2, f = v / (b - a); C.forEach(q => { q[i] = m + (q[i] - m) * f; }); });
  p.room.openings.forEach(o => { const L = dist(C[o.wall], C[(o.wall + 1) % C.length]); o.w = Math.min(o.w, L); o.at = clamp(o.at * L / (old[o.wall] || 1), o.w / 2, L - o.w / 2); });
}
function cleanScan(s, mesh) {
  if (!s || typeof s !== "object" || typeof s.file !== "string") return null;
  const o = { file: ID(s.file, "f"), name: STR(s.name, "sken", 200), size: N(s.size, 0, 0, 1e12), m: MAT(s.m) };
  if (mesh) {
    const c = OBJ(s.crop); o.crop = { min: V3(c.min, [-50, -1, -50]), max: V3(c.max, [50, 10, 50]) };
    o.cut = s.cut == null ? null : N(s.cut, null, 0.3, 20);
    o.hide = ARR(s.hide).slice(0, 24).map(b => ({ id: ID(b.id, "h"), c: V3(b.c, [0, 0.5, 0]), s: V3(b.s, [1, 1, 1]), rot: N(b.rot, 0) }));
    o.floorRms = N(s.floorRms, 0, 0, 10);
  }
  if (mesh !== true) { o.rms = s.rms == null ? null : N(s.rms, null, 0, 100); }
  return o;
}
export function cleanRoom(r) {
  r = OBJ(r); let corners = ARR(r.corners).filter(p => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === "number" && isFinite(x))).map(p => p.map(v => clamp(v, -500, 500))).slice(0, 60);
  if (corners.length < 3 || Math.abs(polyArea(corners)) < 0.5) corners = clone(DEMO_ROOM.corners);
  const n = corners.length;
  return { height: N(r.height, 3.5, 1.8, 20), corners, wall: COL(r.wall, "#f3ece4"), floor: ONE(r.floor, FLOORS, "wood"), floorTint: COL(r.floorTint, "#ffffff"), wallStyle: ONE(r.wallStyle, WALLS, "plain"), ceil: COL(r.ceil, "#f8f5f0"), beams: !!r.beams, open: !!r.open,
    photo: ARR(r.photo).filter(f => f && Number.isInteger(f.s) && f.s >= 0 && f.s < 6 && typeof f.file === "string").slice(0, 6).map(f => ({ s: f.s, file: ID(f.file, "f") })), photoOn: r.photoOn !== false,
    openings: ARR(r.openings).filter(o => o && Number.isInteger(o.wall) && o.wall >= 0 && o.wall < n).slice(0, 80).map(o => ({ id: ID(o.id, "o"), kind: o.kind === "window" ? "window" : "door", wall: o.wall, at: N(o.at, 1, 0, 1000), w: N(o.w, 0.9, 0.3, 20), h: N(o.h, 2, 0.2, 10), y: N(o.y, 0, 0, 10), ...(o.ph ? { ph: true } : {}) })) };
}
/* Vráti opravený projekt, alebo vyhodí zrozumiteľnú chybu. */
export function cleanProject(p) {
  if (!p || typeof p !== "object" || p.app !== "svadba-sala") throw new Error("Toto nie je projekt 3D sály.");
  if (N(p.v, 0) > VERSION) throw new Error("Projekt je z novšej verzie aplikácie. Obnovte stránku a skúste znova.");
  const f = freshProject(), o = { ...f, name: STR(p.name, f.name), updated: N(p.updated, 0, 0, 1e15), room: cleanRoom(p.room), view: ["room", "mesh", "splat"].includes(p.view) ? p.view : "room" };
  const S = OBJ(p.scan); o.scan = { mesh: cleanScan(S.mesh, true), splat: null }; o.scan.splat = cleanScan(S.splat, !o.scan.mesh && S.splat?.crop ? "solo" : false);
  if (o.view !== "room" && !o.scan[o.view]) o.view = "room";
  const seen = new Set(), refs = new Set(), uniq = it => { if (!it) return false; if (seen.has(it.id)) it.id = uid("i"); seen.add(it.id); if (it.ref) { if (refs.has(it.ref)) { it.seats ??= TYPES[it.type].seats; delete it.ref; } else refs.add(it.ref); } return true; };
  o.items = ARR(p.items).slice(0, 600).map(cleanItem).filter(it => it && !isDecor(it.type)).filter(uniq);
  const vs = ARR(p.variants).filter(v => v && typeof v === "object").slice(0, 12).map(v => ({
    id: ID(v.id, "v"), name: STR(v.name, "Variant") || "Variant", light: ONE(v.light, LIGHTS, "day"), bright: N(v.bright, 1, 0.4, 1.8), base: cleanDecor(v.base, true),
    palette: Object.fromEntries([["name", STR(OBJ(v.palette).name)], ...COLOR_ROLES.map(([k]) => [k, COL(OBJ(v.palette)[k], k === "chair" ? COL(OBJ(v.palette).metal, PALETTES[0].metal) : PALETTES[0][k])])]),
    tables: Object.fromEntries(Object.entries(OBJ(v.tables)).filter(([k]) => /^[\w:.-]{1,80}$/.test(k) && k !== "__proto__").map(([k, d]) => [k, cleanDecor(d, true)])),
    items: ARR(v.items).slice(0, 300).map(cleanItem).filter(it => it && isDecor(it.type)).filter(uniq)
  }));
  if (vs.length) { const ids = new Set(); vs.forEach(v => { if (ids.has(v.id)) v.id = uid("v"); ids.add(v.id); }); o.variants = vs; }
  o.active = o.variants.some(v => v.id === p.active) ? p.active : o.variants[0].id;
  o.templates = ARR(p.templates).slice(0, 50).map(t => ({ id: ID(OBJ(t).id, "t"), name: STR(OBJ(t).name, "Šablóna") || "Šablóna", decor: cleanDecor(OBJ(t).decor, true) }));
  o.seating = Object.fromEntries(Object.entries(OBJ(p.seating)).filter(([k, s]) => k !== "__proto__" && s && typeof s.t === "string" && Number.isInteger(s.i) && s.i >= 0 && s.i < 40).slice(0, 2000).map(([k, s]) => [k.slice(0, 160), { t: s.t.slice(0, 80), i: s.i }]));
  o.rules = ARR(p.rules).filter(r => r && typeof r.a === "string" && typeof r.b === "string" && r.a !== r.b).slice(0, 300).map(r => ({ id: ID(r.id, "r"), a: r.a.slice(0, 160), b: r.b.slice(0, 160), want: r.want === "apart" ? "apart" : "together", scope: r.scope === "next" ? "next" : "table" }));
  const s = OBJ(p.settings), d = f.settings;
  o.settings = { aisle: N(s.aisle, d.aisle, 0.3, 4), door: N(s.door, d.door, 0.2, 5), grid: N(s.grid, d.grid, 0.01, 2) };
  for (const k of ["snap", "dists", "names", "labels", "grid3d", "ceiling", "autoWalls", "scanObstacles"]) o.settings[k] = typeof s[k] === "boolean" ? s[k] : d[k];
  return o;
}

/* ---------- úložisko so spätnými krokmi ---------- */
export class Store {
  constructor(key, storage) { this.storage = storage; this.listeners = new Set(); this.timer = null; this.open(key); }
  /* otvorí projekt pod daným kľúčom (iná scéna); rozpracované zmeny predošlého najprv uloží */
  open(key) {
    if (this.pending) this.flush(); this.key = key; this.undoStack = []; this.redoStack = []; this.status = "ok"; this.loadError = "";
    this.p = freshProject(); this.isNew = true;
    try {
      const raw = this.storage?.getItem(key);
      if (raw) { this.isNew = false; try { this.p = cleanProject(JSON.parse(raw)); } catch (e) { this.loadError = e.message; try { this.storage.setItem(key + "-poskodene", raw); } catch (_) { } } }
    } catch (e) { this.status = "error"; }
    this.last = JSON.stringify(this.p);
  }
  get v() { return this.p.variants.find(v => v.id === this.p.active) || this.p.variants[0]; }
  get all() { return [...this.p.items, ...this.v.items]; }
  item(id) { return this.p.items.find(i => i.id === id) || this.v.items.find(i => i.id === id); }
  listOf(it) { return isDecor(it.type) ? this.v.items : this.p.items; }
  add(it) { this.listOf(it).push(it); return it; }
  remove(ids) {
    const S = new Set(ids);
    this.p.items = this.p.items.filter(i => !S.has(i.id)); this.v.items = this.v.items.filter(i => !S.has(i.id));
    this.p.variants.forEach(v => ids.forEach(id => delete v.tables[id]));
  }
  on(fn) { this.listeners.add(fn); }
  emit(info) { this.listeners.forEach(f => f(info)); }
  /* zmena ako jeden krok späť */
  commit(label, fn) { if (fn) fn(this.p); return this.settle(label); }
  settle(label) {
    const now = JSON.stringify(this.p); if (now === this.last) { this.emit({ label, same: true }); return false; }
    this.undoStack.push({ label, json: this.last }); if (this.undoStack.length > 120) this.undoStack.shift();
    this.redoStack = []; this.last = now; this.save(); this.emit({ label }); return true;
  }
  step(from, to) {
    const s = from.pop(); if (!s) return null;
    const cur = this.p; to.push({ label: s.label, json: this.last }); this.p = JSON.parse(s.json);
    // prepínače zobrazenia nie sú krok späť, ostanú tak, ako sú
    this.p.settings = cur.settings; if (cur.view === "room" || this.p.scan[cur.view]) this.p.view = cur.view; if (this.p.variants.some(v => v.id === cur.active)) this.p.active = cur.active;
    this.last = JSON.stringify(this.p); this.save(); this.emit({ label: s.label, history: true }); return s.label;
  }
  undo() { return this.step(this.undoStack, this.redoStack); }
  redo() { return this.step(this.redoStack, this.undoStack); }
  /* zmena zobrazenia bez kroku späť */
  quiet(fn) { fn(this.p); this.last = JSON.stringify(this.p); this.save(); this.emit({ quiet: true }); }
  replace(p, label) { this.p = p; this.settle(label); }
  reload(raw) { this.p = cleanProject(JSON.parse(raw)); this.last = JSON.stringify(this.p); this.undoStack = []; this.redoStack = []; this.emit({ external: true, history: true }); }
  save() { clearTimeout(this.timer); this.pending = true; this.timer = setTimeout(() => this.flush(), 250); }
  flush() {
    clearTimeout(this.timer); if (!this.pending) return; this.pending = false;
    try { this.p.updated = Date.now(); this.last = JSON.stringify(this.p); this.storage.setItem(this.key, this.last); this.status = "ok"; } catch (e) { this.status = "error"; }
    this.emit({ saved: true });
  }
  /* id súborov, na ktoré sa odkazuje projekt alebo história krokov */
  files() {
    const out = new Set(), scan = j => { for (const m of j.matchAll(/"file":"([^"]+)"/g)) out.add(m[1]); };
    scan(JSON.stringify(this.p)); this.undoStack.forEach(s => scan(s.json)); this.redoStack.forEach(s => scan(s.json)); return out;
  }
}

/* ---------- súbor projektu (.sala): hlavička „SALA1“, dĺžka JSON-u, JSON, potom pripojené súbory ---------- */
const MAGIC = "SALA1\n";
export function packProject(p, files = []) { // files: [{ id, name, type, blob }]
  const json = new TextEncoder().encode(JSON.stringify({ project: p, files: files.map(f => ({ id: f.id, name: f.name, type: f.type || "", size: f.blob.size })) }));
  const len = new Uint8Array(8); new DataView(len.buffer).setUint32(0, json.length, true);
  return new Blob([MAGIC, len, json, ...files.map(f => f.blob)], { type: "application/octet-stream" });
}
export async function unpackProject(blob) {
  const head = new Uint8Array(await blob.slice(0, 14).arrayBuffer()), magic = new TextDecoder().decode(head.slice(0, 6));
  if (magic !== MAGIC) {
    // čistý JSON projekt je tiež v poriadku
    if (blob.size < 2e7) { let j = null; try { j = JSON.parse(await blob.text()); } catch (e) { } if (j) { if (j.guests && j.version) throw new Error("Toto je záloha hlavného plánovača. Načítajte ju tam cez Záloha dát."); return { project: cleanProject(j.project || j), files: [] }; } }
    throw new Error("Súbor nie je projekt 3D sály (.sala).");
  }
  const n = new DataView(head.buffer).getUint32(6, true); let j;
  if (n > blob.size || n > 5e7) throw new Error("Súbor projektu je poškodený alebo neúplný.");
  try { j = JSON.parse(await blob.slice(14, 14 + n).text()); } catch (e) { throw new Error("Súbor projektu je poškodený alebo neúplný."); }
  const project = cleanProject(j.project), files = []; let off = 14 + n;
  for (const f of ARR(j.files)) {
    const size = N(f?.size, -1, -1, 1e12); if (size < 0 || off + size > blob.size) throw new Error("Súbor projektu je neúplný, chýba časť príloh. Exportujte ho znova.");
    files.push({ id: ID(f.id, "f"), name: STR(f.name, "súbor", 200), type: STR(f.type, "", 100), blob: blob.slice(off, off + size, STR(f.type, "", 100)) }); off += size;
  }
  return { project, files };
}

/* výsledná výzdoba stola = základ variantu alebo vlastné nastavenie stola */
export const decorFor = (v, id) => v.tables[id] || v.base;
export const colorFor = (v, d, role) => d?.colors?.[role] || v.palette[role];
/* počet miest: vlastný počet, inak počet z plánovača */
export function seatsOf(it, planner) {
  if (it.seats != null) return it.seats;
  const t = it.ref && planner?.tables.find(t => t.id === it.ref);
  return t ? t.seats : TYPES[it.type].seats || 0;
}
/* otvor v stene: stred vo svete, smer steny, normála dovnútra */
export function openingPos(room, o) {
  const a = room.corners[o.wall], b = room.corners[(o.wall + 1) % room.corners.length], L = dist(a, b) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, at = clamp(o.at, Math.min(o.w / 2, L / 2), Math.max(L - o.w / 2, L / 2)), s = polyArea(room.corners) > 0 ? 1 : -1;
  return { x: a[0] + ux * at, z: a[1] + uz * at, ux, uz, nx: -uz * s, nz: ux * s, L, at };
}
