/* Presné miesta pri stole a pravidlá „pri sebe / nie pri sebe“. Stôl hosťa (p.seat) určuje plánovač, tu je len poradie. */
import { seatsOf } from "./project.js";
import { chairLayout } from "./catalog.js";
import { seatedAt } from "./planner.js";

/* → Map(id predmetu → { seats:[osoba|null], over:[osoby bez stoličky] }) */
export function assignSeats(p, planner) {
  const out = new Map();
  for (const it of p.items) {
    if (!it.ref) continue;
    const n = seatsOf(it, planner), seats = Array(n).fill(null), rest = [];
    for (const person of seatedAt(planner, it.ref)) {
      const s = p.seating[person.key];
      if (s && s.t === it.ref && s.i < n && !seats[s.i]) seats[s.i] = person; else rest.push(person);
    }
    const over = []; for (const person of rest) { const i = seats.indexOf(null); if (i < 0) over.push(person); else seats[i] = person; }
    out.set(it.id, { seats, over });
  }
  return out;
}
/* presunie osobu na miesto i; kto tam sedel, prejde na jej pôvodné miesto */
export function moveSeat(p, planner, it, from, to) {
  const { seats } = assignSeats(p, planner).get(it.id); [seats[from], seats[to]] = [seats[to], seats[from]];
  seats.forEach((person, i) => { if (person) p.seating[person.key] = { t: it.ref, i }; });
}
export function neighbours(it, n, i, j) {
  if (it.type === "round" || it.type === "oval" || it.type === "cocktail") return n > 1 && ((i - j + n) % n === 1 || (j - i + n) % n === 1);
  const L = chairLayout(it, n), d = Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z);
  const pitch = L[i].rot === L[j].rot ? Math.min(...L.filter((c, k) => k !== i && c.rot === L[i].rot).map(c => Math.hypot(c.x - L[i].x, c.z - L[i].z))) * 1.1 : 0.95;
  return d <= pitch;
}
export function checkRules(p, planner) {
  const at = assignSeats(p, planner), who = new Map(planner.people.map(x => [x.key, x]));
  const placeOf = key => { for (const [id, a] of at) { const i = a.seats.findIndex(x => x?.key === key); if (i >= 0) return { id, i, n: a.seats.length }; } return null; };
  return p.rules.map(r => {
    const a = who.get(r.a), b = who.get(r.b);
    if (!a || !b) return { rule: r, a, b, state: "gone", msg: "Hosť už v plánovači nie je." };
    if (!a.coming || !b.coming) return { rule: r, a, b, state: "gone", msg: `${(!a.coming ? a : b).full} nepríde.` };
    if (!a.table || !b.table) return { rule: r, a, b, state: "wait", msg: `${(!a.table ? a : b).full} zatiaľ nemá stôl.` };
    const same = a.table === b.table;
    if (r.scope === "table" || !same) {
      const ok = r.want === "together" ? same : !same;
      return { rule: r, a, b, state: ok ? "ok" : "bad", msg: ok ? "V poriadku." : same ? "Sedia pri tom istom stole." : "Nesedia pri jednom stole." };
    }
    const pa = placeOf(r.a), pb = placeOf(r.b);
    if (!pa || !pb) return { rule: r, a, b, state: "wait", msg: "Stôl ešte nie je rozmiestnený v sále alebo pri ňom chýba stolička." };
    const next = neighbours(p.items.find(i => i.id === pa.id), pa.n, pa.i, pb.i), ok = r.want === "together" ? next : !next;
    return { rule: r, a, b, state: ok ? "ok" : "bad", msg: ok ? "V poriadku." : next ? "Sedia hneď vedľa seba." : "Sú pri jednom stole, ale nie vedľa seba." };
  });
}
