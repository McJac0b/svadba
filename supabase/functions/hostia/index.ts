// Svadba pre hostí (Supabase Edge Function „hostia“). Vygenerované: node tools/hostia-funkcia.mjs. Neupravujte ručne.
// Nasadenie: Edge Functions → Deploy a new function → Via Editor, názov „hostia“, vložiť celý tento súbor, Verify JWT vypnuté.
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodá Supabase sám.
// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

/* Svadba pre hostí: pravidlá. Tento súbor beží na serveri (tools/hostia-funkcia.mjs ho vloží do supabase/functions/hostia/index.ts)
   aj v ukážke hostia.html?ukazka, kde server nahrádza js/hostia/ukazka.js. Čo hosť smie dostať, sa rozhoduje iba tu. */

const ULOHY = ["Odfoť niekoho, kto plače od smiechu.", "Odfoť najelegantnejšie topánky na parkete.", "Odfoť pár, ktorý je spolu dlhšie než mladomanželia. Oveľa dlhšie.", "Odfoť niekoho, kto si myslí, že ho nikto nevidí tancovať.", "Odfoť tri generácie na jednom zábere.", "Odfoť najlepší svadobný účes večera.", "Odfoť prípitok presne vo chvíli, keď si štrngnete.", "Odfoť človeka, ktorého si dnes videl prvýkrát.", "Odfoť ruky, ktoré rozprávajú celý príbeh.", "Odfoť najväčší kúsok torty na jednom tanieri.", "Odfoť niekoho pri veľmi vážnom rozhovore o ničom.", "Odfoť mladomanželov tak, aby o tom nevedeli.", "Odfoť svoj stôl z pohľadu solničky.", "Odfoť niekoho, kto práve spieva z plných pľúc.", "Odfoť detail, ktorý si dnes všimol len ty.", "Odfoť najlepšie skrytého hosťa.", "Odfoť objatie, ktoré trvá aspoň tri sekundy.", "Odfoť prázdny tanier a jeho hrdého majiteľa.", "Odfoť dvoch ľudí s rovnakou farbou oblečenia.", "Odfoť odraz: v okne, lyžičke alebo pohári.", "Odfoť niekoho, ako učí druhého tancovať.", "Odfoť kravatu tam, kde kravata nemá čo robiť.", "Odfoť najmladšieho hosťa v plnom nasadení.", "Odfoť človeka, ktorý je tu dnes určite najviac hladný.", "Odfoť, ako vyzerá láska. Bez mladomanželov."].map((t, i) => ({ id: `u${i + 1}`, t }));
const OTAZKY = [["Kde sme sa prvýkrát stretli?", ["Na oslave u kamarátov", "V škole", "Vo vlaku", "V práci"], 0], ["Kto prvý povedal „ľúbim ťa“?", ["Ona", "On", "Obaja naraz", "Dodnes sa o tom hádame"], 3], ["Čo varíme najčastejšie?", ["Cestoviny", "Rezne", "Rizoto", "Objednávame"], 0], ["Kto z nás vždy hľadá kľúče?", ["Ona", "On", "Obaja, ale každý iné", "Kľúče hľadajú nás"], 1], ["Kam sme išli na prvú spoločnú dovolenku?", ["Do Tatier", "K moru", "Do Prahy", "K babke"], 0], ["Čo vie ona lepšie než on?", ["Parkovať", "Priznať chybu", "Vstávať", "Všetko uvedené"], 3], ["Aký film sme spolu nikdy nedopozerali?", ["Pána prsteňov", "Titanic", "Perinbabu", "Zaspíme pri každom"], 3], ["Kto z nás viac chrápe?", ["On", "Ona", "Obaja tvrdia, že nikto", "Sused"], 2], ["Čo by sme zachránili z horiaceho bytu ako prvé?", ["Kávovar", "Fotky", "Počítač", "Jeden druhého"], 3], ["Ako prebehla žiadosť o ruku?", ["Na kopci, v daždi", "V reštaurácii", "Doma v teplákoch", "Písomne a s prílohou"], 0]].map(([q, a, ok], i) => ({ id: `q${i + 1}`, q, a, ok }));
/* časti, ktoré majú hostia k dispozícii. Zmyslom je mať mobil vo vrecku, preto je všetko, čo ho na svadbe vyťahuje, vypnuté.
   otazky = otázky o nás na doma (zapnú sa, keď už nie sú vzorové), hra = hra stolov v mobiloch, qr = spoločný QR kód do sály */
const CASTI = { otazky: false, miesto: false, program: false, hra: false, vlna: false, qr: false };
const PREDVOLENE = { v: 2, skuska: false, odhalenie: "", casti: CASTI, kluce: { vstup: "", stena: "", starejsi: "" }, foto: { pocet: 5, uloh: 1, ulohy: ULOHY }, kviz: OTAZKY, pozvanie: "",
  info: { menu: "", odvoz: "", ubytovanie: "", wifi: "" }, program: { skryte: [] }, pesnicky: 3 };

/* ---------- pomocné ---------- */
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v : [], str = (v, n = 200) => String(v ?? "").trim().slice(0, n), int = (v, d, a, b) => { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== "" && v != null ? Math.min(b, Math.max(a, n)) : d; };
const KEY = /^[A-Za-z0-9_-]{16,64}$/, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nahodny = (n = 18) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
/* malé stále číslo z textu; rovnaký hosť dostane vždy rovnaké úlohy */
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h ^ h >>> 16) >>> 0; };
const ulohyPre = (cfg, osoba) => cfg.foto.ulohy.map(u => [hash(`${osoba}|${u.id}`), u]).sort((a, b) => a[0] - b[0]).slice(0, cfg.foto.uloh).map(x => x[1]);

