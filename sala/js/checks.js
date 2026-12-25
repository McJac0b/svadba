/* Kontrola rozloženia: prekrytia, dvere, uličky, prekážky zo skenu. Je to pomôcka pri plánovaní, nie posúdenie predpisov. */
import { TYPES, bodyShape, zoneShape, labelOf, isTable } from "./catalog.js";
import { gap, rect, roomSlack, nearestWall, centerOf } from "./geom.js";
import { seatsOf, openingPos } from "./project.js";
import { gridHits } from "./scanmath.js";

const cm = d => `${Math.round(d * 100)} cm`;
const onFloor = it => !TYPES[it.type].hang && !(it.y > 0.3);
export const doorZone = (room, o, depth) => { const q = openingPos(room, o); return rect(q.x + q.nx * depth / 2, q.z + q.nz * depth / 2, o.w, depth, Math.atan2(-q.uz, q.ux)); };

/* items = všetky predmety (nábytok + výzdoba aktívneho variantu) */
export function runChecks(p, items, planner, grid = null) {
  const out = [], push = (sev, kind, its, msg, at) => out.push({ id: `${kind}:${its.map(i => i.id).join("+")}`, sev, kind, items: its.map(i => i.id), msg, at });
  const nm = it => it.ref && planner?.tables.find(x => x.id === it.ref)?.name || labelOf(it);
  const L = items.filter(onFloor).map(it => { const seats = isTable(it) ? seatsOf(it, planner) : 0; return { it, t: TYPES[it.type], deco: TYPES[it.type].group === "deko", chairs: seats > 0, body: bodyShape(it), zone: zoneShape(it, seats), name: nm(it) }; });
  const min = p.settings.aisle;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    let a = L[i], b = L[j]; const at = g => [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2];
    if (a.deco && b.deco || a.it.type === "drape" || b.it.type === "drape") continue;
    const g = gap(a.body, b.body);
    if (g.d > min + 2.5) continue;
    if (a.t.flat && a.deco || b.t.flat && b.deco) continue; // koberec a lupienky môžu ležať kdekoľvek
    if (a.t.flat || b.t.flat) {
      if (a.t.flat && b.t.flat ? g.d < -0.02 : false) push("err", "overlap", [a.it, b.it], `${a.name} a ${b.name} sa prekrývajú.`, at(g));
      else if (a.t.flat !== b.t.flat) { const o = a.t.flat ? b : a, f = a.t.flat ? a : b, z = gap(f.body, o.zone); if (!o.deco && z.d < -0.05) push("warn", "dance", [o.it, f.it], `${o.name} zasahuje na ${f.name.toLowerCase()}.`, at(z)); }
      continue;
    }
    if (a.t.platform || b.t.platform) {
      const s = a.t.platform ? a : b, o = a.t.platform ? b : a;
      if (g.d < -0.02 && !o.deco) { if (roomSlack(o.body, s.body.pts) < -0.02) push("err", "overlap", [o.it, s.it], `${o.name} stojí len čiastočne na: ${s.name}.`, at(g)); continue; }
    }
    if (a.deco || b.deco) { if (g.d < -0.05 && !(a.it.g && a.it.g === b.it.g)) push("warn", "deco", [a.it, b.it], `${a.name} a ${b.name} sa prekrývajú.`, at(g)); continue; }
    if (g.d < -0.02) { push("err", "overlap", [a.it, b.it], `${a.name} a ${b.name} sa prekrývajú o ${cm(-g.d)}.`, at(g)); continue; }
    if (a.it.g && a.it.g === b.it.g) continue; // zostava, ktorú si používateľ poskladal zámerne
    const z = gap(a.zone, b.zone);
    if (z.d < -0.02) {
      const ca = a.chairs && gap(a.zone, b.body).d < -0.02, cb = b.chairs && gap(b.zone, a.body).d < -0.02;
      if (ca || cb) push("err", "chairs", [a.it, b.it], `Stoličky pri ${ca ? a.name : b.name} narážajú do: ${ca ? b.name : a.name}.`, at(z));
      else push("warn", "chairs", [a.it, b.it], `${a.name} a ${b.name}: obsadené stoličky si prekážajú.`, at(z));
      continue;
    }
    if (g.d < 0.06) continue; // spojené stoly
    if (!a.chairs && !b.chairs && z.d < 0.2) continue; // vybavenie vedľa seba
    if (z.d < min - 0.005) push("warn", "aisle", [a.it, b.it], `Ulička ${a.name} – ${b.name} má ${cm(z.d)}, nastavené minimum je ${cm(min)}.`, at(z));
  }
  const room = p.room.corners;
  for (const o of L) {
    if (o.it.type === "drape" || o.it.type === "wall" || o.t.wall || o.t.flat && o.deco) continue;
    const s = roomSlack(o.body, room), c = centerOf(o.body);
    if (s < -0.03 && !(o.t.full && s > -0.6)) { push("err", "outside", [o.it], `${o.name} je mimo miestnosti alebo v stene.`, c); continue; }
    if (o.chairs && roomSlack(o.zone, room) < -0.03) push("warn", "wall", [o.it], `${o.name}: obsadené stoličky narážajú do steny.`, c);
    if (grid && p.settings.scanObstacles && !o.t.flat && !o.deco && gridHits(o.body, grid) > 2) push("warn", "scan", [o.it], `${o.name} stojí na mieste, kde je v skene prekážka.`, c);
  }
  p.room.openings.filter(d => d.kind === "door").forEach((d, i) => {
    const z = doorZone(p.room, d, p.settings.door), block = L.filter(o => !o.t.flat && !(o.t.gate && o.it.w - 0.4 >= d.w) && gap(o.zone, z).d < -0.02);
    if (block.length) push("err", "door", block.map(o => o.it), `Dvere ${i + 1}: priestor ${cm(p.settings.door)} pred nimi zaberá ${block.map(o => o.name).join(", ")}.`, centerOf(z));
  });
  for (const it of p.items) {
    if (!it.ref || !planner?.ok) continue;
    const t = planner.tables.find(x => x.id === it.ref);
    if (!t) { push("warn", "ref", [it], `${labelOf(it)}: tento stôl už v plánovači nie je.`, [it.x, it.z]); continue; }
    const n = planner.coming.filter(x => x.table === it.ref).length, s = seatsOf(it, planner);
    if (n > s) push("warn", "full", [it], `${t.name}: sedí tu ${n} hostí, ale stoličiek je len ${s}.`, [it.x, it.z]);
  }
  const rank = { err: 0, warn: 1 };
  return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
}
/* vzdialenosti vybraného predmetu: najbližší susedia a steny → [{ d, a, b, kind }] */
export function distancesFor(p, items, it) {
  if (!onFloor(it)) return [];
  const me = bodyShape(it), out = [];
  items.filter(o => o.id !== it.id && onFloor(o) && !TYPES[o.type].flat && !(TYPES[o.type].platform && gap(me, bodyShape(o)).d < 0)).map(o => ({ ...gap(me, bodyShape(o)), kind: "item", id: o.id })).filter(g => g.d > 0.01 && g.d < 6).sort((a, b) => a.d - b.d).slice(0, 3).forEach(g => out.push(g));
  // steny: najbližšia a jedna na ňu približne kolmá
  const n = p.room.corners.length, dir = i => { const a = p.room.corners[i], b = p.room.corners[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const walls = p.room.corners.map((_, i) => nearestWall(me, [p.room.corners[i], p.room.corners[(i + 1) % n]])).map((g, i) => ({ ...g, i })).sort((a, b) => a.d - b.d);
  if (walls[0]) { const u = dir(walls[0].i), w2 = walls.find(w => { const v = dir(w.i); return Math.abs(u[0] * v[0] + u[1] * v[1]) < 0.5; }); [walls[0], w2].filter(w => w && w.d > 0.01).forEach(w => out.push({ d: w.d, a: w.a, b: w.b, kind: "wall" })); }
  return out;
}
