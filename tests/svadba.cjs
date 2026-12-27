/* Vymyslená svadba na testy stránky pre hostí: databáza, funkcia „hostia“ v Dene a pomocné volania. */
const T = require("./pomoc.cjs"), { admin, cfg, wait } = T;
const KL = { vstup: "vstup-test-kluc-0001", stena: "stena-test-kluc-0001", starejsi: "starejsi-test-kluc-1" };
const iso = (d, t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava", year: "numeric", month: "2-digit", day: "2-digit", ...(t ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(d).replace(" ", "T");
const DEN = 864e5;
async function stav() {
  const { demoState } = await import("../sala/js/planner.js"), { freshProject } = await import("../sala/js/project.js"), { autoLayout } = await import("../sala/js/autolayout.js"), { parsePlanner } = await import("../sala/js/planner.js"), { pack } = await import("../sala/js/spolocna.js").catch(() => ({ pack: p => { const { photo, photoOn, ...room } = p.room; return { app: p.app, v: 1, name: p.name, room, items: p.items, variants: p.variants, active: p.active, seating: p.seating, rules: [], templates: [] }; } }));
  const s = demoState(); s.guests.forEach((g, i) => { g.rsvpToken = `pozvanka-token-${String(i).padStart(4, "0")}`; g.phone = `+000 111 ${1000 + i}`; g.email = `tajny${i}@priklad.invalid`; g.note = `TAJNA-POZNAMKA-${i}`; g.gift = `TAJNY-DAR-${i}`; g.rsvpNote = `TAJNY-ODKAZ-${i}`; g.lodging = true; g.nights = 2; g.people.forEach((p, j) => { p.allergies = `TAJNA-ALERGIA-${i}-${j}`; p.menu = "vegan"; p.drinks = ["tvrdy"]; p.age = 77; }); });
  s.settings = { nameA: "Adam", nameB: "Eva", date: iso(new Date(Date.now() + 40 * DEN)), time: "14:00", ceremony: "Kostol vo Vymyslenej", venue: "Sála Skúška", budget: 98765, eveningTime: "20:00" };
  s.budget = [{ id: "b1", name: "TAJNY-ROZPOCET", actual: 5555 }]; s.timeline = [["08:00", "Príprava nevesty", "priprava"], ["14:00", "Obrad", "obrad"], ["16:30", "Svadobný obed", "hostina"], ["18:00", "Prvý tanec", "zabava"], ["20:30", "Večera", "hostina"], ["00:00", "Čepčenie", "tradicia"]].map(([time, title, kind], i) => ({ id: `h${i}`, time, end: "", title, kind, desc: "TAJNY-POPIS", who: "TAJNY-CLOVEK", place: "Sála" }));
  const p = freshProject(), pl = parsePlanner(s), r = autoLayout(p, pl, { guests: 100, seats: 8, shape: "round", head: true, dance: true, dj: true, bar: true, buffet: true, candy: true }); p.items = r.items;
  // stoly plánovača na miesta zo sály
  const free = p.items.filter(i => i.type === "round" || i.type === "head"); s.seatTables.forEach((t, i) => { const it = p.items.find(x => x.ref === t.id) || free.find(x => !x.ref); if (it) it.ref = t.id; }); return { main: s, sala: JSON.parse(JSON.stringify(pack(p))) };
}
/* všetky časti zapnuté, aby sa skúšali aj tie, ktoré sú štandardne vypnuté; VRECKO = nastavenie, s ktorým stránka naozaj príde */
const hostia = (x = {}) => ({ v: 2, skuska: false, odhalenie: "", kluce: KL, casti: { otazky: true, miesto: true, program: true, hra: true, vlna: true, qr: true }, ...x, foto: { pocet: 15, uloh: 5, ...x.foto } }), VRECKO = (x = {}) => ({ v: 2, skuska: false, odhalenie: "", kluce: KL, casti: { otazky: true }, ...x });
async function priprav(nast = {}) { await T.databaza(["schema", "unlock", "history", "storage", "hostia"]); await admin.storage.emptyBucket("svadba-tajne"); /* súbory po predošlom teste; len lokálna databáza */ const s = await stav(); await admin.from("planner").insert([{ id: "main", data: s.main }, { id: "sala", data: s.sala }, { id: "hostia", data: hostia(nast) }]); return s; }
let verzia = 1; const nastav = async (id, data) => { verzia++; const { error } = await admin.from("planner").upsert({ id, data, version: verzia }); if (error) throw error; };
/* funkcia presne v podobe, v akej sa nasadí */
async function funkcia(origin = "", meno = "hostia") {
  const port = 9100 + Math.floor(Math.random() * 500), DENO = process.env.DENO || T.path.join(T.DIR, "../deno/node_modules/.bin/deno"), d = T.spawn(DENO, ["run", "-A", "--no-lock", (meno === "hostia" && process.env.FUNKCIA) || T.path.join(T.ROOT, `supabase/functions/${meno}/index.ts`)], { env: { ...process.env, DENO_NO_UPDATE_CHECK: "1", DENO_SERVE_ADDRESS: `tcp:127.0.0.1:${port}`, SUPABASE_URL: cfg.API_URL, SUPABASE_SERVICE_ROLE_KEY: cfg.SERVICE_ROLE_KEY, HOSTIA_TEST_ORIGIN: origin }, stdio: ["ignore", "ignore", "pipe"] }); let log = ""; d.stderr.on("data", b => log += b);
  const url = `http://127.0.0.1:${port}`; for (let i = 0; i < 100; i++) { try { await fetch(url, { method: "OPTIONS" }); break; } catch (e) { await wait(200); } }
  const call = async (m, body = {}, o = {}) => { let init = { method: "POST", headers: { "x-forwarded-for": o.ip || "10.1.1.1", ...(o.auth ? { authorization: `Bearer ${o.auth}` } : {}) } }; if (o.subor) { const f = new FormData(); f.set("json", JSON.stringify({ m, ...body })); f.set("subor", new Blob([o.subor])); if (o.nahlad) f.set("nahlad", new Blob([o.nahlad])); init.body = f; } else { init.headers["content-type"] = "application/json"; init.body = JSON.stringify({ m, ...body }); } const r = await fetch(url, init); return { status: r.status, ...await r.json() }; };
  return { url, call, log: () => log, stop: () => d.kill() };
}
const JPG = (n = 3000, z = 1) => { const b = new Uint8Array(n).fill(z); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
module.exports = { ...T, KL, DEN, iso, stav, hostia, VRECKO, priprav, nastav, funkcia, JPG };