function cleanConfig(c) {
  c = obj(c); const f = obj(c.foto), k = obj(c.kluce), i = obj(c.info), ids = new Set(), id = (v, p) => { let x = typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : ""; while (!x || ids.has(x)) x = p + nahodny(6); ids.add(x); return x; };
  const kv = Array.isArray(c.kviz) ? c.kviz : OTAZKY, s = obj(c.casti), stare = c.v !== 2; // staršie nastavenie malo 15 záberov a 5 úloh
  return { v: 2, skuska: c.skuska === true, casti: Object.fromEntries(Object.keys(CASTI).map(x => [x, s[x] === true])), pozvanie: str(c.pozvanie, 600), odhalenie: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(c.odhalenie) ? c.odhalenie : "", kluce: Object.fromEntries(["vstup", "stena", "starejsi"].map(x => [x, KEY.test(k[x]) ? k[x] : ""])),
    foto: { pocet: stare && f.pocet === 15 ? 5 : int(f.pocet, 5, 1, 100), uloh: stare && f.uloh === 5 ? 1 : int(f.uloh, 1, 0, 25), ulohy: (Array.isArray(f.ulohy) ? f.ulohy : ULOHY).map(u => ({ id: id(obj(u).id, "u"), t: str(obj(u).t, 160) })).filter(u => u.t).slice(0, 100) },
    kviz: kv.map(q => ({ id: id(obj(q).id, "q"), q: str(obj(q).q, 200), a: [0, 1, 2, 3].map(n => str(arr(obj(q).a)[n], 100)), ok: int(obj(q).ok, 0, 0, 3) })).filter(q => q.q && q.a.every(Boolean)).slice(0, 30),
    info: { menu: str(i.menu, 3000), odvoz: str(i.odvoz, 2000), ubytovanie: str(i.ubytovanie, 2000), wifi: str(i.wifi, 200) }, program: { skryte: arr(obj(c.program).skryte).filter(x => typeof x === "string").slice(0, 200) }, pesnicky: int(c.pesnicky, 3, 0, 20) };
}

/* ---------- hostia z plánovača (rovnaké pravidlá mien a účasti ako js/app.js) ---------- */
const TYPY_MIEST = { round: 8, rect: 8, head: 8, oval: 8, square: 8, cocktail: 0, kids: 6 };
function ludia(main) {
  const s = obj(main), stoly = arr(s.seatTables).filter(t => t && typeof t.id === "string").map(t => ({ id: t.id, nazov: str(t.name || "Stôl", 60), miest: int(t.seats, 8, 1, 60) })), ids = new Set(stoly.map(t => t.id)), out = [];
  for (const g of arr(s.guests)) { if (!g || !Array.isArray(g.people)) continue; let d = 0, k = 0;
    g.people.forEach(p => { const n = p.kid ? ++k : ++d; if ((p.rsvp || g.rsvp || "neodoslane") === "nepride") return; const sam = g.people.length === 1, meno = str(p.name, 60) || (sam ? str(g.name, 60) : "") || `${str(g.name, 40)} – ${p.kid ? "dieťa" : "hosť"} ${n}`; out.push({ id: `${g.id}:${p.id}`, meno, pozvanka: str(g.name, 60), inv: g.id, vecer: !!g.evening, stol: ids.has(p.seat) ? p.seat : "", hladaj: norm(`${p.name || ""} ${g.name || ""}`).split(" ") }); }); }
  return { stoly, osoby: out };
}
/* meno vo výsledkoch hľadania: pri jednoslovnom mene pomôže názov pozvánky */
const menoH = o => o.meno.includes(" ") || !o.pozvanka || o.pozvanka === o.meno ? o.meno : `${o.meno} (${o.pozvanka})`;
/* od 3 písmen; každé slovo musí byť začiatkom mena. Pri priveľa zhodách sa nevráti nikto, treba spresniť. */
function hladaj(osoby, q, max = 5) { const w = norm(q).split(" ").filter(Boolean); if (w.join("").length < 3) return { malo: true, osoby: [] }; const L = osoby.filter(o => w.every(x => o.hladaj.some(h => h.startsWith(x)))); return L.length > max ? { vela: true, osoby: [] } : { osoby: L }; }

