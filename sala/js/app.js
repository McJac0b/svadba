/* 3D sála: stav, výber, ťahanie, klávesy. Panely sú v panels.js, sprievodca skenom v scanflow.js, výstupy v outputs.js. */
import { Store, uid, seatsOf, openingPos, freshProject, scanBase } from "./project.js";
import { SETS, THUMBS, TYPES, bodyShape, zoneShape, isTable, isDecor, labelOf, chairLayout, toWorld } from "./catalog.js";
import { readPlanner, parsePlanner, demoState, PLANNER_KEY, seatedAt } from "./planner.js";
import { gap, boundsOf, circle, rect, roomSlack, clamp, dist, normAngle, closestOnPoly, selfIntersects, polyBounds } from "./geom.js";
import { runChecks, distancesFor, doorZone } from "./checks.js";
import { assignSeats, checkRules } from "./seating.js";
import { roundSize, rectSize } from "./autolayout.js";
import { Files } from "./idb.js";
import { View } from "./view.js";
import { heightOf } from "./models.js";
import { $, esc, metre, toast, say, busy, inClaude } from "./dom.js";
import { Assets } from "./assets.js";
import { renderPanel, renderInspector, renderTop, panelAction, panelChange } from "./panels.js";
import { Scenes } from "./scenes.js";
import { showHome, hideHome, isHome, homeAction, wizDone, initDrop } from "./home.js";
import { initShared } from "./spolocna.js";
import { ensureScan, scanClick, scanTool, buildObstacles } from "./scanflow.js";

export const DEMO = /[?&]ukazka\b/.test(location.search);
const KEY = DEMO ? "svadba-sala-ukazka-v1" : "svadba-sala-v1";
const storage = (() => { try { return localStorage; } catch (e) { return null; } })(), scenes = new Scenes(storage, KEY), store = new Store(scenes.key(), storage);
const files = new Files(DEMO ? "svadba-sala-ukazka" : "svadba-sala");

export const A = {
  store, files, scenes, demo: DEMO, queue: [], job: null, planner: { ok: false, tables: [], people: [], coming: [] }, sel: new Set(), tab: "stoly", tool: null, problems: [], rules: [], seats: new Map(), grid: null, compare: null, wiz: null, box: null,
  get p() { return store.p; }, get v() { return store.v; }, get all() { return store.all; }, get one() { return A.sel.size === 1 ? store.item([...A.sel][0]) : null; },
  commit: (l, f) => store.commit(l, f), quiet: f => store.quiet(f)
};
document.documentElement.style.setProperty("--ikony", `url("${document.getElementById("ikony").href}")`); document.documentElement.style.setProperty("--rows", Math.ceil(THUMBS.length / 10));
window.SALA = A; // na ladenie a testy

/* ---------- plánovač ---------- */
export function loadPlanner() { A.planner = DEMO ? parsePlanner(demoState()) : readPlanner(); }
window.addEventListener("storage", e => {
  if (e.key === PLANNER_KEY && !DEMO) { loadPlanner(); sync(); }
  if (e.key === store.key && !e.newValue && !store.isNew && A.view) { toast("Táto scéna bola zmazaná v inej karte."); scenes.active = null; scenes.load(); store.pending = false; store.open(scenes.key("1")); A.sel.clear(); sync(); return showHome(A); }
  if (e.key === store.key && e.newValue) { try { store.reload(e.newValue); A.sel.clear(); toast("Projekt bol zmenený v inej karte, načítal som novú verziu."); } catch (_) { } }
});
window.addEventListener("pageshow", e => { if (e.persisted) { loadPlanner(); sync(); } });
window.addEventListener("focus", () => { if (DEMO) return; const old = JSON.stringify(A.planner); loadPlanner(); if (JSON.stringify(A.planner) !== old) sync(); });
window.addEventListener("pagehide", () => store.flush());
document.addEventListener("visibilitychange", () => { if (document.hidden) store.flush(); });

/* ---------- prekreslenie ---------- */
export function sync({ content = true } = {}) {
  for (const id of [...A.sel]) if (!store.item(id)) A.sel.delete(id);
  const other = A.compare && A.p.variants.find(v => v.id === A.compare && v.id !== A.v.id); if (!other) A.compare = null;
  const V = A.view; if (V.split !== !!other) { V.split = !!other; document.body.classList.toggle("split", V.split); V.resize(); V.frame(A.p.room.corners, "3d"); }
  V.opts = { ceiling: A.p.settings.ceiling, autoWalls: A.p.settings.autoWalls };
  if (content) V.setContent(A.p, A.v, A.planner, other || null);
  A.seats = assignSeats(A.p, A.planner); A.rules = checkRules(A.p, A.planner); recheck();
  if (!A.wiz) { const w = A.p.view === "mesh" && A.p.scan.mesh || A.p.view === "splat" && A.p.scan.splat ? A.p.view : "room"; if (V.what !== w) V.show(w); }
  drawLabels(); drawTools(); renderAll(); ensureScan(A);
}
export function recheck() { A.problems = runChecks(A.p, A.all, A.planner, A.p.view === "room" && !scanBase(A.p) ? null : A.grid); }
export function renderAll() { renderTop(A); renderPanel(A); renderInspector(A); if (innerWidth <= 900 && !g?.moved) A.pads?.(); }
store.on(i => { if (i.saved) { A.shared?.changed(); if (store.isNew && !A.job) { store.isNew = false; scenes.use(scenes.active); } return renderTop(A); } if (i.same) return renderInspector(A); sync(); });

function drawLabels() {
  const s = A.p.settings, V = A.view, top = V.mode === "top", L = [], N = [];
  if (!V.split && !A.film && !A.wiz) for (const it of A.all) {
    const y = (it.y || 0) + heightOf(it, A.p.room.height), t = TYPES[it.type];
    if (s.labels && !isDecor(it.type) && t.group !== "stavba" && t.group) {
      const a = A.seats.get(it.id), n = isTable(it) ? seatsOf(it, A.planner) : 0, pt = it.ref && A.planner.tables.find(q => q.id === it.ref);
      const sub = isTable(it) ? a ? `${a.seats.filter(Boolean).length + a.over.length}/${n}` : `${n} miest` : "";
      L.push({ text: pt ? pt.name : it.name || t.label, sub, x: it.x, y: top ? 9 : y + (isTable(it) ? 0.62 : 0.35), z: it.z, h: top ? 0.42 : 0.3, line: a?.over.length ? "#b9443a" : null });
    }
    if (s.names && A.seats.has(it.id)) { const a = A.seats.get(it.id), C = chairLayout(it, a.seats.length); a.seats.forEach((p, i) => { if (!p) return; const [x, z] = toWorld(it, C[i].x * 1.02, C[i].z * 1.02); const bad = A.rules.some(r => r.state === "bad" && (r.rule.a === p.key || r.rule.b === p.key)); N.push({ text: p.name.length > 18 ? p.name.slice(0, 17) + "…" : p.name, x, y: top ? 8 : 1.08, z, h: top ? 0.235 : 0.17, bg: bad ? "rgba(249,228,225,.96)" : "rgba(255,252,253,.9)", fg: bad ? "#b9443a" : "#33222b" }); }); }
  }
  V.labels.set(L); V.names.set(N); V.invalidate();
}
A.drawLabels = drawLabels;

