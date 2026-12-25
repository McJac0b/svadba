/* Automatický návrh rozloženia. Výsledok je obyčajný zoznam predmetov, dá sa hneď ručne upraviť alebo vrátiť späť. */
import { TYPES, bodyShape, zoneShape, isTable } from "./catalog.js";
import { gap, rect, circle, roomSlack, polyBounds, rotPt, dist, polyArea, pointInPoly } from "./geom.js";
import { uid, seatsOf } from "./project.js";
import { doorZone } from "./checks.js";
import { gridHits } from "./scanmath.js";

export const roundSize = n => n <= 4 ? 1.2 : n <= 6 ? 1.5 : n <= 8 ? 1.6 : n <= 10 ? 1.8 : n <= 12 ? 2.1 : Math.min(4, n * 0.6 / Math.PI);
export const rectSize = n => Math.max(1.2, Math.ceil(n / 2) * 0.6);
const HEAD = /hlavn|mladoman|svadobn/i;

export function autoLayout(p, planner, o, grid = null) {
  const room = p.room.corners, keep = p.items.filter(i => i.locked || TYPES[i.type].group === "stavba"), notes = [], items = [];
  const obst = keep.map(it => ({ body: bodyShape(it), zone: zoneShape(it, isTable(it) ? seatsOf(it, planner) : 0), flat: TYPES[it.type].flat }));
  const doors = p.room.openings.filter(d => d.kind === "door").map(d => doorZone(p.room, d, Math.max(p.settings.door, 1.2)));
  const ok = (it, seats, air) => {
    const body = bodyShape(it), zone = zoneShape(it, seats);
    if (roomSlack(zone, room) < (air.wall ?? 0.05)) return false;
    if (doors.some(d => gap(zone, d).d < 0)) return false;
    if (grid && p.settings.scanObstacles && gridHits(body, grid) > 2) return false;
    return obst.every(q => gap(zone, q.zone).d >= (q.flat ? air.dance ?? 0.3 : air.gap));
  };
  const put = (it, seats = 0) => { items.push(it); obst.push({ body: bodyShape(it), zone: zoneShape(it, seats), flat: TYPES[it.type].flat }); return it; };
  const make = (type, x, z, rot, over = {}) => { const t = TYPES[type]; return { id: uid("i"), type, x, z, rot, w: t.w, d: t.d, h: t.h, ...over }; };
  const n = room.length, sgn = polyArea(room) > 0 ? 1 : -1;
  const edges = room.map((a, i) => { const b = room[(i + 1) % n], L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { i, a, b, L, u, n: [-u[1] * sgn, u[0] * sgn], doors: p.room.openings.filter(q => q.wall === i && q.kind === "door").length }; });
  // natočenie, pri ktorom sa predmet (+z) pozerá do miestnosti
  const face = e => Math.atan2(e.n[0], e.n[1]);
  const bb = polyBounds(room), mid = [(bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2];

  // stoly z plánovača, ktoré ešte nemajú zamknuté miesto
  const taken = new Set(keep.map(i => i.ref).filter(Boolean)), refs = (planner?.ok ? planner.tables : []).filter(t => !taken.has(t.id));
  let headRef = o.head ? refs.find(t => HEAD.test(t.name)) : null, capacity = keep.filter(isTable).reduce((s, i) => s + seatsOf(i, planner), 0);
  const front = edges.slice().sort((a, b) => a.doors - b.doors || b.L - a.L)[0];
  let axis = Math.atan2(-edges.slice().sort((a, b) => b.L - a.L)[0].u[1], edges.slice().sort((a, b) => b.L - a.L)[0].u[0]);
  let headAt = null;
  if (o.head && !keep.some(i => i.type === "head")) {
    const seats = headRef ? headRef.seats : 8, w = Math.max(1.6, seats * 0.62);
    out: for (const e of [front, ...edges.filter(e => e !== front).sort((a, b) => a.doors - b.doors || b.L - a.L)]) for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3, 4, -4]) {
      const t = e.L / 2 + off, k = 0.45 + 0.55 + 0.35; const it = make("head", e.a[0] + e.u[0] * t + e.n[0] * k, e.a[1] + e.u[1] * t + e.n[1] * k, face(e), { w, seats: headRef ? null : seats, ...(headRef ? { ref: headRef.id } : {}) });
      if (ok(it, seats, { gap: p.settings.aisle, wall: 0.02 })) { put(it, seats); headAt = { it, e }; capacity += seats; break out; }
    }
    if (!headAt) { notes.push("Hlavný stôl sa k žiadnej stene nezmestil, treba ho pridať ručne."); headRef = null; }
  }
  // tanečný parket: pred hlavným stolom, inak v strede; zmenšuje sa, kým sa zmestí
  let danceIt = null;
  if (o.dance && !keep.some(i => i.type === "dance")) {
    const want = Math.max(3, Math.min(8, Math.round(Math.sqrt(o.guests * 0.27) * 2) / 2));
    out2: for (let s = want; s >= 2.5; s -= 0.5) for (const f of headAt ? [1.3, 1.8, 2.5, 3.2] : [0]) {
      const c = headAt ? [headAt.it.x + headAt.e.n[0] * (headAt.it.d / 2 + f + s / 2), headAt.it.z + headAt.e.n[1] * (headAt.it.d / 2 + f + s / 2)] : mid;
      const it = make("dance", c[0], c[1], axis, { w: s, d: s }); if (ok(it, 0, { gap: 0.6, wall: 0.3 })) { danceIt = put(it); break out2; }
    }
    if (!danceIt) notes.push("Na tanečný parket nezostalo súvislé miesto.");
  }
  // vybavenie pri stenách
  const along = (type, score) => {
    if (keep.some(i => i.type === type)) return;
    const t = TYPES[type]; let best = null;
    for (const e of edges) for (let s = t.w / 2 + 0.3; s <= e.L - t.w / 2 - 0.3; s += 0.25) {
      const k = t.d / 2 + (type === "bar" || type === "dj" ? 0.7 : 0.08), it = make(type, e.a[0] + e.u[0] * s + e.n[0] * k, e.a[1] + e.u[1] * s + e.n[1] * k, face(e));
      const sc = score([it.x, it.z], e); if ((!best || sc > best.sc) && ok(it, 0, { gap: Math.max(0.6, p.settings.aisle), wall: 0.02 })) best = { it, sc };
    }
    if (best) put(best.it); else notes.push(`${t.label} sa k stene nezmestil.`);
  };
  const H = headAt ? [headAt.it.x, headAt.it.z] : mid, D = danceIt ? [danceIt.x, danceIt.z] : mid;
  if (o.dj) along("dj", q => -dist(q, D));
  if (o.bar) along("bar", q => dist(q, H) * 0.6 - dist(q, D) * 0.2);
  if (o.buffet) along("buffet", q => dist(q, H));
  if (o.candy) along("candy", q => dist(q, H));
  // okrem stolov z plánovača pridať ďalšie, kým nie je dosť miest
  const list = refs.filter(t => t !== headRef).map(t => ({ ref: t.id, seats: t.seats }));
  capacity += list.reduce((s, t) => s + t.seats, 0);
  while (capacity < o.guests && list.length < 80) { list.push({ seats: o.seats }); capacity += o.seats; }
  if (list.length) {
    const big = Math.max(...list.map(t => t.seats)), rd = o.shape !== "rect", w = rd ? roundSize(big) : rectSize(big), d = rd ? w : 0.9;
    let best = null;
    const test = (x, z, rot) => { const it = { type: rd ? "round" : "rect", x, z, rot, w, d }; return ok(it, big, { gap: p.settings.aisle, dance: 0.5, wall: 0.1 }); };
    const span = Math.hypot(bb.x1 - bb.x0, bb.z1 - bb.z0) / 2 + 1, c0 = centroid(room);
    for (const turn of rd ? [0] : [0, Math.PI / 2]) {
      const rot = axis + turn, px = (rd ? w + 1.1 : w) + p.settings.aisle, pz = (rd ? w + 1.1 : d + 1.1) + p.settings.aisle;
      for (const hex of rd ? [0, 1] : [0]) { const rz = hex ? pz * Math.sqrt(3) / 2 : pz;
        for (let ox = 0; ox < 5; ox++) for (let oz = 0; oz < 5; oz++) {
          const spots = [];
          for (let j = -Math.ceil(span / rz); j <= span / rz; j++) for (let i = -Math.ceil(span / px); i <= span / px; i++) {
            const lx = (i + ox / 5 + (hex && j % 2 ? 0.5 : 0)) * px, lz = (j + oz / 5) * rz, [rx, r2] = rotPt(lx, lz, rot), x = c0[0] + rx, z = c0[1] + r2;
            if (pointInPoly([x, z], room) && test(x, z, rot)) spots.push([x, z]);
          }
          const use = Math.min(spots.length, list.length), cx = spots.reduce((s, q) => s + q[0], 0) / (spots.length || 1), cz = spots.reduce((s, q) => s + q[1], 0) / (spots.length || 1);
          const sc = use * 100 + Math.min(spots.length - use, 4) - dist([cx, cz], c0) - hex * 0.5; if (!best || sc > best.sc) best = { sc, spots, rot };
        }
      }
    }
    // keď pravidelná mriežka nestačí, zaplniť voľné miesta po 20 cm
    let spots = best.spots;
    if (spots.length < list.length) {
      const packed = []; const mk = (x, z, rot) => zoneShape({ type: rd ? "round" : "rect", x, z, rot, w, d }, big);
      const tryAll = base => { const got = base.slice(), Z = got.map(q => mk(q[0], q[1], q[2] ?? best.rot));
        for (const rot of rd ? [best.rot] : [best.rot, best.rot + Math.PI / 2]) for (let z = bb.z0; z <= bb.z1; z += 0.2) for (let x = bb.x0; x <= bb.x1; x += 0.2) { if (got.length >= list.length) return got; const s = mk(x, z, rot); if (test(x, z, rot) && Z.every(q => gap(q, s).d >= p.settings.aisle)) { got.push([x, z, rot]); Z.push(s); } } return got; };
      const a = tryAll(spots), b = tryAll(packed); spots = b.length > a.length ? b : a;
    }
    // najprv miesta pri parkete a hlavnom stole
    spots = spots.slice().sort((a, b) => dist(a, D) + dist(a, H) * 0.3 - dist(b, D) - dist(b, H) * 0.3).slice(0, list.length);
    // čitateľné číslovanie po radoch
    spots.sort((a, b) => { const A = rotPt(a[0], a[1], -best.rot), B = rotPt(b[0], b[1], -best.rot); return Math.abs(A[1] - B[1]) > 0.8 ? A[1] - B[1] : A[0] - B[0]; });
    list.forEach((t, i) => { const q = spots[i]; if (!q) return; const tw = rd ? roundSize(t.seats) : rectSize(t.seats); put(make(rd ? "round" : "rect", round(q[0]), round(q[1]), q[2] ?? best.rot, { w: tw, d: rd ? tw : 0.9, seats: t.ref ? null : t.seats, ...(t.ref ? { ref: t.ref } : {}) }), t.seats); });
    const miss = list.length - Math.min(spots.length, list.length);
    if (miss) notes.push(`Nezmestilo sa ${miss} z ${list.length} stolov pri uličkách ${Math.round(p.settings.aisle * 100)} cm. Skúste iný tvar stolov, užšie uličky alebo menší parket.`);
    capacity -= list.slice(spots.length).reduce((s, t) => s + t.seats, 0);
  }
  return { keep, items, notes, capacity, tables: [...keep, ...items].filter(isTable).length };
}
const round = v => Math.round(v * 100) / 100;
function centroid(poly) { let a = 0, x = 0, z = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; } return Math.abs(a) < 1e-6 ? poly[0].slice() : [x / (3 * a), z / (3 * a)]; }