/* ---------- plán sály ---------- */
const N = (v, d, a = -500, b = 500) => typeof v === "number" && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, r2 = v => Math.round(v * 100) / 100, COL = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
/* kým nie je zdieľaná 3D sála: stoly v radoch, aby mapa aj tak pomohla */
function nahradnyPlan(stoly) {
  const n = Math.max(1, stoly.length), c = Math.ceil(Math.sqrt(n * 1.5)), rows = Math.ceil(n / c), W = Math.max(10, c * 3.6 + 2.4), D = Math.max(9, rows * 3.6 + 4.4), x = W / 2, z = D / 2;
  return { orientacny: true, room: { height: 3.6, corners: [[-x, -z], [x, -z], [x, z], [-x, z]], wall: "#f3ece4", floor: "wood", openings: [{ kind: "door", wall: 2, at: W / 2, w: 1.8, h: 2.2, y: 0 }, ...[0.2, 0.4, 0.6, 0.8].map(k => ({ kind: "window", wall: 0, at: W * k, w: 1.5, h: 1.8, y: 0.9 }))] },
    items: stoly.map((t, i) => { const r = Math.floor(i / c), m = Math.min(c, n - r * c), d = Math.min(2.4, Math.max(1.5, t.miest * 0.2)); return { type: "round", ref: t.id, x: r2((i % c - (m - 1) / 2) * 3.6), z: r2(-z + 2.2 + r * 3.6), rot: 0, w: d, d, h: 0.75, seats: t.miest }; }), farby: {} };
}
function planSaly(sala, stoly) {
  const s = obj(sala), R = obj(s.room), C = arr(R.corners).filter(p => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === "number")); if (C.length < 3 || !arr(s.items).some(i => i?.ref && stoly.some(t => t.id === i.ref))) return nahradnyPlan(stoly);
  const v = arr(s.variants).find(x => x?.id === s.active) || obj(arr(s.variants)[0]), pal = obj(v.palette), miest = new Map(stoly.map(t => [t.id, t]));
  const item = i => ({ type: str(i.type, 20), x: r2(N(i.x, 0)), z: r2(N(i.z, 0)), rot: r2(N(i.rot, 0)), w: r2(N(i.w, 1, 0, 100)), d: r2(N(i.d, 1, 0, 100)), h: r2(N(i.h, 0.8, 0, 12)), ...(miest.has(i.ref) ? { ref: i.ref } : {}), ...(i.seats != null || miest.has(i.ref) || i.type in TYPY_MIEST ? { seats: int(i.seats ?? miest.get(i.ref)?.miest ?? TYPY_MIEST[i.type], 0, 0, 40) } : {}), ...(i.ends ? { ends: true } : {}) });
  return { orientacny: false, room: { height: N(R.height, 3.6, 2, 20), corners: C.slice(0, 60).map(p => p.map(q => r2(N(q, 0)))), wall: COL(R.wall, "#f3ece4"), floor: str(R.floor, 12), open: R.open === true, openings: arr(R.openings).slice(0, 60).map(o => ({ kind: o.kind === "window" ? "window" : "door", wall: int(o.wall, 0, 0, C.length - 1), at: r2(N(o.at, 1)), w: r2(N(o.w, 1)), h: r2(N(o.h, 2)), y: r2(N(o.y, 0)) })) },
    items: arr(s.items).slice(0, 300).map(item), farby: Object.fromEntries(["cloth", "napkin", "chair", "flower1", "flower2", "green", "accent"].map(k => [k, COL(pal[k], "")]).filter(x => x[1])) };
}
/* miesta pri stole v rovnakom poradí ako sala/js/seating.js; mená len od tohto stola */
function miesto(data, me) {
  const { stoly, osoby } = data.ludia, plan = data.plan, t = stoly.find(x => x.id === me.stol); if (!t) return { plan, stol: null };
  const it = plan.items.find(i => i.ref === t.id), n = it?.seats ?? t.miest, seating = obj(obj(data.sala).seating), seats = Array(n).fill(null), rest = [];
  for (const o of osoby.filter(o => o.stol === t.id)) { const s = seating[o.id]; if (s && s.t === t.id && Number.isInteger(s.i) && s.i >= 0 && s.i < n && !seats[s.i]) seats[s.i] = o; else rest.push(o); }
  for (const o of rest) { const i = seats.indexOf(null); if (i < 0) seats.push(o); else seats[i] = o; }
  return { plan, stol: { id: t.id, nazov: t.nazov, vMape: !!it }, ja: seats.indexOf(me) < n ? seats.indexOf(me) : -1, spolu: seats.map((o, i) => o && { i: i < n ? i : -1, m: o.meno, ...(o === me ? { ja: true } : {}) }).filter(Boolean) };
}
const cas = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m) return 99999; const v = m[1] * 60 + +m[2]; return v < 300 ? v + 1440 : v; };
/* program bez poznámok a mien zodpovedných; prípravy pred obradom sú interné */
function program(main, cfg, vecer) {
  const L = arr(obj(main).timeline).filter(h => h && h.title).sort((a, b) => cas(a.time) - cas(b.time)), o = L.findIndex(h => h.kind === "obrad"), od = vecer ? cas(obj(obj(main).settings).eveningTime) : -1, S = new Set(cfg.program.skryte);
  return L.filter((h, i) => !S.has(h.id) && h.kind !== "priprava" && i >= o && (!vecer || od === 99999 || cas(h.time) >= od || cas(h.end) !== 99999 && cas(h.end) > od)).map(h => ({ od: str(h.time, 5), do: str(h.end, 5), t: str(h.title, 80), kde: str(h.place, 80), druh: str(h.kind, 12) || "ine" }));
}

/* ---------- kvíz ---------- */
const kvizStart = (kolo = 1) => ({ kolo, faza: "pred", i: -1, id: null });
function kvizVerejny(k, cfg, x = {}) {
  k = { ...kvizStart(), ...obj(k) }; const q = k.i >= 0 && ["bezi", "vyhodnotene"].includes(k.faza) ? k.otazka : null;
  return { kolo: k.kolo, faza: k.faza, i: k.i, n: cfg.kviz.length, hlasov: x.hlasov || 0, volba: x.volba ?? null, poradie: arr(x.poradie).map(p => ({ ...p, stol: x.nazvy?.get(p.stol) || "Stôl" })), ...(q ? { id: k.id, q: q.q, a: q.a, ...(k.faza === "vyhodnotene" ? { ok: q.ok } : {}) } : {}) };
}
function kvizKrok(k, akcia, cfg) {
  k = { ...kvizStart(), ...obj(k) };
  if (akcia === "dalsia") { if (k.faza === "bezi") return null; const i = k.i + 1, q = cfg.kviz[i]; return q ? { kolo: k.kolo, faza: "bezi", i, id: q.id, otazka: q } : { ...k, faza: "koniec", id: null, otazka: null }; }
  if (akcia === "vyhodnot") return k.faza === "bezi" ? { ...k, faza: "vyhodnotene" } : null;
  if (akcia === "znova") return kvizStart(k.kolo + 1);
  return null;
}