const ACC = "#b5476f", RED = "#d23c30", ORA = "#d98324", BLU = "#2f6f9f";
export function drawTools(guides = []) {
  const V = A.view, d = { outlines: [], lines: [], fills: [], handles: [], labels: [], boxes: [] }; if (!V) return;
  if (A.wiz) scanTool(A, d);
  else if (!V.split && V.mode !== "walk" && !A.film) {
    const by = new Map(A.all.map(i => [i.id, i])), shapeOf = it => bodyShape(it);
    for (const q of A.problems) if (q.sev === "err" || A.tab === "kontrola") for (const id of q.items) { const it = by.get(id); if (it && !A.sel.has(id)) d.outlines.push({ shape: shapeOf(it), color: q.sev === "err" ? RED : ORA, w: 0.05, op: 0.85 }); }
    if (A.tab === "kontrola") { for (const o of A.p.room.openings.filter(o => o.kind === "door")) d.fills.push({ shape: doorZone(A.p.room, o, A.p.settings.door), color: A.problems.some(q => q.kind === "door" && q.id.startsWith("door")) ? ORA : "#3d8a72", op: 0.16 }); }
    for (const id of A.sel) { const it = by.get(id); if (!it) continue; const bad = A.problems.some(q => q.sev === "err" && q.items.includes(id)); d.outlines.push({ shape: shapeOf(it), color: bad ? RED : ACC, w: 0.06 }); if (isTable(it) && seatsOf(it, A.planner)) d.outlines.push({ shape: zoneShape(it, seatsOf(it, A.planner)), color: bad ? RED : ACC, w: 0.02, op: 0.5 }); }
    const it = A.one;
    if (it && !it.locked && !A.tool) { const r = TYPES[it.type].round ? it.w / 2 : it.d / 2, k = r + (isTable(it) ? 0.95 : 0.6), a = toWorld(it, 0, r), b = toWorld(it, 0, k); d.lines.push({ pts: [a, b], color: ACC, w: 0.03 }); d.handles.push({ key: "rot", p: [b[0], 0.05, b[1]], color: ACC }); }
    if (it && A.p.settings.dists && !A.tool) for (const g of distancesFor(A.p, A.all, it)) { d.lines.push({ pts: [g.a, g.b], color: BLU, w: 0.022, y: 0.05 }); d.labels.push({ text: metre(g.d), x: (g.a[0] + g.b[0]) / 2, y: V.mode === "top" ? 12 : 0.25, z: (g.a[1] + g.b[1]) / 2, h: V.mode === "top" ? 0.32 : 0.21, bg: "rgba(47,111,159,.95)", fg: "#fff" }); }
    guides.forEach(g => d.lines.push({ pts: g, color: "#e0479e", w: 0.018, y: 0.06 }));
    if (A.tab === "sala" && !A.tool && !A.wiz && !A.sel.size) {
      const C = A.p.room.corners; d.outlines.push({ shape: { k: "p", pts: C }, color: BLU, w: 0.05 });
      C.forEach((c, i) => { d.handles.push({ key: "corner", i, p: [c[0], 0.05, c[1]], color: BLU, r: 0.16 }); const n = C[(i + 1) % C.length], L = dist(c, n); d.labels.push({ text: metre(L), x: (c[0] + n[0]) / 2, y: V.mode === "top" ? 12 : 0.3, z: (c[1] + n[1]) / 2, h: V.mode === "top" ? 0.36 : 0.26 }); if (L > 1) d.handles.push({ key: "mid", i, p: [c[0] * 0.38 + n[0] * 0.62, 0.05, c[1] * 0.38 + n[1] * 0.62], color: "#b9c9d8", r: 0.09 }); });
      A.p.room.openings.forEach((o, i) => { const q = openingPos(A.p.room, o); d.lines.push({ pts: [[q.x - q.ux * o.w / 2, q.z - q.uz * o.w / 2], [q.x + q.ux * o.w / 2, q.z + q.uz * o.w / 2]], color: o.kind === "door" ? "#b08b66" : "#5fa3d0", w: 0.14 }); d.handles.push({ key: "opening", id: o.id, p: [q.x, 0.08, q.z], color: o.kind === "door" ? "#8a5f36" : "#5fa3d0", r: 0.12 }); });
    }
    scanTool(A, d);
    if (A.tool?.draw) A.tool.draw(d);
  }
  V.drawTool(d);
}
A.recheckAll = recheck; A.drawTools = drawTools; A.sync = sync; A.renderAll = renderAll;

/* ---------- výber a úpravy ---------- */
/* klik na predmet zo skupiny vyberie celú skupinu, ďalší klik len jeho */
const mates = id => { const it = store.item(id); return it?.g ? A.all.filter(i => i.g === it.g).map(i => i.id) : [id]; };
export function select(ids, add) { if (!add) A.sel.clear(); for (const i of [].concat(ids || [])) if (add && A.sel.has(i)) A.sel.delete(i); else A.sel.add(i); drawTools(); renderAll(); }
A.select = select;
export function setTab(t) { A.tab = t; document.body.classList.add("panel-open"); A.pads(); if (A.tool && !A.wiz) setTool(null); drawTools(); renderAll(); $("panel").scrollTop = 0; }
A.setTab = setTab;
export function setTool(t) { A.tool = t; const h = $("hint"); h.hidden = !t?.hint; if (t?.hint) h.innerHTML = `<span>${esc(t.hint)}</span>${t.done ? `<button class="btn sm primary" data-act="toolDone">${esc(t.doneLabel || "Hotovo")}</button>` : ""}<button class="btn sm" data-act="toolCancel">Zrušiť</button>`; A.view.el.style.cursor = t ? "crosshair" : ""; drawTools(); renderInspector(A); }
A.setTool = setTool;
const movable = () => [...A.sel].map(i => store.item(i)).filter(i => i && !i.locked);
A.movable = movable;

