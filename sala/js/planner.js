/* Čítanie stavu existujúceho plánovača (len čítanie, nikdy doň nezapisuje).
   Pravidlá pre odpoveď a meno osoby sú rovnaké ako v js/app.js (effRsvp, personName, personFullName). */
export const PLANNER_KEY = "svadba-planovac-v1";
export const UNLOCK_KEY = "svadba-odomknute"; // js/lock.js

const num = v => { const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : 0; };
const effRsvp = (g, p) => p.rsvp || g.rsvp || "neodoslane";
const personName = (g, p, i) => p.name || (g.people.length === 1 ? g.name : `${p.kid ? "Dieťa" : "Dospelý"} ${g.people.slice(0, i + 1).filter(x => !!x.kid === !!p.kid).length}`);
const personFullName = (g, p, i) => (p.name || g.people.length === 1) ? personName(g, p, i) : `${g.name} – ${personName(g, p, i)}`;

const EMPTY = { tables: [], people: [], coming: [] };
export function parsePlanner(raw) {
  if (!raw) return { ok: false, reason: "V tomto prehliadači zatiaľ nie sú dáta plánovača.", ...EMPTY };
  let s; try { s = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return { ok: false, reason: "Dáta plánovača sa nedajú prečítať.", ...EMPTY }; }
  if (!s || typeof s !== "object" || !Array.isArray(s.guests)) return { ok: false, reason: "Dáta plánovača majú neznámy tvar.", ...EMPTY };
  // staré dáta prevádza js/app.js pri otvorení plánovača
  if (s.version !== 2 || !Array.isArray(s.seatTables)) return { ok: false, reason: "Dáta sú zo staršej verzie. Otvorte raz hlavný plánovač, prevedie ich.", ...EMPTY };
  const tables = s.seatTables.filter(t => t && typeof t.id === "string").map(t => ({ id: t.id, name: String(t.name || "Stôl"), seats: Math.max(1, Math.round(num(t.seats)) || 8) }));
  const ids = new Set(tables.map(t => t.id));
  const people = s.guests.flatMap(g => !g || !Array.isArray(g.people) ? [] : g.people.map((p, i) => {
    const r = effRsvp(g, p);
    return { key: `${g.id}:${p.id}`, name: String(personName(g, p, i) || "Hosť"), full: String(personFullName(g, p, i) || "Hosť"), inv: String(g.name || ""), invId: g.id, kid: !!p.kid, evening: !!g.evening, rsvp: r, coming: r !== "nepride", table: ids.has(p.seat) ? p.seat : "" };
  }));
  return { ok: true, tables, people, coming: people.filter(p => p.coming) };
}
/* Prečíta plánovač z prehliadača. Zamknuté zariadenie mená ani stoly neukáže (rovnako ako hlavná stránka). */
export function readPlanner() {
  let raw = null, open = null;
  try { raw = localStorage.getItem(PLANNER_KEY); open = localStorage.getItem(UNLOCK_KEY) || sessionStorage.getItem(UNLOCK_KEY); } catch (e) { return { ok: false, reason: "Prehliadač nepovolil prístup k uloženým dátam.", ...EMPTY }; }
  if (!raw) return parsePlanner(null);
  if (!open) return { ok: false, locked: true, reason: "Plánovač je na tomto zariadení zamknutý. Odomknite ho kódom a vráťte sa sem.", ...EMPTY };
  return parsePlanner(raw);
}
export const seatedAt = (planner, tableId) => planner.coming.filter(p => p.table === tableId);
export const unseated = planner => planner.coming.filter(p => !p.table);

/* Vymyslené dáta pre ukážku (sala.html?ukazka) a testy: 14 stolov, 100 hostí. */
export function demoState() {
  const F = ["Adam", "Barbora", "Cyril", "Dana", "Emil", "Filip", "Gabika", "Hana", "Igor", "Jana", "Karol", "Lenka", "Milan", "Nina", "Oto", "Petra", "Rado", "Soňa", "Tomáš", "Uršula", "Viktor", "Zuzana"];
  const L = ["Ukážkoví", "Vymyslení", "Skúšobní", "Príkladoví", "Vzoroví", "Testovací", "Cviční", "Fiktívni"];
  const names = ["Hlavný stôl", ...Array.from({ length: 13 }, (_, i) => `Stôl ${i + 1}`)];
  const seatTables = names.map((name, i) => ({ id: `demo-st${i}`, name, seats: 8 }));
  const guests = []; let n = 0, k = 0;
  while (n < 104) {
    const size = [2, 4, 2, 1, 3, 2, 5, 1][k % 8], people = [];
    for (let i = 0; i < size && n < 104; i++, n++) people.push({ id: `p${n}`, name: `${F[(n * 7 + k) % F.length]} ${n + 1}`, kid: i > 2, rsvp: n % 26 === 25 ? "nepride" : "", seat: n < 100 ? `demo-st${Math.floor(n / 7.5)}` : undefined });
    guests.push({ id: `g${k}`, name: `${L[k % L.length]} ${k + 1}`, rsvp: k % 3 ? "pride" : "pozvany", people }); k++;
  }
  return { version: 2, settings: {}, guests, seatTables };
}

/* Len pre stránku v Claude, kde plánovač nie je: zo súboru zálohy si uloží mená, účasť a stoly. Kontakty, ceny a ostatné zahodí. */
export function loadBackup(text) {
  let s; try { s = JSON.parse(text); } catch (e) { throw new Error("Súbor nie je záloha plánovača."); } if (parsePlanner(s).ok !== true) throw new Error(parsePlanner(s).reason);
  const o = { version: 2, guests: s.guests.filter(g => g && Array.isArray(g.people)).map(g => ({ id: g.id, name: g.name, rsvp: g.rsvp, evening: g.evening, people: g.people.map(p => ({ id: p.id, name: p.name, kid: p.kid, rsvp: p.rsvp, seat: p.seat })) })), seatTables: s.seatTables.map(t => ({ id: t.id, name: t.name, seats: t.seats })) };
  localStorage.setItem(PLANNER_KEY, JSON.stringify(o)); localStorage.setItem(UNLOCK_KEY, "1"); return parsePlanner(o).people.length;
}