/* ---------- Čo povedali hostia: tipy z domu, na svadbe ich ukazuje iba stena ---------- */
const HADAJ = ["otazka", "tipy", "pravda"];
/* tipy = { osoba: { otázka: voľba } } z databázy; ráta sa len s ľuďmi, ktorí prídu */
function hadajVerejny(h, cfg, L, tipy, nazvy) {
  h = obj(h); const n = cfg.kviz.length, T = L.osoby.filter(o => tipy[o.id] && Object.keys(tipy[o.id]).length), z = { faza: h.faza || "", i: h.i ?? -1, n, samo: h.samo === true, tipovalo: T.length }, q = HADAJ.includes(h.faza) ? cfg.kviz[h.i] : null;
  if (q) { const p = [0, 0, 0, 0]; if (h.faza !== "otazka") for (const o of T) { const v = tipy[o.id][q.id]; if (p[v] !== undefined) p[v]++; } const spolu = p.reduce((a, b) => a + b, 0); return { ...z, q: q.q, a: q.a, ...(h.faza !== "otazka" ? { p, spolu } : {}), ...(h.faza === "pravda" ? { ok: q.ok } : {}) }; }
  if (h.faza !== "koniec") return z;
  const B = T.map(o => ({ o, b: cfg.kviz.filter(q => tipy[o.id][q.id] === q.ok).length })).sort((a, b) => b.b - a.b || (a.o.meno < b.o.meno ? -1 : 1)), S = new Map(); for (const { o, b } of B) if (o.stol) { const s = S.get(o.stol) || { b: 0, l: 0 }; s.b += b; s.l++; S.set(o.stol, s); }
  /* tí, čo nás poznajú najlepšie; pri rovnosti sú na tom istom mieste, najviac šiesti */
  const znalci = []; for (const x of B) { const m = znalci.length && znalci.at(-1).b === x.b ? znalci.at(-1).m : (znalci.at(-1)?.m || 0) + 1; if (m > 3 || !x.b || znalci.length >= 6) break; znalci.push({ meno: x.o.meno, stol: nazvy.get(x.o.stol) || "", b: x.b, m }); }
  const dalsi = znalci.length ? B.filter(x => x.b === znalci.at(-1).b).length - znalci.filter(x => x.b === znalci.at(-1).b).length : 0; // rovnako dobrí, ktorí sa nezmestili
  const stoly = [...S].filter(([, s]) => s.l > 1).map(([id, s]) => ({ stol: nazvy.get(id) || "Stôl", p: Math.round(s.b / s.l / n * 100), l: s.l })).sort((a, b) => b.p - a.p || b.l - a.l); return { ...z, znalci, dalsi, stoly: stoly.length > 1 ? stoly.slice(0, 6) : [] };
}
/* jedno tlačidlo dopredu, jedno dozadu; null = nič sa nemení */
function hadajKrok(h, akcia, cfg) {
  h = obj(h); const n = cfg.kviz.length, samo = akcia === "samo" ? h.samo !== true : h.samo === true, s = samo ? { samo } : {}; if (akcia === "samo" && HADAJ.includes(h.faza)) return { faza: h.faza, i: h.i, ...s }; if (akcia === "samo") akcia = h.faza ? "koniec" : "dalej"; const k = !h.faza ? 0 : h.faza === "koniec" ? n * 3 + 1 : h.i * 3 + HADAJ.indexOf(h.faza) + 1, m = akcia === "dalej" ? k + 1 : akcia === "spat" ? k - 1 : akcia === "koniec" ? 0 : -1;
  return m < 0 || !n ? null : m === 0 || m > n * 3 + 1 ? {} : m === n * 3 + 1 ? { faza: "koniec", i: n } : { faza: HADAJ[(m - 1) % 3], i: Math.floor((m - 1) / 3), ...s };
}

/* ---------- požiadavky ---------- */
const E = (status, chyba, x = {}) => ({ status, body: { chyba, ...x } }), OK = body => ({ status: 200, body }), ms = t => t ? Date.parse(t) : null;
const TYP = { "image/jpeg": "jpg", "image/webp": "webp", "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3" };
/* skutočný obsah súboru podľa prvých bajtov, nie podľa toho, čo tvrdí odosielateľ */
function druhSuboru(b) { const t = (i, s) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0)); if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg"; if (t(0, "RIFF") && t(8, "WEBP")) return "image/webp"; if (t(4, "ftyp")) return "audio/mp4"; if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm"; if (t(0, "OggS")) return "audio/ogg"; if (t(0, "ID3") || b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "audio/mpeg"; return ""; }
const LIMITY = { foto: 1500000, nahlad: 120000, hlas: 2500000, text: 2000, odkazov: 10, hlasSekund: 90 };