const place = it => ({ body: bodyShape(it), zone: zoneShape(it, isTable(it) ? seatsOf(it, A.planner) : 0) });
/* nájde najbližšie voľné miesto k danému bodu */
function freeSpot(it, cx, cz, all = A.all, poly = A.p.room.corners) {
  const others = all.filter(o => o.id !== it.id && !TYPES[o.type].flat && !TYPES[o.type].hang).map(place), t = TYPES[it.type];
  const ok = air => { const m = place(it); return roomSlack(t.table ? m.zone : m.body, poly) >= 0 && (t.flat || others.every(o => gap(m.zone, o.zone).d >= air)); };
  for (const air of [A.p.settings.aisle, 0.05]) for (let r = 0; r <= 14; r += 0.3) for (let k = 0, n = r ? Math.ceil(r * 14) : 1; k < n; k++) { const a = k / n * 6.2832; it.x = Math.round((cx + Math.cos(a) * r) * 20) / 20; it.z = Math.round((cz + Math.sin(a) * r) * 20) / 20; if (ok(air)) return true; }
  it.x = cx; it.z = cz; return false;
}
export function viewCenter() { const V = A.view, b = V.el.getBoundingClientRect(), pad = V.pad || { l: 0, r: 0 }, c = V.floorAt(b.left + (b.width + pad.l - pad.r) / 2, b.top + b.height * 0.55) || [0, 0]; const q = closestOnPoly(c, A.p.room.corners), B = polyBounds(A.p.room.corners); return roomSlack(circle(c[0], c[1], 0.3), A.p.room.corners) > 0 ? c : [(q.pt[0] + (B.x0 + B.x1) / 2) / 2, (q.pt[1] + (B.z0 + B.z1) / 2) / 2]; }
export function addItem(type, over = {}, near = null) {
  const t = TYPES[type], it = { id: uid("i"), type, x: 0, z: 0, rot: 0, w: t.w, d: t.d, h: t.h, ...(t.table ? { seats: t.seats } : {}), ...(t.y ? { y: t.y } : {}), ...(t.text ? { text: t.text } : {}), ...over }; const c = near || viewCenter();
  if (type === "drape" || t.wall) { const q = closestOnPoly(c, A.p.room.corners), o = { wall: q.i, at: q.t * dist(A.p.room.corners[q.i], A.p.room.corners[(q.i + 1) % A.p.room.corners.length]), w: it.w }, w = openingPos(A.p.room, o); const o2 = t.wall ? it.d / 2 + 0.02 : 0.12; it.x = w.x + w.nx * o2; it.z = w.z + w.nz * o2; it.rot = Math.atan2(w.nx, w.nz); it.h = Math.min(it.h, A.p.room.height - 0.1); }
  else if (t.hang) { it.x = c[0]; it.z = c[1]; it.h = Math.min(it.h, A.p.room.height - 0.2); }
  else if (!freeSpot(it, ...c)) toast("V sále už nie je voľné miesto, predmet som dal do stredu záberu.");
  commitSel(`Pridať: ${t.label}`, () => store.add(it), [it.id]); return it;
}
A.addItem = addItem;
/* voľné miesto pre predmet v inom (rozpracovanom) projekte */
A.reloadPlanner = () => { loadPlanner(); sync(); };
A.findSpot = (p, v, it) => { const t = TYPES[it.type], C = p.room.corners, B = polyBounds(C), m = [(B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2]; if (t.wall || it.type === "drape") { const w = openingPos(p.room, { wall: 0, at: dist(C[0], C[1]) / 2, w: it.w }), o = t.wall ? it.d / 2 + 0.02 : 0.12; it.x = w.x + w.nx * o; it.z = w.z + w.nz * o; it.rot = Math.atan2(w.nx, w.nz); it.h = Math.min(it.h, p.room.height - 0.1); } else if (t.hang) { it.x = m[0]; it.z = m[1]; } else freeSpot(it, ...m, [...p.items, ...v.items], C); };
/* hotová zostava: predmety v jednej skupine, na najbližšie miesto, kam sa celá zmestí */
export function addSet(k) {
  const S = SETS.find(s => s.k === k), gid = uid("g"), L = S.items.map(([type, x, z, deg, o = {}]) => { const t = TYPES[type]; return { id: uid("i"), type, x, z, rot: deg * Math.PI / 180, w: t.w, d: t.d, h: t.h, ...(t.table ? { seats: t.seats } : {}), ...(t.y ? { y: t.y } : {}), ...(t.text ? { text: t.text } : {}), g: gid, ...o }; });
  const others = A.all.filter(o => !TYPES[o.type].flat && !TYPES[o.type].hang).map(place).concat(A.p.room.openings.filter(o => o.kind === "door").map(o => ({ zone: doorZone(A.p.room, o, Math.max(0, A.p.settings.door - 0.3)) }))), poly = A.p.room.corners, b = polyBounds(poly), solid = L.filter(i => !TYPES[i.type].flat), c0 = viewCenter(); let spot = null;
  const ok = (x, z) => L.every(i => roomSlack(place({ ...i, x: i.x + x, z: i.z + z })[isTable(i) ? "zone" : "body"], poly) >= 0) && solid.every(i => { const m = place({ ...i, x: i.x + x, z: i.z + z }); return others.every(o => gap(m.zone, o.zone).d >= 0.3); });
  const at = []; for (let x = b.x0; x <= b.x1; x += 0.5) for (let z = b.z0; z <= b.z1; z += 0.5) at.push([x, z]); at.sort((p, q) => dist(p, c0) - dist(q, c0)); spot = at.find(q => ok(...q));
  if (!spot) { spot = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; toast("Zostava sa na voľné miesto nezmestí, dal som ju do stredu. Posuňte ju alebo uberte predmety.", 5000); }
  L.forEach(i => { i.x += spot[0]; i.z += spot[1]; i.h = TYPES[i.type].hang || i.type === "flowerwall" ? Math.min(i.h, A.p.room.height - 0.1) : i.h; }); commitSel(`Pridať: ${S.name}`, () => L.forEach(i => store.add(i)), L.map(i => i.id));
}
A.addSet = addSet;
/* kópia predmetu aj s jeho výzdobou stola */
function cloneItem(i, x, z, rot, map) { const n = { ...JSON.parse(JSON.stringify(i)), id: uid("i"), x, z, rot }; delete n.locked; if (n.g) { if (!map.has(n.g)) map.set(n.g, uid("g")); n.g = map.get(n.g); } if (n.ref) { n.seats = seatsOf(i, A.planner); delete n.ref; } store.add(n); A.p.variants.forEach(v => { if (v.tables[i.id]) v.tables[n.id] = JSON.parse(JSON.stringify(v.tables[i.id])); }); return n.id; }
/* rozkopírovanie do mriežky (cols × rows, medzera gapM) alebo do kruhu (cols kusov, polomer r) */
export function arraySel({ shape, cols, rows, gapM, r }) {
  const src = [...A.sel].map(i => store.item(i)).filter(Boolean); if (!src.length) return; const made = src.map(i => i.id), S = src.map(i => boundsOf(zoneShape(i, isTable(i) ? seatsOf(i, A.planner) : 0))), b = { x0: Math.min(...S.map(s => s.x0)), x1: Math.max(...S.map(s => s.x1)), z0: Math.min(...S.map(s => s.z0)), z1: Math.max(...S.map(s => s.z1)) }, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const w = b.x1 - b.x0 + gapM, d = b.z1 - b.z0 + gapM, B = polyBounds(A.p.room.corners), sx = cx + w * (cols - 1) > B.x1 && cx - w * (cols - 1) >= B.x0 ? -1 : 1, sz = cz + d * (rows - 1) > B.z1 && cz - d * (rows - 1) >= B.z0 ? -1 : 1;
  if (shape === "circle") for (let k = 1; k < cols; k++) { const a = k / cols * Math.PI * 2, C = Math.cos(a), N = Math.sin(a), oz = cz + r, m = new Map(); src.forEach(i => { const x = i.x - cx, z = i.z - oz; made.push(cloneItem(i, cx + x * C + z * N, oz - x * N + z * C, normAngle(i.rot + a), m)); }); }
  else for (let q = 0; q < rows; q++) for (let k = 0; k < cols; k++) if (q || k) { const m = new Map(); src.forEach(i => made.push(cloneItem(i, i.x + sx * k * w, i.z + sz * q * d, i.rot, m))); }
  A.sel = new Set(made); store.settle("Rozkopírovať"); const out = A.all.filter(i => A.sel.has(i.id) && roomSlack(bodyShape(i), A.p.room.corners) < 0).length; if (out) toast(`${out} ${out === 1 ? "kópia je" : "kópií je"} mimo sály. Vrátite to cez Ctrl+Z.`, 5000);
}
A.arraySel = arraySel;
function commitSel(label, fn, ids) { fn(); A.sel = new Set(ids); store.settle(label); }
A.commitSel = commitSel;
export function placeTables(ids) { // stoly z plánovača
  const L = A.planner.tables.filter(t => ids.includes(t.id) && !A.p.items.some(i => i.ref === t.id)); if (!L.length) return; let miss = 0; const made = [];
  const c = L.length > 1 ? (() => { const b = polyBounds(A.p.room.corners); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; })() : viewCenter();
  for (const t of L) { const head = /hlavn/i.test(t.name) && L.length > 1 ? 1 : 0, w = head ? Math.max(1.6, t.seats * 0.62) : roundSize(t.seats), it = { id: uid("i"), type: head ? "head" : "round", x: 0, z: 0, rot: 0, w, d: head ? 0.9 : w, h: 0.75, seats: null, ref: t.id }; if (!freeSpot(it, ...c)) miss++; store.add(it); made.push(it.id); }
  A.sel = new Set(made); store.settle(L.length > 1 ? "Umiestniť stoly" : `Umiestniť: ${L[0].name}`); if (miss) toast(`${miss} stolov nemá voľné miesto. Skúste „Navrhnúť rozloženie“.`);
}
A.placeTables = placeTables;
export function copySel() {
  const src = [...A.sel].map(i => store.item(i)).filter(Boolean); if (!src.length) return; const made = [];
  const S = src.map(i => boundsOf(zoneShape(i, isTable(i) ? seatsOf(i, A.planner) : 0))), b = { x0: Math.min(...S.map(s => s.x0)), x1: Math.max(...S.map(s => s.x1)), z0: Math.min(...S.map(s => s.z0)), z1: Math.max(...S.map(s => s.z1)) };
  const others = A.all.map(place); let off = null; const w = b.x1 - b.x0 + 0.3, h = b.z1 - b.z0 + 0.3;
  for (const [dx, dz] of [[w, 0], [-w, 0], [0, h], [0, -h], [w, h], [-w, h], [w, -h], [-w, -h]]) if (src.every(i => { const m = place({ ...i, x: i.x + dx, z: i.z + dz }); return roomSlack(m.body, A.p.room.corners) >= 0 && others.every(o => gap(m.zone, o.zone).d >= 0); })) { off = [dx, dz]; break; }
  if (!off && src.length === 1 && !TYPES[src[0].type].hang) { const t = { ...src[0], id: "tmp" }; freeSpot(t, src[0].x, src[0].z); off = [t.x - src[0].x, t.z - src[0].z]; }
  off ||= [0.4, 0.4];
  const gm = new Map(); for (const i of src) made.push(cloneItem(i, i.x + off[0], i.z + off[1], i.rot, gm));
  A.sel = new Set(made); store.settle("Kopírovať");
}
A.copySel = copySel;
export function deleteSel() { const L = movable(), lock = A.sel.size - L.length; if (!L.length) { if (lock) toast("Predmet je zamknutý. Najprv ho odomknite."); return; } const ids = L.map(i => i.id); store.remove(ids); ids.forEach(i => A.sel.delete(i)); store.settle("Zmazať"); toast(`Zmazané: ${ids.length === 1 ? labelText(L[0]) : ids.length}. Späť vrátite cez Ctrl+Z.`); }
A.deleteSel = deleteSel;
export const labelText = it => { const t = it.ref && A.planner.tables.find(t => t.id === it.ref); return t ? t.name : labelOf(it); };
A.labelText = labelText;
export function rotateSel(a) { const L = movable(); if (!L.length) return; const c = [L.reduce((s, i) => s + i.x, 0) / L.length, L.reduce((s, i) => s + i.z, 0) / L.length]; L.forEach(i => { if (L.length > 1) { const dx = i.x - c[0], dz = i.z - c[1], C = Math.cos(a), S = Math.sin(a); i.x = c[0] + dx * C + dz * S; i.z = c[1] - dx * S + dz * C; } i.rot = normAngle(i.rot + a); }); store.settle("Otočiť"); }
A.rotateSel = rotateSel;
export function align(how) {
  const L = movable(); if (L.length < 2) return; const B = L.map(i => boundsOf(bodyShape(i))), m = (k, f) => f(...B.map(b => b[k]));
  if (how === "dx" || how === "dz") { const [c, a, b] = how === "dx" ? ["x", "x0", "x1"] : ["z", "z0", "z1"]; const O = L.map((it, i) => ({ it, a: B[i][a], b: B[i][b] })).sort((p, q) => p.a + p.b - q.a - q.b); if (O.length < 3) return; const size = O.reduce((s, o) => s + o.b - o.a, 0), g = (O.at(-1).b - O[0].a - size) / (O.length - 1); let x = O[0].a; O.forEach(o => { o.it[c] += x - o.a; x += o.b - o.a + g; }); }
  else L.forEach((it, i) => { const b = B[i]; if (how === "l") it.x += m("x0", Math.min) - b.x0; if (how === "r") it.x += m("x1", Math.max) - b.x1; if (how === "t") it.z += m("z0", Math.min) - b.z0; if (how === "b") it.z += m("z1", Math.max) - b.z1; if (how === "cx") it.x += (m("x0", Math.min) + m("x1", Math.max) - b.x0 - b.x1) / 2; if (how === "cz") it.z += (m("z0", Math.min) + m("z1", Math.max) - b.z0 - b.z1) / 2; });
  store.settle("Zarovnať");
}
A.align = align;

/* prichytávanie: hrany a stredy iných predmetov, steny, potom mriežka */
function snap(L, start, dx, dz, free) {
  if (!A.p.settings.snap || free) return { dx, dz, guides: [] };
  const mv = L.map((it, i) => boundsOf(bodyShape({ ...it, x: start[i][0] + dx, z: start[i][1] + dz }))), b = { x0: Math.min(...mv.map(s => s.x0)), x1: Math.max(...mv.map(s => s.x1)), z0: Math.min(...mv.map(s => s.z0)), z1: Math.max(...mv.map(s => s.z1)) };
  const ids = new Set(L.map(i => i.id)), O = A.all.filter(i => !ids.has(i.id) && !TYPES[i.type].hang).map(i => boundsOf(bodyShape(i))).filter(o => Math.max(o.x0 - b.x1, b.x0 - o.x1, o.z0 - b.z1, b.z0 - o.z1) < 9), tol = 0.1, guides = [];
  const wallsX = [], wallsZ = [], C = A.p.room.corners; C.forEach((c, i) => { const n = C[(i + 1) % C.length]; if (Math.abs(c[0] - n[0]) < 0.02) wallsX.push([c[0], c, n]); if (Math.abs(c[1] - n[1]) < 0.02) wallsZ.push([c[1], c, n]); });
  const fit = (a0, a1, k0, k1, walls) => { const c = (a0 + a1) / 2; let best = null; const tr = (d, g) => { if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d) - 1e-6)) best = { d, g }; }; for (const o of O) { const oc = (o[k0] + o[k1]) / 2; tr(oc - c, [oc, o]); for (const q of [o[k0], o[k1]]) { tr(q - a0, [q, o]); tr(q - a1, [q, o]); } } for (const [w] of walls) { tr(w - a0, null); tr(w - a1, null); } return best; };
  const X = fit(b.x0, b.x1, "x0", "x1", wallsX), Z = fit(b.z0, b.z1, "z0", "z1", wallsZ), g = A.p.settings.grid, G = (s, d) => Math.round((s + d) / g) * g - s;
  const nx = X ? dx + X.d : G(start[0][0], dx), nz = Z ? dz + Z.d : G(start[0][1], dz);
  if (X?.g) guides.push([[X.g[0], Math.min(b.z0, X.g[1].z0) - 0.3], [X.g[0], Math.max(b.z1, X.g[1].z1) + 0.3]]); if (Z?.g) guides.push([[Math.min(b.x0, Z.g[1].x0) - 0.3, Z.g[0]], [Math.max(b.x1, Z.g[1].x1) + 0.3, Z.g[0]]]);
  return { dx: nx, dz: nz, guides };
}

/* ---------- myš a dotyk ---------- */
let g = null, lastCheck = 0; A.dragging = () => !!g; const touches = new Set();
function hitItem(e) {
  const V = A.view, L = A.all.map(it => { const t = TYPES[it.type], h = heightOf(it, A.p.room.height), y = it.y || 0; return { id: it.id, shape: t.table ? zoneShape(it, seatsOf(it, A.planner)) : t.hang ? rect(it.x, it.z, it.w, Math.max(0.35, it.d), it.rot) : it.type === "drape" ? rect(it.x, it.z, it.w, 0.3, it.rot) : bodyShape(it), y0: t.hang ? h - 0.35 : y, y1: y + Math.max(h, 0.03), back: (V.mode === "top" ? (t.hang && it.d < 1 ? -200 : 0) : 0) + (t.hang && it.d >= 1 ? 300 : 0) + (t.flat ? 0.5 : t.platform ? 0.2 : 0) }; });
  return V.hitShapes(e.clientX, e.clientY, L)?.id || null;
}
A.hitItem = hitItem;
function down(e) {
  const V = A.view; if (e.target !== V.el || V.mode === "walk") return; touches.add(e.pointerId);
  if (document.activeElement && document.activeElement !== document.body && document.activeElement !== V.el) document.activeElement.blur(); V.el.focus({ preventScroll: true });
  if (touches.size > 1) { if (g?.type === "items") { g.L.forEach((it, i) => { [it.x, it.z] = g.start[i]; V.moved(it); }); drawTools(); } g = null; return; }
  if (e.button !== 0 || V.split) return; const x = e.clientX, y = e.clientY, base = { x, y, id: e.pointerId, moved: false }, stop = () => { V.c3.enabled = V.cT.enabled = false; };
  const h = V.hitHandle(x, y, e.pointerType === "touch" ? 26 : 15);
  if (h) { stop(); g = { ...base, type: "handle", h, room: JSON.stringify(A.p.room) }; if (h.start) h.start(); return; }
  if (A.tool || A.wiz) { g = { ...base, type: "click" }; return; }
  if (e.shiftKey && V.mode === "top" && !hitItem(e)) { stop(); g = { ...base, type: "marquee", a: V.floorAt(x, y) }; return; }
  const id = hitItem(e);
  if (id && (e.pointerType !== "touch" || A.sel.has(id))) { stop(); g = { ...base, type: "items", hit: id, shift: e.shiftKey || e.ctrlKey || e.metaKey, at: V.floorAt(x, y) }; return; }
  g = { ...base, type: "click", hit: id, shift: e.shiftKey };
}
function move(e) {
  const V = A.view;
  if (!g || e.pointerId !== g.id) { if (!g && e.target === V.el && e.pointerType === "mouse" && V.mode !== "walk" && !A.tool && !V.split && !e.buttons) V.el.style.cursor = V.hitHandle(e.clientX, e.clientY, 15) ? "grab" : hitItem(e) ? "move" : ""; if (A.tool?.hover && !g) A.tool.hover(e); return; }
  if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < (e.pointerType === "touch" ? 9 : 4)) return; const first = !g.moved; g.moved = true;
  if (g.type === "items") {
    if (first) { if (!A.sel.has(g.hit)) select(mates(g.hit), g.shift); g.L = movable(); if (!g.L.length) toast("Predmet je zamknutý."); g.start = g.L.map(i => [i.x, i.z]); }
    const q = V.floorAt(e.clientX, e.clientY); if (!q || !g.at || !g.L.length) return; const s = snap(g.L, g.start, q[0] - g.at[0], q[1] - g.at[1], e.altKey);
    g.L.forEach((it, i) => { it.x = g.start[i][0] + s.dx; it.z = g.start[i][1] + s.dz; V.moved(it); }); const now = performance.now(); if (now - lastCheck > 70) { lastCheck = now; recheck(); } drawTools(s.guides); return;
  }
  if (g.type === "marquee") { const b = V.floorAt(e.clientX, e.clientY); g.b = b; if (b) { const [x0, x1] = [g.a[0], b[0]].sort((a, b) => a - b), [z0, z1] = [g.a[1], b[1]].sort((a, b) => a - b); g.box = { x0, x1, z0, z1 }; const r = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0); V.drawTool({ outlines: [{ shape: r, color: ACC, w: 0.03 }], fills: [{ shape: r, color: ACC, op: 0.1 }] }); } return; }
  if (g.type === "handle") return handleMove(e);
}
function pickHit({ hit, shift }) { const m = mates(hit); select(!shift && m.length > 1 && m.length === A.sel.size && A.sel.has(hit) ? hit : m, shift); }
function handleMove(e) {
  const V = A.view, h = g.h; if (h.move) return h.move(e); const q = V.floorAt(e.clientX, e.clientY); if (!q) return;
  if (h.key === "rot") { const it = A.one; if (!it) return; let a = Math.atan2(q[0] - it.x, q[1] - it.z); const st = Math.PI / 12; if (!e.altKey && A.p.settings.snap) a = Math.round(a / st) * st; it.rot = normAngle(a); V.moved(it); recheck(); drawTools(); }
  const R = A.p.room, sn = v => e.altKey ? v : Math.round(v / 0.05) * 0.05;
  if (h.key === "mid" && !g.split) { g.split = true; const n = R.corners.length, i = h.i, L = dist(R.corners[i], R.corners[(i + 1) % n]), at = L * 0.62; R.corners.splice(i + 1, 0, q.slice()); R.openings.forEach(o => { if (o.wall > i) o.wall++; else if (o.wall === i && o.at > at) { o.wall++; o.at -= at; } }); g.h = { key: "corner", i: i + 1 }; return handleMove(e); }
  if (h.key === "corner") { const C = R.corners, n = C.length, prev = C[(h.i - 1 + n) % n], next = C[(h.i + 1) % n]; let x = sn(q[0]), z = sn(q[1]); if (!e.altKey) for (const o of [prev, next]) { if (Math.abs(x - o[0]) < 0.15) x = o[0]; if (Math.abs(z - o[1]) < 0.15) z = o[1]; } C[h.i] = [x, z]; V.room.build(R); drawTools(); }
  if (h.key === "opening") { const o = R.openings.find(o => o.id === h.id), c = closestOnPoly(q, R.corners); if (!o) return; const L = dist(R.corners[c.i], R.corners[(c.i + 1) % R.corners.length]); if (L < o.w) return; o.wall = c.i; o.at = clamp(sn(c.t * L), o.w / 2, L - o.w / 2); V.room.build(R); drawTools(); }
}
function up(e) {
  touches.delete(e.pointerId); const V = A.view; if (!g || e.pointerId !== g.id) { if (!touches.size) V.syncControls(); return; } const G = g; g = null; V.syncControls();
  if (e.type === "pointercancel") { if (G.type === "items" && G.L) { G.L.forEach((it, i) => { [it.x, it.z] = G.start[i]; }); sync(); } return; }
  if (G.type === "handle") { if (G.h.end) return G.h.end(e, G.moved); if (!G.moved) { if (G.h.click) G.h.click(); return; } if (["corner", "mid"].includes(G.h.key) && selfIntersects(A.p.room.corners)) { A.p.room = JSON.parse(G.room); toast("Steny by sa križovali, vrátil som pôvodný tvar."); sync(); return; } store.settle(G.h.key === "rot" ? "Otočiť" : "Upraviť miestnosť"); return; }
  if (G.type === "marquee") { if (G.box) { const b = G.box; select(A.all.filter(i => i.x > b.x0 && i.x < b.x1 && i.z > b.z0 && i.z < b.z1).map(i => i.id)); } else drawTools(); return; }
  if (G.type === "items") { if (G.moved) { if (G.L?.length) store.settle("Posunúť"); } else pickHit(G); return; }
  if (G.moved) return;
  if (A.tool) return A.tool.click?.(e); if (A.wiz) return scanClick(A, e); if (V.split) return;
  if (G.hit) pickHit(G); else if (A.sel.size) select([]);
}