function vytvorApi(db) {
  let cache = null;
  async function data(v) { const key = JSON.stringify(v || {}); if (cache?.key !== key) { const r = await db.planner(), cfg = cleanConfig(r.hostia), L = ludia(r.main); cache = { key, main: obj(r.main), sala: r.sala, cfg, ludia: L, plan: planSaly(r.sala, L.stoly), byId: new Map(L.osoby.map(o => [o.id, o])), nazvy: new Map(L.stoly.map(t => [t.id, t.nazov])) }; } return cache; }
  const par = d => { const s = obj(d.main.settings); return { a: str(s.nameA || "Ženích", 40), b: str(s.nameB || "Nevesta", 40), datum: str(s.date, 10), cas: str(s.time, 5), obrad: str(s.ceremony, 100), sala: str(s.venue, 100) }; };
  const casy = k => { const c = k.casy; return { teraz: ms(c.teraz), svadba: ms(c.svadba), odhalenie: ms(c.odhalenie), kontrola: ms(c.kontrola), vyrocie: ms(c.vyrocie), skuska: !!c.skuska }; };
  const odhalene = c => !!c.odhalenie && c.teraz >= c.odhalenie;
  /* fotí sa od začiatku svadobného dňa do odhalenia; skôr len v skúšobnom režime. Oneskorené zábery sa prijmú ešte týždeň. */
  const fotoFaza = c => !c.svadba && !c.skuska ? "pred" : odhalene(c) ? "po" : c.skuska || c.teraz >= c.svadba ? "ide" : "pred";
  const stavPre = (d, k, me) => { const c = casy(k); return { ...c, foto: { faza: fotoFaza(c), pocet: d.cfg.foto.pocet, zostava: Math.max(0, d.cfg.foto.pocet - k.moje.foto), hotove: k.moje.ulohy }, odkazov: k.moje.odkazy, zabery: k.pocty.foto, odkazy: k.pocty.odkazy, odhalene: odhalene(c), casti: d.cfg.casti, kviz: kvizVerejny(k.stav.kviz, d.cfg, { ...k, nazvy: d.nazvy }), svetlo: d.cfg.casti.vlna && k.stav.svetlo || null, ...(me ? { stol: me.stol, doma: { tipy: k.moje.tipy || {}, pesnicky: k.moje.pesnicky || 0 } } : {}) }; };
  /* otázky na doma: len cez osobný odkaz a len do svadobného dňa */
  const tipovat = (d, k) => { const c = casy(k); return d.cfg.casti.otazky && k.rel?.druh === "osobny" && !!c.svadba && (c.teraz < c.svadba || c.skuska) && !obj(k.stav.hadaj).faza; };
  const hadaj = async (d, k, vzdy) => hadajVerejny(k.stav.hadaj, d.cfg, d.ludia, vzdy || ["tipy", "pravda", "koniec"].includes(obj(k.stav.hadaj).faza) ? await db.tipy() : {}, d.nazvy);
  const balik = (d, k, me) => { const g = arr(d.main.guests).find(x => x.id === me.inv) || {}, p = arr(g.people).find(x => `${g.id}:${x.id}` === me.id) || {}, os = k.rel.druh === "osobny";
    return { ja: { meno: me.meno, vecer: me.vecer, ...(os ? { menu: str(p.menu, 20), ubytovanie: !!g.lodging, noci: int(g.nights, 0, 0, 30), odvoz: !!g.transport } : {}) }, par: par(d), miesto: d.cfg.casti.miesto || d.cfg.casti.hra || d.cfg.casti.vlna ? miesto(d, me) : null, program: d.cfg.casti.program ? program(d.main, d.cfg, me.vecer) : [], info: d.cfg.info, ulohy: ulohyPre(d.cfg, me.id), otazky: tipovat(d, k) ? d.cfg.kviz.map(({ id, q, a }) => ({ id, q, a })) : [], pesnicky: d.cfg.pesnicky, stav: stavPre(d, k, me) }; };
  const zaciatok = async s => { const h = KEY.test(s || "") ? await sha(s) : "-", k = await db.kontext(h), d = await data(k.verzie); return { h, k, d, c: casy(k), me: k.rel?.osoba && (k.rel.druh === "osobny" || d.cfg.casti.qr) ? d.byId.get(k.rel.osoba) || null : null }; };
  const ajPo = (z, ucel, urls) => ({ id: z.id, druh: z.druh, pre: z.pre, meno: ucel === "galeria" ? z.meno.split(" ")[0] : z.meno, stol: z.stol_nazov || "", uloha: z.uloha_text || "", obsah: z.obsah || "", trvanie: z.trvanie || 0, typ: z.typ || "", cas: ms(z.vznik), url: urls[z.subor] || "", nahlad: urls[z.nahlad] || urls[z.subor] || "", ...(ucel !== "galeria" ? { skryte: z.skryte } : {}) });
  const sUrl = async (L, ucel) => { const urls = await db.adresy(L.flatMap(z => [z.subor, z.nahlad]).filter(Boolean)); return L.map(z => ajPo(z, ucel, urls)); };

  /* ---------- hosť ---------- */
  const HOST = {
    /* osobný odkaz: ponúkne len ľudí z tejto pozvánky */
    async pozvanka({ k }, x) { if (!KEY.test(k || "")) return E(404, "odkaz"); const { d } = await zaciatok(); const g = arr(d.main.guests).find(g => g?.rsvpToken && g.rsvpToken === k); if (!g) return await db.limit("odkaz", x.ip, 10, 200) ? E(404, "odkaz") : E(429, "limit");
      return OK({ par: par(d), osoby: d.ludia.osoby.filter(o => o.inv === g.id).map((o, i) => ({ id: i, meno: o.meno })) }); },
    /* spoločný QR: zariadenie dostane kľúč na hľadanie, nie zoznam hostí */
    async vstup({ e }, x) { const { d } = await zaciatok(); if (!d.cfg.casti.qr || !d.cfg.kluce.vstup || e !== d.cfg.kluce.vstup) return await db.limit("odkaz", x.ip, 10, 200) ? E(404, "odkaz") : E(429, "limit"); if (!await db.limit("vstup", x.ip, 60, 500)) return E(429, "limit"); const z = nahodny(24); await db.relacia({ id: await sha(z), druh: "vstup", pozvanka: null, osoba: null }); return OK({ par: par(d), z }); },
    async hladaj({ z, q }, x) { const { h, k, d } = await zaciatok(z); if (!k.rel || k.rel.druh !== "vstup" || !d.cfg.casti.qr) return E(401, "relacia"); if (norm(q).replace(/ /g, "").length < 3) return OK({ malo: true, osoby: [] }); if (!await db.limit("hladaj", h, 10, 20) || !await db.limit("hladaj-siet", x.ip, 10, 1200)) return E(429, "limit");
      const r = hladaj(d.ludia.osoby, str(q, 60)); return OK({ ...r, osoby: await Promise.all(r.osoby.map(async o => ({ id: (await sha(h + o.id)).slice(0, 24), meno: menoH(o) }))) }); },
    async som({ k: kluc, z, id }, x) {
      const { h, k, d } = await zaciatok(z); let me = null, druh = "vstup", inv = null;
      if (kluc) { const g = KEY.test(kluc) && arr(d.main.guests).find(g => g?.rsvpToken === kluc); if (!g) return E(404, "odkaz"); me = d.ludia.osoby.filter(o => o.inv === g.id)[int(id, -1, -1, 99)]; druh = "osobny"; inv = g.id; }
      else { if (!k.rel || k.rel.druh !== "vstup" || !d.cfg.casti.qr) return E(401, "relacia"); if (!await db.limit("som", h, 1440, 8)) return E(429, "limit"); for (const o of d.ludia.osoby) if ((await sha(h + o.id)).slice(0, 24) === id) me = o; }
      if (!me) return E(404, "osoba"); if (!await db.limit("som-siet", x.ip, 60, 1500)) return E(429, "limit"); const s = nahodny(24), hs = await sha(s); await db.relacia({ id: hs, druh, pozvanka: inv, osoba: me.id }); const n = await zaciatok(s); return OK({ s, data: balik(n.d, n.k, me) }); },
    async data({ s }) { const { k, d, me } = await zaciatok(s); return me ? OK(balik(d, k, me)) : E(401, "relacia"); },
    async stav({ s }) { const { k, d, me } = await zaciatok(s); return me ? OK(stavPre(d, k, me)) : E(401, "relacia"); },
    async zaber({ s, id, druh, pre, uloha, text, trvanie, vek }, x) {
      const { h, k, d, c, me } = await zaciatok(s); if (!me) return E(401, "relacia"); if (!UUID.test(id || "") || !["foto", "text", "hlas"].includes(druh)) return E(400, "zle");
      /* odkaz sa dá nechať už doma pred svadbou a je vždy skutočný, aj počas skúšky; foťáku treba svadobný deň alebo skúšku */
      const f = fotoFaza(c); if (f === "pred" && (druh === "foto" || !c.svadba)) return E(403, "skoro"); if (f === "po" && (druh === "foto" || !c.skuska) && c.teraz > c.odhalenie + 7 * 864e5) return E(403, "koniec"); if (!await db.limit("zaber", h, 10, 120)) return E(429, "limit");
      const b = x.subor, m = x.nahlad, t = druh === "text" ? "" : druhSuboru(b || []), u = druh === "foto" && d.cfg.foto.ulohy.find(u => u.id === uloha), obsah = druh === "text" ? str(text, LIMITY.text) : null;
      if (druh === "text" ? !obsah : !b || b.length > LIMITY[druh] || !t.startsWith(druh === "foto" ? "image/" : "audio/")) return E(400, "subor"); if (m && (m.length > LIMITY.nahlad || !druhSuboru(m).startsWith("image/"))) return E(400, "subor");
      const cesta = `${me.id.replace(/[^\w-]/g, "_")}/${nahodny(12)}`, z = { id, relacia: h, osoba: me.id, meno: me.meno, stol: me.stol, stol_nazov: d.nazvy.get(me.stol) || "", druh, pre: druh === "foto" ? "vsetci" : ["nam", "vyrocie"].includes(pre) ? pre : "vsetci", uloha: u ? u.id : null, uloha_text: u ? u.t : null, obsah, subor: b && druh !== "text" ? `${cesta}.${TYP[t]}` : null, nahlad: m && druh === "foto" ? `${cesta}-m.${TYP[druhSuboru(m)]}` : null, typ: t || null, velkost: (druh === "text" ? 0 : b.length) + (m && druh === "foto" ? m.length : 0), trvanie: druh === "hlas" ? int(trvanie, 0, 0, 600) : null, vek: int(vek, 0, 0, 129600), skuska: druh === "foto" && c.skuska };
      const r = await db.pridaj(z, druh === "foto" ? d.cfg.foto.pocet : LIMITY.odkazov); if (r.chyba) return E(409, r.chyba);
      if (!r.hotovo) { await db.uloz(r.subor, b, t); if (r.nahlad && m) await db.uloz(r.nahlad, m, druhSuboru(m)); await db.hotovo(id); }
      const n = await zaciatok(s); return OK({ ulozene: true, stav: stavPre(n.d, n.k, me) }); },
    async galeria({ s }) { const { h, k, d, c, me } = await zaciatok(s); if (!me) return E(401, "relacia"); if (!odhalene(c)) return E(403, "zamknute", { odhalenie: c.odhalenie, teraz: c.teraz }); const L = await db.obsah("galeria"), mine = z => z.relacia === h || k.rel.druh === "osobny" && z.osoba === me.id, P = await sUrl(L, "galeria"); return OK({ polozky: P.map((p, i) => mine(L[i]) ? { ...p, moje: true } : p) }); },
    async zmaz({ s, id }) { const { h, k, c, me } = await zaciatok(s); if (!me) return E(401, "relacia"); if (!odhalene(c)) return E(403, "zamknute"); const z = (await db.obsah("galeria")).find(z => z.id === id); if (!z || !(z.relacia === h || k.rel.druh === "osobny" && z.osoba === me.id)) return E(404, "zaber"); await db.zmaz([z]); return OK({ ok: true }); },
    async odpoved({ s, id, volba }) { const { k, d, me } = await zaciatok(s); if (!me) return E(401, "relacia"); if (!me.stol || !d.cfg.casti.hra) return E(403, "stol"); const q = obj(k.stav.kviz); if (q.faza !== "bezi" || q.id !== id || ![0, 1, 2, 3].includes(volba)) return E(409, "neskoro"); await db.odpoved({ kolo: q.kolo, otazka: q.id, osoba: me.id, stol: me.stol, volba, body: volba === q.otazka.ok ? 100 : 0 }); const n = await zaciatok(s); return OK(stavPre(d, n.k, me)); },
    async tip({ s, id, volba }) { const { h, k, d, me } = await zaciatok(s); if (!me) return E(401, "relacia"); if (!tipovat(d, k)) return E(403, "neskoro"); if (!d.cfg.kviz.some(q => q.id === id) || ![0, 1, 2, 3].includes(volba)) return E(400, "zle"); if (!await db.limit("tip", h, 10, 200)) return E(429, "limit"); await db.tip({ kolo: 0, otazka: id, osoba: me.id, stol: "", volba, body: 0, skuska: false }); return OK({ ok: true }); },
    async pesnicka({ s, id, nazov }) { const { d, me } = await zaciatok(s); if (!me) return E(401, "relacia"); nazov = str(nazov, 120); if (!UUID.test(id || "") || nazov.length < 2) return E(400, "zle"); const n = await db.pesnicka({ id, osoba: me.id, meno: me.meno, nazov }, d.cfg.pesnicky); return n < 0 ? E(409, "plno") : OK({ ok: true, zostava: n }); },
  };
  /* ---------- stena a starejší (vlastné kľúče) ---------- */
  const kluc = async (typ, w) => { const x = await zaciatok(); return x.d.cfg.kluce[typ] && w === x.d.cfg.kluce[typ] ? x : null; };
  const KLUC = {
    /* hru na stene posúva starejší z mobilu alebo ovládač či klávesnica pri projektore */
    async hadaj({ w, akcia, faza, i }) { const typ = await kluc("starejsi", w) ? "starejsi" : "stena", x = await kluc(typ, w); if (!x) return E(404, "odkaz"); const st = x.k.stav, h = obj(st.hadaj); if ((h.faza || "") !== faza || (h.i ?? -1) !== i) return E(409, "zmenene"); const n = hadajKrok(h, akcia, x.d.cfg); if (!n) return E(409, "zmenene"); return await db.stavZmen(st, { ...st, hadaj: n }) ? KLUC[typ]({ w }) : E(409, "zmenene"); },
    async stena({ w }) { const x = await kluc("stena", w); if (!x) return E(404, "odkaz"); const s = stavPre(x.d, { ...x.k, volba: null }); delete s.foto; delete s.odkazov; const C = x.d.cfg.casti; return OK({ ...s, par: par(x.d), hadaj: await hadaj(x.d, x.k), vstup: C.qr ? x.d.cfg.kluce.vstup : "", program: C.program ? program(x.d.main, x.d.cfg, false) : [], stoly: x.d.plan.items.filter(i => i.ref).map(i => ({ x: i.x, z: i.z })) }); },
    async starejsi({ w }) { const x = await kluc("starejsi", w); if (!x) return E(404, "odkaz"); const s = stavPre(x.d, { ...x.k, volba: null }); delete s.foto; const q = obj(x.k.stav.kviz), H = obj(x.k.stav.hadaj), a = x.d.cfg.kviz[H.i], b = x.d.cfg.kviz[H.faza ? H.i + 1 : 0]; return OK({ ...s, par: par(x.d), hadaj: { ...await hadaj(x.d, x.k, true), sprava: a ? a.a[a.ok] : "", dalsia: b?.q || "" }, odpoved: q.otazka?.ok ?? null, dalsia: x.d.cfg.kviz[(q.i ?? -1) + 1]?.q || "", pesnicky: await db.pesnicky() }); },
    async krok({ w, akcia, faza, i }) { const x = await kluc("starejsi", w); if (!x) return E(404, "odkaz"); const st = x.k.stav, q = { ...kvizStart(), ...obj(st.kviz) }; let n = null;
      if (/^svetlo/.test(akcia || "") && !x.d.cfg.casti.vlna) return E(403, "vypnute");
      if (akcia === "svetlo") n = { ...st, svetlo: { od: x.c.teraz + 8000, trva: 60000 } }; else if (akcia === "svetlo-priprav") n = { ...st, svetlo: { caka: true } }; else if (akcia === "svetlo-stop") n = { ...st, svetlo: null };
      else { if (q.faza !== faza || q.i !== i) return E(409, "zmenene"); const kv = kvizKrok(q, akcia, x.d.cfg); if (!kv) return E(409, "zmenene"); n = { ...st, kviz: kv }; }
      return await db.stavZmen(st, n) ? KLUC.starejsi({ w }) : E(409, "zmenene"); },
    async hrane({ w, id, ano }) { const x = await kluc("starejsi", w); if (!x) return E(404, "odkaz"); if (UUID.test(id || "")) await db.hrane(id, ano !== false); return OK({ ok: true }); },
  };
  /* ---------- my dvaja (prihlásenie z plánovača) ---------- */
  const MY = {
    async sprava() { const { k, d, c } = await zaciatok(), P = await db.prehlad(), poz = {}; for (const o of d.ludia.osoby) { const p = P[o.id], g = poz[o.inv] ??= { otvorene: 0, odkazy: 0, tipy: 0, ludi: 0 }; g.ludi++; if (p) { g.otvorene += p.o ? 1 : 0; g.odkazy += p.z || 0; g.tipy += p.t ? 1 : 0; } } return OK({ ...c, casti: d.cfg.casti, oddelene: !!k.oddelene, pozvanky: poz, tipovalo: d.ludia.osoby.filter(o => P[o.id]?.t).length, odhalene: odhalene(c), pocty: k.pocty, kviz: kvizVerejny(k.stav.kviz, d.cfg, { ...k, nazvy: d.nazvy, volba: null }), hosti: d.ludia.osoby.length, usadeni: d.ludia.osoby.filter(o => o.stol).length, mapa: !d.plan.orientacny, naMape: d.ludia.stoly.filter(t => d.plan.items.some(i => i.ref === t.id)).length, stolov: d.ludia.stoly.length }); },
    /* pred kontrolou nevydá obsah ani nám dvom */
    async kontrola() { const { c } = await zaciatok(); if (!c.kontrola || c.teraz < c.kontrola) return E(403, "zamknute", { kontrola: c.kontrola, teraz: c.teraz }); return OK({ odhalenie: c.odhalenie, teraz: c.teraz, polozky: await sUrl(await db.obsah("kontrola"), "kontrola") }); },
    async skry({ id, ano }) { const { c } = await zaciatok(); if (!c.kontrola || c.teraz < c.kontrola) return E(403, "zamknute"); if (!UUID.test(id || "")) return E(400, "zle"); await db.skry(id, ano !== false); return OK({ ok: true }); },
    async kapsula() { const { c } = await zaciatok(); if (!c.vyrocie || c.teraz < c.vyrocie) return E(403, "zamknute", { vyrocie: c.vyrocie }); return OK({ polozky: await sUrl(await db.obsah("vyrocie"), "kontrola") }); },
    /* zmaže skúšobné fotky a hru; v deň svadby a neskôr to server odmietne */
    async vymaz() { const { c } = await zaciatok(); if (!c.svadba || c.teraz >= c.svadba) return E(403, "svadba"); await db.vymaz(); return OK({ ok: true }); },
  };
  return async function api(m, body = {}, x = {}) { x = { ip: "neznáma", ...x }; if (Object.hasOwn(HOST, m)) return HOST[m](body, x); if (Object.hasOwn(KLUC, m)) return KLUC[m](body, x); if (Object.hasOwn(MY, m)) return x.my ? MY[m](body, x) : E(401, "prihlasenie"); return E(400, "neznáme"); };
}