/* ---------- nástroje: meranie, obkreslenie, dvere ---------- */
const pickPoint = e => { const V = A.view; if (V.what !== "room") { const r = V.rayAt(e.clientX, e.clientY), q = V.what === "mesh" ? V.scan.pickMesh(r) : V.scan.pickSplat(r); if (q) return q; } const f = V.floorAt(e.clientX, e.clientY); return f ? [f[0], 0, f[1]] : null; };
A.pickPoint = pickPoint;
export function measureTool() {
  const P = []; setTool({ hint: "Meranie: kliknite na dva body. Ďalším klikom začnete nové meranie.", done: () => setTool(null), click(e) { const q = pickPoint(e); if (!q) return; if (P.length === 2) P.length = 0; P.push(q); drawTools(); },
    draw(d) { P.forEach(q => d.handles.push({ key: "x", p: q, color: BLU, r: 0.07 })); if (P.length === 2) { const L = Math.hypot(...P[0].map((v, i) => v - P[1][i])); d.lines.push({ p3: P, color: BLU }); d.labels.push({ text: `${metre(L)}`, x: (P[0][0] + P[1][0]) / 2, y: A.view.mode === "top" ? 12 : (P[0][1] + P[1][1]) / 2 + 0.2, z: (P[0][2] + P[1][2]) / 2, h: 0.3, bg: "rgba(47,111,159,.95)", fg: "#fff" }); A.measured = L; } } });
}
A.measureTool = measureTool;
export function traceTool() {
  const P = []; let cur = null; if (A.view.mode !== "top") setMode("top");
  const fix = (q, alt) => { let [x, z] = q; const l = P.at(-1); if (l && !alt) { if (Math.abs(x - l[0]) < Math.abs(z - l[1]) * 0.12) x = l[0]; else if (Math.abs(z - l[1]) < Math.abs(x - l[0]) * 0.12) z = l[1]; const f = P[0]; if (P.length > 2) { if (Math.abs(x - f[0]) < 0.2) x = f[0]; if (Math.abs(z - f[1]) < 0.2) z = f[1]; } } return [Math.round(x * 20) / 20, Math.round(z * 20) / 20]; };
  const finish = () => { if (P.length < 3) return toast("Miestnosť potrebuje aspoň 3 rohy."); if (selfIntersects(P)) return toast("Steny sa križujú. Odoberte posledný roh (Backspace) a skúste znova."); const C = P.map(p => p.slice()); setTool(null); A.commit("Obkresliť steny", p => { p.room.corners = C; p.room.openings = []; }); A.view.frame(C, "both"); toast("Steny sú hotové. Teraz pridajte dvere a okná."); };
  setTool({ hint: "Klikajte postupne na rohy sály. Prvý roh ukončí obkreslenie, Backspace zmaže posledný.", done: finish, back() { P.pop(); drawTools(); }, hover(e) { const q = A.view.floorAt(e.clientX, e.clientY); if (q) { cur = fix(q, e.altKey); drawTools(); } },
    click(e) { const q = A.view.floorAt(e.clientX, e.clientY); if (!q) return; if (P.length > 2 && dist(q, P[0]) < 0.35) return finish(); const n = fix(q, e.altKey); if (P.length && dist(n, P.at(-1)) < 0.1) return; P.push(n); drawTools(); },
    draw(d) { P.forEach((q, i) => d.handles.push({ key: "x", p: [q[0], 0.05, q[1]], color: i ? BLU : ACC, r: i ? 0.12 : 0.18, click: i ? null : () => { if (P.length > 2) finish(); } })); if (P.length > 1) d.lines.push({ pts: P, color: BLU, w: 0.06 }); if (cur && P.length) { d.lines.push({ pts: [P.at(-1), cur], color: BLU, w: 0.03, op: 0.7 }); d.labels.push({ text: metre(dist(P.at(-1), cur)), x: (P.at(-1)[0] + cur[0]) / 2, y: 12, z: (P.at(-1)[1] + cur[1]) / 2, h: 0.36 }); } } });
}
A.traceTool = traceTool;
export function openingTool(kind) {
  setTool({ hint: kind === "door" ? "Kliknite na stenu, kde sú dvere." : "Kliknite na stenu, kde je okno.", click(e) { const q = A.view.floorAt(e.clientX, e.clientY); if (!q) return; const C = A.p.room.corners, c = closestOnPoly(q, C); if (c.d > 1.5) return toast("Kliknite bližšie k stene."); const L = dist(C[c.i], C[(c.i + 1) % C.length]), w = Math.min(kind === "door" ? 0.9 : 1.5, L); setTool(null); A.commit(kind === "door" ? "Pridať dvere" : "Pridať okno", p => p.room.openings.push({ id: uid("o"), kind, wall: c.i, at: clamp(c.t * L, w / 2, L - w / 2), w, h: kind === "door" ? 2.05 : 1.5, y: kind === "door" ? 0 : 0.9 })); } });
}
A.openingTool = openingTool;