const ORIGINS = ["https://mcjac0b.github.io", ...(Deno.env.get("HOSTIA_TEST_ORIGIN") ?? "http://localhost:8765").split(",")];
const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const BUCKET = "svadba-tajne", MAX = 3_000_000;
// deno-lint-ignore no-explicit-any
type Any = any;
const rpc = async (f: string, a: Any = {}) => { const { data, error } = await admin.rpc(f, a); if (error) throw error; return data; };
const must = (r: { error: Any; data?: Any }) => { if (r.error) throw r.error; return r.data; };
const adresy = new Map<string, { url: string; do: number }>(); // podpísané adresy platia hodinu, polhodinu sa používajú znova

const api = vytvorApi({
  async planner() { const L = must(await admin.from("planner").select("id, data").in("id", ["main", "sala", "hostia"])); return Object.fromEntries(L.map((r: Any) => [r.id, r.data])); },
  kontext: (r: string) => rpc("hostia_kontext", { r }),
  limit: (d: string, k: string, minuty: number, najviac: number) => rpc("hostia_limit", { d, k, minuty, najviac }),
  relacia: async (r: Any) => must(await admin.from("hostia_relacie").insert(r)),
  pridaj: (z: Any, najviac: number) => rpc("hostia_pridaj", { z, najviac }),
  uloz: async (path: string, b: Uint8Array, typ: string) => must(await admin.storage.from(BUCKET).upload(path, b, { contentType: typ, upsert: true, cacheControl: "3600" })),
  hotovo: async (id: string) => must(await admin.from("hostia_zabery").update({ hotovo: true }).eq("id", id)),
  obsah: (ucel: string) => rpc("hostia_obsah", { ucel }),
  async adresy(P: string[]) {
    const now = Date.now(), chyba = P.filter((p) => !((adresy.get(p)?.do ?? 0) > now)), casti: string[][] = [];
    for (let i = 0; i < chyba.length; i += 400) casti.push(chyba.slice(i, i + 400));
    await Promise.all(casti.map(async (c) => { for (const x of must(await admin.storage.from(BUCKET).createSignedUrls(c, 3600))) if (x.signedUrl) adresy.set(x.path, { url: x.signedUrl, do: now + 18e5 }); }));
    return Object.fromEntries(P.map((p) => [p, adresy.get(p)?.url ?? ""]));
  },
  async zmaz(L: Any[]) { const P = L.flatMap((z) => [z.subor, z.nahlad]).filter(Boolean); if (P.length) must(await admin.storage.from(BUCKET).remove(P)); must(await admin.from("hostia_zabery").delete().in("id", L.map((z) => z.id))); P.forEach((p) => adresy.delete(p)); },
  skry: async (id: string, ano: boolean) => must(await admin.from("hostia_zabery").update({ skryte: ano }).eq("id", id)),
  odpoved: async (o: Any) => must(await admin.from("hostia_odpovede").upsert(o, { onConflict: "kolo,otazka,osoba", ignoreDuplicates: true })),
  tip: async (o: Any) => must(await admin.from("hostia_odpovede").upsert({ ...o, at: new Date().toISOString() }, { onConflict: "kolo,otazka,osoba" })),
  tipy: async () => (await rpc("hostia_tipy")) ?? {},
  prehlad: async () => (await rpc("hostia_prehlad")) ?? {},
  async pesnicka(p: Any, najviac: number) {
    const { count, error } = await admin.from("hostia_pesnicky").select("id", { count: "exact", head: true }).eq("osoba", p.osoba).neq("id", p.id); if (error) throw error;
    if ((count ?? 0) >= najviac) return -1; must(await admin.from("hostia_pesnicky").upsert(p, { onConflict: "id", ignoreDuplicates: true })); return najviac - (count ?? 0) - 1;
  },
  async pesnicky() { return must(await admin.from("hostia_pesnicky").select("id, meno, nazov, hrane").order("vznik")); },
  hrane: async (id: string, ano: boolean) => must(await admin.from("hostia_pesnicky").update({ hrane: ano }).eq("id", id)),
  stavZmen: (stary: Any, novy: Any) => rpc("hostia_stav_zmen", { stary, novy }),
  /* len skúšobné fotky a hra; odkazy, tipy z domu a pesničky sú vždy skutočné, tie ostanú */
  async vymaz() {
    const L = must(await admin.from("hostia_zabery").select("subor, nahlad").eq("skuska", true).eq("druh", "foto")), P = L.flatMap((z: Any) => [z.subor, z.nahlad]).filter(Boolean);
    for (let i = 0; i < P.length; i += 500) must(await admin.storage.from(BUCKET).remove(P.slice(i, i + 500)));
    must(await admin.from("hostia_zabery").delete().eq("skuska", true).eq("druh", "foto")); must(await admin.from("hostia_odpovede").delete().gte("kolo", 1)); must(await admin.from("hostia_pokusy").delete().gte("id", 0)); must(await admin.from("hostia_stav").update({ data: {} }).eq("id", "main"));
  },
} as Any);