/* ---------- pohľady a prechádzka ---------- */
export function setMode(m) {
  const V = A.view; if (m === "walk" && A.wiz) return; const was = V.mode; V.setMode(m); document.body.dataset.mode = m; if (was !== m && (m === "walk" || was === "walk")) { document.body.classList.toggle("panel-open", m !== "walk" && innerWidth > 900); A.pads(); }
  if (m === "walk") { A.sel.clear(); if (A.tool) setTool(null); const c = A.p.room.corners, b = polyBounds(c), d = A.p.room.openings.find(o => o.kind === "door"), q = d && openingPos(A.p.room, d); let at = q ? [q.x + q.nx * 0.9, q.z + q.nz * 0.9] : [(b.x0 + b.x1) / 2, b.z1 - 1]; const mid = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; for (let k = 0; k < 40 && blocked(at); k++) at = [at[0] + (mid[0] - at[0]) * 0.06, at[1] + (mid[1] - at[1]) * 0.06]; V.walk.position.set(at[0], 1.65, at[1]); V.walk.rotation.set(-0.08, Math.atan2(at[0] - mid[0], at[1] - mid[1]), 0); }
  if (was !== m) { drawLabels(); drawTools(); renderAll(); }
}
A.setMode = setMode;
const keys = new Set(); A.pad = { x: 0, y: 0 }; let look = null;
function blocked(at) { const me = circle(at[0], at[1], 0.22); if (A.view.what === "room" && roomSlack(me, A.p.room.corners) < 0) return true; return A.all.some(it => { const t = TYPES[it.type]; if (t.flat || t.hang || it.type === "drape" || it.type === "picture" && it.wall || t.wall || it.y > 1.8) return false; if (t.gate) return [-1, 1].some(s => { const [x, z] = toWorld(it, s * it.w / 2, 0); return gap(me, circle(x, z, 0.12)).d < 0; }); return gap(me, bodyShape(it)).d < 0; }); }
A.blocked = blocked;
function walkFrame(dt) {
  if (A.view.mode !== "walk" || A.film) return; const c = A.view.walk, f = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) + A.pad.y, s = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + A.pad.x, t = (keys.has("arrowleft") ? 1 : 0) - (keys.has("arrowright") ? 1 : 0);
  if (!f && !s && !t) return; c.rotation.y += t * dt * 1.6; const v = (keys.has("shift") ? 3.2 : 1.6) * dt, a = c.rotation.y, dx = (-Math.sin(a) * f + Math.cos(a) * s) * v, dz = (-Math.cos(a) * f - Math.sin(a) * s) * v, p = c.position, was = blocked([p.x, p.z]);
  if (was || !blocked([p.x + dx, p.z + dz])) { p.x += dx; p.z += dz; } else if (!blocked([p.x + dx, p.z])) p.x += dx; else if (!blocked([p.x, p.z + dz])) p.z += dz; A.view.invalidate();
}
function walkPointer(e) { const V = A.view; if (V.mode !== "walk") return; if (e.type === "pointerdown" && e.target === V.el) { look = { x: e.clientX, y: e.clientY, id: e.pointerId }; V.el.focus({ preventScroll: true }); } else if (e.type === "pointermove" && look?.id === e.pointerId) { const c = V.walk, k = 0.0042; c.rotation.y += (e.clientX - look.x) * k; c.rotation.x = clamp(c.rotation.x + (e.clientY - look.y) * k, -1.3, 1.3); look.x = e.clientX; look.y = e.clientY; V.invalidate(); } else if (e.type !== "pointermove" && look?.id === e.pointerId) look = null; }