/* my dvaja: prihlásenie spoločného účtu z plánovača; verejný kľúč nestačí */
const prihlaseni = new Map<string, number>();
async function my(req: Request) {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""); if (t.split(".").length !== 3) return false;
  if ((prihlaseni.get(t) ?? 0) > Date.now()) return true;
  const { data, error } = await admin.auth.getUser(t); if (error || data.user?.aud !== "authenticated" || data.user.is_anonymous) return false;
  if (prihlaseni.size > 50) prihlaseni.clear(); prihlaseni.set(t, Date.now() + 60000); return true;
}
const MY = new Set(["sprava", "kontrola", "skry", "kapsula", "vymaz"]);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", "Vary": "Origin", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ chyba: "method" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return json({ chyba: "subor" }, 413);
  const x: Any = { ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "neznáma" };
  let body: Any = {};
  try {
    if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      const f = await req.formData(); body = JSON.parse(String(f.get("json") ?? "{}"));
      for (const k of ["subor", "nahlad"]) { const v = f.get(k); if (v instanceof Blob) { if (v.size > MAX) return json({ chyba: "subor" }, 413); x[k] = new Uint8Array(await v.arrayBuffer()); } }
    } else body = await req.json();
  } catch { return json({ chyba: "zle" }, 400); }
  try { if (MY.has(body?.m)) x.my = await my(req); const r = await api(String(body?.m ?? ""), body, x); return json(r.body, r.status); }
  catch (e) { console.error(e); return json({ chyba: "server" }, 500); }
});