/* ---------- klávesy ---------- */
function onKey(e) {
  if ($("modalBack").classList.contains("open") || A.film || isHome()) { if (e.key === "Escape" && isHome() && !store.isNew && !$("modalBack").classList.contains("open")) hideHome(); return; } const k = e.key.toLowerCase(), field = /^(input|select|textarea)$/i.test(e.target.tagName) && !["checkbox", "radio", "button"].includes(e.target.type), mod = e.ctrlKey || e.metaKey;
  if (mod && k === "z" && !field) { e.preventDefault(); return e.shiftKey ? redo() : undo(); } if (mod && k === "y" && !field) { e.preventDefault(); return redo(); } if (field) return;
  if (A.view.mode === "walk") { if (k === "escape") return setMode("3d"); if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(k) && !mod) { keys.add(k); if (k !== "shift") e.preventDefault(); } return; }
  if (k === "escape") { if (A.tool) return setTool(null); if (A.sel.size) return select([]); return; } if (k === "backspace" && A.tool?.back) { e.preventDefault(); return A.tool.back(); } if (k === "enter" && A.tool?.done && e.target === A.view.el) return A.tool.done();
  if (A.wiz || A.tool || A.view.split) return;
  if (mod && k === "a" && (e.target === document.body || e.target === A.view.el)) { e.preventDefault(); return select(A.all.map(i => i.id)); } if (mod && k === "d") { e.preventDefault(); return copySel(); } if (mod) return;
  if (k === "delete" || k === "backspace") { e.preventDefault(); return deleteSel(); } if (k === "r") return rotateSel(e.shiftKey ? -Math.PI / 12 : Math.PI / 12);
  if (k === "1") return setMode("top"); if (k === "2") return setMode("3d"); if (k === "3") return setMode("walk"); if (k === "f") return A.view.frame(A.p.room.corners);
  const mv = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (mv && A.sel.size && !/^(button|a)$/i.test(e.target.tagName)) { e.preventDefault(); const L = movable(), s = e.shiftKey ? 0.5 : e.altKey ? 0.01 : 0.1; L.forEach(i => { i.x += mv[0] * s; i.z += mv[1] * s; }); store.settle("Posunúť"); }
}
export function undo() { if (A.wiz) return; const l = store.undo(); if (l) toast(`Späť: ${l}`, 1600); } export function redo() { if (A.wiz) return; const l = store.redo(); if (l) toast(`Znova: ${l}`, 1600); }
A.undo = undo; A.redo = redo;

/* ---------- štart ---------- */
async function start() {
  loadPlanner(); A.assets = new Assets(files, () => { A.view.r.shadowMap.needsUpdate = true; A.view.invalidate(3); });
  try { A.view = new View($("scene"), A.assets); } catch (e) { $("scene").innerHTML = `<div class="s-fatal"><h2>3D sa nedá zobraziť</h2><p>${esc(e.message)}</p></div>`; return; }
  const V = A.view; A.buildObstacles = () => buildObstacles(A); document.body.dataset.mode = "3d"; V.onLost = () => say("3D sa zastavilo", "Grafická karta prerušila vykresľovanie. Projekt je uložený, obnovte stránku.");
  A.pads = () => { const l = innerWidth <= 900 ? 0 : V.mode !== "walk" ? 374 : document.body.classList.contains("panel-open") ? 374 : 88; const ins = $("inspect"), b = innerWidth > 900 ? 0 : V.mode === "walk" ? 0 : ins.hidden || document.body.classList.contains("panel-open") ? 58 : 66 + ins.offsetHeight; if (V.pad?.l === l && V.pad.b === b) return; V.pad = { l, r: 0, b }; V.shift(); V.invalidate(); }; A.pads(); window.addEventListener("resize", A.pads);
  if (store.isNew && DEMO) { const { autoLayout } = await import("./autolayout.js"); const r = autoLayout(A.p, A.planner, { guests: 100, seats: 8, shape: "round", head: true, dance: true, dj: true, bar: true, buffet: true, candy: true }); A.p.items = r.items; store.last = JSON.stringify(A.p); store.save(); }
  $("scene").addEventListener("pointerdown", down, true); window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) window.addEventListener(t, walkPointer);
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase())); window.addEventListener("blur", () => keys.clear()); V.el.addEventListener("contextmenu", e => e.preventDefault()); V.onFrame = walkFrame;
  document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b && !b.disabled) { if (b.dataset.act === "toolCancel") return setTool(null); if (b.dataset.act === "toolDone") return A.tool?.done?.(); panelAction(A, b.dataset.act, b.dataset, b, e); } });
  document.addEventListener("change", e => { const b = e.target.closest("[data-set]"); if (b) panelChange(A, b.dataset.set, b, b.dataset); }); document.addEventListener("input", e => { const b = e.target.closest("[data-live]"); if (b) panelChange(A, b.dataset.live, b, b.dataset, true); if (e.target.id === "q") { A.q = e.target.value; renderPanel(A); } });
  const pad = $("pad"), knob = pad.firstElementChild; let pid = null; const padMove = e => { const b = pad.getBoundingClientRect(), R = b.width / 2, x = (e.clientX - b.left - R) / R, y = (e.clientY - b.top - R) / R, l = Math.max(1, Math.hypot(x, y)); A.pad = { x: x / l, y: -y / l }; knob.style.transform = `translate(${x / l * R * 0.6}px,${y / l * R * 0.6}px)`; }, padEnd = e => { if (e.pointerId === pid) { pid = null; A.pad = { x: 0, y: 0 }; knob.style.transform = ""; } };
  pad.addEventListener("pointerdown", e => { pid = e.pointerId; pad.setPointerCapture(pid); padMove(e); }); pad.addEventListener("pointermove", e => { if (e.pointerId === pid) padMove(e); }); for (const k of ["pointerup", "pointercancel"]) pad.addEventListener(k, padEnd);
  V.frame(A.p.room.corners); sync(); if (innerWidth <= 900) document.body.classList.remove("panel-open"); document.fonts?.ready.then(() => drawLabels());
  if (store.loadError) say("Projekt sa nedal načítať", `${store.loadError} Pôvodné dáta som odložil a začínate s prázdnou sálou.`);
  A.wizDone = s => wizDone(A, s); A.homeAction = (a, d) => homeAction(A, a, d); initDrop(A); if (store.isNew && !DEMO) await showHome(A);
  files.prune(new Set([...store.files(), ...scenes.files()])).catch(() => { }); busy(null); document.body.classList.add("ready"); A.ready = true; initShared(A);
}
export { freshProject, seatedAt };
start();
if (!inClaude() && "serviceWorker" in navigator && (location.protocol === "https:" || /[?&]sw\b/.test(location.search))) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { }));
