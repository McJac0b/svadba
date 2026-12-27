/* Svadobný plánovač
   Čistý JavaScript bez knižníc. Dáta sa ukladajú do localStorage v prehliadači,
   zálohu / prenos medzi zariadeniami robí Export a Import (JSON). */
(function () {
"use strict";

const KEY = "svadba-planovac-v1";

const PHASES = [
  { key: "p12", label: "12+ mesiacov pred", short: "12+ mes.", m: -12 },
  { key: "p9",  label: "9 – 12 mesiacov pred", short: "9–12 mes.", m: -9 },
  { key: "p6",  label: "6 – 9 mesiacov pred", short: "6–9 mes.", m: -6 },
  { key: "p3",  label: "3 – 6 mesiacov pred", short: "3–6 mes.", m: -3 },
  { key: "p1",  label: "1 – 3 mesiace pred", short: "1–3 mes.", m: -1 },
  { key: "m",   label: "Posledný mesiac", short: "Posl. mesiac", d: -7 },
  { key: "w",   label: "Posledný týždeň", short: "Posl. týždeň", d: -1 },
  { key: "d",   label: "Svadobný deň", short: "V deň D", d: 0 },
  { key: "po",  label: "Po svadbe", short: "Po svadbe", d: 60 },
  { key: "x",   label: "Bez termínu", short: "Bez termínu" }
];
const EXP_STATUS = [["napad", "Nápad"], ["osloveny", "Oslovený"], ["rezervovane", "Rezervované"], ["zmluva", "Zmluva / záloha"], ["zaplatene", "Zaplatené"]];
const PAYERS = [["my", "My"], ["rodB", "Rodičia nevesty"], ["rodA", "Rodičia ženícha"], ["ine", "Iné"]];
const RSVP = [["neodoslane", "Pozvánka neodoslaná"], ["pozvany", "Čaká na odpoveď"], ["pride", "Príde"], ["mozno", "Možno"], ["nepride", "Nepríde"]];
const MENU = [["standard", "Štandardné"], ["vegetarian", "Vegetariánske"], ["vegan", "Vegánske"], ["bezlepok", "Bezlepkové"], ["detske", "Detské"], ["ine", "Iné"]];
const PORTIONS = [["cela", "Celá porcia"], ["polovicna", "Polovičná porcia"], ["bez", "Bez jedla"]];
const P_RSVP = [["", "Podľa rodiny"], ["pride", "Príde"], ["mozno", "Možno"], ["nepride", "Nepríde"]];
const P_TYPE = [["a", "Dospelý"], ["k", "Dieťa"]];
// Alkohol: rate = predvolená spotreba na osobu, ktorá pije len tento druh (v jednotke unit).
const DRINKS = [
  { k: "pivo", label: "Pivo", unit: "l", rate: 3 },
  { k: "vino_b", label: "Biele víno", unit: "fľ. 0,75 l", rate: 1 },
  { k: "vino_c", label: "Červené víno", unit: "fľ. 0,75 l", rate: 1 },
  { k: "sekt", label: "Prosecco / sekt", unit: "fľ. 0,75 l", rate: 0.5 },
  { k: "tvrdy", label: "Tvrdý alkohol", unit: "fľ. 0,7 l", rate: 0.35 }
];
const NO_DRINK = "nepije";
const KINDS = [["priprava", "Príprava"], ["obrad", "Obrad"], ["foto", "Fotenie"], ["hostina", "Jedlo a hostina"], ["zabava", "Zábava"], ["tradicia", "Tradícia"], ["ine", "Iné"]];
const COLTYPES = [["text", "Text"], ["number", "Číslo / suma"], ["check", "Zaškrtávacie"], ["date", "Dátum"]];
const TABS = [["prehlad", "Prehľad"], ["checklist", "Checklist"], ["rozpocet", "Rozpočet"], ["ponuky", "Ponuky"], ["dodavatelia", "Dodávatelia"], ["hostia", "Hostia"], ["stoly", "Stoly"], ["harmonogram", "Harmonogram"], ["poznamky", "Poznámky"], ["tabulky", "Tabuľky"]];

/* ---------- pomocné funkcie ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => { const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : 0; };
const eurF = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur = n => eurF.format(Math.round(num(n)));
const pad = n => String(n).padStart(2, "0");
const uid = p => (p || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const parseISO = s => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtD = s => { const d = typeof s === "string" ? parseISO(s) : s; return d ? `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}` : ""; };
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const dayDiff = (a, b) => Math.round((b - a) / 86400000);
const plural = (n, one, few, many) => { const a = Math.abs(n); return a === 1 ? one : (a >= 2 && a <= 4 ? few : many); };
const pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0;
const opt = (pairs, val) => pairs.map(([k, l]) => `<option value="${esc(k)}" ${String(val) === String(k) ? "selected" : ""}>${esc(l)}</option>`).join("");
const lbl = (pairs, k) => (pairs.find(p => p[0] === k) || pairs[0])[1];
const WEEKDAYS = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"];

/* ---------- stav ---------- */
function freshState() {
  const T = window.TEMPLATE;
  let order = 0;
  const s = {
    version: 2,
    settings: { ...T.settings },
    sections: T.sections.map(sec => ({ id: sec.id, name: sec.name })),
    tasks: [],
    budgetCats: [],
    budget: [],
    guests: [],
    timeline: [],
    notes: [],
    tables: [],
    offers: [],
    seatTables: []
  };
  T.sections.forEach(sec => sec.tasks.forEach(([title, phase, owner, note]) =>
    s.tasks.push({ id: uid("t"), sectionId: sec.id, title, phase, owner, note, due: "", done: false, order: ++order })));
  T.budget.forEach(cat => {
    const cid = uid("c"); s.budgetCats.push({ id: cid, name: cat.name });
    cat.items.forEach(name => s.budget.push({ id: uid("b"), catId: cid, name, vendor: "", payer: "my", planned: 0, actual: 0, paid: 0, due: "", status: "napad", note: "" }));
  });
  s.timeline = T.timeline.map(([time, end, title, desc, place, who, kind]) => ({ id: uid("h"), time, end, title, desc, place, who, kind }));
  s.notes = T.notes.map((n, i) => ({ id: uid("n"), title: n.title, body: n.body, color: i % 2 ? "c-sage" : "", updated: Date.now() }));
  s.tables = T.tables.map(t => {
    const cols = t.columns.map(([name, type]) => ({ id: uid("k"), name, type }));
    return { id: uid("tb"), title: t.title, columns: cols, rows: t.rows.map(r => ({ id: uid("r"), cells: Object.fromEntries(cols.map((c, i) => [c.id, r[i] ?? (c.type === "check" ? false : "")])) })) };
  });
  return s;
}
const newPerson = (kid, over) => ({ id: uid("p"), name: "", kid: !!kid, age: "", menu: kid ? "detske" : "standard", portion: kid ? "polovicna" : "cela", allergies: "", rsvp: "", drinks: [], ...over });
/* Úprava checklistu po prejdení prípravy (katolícky obrad, tradičná svadba, bez koordinátorky). Raz, u oboch rovnako:
   pevné id nových úloh a zmeny podľa názvu, takže súbežné spustenie na dvoch zariadeniach nevytvorí duplicity.
   Hotové a premenované úlohy ostanú bez zmeny. Nové úlohy s termínom pribudnú, len ak už bol použitý týždenný plán
   (inak ich pridá plán z js/plan.js). */
function checklistFix1(s) {
  const W = parseISO(s.settings.date) || new Date(2027, 8, 15);
  const sunday = w => { const [y, m, d] = w.split("-").map(Number); let e = new Date(y, m - 1, d + 6); const wd = parseISO(s.settings.date); if (wd && e >= wd) e = new Date(wd.getFullYear(), wd.getMonth(), wd.getDate() - 1); return e; };
  const phase = d => { for (const p of PHASES) { if (p.m === undefined && p.d === undefined) continue; const b = p.m !== undefined ? new Date(W.getFullYear(), W.getMonth() + p.m, W.getDate()) : new Date(W.getFullYear(), W.getMonth(), W.getDate() + p.d); if (d <= b) return p.key; } return "po"; };
  const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const open = title => s.tasks.find(t => t.title === title && !t.done);
  s.tasks = s.tasks.filter(t => !(t.title === "Zvážiť svadobnú koordinátorku" && !t.done));
  const mat = open("Podať žiadosť o uzavretie manželstva na matrike");
  if (mat) { mat.title = "Osvedčenie z matriky pre cirkevný sobáš"; if (!mat.note) mat.note = "Rodné listy a občianske preukazy oboch. Osvedčenie platí 3 mesiace, odovzdáte ho farárovi."; }
  const kol = open("Zákusky a koláče (rodina / cukráreň)");
  if (kol && !kol.note) kol.note = "Rozdeľte, kto z rodiny čo pečie a koľko, a kedy koláče prinesú do sály.";
  const dj = open("DJ / kapela");
  if (dj) {
    if (!dj.note) dj.note = "Pri tradičnej svadbe kapela – dobré bývajú obsadené aj rok dopredu, rezervujte spolu so sálou.";
    if (dj.due === "2027-01-10") { const e = sunday("2026-12-14"); dj.due = isoD(e); dj.phase = phase(e); } // termín z týždenného plánu → december
  }
  if (num(s.settings.weeklyPlan) >= 1) {
    [["2026-12-07", "wp-licencia", "Zistiť, či treba licenciu z vašej farnosti", "s-obrad", "Treba ju, ak sa sobášite v inej farnosti, než kam patríte. Vybavuje sa na fare podľa bydliska."],
     ["2026-12-14", "wp-nauka-termin", "Dohodnúť termín predmanželskej prípravy", "s-obrad", "Spýtajte sa, či sa dá ešte v januári, víkendovou formou, online alebo v júli a auguste."],
     ["2027-07-05", "wp-krstne", "Krstné listy (obaja)", "s-obrad", "Z farnosti krstu, zvyčajne nie staršie než 3 – 6 mesiacov (overte na fare). Môžu ich vybaviť rodičia."],
     ["2027-07-12", "wp-protokol", "Snúbenecký protokol na fare", "s-obrad", "Osobne obaja s farárom; prineste krstné listy a osvedčenie z matriky. Potom nasledujú ohlášky."],
     ["2027-08-02", "wp-pierka", "Pierka pre hostí", "s-vyzdoba", "Počet podľa potvrdených hostí; objednať u floristky alebo vyrobiť."]
    ].forEach(([w, id, title, sec, note], i) => {
      if (s.tasks.some(t => t.id === id)) return;
      const e = sunday(w);
      s.tasks.push({ id, sectionId: s.sections.some(x => x.id === sec) ? sec : (s.sections[0] || {}).id, title, owner: "AB", note, phase: phase(e), due: isoD(e), done: false, order: 1e13 + i });
    });
  }
  s.settings.planFix = 1;
}
// Verzia 1 mala pri hosťovi len počty dospelých a detí a jedno menu. Verzia 2 má zoznam osôb (people).
function migrate(s) {
  if (s.version === 1) {
    s.guests.forEach(g => {
      let a = Math.max(0, Math.round(num(g.adults))); const k = Math.max(0, Math.round(num(g.kids)));
      if (!a && !k) a = 1;
      g.people = [];
      for (let i = 0; i < a; i++) g.people.push(newPerson(false, { name: a === 1 && !k ? (g.name || "") : "", menu: g.menu || "standard", allergies: i === 0 ? (g.allergies || "") : "" }));
      for (let i = 0; i < k; i++) g.people.push(newPerson(true));
      delete g.adults; delete g.kids; delete g.menu; delete g.allergies;
    });
    s.version = 2;
  }
  if (!Array.isArray(s.offers)) s.offers = [];
  if (!Array.isArray(s.log)) s.log = [];
  if (!Array.isArray(s.seatTables)) {
    // pôvodné textové pole „Stôl“ pri pozvánke → stoly a miesto pre každú osobu (id zo názvu, aby obe zariadenia vytvorili rovnaké)
    s.seatTables = [];
    s.guests.forEach(g => {
      const name = String(g.table || "").trim();
      if (name) {
        const id = "st-" + name.toLocaleLowerCase("sk").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!s.seatTables.some(t => t.id === id)) s.seatTables.push({ id, name: /^\d+$/.test(name) ? `Stôl ${name}` : name, seats: 8 });
        g.people.forEach(p => { p.seat = id; });
      }
      delete g.table;
    });
    s.seatTables.forEach(t => { t.seats = Math.max(t.seats, s.guests.reduce((n, g) => n + g.people.filter(p => p.seat === t.id).length, 0)); });
  }
  if (num(s.settings.planFix) < 1) checklistFix1(s);
  return s;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && (s.version === 1 || s.version === 2)) return migrate(s);
  } catch (e) { /* poškodené dáta – začneme odznova */ }
  return freshState();
}
let S = load();
let storageOk = true;

/* ---------- kto čo zmenil ----------
   Zariadenie si pamätá, komu patrí (A = ženích, B = nevesta). Pri uložení sa porovná stav s posledným
   známym; zmeneným položkám sa zapíše by/at a do S.log pribudne záznam (posledných 300). */
const ME_KEY = "svadba-ja", SEEN_KEY = "svadba-videne";
const me = () => { try { const v = localStorage.getItem(ME_KEY); return v === "A" || v === "B" ? v : ""; } catch (e) { return ""; } };
const partner = () => me() === "A" ? "B" : me() === "B" ? "A" : "";
const seenAt = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch (e) { return 0; } };
const setSeen = () => { try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) { } };
const fem = k => k === "B" ? "a" : ""; // pridal / pridala
const TRACK = [["tasks", "title"], ["guests", "name"], ["budget", "name"], ["offers", "name"], ["timeline", "title"], ["notes", "title"], ["tables", "title"], ["seatTables", "name"]];
const stripMeta = it => { const { by, at, ...rest } = it; return JSON.stringify(rest); };
const snapshot = () => Object.fromEntries(TRACK.map(([c]) => [c, new Map((S[c] || []).map(it => [it.id, stripMeta(it)]))]));
let tracked = snapshot();
const trackReset = () => { tracked = snapshot(); };
let trackAs = ""; // napr. "G" = hosť (odpoveď cez odkaz)
/* Čo presne sa zmenilo: pole → [popis, formát]. Do záznamu idú už naformátované hodnoty „z → na“. */
const yn = v => v ? "áno" : "nie", money = v => num(v) ? eur(v) : "", stars = v => num(v) ? "★".repeat(num(v)) : "";
const CH_FIELDS = {
  tasks: { title: ["Názov"], note: ["Poznámka"], owner: ["Kto", v => ownerShort(v || "AB")], due: ["Termín", fmtD], phase: ["Obdobie", v => (PHASES.find(p => p.key === v) || {}).label], sectionId: ["Sekcia", v => sectionName(v)] },
  budget: { name: ["Položka"], catId: ["Kategória", v => catName(v)], vendor: ["Dodávateľ"], contact: ["Kontakt"], payer: ["Kto platí", v => lbl(PAYERS, v || "my")], planned: ["Odhad", money], actual: ["Cena", money], paid: ["Zaplatené", money], due: ["Termín platby", fmtD], status: ["Stav", v => lbl(EXP_STATUS, v || "napad")], note: ["Poznámka"] },
  guests: { name: ["Názov"], side: ["Strana", v => sideName(v || "AB")], group: ["Skupina"], invMode: ["Pozvánky", v => lbl(INV_MODES, v || "auto")], rsvp: ["Odpoveď", v => lbl(RSVP, v || "neodoslane")], evening: ["Večerný hosť", yn], prefs: ["Preferencie"], phone: ["Telefón"], email: ["E-mail"], lodging: ["Ubytovanie", yn], nights: ["Noci", v => num(v) ? String(num(v)) : ""], transport: ["Odvoz", yn], gift: ["Dar"], note: ["Poznámka"], rsvpNote: ["Odkaz od hostí"] },
  people: { name: ["Meno"], kid: ["Typ", v => v ? "dieťa" : "dospelý"], age: ["Vek"], menu: ["Menu", v => lbl(MENU, v || "standard")], portion: ["Porcia", v => lbl(PORTIONS, v || "cela")], allergies: ["Alergie"], rsvp: ["Odpoveď", v => lbl(P_RSVP, v || "")], drinks: ["Alkohol", v => drinkLabel({ drinks: v })], seat: ["Stôl", v => (seatTable(v) || {}).name || ""] },
  offers: { name: ["Názov"], cat: ["Kategória"], status: ["Stav", v => lbl(OFFER_STATUS, v || "tip")], price: ["Cena", money], unit: ["Cena je", v => lbl(OFFER_UNITS, v || "spolu")], capacity: ["Kapacita"], dates: ["Voľné termíny"], contact: ["Kontakt"], web: ["Web"], includes: ["Čo je v cene"], pros: ["Plusy"], cons: ["Mínusy"], note: ["Poznámka"], rateA: [() => `Hodnotenie ${nameA()}`, stars], rateB: [() => `Hodnotenie ${nameB()}`, stars] },
  timeline: { time: ["Začiatok"], end: ["Koniec"], title: ["Názov"], desc: ["Popis"], place: ["Miesto"], who: ["Zodpovedá"], kind: ["Typ", v => lbl(KINDS, v || "ine")] },
  notes: { title: ["Nadpis"], body: ["Text"], pinned: ["Pripnuté", yn] },
  tables: { title: ["Názov"] },
  seatTables: { name: ["Názov"], seats: ["Miest"] }
};
const chVal = (fmt, v) => {
  if (fmt === yn) return yn(v);
  if (!fmt && (v === undefined || v === null)) return "–";
  const t = String((fmt ? fmt(v) : v) ?? "").replace(/\s+/g, " ").trim();  // formát dosadí predvolenú hodnotu (nevyplnené = predvolené)
  return !t ? "–" : t.length > 60 ? t.slice(0, 57) + "…" : t;
};
function fieldDiff(col, a, b) {
  const out = [];
  const one = (k, [label, fmt], va, vb, pre = "") => {
    if (same(va, vb)) return;
    const x = chVal(fmt, va), y = chVal(fmt, vb);
    if (x !== y) out.push({ k, f: pre + (typeof label === "function" ? label() : label), a: x, b: y });
  };
  Object.entries(CH_FIELDS[col] || {}).forEach(([k, fd]) => one(k, fd, a[k], b[k]));
  const fa = filesOf(a).length, fb = filesOf(b).length;
  if (fa !== fb) out.push({ k: "files", f: "Prílohy", a: String(fa), b: String(fb) });
  if (col === "guests") {
    const pa = a.people || [], pb = b.people || [];
    pa.forEach((x, i) => { if (!pb.some(y => y.id === x.id)) out.push({ k: "p-" + x.id, t: `Odobraná osoba: ${personName(a, x, i)}` }); });
    pb.forEach((y, i) => {
      const x = pa.find(z => z.id === y.id), nm = personName(b, y, i);
      if (!x) { out.push({ k: "p+" + y.id, t: `Pridaná osoba: ${nm}` }); return; }
      Object.entries(CH_FIELDS.people).forEach(([k, fd]) => one(`${y.id}.${k}`, fd, x[k], y[k], `${nm}: `));
    });
  }
  if (col === "tables" && (!same(a.columns, b.columns) || !same(a.rows, b.rows))) out.push({ k: "obsah", t: "Upravený obsah tabuľky" });
  return out;
}
function trackChanges() {
  const who = trackAs || me(), now = Date.now(), cur = snapshot(), add = [];
  TRACK.forEach(([c, f]) => {
    const prev = tracked[c] || new Map();
    (S[c] || []).forEach(it => {
      const p = prev.get(it.id);
      if (p === cur[c].get(it.id)) return;
      it.by = who; it.at = now;
      let act = p === undefined ? "add" : "edit";
      if (c === "tasks" && p !== undefined) { const was = !!JSON.parse(p).done; if (!was && it.done) act = "done"; else if (was && !it.done) act = "undone"; }
      const ch = p === undefined ? [] : fieldDiff(c, JSON.parse(p), it);
      add.push({ col: c, item: it.id, act, label: String(it[f] || "").slice(0, 80), ...(ch.length ? { ch } : {}) });
    });
    prev.forEach((json, id) => { if (!cur[c].has(id)) add.push({ col: c, item: id, act: "del", label: String(JSON.parse(json)[f] || "").slice(0, 80) }); });
  });
  if (add.length) {
    const log = S.log || (S.log = []);
    add.forEach(e => {
      // písanie do tej istej položky = jeden záznam (do 30 minút)
      const last = e.act === "edit" && log.slice(-20).reverse().find(l => l.item === e.item && l.by === who && (l.act === "edit" || l.act === "add") && now - l.at < 30 * 60000);
      if (last) {
        last.at = now; last.label = e.label;
        if (last.act === "edit" && e.ch) {  // zlúčiť: ostane pôvodná hodnota a posledná nová
          const m = last.ch || [];
          e.ch.forEach(d => { const o = m.find(x => x.k === d.k); if (!o) m.push(d); else if (d.t) o.t = d.t; else o.b = d.b; });
          const keep = m.filter(x => x.t || x.a !== x.b).slice(0, 20);
          if (keep.length) last.ch = keep; else delete last.ch;
        }
      } else log.push({ id: uid("l"), at: now, by: who, ...e });
    });
    if (log.length > 300) S.log = log.slice(-300);
  }
  tracked = cur;
}

function save(quiet) {
  trackChanges();
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; }
  catch (e) { storageOk = false; toast("Uloženie zlyhalo – stiahnite si zálohu (Export)."); }
  if (!quiet) renderFootSaved();
  if (sync.client) queuePush();
}

/* ---------- spoločná databáza (Supabase) ----------
   Celý plánovač je jeden riadok v tabuľke planner (data = JSON, version = počítadlo zápisov).
   Zápis prejde len vtedy, keď sa version nezmenila. Ak medzitým uložil partner, jeho verzia sa
   stiahne a zlúči s našimi zmenami (3-cestne voči poslednej spoločnej verzii, po položkách podľa id). */
const ROW = "main", BASE_KEY = "svadba-sync-base";
const sync = { client: null, version: 0, base: null, pushing: false, dirty: false, timer: null, pendingRemote: false, status: "", msg: "" };
const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = o => o !== null && typeof o === "object" && !Array.isArray(o);
const isIdList = a => Array.isArray(a) && a.every(x => isObj(x) && typeof x.id === "string");
// Dva rôzne údaje o alergiách sa spoja: nadbytočný si všimneme, chýbajúci nie.
// Porovnávajú sa celé údaje medzi čiarkami, lebo „orechy“ sú viac než „lieskové orechy“.
function joinAllergies(a, b) {
  const items = t => String(t || "").split(",").map(x => x.trim()).filter(Boolean), have = new Set(items(a).map(x => x.toLowerCase()));
  return [a, ...items(b).filter(x => !have.has(x.toLowerCase()) && have.add(x.toLowerCase()))].filter(Boolean).join(", ");
}
function merge(b, l, r, key) {
  if (same(l, b)) return clone(r);
  if (same(r, b) || same(l, r)) return clone(l);
  if (isObj(l) && isObj(r)) {
    const out = {};
    new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => { const v = merge(isObj(b) ? b[k] : undefined, l[k], r[k], k); if (v !== undefined) out[k] = v; });
    return out;
  }
  if (isIdList(l) && isIdList(r)) {
    const byId = a => new Map((isIdList(a) ? a : []).map(x => [x.id, x]));
    const bm = byId(b), lm = byId(l), rm = byId(r), out = [];
    r.forEach(it => {
      if (lm.has(it.id)) out.push(merge(bm.get(it.id), lm.get(it.id), it));
      else if (!bm.has(it.id) || !same(it, bm.get(it.id))) out.push(clone(it)); // pridané alebo zmenené u partnera
      // inak sme položku zmazali my
    });
    l.forEach(it => { if (!rm.has(it.id) && (!bm.has(it.id) || !same(it, bm.get(it.id)))) out.push(clone(it)); }); // pridané u nás / u partnera zmazané, u nás zmenené
    return out;
  }
  if (key === "allergies") return joinAllergies(l, r);
  return clone(l);
}
function storeBase(version, data) {
  sync.version = version; sync.base = clone(data);
  try { localStorage.setItem(BASE_KEY, JSON.stringify({ version, data })); } catch (e) { }
}
function loadBase() {
  try { const b = JSON.parse(localStorage.getItem(BASE_KEY) || "null"); if (b && b.data) { sync.version = b.version; sync.base = migrate(b.data); } } catch (e) { }
}
const SYNC_TEXT = { connecting: "Pripájam sa k spoločnej databáze…", ok: "Synchronizované so spoločnou databázou ✓", saving: "Ukladám do spoločnej databázy…", offline: "Bez pripojenia – zmeny sa odošlú, keď bude internet." };
function setStatus(st, msg) {
  sync.status = st; sync.msg = msg || SYNC_TEXT[st] || "";
  const el = $("syncInfo"); if (el) { el.textContent = sync.msg; el.className = "sync s-" + st; } else if ($("foot") && $("foot").childElementCount) renderFoot();
}
function queuePush() { sync.dirty = true; setStatus("saving"); clearTimeout(sync.timer); sync.timer = setTimeout(push, 700); }
async function push() {
  if (!sync.client || sync.pushing || !sync.dirty) return;
  sync.pushing = true; sync.dirty = false;
  const data = clone(S);
  try {
    const { data: rows, error } = await sync.client.from("planner").update({ data, version: sync.version + 1, updated_at: new Date().toISOString() }).eq("id", ROW).eq("version", sync.version).select("version");
    if (error) throw error;
    if (rows.length) { storeBase(rows[0].version, data); if (!sync.dirty) setStatus("ok"); notifyChangeSoon(); publishInvitesSoon(); }
    else await pull(); // partner uložil skôr – zlúčiť a skúsiť znova
  } catch (e) {
    sync.dirty = true; setStatus("offline");
    clearTimeout(sync.timer); sync.timer = setTimeout(push, 15000);
  } finally {
    sync.pushing = false;
    if (sync.dirty && sync.status !== "offline") { clearTimeout(sync.timer); sync.timer = setTimeout(push, 300); }
  }
}
const isEditing = () => { const a = document.activeElement; return modalOpen || !!(a && a.closest && a.closest("main") && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
async function pull() {
  if (!sync.client) return;
  if (isEditing()) { sync.pendingRemote = true; return; } // nerušiť rozpísaný formulár ani bunku
  sync.pendingRemote = false;
  const { data: row, error } = await sync.client.from("planner").select("data, version").eq("id", ROW).maybeSingle();
  if (error || !row) { if (error) setStatus("offline"); return; }
  if (row.version === sync.version) return;
  if (isEditing()) { sync.pendingRemote = true; return; }
  const remote = migrate(row.data);
  const merged = sync.base ? merge(sync.base, S, remote) : remote;
  storeBase(row.version, remote);
  const changed = !same(merged, S);
  S = merged; trackReset();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  if (!same(merged, remote)) queuePush(); else if (!sync.dirty) setStatus("ok");
  if (changed) { render(); toast("Načítané zmeny od partnera"); }
}
async function startSync(cfg) {
  if (!window.supabase || !cfg.url || !cfg.key) { setStatus("error", "Spoločná databáza nie je dostupná – ukladá sa len v tomto prehliadači."); return; }
  // bez internetu pri spustení: pracuje sa lokálne a pripojí sa hneď, ako bude internet
  const retryOnline = () => { setStatus("offline"); window.addEventListener("online", () => startSync(cfg), { once: true }); };
  if (!navigator.onLine) { retryOnline(); return; }
  setStatus("connecting");
  try {
    // prihlásenie vydáva funkcia „unlock“ pri zadaní kódu; potom ho supabase-js drží a obnovuje sám
    const client = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, storageKey: "svadba-sb-auth", storage: cfg.persist === false ? sessionStorage : localStorage } });
    if (cfg.session) {
      const { error } = await client.auth.setSession(cfg.session);
      if (error) throw error;
      cfg.session = null;
    }
    const { data: { session }, error: sErr } = await client.auth.getSession();
    if (sErr) throw sErr; // napr. výpadok siete pri obnove prihlásenia → skúsi sa znova, neodhlasuje
    if (!session) { window.lockPlanner(); return; } // prihlásenie vypršalo alebo bolo zrušené → zadať kód znova
    loadBase();
    const { data: row, error } = await client.from("planner").select("data, version").eq("id", ROW).maybeSingle();
    if (error) throw error;
    if (!row) {
      // prvé pripojenie vôbec: dáta z tohto prehliadača sa stanú spoločnými
      const { error: e2 } = await client.from("planner").insert({ id: ROW, data: S, version: 1 });
      if (e2) throw e2;
      storeBase(1, S); toast("Dáta z tohto prehliadača sú teraz v spoločnej databáze");
    } else if (!sync.base) {
      // toto zariadenie sa pripája prvýkrát a databáza už má dáta
      const remote = migrate(row.data);
      if (!same(remote, S) && !confirm("V spoločnej databáze už sú dáta.\n\nOK = použiť dáta zo spoločnej databázy (odporúčané)\nZrušiť = prepísať spoločnú databázu dátami z tohto prehliadača")) {
        storeBase(row.version, remote); sync.client = client; queuePush();
      } else { S = remote; trackReset(); storeBase(row.version, remote); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
    } else {
      // zmeny urobené v tomto prehliadači bez pripojenia sa zlúčia so spoločnou verziou
      const remote = migrate(row.data);
      S = merge(sync.base, S, remote); trackReset(); storeBase(row.version, remote);
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    }
    sync.client = client;
    if (!same(S, sync.base)) queuePush(); else setStatus("ok");
    render();
    syncPushDevice();
    pullAnswers(); publishInvites();
    client.channel("planner").on("postgres_changes", { event: "UPDATE", schema: "public", table: "planner", filter: `id=eq.${ROW}` },
      p => { if (p.new && p.new.version !== sync.version && !sync.pushing) pull(); }).subscribe();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { pull(); pullAnswers(); } });
    window.addEventListener("online", () => { pull(); push(); });
    document.addEventListener("focusout", () => setTimeout(() => { if (isEditing()) return; if (sync.pendingRemote) pull(); if (sync.pendingAnswers) pullAnswers(); }, 50));
  } catch (e) {
    if (sync.client) setStatus("offline");
    else if (!navigator.onLine || /fetch|network/i.test(String(e && e.message))) retryOnline();
    else setStatus("error", "Spoločná databáza nie je dostupná – ukladá sa len v tomto prehliadači.");
  }
}

const ui = {
  week: 0, sec: "all", taskGroup: "sections", taskFilter: "open", owner: "all",
  budgetView: "table",
  guestQ: "", guestSide: "all", guestRsvp: "all", guestGroup: "all", guestEve: "all", guestView: "groups",
  table: null, rsvpAll: false
};

/* ---------- odvodené hodnoty ---------- */
const nameA = () => (S.settings.nameA || "Ženích").trim();
const nameB = () => (S.settings.nameB || "Nevesta").trim();
const ownerName = o => o === "A" ? `${nameA()} (ženích)` : o === "B" ? `${nameB()} (nevesta)` : "Spolu";
// kto pije viac druhov, jeho spotreba sa rozdelí rovnakým dielom
const drinkEstimate = drinkers => DRINKS.map(d => {
  let n = 0, share = 0;
  drinkers.forEach(x => { const l = drinksOf(x.p).filter(k => k !== NO_DRINK); if (l.includes(d.k)) { n++; share += 1 / l.length; } });
  return { ...d, n, qty: share * drinkRate(d.k) };
});
const isNewForMe = it => !!(it && partner() && it.by === partner() && num(it.at) > seenAt());
const newPill = it => isNewForMe(it) ? `<span class="pill new" title="Zmenil${fem(partner())} ${esc(partner() === "A" ? nameA() : nameB())}">Nové</span>` : "";
const ownerShort = o => o === "A" ? nameA() : o === "B" ? nameB() : "Spolu";
const sideName = s => s === "A" ? nameA() : s === "B" ? nameB() : "Spoloční";
const whoCls = k => k === "A" ? "groom" : k === "B" ? "bride" : "line"; // ženích modrý, nevesta ružová
const wDate = () => parseISO(S.settings.date);
function phaseDue(key) {
  const W = wDate(); const p = PHASES.find(x => x.key === key);
  if (!W || !p || (p.m === undefined && p.d === undefined)) return null;
  return p.m !== undefined ? new Date(W.getFullYear(), W.getMonth() + p.m, W.getDate()) : new Date(W.getFullYear(), W.getMonth(), W.getDate() + p.d);
}
const effDue = t => parseISO(t.due) || phaseDue(t.phase);
const isLate = t => { const d = effDue(t); return !t.done && d && d < today(); };
const phaseIdx = k => { const i = PHASES.findIndex(p => p.key === k); return i < 0 ? 99 : i; };
const sortTasks = (a, b) => (phaseIdx(a.phase) - phaseIdx(b.phase)) || (num(a.order) - num(b.order));
const cost = e => num(e.actual) > 0 ? num(e.actual) : num(e.planned);
const left = e => Math.max(0, cost(e) - num(e.paid));
const persons = g => g.people.length;
const effRsvp = (g, p) => p.rsvp || g.rsvp || "neodoslane";
const isEve = g => !!g.evening; // večerný hosť: bez obradu a večere, alkohol sa ráta
const eveFrom = () => (S.settings.eveningTime || "").trim();
// Skupina je len štítok na zoskupenie pozvánok (Rodina, Kamaráti…); veľké/malé písmená sa nerozlišujú.
const NO_GROUP = "__none";
const groupKey = g => (g.group || "").trim().toLowerCase() || NO_GROUP;
const isSent = g => !!g.rsvp && g.rsvp !== "neodoslane"; // pozvánka je rozdaná, keď už nie je „neodoslaná“
// Koľko fyzických pozvánok záznam predstavuje: spoločná = 1, individuálne = každý dospelý svoju.
// Automaticky: skupina kamarátov/priateľov → individuálne, rodina a ostatné → spoločná.
const INV_MODES = [["auto", "Automaticky podľa skupiny (kamaráti každý svoju, inak jedna)"], ["spolocna", "Jedna spoločná pozvánka"], ["individualne", "Každý dospelý vlastnú pozvánku"]];
const invMode = g => g.invMode === "spolocna" || g.invMode === "individualne" ? g.invMode : (/kamar|priate/i.test(g.group || "") ? "individualne" : "spolocna");
const invPeople = g => { const a = g.people.filter(p => !p.kid); return a.length ? a : g.people.slice(0, 1); };
const invCount = g => invMode(g) === "individualne" ? invPeople(g).length : 1;
const invSentCount = g => invMode(g) === "individualne" ? invPeople(g).filter(p => effRsvp(g, p) !== "neodoslane").length : (isSent(g) || g.people.some(p => p.rsvp) ? 1 : 0);
const sumBy = (list, f) => list.reduce((a, x) => a + f(x), 0);
function groupList(guests) {
  const m = new Map();
  guests.forEach(g => { const k = groupKey(g); if (!m.has(k)) m.set(k, { key: k, name: k === NO_GROUP ? "Bez skupiny" : g.group.trim().charAt(0).toLocaleUpperCase("sk") + g.group.trim().slice(1), guests: [] }); m.get(k).guests.push(g); });
  return [...m.values()].sort((a, b) => (a.key === NO_GROUP) - (b.key === NO_GROUP) || a.name.localeCompare(b.name, "sk"));
}
const allPeople = () => S.guests.flatMap(g => g.people.map((p, i) => ({ g, p, i, r: effRsvp(g, p) })));
// Bezmenná osoba: „Dospelý 2“ / „Dieťa 1“ (číslované zvlášť), s názvom rodiny tam, kde chýba kontext.
const personName = (g, p, i) => p.name || (g.people.length === 1 ? g.name : `${p.kid ? "Dieťa" : "Dospelý"} ${g.people.slice(0, i + 1).filter(x => x.kid === p.kid).length}`);
const personFullName = (g, p, i) => (p.name || g.people.length === 1) ? personName(g, p, i) : `${g.name} – ${personName(g, p, i)}`;
const drinksOf = p => p.kid ? [] : (p.drinks || []);
const drinkLabel = p => { const d = drinksOf(p); return d.includes(NO_DRINK) ? "Nepije" : d.map(k => (DRINKS.find(x => x.k === k) || {}).label).filter(Boolean).join(", "); };
const drinkRate = k => { const r = (S.settings.drinkRates || {})[k]; return r === undefined || r === "" ? DRINKS.find(x => x.k === k).rate : num(r); };
const kidAge = p => p.kid && String(p.age ?? "").trim() !== "" ? `${num(p.age)} r.` : "";
const sectionName = id => (S.sections.find(s => s.id === id) || { name: "Bez sekcie" }).name;
const timeKey = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); if (!m) return 99999; const v = +m[1] * 60 + +m[2]; return v < 300 ? v + 1440 : v; };
const weekStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); // pondelok
const weekTitle = st => { const en = new Date(st.getFullYear(), st.getMonth(), st.getDate() + 6); return st.getFullYear() === en.getFullYear() ? `${st.getDate()}. ${st.getMonth() + 1}. – ${fmtD(en)}` : `${fmtD(st)} – ${fmtD(en)}`; };
const sortedTimeline = () => S.timeline.slice().sort((a, b) => timeKey(a.time) - timeKey(b.time));

function stats() {
  const tasks = S.tasks;
  const by = o => { const l = tasks.filter(t => t.owner === o); return { total: l.length, done: l.filter(t => t.done).length }; };
  const budget = num(S.settings.budget);
  const est = S.budget.reduce((a, e) => a + cost(e), 0);
  const paid = S.budget.reduce((a, e) => a + num(e.paid), 0);
  const rest = S.budget.reduce((a, e) => a + left(e), 0);
  const ppl = allPeople();
  const coming = ppl.filter(x => x.r !== "nepride");
  const n = f => ppl.filter(f).length;
  return {
    total: tasks.length, done: tasks.filter(t => t.done).length, late: tasks.filter(isLate).length,
    A: by("A"), B: by("B"), AB: by("AB"),
    budget, est, paid, rest,
    invited: ppl.length, yes: n(x => x.r === "pride"), no: n(x => x.r === "nepride"),
    wait: n(x => x.r === "pozvany" || x.r === "mozno"),
    kids: coming.filter(x => x.p.kid).length, adults: coming.filter(x => !x.p.kid).length,
    lodging: coming.filter(x => x.g.lodging).length, transport: coming.filter(x => x.g.transport).length,
    invTotal: sumBy(S.guests, invCount), invSent: sumBy(S.guests, invSentCount)
  };
}

/* ---------- vykreslenie ---------- */
const tab = () => { const h = (location.hash || "").slice(1); return h === "nahlad" || h === "den" || h === "qr" || h === "menovky" || h === "sala" || TABS.some(t => t[0] === h) ? h : "prehlad"; };
let renderQueued = false;
function renderSoon() { if (renderQueued) return; renderQueued = true; setTimeout(() => { renderQueued = false; render(); }, 0); }

function render() {
  const ae = document.activeElement;
  const fid = ae && ae.id && $("view").contains(ae) ? ae.id : null;
  const sel = fid && typeof ae.selectionStart === "number" ? [ae.selectionStart, ae.selectionEnd] : null;
  const t = tab();
  document.body.classList.toggle("is-preview", t === "nahlad");
  document.body.classList.toggle("is-day", t === "den");
  dayTimer(t === "den");
  renderHero(); renderNav(); renderFoot();
  const views = { prehlad: vOverview, checklist: vChecklist, rozpocet: vBudget, ponuky: vOffers, dodavatelia: vVendors, den: vDay, hostia: vGuests, stoly: vSeating, qr: vQr, menovky: vPlaceCards, sala: vVenueSheet, harmonogram: vTimeline, poznamky: vNotes, tabulky: vTables, nahlad: vPreview };
  document.body.dataset.tab = t;
  $("view").innerHTML = views[t]();
  compactHead();
  const curSec = $("view").querySelector('.cl>.side [aria-current="true"]');  // mobil: zvolená sekcia viditeľná v páse
  if (curSec) curSec.parentElement.scrollLeft = curSec.offsetLeft - 16;
  hydrateFiles();
  if (fid) { const el = $(fid); if (el) { el.focus(); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { } } }
}

function renderHero() {
  const W = wDate(); const st = S.settings;
  const meta = [];
  meta.push(W ? `<span><b>${esc(fmtD(W))}</b>${st.time ? " o " + esc(st.time) : ""} · ${WEEKDAYS[W.getDay()]}</span>` : `<span>Dátum ešte nie je určený</span>`);
  if (st.ceremony) meta.push(`<span>Obrad: <b>${esc(st.ceremony)}</b></span>`);
  if (st.venue) meta.push(`<span>Hostina: <b>${esc(st.venue)}</b></span>`);
  let count;
  if (!W) count = `<button class="btn primary" data-act="settings" type="button">Nastaviť dátum svadby</button>`;
  else {
    const n = dayDiff(today(), W);
    count = n > 0 ? `<div class="big">${n}</div><div class="lbl">${plural(n, "deň", "dni", "dní")} do svadby</div>`
      : n === 0 ? `<div class="big">Dnes</div><div class="lbl">je váš deň</div>`
      : `<div class="big">${-n}</div><div class="lbl">${plural(-n, "deň", "dni", "dní")} od svadby</div>`;
  }
  const left = W ? dayDiff(today(), W) : null;
  const sub = !W ? "Dátum ešte nie je určený" : left > 0 ? `${fmtD(W)} · ${left} ${plural(left, "deň", "dni", "dní")} do svadby` : left === 0 ? "Dnes je váš deň" : fmtD(W);
  $("appbar").innerHTML = `<div class="appbar-in"><div class="ab-t"><h1 class="ab-names">${esc(nameA())} <span class="amp">&amp;</span> ${esc(nameB())}</h1><div class="ab-sub">${esc(sub)}</div></div>
    <button class="btn icon ghost ab-btn" type="button" data-act="settings" aria-label="Nastavenia">${ICON.gear}</button></div>`;
  $("hero").innerHTML = `<div class="wrap hero-in">
    <div><div class="eyebrow">Svadobný plánovač</div>
      <h1 class="names">${esc(nameA())}<span class="amp">&amp;</span>${esc(nameB())}</h1>
      <div class="hero-meta">${meta.join("")}</div></div>
    <div class="hero-right"><div class="count">${count}</div>
      <div class="hero-actions"><button class="btn sm" data-act="settings" type="button">Nastavenia</button><button class="btn sm ghost" data-act="dataMenu" type="button">Záloha dát</button></div></div>
  </div>`;
}
// Ikony pre mobilnú lištu a menu „Viac“ (čiary, farba podľa textu).
const ico = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  home: ico('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>'),
  check: ico('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>'),
  euro: ico('<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5"/><path d="M4 10h9M4 14h9"/>'),
  people: ico('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>'),
  more: ico('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  clip: ico('<path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>'),
  seat: ico('<circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="3.5" r="1.5"/><circle cx="12" cy="20.5" r="1.5"/><circle cx="3.5" cy="12" r="1.5"/><circle cx="20.5" cy="12" r="1.5"/>'),
  cube: ico('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'),
  scale: ico('<path d="M12 4v16M7 20h10M5 7h14"/><path d="m5 7-2.5 6a3 3 0 0 0 5 0z"/><path d="m19 7-2.5 6a3 3 0 0 0 5 0z"/>'),
  clock: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  note: ico('<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M9 11h6M9 15h6"/>'),
  table: ico('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M9.5 9.5v10"/>'),
  gear: ico('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  save: ico('<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/>'),
  phone: ico('<path d="M8.5 3.5H6A2.5 2.5 0 0 0 3.5 6c0 8 6.5 14.5 14.5 14.5a2.5 2.5 0 0 0 2.5-2.5v-2.5l-4-1.5-2 2a11 11 0 0 1-5.5-5.5l2-2z"/>'),
  lock: ico('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>')
};
const MOBILE_TABS = [["prehlad", "Prehľad", "home"], ["checklist", "Úlohy", "check"], ["rozpocet", "Rozpočet", "euro"], ["hostia", "Hostia", "people"]];
function renderNav() {
  const t = tab() === "nahlad" || tab() === "den" ? "harmonogram" : tab() === "qr" ? "hostia" : tab() === "menovky" || tab() === "sala" ? "stoly" : tab();
  const s = stats();
  const counts = { checklist: s.total - s.done, hostia: s.invited - s.no };
  // mobil: spodná lišta (ostatné sekcie sú v „Viac“)
  const inMore = !MOBILE_TABS.some(m => m[0] === t);
  const bar = MOBILE_TABS.map(([k, l, i]) => `<a href="#${k}" ${k === t ? 'aria-current="page"' : ""}>${ICON[i]}<span>${l}</span></a>`).join("")
    + `<button type="button" data-act="more" aria-haspopup="dialog" ${inMore ? 'aria-current="page"' : ""}>${ICON.more}<span>Viac</span></button>`;
  if (renderNav.bar !== bar) { $("tabbar").innerHTML = bar; renderNav.bar = bar; }  // bez zbytočného prekreslenia (iPhone lištu inak na chvíľu skryje)
  // 3D sála je vlastná stránka, aby sa 3D knižnice načítali až po jej otvorení
  $("nav").innerHTML = TABS.map(([k, l]) => `<a href="#${k}" ${k === t ? 'aria-current="page"' : ""}>${l}${counts[k] ? `<span class="cnt">${counts[k]}</span>` : ""}</a>${k === "stoly" ? `<a href="sala.html">3D sála</a><a href="pre-hosti.html">Pre hostí</a>` : ""}`).join("");
}
/* Mobil: v hlavičke obrazovky ostane len hlavné tlačidlo (primárne alebo prvé „+ …“), ostatné sú v menu „⋯“. */
function compactHead() {
  const head = $("view").querySelector(".page-head"); if (!head) return;
  const btns = [...head.querySelectorAll("a.btn, button.btn")];
  const keep = btns.find(b => b.classList.contains("primary")) || btns.find(b => /^add/.test(b.dataset.act || ""));
  const rest = btns.filter(b => b !== keep);
  if (rest.length < 2) return;
  rest.forEach(b => b.classList.add("mob-hide"));
  const more = document.createElement("button");
  more.type = "button"; more.className = "btn head-more"; more.dataset.act = "headMore"; more.setAttribute("aria-label", "Ďalšie akcie"); more.setAttribute("aria-haspopup", "dialog");
  more.innerHTML = ICON.more;
  (keep || rest[rest.length - 1]).after(more);
}
function headMore() {
  const items = [...$("view").querySelectorAll(".page-head .mob-hide")];
  $("modal").innerHTML = `<h2 id="modalTitle">Ďalšie akcie</h2><div class="more"></div>
    <div class="actions"><div class="r"><button class="btn" type="button" data-act="closeModal">Zavrieť</button></div></div>`;
  const box = $("modal").querySelector(".more");
  items.forEach(orig => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "more-it"; b.textContent = orig.textContent.trim(); b.disabled = !!orig.disabled;
    b.addEventListener("click", ev => { ev.stopPropagation(); closeModal(); orig.click(); });  // akciu vykoná pôvodné (skryté) tlačidlo
    box.appendChild(b);
  });
  $("modal").classList.remove("wide");
  $("modalBack").classList.add("open"); modalOpen = true;
}
function moreMenu() {
  const t = tab() === "nahlad" || tab() === "den" ? "harmonogram" : tab();
  const link = ([k, l, i]) => `<a class="more-it" href="#${k}" data-act="closeModal" ${k === t ? 'aria-current="page"' : ""}>${ICON[i]}<span>${l}</span></a>`;
  const act = ([a, l, i]) => `<button class="more-it" type="button" data-act="${a}">${ICON[i]}<span>${l}</span></button>`;
  $("modal").innerHTML = `<h2 id="modalTitle">Viac</h2>
    <div class="more">${[["ponuky", "Ponuky", "scale"], ["dodavatelia", "Dodávatelia", "phone"], ["stoly", "Zasadací poriadok", "seat"], ["harmonogram", "Harmonogram", "clock"], ["poznamky", "Poznámky", "note"], ["tabulky", "Tabuľky", "table"]].map(it => link(it) + (it[0] === "stoly" ? `<a class="more-it" href="sala.html">${ICON.cube}<span>3D sála</span></a>` : "")).join("")}</div>
    <div class="more">${[["settings", "Nastavenia", "gear"], ["dataMenu", "Záloha dát", "save"], ["lock", "Zamknúť", "lock"]].map(act).join("")}</div>
    <div class="actions"><div class="r"><button class="btn" type="button" data-act="closeModal">Zavrieť</button></div></div>`;
  $("modal").classList.remove("wide");
  $("modalBack").classList.add("open"); modalOpen = true;
}
function renderFoot() {
  $("foot").innerHTML = `<span id="savedInfo">${!storageOk ? "Pozor: uloženie v prehliadači nefunguje." : sync.msg ? "" : "Všetko sa ukladá automaticky v tomto prehliadači."}</span>
    <button class="btn sm ghost" data-act="export" type="button">Stiahnuť zálohu</button>
    <button class="btn sm ghost" data-act="import" type="button">Načítať zálohu</button>
    <button class="btn sm ghost" data-act="lock" type="button">Zamknúť</button>
    ${me() ? `<span>Toto zariadenie: ${esc(me() === "A" ? nameA() : nameB())} · <button class="link-btn" type="button" data-act="askWho">zmeniť</button></span>` : ""}
    ${sync.msg ? `<span id="syncInfo" class="sync s-${sync.status}">${esc(sync.msg)}</span>` : ""}`;
}
let savedTimer;
function renderFootSaved() {
  const el = $("savedInfo"); if (!el || sync.client) return;
  el.textContent = storageOk ? "Uložené ✓" : "Pozor: uloženie v prehliadači nefunguje.";
  clearTimeout(savedTimer); savedTimer = setTimeout(() => { if ($("savedInfo") && storageOk) $("savedInfo").textContent = "Všetko sa ukladá automaticky v tomto prehliadači."; }, 1600);
}
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.tm); toast.tm = setTimeout(() => t.classList.remove("on"), 2200); }

/* ---------- Prehľad ---------- */
function taskRow(t, opts = {}) {
  const d = effDue(t); const late = isLate(t);
  const own = whoCls(t.owner);
  const sub = [t.note, opts.showSection ? sectionName(t.sectionId) : ""].filter(Boolean);
  return `<div class="row ${t.done ? "done" : ""}" data-task="${esc(t.id)}">
    <label class="check"><input type="checkbox" id="ck-${esc(t.id)}" data-act="toggleTask" data-id="${esc(t.id)}" ${t.done ? "checked" : ""} aria-label="Hotovo: ${esc(t.title)}"></label>
    <div><button class="t" type="button" data-act="editTask" data-id="${esc(t.id)}">${esc(t.title)}</button>${sub.map(x => `<span class="sub">${esc(x)}</span>`).join("")}</div>
    <div class="meta">${newPill(t)}${clipPill(t)}<span class="pill ${own}">${esc(ownerShort(t.owner))}</span>${d ? `<span class="due ${late ? "late" : ""}">${late ? "Po termíne · " : ""}${esc(fmtD(d))}</span>` : `<span class="due">${esc((PHASES.find(p => p.key === t.phase) || PHASES[9]).short)}</span>`}</div>
    <div class="row-acts" aria-hidden="true"><button class="ra-next" type="button" tabindex="-1" data-act="taskNextWeek" data-id="${esc(t.id)}">Budúci<br>týždeň</button><button class="ra-edit" type="button" tabindex="-1" data-act="editTask" data-id="${esc(t.id)}">Upraviť</button></div>
  </div>`;
}
// swipe doľava → „Budúci týždeň“: termín o týždeň neskôr (z minulých týždňov na nedeľu budúceho), najneskôr deň pred svadbou
function taskNextWeek(t) {
  const mon = weekStart(today()), d = effDue(t);
  const base = d && d >= mon ? d : new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  let n = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 7);
  const W = wDate(); if (W && n >= W) n = new Date(W.getFullYear(), W.getMonth(), W.getDate() - 1);
  if (d && n <= d) { toast("Úloha už má termín tesne pred svadbou"); return; }
  t.due = iso(n); t.phase = phaseOf(n); save(); render();
  toast(`Presunuté na ${fmtD(n)}`);
}
const LOG_VERB = { add: "pridal", edit: "upravil", done: "dokončil", undone: "znovu otvoril", del: "zmazal" };
const LOG_NOUN = { tasks: ["úlohu", "úlohy", "úloh"], guests: ["pozvánku", "pozvánky", "pozvánok"], budget: ["položku rozpočtu", "položky rozpočtu", "položiek rozpočtu"], offers: ["ponuku", "ponuky", "ponúk"], timeline: ["bod programu", "body programu", "bodov programu"], notes: ["poznámku", "poznámky", "poznámok"], tables: ["tabuľku", "tabuľky", "tabuliek"], seatTables: ["stôl", "stoly", "stolov"] };
const CH_MAX = 6;
const chDetail = ch => Array.isArray(ch) && ch.length ? `<ul class="ch-d">${ch.slice(0, CH_MAX).map(d => d.t ? `<li>${esc(d.t)}</li>`
  : `<li><span class="ch-f">${esc(d.f)}:</span> <span class="ch-a">${esc(d.a)}</span> <span aria-label="zmenené na">→</span> <b>${esc(d.b)}</b></li>`).join("")}${ch.length > CH_MAX ? `<li class="muted">a ďalšie zmeny (${ch.length - CH_MAX})</li>` : ""}</ul>` : "";
function changesCard() {
  const p = partner(); if (!p) return "";
  const items = (S.log || []).filter(l => l.by === p && num(l.at) > seenAt()).sort((a, b) => b.at - a.at);
  if (!items.length) return "";
  const counts = new Map();
  items.forEach(l => { const k = l.act + "|" + l.col; counts.set(k, (counts.get(k) || 0) + 1); });
  const summary = [...counts.entries()].map(([k, n]) => { const [act, col] = k.split("|"); const nn = LOG_NOUN[col] || ["položku", "položky", "položiek"]; return `${LOG_VERB[act]}${fem(p)} ${n} ${plural(n, nn[0], nn[1], nn[2])}`; }).join(", ");
  const nm = p === "A" ? nameA() : nameB();
  return `<section class="card pad changes" aria-labelledby="chTitle"><div class="ch-h"><h2 id="chTitle">Čo zmenil${fem(p)} ${esc(nm)}</h2><button class="btn sm" type="button" data-act="seenChanges">Videl${fem(me())} som</button></div>
    <p class="ch-sum">${esc(nm)} ${esc(summary)}.</p>
    <ul class="ch-list">${items.slice(0, 8).map(l => `<li><span>${esc(LOG_VERB[l.act] + fem(p))} ${esc((LOG_NOUN[l.col] || ["položku"])[0])}${l.label ? ` „${esc(l.label)}“` : ""}</span><span class="muted small">${esc(whenTxt(l.at))}</span>${chDetail(l.ch)}</li>`).join("")}${items.length > 8 ? `<li class="muted small">a ďalších ${items.length - 8}</li>` : ""}</ul></section>`;
}
function askWho() {
  $("modal").innerHTML = `<h2 id="modalTitle">Kto používa toto zariadenie?</h2>
    <p class="muted">Plánovač si to zapamätá a ukáže vám, čo zmenil partner. Zmeniť to môžete dole na stránke.</p>
    <div class="who-pick"><button class="btn who-a" type="button" data-act="setMe" data-v="A">Som ${esc(nameA())} <span class="muted small">(ženích)</span></button><button class="btn who-b" type="button" data-act="setMe" data-v="B">Som ${esc(nameB())} <span class="muted small">(nevesta)</span></button></div>
    ${me() ? `<div class="actions"><div class="r"><button class="btn" type="button" data-act="closeModal">Zrušiť</button></div></div>` : ""}`;
  $("modal").classList.remove("wide"); $("modalBack").classList.add("open"); modalOpen = true;
}
function vOverview() {
  const s = stats(); const W = wDate();
  const over = s.budget > 0 && s.est > s.budget;
  const wkSt = (() => { const m = weekStart(today()); return new Date(m.getFullYear(), m.getMonth(), m.getDate() + 7 * ui.week); })();
  const wkEn = new Date(wkSt.getFullYear(), wkSt.getMonth(), wkSt.getDate() + 6);
  const byDue = (a, b) => effDue(a) - effDue(b) || sortTasks(a, b);
  const open = S.tasks.filter(t => !t.done && effDue(t));
  const weekTasks = [...(ui.week === 0 ? open.filter(t => effDue(t) < wkSt).sort(byDue) : []), ...open.filter(t => effDue(t) >= wkSt && effDue(t) <= wkEn).sort(byDue)];
  const pays = S.budget.filter(e => left(e) > 0 && parseISO(e.due)).sort((a, b) => parseISO(a.due) - parseISO(b.due)).slice(0, 5);
  // platby s termínom v zobrazenom týždni; v tomto týždni aj nezaplatené po termíne
  const weekPays = S.budget.filter(e => { const d = parseISO(e.due); return left(e) > 0 && d && d <= wkEn && (d >= wkSt || ui.week === 0); }).sort((a, b) => parseISO(a.due) - parseISO(b.due));
  const payRow = e => { const late = parseISO(e.due) < today(); return `<div class="row pay-row"><span class="dot" style="--k:${late ? "var(--crit)" : "var(--sea)"}"></span>
    <div><button class="t" type="button" data-act="editBud" data-id="${esc(e.id)}">${esc(e.name || "Bez názvu")}</button><span class="sub">${esc(e.vendor || catName(e.catId))}</span></div>
    <div class="meta"><span class="due ${late ? "late" : ""}">${late ? "Po termíne · " : ""}${esc(fmtD(e.due))}</span><b class="num">${eur(left(e))}</b></div></div>`; };
  const prog = sortedTimeline().slice(0, 6);
  const ownRow = (name, o) => `<div class="r"><span>${esc(name)}</span><div class="bar"><i class="sage" style="width:${pct(o.done, o.total)}%"></i></div><span class="num muted">${o.done}/${o.total}</span></div>`;
  return `<div class="ov">
  <section class="stats">
    <div class="card pad stat"><div class="k">Checklist</div>
      <div class="v">${s.done}<small> / ${s.total}</small></div><div class="s">hotových úloh${s.late ? ` · <span style="color:var(--crit);font-weight:700">${s.late} po termíne</span>` : ""}</div>
      <div class="split">${ownRow("Ženích", s.A)}${ownRow("Nevesta", s.B)}${ownRow("Spolu", s.AB)}</div></div>
    <div class="card pad stat"><div class="k">Rozpočet</div>
      <div class="v">${eur(s.est)}</div><div class="s">${s.budget ? `odhad nákladov z ${eur(s.budget)}` : "odhad nákladov · celkový rozpočet nie je nastavený"}</div>
      <div class="bar"><i class="${over ? "crit" : ""}" style="width:${pct(s.est, s.budget)}%"></i></div>
      <div class="foot2">${s.budget ? (over ? `<span class="pill crit">Prekročené o ${eur(s.est - s.budget)}</span>` : `<span class="pill sage">Rezerva ${eur(s.budget - s.est)}</span>`) : `<button class="btn sm" data-act="settings" type="button">Nastaviť rozpočet</button>`}</div></div>
    <div class="card pad stat"><div class="k">Zaplatené</div>
      <div class="v">${eur(s.paid)}</div><div class="s">zostáva doplatiť ${eur(s.rest)}</div>
      <div class="bar"><i class="sage" style="width:${pct(s.paid, s.est)}%"></i></div>
      <div class="foot2">${pays.length ? `<span class="pill">Najbližšia platba ${esc(fmtD(pays[0].due))}</span>` : `<span class="pill line">Žiadne naplánované platby</span>`}</div></div>
    <div class="card pad stat"><div class="k">Hostia</div>
      <div class="v">${s.yes}<small> / ${s.invited - s.no}</small></div><div class="s">potvrdených osôb${s.kids ? ` · ${s.kids} ${plural(s.kids, "dieťa", "deti", "detí")}` : ""}</div>
      <div class="bar"><i class="sage" style="width:${pct(s.yes, s.invited - s.no)}%"></i></div>
      <div class="foot2">${s.wait ? `<span class="pill">Čaká na odpoveď ${s.wait}</span>` : ""}${s.invTotal ? `<span class="pill ${s.invSent === s.invTotal ? "sage" : "line"}">Rozdané pozvánky ${s.invSent}/${s.invTotal}</span>` : ""}${!S.guests.length ? `<a class="btn sm" href="#hostia">Pridať hostí</a>` : ""}</div></div>
  </section>
  <section class="cols">
    <div>${changesCard()}${rsvpCard()}${unansweredCard()}<div class="sec-title"><h2>Čo je na rade</h2><div class="sec-acts"><button class="btn sm" type="button" data-act="ics" ${icsAny() ? "" : "disabled"}>Do kalendára</button><a href="#checklist" class="small">Celý checklist →</a></div></div>
      <div class="wk-swipe"><div class="weeknav"><button class="btn sm icon" type="button" data-act="week" data-v="-1" aria-label="Predchádzajúci týždeň">‹</button>
        <div class="wk" aria-live="polite"><b>${ui.week === 0 ? "Tento týždeň" : ui.week === 1 ? "Budúci týždeň" : ui.week === -1 ? "Minulý týždeň" : "Týždeň"}</b> <span>${esc(weekTitle(wkSt))}</span></div>
        <button class="btn sm icon" type="button" data-act="week" data-v="1" aria-label="Ďalší týždeň">›</button>${ui.week ? `<button class="btn sm ghost" type="button" data-act="week" data-v="0">Dnes</button>` : ""}</div>
      ${ui.week === 0 ? lateBar() : ""}<div class="list">${planPending() ? `<div class="empty">Rozplánujte si prípravy po týždňoch, od pondelka do nedele.<br><button class="btn primary" type="button" data-act="applyPlan">Naplánovať po týždňoch</button></div>` : ""}${weekTasks.map(t => taskRow(t, { showSection: true })).join("")}${weekPays.length ? `<div class="list-h">Platby</div>${weekPays.map(payRow).join("")}` : ""}${!weekTasks.length && !weekPays.length && !planPending() ? `<div class="empty">${ui.week === 0 ? "Na tento týždeň nie je nič nesplnené." : "Na tento týždeň nie je nič naplánované."}${!W ? `<br><button class="btn" data-act="settings" type="button">Nastaviť dátum svadby</button>` : ""}</div>` : ""}</div></div>
    </div>
    <div class="stack">
      <div><div class="sec-title"><h2>Najbližšie platby</h2><a href="#rozpocet" class="small">Rozpočet →</a></div>
        <div class="list">${pays.length ? pays.map(e => `<div class="row"><span class="dot" style="--k:${parseISO(e.due) < today() ? "var(--crit)" : "var(--sea)"}"></span>
          <div><span class="t" style="cursor:default">${esc(e.name)}</span><span class="sub">${esc(e.vendor || catName(e.catId))}</span></div>
          <div class="meta"><span class="due ${parseISO(e.due) < today() ? "late" : ""}">${esc(fmtD(e.due))}</span><b class="num">${eur(left(e))}</b></div></div>`).join("")
          : `<div class="empty">Keď v Rozpočte vyplníte termín platby, objaví sa tu.</div>`}</div></div>
      <div><div class="sec-title"><h2>Program dňa</h2><a href="#nahlad" class="small">Náhľad →</a></div>
        <div class="list">${prog.length ? prog.map(h => `<div class="row"><span class="tl-time" style="font-size:20px">${esc(h.time)}</span><div><span class="t" style="cursor:default"><span class="dot k-${esc(h.kind || "ine")}"></span>${esc(h.title)}</span></div><div></div></div>`).join("")
          : `<div class="empty">Harmonogram je prázdny.</div>`}</div></div>
    </div>
  </section></div>`;
}

/* ---------- Checklist ---------- */
function vChecklist() {
  const secs = S.sections;
  const prog = id => { const l = id === "all" ? S.tasks : S.tasks.filter(t => t.sectionId === id); return [l.filter(t => t.done).length, l.length]; };
  const sideBtn = (id, name) => { const [d, n] = prog(id); return `<button type="button" data-act="sec" data-id="${esc(id)}" aria-current="${ui.sec === id}"><span>${esc(name)}</span><span class="c">${d}/${n}</span><span class="bar"><i class="sage" style="width:${pct(d, n)}%"></i></span></button>`; };
  if (ui.sec !== "all" && !secs.some(s => s.id === ui.sec)) ui.sec = "all";

  let list = S.tasks.slice();
  if (ui.sec !== "all") list = list.filter(t => t.sectionId === ui.sec);
  if (ui.owner !== "all") list = list.filter(t => t.owner === ui.owner);
  if (ui.taskFilter === "open") list = list.filter(t => !t.done);
  if (ui.taskFilter === "done") list = list.filter(t => t.done);
  if (ui.taskFilter === "late") list = list.filter(isLate);
  list.sort(sortTasks);

  const cur = secs.find(s => s.id === ui.sec);
  const quick = secId => `<form class="quick" data-form="quickTask" data-sec="${esc(secId)}">
      <input class="input" id="qa-${esc(secId)}" placeholder="Pridať úlohu do „${esc(sectionName(secId))}“ a stlačiť Enter…" aria-label="Nová úloha">
      <select class="input" id="qo-${esc(secId)}" aria-label="Kto">${opt([["AB", "Spolu"], ["A", nameA()], ["B", nameB()]], secId === "s-zenich" ? "A" : secId === "s-nevesta" ? "B" : "AB")}</select>
      <button class="btn sm" type="submit">Pridať</button></form>`;

  let body = "";
  const filterEmpty = `<div class="empty">Tomuto filtru nezodpovedá žiadna úloha.</div>`;
  if (ui.taskGroup === "sections") {
    const groups = ui.sec === "all" ? secs : [cur];
    body = groups.map(sec => {
      const items = list.filter(t => t.sectionId === sec.id);
      const [d, n] = prog(sec.id);
      return `<section class="group"><div class="group-h"><h3>${esc(sec.name)}</h3><div class="r"><span class="num">${d}/${n} hotovo</span><span class="bar"><i class="sage" style="width:${pct(d, n)}%"></i></span>
          <button class="btn sm ghost" type="button" data-act="editSection" data-id="${esc(sec.id)}">Upraviť sekciu</button></div></div>
        <div class="list">${items.map(t => taskRow(t)).join("") || (n ? filterEmpty : `<div class="empty">Sekcia je zatiaľ prázdna.</div>`)}${quick(sec.id)}</div></section>`;
    }).join("");
  } else if (ui.taskGroup === "weeks") {
    const thisWeek = +weekStart(today());
    const weeks = new Map(), none = [];
    list.forEach(t => { const d = effDue(t); if (!d) { none.push(t); return; } const k = +weekStart(d); if (!weeks.has(k)) weeks.set(k, []); weeks.get(k).push(t); });
    const group = (title, badge, items) => `<section class="group"><div class="group-h"><h3>${esc(title)}</h3><div class="r">${badge}<span>${items.length} ${plural(items.length, "úloha", "úlohy", "úloh")}</span></div></div>
        <div class="list">${items.map(t => taskRow(t, { showSection: ui.sec === "all" })).join("")}</div></section>`;
    body = [...weeks.keys()].sort((a, b) => a - b).map(k => {
      return group(weekTitle(new Date(k)), k === thisWeek ? `<span class="pill sage">Tento týždeň</span>` : "", weeks.get(k).sort((a, b) => effDue(a) - effDue(b) || sortTasks(a, b)));
    }).join("") + (none.length ? group("Bez termínu", "", none) : "");
    if (!body) body = `<div class="list">${filterEmpty}</div>`;
  } else {
    body = PHASES.map(p => {
      const items = list.filter(t => (t.phase || "x") === p.key);
      if (!items.length) return "";
      const pd = phaseDue(p.key);
      return `<section class="group"><div class="group-h"><h3>${esc(p.label)}</h3><div class="r">${pd ? `<span>do ${esc(fmtD(pd))}</span>` : ""}<span>${items.length} ${plural(items.length, "úloha", "úlohy", "úloh")}</span></div></div>
        <div class="list">${items.map(t => taskRow(t, { showSection: ui.sec === "all" })).join("")}</div></section>`;
    }).join("") || `<div class="list">${filterEmpty}</div>`;
  }
  const late = S.tasks.filter(isLate).length;
  const seg = (k, l) => `<button type="button" data-act="taskFilter" data-v="${k}" aria-pressed="${ui.taskFilter === k}">${l}</button>`;
  return `<div class="cl">
    <aside class="side" aria-label="Sekcie checklistu">${sideBtn("all", "Všetky úlohy")}<div class="lbl">Sekcie</div>${secs.map(s => sideBtn(s.id, s.name)).join("")}
      <button type="button" class="add" data-act="addSection">+ Nová sekcia</button></aside>
    <div>
      <div class="page-head"><div><h2>${esc(cur ? cur.name : "Všetky úlohy")}</h2>
        <p>${wDate() ? "Termíny sa počítajú od dátumu svadby; úlohe môžete dať aj vlastný dátum." : "Zadajte dátum svadby v Nastaveniach a úlohy dostanú termíny."}</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${planPending() ? `<button class="btn" type="button" data-act="applyPlan">Naplánovať po týždňoch</button>` : ""}<button class="btn" type="button" data-act="ics" ${icsAny() ? "" : "disabled"}>Do kalendára</button><button class="btn primary" type="button" data-act="addTask">+ Nová úloha</button></div></div>
      <div class="toolbar"><div class="grp">
        <div class="seg" role="group" aria-label="Stav úloh">${seg("open", "Nesplnené")}${seg("late", "Po termíne" + (late ? ` (${late})` : ""))}${seg("done", "Hotové")}${seg("all", "Všetky")}</div>
        <select class="input" id="ownerSel" data-act="owner" aria-label="Kto">${opt([["all", "Ženích aj nevesta"], ["A", "Ženích – " + nameA()], ["B", "Nevesta – " + nameB()], ["AB", "Spoločné"]], ui.owner)}</select></div>
        <div class="seg" role="group" aria-label="Zoskupenie"><button type="button" data-act="taskGroup" data-v="sections" aria-pressed="${ui.taskGroup === "sections"}">Podľa sekcií</button><button type="button" data-act="taskGroup" data-v="time" aria-pressed="${ui.taskGroup === "time"}">Podľa času</button><button type="button" data-act="taskGroup" data-v="weeks" aria-pressed="${ui.taskGroup === "weeks"}">Po týždňoch</button></div>
      </div>
      ${ui.taskFilter === "late" ? lateBar() : ""}${body}
    </div></div>`;
}

/* Týždenný plán (js/plan.js): úlohám zo šablóny dá termín týždňa a doplní nové kroky.
   Nové úlohy majú pevné id, takže pridanie u oboch partnerov naraz nevytvorí duplicity. */
// fáza checklistu podľa termínu (bez dátumu svadby sa počíta k polovici septembra 2027)
function phaseOf(d) {
  const W = wDate() || new Date(2027, 8, 15);
  for (const p of PHASES) {
    if (p.m === undefined && p.d === undefined) continue;
    const b = p.m !== undefined ? new Date(W.getFullYear(), W.getMonth() + p.m, W.getDate()) : new Date(W.getFullYear(), W.getMonth(), W.getDate() + p.d);
    if (d <= b) return p.key;
  }
  return "po";
}
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// nesplnené úlohy z minulých týždňov → nedeľa tohto týždňa
const lateTasks = () => { const mon = weekStart(today()); return S.tasks.filter(t => !t.done && effDue(t) && effDue(t) < mon); };
function moveLate() {
  const list = lateTasks(); if (!list.length) return;
  const mon = weekStart(today());
  let end = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  const W = wDate(); if (W && end >= W) end = new Date(W.getFullYear(), W.getMonth(), W.getDate() - 1);
  if (!confirm(`Presunúť ${list.length} ${plural(list.length, "nesplnenú úlohu", "nesplnené úlohy", "nesplnených úloh")} z minulých týždňov na tento týždeň (termín ${fmtD(end)})?`)) return;
  list.forEach(t => { t.due = iso(end); t.phase = phaseOf(end); });
  save(); render();
  toast(`Presunuté na tento týždeň: ${list.length} ${plural(list.length, "úloha", "úlohy", "úloh")}`);
}
const lateBar = () => { const n = lateTasks().length; return n ? `<div class="late-bar"><span><b>${n}</b> ${plural(n, "nesplnená úloha", "nesplnené úlohy", "nesplnených úloh")} z minulých týždňov</span><button class="btn sm" type="button" data-act="moveLate">Presunúť na tento týždeň</button></div>` : ""; };
const planPending = () => !!window.WEEKLY_PLAN && num(S.settings.weeklyPlan) < window.WEEKLY_PLAN.version;
function applyWeeklyPlan() {
  const P = window.WEEKLY_PLAN;
  if (!P || !confirm("Pridať týždenný plán?\n\nÚlohy zo šablóny dostanú termín konkrétneho týždňa a pribudnú podrobné kroky. Úlohy, ktoré sú hotové, majú vlastný termín alebo ste ich premenovali, ostanú bez zmeny.")) return;
  const W = wDate() || new Date(2027, 8, 15);
  let dated = 0, added = 0, kept = 0, order = Date.now();
  P.items.forEach(it => {
    const [y, m, d] = it.w.split("-").map(Number);
    let end = new Date(y, m - 1, d + 6); // nedeľa
    if (wDate() && end >= wDate()) end = new Date(W.getFullYear(), W.getMonth(), W.getDate() - 1); // najneskôr deň pred svadbou
    if (it.id) {
      if (S.tasks.some(t => t.id === it.id)) return;
      const sec = S.sections.some(x => x.id === it.s) ? it.s : (S.sections[0] || {}).id;
      S.tasks.push({ id: it.id, sectionId: sec, title: it.t, phase: phaseOf(end), owner: it.o || "AB", note: it.n || "", due: iso(end), done: false, order: ++order });
      added++;
    } else {
      const t = S.tasks.find(x => x.title === it.t && !x.done && !x.due);
      if (!t) { kept++; return; }
      t.due = iso(end); t.phase = phaseOf(end);
      if (it.n && !t.note) t.note = it.n;
      dated++;
    }
  });
  S.settings.weeklyPlan = P.version;
  ui.sec = "all"; ui.taskGroup = "weeks";
  save(); render();
  toast(`Termín týždňa dostalo ${dated} ${plural(dated, "úloha", "úlohy", "úloh")}, pribudlo ${added} ${plural(added, "nová", "nové", "nových")}${kept ? `, ${kept} bez zmeny` : ""}.`);
}

/* ---------- Prílohy (Supabase Storage, súkromný bucket „prilohy“, supabase/storage.sql) ----------
   Položka má files: [{ id, path, thumb, name, type, size, at, by }]. Fotky sa pred nahraním zmenšia
   (max. 2000 px) a dostanú náhľad (480 px). Odkazy na súbory sú podpísané na hodinu. */
const BUCKET = "prilohy";
const FILE_OK = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;
const FILE_MAX = 20 * 1024 * 1024;
const FILE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,application/pdf";
const urlCache = new Map(); // cesta → { url, exp }
const filesOf = it => Array.isArray(it && it.files) ? it.files : [];
const isImg = f => /^image\//.test(f.type);
const clipPill = it => filesOf(it).length ? `<span class="pill line clip" title="Prílohy">${ICON.clip}<span>${filesOf(it).length}</span></span>` : "";
const thumbBtn = f => isImg(f)
  ? `<button class="thumb" type="button" data-act="openFile" data-path="${esc(f.path)}" title="${esc(f.name)}"><img data-thumb="${esc(f.thumb || f.path)}" alt="${esc(f.name)}"></button>`
  : `<button class="thumb pdf" type="button" data-act="openFile" data-path="${esc(f.path)}" title="${esc(f.name)}"><b>PDF</b><span>${esc(f.name)}</span></button>`;
function filesStrip(it, max = 4) {
  const fs = filesOf(it); if (!fs.length) return "";
  return `<div class="thumbs">${fs.slice(0, max).map(thumbBtn).join("")}${fs.length > max ? `<span class="thumb more">+${fs.length - max}</span>` : ""}</div>`;
}
function filesBlock(col, it) {
  return `<div class="files" data-col="${col}" data-id="${esc(it.id)}">
    <div class="thumbs">${filesOf(it).map(f => `<div class="file">${thumbBtn(f)}<button class="file-del" type="button" data-act="delFile" data-col="${col}" data-id="${esc(it.id)}" data-f="${esc(f.id)}" aria-label="Zmazať prílohu ${esc(f.name)}">×</button></div>`).join("")}</div>
    <div class="files-add"><label class="btn sm">${ICON.clip}<span>Pridať fotku alebo PDF</span><input class="vh" type="file" multiple accept="${FILE_ACCEPT}" data-upload="${col}" data-id="${esc(it.id)}"></label><span class="small muted files-msg" role="status"></span></div>
  </div>`;
}
const filesField = (col, it) => ({ k: "_files", type: "custom", full: true, render: () => `<div class="files-l">Prílohy</div>${it ? filesBlock(col, it) : `<p class="small muted" style="margin:4px 0 0">Prílohy pridáte po uložení.</p>`}`, read: () => ({}) });
function refreshFiles(col, id) {
  const it = (S[col] || []).find(x => x.id === id);
  document.querySelectorAll(`.files[data-col="${col}"][data-id="${CSS.escape(id)}"]`).forEach(el => { if (it) el.outerHTML = filesBlock(col, it); });
  if (!modalOpen) render(); else hydrateFiles();
}
async function hydrateFiles() {
  const imgs = [...document.querySelectorAll("img[data-thumb]")], btns = [...document.querySelectorAll("[data-act=openFile]")];
  if (!imgs.length && !btns.length) return;
  if (!sync.client) { imgs.forEach(i => i.closest(".thumb").classList.add("off")); return; }
  const now = Date.now(), need = new Set();
  imgs.forEach(i => need.add(i.dataset.thumb)); btns.forEach(b => need.add(b.dataset.path));
  [...need].forEach(p => { const c = urlCache.get(p); if (c && c.exp > now + 60000) need.delete(p); });
  if (need.size) {
    const { data, error } = await sync.client.storage.from(BUCKET).createSignedUrls([...need], 3600);
    if (!error) data.forEach(d => { if (d.signedUrl) urlCache.set(d.path, { url: d.signedUrl, exp: now + 3600e3 }); });
  }
  document.querySelectorAll("img[data-thumb]").forEach(i => { const c = urlCache.get(i.dataset.thumb); if (c) { if (i.getAttribute("src") !== c.url) i.src = c.url; } else i.closest(".thumb").classList.add("missing"); });
}
function openFile(path) {
  const c = urlCache.get(path);
  if (c && c.exp > Date.now()) { window.open(c.url, "_blank", "noopener"); return; }
  if (!sync.client) { toast("Prílohy sa dajú otvoriť len s pripojením na internet."); return; }
  const w = window.open("", "_blank"); // otvoriť hneď (inak to Safari zablokuje), adresu doplniť po podpísaní
  sync.client.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data, error }) => {
    if (error || !data) { if (w) w.close(); toast("Súbor sa nepodarilo otvoriť. Možno už bol zmazaný."); return; }
    urlCache.set(path, { url: data.signedUrl, exp: Date.now() + 3600e3 });
    if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl;
  });
}
// fotka → JPEG s max. stranou `max` px
async function shrink(file, max, quality) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("toBlob")), "image/jpeg", quality));
}
async function uploadFiles(col, id, files) {
  const msg = () => document.querySelector(`.files[data-col="${col}"][data-id="${CSS.escape(id)}"] .files-msg`);
  const say = t => { const m = msg(); if (m) m.textContent = t; };
  if (!sync.client) { toast("Prílohy sa dajú pridať len s pripojením k spoločnej databáze."); return; }
  const bad = files.filter(f => !FILE_OK.test(f.type) || f.size > FILE_MAX);
  if (bad.length) toast(`${bad.map(f => f.name).join(", ")}: povolené sú fotky (JPEG, PNG, WebP, GIF) a PDF do 20 MB.`);
  const ok = files.filter(f => !bad.includes(f));
  const store = sync.client.storage.from(BUCKET);
  let done = 0;
  for (const file of ok) {
    say(`Nahrávam ${done + 1} z ${ok.length}…`);
    try {
      const fid = uid("f"), base = `${col}/${id}/${fid}`;
      let blob = file, thumb = null;
      if (/^image\/(jpeg|png|webp)$/.test(file.type)) {
        try { blob = await shrink(file, 2000, 0.85); thumb = await shrink(file, 480, 0.75); } catch (e) { blob = file; thumb = null; }
      }
      const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "application/pdf" ? "pdf" : (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${base}.${ext}`, thumbPath = thumb ? `${base}.nahlad.jpg` : "";
      const up = await store.upload(path, blob, { contentType: blob.type, upsert: false });
      if (up.error) throw up.error;
      if (thumb) { const t = await store.upload(thumbPath, thumb, { contentType: "image/jpeg", upsert: false }); if (t.error) throw t.error; }
      const it = (S[col] || []).find(x => x.id === id);
      if (!it) { store.remove([path, thumbPath].filter(Boolean)); break; } // položku medzitým zmazali
      it.files = [...filesOf(it), { id: fid, path, thumb: thumbPath, name: file.name, type: blob.type, size: blob.size, at: Date.now(), by: me() }];
      save(); done++;
    } catch (e) { toast(`„${file.name}“ sa nepodarilo nahrať. Skúste znova.`); }
  }
  say(""); refreshFiles(col, id);
  if (done) toast(`Pridané prílohy: ${done}`);
}
async function delFile(col, id, fid) {
  const it = (S[col] || []).find(x => x.id === id); const f = filesOf(it).find(x => x.id === fid);
  if (!f || !confirm(`Zmazať prílohu „${f.name}“?`)) return;
  if (!sync.client) { toast("Prílohy sa dajú mazať len s pripojením na internet."); return; }
  const { error } = await sync.client.storage.from(BUCKET).remove([f.path, f.thumb].filter(Boolean));
  if (error) { toast("Prílohu sa nepodarilo zmazať. Skúste znova."); return; }
  it.files = filesOf(it).filter(x => x.id !== fid); save(); refreshFiles(col, id);
}
// pri zmazaní položky zmazať aj jej súbory (bez internetu ostanú v úložisku)
function dropFiles(items) {
  const paths = [].concat(...[].concat(items).map(it => filesOf(it).flatMap(f => [f.path, f.thumb]))).filter(Boolean);
  if (paths.length && sync.client) sync.client.storage.from(BUCKET).remove(paths).catch(() => { });
}

/* ---------- Online odpovede hostí (supabase/rsvp.sql, funkcia „rsvp“, odpoved.html) ----------
   Pozvánka dostane náhodný kľúč g.rsvpToken; plánovač zverejní do rsvp_invites len to, čo hosť uvidí
   (názov, mená osôb, termín, údaje o svadbe). Odpovede z rsvp_answers sa zapíšu do Hostí (g.rsvpAt). */
const QR_SRC = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
const QR_SRI = "sha384-mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1";
const RSVP_SEEN = "svadba-videne-odpovede";
const newToken = () => { const b = crypto.getRandomValues(new Uint8Array(16)); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const rsvpUrl = g => new URL(`odpoved.html#k=${g.rsvpToken}`, location.origin + location.pathname.replace(/[^/]*$/, "")).href;
const rsvpDeadline = () => { const W = wDate(); return W ? iso(new Date(W.getFullYear(), W.getMonth() - 1, W.getDate())) : null; };
const rsvpSeen = () => { try { return Number(localStorage.getItem(RSVP_SEEN)) || 0; } catch (e) { return 0; } };
function invitePayload(g) {
  const st = S.settings;
  return { token: g.rsvpToken, guest_id: g.id, title: g.name || "Pozvánka", people: g.people.map((p, i) => ({ id: p.id, name: personName(g, p, i) || `Hosť ${i + 1}`, kid: !!p.kid })),
    deadline: rsvpDeadline(), couple: { nameA: nameA(), nameB: nameB(), date: st.date || "", time: st.time || "", ceremony: st.ceremony || "", venue: st.venue || "", ...(isEve(g) ? { evening: true, eveningFrom: eveFrom() } : {}) } };
}
// zverejniť zmenené pozvánky a zmazať tie, ktorých pozvánka už neexistuje
// „svadba-odkazy“ = čo toto zariadenie naposledy zverejnilo
let rsvpPubTimer;
const publishInvitesSoon = () => { clearTimeout(rsvpPubTimer); rsvpPubTimer = setTimeout(publishInvites, 5000); };
async function publishInvites() {
  if (!sync.client || !S.guests.some(g => g.rsvpToken)) return true;
  let pub = {}; try { pub = JSON.parse(localStorage.getItem("svadba-odkazy") || "{}"); } catch (e) { }
  const { data, error } = await sync.client.from("rsvp_invites").select("token, guest_id");
  const rows = S.guests.filter(g => g.rsvpToken).map(invitePayload), edited = r => pub[r.token] !== JSON.stringify(r);
  if (error) return !rows.some(edited);
  const live = new Set(data.map(r => r.token)), keep = new Set(rows.map(r => r.token)), mine = new Map(S.guests.map(g => [g.id, g.rsvpToken]));
  const deleted = new Set((S.log || []).filter(l => l.col === "guests" && l.act === "del").map(l => l.item));
  // so zmazaným odkazom zanikne aj odpoveď hosťa, preto sa maže len:
  // starý odkaz pozvánky, ktorá má už iný, a odkaz pozvánky, o ktorej vieme, že bola zmazaná (neznámu mohol práve pridať partner)
  const gone = data.filter(r => !keep.has(r.token) && (mine.has(r.guest_id) ? mine.get(r.guest_id) : pub[r.token] || deleted.has(r.guest_id))).map(r => r.token);
  if (gone.length) { const { error } = await sync.client.from("rsvp_invites").delete().in("token", gone); if (error) return false; }
  // v databáze môže chýbať aj nezmenená pozvánka: bola zmazaná a potom obnovená z histórie alebo zo zálohy
  const changed = rows.filter(r => !live.has(r.token) || edited(r));
  if (changed.length) {
    const { error } = await sync.client.from("rsvp_invites").upsert(changed.map(r => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: "token" });
    if (error) return false;
  }
  try { localStorage.setItem("svadba-odkazy", JSON.stringify(Object.fromEntries(rows.map(r => [r.token, JSON.stringify(r)])))); } catch (e) { }
  return true;
}
// prevziať nové odpovede hostí do Hostí
async function pullAnswers() {
  if (!sync.client) return;
  const { data, error } = await sync.client.from("rsvp_answers").select("guest_id, answers, at");
  if (error || !data) return;
  sync.pendingAnswers = isEditing(); if (sync.pendingAnswers) return; // uloženie rozpísaného formulára by odpoveď prepísalo
  let n = 0;
  data.forEach(r => {
    const g = S.guests.find(x => x.id === r.guest_id), at = Date.parse(r.at), a = r.answers || {};
    if (!g || num(g.rsvpAt) >= at) return;
    (a.people || []).forEach(x => {
      const p = g.people.find(y => y.id === x.id); if (!p) return;
      if (x.rsvp) p.rsvp = x.rsvp;
      if (x.menu && !isEve(g)) p.menu = x.menu;
      // guestAl = čo naposledy napísal hosť. Alergiu, ktorú sme zapísali alebo spresnili my, prázdne ani nezmenené pole hosťa nezmaže
      const al = x.allergies || "", cur = p.allergies || "";
      p.allergies = cur === (p.guestAl || "") ? al : joinAllergies(cur, al);
      p.guestAl = al;
      if (!p.kid) p.drinks = Array.isArray(x.drinks) ? x.drinks : [];
    });
    g.rsvp = g.people.some(p => p.rsvp === "pride") ? "pride" : "nepride";
    g.lodging = !!a.lodging; g.nights = a.lodging ? (a.nights || 1) : ""; g.transport = !!a.transport;
    g.rsvpNote = a.note || ""; g.rsvpAt = at;
    n++;
  });
  if (n) { trackAs = "G"; save(); trackAs = ""; render(); }
}
function rsvpCard() {
  const list = S.guests.filter(g => num(g.rsvpAt) > rsvpSeen()).sort((a, b) => b.rsvpAt - a.rsvpAt);
  if (!list.length) return "";
  const line = g => { const yes = g.people.filter(p => effRsvp(g, p) === "pride").length, no = g.people.length - yes;
    return `<li><span><b>${esc(g.name)}</b> – ${yes ? `${yes} ${plural(yes, "príde", "prídu", "príde")}` : ""}${yes && no ? ", " : ""}${no ? `${no} ${plural(no, "nepríde", "neprídu", "nepríde")}` : ""}${g.rsvpNote ? `<br><span class="muted">„${esc(g.rsvpNote)}“</span>` : ""}</span><span class="muted small">${esc(whenTxt(g.rsvpAt))}</span></li>`; };
  return `<section class="card pad changes" aria-labelledby="rsTitle"><div class="ch-h"><h2 id="rsTitle">Nové odpovede od hostí</h2><button class="btn sm" type="button" data-act="seenRsvp">Videl${fem(me())} som</button></div>
    <ul class="ch-list">${list.slice(0, 8).map(line).join("")}${list.length > 8 ? `<li class="muted small">a ďalších ${list.length - 8}</li>` : ""}</ul></section>`;
}
// pozvánky s odkazom, ktoré ešte neodpovedali (ani nemajú ručne zapísané Príde / Nepríde)
const unanswered = () => S.guests.filter(g => g.rsvpToken && !num(g.rsvpAt) && !g.people.some(p => ["pride", "nepride"].includes(effRsvp(g, p)))).sort((a, b) => a.name.localeCompare(b.name, "sk"));
function unansweredCard() {
  const list = unanswered(); if (!list.length) return "";
  const dl = rsvpDeadline(), MAX = 5, shown = ui.rsvpAll ? list : list.slice(0, MAX);
  return `<section class="card pad changes unans" aria-labelledby="unTitle"><div class="ch-h"><h2 id="unTitle">Ešte neodpovedali (${list.length})</h2>${dl ? `<span class="muted small">Termín odpovedí ${esc(fmtD(dl))}</span>` : ""}</div>
    <ul class="ch-list">${shown.map(g => `<li><span><b>${esc(g.name || "Pozvánka")}</b></span><span class="un-acts"><button class="btn sm" type="button" data-act="rsvpCopy" data-id="${esc(g.id)}">Kopírovať</button>${navigator.share ? `<button class="btn sm" type="button" data-act="rsvpShare" data-id="${esc(g.id)}">Poslať</button>` : ""}</span></li>`).join("")}
    ${list.length > MAX ? `<li class="un-more"><span class="muted small">${ui.rsvpAll ? "" : `a ďalších ${list.length - MAX}`}</span><button class="btn sm ghost" type="button" data-act="rsvpAll">${ui.rsvpAll ? "Zobraziť menej" : "Zobraziť všetky"}</button></li>` : ""}</ul></section>`;
}
async function rsvpLinks() {
  if (!sync.client) { toast("Odkazy pre hostí fungujú len s pripojením k spoločnej databáze."); return; }
  historyShell(`<p class="muted">Načítavam…</p>`); $("modalTitle").textContent = "Odkazy na odpoveď";
  if (S.guests.some(g => !g.rsvpToken)) {
    // po návrate k staršiemu stavu môže mať pozvánka odkaz už rozdaný, vtedy ostane ten istý
    const { data, error } = await sync.client.from("rsvp_invites").select("token, guest_id");
    if (!modalOpen) return;
    if (error) { $("modal").querySelector("p").outerHTML = `<p class="err">Nové odkazy sa nepodarilo vytvoriť. Skontrolujte pripojenie a či je v Supabase spustený súbor supabase/rsvp.sql.</p>`; return; }
    const old = new Map(data.map(r => [r.guest_id, r.token]));
    S.guests.forEach(g => { if (!g.rsvpToken) g.rsvpToken = old.get(g.id) || newToken(); });
    save();
  }
  const ok = await publishInvites();
  if (!modalOpen) return;
  if (!ok) { $("modal").querySelector("p").outerHTML = `<p class="err">Odkazy sa nepodarilo zverejniť. Je v Supabase spustený súbor supabase/rsvp.sql?</p>`; return; }
  const dl = rsvpDeadline();
  const rows = S.guests.slice().sort((a, b) => a.name.localeCompare(b.name, "sk")).map(g => `<div class="row r2"><div><span class="t" style="cursor:default">${esc(g.name)}</span><span class="sub">${g.rsvpAt ? `Odpovedali ${esc(whenTxt(g.rsvpAt))}` : "Zatiaľ bez odpovede"}</span></div>
    <div class="meta"><button class="btn sm" type="button" data-act="rsvpCopy" data-id="${esc(g.id)}">Kopírovať</button>${navigator.share ? `<button class="btn sm" type="button" data-act="rsvpShare" data-id="${esc(g.id)}">Poslať</button>` : ""}</div></div>`).join("");
  $("modal").innerHTML = `<h2 id="modalTitle">Odkazy na odpoveď</h2>
    <p class="muted small">Každá pozvánka má vlastný odkaz. Hosť v ňom vidí len svoje mená a potvrdí účasť, menu, alergie, alkohol, ubytovanie a odvoz${dl ? ` do ${esc(fmtD(dl))}` : ""}. Odpovede sa samy zapíšu do Hostí.${dl ? "" : " Termín sa nastaví mesiac pred svadbou, keď zadáte dátum svadby."}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><a class="btn primary" href="#qr" data-act="closeModal">QR kódy na tlač</a></div>
    <div class="list hist">${rows}</div>
    <div class="actions"><div class="r"><button class="btn" type="button" data-act="closeModal">Zavrieť</button></div></div>`;
}
async function rsvpCopy(g) {
  try { await navigator.clipboard.writeText(rsvpUrl(g)); toast(`Odkaz pre „${g.name}“ je skopírovaný`); }
  catch (e) { prompt("Skopírujte odkaz:", rsvpUrl(g)); }
}
function rsvpShare(g) {
  const c = S.settings, text = `Ahoj, pozývame vás na našu svadbu${c.date ? ` ${fmtD(c.date)}` : ""}. Potvrďte nám, prosím, účasť tu:`;
  navigator.share({ title: `Svadba ${nameA()} & ${nameB()}`, text, url: rsvpUrl(g) }).catch(() => { });
}
let qrLoading = null;
function loadQr() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!qrLoading) qrLoading = new Promise((res, rej) => {
    const sc = document.createElement("script"); sc.src = QR_SRC; sc.integrity = QR_SRI; sc.crossOrigin = "anonymous";
    sc.onload = () => window.qrcode ? res(window.qrcode) : rej(new Error("qr")); sc.onerror = () => { qrLoading = null; sc.remove(); rej(new Error("qr")); };
    document.head.appendChild(sc);
  });
  return qrLoading;
}
function vQr() {
  const list = S.guests.filter(g => g.rsvpToken).sort((a, b) => a.name.localeCompare(b.name, "sk"));
  const dl = rsvpDeadline();
  setTimeout(async () => {
    try { const q = await loadQr(); document.querySelectorAll(".qr-img[data-url]").forEach(el => { const c = q(0, "M"); c.addData(el.dataset.url); c.make(); el.innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }); }
    catch (e) { toast("QR kódy sa nepodarilo pripraviť. Skontrolujte pripojenie na internet."); }
  }, 0);
  return `<div class="page-head no-print"><div><h2>QR kódy na pozvánky</h2><p>Vytlačte, vystrihnite a vložte do pozvánok. Každý kód patrí jednej pozvánke.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#hostia">Späť na hostí</a><button class="btn primary" type="button" data-act="printSeating" ${list.length ? "" : "disabled"}>Tlačiť</button></div></div>
    ${list.length ? `<div class="qr-grid">${list.map(g => `<div class="qr-card"><div class="qr-img" data-url="${esc(rsvpUrl(g))}" role="img" aria-label="QR kód pre ${esc(g.name)}"></div>
      <div class="qr-t">${esc(g.name)}</div><div class="qr-s">Potvrďte účasť${dl ? ` do ${esc(fmtD(dl))}` : ""}: naskenujte kód fotoaparátom</div></div>`).join("")}</div>`
      : `<div class="list"><div class="empty">Najprv v Hostiach otvorte „Odkazy na odpoveď“, tým sa odkazy vytvoria.</div></div>`}`;
}

/* ---------- Zasadací poriadok ----------
   S.seatTables = [{ id, name, seats }], osoba má p.seat = id stola. Usádza sa ťuknutím: vybrať hostí, potom stôl. */
const seatTable = id => S.seatTables.find(t => t.id === id);
const seatNamesOf = g => [...new Set(g.people.map(p => (seatTable(p.seat) || {}).name).filter(Boolean))].join(", ");
const attending = () => allPeople().filter(x => x.r !== "nepride");
const seatKey = (g, p) => `${g.id}:${p.id}`;
const seatSel = new Set(); // vybraní hostia (g.id:p.id)
function vSeating() {
  const people = attending();
  const unseated = people.filter(x => !seatTable(x.p.seat));
  const at = id => allPeople().filter(x => x.p.seat === id);
  const seatedN = people.length - unseated.length, places = S.seatTables.reduce((n, t) => n + num(t.seats), 0);
  [...seatSel].forEach(k => { if (!allPeople().some(x => seatKey(x.g, x.p) === k)) seatSel.delete(k); });
  const chip = (x, full) => { const k = seatKey(x.g, x.p); const sp = isEve(x.g) ? "večer" : x.p.menu && x.p.menu !== "standard" ? lbl(MENU, x.p.menu) : "";
    return `<button type="button" class="chip-p ${seatSel.has(k) ? "sel" : ""} ${x.r === "nepride" ? "no" : ""}" data-act="seatPick" data-v="${esc(k)}" aria-pressed="${seatSel.has(k)}">${esc(full ? personFullName(x.g, x.p, x.i) : personName(x.g, x.p, x.i))}${x.p.kid ? `<span class="tag">dieťa</span>` : ""}${sp ? `<span class="tag">${esc(sp)}</span>` : ""}${x.r === "nepride" ? `<span class="tag">nepríde</span>` : ""}</button>`; };
  const byInv = new Map(); unseated.forEach(x => { if (!byInv.has(x.g.id)) byInv.set(x.g.id, { g: x.g, list: [] }); byInv.get(x.g.id).list.push(x); });
  const side = `<aside class="seat-free card pad" aria-label="Neusadení hostia"><h3>Neusadení <span class="muted">(${unseated.length})</span></h3>
    ${byInv.size ? [...byInv.values()].sort((a, b) => a.g.name.localeCompare(b.g.name, "sk")).map(({ g, list }) => `<div class="seat-inv"><button type="button" class="seat-inv-h" data-act="seatPickInv" data-id="${esc(g.id)}">${esc(g.name)} <span class="muted small">· vybrať ${list.length > 1 ? `všetkých ${list.length}` : "1"}</span></button><div class="chips-p">${list.map(x => chip(x, false)).join("")}</div></div>`).join("")
      : `<p class="muted small">${people.length ? "Všetci prichádzajúci hostia sedia. 🎉" : "V záložke Hostia zatiaľ nie sú žiadni hostia."}</p>`}</aside>`;
  const card = (t, n) => {
    const list = at(t.id), cnt = list.filter(x => x.r !== "nepride").length, over = cnt > num(t.seats);
    return `<article class="card seat-t ${over ? "over" : ""}"><div class="seat-t-h"><button class="t" type="button" data-act="editSeatTable" data-id="${esc(t.id)}">${esc(t.name)}</button>
      <span class="pill ${over ? "crit" : cnt === num(t.seats) ? "sage" : "line"}">${cnt}/${num(t.seats)}</span></div>
      <div class="chips-p">${list.map(x => chip(x, true)).join("") || `<span class="muted small">Zatiaľ nikto</span>`}</div>
      ${seatSel.size ? `<button class="btn sm primary seat-here" type="button" data-act="seatHere" data-id="${esc(t.id)}">Posadiť sem (${seatSel.size})</button>` : ""}</article>`;
  };
  // tlač: zoznam podľa stolov pre sálu a abecedný zoznam pre tabuľu
  const printTables = S.seatTables.map(t => `<section class="pr-t"><h3>${esc(t.name)}</h3><ol>${at(t.id).filter(x => x.r !== "nepride").map(x => `<li>${esc(personFullName(x.g, x.p, x.i))}${x.p.kid ? " (dieťa)" : ""}${isEve(x.g) ? " – večerný hosť" : x.p.menu && x.p.menu !== "standard" ? ` – ${esc(lbl(MENU, x.p.menu))}` : ""}${x.p.allergies ? ` – ${esc(x.p.allergies)}` : ""}</li>`).join("")}</ol></section>`).join("");
  const alpha = people.filter(x => seatTable(x.p.seat)).map(x => [personFullName(x.g, x.p, x.i), seatTable(x.p.seat).name]).sort((a, b) => a[0].localeCompare(b[0], "sk"));
  return `<div class="page-head no-print"><div><h2>Zasadací poriadok</h2><p>Ťuknite na hosťa (alebo na názov pozvánky) a potom na „Posadiť sem“ pri stole.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-act="printSeating" ${seatedN ? "" : "disabled"}>Tlačiť</button><a class="btn" href="#menovky">Menovky</a><a class="btn" href="#sala">Podklady pre sálu</a><a class="btn" href="sala.html">3D sála</a><button class="btn" type="button" data-act="addSeatTables">+ Viac stolov</button><button class="btn primary" type="button" data-act="addSeatTable">+ Stôl</button></div></div>
    <p class="seat-sum no-print">Usadení <b>${seatedN}</b> z ${people.length} · stoly ${S.seatTables.length} · miesta ${places}${places && places < people.length ? ` · <span class="crit-t">chýba ${people.length - places} ${plural(people.length - places, "miesto", "miesta", "miest")}</span>` : ""}</p>
    <div class="seat-wrap no-print">${side}<div class="seat-tables">${S.seatTables.map(card).join("") || `<div class="list"><div class="empty">Zatiaľ žiadne stoly.<br><button class="btn primary" type="button" data-act="addSeatTables">Pridať stoly</button></div></div>`}</div></div>
    ${seatSel.size ? `<div class="seat-bar no-print" role="status"><span>Vybraní: <b>${seatSel.size}</b> – ťuknite na „Posadiť sem“ pri stole</span><span style="display:flex;gap:8px">${[...seatSel].some(k => { const x = allPeople().find(y => seatKey(y.g, y.p) === k); return x && seatTable(x.p.seat); }) ? `<button class="btn sm" type="button" data-act="seatClear">Postaviť od stola</button>` : ""}<button class="btn sm ghost" type="button" data-act="seatCancel">Zrušiť výber</button></span></div>` : ""}
    <div class="print-only"><h2>Zasadací poriadok – ${esc(nameA())} &amp; ${esc(nameB())}</h2><div class="pr-grid">${printTables}</div>
      <h2 class="pr-break">Kto kde sedí</h2><table class="pr-alpha"><tbody>${alpha.map(([n, t]) => `<tr><td>${esc(n)}</td><td>${esc(t)}</td></tr>`).join("")}</tbody></table></div>`;
}
/* Menovky: prekladacie kartičky 105 × 74 mm (8 na A4), meno na oboch stranách, poradie podľa stolov. */
function vPlaceCards() {
  const people = attending().map(x => ({ ...x, t: seatTable(x.p.seat) }))
    .sort((a, b) => (a.t ? S.seatTables.indexOf(a.t) : 1e9) - (b.t ? S.seatTables.indexOf(b.t) : 1e9) || personFullName(a.g, a.p, a.i).localeCompare(personFullName(b.g, b.p, b.i), "sk"));
  const orn = `<svg class="pc-orn" viewBox="0 0 120 16" aria-hidden="true"><path d="M2 8H46M74 8H118" stroke="#c4577f" stroke-width="1"/><path d="M60 2c-5 0-8 3-8 6s3 6 8 6 8-3 8-6-3-6-8-6z" fill="none" stroke="#c4577f" stroke-width="1"/><circle cx="60" cy="8" r="1.6" fill="#c4577f"/><circle cx="49" cy="8" r="1" fill="#c4577f"/><circle cx="71" cy="8" r="1" fill="#c4577f"/></svg>`;
  const size = n => n.length > 22 ? " xs" : n.length > 15 ? " sm" : "";  // dlhé mená menším písmom, aby sa zmestili na riadok
  const face = x => { const n = personName(x.g, x.p, x.i); return `<div class="pc-face"><div class="pc-name${size(n)}">${esc(n)}</div>${orn}${x.t ? `<div class="pc-table">${esc(x.t.name)}</div>` : ""}</div>`; };
  const pages = []; for (let i = 0; i < people.length; i += 8) pages.push(people.slice(i, i + 8));
  return `<div class="page-head no-print"><div><h2>Menovky</h2><p>${people.length} ${plural(people.length, "menovka", "menovky", "menoviek")} (8 na stranu A4). Vystrihnite po prerušovaných čiarach a preložte v strede, meno je na oboch stranách. Kto nepríde, menovku nemá.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#stoly">Späť</a><button class="btn primary" type="button" data-act="printSeating" ${people.length ? "" : "disabled"}>Tlačiť</button></div></div>
    ${people.length ? pages.map(pg => `<div class="pc-page">${pg.map(x => `<div class="pc-card"><div class="pc-back">${face(x)}</div><div class="pc-front">${face(x)}</div></div>`).join("")}</div>`).join("")
      : `<div class="list"><div class="empty">V Hostiach zatiaľ nie sú prichádzajúci hostia.</div></div>`}`;
}
/* Podklady pre sálu: počty jedál, diéty a alergie po stoloch, ubytovanie, odvoz a odhad alkoholu. */
function vVenueSheet() {
  const people = attending(), ok = people.filter(x => x.r === "pride"), kids = people.filter(x => x.p.kid);
  const cnt = (list, pairs, f) => pairs.map(([k, l]) => [l, list.filter(x => f(x) === k).length]).filter(x => x[1]);
  const line = rows => rows.map(([l, n]) => `<tr><td>${esc(l)}</td><td class="r num">${n}</td></tr>`).join("");
  const dinner = people.filter(x => !isEve(x.g)), eve = people.length - dinner.length;
  const special = x => isEve(x.g) ? ["večerný hosť, bez večere", x.p.allergies].filter(Boolean).join(" · ") : [x.p.kid ? `dieťa${kidAge(x.p) ? " " + kidAge(x.p) : ""}` : "", x.p.menu && x.p.menu !== "standard" ? lbl(MENU, x.p.menu) : "", (x.p.portion || "cela") !== "cela" ? lbl(PORTIONS, x.p.portion) : "", x.p.allergies].filter(Boolean).join(" · ");
  const tableBlock = (name, list) => `<section class="vs-t"><h3>${esc(name)} <span class="muted">· ${list.length} ${plural(list.length, "osoba", "osoby", "osôb")}</span></h3>
    <ul>${list.map(x => `<li>${esc(personFullName(x.g, x.p, x.i))}${special(x) ? ` – <b>${esc(special(x))}</b>` : ""}</li>`).join("")}</ul></section>`;
  const unseated = people.filter(x => !seatTable(x.p.seat));
  const lodging = S.guests.filter(g => g.lodging && g.people.some(p => effRsvp(g, p) !== "nepride"));
  const transport = S.guests.filter(g => g.transport && g.people.some(p => effRsvp(g, p) !== "nepride"));
  const drinks = drinkEstimate(people.filter(x => !x.p.kid)).filter(d => d.n);
  const st = S.settings;
  return `<div class="page-head no-print"><div><h2>Podklady pre sálu</h2><p>Prehľad pre kuchyňu a obsluhu. Počíta všetkých, ktorí neodmietli; potvrdených je ${ok.length} z ${people.length}.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#stoly">Späť</a><button class="btn primary" type="button" data-act="printSeating">Tlačiť</button></div></div>
    <div class="vs">
      <h2 class="vs-title">Svadba ${esc(nameA())} &amp; ${esc(nameB())}${st.date ? ` · ${esc(fmtD(st.date))}` : ""}${st.venue ? ` · ${esc(st.venue)}` : ""}</h2>
      <div class="vs-sum">
        <div class="card pad"><div class="k">Hostia spolu</div><div class="v num">${people.length}</div><div class="s">dospelí ${people.length - kids.length} · deti ${kids.length} · potvrdení ${ok.length}</div></div>
        ${eve ? `<div class="card pad"><div class="k">Večerní hostia</div><div class="v num">${eve}</div><div class="s">bez večere${eveFrom() ? ` · prichádzajú od ${esc(eveFrom())}` : ""}<br>na večeru ${dinner.length}</div></div>` : ""}
        <div class="card pad"><div class="k">Menu</div><table class="vs-tbl">${line(cnt(dinner, MENU, x => x.p.menu || "standard"))}</table></div>
        <div class="card pad"><div class="k">Porcie</div><table class="vs-tbl">${line(cnt(dinner, PORTIONS, x => x.p.portion || "cela"))}</table></div>
        ${drinks.length ? `<div class="card pad"><div class="k">Odhad alkoholu</div><table class="vs-tbl">${drinks.map(d => `<tr><td>${esc(d.label)}</td><td class="r num">${esc(String(Math.ceil(d.qty)))} ${esc(d.unit)}</td></tr>`).join("")}</table></div>` : ""}
      </div>
      ${people.some(x => (x.p.allergies || "").trim()) ? `<h3 class="vs-h">Alergie a diéty</h3><ul class="vs-list">${people.filter(x => (x.p.allergies || "").trim()).map(x => `<li>${esc(personFullName(x.g, x.p, x.i))}${seatTable(x.p.seat) ? ` (${esc(seatTable(x.p.seat).name)})` : ""}: <b>${esc(x.p.allergies)}</b></li>`).join("")}</ul>` : ""}
      <h3 class="vs-h">Po stoloch</h3>
      <div class="vs-grid">${S.seatTables.map(t => { const l = people.filter(x => x.p.seat === t.id); return l.length ? tableBlock(t.name, l) : ""; }).join("")}${unseated.length ? tableBlock("Zatiaľ bez stola", unseated) : ""}</div>
      ${lodging.length ? `<h3 class="vs-h">Ubytovanie</h3><ul class="vs-list">${lodging.map(g => `<li>${esc(g.name)}: ${g.people.filter(p => effRsvp(g, p) !== "nepride").length} ${plural(g.people.filter(p => effRsvp(g, p) !== "nepride").length, "osoba", "osoby", "osôb")}${num(g.nights) ? `, ${num(g.nights)} ${plural(num(g.nights), "noc", "noci", "nocí")}` : ""}</li>`).join("")}</ul>` : ""}
      ${transport.length ? `<h3 class="vs-h">Odvoz</h3><ul class="vs-list">${transport.map(g => `<li>${esc(g.name)}: ${g.people.filter(p => effRsvp(g, p) !== "nepride").length} ${plural(g.people.filter(p => effRsvp(g, p) !== "nepride").length, "osoba", "osoby", "osôb")}</li>`).join("")}</ul>` : ""}
    </div>`;
}
function seatTableForm(t) {
  const isNew = !t;
  openForm({
    title: isNew ? "Nový stôl" : "Upraviť stôl",
    values: t || { name: `Stôl ${S.seatTables.length + 1}`, seats: 8 },
    fields: [{ k: "name", label: "Názov", req: true, ph: "napr. Hlavný stôl, Stôl 3" }, { k: "seats", label: "Počet miest", type: "number" }],
    onSave: v => { v.seats = Math.max(1, Math.round(num(v.seats)) || 8); if (isNew) S.seatTables.push({ id: uid("st"), ...v }); else Object.assign(t, v); },
    onDelete: isNew ? null : () => { S.guests.forEach(g => g.people.forEach(p => { if (p.seat === t.id) delete p.seat; })); S.seatTables = S.seatTables.filter(x => x !== t); }
  });
}
function addSeatTablesForm() {
  openForm({
    title: "Pridať stoly", values: { count: 5, seats: 8 },
    fields: [{ k: "count", label: "Počet stolov", type: "number" }, { k: "seats", label: "Miest pri každom stole", type: "number" }],
    hint: "Stoly sa očíslujú (Stôl 1, Stôl 2, …). Názov a počet miest zmeníte ťuknutím na stôl.",
    saveLabel: "Pridať",
    onSave: v => {
      const n = Math.min(50, Math.max(1, Math.round(num(v.count)))), seats = Math.max(1, Math.round(num(v.seats)) || 8);
      let k = 0; // prvé voľné čísla
      for (let i = 0; i < n; i++) { k++; while (S.seatTables.some(t => t.name === `Stôl ${k}`)) k++; S.seatTables.push({ id: uid("st"), name: `Stôl ${k}`, seats }); }
    }
  });
}
function seatPeople(tableId) {
  const keys = [...seatSel];
  S.guests.forEach(g => g.people.forEach(p => { if (keys.includes(seatKey(g, p))) { if (tableId) p.seat = tableId; else delete p.seat; } }));
  seatSel.clear(); save(); render();
}

/* ---------- Ponuky: porovnanie sál a dodávateľov ---------- */
const OFFER_STATUS = [["tip", "Tip"], ["oslovene", "Oslovené"], ["ponuka", "Ponuka prišla"], ["obhliadka", "Obhliadka / stretnutie"], ["vybrane", "Vybrané"], ["zamietnute", "Zamietnuté"]];
const OFFER_UNITS = [["spolu", "Spolu"], ["osoba", "Na osobu"]];
// kategória ponuky → položka a kategória v Rozpočte
const OFFER_CATS = [["Sála", "Prenájom sály", "Sála a catering"], ["Catering / menu", "Menu", "Sála a catering"], ["Torta", "Torta", "Sála a catering"],
  ["Fotograf", "Fotograf", "Foto a video"], ["Kameraman", "Kameraman", "Foto a video"], ["Fotokútik", "Fotokútik", "Foto a video"],
  ["Hudba / DJ", "DJ / kapela", "Hudba a program"], ["Starejší", "Starejší", "Hudba a program"],
  ["Florista", "Kytica a pierka", "Kvety a výzdoba"], ["Výzdoba", "Výzdoba sály", "Kvety a výzdoba"],
  ["Šaty", "Šaty", "Nevesta"], ["Účes a líčenie", "Účes a líčenie", "Nevesta"], ["Oblek", "Oblek", "Ženích"], ["Obrúčky", "Obrúčky", "Obrad"],
  ["Svadobné auto", "Svadobné auto", "Doprava a ubytovanie"], ["Ubytovanie hostí", "Ubytovanie hostí", "Doprava a ubytovanie"], ["Oznámenia", "Oznámenia a pozvánky", "Oznámenia a tlačoviny"]];
const catKey = c => String(c || "").trim().toLocaleLowerCase("sk");
const offerCat = o => String(o.cat || "").trim() || "Bez kategórie";
const offerPrice = o => num(o.price) ? `${eur(o.price)}${o.unit === "osoba" ? " / osoba" : ""}` : "";
const lines = t => String(t || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
const safeUrl = u => { const v = String(u || "").trim(); return /^https?:\/\//i.test(v) ? v : /^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(v) ? "https://" + v : ""; };
const OFFER_RANK = { vybrane: 0, zamietnute: 2 }; // ostatné (1) podľa hodnotenia

function vOffers() {
  const groups = new Map();
  S.offers.forEach(o => { const k = catKey(offerCat(o)); if (!groups.has(k)) groups.set(k, { name: offerCat(o), items: [] }); groups.get(k).items.push(o); });
  const order = k => { const i = OFFER_CATS.findIndex(c => catKey(c[0]) === k); return i < 0 ? 99 : i; };
  const sorted = [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]) || a[1].name.localeCompare(b[1].name, "sk"));
  const stars = (o, who) => { const v = num(o["rate" + who]); return `<div class="of-rate"><span class="pill ${who === "A" ? "groom" : "bride"}">${esc(who === "A" ? nameA() : nameB())}</span><span class="stars" role="group" aria-label="Hodnotenie ${esc(who === "A" ? nameA() : nameB())}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="star ${n <= v ? "on" : ""}" data-act="rateOffer" data-id="${esc(o.id)}" data-who="${who}" data-v="${n}" aria-label="${n} z 5" aria-pressed="${n === v}">${n <= v ? "★" : "☆"}</button>`).join("")}</span></div>`; };
  const card = o => {
    const st = o.status || "tip", url = safeUrl(o.web);
    const facts = [["Kapacita", num(o.capacity) ? `${num(o.capacity)} hostí` : ""], ["Voľné termíny", o.dates], ["Kontakt", o.contact]].filter(f => f[1]);
    return `<article class="card offer ${st === "zamietnute" ? "rejected" : ""}">
      <div class="of-h"><button class="t" type="button" data-act="editOffer" data-id="${esc(o.id)}">${esc(o.name || "Bez názvu")}</button><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${newPill(o)}<span class="pill ${st === "vybrane" ? "sage" : st === "zamietnute" ? "crit" : "line"}">${esc(lbl(OFFER_STATUS, st))}</span></span></div>
      ${offerPrice(o) ? `<div class="of-price num">${esc(offerPrice(o))}</div>` : ""}
      ${facts.length ? `<dl class="of-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
      ${url ? `<a class="small of-web" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(String(o.web).replace(/^https?:\/\//i, "").replace(/\/$/, ""))} ↗</a>` : ""}
      ${o.includes ? `<p class="of-inc">${esc(o.includes)}</p>` : ""}
      ${filesStrip(o)}
      ${lines(o.pros).length || lines(o.cons).length ? `<ul class="of-pc">${lines(o.pros).map(x => `<li class="pro"><span aria-hidden="true">+</span>${esc(x)}</li>`).join("")}${lines(o.cons).map(x => `<li class="con"><span aria-hidden="true">−</span>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${stars(o, "A")}${stars(o, "B")}
      <div class="of-foot">${st === "vybrane" ? `<span class="small muted">Zapísané v Rozpočte</span>` : `<button class="btn sm primary" type="button" data-act="chooseOffer" data-id="${esc(o.id)}">Vybrať</button>`}<button class="btn sm ghost" type="button" data-act="editOffer" data-id="${esc(o.id)}">Upraviť</button></div>
    </article>`;
  };
  const rate = o => num(o.rateA) + num(o.rateB);
  const body = sorted.map(([k, g]) => {
    const items = g.items.slice().sort((a, b) => (OFFER_RANK[a.status] ?? 1) - (OFFER_RANK[b.status] ?? 1) || rate(b) - rate(a));
    return `<section class="group"><div class="group-h"><h3>${esc(g.name)}</h3><div class="r"><span>${items.length} ${plural(items.length, "ponuka", "ponuky", "ponúk")}</span>
      <button class="btn sm ghost" type="button" data-act="addOffer" data-cat="${esc(g.name)}">+ Ďalšia</button></div></div>
      <div class="offers">${items.map(card).join("")}</div></section>`;
  }).join("");
  return `<div class="page-head"><div><h2>Ponuky</h2><p>Porovnajte sály a dodávateľov. Vybraná ponuka sa zapíše do Rozpočtu.</p></div>
      <button class="btn primary" type="button" data-act="addOffer">+ Ponuka</button></div>
    ${body || `<div class="list"><div class="empty">Zatiaľ žiadne ponuky. Pridajte prvú sálu alebo dodávateľa, ktorého zvažujete.<br><button class="btn primary" type="button" data-act="addOffer" data-cat="Sála">+ Ponuka sály</button></div></div>`}`;
}
function offerForm(o, cat) {
  const isNew = !o;
  openForm({
    title: isNew ? "Nová ponuka" : "Upraviť ponuku",
    values: o || { cat: cat || "", status: "tip", unit: "spolu" },
    fields: [
      { k: "name", label: "Názov / dodávateľ", req: true, ph: "napr. Penzión Lipa" },
      { k: "cat", label: "Kategória", req: true, list: OFFER_CATS.map(c => c[0]), ph: "Sála, Fotograf, Hudba / DJ…" },
      { k: "status", label: "Stav", type: "select", options: OFFER_STATUS },
      { k: "price", label: "Cena €", type: "number" },
      { k: "unit", label: "Cena je", type: "select", options: OFFER_UNITS },
      { k: "capacity", label: "Kapacita (hostí)", type: "number" },
      { k: "dates", label: "Voľné termíny", ph: "napr. 4. 9., 18. 9." },
      { k: "contact", label: "Kontakt", ph: "meno, telefón, e-mail" },
      { k: "web", label: "Web / odkaz na ponuku", ph: "https://…" },
      { k: "includes", label: "Čo je v cene", type: "textarea", full: true },
      { k: "pros", label: "Plusy (každý na nový riadok)", type: "textarea", full: true },
      { k: "cons", label: "Mínusy (každý na nový riadok)", type: "textarea", full: true },
      { k: "note", label: "Poznámka", type: "textarea", full: true },
      filesField("offers", o)
    ],
    onSave: v => { if (isNew) S.offers.push({ id: uid("o"), rateA: 0, rateB: 0, ...v }); else Object.assign(o, v); },
    onDelete: isNew ? null : () => { dropFiles(o); S.offers = S.offers.filter(x => x !== o); }
  });
}
function chooseOffer(o) {
  const map = OFFER_CATS.find(c => catKey(c[0]) === catKey(o.cat));
  const itemName = map ? map[1] : offerCat(o), catName = map ? map[2] : "Ostatné";
  if (!confirm(`Vybrať „${o.name}“?\n\nV Rozpočte sa položka „${itemName}“ doplní o dodávateľa, kontakt a cenu a dostane stav Rezervované.`)) return;
  const prev = S.offers.filter(x => x !== o && x.status === "vybrane" && catKey(x.cat) === catKey(o.cat));
  prev.forEach(x => { x.status = "ponuka"; });
  o.status = "vybrane";
  let e = (o.budgetId && S.budget.find(b => b.id === o.budgetId)) || S.budget.find(b => catKey(b.name) === catKey(itemName));
  // cena na osobu z predtým vybranej ponuky už neplatí
  if (e) prev.filter(x => x.unit === "osoba" && num(x.price)).forEach(x => { e.note = String(e.note || "").split(" · ").filter(part => part !== offerPrice(x)).join(" · "); });
  if (!e) {
    let c = S.budgetCats.find(x => catKey(x.name) === catKey(catName));
    if (!c) { c = { id: uid("c"), name: catName }; S.budgetCats.push(c); }
    e = { id: uid("b"), catId: c.id, name: itemName, vendor: "", contact: "", payer: "my", planned: 0, actual: 0, paid: 0, due: "", status: "napad", note: "" };
    S.budget.push(e);
  }
  e.vendor = o.name;
  e.contact = [o.contact, o.web].filter(Boolean).join(", ");
  // cena na osobu nie je celková suma → do poznámky; celková cena sa dopočíta, keď budete vedieť počet hostí
  if (o.unit === "osoba") { e.actual = 0; if (num(o.price)) { const t = `${offerPrice(o)}`; if (!String(e.note || "").includes(t)) e.note = [t, e.note].filter(Boolean).join(" · "); } }
  else if (num(o.price)) e.actual = num(o.price);
  if (!e.status || e.status === "napad" || e.status === "osloveny") e.status = "rezervovane";
  o.budgetId = e.id;
  save(); render();
  toast(`„${o.name}“ je v Rozpočte ako ${itemName}`);
}

/* ---------- Dodávatelia ----------
   Karty z položiek rozpočtu, ktoré majú dodávateľa; telefón, e-mail a web sa berú z poľa Kontakt. */
function contactBits(txt) {
  let t = String(txt || "");
  const emails = [...new Set(t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || [])];
  emails.forEach(m => { t = t.split(m).join(" "); });
  const phones = [...new Set((t.match(/\+?\d[\d \/.-]{6,}\d/g) || []).map(x => x.trim()).filter(x => x.replace(/\D/g, "").length >= 9))];
  phones.forEach(m => { t = t.split(m).join(" "); });
  const webs = [...new Set(t.split(/[\s,;]+/).map(safeUrl).filter(Boolean))];
  return { emails, phones, webs };
}
function vVendors() {
  const list = S.budget.filter(e => String(e.vendor || "").trim());
  const card = e => {
    const c = contactBits(e.contact), st = e.status || "napad", d = parseISO(e.due), late = d && d < today() && left(e) > 0;
    const price = num(e.actual) ? `Cena ${eur(e.actual)}` : num(e.planned) ? `Odhad ${eur(e.planned)}` : "";
    const money = [price, num(e.paid) ? `zaplatené ${eur(e.paid)}` : cost(e) ? "nezaplatené" : ""].filter(Boolean).join(" · ");
    const rest = left(e) > 0 ? `Zostáva ${esc(eur(left(e)))}${d ? ` do <span class="nw">${esc(fmtD(d))}</span>` : ""}` : cost(e) ? "Zaplatené celé" : "";
    const btns = [
      ...c.phones.map(ph => `<a class="btn sm primary" href="tel:${esc(ph.replace(/[^\d+]/g, ""))}">Zavolať${c.phones.length > 1 ? ` ${esc(ph)}` : ""}</a>`),
      ...c.emails.map(m => `<a class="btn sm" href="mailto:${esc(m)}">Napísať${c.emails.length > 1 ? ` ${esc(m)}` : ""}</a>`),
      ...c.webs.map(u => `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Web ↗</a>`),
      `<button class="btn sm ghost" type="button" data-act="editBud" data-id="${esc(e.id)}">Upraviť</button>`
    ];
    return `<article class="card offer vendor">
      <div class="of-h"><button class="t" type="button" data-act="editBud" data-id="${esc(e.id)}">${esc(e.vendor)}</button><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${newPill(e)}<span class="pill ${st === "zaplatene" ? "sage" : "line"}">${esc(lbl(EXP_STATUS, st))}</span></span></div>
      <div class="small muted">${esc(e.name || "Bez názvu")}</div>
      ${money ? `<div class="num">${esc(money)}</div>` : ""}${rest ? `<div class="num ${late ? "vd-late" : "small"}">${late ? "Po termíne · " : ""}${rest}</div>` : ""}
      ${e.contact ? `<dl class="of-facts"><dt>Kontakt</dt><dd>${esc(e.contact)}</dd></dl>` : ""}
      ${e.note ? `<p class="of-inc">${esc(e.note)}</p>` : ""}
      ${filesStrip(e)}
      <div class="of-foot">${btns.join("")}</div>
    </article>`;
  };
  const body = S.budgetCats.map(cat => {
    const items = list.filter(e => e.catId === cat.id);
    return items.length ? `<section class="group"><div class="group-h"><h3>${esc(cat.name)}</h3><div class="r"><span>${items.length} ${plural(items.length, "dodávateľ", "dodávatelia", "dodávateľov")}</span></div></div>
      <div class="offers">${items.map(card).join("")}</div></section>` : "";
  }).join("");
  return `<div class="page-head"><div><h2>Dodávatelia</h2><p>Kontakty, ceny a platby na jednom mieste. Údaje sa berú z Rozpočtu, telefón alebo e-mail v poli Kontakt sa dá ťuknutím zavolať či napísať.</p></div>
      <a class="btn" href="#rozpocet">Rozpočet</a></div>
    ${body || `<div class="list"><div class="empty">Dodávatelia sa tu zobrazia, keď v Rozpočte pri položke vyplníte dodávateľa alebo v Ponukách vyberiete ponuku.<br><a class="btn" href="#rozpocet">Otvoriť Rozpočet</a></div></div>`}`;
}

/* ---------- Rozpočet ---------- */
const catName = id => (S.budgetCats.find(c => c.id === id) || { name: "Ostatné" }).name;
function vBudget() {
  const s = stats(); const over = s.budget > 0 && s.est > s.budget;
  const cats = S.budgetCats;
  const totals = list => ({ planned: list.reduce((a, e) => a + num(e.planned), 0), actual: list.reduce((a, e) => a + num(e.actual), 0), paid: list.reduce((a, e) => a + num(e.paid), 0), left: list.reduce((a, e) => a + left(e), 0), cost: list.reduce((a, e) => a + cost(e), 0) });
  const all = totals(S.budget);
  const nInput = (e, k) => `<input class="cell" type="number" min="0" step="any" inputmode="decimal" id="b-${esc(e.id)}-${k}" data-bud="${esc(e.id)}" data-k="${k}" value="${num(e[k]) ? num(e[k]) : ""}" placeholder="0" aria-label="${k}">`;
  const rows = cats.map(c => {
    const items = S.budget.filter(e => e.catId === c.id);
    const t = totals(items);
    return `<tr class="cat"><td colspan="10"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="name">${esc(c.name)}</span><span style="display:flex;gap:6px;align-items:center"><span class="num small muted" style="margin-right:8px">${eur(t.cost)}</span>
        <button class="btn sm" type="button" data-act="addBud" data-id="${esc(c.id)}">+ Položka</button>
        <button class="btn sm ghost" type="button" data-act="editCat" data-id="${esc(c.id)}">Premenovať</button>
        <button class="btn sm ghost danger" type="button" data-act="delCat" data-id="${esc(c.id)}">Zmazať</button></span></div></td></tr>
      ${items.map(e => `<tr class="${isNewForMe(e) ? "is-new" : ""}">
        <td><input class="cell wide left-col" id="b-${esc(e.id)}-name" data-bud="${esc(e.id)}" data-k="name" value="${esc(e.name)}" aria-label="Položka"></td>
        <td><input class="cell" id="b-${esc(e.id)}-vendor" data-bud="${esc(e.id)}" data-k="vendor" value="${esc(e.vendor)}" placeholder="dodávateľ" aria-label="Dodávateľ"></td>
        <td><select class="cell" id="b-${esc(e.id)}-payer" data-bud="${esc(e.id)}" data-k="payer" aria-label="Kto platí">${opt(PAYERS, e.payer || "my")}</select></td>
        <td>${nInput(e, "planned")}</td><td>${nInput(e, "actual")}</td><td>${nInput(e, "paid")}</td>
        <td class="ro r num ${left(e) > 0 ? "" : "muted"}">${left(e) > 0 ? eur(left(e)) : "–"}</td>
        <td><input class="cell" type="date" id="b-${esc(e.id)}-due" data-bud="${esc(e.id)}" data-k="due" value="${esc(e.due)}" aria-label="Termín platby" style="min-width:130px"></td>
        <td><select class="cell st s-${esc(e.status)}" id="b-${esc(e.id)}-status" data-bud="${esc(e.id)}" data-k="status" aria-label="Stav">${opt(EXP_STATUS, e.status)}</select></td>
        <td class="ro">${filesOf(e).length ? `<button class="btn icon ghost clip-n" type="button" data-act="editBud" data-id="${esc(e.id)}" aria-label="Prílohy (${filesOf(e).length})">${ICON.clip}${filesOf(e).length}</button>` : ""}<button class="btn icon ghost" type="button" data-act="editBud" data-id="${esc(e.id)}" title="Detail a poznámka" aria-label="Detail${isNewForMe(e) ? " (nové zmeny)" : ""}">✎</button><button class="btn icon ghost danger" type="button" data-act="delBud" data-id="${esc(e.id)}" title="Zmazať" aria-label="Zmazať">×</button></td>
      </tr>`).join("")}
      ${items.length ? `<tr class="sum"><td class="ro" colspan="3">Spolu ${esc(c.name)}</td><td class="ro r num">${eur(t.planned)}</td><td class="ro r num">${eur(t.actual)}</td><td class="ro r num">${eur(t.paid)}</td><td class="ro r num">${eur(t.left)}</td><td colspan="3"></td></tr>` : ""}`;
  }).join("");

  const catStats = cats.map(c => { const l = S.budget.filter(e => e.catId === c.id); return { name: c.name, cost: l.reduce((a, e) => a + cost(e), 0), paid: l.reduce((a, e) => a + num(e.paid), 0) }; }).filter(x => x.cost > 0).sort((a, b) => b.cost - a.cost);
  const maxC = Math.max(1, ...catStats.map(x => x.cost));
  const payerStats = PAYERS.map(([k, l]) => ({ l, v: S.budget.filter(e => (e.payer || "my") === k).reduce((a, e) => a + cost(e), 0) })).filter(x => x.v > 0);

  return `<div class="page-head"><div><h2>Rozpočet</h2><p>Píšte rovno do tabuľky. Odhad nákladov sa ráta z dohodnutej ceny, a kde ešte nie je, z vášho odhadu.</p></div>
    <div class="grp" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-act="addCat">+ Kategória</button><button class="btn" type="button" data-act="ics" ${icsAny() ? "" : "disabled"}>Do kalendára</button><button class="btn" type="button" data-act="xlsx">Stiahnuť do Excelu</button></div></div>
  <div class="sumgrid">
    <div><div class="k">Celkový rozpočet</div><div class="v">${s.budget ? eur(s.budget) : `<button class="btn sm" data-act="settings" type="button">Nastaviť</button>`}</div></div>
    <div><div class="k">Odhad nákladov</div><div class="v">${eur(s.est)}</div></div>
    <div><div class="k">${over ? "Prekročenie" : "Rezerva"}</div><div class="v ${over ? "crit" : s.budget ? "sage" : ""}">${s.budget ? eur(Math.abs(s.budget - s.est)) : "–"}</div></div>
    <div><div class="k">Zaplatené</div><div class="v">${eur(s.paid)}</div></div>
    <div><div class="k">Zostáva doplatiť</div><div class="v">${eur(s.rest)}</div></div>
  </div>
  <div class="tbl-wrap" style="margin-bottom:30px"><table class="grid">
    <thead><tr><th>Položka</th><th>Dodávateľ</th><th>Kto platí</th><th class="r">Odhad €</th><th class="r">Cena €</th><th class="r">Zaplatené €</th><th class="r">Zostáva</th><th>Termín platby</th><th>Stav</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="10" class="empty">Zatiaľ žiadne kategórie.</td></tr>`}</tbody>
    <tfoot><tr><td colspan="3">Spolu</td><td class="r num">${eur(all.planned)}</td><td class="r num">${eur(all.actual)}</td><td class="r num">${eur(all.paid)}</td><td class="r num">${eur(all.left)}</td><td colspan="3"></td></tr></tfoot>
  </table></div>
  <section class="cols">
    <div class="card pad"><h3 style="margin-bottom:12px">Podľa kategórií</h3>
      ${catStats.length ? `<div class="legend"><span><i style="background:var(--sage)"></i>zaplatené</span><span><i style="background:var(--sea);opacity:.45"></i>odhad nákladov</span></div>
      <div class="catbars">${catStats.map(x => `<div class="catbar"><div class="l"><span>${esc(x.name)}</span><span class="num">${eur(x.cost)}</span></div><div class="bar"><i class="gold" style="width:${x.cost / maxC * 100}%"></i><i class="sage" style="width:${Math.min(x.paid, x.cost) / maxC * 100}%"></i></div></div>`).join("")}</div>`
      : `<p class="muted">Keď vyplníte sumy, uvidíte tu, kam idú peniaze.</p>`}</div>
    <div class="card pad"><h3 style="margin-bottom:12px">Kto čo platí</h3>
      ${payerStats.length ? `<div class="catbars">${payerStats.map(x => `<div class="catbar"><div class="l"><span>${esc(x.l)}</span><span class="num">${eur(x.v)} · ${pct(x.v, s.est)} %</span></div><div class="bar"><i style="width:${pct(x.v, s.est)}%"></i></div></div>`).join("")}</div>`
      : `<p class="muted">Pri položkách vyberte, kto ich platí.</p>`}</div>
  </section>`;
}

/* ---------- Hostia ---------- */
function vGuests() {
  const s = stats();
  const groups = groupList(S.guests);
  const q = ui.guestQ.trim().toLowerCase();
  let list = S.guests.slice().sort((a, b) => String(a.name).localeCompare(b.name, "sk"));
  if (q) list = list.filter(g => [g.name, g.group, g.prefs, g.note, seatNamesOf(g), g.phone, ...g.people.map(p => `${p.name} ${p.allergies}`)].join(" ").toLowerCase().includes(q));
  if (ui.guestSide !== "all") list = list.filter(g => (g.side || "AB") === ui.guestSide);
  if (ui.guestRsvp !== "all") list = list.filter(g => g.people.some(p => effRsvp(g, p) === ui.guestRsvp));
  if (ui.guestGroup !== "all") list = list.filter(g => groupKey(g) === ui.guestGroup);
  if (ui.guestEve !== "all") list = list.filter(g => isEve(g) === (ui.guestEve === "eve"));
  const coming = allPeople().filter(x => x.r !== "nepride");
  const count = (pairs, f, from = coming) => pairs.map(([k, l]) => ({ k, l, n: from.filter(x => f(x) === k).length })).filter(x => x.n);
  const dinner = coming.filter(x => !isEve(x.g)), eveN = coming.length - dinner.length;
  const menuCounts = count(MENU, x => x.p.menu || "standard", dinner);
  const portionCounts = count(PORTIONS, x => x.p.portion || "cela", dinner);
  const sideCounts = count([["A", nameA()], ["B", nameB()], ["AB", "Spoloční"]], x => x.g.side || "AB");
  const allergic = coming.filter(x => (x.p.allergies || "").trim());
  const listPersons = list.reduce((a, g) => a + persons(g), 0);
  const drinkers = coming.filter(x => !x.p.kid);
  const noDrink = drinkers.filter(x => drinksOf(x.p).includes(NO_DRINK)).length;
  const unknown = drinkers.filter(x => !drinksOf(x.p).length).length;
  const drinkStats = drinkEstimate(drinkers);
  const qtyText = d => {
    if (!d.n) return `<span class="muted">–</span>`;
    const q = Math.ceil(d.qty);
    if (d.unit === "l") { const kegs = Math.ceil(d.qty / 50); return `<b>${q} l</b> <span class="muted">· ${kegs} ${plural(kegs, "sud", "sudy", "sudov")} po 50 l</span>`; }
    return `<b>${q} ${plural(q, "fľaša", "fľaše", "fliaš")}</b> <span class="muted">(${esc(d.unit.replace("fľ. ", ""))})</span>`;
  };
  const drinksOut = drinkers.length ? `<section class="drinks-out">
    <div class="sec-title"><h3>Alkohol</h3><span class="small muted">${drinkers.length} ${plural(drinkers.length, "dospelý", "dospelí", "dospelých")} · nepije ${noDrink}${unknown ? ` · <b class="warn">neuvedené ${unknown}</b>` : ""}</span></div>
    <div class="tbl-wrap"><table class="grid">
      <thead><tr><th>Druh</th><th class="r">Pije</th><th>Spotreba na osobu</th><th>Odhad spolu</th></tr></thead>
      <tbody>${drinkStats.map(d => `<tr><td class="ro left-col">${esc(d.label)}</td><td class="ro r num">${d.n}</td>
        <td class="ro"><span class="rate"><input class="cell" type="number" min="0" step="0.05" inputmode="decimal" id="dr-${d.k}" data-act="drinkRate" data-k="${d.k}" value="${drinkRate(d.k)}" aria-label="Spotreba na osobu: ${esc(d.label)}"> ${esc(d.unit)}</span></td>
        <td class="ro">${qtyText(d)}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted drinks-hint">Ráta sa s dospelými, ktorí neodmietli pozvanie. Spotreba na osobu platí pre hosťa, ktorý pije len tento druh; kto si vybral viac druhov, jeho spotreba sa medzi ne rozdelí. Odhad je zaokrúhlený nahor, rezervu si pripočítajte.${unknown ? ` ${unknown} ${plural(unknown, "dospelý nemá", "dospelí nemajú", "dospelých nemá")} alkohol vyplnený, v odhade nie ${plural(unknown, "je", "sú", "sú")}.` : ""}</p>
  </section>` : "";
  const invRows = groups.map(x => ({ ...x, inv: sumBy(x.guests, invCount), sent: sumBy(x.guests, invSentCount),
    ppl: x.guests.reduce((a, g) => a + persons(g), 0), yes: x.guests.reduce((a, g) => a + g.people.filter(p => effRsvp(g, p) === "pride").length, 0) }));
  const invOut = S.guests.length ? `<section class="inv-out">
    <div class="sec-title"><h3>Pozvánky</h3><span class="small muted">Rodina dostane jednu spoločnú pozvánku, kamaráti každý svoju (pri pozvánke sa to dá zmeniť). Pozvánka je rozdaná, keď odpoveď už nie je „Pozvánka neodoslaná“.</span></div>
    <div class="sumgrid inv">
      <div><div class="k">Pozvánok spolu</div><div class="v">${s.invTotal}</div></div>
      <div><div class="k">Rozdané</div><div class="v sage">${s.invSent}</div></div>
      <div><div class="k">Zostáva rozdať</div><div class="v ${s.invTotal - s.invSent ? "crit" : ""}">${s.invTotal - s.invSent}</div></div>
    </div>
    <div class="tbl-wrap"><table class="grid">
      <thead><tr><th>Skupina</th><th class="r">Pozvánky</th><th class="r">Rozdané</th><th class="r">Zostáva rozdať</th><th class="r">Osoby</th><th class="r">Príde</th></tr></thead>
      <tbody>${invRows.map(x => `<tr><td class="ro"><button class="btn ghost sm grp-btn" type="button" data-act="pickGroup" data-v="${esc(x.key)}" title="Zobraziť len túto skupinu">${esc(x.name)}</button></td>
        <td class="ro r num">${x.inv}</td><td class="ro r num">${x.sent}</td><td class="ro r num ${x.inv - x.sent ? "neg" : ""}">${x.inv - x.sent || "–"}</td><td class="ro r num">${x.ppl}</td><td class="ro r num">${x.yes}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td>Spolu</td><td class="r num">${s.invTotal}</td><td class="r num">${s.invSent}</td><td class="r num">${s.invTotal - s.invSent}</td><td class="r num">${s.invited}</td><td class="r num">${s.yes}</td></tr></tfoot>
    </table></div>
  </section>` : "";
  const grpTitle = x => { const n = sumBy(x.guests, invCount), sent = sumBy(x.guests, invSentCount), pp = sumBy(x.guests, persons);
    return `<div class="grp-title"><h3>${esc(x.name)}</h3><span class="small muted">${n} ${plural(n, "pozvánka", "pozvánky", "pozvánok")} · rozdané ${sent} · ${pp} ${plural(pp, "osoba", "osoby", "osôb")}</span></div>`; };
  const hhBlock = g => hhRow(g) + g.people.map((p, i) => pRow(g, p, i)).join("");
  // pevné šírky stĺpcov, aby boli tabuľky jednotlivých skupín zarovnané pod sebou
  const guestTable = rows => `<div class="tbl-wrap"><table class="grid guests"><colgroup>${[160, 115, 165, 140, 145, 140, 120, 65, 75].map(w => `<col style="width:${w}px">`).join("")}</colgroup>
    <thead><tr><th>Meno</th><th>Strana / typ</th><th>Odpoveď</th><th>Menu</th><th>Porcia</th><th>Alergie / diéta</th><th>Alkohol</th><th>Ubyt.</th><th>Stôl</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
  const chipRow = (label, items) => items.length ? `<div class="chips"><span class="small muted chips-l">${label}</span>${items.join("")}</div>` : "";
  const hhRow = g => {
    const k = g.people.filter(p => p.kid).length, a = g.people.length - k;
    return `<tr class="hh">
      <td class="ro"><button class="btn ghost sm hh-name" type="button" data-act="editGuest" data-id="${esc(g.id)}">${esc(g.name)}</button>${isEve(g) ? `<span class="pill eve">Večer</span>` : ""}${newPill(g)}
        <span class="hh-sub">${a} ${plural(a, "dospelý", "dospelí", "dospelých")}${k ? ` · ${k} ${plural(k, "dieťa", "deti", "detí")}` : ""}</span>
        <span class="hh-sub inv-n">${invCount(g)} ${plural(invCount(g), "pozvánka", "pozvánky", "pozvánok")}${invMode(g) === "individualne" && invCount(g) > 1 ? " (každý svoju)" : ""}</span></td>
      <td class="ro"><span class="pill ${whoCls(g.side || "AB")}">${esc(sideName(g.side || "AB"))}</span>${g.group ? `<span class="hh-sub">${esc(g.group)}</span>` : ""}</td>
      <td><select class="cell st" id="gr-${esc(g.id)}" data-guest="${esc(g.id)}" data-k="rsvp" aria-label="Odpoveď rodiny ${esc(g.name)}">${opt(RSVP, g.rsvp || "neodoslane")}</select></td>
      <td class="ro small muted" colspan="4" style="white-space:normal">${esc(g.prefs)}</td>
      <td class="ro">${g.lodging ? `<span class="pill sage">${num(g.nights) ? num(g.nights) + " " + plural(num(g.nights), "noc", "noci", "nocí") : "ubyt."}</span>` : ""}${g.transport ? ` <span class="pill line">odvoz</span>` : ""}</td>
      <td class="ro small">${seatNamesOf(g) ? `<a href="#stoly">${esc(seatNamesOf(g))}</a>` : `<a class="muted" href="#stoly" aria-label="Usadiť v zasadacom poriadku">–</a>`}</td>
    </tr>`;
  };
  const pRow = (g, p, i) => {
    const pid = `${esc(g.id)}-${esc(p.id)}`, who = esc(personName(g, p, i));
    const attrs = k => `id="pp-${pid}-${k}" data-person="${esc(g.id)}" data-pid="${esc(p.id)}" data-k="${k}"`;
    const out = effRsvp(g, p) === "nepride";
    return `<tr class="pp ${out ? "out" : ""}">
      <td class="ro pn"><button class="btn ghost sm" type="button" data-act="editGuest" data-id="${esc(g.id)}">${who}</button></td>
      <td class="ro small muted">${p.kid ? `Dieťa${kidAge(p) ? " · " + kidAge(p) : ""}` : "Dospelý"}</td>
      <td><select class="cell" ${attrs("rsvp")} aria-label="Odpoveď: ${who}">${opt(P_RSVP, p.rsvp || "")}</select></td>
      ${isEve(g) ? `<td class="ro small muted" colspan="2">Bez večere (večerný hosť)</td>` : `<td><select class="cell" ${attrs("menu")} aria-label="Menu: ${who}">${opt(MENU, p.menu || "standard")}</select></td>
      <td><select class="cell" ${attrs("portion")} aria-label="Porcia: ${who}">${opt(PORTIONS, p.portion || "cela")}</select></td>`}
      <td><input class="cell wide ${(p.allergies || "").trim() ? "alg" : ""}" ${attrs("allergies")} value="${esc(p.allergies)}" placeholder="–" aria-label="Alergie: ${who}"></td>
      <td class="ro small">${p.kid ? `<span class="muted">–</span>` : `<button class="btn ghost sm drink-btn" type="button" data-act="editGuest" data-id="${esc(g.id)}" aria-label="Alkohol: ${who}">${esc(drinkLabel(p)) || `<span class="muted">vyplniť</span>`}</button>`}</td>
      <td></td><td></td>
    </tr>`;
  };
  return `<div class="page-head"><div><h2>Hostia</h2><p>Rodinu alebo pár zapíšte ako jednu pozvánku a pridajte do nej osoby. Menu, porciu a alergie meníte pri každej osobe.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-act="rsvpLinks" ${S.guests.length ? "" : "disabled"}>Odkazy na odpoveď</button><button class="btn" type="button" data-act="xlsx">Stiahnuť do Excelu</button><button class="btn primary" type="button" data-act="addGuest">+ Pridať pozvánku</button></div></div>
  <div class="sumgrid">
    <div><div class="k">Na zozname</div><div class="v">${s.invited}</div></div>
    <div><div class="k">Príde</div><div class="v sage">${s.yes}</div></div>
    <div><div class="k">Čaká / možno</div><div class="v">${s.wait}</div></div>
    <div><div class="k">Nepríde</div><div class="v">${s.no}</div></div>
    <div><div class="k">Dospelí</div><div class="v">${s.adults}</div></div>
    <div><div class="k">Deti</div><div class="v">${s.kids}</div></div>
    <div><div class="k">Ubytovanie</div><div class="v">${s.lodging}</div></div>
    <div><div class="k">Odvoz</div><div class="v">${s.transport}</div></div>
  </div>
  ${coming.length ? `<div class="chip-rows">
    ${chipRow("Menu:", menuCounts.map(x => `<span class="chip">${esc(x.l)} <b>${x.n}</b></span>`))}
    ${chipRow("Porcie:", portionCounts.map(x => `<span class="chip">${esc(x.l)} <b>${x.n}</b></span>`))}
    ${eveN ? chipRow("Večerní hostia:", [`<span class="chip eve">bez večere${eveFrom() ? `, od ${esc(eveFrom())}` : ""} <b>${eveN}</b></span>`]) : ""}
    ${chipRow("Podľa strany:", sideCounts.map(x => `<span class="chip ${whoCls(x.k)}">${esc(x.l)} <b>${x.n}</b></span>`))}
    ${chipRow("Alergie:", allergic.map(x => `<span class="chip alg">${esc(personFullName(x.g, x.p, x.i))}: <b>${esc(x.p.allergies)}</b></span>`))}
    <p class="small muted" style="margin:0">Počty sú za osoby, ktoré neodmietli pozvanie.${eveN ? " Menu a porcie sú bez večerných hostí." : ""}</p></div>` : ""}
  ${invOut}
  ${drinksOut}
  <div class="toolbar"><div class="grp">
    <input class="input" type="search" id="guestQ" data-act="guestQ" placeholder="Hľadať meno, stôl, alergiu…" value="${esc(ui.guestQ)}" aria-label="Hľadať">
    <select class="input" id="guestSide" data-act="guestSide" aria-label="Strana">${opt([["all", "Obe strany"], ["A", "Strana " + nameA()], ["B", "Strana " + nameB()], ["AB", "Spoloční"]], ui.guestSide)}</select>
    <select class="input" id="guestRsvp" data-act="guestRsvp" aria-label="Odpoveď">${opt([["all", "Každá odpoveď"], ...RSVP], ui.guestRsvp)}</select>
    ${S.guests.some(isEve) ? `<select class="input" id="guestEve" data-act="guestEve" aria-label="Účasť">${opt([["all", "Celý deň aj večer"], ["day", "Celý deň"], ["eve", "Večerní hostia"]], ui.guestEve)}</select>` : ""}
    ${groups.length > 1 ? `<select class="input" id="guestGroup" data-act="guestGroup" aria-label="Skupina">${opt([["all", "Všetky skupiny"], ...groups.map(x => [x.key, x.name])], ui.guestGroup)}</select>` : ""}
    <div class="seg" role="group" aria-label="Zoradenie">${[["groups", "Podľa skupín"], ["abc", "Abecedne"]].map(([k, l]) => `<button type="button" data-act="guestView" data-v="${k}" aria-pressed="${ui.guestView === k}">${l}</button>`).join("")}</div>
  </div><span class="small muted">${list.length} ${plural(list.length, "pozvánka", "pozvánky", "pozvánok")} · ${listPersons} ${plural(listPersons, "osoba", "osoby", "osôb")}</span></div>
  ${list.length ? (ui.guestView === "groups"
      ? groupList(list).map(x => `<section class="grp-card">${grpTitle(x)}${guestTable(x.guests.map(hhBlock).join(""))}</section>`).join("")
      : guestTable(list.map(hhBlock).join("")))
  : `<div class="list"><div class="empty">${S.guests.length ? "Nikto nezodpovedá filtru." : "Zoznam hostí je zatiaľ prázdny."}<br>${S.guests.length ? "" : `<button class="btn primary" type="button" data-act="addGuest">Pridať prvú pozvánku</button>`}</div></div>`}`;
}

/* ---------- Harmonogram ---------- */
function vTimeline() {
  const list = sortedTimeline();
  return `<div class="page-head"><div><h2>Harmonogram dňa</h2><p>Pridajte čas, názov a popis. Body po polnoci (do 5:00) sa radia na koniec dňa.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn soft" href="#nahlad">Zobraziť náhľad časovej osi</a><a class="btn" href="#den">Svadobný deň</a><button class="btn primary" type="button" data-act="addTl">+ Bod programu</button></div></div>
  <div class="list tl-edit">${list.length ? list.map(h => `<div class="row">
      <div class="tl-time">${esc(h.time || "–")}${h.end ? `<small>do ${esc(h.end)}</small>` : ""}</div>
      <div><button class="t" type="button" data-act="editTl" data-id="${esc(h.id)}"><span class="dot k-${esc(h.kind || "ine")}"></span>${esc(h.title)}</button>
        ${h.desc ? `<span class="sub">${esc(h.desc)}</span>` : ""}${h.place || h.who ? `<span class="sub">${[h.place && "📍 " + h.place, h.who && "Zodpovedá: " + h.who].filter(Boolean).map(esc).join(" · ")}</span>` : ""}</div>
      <div class="meta"><span class="pill line">${esc(lbl(KINDS, h.kind || "ine"))}</span><button class="btn icon ghost danger" type="button" data-act="delTl" data-id="${esc(h.id)}" aria-label="Zmazať">×</button></div>
    </div>`).join("") : `<div class="empty">Program je prázdny.<br><button class="btn primary" type="button" data-act="addTl">Pridať prvý bod</button></div>`}</div>`;
}
function vPreview() {
  const list = sortedTimeline(); const W = wDate();
  const flourish = `<svg class="flourish" viewBox="0 0 120 14" aria-hidden="true"><path d="M2 7 H48 M72 7 H118" stroke="#e4c4cf" stroke-width="1"/><circle cx="54" cy="7" r="4" fill="none" stroke="#c4577f" stroke-width="1.4"/><circle cx="66" cy="7" r="4" fill="none" stroke="#4f8fc0" stroke-width="1.4"/></svg>`;
  return `<div class="preview-bar"><a class="btn" href="#harmonogram">← Späť na úpravy</a><button class="btn primary" type="button" data-act="print">Vytlačiť / uložiť ako PDF</button></div>
  <article class="preview">
    <header class="preview-head"><div class="eyebrow">Program svadobného dňa</div>
      <h1 class="names">${esc(nameA())}<span class="amp">&amp;</span>${esc(nameB())}</h1>
      <div class="date">${W ? esc(`${WEEKDAYS[W.getDay()]}, ${fmtD(W)}`) : ""}${S.settings.venue ? " · " + esc(S.settings.venue) : ""}</div>${flourish}</header>
    ${list.length ? `<div class="ptl">${list.map(h => `<div class="pitem k-${esc(h.kind || "ine")} ${h.kind === "obrad" ? "big" : ""}">
      <div class="time">${esc(h.time)}${h.end ? `<small>– ${esc(h.end)}</small>` : ""}</div><div class="node"></div>
      <div class="body"><h4>${esc(h.title)}</h4>${h.desc ? `<p>${esc(h.desc)}</p>` : ""}${h.place || h.who ? `<div class="where">${h.place ? `<span>${esc(h.place)}</span>` : ""}${h.who ? `<span>${esc(h.who)}</span>` : ""}</div>` : ""}</div>
    </div>`).join("")}</div>` : `<p class="muted" style="text-align:center">Harmonogram je zatiaľ prázdny.</p>`}
  </article>`;
}

/* ---------- Svadobný deň: čo je teraz a čo príde ďalej (podľa hodín, obnovuje sa samo) ---------- */
const minKey = d => { const v = d.getHours() * 60 + d.getMinutes(); return v < 300 ? v + 1440 : v; };  // ako timeKey: do 5:00 patrí k predošlému dňu
const inMin = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
function dayTimer(on) {
  if (on && !dayTimer.id) {
    dayTimer.id = setInterval(() => { if (tab() === "den" && !modalOpen) render(); }, 30000);
    document.addEventListener("visibilitychange", dayTimer.vis = () => { if (!document.hidden && tab() === "den" && !modalOpen) render(); });
  } else if (!on && dayTimer.id) { clearInterval(dayTimer.id); dayTimer.id = 0; document.removeEventListener("visibilitychange", dayTimer.vis); }
}
function vDay() {
  const n = new Date(), now = minKey(n), W = wDate();
  const ref = n.getHours() < 5 ? new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1) : today();
  const isDay = W && W.getTime() === new Date(ref.getFullYear(), ref.getMonth(), ref.getDate()).getTime();
  const list = sortedTimeline().filter(h => timeKey(h.time) < 99999);
  let ci = -1; list.forEach((h, i) => { if (timeKey(h.time) <= now) ci = i; });
  let cur = ci >= 0 ? list[ci] : null;
  if (cur && cur.end && timeKey(cur.end) <= now) cur = null;  // bod skončil, ďalší ešte nezačal
  const nx = list[ci + 1] || null;
  const where = h => [h.place, h.who && `Zodpovedá: ${h.who}`].filter(Boolean).map(esc).join(" · ");
  const head = `<div class="day-bar"><a class="btn" href="#harmonogram">← Späť</a>${isDay ? "" : `<span class="pill line">Skúšobný náhľad</span>`}<span class="day-clock num">${n.getHours()}:${pad(n.getMinutes())}</span></div>`;
  if (!list.length) return `${head}<div class="list"><div class="empty">Harmonogram je prázdny.<br><a class="btn primary" href="#harmonogram">Pridať body programu</a></div></div>`;
  const nowBox = cur
    ? `<div class="day-lbl">Teraz <span>· ${esc(cur.time)}${cur.end ? ` – ${esc(cur.end)}` : ""}</span></div>
      <div class="card day-now k-${esc(cur.kind || "ine")}"><h2>${esc(cur.title)}</h2>${cur.desc ? `<p>${esc(cur.desc)}</p>` : ""}${where(cur) ? `<div class="day-where">${where(cur)}</div>` : ""}</div>`
    : `<div class="day-lbl">Teraz</div><div class="card day-now idle"><h2>${ci < 0 ? `Program sa začne o ${esc(list[0].time)}` : nx ? "Prestávka" : "Program dňa sa skončil"}</h2></div>`;
  const nextBox = nx ? `<div class="day-lbl">Ďalšie <span>· o ${esc(inMin(timeKey(nx.time) - now))} (${esc(nx.time)})</span></div>
      <div class="day-next"><span class="dot k-${esc(nx.kind || "ine")}"></span><div><b>${esc(nx.title)}</b>${where(nx) ? `<div class="day-where">${where(nx)}</div>` : ""}</div></div>` : "";
  const rest = list.filter(h => h !== cur && h !== nx);
  return `${head}<div class="day">${nowBox}${nextBox}
    ${rest.length ? `<div class="day-lbl">Ostatný program</div><div class="list day-rest">${rest.map(h => `<div class="row ${timeKey(h.time) < now ? "past" : ""}"><span class="tl-time">${esc(h.time)}</span><div><span class="t" style="cursor:default"><span class="dot k-${esc(h.kind || "ine")}"></span>${esc(h.title)}</span>${h.place ? `<span class="sub">${esc(h.place)}</span>` : ""}</div><div></div></div>`).join("")}</div>` : ""}</div>`;
}

/* ---------- Poznámky ---------- */
function vNotes() {
  const list = S.notes.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || num(b.updated) - num(a.updated));
  const when = ts => { const d = new Date(num(ts)); return isNaN(d) ? "" : `${d.getDate()}. ${d.getMonth() + 1}. ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  return `<div class="page-head"><div><h2>Poznámky</h2><p>Píšte rovno do kartičiek, ukladá sa to samo.</p></div><button class="btn primary" type="button" data-act="addNote">+ Nová poznámka</button></div>
  ${list.length ? `<div class="notes">${list.map(n => `<div class="note ${esc(n.color || "")}">
    <input class="nt" id="nt-${esc(n.id)}" data-note="${esc(n.id)}" data-k="title" value="${esc(n.title)}" placeholder="Názov" aria-label="Názov poznámky">
    <textarea id="nb-${esc(n.id)}" data-note="${esc(n.id)}" data-k="body" placeholder="Text poznámky…" aria-label="Text poznámky">${esc(n.body)}</textarea>
    ${filesBlock("notes", n)}
    <div class="nf"><span>Upravené ${esc(when(n.updated))}</span><span style="display:flex;gap:10px;align-items:center">
      <span class="swatches">${[["", "#fffafb"], ["c-rose", "#fdeef3"], ["c-sage", "#ebf6f2"]].map(([c, bg]) => `<button type="button" data-act="noteColor" data-id="${esc(n.id)}" data-v="${c}" style="background:${bg}" aria-label="Farba"></button>`).join("")}</span>
      <button class="btn sm ghost danger" type="button" data-act="delNote" data-id="${esc(n.id)}">Zmazať</button></span></div>
  </div>`).join("")}</div>` : `<div class="list"><div class="empty">Žiadne poznámky.</div></div>`}`;
}

/* ---------- Tabuľky ---------- */
function vTables() {
  if (!S.tables.some(t => t.id === ui.table)) ui.table = S.tables[0] ? S.tables[0].id : null;
  const t = S.tables.find(x => x.id === ui.table);
  const side = `<aside class="side" aria-label="Tabuľky"><div class="lbl">Vaše tabuľky</div>${S.tables.map(x => `<button type="button" data-act="pickTable" data-id="${esc(x.id)}" aria-current="${x.id === ui.table}"><span>${esc(x.title)}</span><span class="c">${x.rows.length}</span></button>`).join("")}
    <button type="button" class="add" data-act="addTable">+ Nová tabuľka</button></aside>`;
  if (!t) return `<div class="cl">${side}<div class="list"><div class="empty">Zatiaľ žiadne tabuľky.<br><button class="btn primary" type="button" data-act="addTable">Vytvoriť tabuľku</button></div></div></div>`;
  const cell = (r, c) => {
    const v = r.cells[c.id]; const id = `tc-${r.id}-${c.id}`;
    const attrs = `id="${esc(id)}" data-tbl="${esc(t.id)}" data-row="${esc(r.id)}" data-col="${esc(c.id)}"`;
    if (c.type === "check") return `<td class="ro" style="text-align:center"><label class="check"><input type="checkbox" ${attrs} ${v ? "checked" : ""} aria-label="${esc(c.name)}"></label></td>`;
    if (c.type === "number") return `<td><input class="cell" type="number" step="any" inputmode="decimal" ${attrs} value="${v === "" || v == null ? "" : esc(v)}" aria-label="${esc(c.name)}"></td>`;
    if (c.type === "date") return `<td><input class="cell" type="date" ${attrs} value="${esc(v)}" aria-label="${esc(c.name)}" style="min-width:130px"></td>`;
    return `<td><input class="cell ${c === t.columns[0] ? "wide left-col" : ""}" ${attrs} value="${esc(v)}" aria-label="${esc(c.name)}"></td>`;
  };
  const hasNum = t.columns.some(c => c.type === "number" || c.type === "check");
  const foot = hasNum ? `<tfoot><tr>${t.columns.map((c, i) => {
    if (c.type === "number") return `<td class="r num">${eur(t.rows.reduce((a, r) => a + num(r.cells[c.id]), 0)).replace(/\s?€/, "")}</td>`;
    if (c.type === "check") return `<td style="text-align:center" class="num">${t.rows.filter(r => r.cells[c.id]).length}/${t.rows.length}</td>`;
    return `<td>${i === 0 ? "Spolu" : ""}</td>`;
  }).join("")}<td></td></tr></tfoot>` : "";
  return `<div class="cl">${side}<div>
    <div class="page-head"><div style="flex:1;min-width:240px"><input class="input" id="tblTitle" data-act="tblTitle" data-id="${esc(t.id)}" value="${esc(t.title)}" aria-label="Názov tabuľky" style="font-size:24px;font-weight:700;border-color:transparent;background:transparent;padding:0 4px;width:100%"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-act="addCol">+ Stĺpec</button><button class="btn" type="button" data-act="xlsx">Stiahnuť do Excelu</button><button class="btn ghost danger" type="button" data-act="delTable">Zmazať tabuľku</button></div></div>
    <div class="tbl-wrap"><table class="grid">
      <thead><tr>${t.columns.map(c => `<th class="colh ${c.type === "number" ? "r" : ""}"><button type="button" data-act="editCol" data-id="${esc(c.id)}" title="Upraviť stĺpec">${esc(c.name)} ✎</button></th>`).join("")}<th></th></tr></thead>
      <tbody>${t.rows.map(r => `<tr>${t.columns.map(c => cell(r, c)).join("")}<td class="ro"><button class="btn icon ghost danger" type="button" data-act="delRow" data-id="${esc(r.id)}" aria-label="Zmazať riadok">×</button></td></tr>`).join("") || `<tr><td colspan="${t.columns.length + 1}" class="empty">Žiadne riadky.</td></tr>`}</tbody>
      ${foot}
    </table></div>
    <div style="margin-top:12px"><button class="btn" type="button" data-act="addRow">+ Riadok</button> <span class="small muted" style="margin-left:8px">Na úpravu stĺpca kliknite na jeho názov.</span></div>
  </div></div>`;
}

/* ---------- Formuláre (modal) ---------- */
let modalOpen = false;
function openForm({ title, fields, values = {}, onSave, onDelete, hint, saveLabel = "Uložiť", wide = false }) {
  const v = k => values[k] ?? "";
  const html = fields.map(fd => {
    const id = "f_" + fd.k, cls = fd.full ? "full" : "";
    if (fd.type === "custom") return `<div class="${cls}" id="${id}">${fd.render()}</div>`;
    if (fd.type === "checkbox") return `<label class="cb ${cls}"><span class="check"><input type="checkbox" id="${id}" ${values[fd.k] ? "checked" : ""}></span>${esc(fd.label)}</label>`;
    let input;
    if (fd.type === "select") input = `<select class="input" id="${id}">${opt(fd.options, v(fd.k) !== "" ? v(fd.k) : (fd.def ?? ""))}</select>`;
    else if (fd.type === "textarea") input = `<textarea class="input" id="${id}" placeholder="${esc(fd.ph || "")}">${esc(v(fd.k))}</textarea>`;
    else {
      const val = fd.type === "number" && !num(v(fd.k)) && !fd.keepZero ? "" : v(fd.k);
      input = `<input class="input" id="${id}" type="${fd.type === "number" ? "number" : (fd.type || "text")}" ${fd.type === "number" ? 'step="any" min="0" inputmode="decimal"' : ""} value="${esc(val)}" placeholder="${esc(fd.ph || "")}" ${fd.list ? `list="dl_${fd.k}"` : ""}>${fd.list ? `<datalist id="dl_${fd.k}">${fd.list.map(x => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}`;
    }
    return `<label class="${cls}">${esc(fd.label)}${input}</label>`;
  }).join("");
  const changed = values.by && values.at ? `<p class="form-meta">Naposledy upravil${fem(values.by)} ${esc(values.by === "A" ? nameA() : nameB())}, ${esc(whenTxt(values.at))}</p>` : "";
  $("modal").innerHTML = `<form id="mform" novalidate><h2 id="modalTitle">${esc(title)}</h2>${changed}<div class="fields">${html}</div>${hint ? `<div class="hint">${hint}</div>` : ""}<p class="err" id="ferr"></p>
    <div class="actions">${onDelete ? `<button class="btn ghost danger" type="button" id="mdel">Zmazať</button>` : ""}<div class="r"><button class="btn" type="button" data-act="closeModal">Zrušiť</button>${onSave ? `<button class="btn primary" type="submit">${esc(saveLabel)}</button>` : ""}</div></div></form>`;
  $("modal").classList.toggle("wide", wide);
  $("modalBack").classList.add("open"); modalOpen = true;
  hydrateFiles();
  const first = $("modal").querySelector(".input"); if (first) first.focus();
  $("mform").addEventListener("submit", ev => {
    ev.preventDefault();
    const out = {};
    for (const fd of fields) {
      const el = $("f_" + fd.k);
      if (fd.type === "custom") { const r = fd.read(el); if (r.error) { $("ferr").textContent = r.error; return; } if (r.value !== undefined) out[fd.k] = r.value; continue; }
      out[fd.k] = fd.type === "checkbox" ? el.checked : fd.type === "number" ? num(el.value) : el.value.trim();
      if (fd.req && !out[fd.k]) { $("ferr").textContent = `Vyplňte „${fd.label}“.`; el.focus(); return; }
    }
    if (onSave(out) !== false) { closeModal(); save(); render(); }
  });
  const del = $("mdel");
  if (del) del.addEventListener("click", () => {
    if (!del.dataset.armed) { del.dataset.armed = "1"; del.textContent = "Naozaj zmazať?"; del.classList.remove("ghost"); return; }
    onDelete(); closeModal(); save(); render();
  });
}
function closeModal() { $("modalBack").classList.remove("open"); $("modal").innerHTML = ""; modalOpen = false; if (sync.pendingRemote) setTimeout(pull, 0); if (sync.pendingAnswers) setTimeout(pullAnswers, 0); }

const ownerOpts = () => [["AB", "Spolu"], ["A", `${nameA()} (ženích)`], ["B", `${nameB()} (nevesta)`]];
function taskForm(t) {
  const isNew = !t;
  const defSec = ui.sec !== "all" ? ui.sec : (S.sections[0] || {}).id;
  openForm({
    title: isNew ? "Nová úloha" : "Upraviť úlohu",
    values: t || { sectionId: defSec, phase: suggestPhase(), owner: defSec === "s-zenich" ? "A" : defSec === "s-nevesta" ? "B" : "AB" },
    fields: [
      { k: "title", label: "Úloha", full: true, req: true },
      { k: "sectionId", label: "Sekcia", type: "select", options: S.sections.map(s => [s.id, s.name]) },
      { k: "owner", label: "Kto má na starosti", type: "select", options: ownerOpts() },
      { k: "phase", label: "Kedy", type: "select", options: PHASES.map(p => [p.key, p.label]) },
      { k: "due", label: "Vlastný termín (nepovinné)", type: "date" },
      { k: "note", label: "Poznámka", type: "textarea", full: true },
      filesField("tasks", t),
      { k: "done", label: "Hotovo", type: "checkbox" }
    ],
    hint: S.sections.length ? "" : "Najprv si vytvorte aspoň jednu sekciu.",
    onSave: v => {
      if (!v.sectionId) { $("ferr").textContent = "Vyberte sekciu."; return false; }
      if (isNew) S.tasks.push({ id: uid("t"), ...v, order: Date.now() }); else Object.assign(t, v);
    },
    onDelete: isNew ? null : () => { dropFiles(t); S.tasks = S.tasks.filter(x => x !== t); }
  });
}
function suggestPhase() {
  const W = wDate(); if (!W) return "x";
  const months = (W - today()) / (30.44 * 86400000);
  return months > 12 ? "p12" : months > 9 ? "p9" : months > 6 ? "p6" : months > 3 ? "p3" : months > 1 ? "p1" : dayDiff(today(), W) > 7 ? "m" : "w";
}
function sectionForm(sec) {
  const isNew = !sec;
  const cnt = sec ? S.tasks.filter(t => t.sectionId === sec.id).length : 0;
  openForm({
    title: isNew ? "Nová sekcia" : "Upraviť sekciu",
    values: sec || {},
    fields: [{ k: "name", label: "Názov sekcie", full: true, req: true, ph: "napr. Svadobná cesta, Rozlúčka so slobodou…" }],
    hint: !isNew && cnt ? `Zmazaním sekcie zmažete aj ${cnt} ${plural(cnt, "úlohu", "úlohy", "úloh")} v nej.` : "",
    onSave: v => { if (isNew) { const id = uid("s"); S.sections.push({ id, name: v.name }); ui.sec = id; } else sec.name = v.name; },
    onDelete: isNew ? null : () => { S.sections = S.sections.filter(x => x !== sec); dropFiles(S.tasks.filter(t => t.sectionId === sec.id)); S.tasks = S.tasks.filter(t => t.sectionId !== sec.id); ui.sec = "all"; }
  });
}
function budgetForm(e, catId) {
  const isNew = !e;
  openForm({
    title: isNew ? "Nová položka rozpočtu" : "Detail položky",
    values: e || { catId: catId || (S.budgetCats[0] || {}).id, payer: "my", status: "napad" },
    fields: [
      { k: "name", label: "Položka", req: true },
      { k: "catId", label: "Kategória", type: "select", options: S.budgetCats.map(c => [c.id, c.name]) },
      { k: "vendor", label: "Dodávateľ" },
      { k: "contact", label: "Kontakt", ph: "telefón, e-mail, web" },
      { k: "planned", label: "Odhad €", type: "number" },
      { k: "actual", label: "Dohodnutá cena €", type: "number" },
      { k: "paid", label: "Zaplatené €", type: "number" },
      { k: "due", label: "Termín ďalšej platby", type: "date" },
      { k: "payer", label: "Kto platí", type: "select", options: PAYERS },
      { k: "status", label: "Stav", type: "select", options: EXP_STATUS },
      { k: "note", label: "Poznámka", type: "textarea", full: true, ph: "čo je v cene, zálohy, storno podmienky…" },
      filesField("budget", e)
    ],
    onSave: v => { if (isNew) S.budget.push({ id: uid("b"), ...v }); else Object.assign(e, v); },
    onDelete: isNew ? null : () => { dropFiles(e); S.budget = S.budget.filter(x => x !== e); }
  });
}
function catForm(c) {
  const isNew = !c;
  openForm({
    title: isNew ? "Nová kategória rozpočtu" : "Premenovať kategóriu", values: c || {},
    fields: [{ k: "name", label: "Názov kategórie", full: true, req: true }],
    onSave: v => { if (isNew) S.budgetCats.push({ id: uid("c"), name: v.name }); else c.name = v.name; }
  });
}
function personCard(p) {
  const f = (label, input, cls = "") => `<label class="${cls}">${label}${input}</label>`;
  return `<div class="person" data-pid="${esc(p.id)}">
    <div class="person-h"><b class="person-no"></b><button type="button" class="btn sm ghost danger" data-act="delPerson">Odobrať</button></div>
    <div class="person-f">
      ${f("Meno", `<input class="input" data-f="name" value="${esc(p.name)}" placeholder="napr. Ema Nováková">`, "pf-wide")}
      ${f("Dospelý / dieťa", `<select class="input" data-f="kid">${opt(P_TYPE, p.kid ? "k" : "a")}</select>`)}
      ${f("Vek dieťaťa", `<input class="input" data-f="age" type="number" min="0" max="17" step="1" inputmode="numeric" value="${esc(p.age)}" placeholder="roky">`, `pf-age${p.kid ? "" : " is-off"}`)}
      ${f("Menu", `<select class="input" data-f="menu">${opt(MENU, p.menu || "standard")}</select>`, "pf-food")}
      ${f("Porcia", `<select class="input" data-f="portion">${opt(PORTIONS, p.portion || "cela")}</select>`, "pf-food")}
      ${f("Odpoveď", `<select class="input" data-f="rsvp">${opt(P_RSVP, p.rsvp || "")}</select>`)}
      ${f("Alergie / diéta", `<input class="input" data-f="allergies" value="${esc(p.allergies)}" placeholder="orechy, laktóza…">`, "pf-wide")}
      <fieldset class="pf-drinks${p.kid ? " is-off" : ""}"><legend>Alkohol</legend>
        ${[[NO_DRINK, "Nepije"], ...DRINKS.map(d => [d.k, d.label])].map(([k, l]) => `<label class="tick"><input type="checkbox" data-drink="${k}" ${(p.drinks || []).includes(k) ? "checked" : ""}>${esc(l)}</label>`).join("")}
      </fieldset>
    </div></div>`;
}
const peopleField = (people, eve) => ({
  k: "people", label: "Osoby", type: "custom", full: true,
  render: () => `<div class="people-h"><span>Osoby v pozvánke</span><span class="small muted">Menu, porcia a alergie sa nastavujú pre každého zvlášť.</span></div>
    <div class="people-ed${eve ? " eve" : ""}" id="peopleEd">${people.map(personCard).join("")}</div>
    <div class="people-add"><button class="btn sm" type="button" data-act="addPerson" data-kid="0">+ Dospelý</button><button class="btn sm" type="button" data-act="addPerson" data-kid="1">+ Dieťa</button></div>`,
  read: el => {
    const cards = [...el.querySelectorAll(".person")];
    if (!cards.length) return { error: "Pridajte aspoň jednu osobu." };
    return { value: cards.map(c => {
      const v = k => c.querySelector(`[data-f="${k}"]`).value.trim();
      const kid = v("kid") === "k";
      const drinks = kid ? [] : [...c.querySelectorAll("[data-drink]:checked")].map(x => x.dataset.drink);
      const old = people.find(p => p.id === c.dataset.pid); // stôl a ďalšie údaje, ktoré vo formulári nie sú
      return { ...old, id: c.dataset.pid, name: v("name"), kid, age: kid && v("age") !== "" ? Math.max(0, Math.round(num(v("age")))) : "", menu: v("menu"), portion: v("portion"), allergies: v("allergies"), rsvp: v("rsvp"), drinks };
    }) };
  }
});
function guestForm(g) {
  const isNew = !g;
  const groups = [...new Set(S.guests.map(x => x.group).filter(Boolean))];
  const people = isNew ? [newPerson(false)] : g.people;
  openForm({
    title: isNew ? "Nová pozvánka" : "Upraviť pozvánku", wide: true,
    values: g || { side: ui.guestSide !== "all" ? ui.guestSide : "AB", rsvp: "neodoslane", invMode: "auto" },
    fields: [
      { k: "name", label: "Názov pozvánky (rodina, pár alebo osoba)", full: true, req: true, ph: "napr. Novákovci" },
      { k: "side", label: "Strana", type: "select", options: [["AB", "Spoloční"], ["A", nameA()], ["B", nameB()]] },
      { k: "group", label: "Skupina", ph: "rodina, kamaráti, práca…", list: groups },
      { k: "invMode", label: "Pozvánky", type: "select", options: INV_MODES, def: "auto", full: true },
      { k: "rsvp", label: "Odpoveď za celú pozvánku", type: "select", options: RSVP },
      { k: "evening", label: `Večerný hosť: bez obradu a večere${eveFrom() ? `, prichádza od ${eveFrom()}` : ""}`, type: "checkbox", full: true },
      peopleField(people, !!(g && g.evening)),
      ...(g && (g.rsvpAt || g.rsvpNote) ? [{ k: "_rsvp", type: "custom", full: true, render: () => `<div class="hint" style="margin:0">Odpovedali cez odkaz ${esc(whenTxt(g.rsvpAt))}.${g.rsvpNote ? `<br>Odkaz pre vás: „${esc(g.rsvpNote)}“` : ""}</div>`, read: () => ({}) }] : []),
      { k: "prefs", label: "Preferencie", full: true, ph: "sedieť pri…, nepijú alkohol, obľúbená pesnička" },
      { k: "phone", label: "Telefón" },
      { k: "email", label: "E-mail" },
      { k: "nights", label: "Počet nocí ubytovania", type: "number" },
      { k: "lodging", label: "Potrebujú ubytovanie", type: "checkbox" },
      { k: "transport", label: "Potrebujú odvoz", type: "checkbox" },
      { k: "gift", label: "Dar", full: true },
      { k: "note", label: "Poznámka", type: "textarea", full: true }
    ],
    onSave: v => { if (isNew) S.guests.push({ id: uid("g"), ...v }); else Object.assign(g, v); },
    onDelete: isNew ? null : () => { S.guests = S.guests.filter(x => x !== g); }
  });
}
function tlForm(h) {
  const isNew = !h;
  openForm({
    title: isNew ? "Nový bod programu" : "Upraviť bod programu",
    values: h || { kind: "ine" },
    fields: [
      { k: "time", label: "Začiatok", type: "time", req: true },
      { k: "end", label: "Koniec (nepovinné)", type: "time" },
      { k: "title", label: "Názov", full: true, req: true, ph: "napr. Prvý tanec" },
      { k: "desc", label: "Popis", type: "textarea", full: true, ph: "čo sa deje, na čo nezabudnúť" },
      { k: "place", label: "Miesto" },
      { k: "who", label: "Kto zodpovedá", ph: "starejší, DJ, svedok…" },
      { k: "kind", label: "Typ", type: "select", options: KINDS }
    ],
    onSave: v => { if (isNew) S.timeline.push({ id: uid("h"), ...v }); else Object.assign(h, v); },
    onDelete: isNew ? null : () => { S.timeline = S.timeline.filter(x => x !== h); }
  });
}
function colForm(c) {
  const t = S.tables.find(x => x.id === ui.table); if (!t) return;
  const isNew = !c;
  openForm({
    title: isNew ? "Nový stĺpec" : "Upraviť stĺpec", values: c || { type: "text" },
    fields: [{ k: "name", label: "Názov stĺpca", req: true }, { k: "type", label: "Typ", type: "select", options: COLTYPES }],
    onSave: v => {
      if (isNew) { const col = { id: uid("k"), ...v }; t.columns.push(col); t.rows.forEach(r => { r.cells[col.id] = v.type === "check" ? false : ""; }); }
      else Object.assign(c, v);
    },
    onDelete: isNew || t.columns.length < 2 ? null : () => { t.columns = t.columns.filter(x => x !== c); t.rows.forEach(r => delete r.cells[c.id]); }
  });
}
function tableForm() {
  openForm({
    title: "Nová tabuľka", values: { cols: "Názov, Poznámka" },
    fields: [
      { k: "title", label: "Názov tabuľky", full: true, req: true, ph: "napr. Playlist, Zoznam darov, Balenie na svadobnú cestu" },
      { k: "cols", label: "Stĺpce (oddelené čiarkou)", full: true, req: true },
      { k: "money", label: "Pridať stĺpec Suma €", type: "checkbox" },
      { k: "check", label: "Pridať stĺpec Hotovo ✓", type: "checkbox" }
    ],
    hint: "Typ každého stĺpca neskôr zmeníte kliknutím na jeho názov.",
    onSave: v => {
      const cols = v.cols.split(",").map(x => x.trim()).filter(Boolean).map(name => ({ id: uid("k"), name, type: "text" }));
      if (v.money) cols.push({ id: uid("k"), name: "Suma €", type: "number" });
      if (v.check) cols.push({ id: uid("k"), name: "Hotovo", type: "check" });
      if (!cols.length) cols.push({ id: uid("k"), name: "Názov", type: "text" });
      const t = { id: uid("tb"), title: v.title, columns: cols, rows: [] };
      for (let i = 0; i < 3; i++) t.rows.push(newRow(t));
      S.tables.push(t); ui.table = t.id;
    }
  });
}
function newRow(t) { return { id: uid("r"), cells: Object.fromEntries(t.columns.map(c => [c.id, c.type === "check" ? false : ""])) }; }
function settingsForm() {
  openForm({
    title: "Nastavenia svadby", values: { ...S.settings, budget: num(S.settings.budget) },
    fields: [
      { k: "nameA", label: "Ženích", req: true }, { k: "nameB", label: "Nevesta", req: true },
      { k: "date", label: "Dátum svadby", type: "date" }, { k: "time", label: "Čas obradu", type: "time" },
      { k: "ceremony", label: "Obrad", ph: "napr. Kostol sv. Anny" }, { k: "venue", label: "Hostina", ph: "napr. Penzión pod hájom" },
      { k: "eveningTime", label: "Večerní hostia od", type: "time" },
      { k: "budget", label: "Celkový rozpočet €", type: "number" },
      { k: "_notif", type: "custom", full: true, render: () => `<div class="files-l">Upozornenia na tomto zariadení</div><div id="notifBox" class="notif"><span class="small muted">Načítavam…</span></div>`, read: () => ({}) }
    ],
    onSave: v => { S.settings = { ...S.settings, ...v }; }
  });
  refreshNotif();
}

/* ---------- Upozornenia na telefón (Web Push, funkcia „notify“, supabase/notify.sql) ----------
   Odber je na zariadenie: tabuľka push_subs (endpoint, kľúče, kto, časové pásmo, druhy upozornení). */
const VAPID_PUBLIC = "BKT1rgPJqdXVPgVxtqO4srEr7UU_-k-gCMcfUHwF9xxMFkXRFalcirclrP7ZA_B6p-tPCwTOfgJeHXuX1d1jbwM";
const NOTIF_KINDS = [["weekly", "Súhrn týždňa (pondelok 8:00)"], ["pay", "Platby 3 dni vopred (8:00)"], ["changes", "Zmeny od partnera (najviac raz za hodinu)"]];
const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), c => c.charCodeAt(0));
async function pushSub() { try { const r = await navigator.serviceWorker.getRegistration(); return r ? await r.pushManager.getSubscription() : null; } catch (e) { return null; } }
async function refreshNotif() {
  const box = $("notifBox"); if (!box) return;
  const set = html => { const b = $("notifBox"); if (b) b.innerHTML = html; };
  if (!pushOk()) {
    set(`<p class="small muted">${isIOS() ? "Na iPhone fungujú upozornenia len v plánovači pridanom na plochu: v Safari Zdieľať → Pridať na plochu, potom ho otvorte z plochy (iOS 16.4 alebo novší)." : "Tento prehliadač upozornenia nepodporuje."}</p>`); return;
  }
  if (!me()) { set(`<p class="small muted">Najprv vyberte, kto používa toto zariadenie.</p><button class="btn sm" type="button" data-act="askWho">Vybrať</button>`); return; }
  if (Notification.permission === "denied") { set(`<p class="small muted">Upozornenia sú pre plánovač v telefóne zakázané. Povoľte ich v nastaveniach telefónu (Upozornenia → Svadba) a otvorte Nastavenia znova.</p>`); return; }
  if (!sync.client) { set(`<p class="small muted">Upozornenia sa dajú nastaviť len s pripojením k spoločnej databáze.</p>`); return; }
  const sub = await pushSub();
  if (!sub) { set(`<p class="small muted" style="margin:0 0 8px">Pondelňajší súhrn úloh, pripomienky platieb a zmeny od partnera priamo na tento telefón.</p><button class="btn sm primary" type="button" data-act="notifOn">Zapnúť upozornenia</button>`); return; }
  const { data } = await sync.client.from("push_subs").select("prefs").eq("endpoint", sub.endpoint).maybeSingle();
  if (!data) { await saveSub(sub); }
  const prefs = { weekly: true, pay: true, changes: true, ...((data && data.prefs) || {}) };
  set(`<div class="notif-on">${NOTIF_KINDS.map(([k, l]) => `<label class="cb"><span class="check"><input type="checkbox" data-notif="${k}" ${prefs[k] ? "checked" : ""}></span>${l}</label>`).join("")}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" type="button" data-act="notifTest">Poslať skúšobné</button><button class="btn sm ghost danger" type="button" data-act="notifOff">Vypnúť na tomto zariadení</button></div>`);
}
async function saveSub(sub, extra) {
  const j = sub.toJSON();
  const row = { endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, who: me(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Bratislava", ...(extra || {}) };
  const { error } = await sync.client.from("push_subs").upsert(row, { onConflict: "endpoint" });
  return !error;
}
async function notifOn() {
  const box = $("notifBox"); if (box) box.innerHTML = `<span class="small muted">Zapínam upozornenia…</span>`;
  let perm;
  try { perm = await Notification.requestPermission(); } catch (e) { perm = "denied"; }
  if (perm !== "granted") { toast("Bez povolenia upozornení to nepôjde."); refreshNotif(); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
    if (!(await saveSub(sub, { prefs: { weekly: true, pay: true, changes: true }, last_change_at: Date.now() }))) throw new Error("save");
    toast("Upozornenia sú zapnuté");
  } catch (e) { toast("Upozornenia sa nepodarilo zapnúť. Skúste znova."); }
  refreshNotif();
}
async function notifOff() {
  const sub = await pushSub();
  if (sub) { if (sync.client) await sync.client.from("push_subs").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe().catch(() => { }); }
  toast("Upozornenia sú na tomto zariadení vypnuté"); refreshNotif();
}
async function notifTest() {
  const sub = await pushSub(); if (!sub || !sync.client) return;
  const { error } = await sync.client.functions.invoke("notify", { body: { mode: "test", endpoint: sub.endpoint } });
  toast(error ? "Skúšobné upozornenie sa nepodarilo poslať. Je nasadená funkcia notify?" : "Skúšobné upozornenie odoslané");
}
async function notifPref(k, on) {
  const sub = await pushSub(); if (!sub || !sync.client) return;
  const { data } = await sync.client.from("push_subs").select("prefs").eq("endpoint", sub.endpoint).maybeSingle();
  const prefs = { weekly: true, pay: true, changes: true, ...((data && data.prefs) || {}), [k]: on };
  const { error } = await sync.client.from("push_subs").update({ prefs }).eq("endpoint", sub.endpoint);
  if (error) toast("Nastavenie sa nepodarilo uložiť.");
}
// pri spustení: časové pásmo a osoba zariadenia (napr. po presune do zahraničia)
async function syncPushDevice() { if (!pushOk() || !me() || !sync.client || Notification.permission !== "granted") return; const sub = await pushSub(); if (sub) saveSub(sub); }
// po uložení zmien dať vedieť funkcii (zmeny od partnera); odloží sa o minútu, aby sa zmeny zhrnuli
let notifyTimer;
function notifyChangeSoon() { clearTimeout(notifyTimer); notifyTimer = setTimeout(() => { if (sync.client) sync.client.functions.invoke("notify", { body: { mode: "change" } }).catch(() => { }); }, 60000); }
function dataMenu() {
  openForm({
    title: "Záloha a prenos dát", fields: [],
    hint: `${sync.client ? "Dáta sú v spoločnej databáze. Starší stav obnovíte v Histórii verzií; zálohu do súboru si môžete stiahnuť kedykoľvek." : "Dáta sa ukladajú iba v tomto prehliadači. Ak chcete plánovač používať na viacerých zariadeniach alebo spolu s partnerom, stiahnite zálohu a na druhom zariadení ju načítajte."}
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
        <button class="btn" type="button" data-act="history">História verzií</button>
        <button class="btn" type="button" data-act="export">Stiahnuť zálohu (.json)</button>
        <button class="btn" type="button" data-act="import">Načítať zálohu</button>
        <button class="btn ghost danger" type="button" data-act="reset">Obnoviť pôvodné dáta</button></div>`
  });
}

/* História verzií (supabase/history.sql): databáza ukladá predchádzajúce stavy, obnovenie cez planner_restore. */
function historyShell(body) {
  $("modal").innerHTML = `<h2 id="modalTitle">História verzií</h2>${body}<div class="actions"><div class="r"><button class="btn" type="button" data-act="closeModal">Zavrieť</button></div></div>`;
  $("modal").classList.remove("wide"); $("modalBack").classList.add("open"); modalOpen = true;
}
const whenTxt = iso => { const d = new Date(iso); return `${fmtD(d)} o ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
async function historyMenu() {
  if (!sync.client) { historyShell(`<p class="muted">História je v spoločnej databáze, ${navigator.onLine ? "ktorá teraz nie je pripojená." : "bez internetu nie je dostupná."}</p>`); return; }
  historyShell(`<p class="muted">Načítavam…</p>`);
  const { data, error } = await sync.client.from("planner_history").select("id, saved_at, summary").eq("planner_id", ROW).order("saved_at", { ascending: false }).limit(100);
  if (!modalOpen || !$("modalTitle") || $("modalTitle").textContent !== "História verzií") return; // medzitým zatvorené
  if (error) { historyShell(`<p class="err">História nie je dostupná${/planner_history|relation|schema cache/i.test(error.message) ? ": v Supabase ešte nie je spustený súbor supabase/history.sql." : ". Skúste to znova."}</p>`); return; }
  historyShell(`<p class="muted small">Stav pred zmenami sa ukladá najviac raz za 10 minút a drží sa 60 dní. Pred obnovením sa súčasný stav uloží sem, takže obnovenie sa dá vrátiť. Obnovenie sa prejaví aj u partnera.</p>
    ${data.length ? `<div class="list hist">${data.map(h => `<div class="row r2"><div><span class="t" style="cursor:default">${esc(whenTxt(h.saved_at))}</span><span class="sub">${esc(h.summary || "")}</span></div>
      <div class="meta"><button class="btn sm" type="button" data-act="restoreVer" data-id="${esc(h.id)}" data-when="${esc(whenTxt(h.saved_at))}">Obnoviť</button></div></div>`).join("")}</div>`
      : `<div class="list"><div class="empty">Zatiaľ žiadne staršie verzie. Prvá sa uloží pri najbližšej zmene.</div></div>`}`);
}
async function restoreVersion(id, when) {
  if (!sync.client || !confirm(`Obnoviť plánovač do stavu z ${when}?\n\nZmena sa prejaví aj u partnera. Súčasný stav sa uloží do histórie, takže sa dá vrátiť.`)) return;
  clearTimeout(sync.timer);
  if (sync.dirty && !sync.pushing) await push(); // najprv uložiť rozpísané zmeny
  if (sync.dirty || sync.pushing) { toast("Ešte sa ukladajú posledné zmeny. Skúste o chvíľu."); return; }
  const { error } = await sync.client.rpc("planner_restore", { hist_id: Number(id) });
  if (error) { toast("Obnovenie zlyhalo. Skontrolujte pripojenie a skúste znova."); return; }
  closeModal(); await pull(); publishInvitesSoon();
  toast(`Obnovené do stavu z ${when}`);
}

/* ---------- export / import / Excel ---------- */
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/* Excel: jeden .xlsx s hárkom pre každú časť plánovača. SheetJS sa načíta až pri prvom exporte. */
const XLSX_SRC = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.mini.min.js";
const XLSX_SRI = "sha384-6fBkVFQw1YKyYpZpKf7bguegzeJqso45fTePEWGNuVaGy70fxEhICA/yswrPjW4+";
let xlsxLoading = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxLoading) xlsxLoading = new Promise((res, rej) => {
    const sc = document.createElement("script"); sc.src = XLSX_SRC; sc.integrity = XLSX_SRI; sc.crossOrigin = "anonymous";
    sc.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error("XLSX"));
    sc.onerror = () => { xlsxLoading = null; sc.remove(); rej(new Error("XLSX")); };
    document.head.appendChild(sc);
  });
  return xlsxLoading;
}
const xnum = n => Math.round(num(n) * 100) / 100;
const yes = v => v ? "áno" : "";
function excelSheets() {
  const guests = [["Pozvánka", "Pozvánky", "Meno", "Dospelý / dieťa", "Vek", "Odpoveď", "Účasť", "Menu", "Porcia", "Alergie / diéta", "Alkohol", "Strana", "Skupina", "Stôl", "Preferencie", "Telefón", "E-mail", "Ubytovanie", "Noci", "Odvoz", "Dar", "Poznámka"]];
  S.guests.slice().sort((a, b) => String(a.name).localeCompare(b.name, "sk")).forEach(g => g.people.forEach((p, i) => guests.push([g.name, invMode(g) === "individualne" ? "individuálna" : "spoločná", personName(g, p, i), p.kid ? "dieťa" : "dospelý", p.kid && String(p.age ?? "").trim() !== "" ? num(p.age) : "", lbl(RSVP, effRsvp(g, p)), isEve(g) ? "večer" : "celý deň", isEve(g) ? "" : lbl(MENU, p.menu || "standard"), isEve(g) ? "bez večere" : lbl(PORTIONS, p.portion || "cela"), p.allergies, drinkLabel(p), sideName(g.side || "AB"), g.group, (seatTable(p.seat) || {}).name || "", g.prefs, g.phone, g.email, yes(g.lodging), num(g.nights) || "", yes(g.transport), g.gift, g.note])));
  const budget = [["Kategória", "Položka", "Dodávateľ", "Kontakt", "Kto platí", "Odhad €", "Cena €", "Zaplatené €", "Zostáva €", "Termín platby", "Stav", "Poznámka"]];
  S.budgetCats.forEach(c => S.budget.filter(e => e.catId === c.id).forEach(e => budget.push([c.name, e.name, e.vendor, e.contact, lbl(PAYERS, e.payer || "my"), xnum(e.planned), xnum(e.actual), xnum(e.paid), xnum(left(e)), fmtD(e.due), lbl(EXP_STATUS, e.status), e.note])));
  const tasks = [["Sekcia", "Úloha", "Kto má na starosti", "Kedy", "Termín", "Hotové", "Poznámka"]];
  const secIdx = id => { const i = S.sections.findIndex(x => x.id === id); return i < 0 ? S.sections.length : i; };
  S.tasks.slice().sort((a, b) => secIdx(a.sectionId) - secIdx(b.sectionId) || sortTasks(a, b)).forEach(t => tasks.push([sectionName(t.sectionId), t.title, lbl(ownerOpts(), t.owner || "AB"), (PHASES.find(p => p.key === t.phase) || PHASES[PHASES.length - 1]).label, fmtD(effDue(t)), yes(t.done), t.note]));
  const timeline = [["Začiatok", "Koniec", "Názov", "Popis", "Miesto", "Kto zodpovedá", "Typ"]];
  sortedTimeline().forEach(h => timeline.push([h.time, h.end, h.title, h.desc, h.place, h.who, lbl(KINDS, h.kind || "ine")]));
  const offers = [["Kategória", "Názov", "Stav", "Cena €", "Cena je", "Kapacita", "Voľné termíny", "Kontakt", "Web", "Čo je v cene", "Plusy", "Mínusy", `Hodnotenie ${nameA()}`, `Hodnotenie ${nameB()}`, "Poznámka"]];
  S.offers.forEach(o => offers.push([offerCat(o), o.name, lbl(OFFER_STATUS, o.status || "tip"), num(o.price) ? xnum(o.price) : "", lbl(OFFER_UNITS, o.unit || "spolu"), num(o.capacity) || "", o.dates, o.contact, o.web, o.includes, lines(o.pros).join("; "), lines(o.cons).join("; "), num(o.rateA) || "", num(o.rateB) || "", o.note]));
  const seating = [["Stôl", "Meno", "Pozvánka", "Dospelý / dieťa", "Menu", "Alergie / diéta"]];
  S.seatTables.forEach(t => allPeople().filter(x => x.p.seat === t.id && x.r !== "nepride").forEach(x => seating.push([t.name, personName(x.g, x.p, x.i), x.g.name, x.p.kid ? "dieťa" : "dospelý", isEve(x.g) ? "večerný hosť, bez večere" : lbl(MENU, x.p.menu || "standard"), x.p.allergies])));
  const notes = [["Názov", "Text", "Upravené", "Prílohy"]];
  S.notes.forEach(n => notes.push([n.title, n.body, n.updated ? whenTxt(num(n.updated)) : "", filesOf(n).map(f => f.name).join(", ")]));
  const sheets = [["Hostia", guests], ["Zasadací poriadok", seating], ["Rozpočet", budget], ["Ponuky", offers], ["Checklist", tasks], ["Harmonogram", timeline], ["Poznámky", notes]];
  S.tables.forEach(t => sheets.push([t.title || "Tabuľka", [t.columns.map(c => c.name), ...t.rows.map(r => t.columns.map(c => { const v = r.cells[c.id]; return c.type === "check" ? yes(v) : c.type === "number" ? (v === "" || v == null ? "" : xnum(v)) : c.type === "date" ? fmtD(v) : v; }))]]));
  return sheets;
}
async function exportXlsx() {
  let X;
  try { X = await loadXlsx(); } catch (e) { toast("Excel sa nepodarilo pripraviť. Skontrolujte pripojenie na internet a skúste znova."); return; }
  const wb = X.utils.book_new(); const used = new Set();
  excelSheets().forEach(([title, rows]) => {
    // názov hárka: max. 31 znakov, bez \ / ? * [ ] :, jedinečný
    const base = String(title).replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Tabuľka";
    let name = base;
    for (let i = 2; used.has(name.toLocaleLowerCase("sk")); i++) name = `${base.slice(0, 30 - String(i).length)} ${i}`;
    used.add(name.toLocaleLowerCase("sk"));
    const ws = X.utils.aoa_to_sheet(rows.map(r => r.map(c => c ?? "")));
    ws["!cols"] = rows[0].map((_, c) => ({ wch: Math.min(50, Math.max(8, ...rows.map(r => String(r[c] ?? "").length)) + 2) }));
    X.utils.book_append_sheet(wb, ws, name);
  });
  X.writeFile(wb, `svadba-${stamp()}.xlsx`, { compression: true });
  toast("Excel stiahnutý");
}
/* Apple / Google kalendár: každá nesplnená úloha s termínom je celodenná udalosť v deň termínu,
   pripomienka v pondelok o 9:00 v týždni termínu. Rovnaké UID → opätovný import udalosť aktualizuje. */
const icsTasks = () => S.tasks.filter(t => !t.done && effDue(t)).sort((a, b) => effDue(a) - effDue(b));
const icsPayments = () => S.budget.filter(e => left(e) > 0 && parseISO(e.due)).sort((a, b) => parseISO(a.due) - parseISO(b.due));
const icsAny = () => icsTasks().length + icsPayments().length > 0;
function exportIcs() {
  const tasks = icsTasks(), pays = icsPayments();
  if (!tasks.length && !pays.length) { toast("Žiadna nesplnená úloha ani nezaplatená platba nemá termín."); return; }
  const ymd = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const txt = v => String(v ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const enc = new TextEncoder();
  const fold = line => { // riadky max. 75 bajtov (RFC 5545)
    const out = []; let cur = "", lim = 75;
    for (const ch of line) { if (enc.encode(cur + ch).length > lim) { out.push(cur); cur = " "; lim = 75; } cur += ch; }
    out.push(cur); return out.join("\r\n");
  };
  const n = new Date();
  const stampUtc = `${n.getUTCFullYear()}${pad(n.getUTCMonth() + 1)}${pad(n.getUTCDate())}T${pad(n.getUTCHours())}${pad(n.getUTCMinutes())}${pad(n.getUTCSeconds())}Z`;
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Svadobny planovac//SK", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + txt(`Svadba ${nameA()} & ${nameB()}`)];
  tasks.forEach(t => {
    const d = effDue(t), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const back = (d.getDay() + 6) % 7; // dní od pondelka
    const trig = back * 24 - 9; // pondelok 9:00 vzhľadom na začiatok dňa termínu
    const desc = [t.note, `Sekcia: ${sectionName(t.sectionId)}`, `Kto: ${lbl(ownerOpts(), t.owner || "AB")}`].filter(Boolean).join("\n");
    L.push("BEGIN:VEVENT", `UID:${t.id}@svadobny-planovac`, `DTSTAMP:${stampUtc}`, `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(next)}`,
      "SUMMARY:" + txt(t.title), "DESCRIPTION:" + txt(desc), "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt(t.title), `TRIGGER:${trig > 0 ? "-" : ""}PT${Math.abs(trig)}H`, "END:VALARM", "END:VEVENT");
  });
  // platby: celodenná udalosť v deň termínu, pripomienka 3 dni vopred o 9:00
  pays.forEach(e => {
    const d = parseISO(e.due), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const title = `Platba: ${e.name} – ${eur(left(e))}`;
    const desc = [e.vendor && `Dodávateľ: ${e.vendor}`, `Zostáva zaplatiť: ${eur(left(e))}`, `Kto platí: ${lbl(PAYERS, e.payer || "my")}`, e.contact && `Kontakt: ${e.contact}`, e.note].filter(Boolean).join("\n");
    L.push("BEGIN:VEVENT", `UID:${e.id}@svadobny-planovac`, `DTSTAMP:${stampUtc}`, `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(next)}`,
      "SUMMARY:" + txt(title), "DESCRIPTION:" + txt(desc), "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt(title), "TRIGGER:-PT63H", "END:VALARM", "END:VEVENT");
  });
  L.push("END:VCALENDAR");
  download(`svadba-kalendar-${stamp()}.ics`, L.map(fold).join("\r\n") + "\r\n", "text/calendar;charset=utf-8");
  const parts = [tasks.length && `${tasks.length} ${plural(tasks.length, "úloha", "úlohy", "úloh")}`, pays.length && `${pays.length} ${plural(pays.length, "platba", "platby", "platieb")}`].filter(Boolean);
  toast(`Do kalendára: ${parts.join(" a ")}. Súbor otvorte v Kalendári.`);
}
function exportJson() { download(`svadba-zaloha-${stamp()}.json`, JSON.stringify(S, null, 2), "application/json"); toast("Záloha stiahnutá"); }
function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || (d.version !== 1 && d.version !== 2) || !Array.isArray(d.tasks)) throw new Error("format");
      if (!confirm(`Načítať zálohu? Súčasné dáta ${sync.client ? "v spoločnej databáze (aj u partnera)" : "v tomto prehliadači"} sa nahradia.`)) return;
      S = migrate(d); trackReset(); save(); closeModal(); render(); toast("Záloha načítaná");
    } catch (e) { alert("Tento súbor nie je záloha svadobného plánovača."); }
  };
  r.readAsText(file);
}

/* ---------- udalosti ---------- */
document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]"); if (!el) return;
  if (el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type !== "button")) return;
  const a = el.dataset.act, id = el.dataset.id;
  const tbl = () => S.tables.find(x => x.id === ui.table);
  switch (a) {
    case "settings": settingsForm(); break;
    case "more": moreMenu(); break;
    case "dataMenu": dataMenu(); break;
    case "closeModal": closeModal(); break;
    case "export": exportJson(); break;
    case "history": historyMenu(); break;
    case "addOffer": offerForm(null, el.dataset.cat); break;
    case "editOffer": offerForm(S.offers.find(o => o.id === id)); break;
    case "chooseOffer": chooseOffer(S.offers.find(o => o.id === id)); break;
    case "rateOffer": { const o = S.offers.find(x => x.id === id); const k = "rate" + el.dataset.who, v = Number(el.dataset.v); o[k] = num(o[k]) === v ? 0 : v; save(); render(); break; }
    case "restoreVer": restoreVersion(el.dataset.id, el.dataset.when); break;
    case "import": $("importFile").click(); break;
    case "reset": if (confirm(`Naozaj vymazať všetky dáta${sync.client ? " (aj v spoločnej databáze u partnera)" : ""} a začať s pôvodným checklistom? Odporúčame najprv stiahnuť zálohu.`)) { S = freshState(); trackReset(); save(); closeModal(); render(); toast("Plánovač obnovený"); } break;
    case "print": window.print(); break;
    case "lock": closeModal(); (sync.client ? sync.client.auth.signOut() : Promise.resolve()).catch(() => { }).then(() => { if (window.lockPlanner) window.lockPlanner(); }); break;
    // checklist
    case "sec": ui.sec = id; render(); window.scrollTo({ top: $("view").offsetTop - 60 }); break;
    case "taskFilter": ui.taskFilter = el.dataset.v; render(); break;
    case "taskGroup": ui.taskGroup = el.dataset.v; render(); break;
    case "applyPlan": applyWeeklyPlan(); break;
    case "moveLate": moveLate(); break;
    case "askWho": askWho(); break;
    case "seatPick": { const k = el.dataset.v; if (seatSel.has(k)) seatSel.delete(k); else seatSel.add(k); render(); break; }
    case "seatPickInv": { const g = S.guests.find(x => x.id === id); const free = g.people.filter(p => !seatTable(p.seat) && effRsvp(g, p) !== "nepride").map(p => seatKey(g, p)); const all = free.every(k => seatSel.has(k)); free.forEach(k => all ? seatSel.delete(k) : seatSel.add(k)); render(); break; }
    case "seatHere": seatPeople(id); break;
    case "seatClear": seatPeople(null); break;
    case "seatCancel": seatSel.clear(); render(); break;
    case "addSeatTable": seatTableForm(); break;
    case "addSeatTables": addSeatTablesForm(); break;
    case "editSeatTable": seatTableForm(seatTable(id)); break;
    case "printSeating": window.print(); break;
    case "openFile": openFile(el.dataset.path); break;
    case "notifOn": notifOn(); break;
    case "rsvpLinks": rsvpLinks(); break;
    case "rsvpCopy": rsvpCopy(S.guests.find(g => g.id === id)); break;
    case "rsvpShare": rsvpShare(S.guests.find(g => g.id === id)); break;
    case "rsvpAll": ui.rsvpAll = !ui.rsvpAll; render(); break;
    case "seenRsvp": try { localStorage.setItem(RSVP_SEEN, String(Date.now())); } catch (e) { } render(); break;
    case "notifOff": notifOff(); break;
    case "notifTest": notifTest(); break;
    case "delFile": delFile(el.dataset.col, id, el.dataset.f); break;
    case "setMe": { try { localStorage.setItem(ME_KEY, el.dataset.v); if (!seenAt()) setSeen(); } catch (e) { } closeModal(); render(); toast(`Toto zariadenie patrí: ${el.dataset.v === "A" ? nameA() : nameB()}`); break; }
    case "seenChanges": setSeen(); render(); break;
    case "week": ui.week = el.dataset.v === "0" ? 0 : ui.week + Number(el.dataset.v); render(); break;
    case "ics": exportIcs(); break;
    case "addTask": taskForm(null); break;
    case "editTask": taskForm(S.tasks.find(t => t.id === id)); break;
    case "headMore": headMore(); break;
    case "taskNextWeek": { const t = S.tasks.find(x => x.id === id); if (t) taskNextWeek(t); break; }
    case "addSection": sectionForm(null); break;
    case "editSection": sectionForm(S.sections.find(s => s.id === id)); break;
    // rozpočet
    case "addCat": catForm(null); break;
    case "editCat": catForm(S.budgetCats.find(c => c.id === id)); break;
    case "delCat": {
      const c = S.budgetCats.find(x => x.id === id); const n = S.budget.filter(e => e.catId === id).length;
      if (confirm(`Zmazať kategóriu „${c.name}“${n ? ` aj s ${n} ${plural(n, "položkou", "položkami", "položkami")}` : ""}?`)) { S.budgetCats = S.budgetCats.filter(x => x !== c); dropFiles(S.budget.filter(e => e.catId === id)); S.budget = S.budget.filter(e => e.catId !== id); save(); render(); }
      break;
    }
    case "addBud": { const e = { id: uid("b"), catId: id, name: "", vendor: "", payer: "my", planned: 0, actual: 0, paid: 0, due: "", status: "napad", note: "" }; S.budget.push(e); save(); render(); const inp = $(`b-${e.id}-name`); if (inp) inp.focus(); break; }
    case "editBud": budgetForm(S.budget.find(e => e.id === id)); break;
    case "delBud": { const e = S.budget.find(x => x.id === id); if (!e.name && !cost(e) || confirm(`Zmazať položku „${e.name || "bez názvu"}“?`)) { dropFiles(e); S.budget = S.budget.filter(x => x !== e); save(); render(); } break; }
    case "xlsx": exportXlsx(); break;
    // hostia
    case "addGuest": guestForm(null); break;
    case "editGuest": guestForm(S.guests.find(g => g.id === id)); break;
    case "guestView": ui.guestView = el.dataset.v; render(); break;
    case "pickGroup": ui.guestGroup = el.dataset.v; render(); { const t = document.querySelector("table.guests"); if (t) t.scrollIntoView({ block: "start" }); } break;
    case "addPerson": {
      const ed = $("peopleEd"); ed.insertAdjacentHTML("beforeend", personCard(newPerson(el.dataset.kid === "1")));
      $("ferr").textContent = ""; ed.lastElementChild.querySelector('[data-f="name"]').focus(); break;
    }
    case "delPerson": {
      const card = el.closest(".person");
      if (card.parentElement.children.length < 2) { $("ferr").textContent = "V pozvánke musí byť aspoň jedna osoba."; break; }
      card.remove(); break;
    }
    // harmonogram
    case "addTl": tlForm(null); break;
    case "editTl": tlForm(S.timeline.find(h => h.id === id)); break;
    case "delTl": { const h = S.timeline.find(x => x.id === id); if (confirm(`Zmazať „${h.title}“ z programu?`)) { S.timeline = S.timeline.filter(x => x !== h); save(); render(); } break; }
    // poznámky
    case "addNote": { const n = { id: uid("n"), title: "", body: "", color: "", updated: Date.now() }; S.notes.unshift(n); save(); render(); $(`nt-${n.id}`).focus(); break; }
    case "delNote": { const n = S.notes.find(x => x.id === id); if (!(n.title || n.body) || confirm(`Zmazať poznámku „${n.title || "bez názvu"}“?`)) { dropFiles(n); S.notes = S.notes.filter(x => x !== n); save(); render(); } break; }
    case "noteColor": { const n = S.notes.find(x => x.id === id); n.color = el.dataset.v; save(); render(); break; }
    // tabuľky
    case "pickTable": ui.table = id; render(); break;
    case "addTable": tableForm(); break;
    case "delTable": { const t = tbl(); if (t && confirm(`Zmazať tabuľku „${t.title}“ so všetkými riadkami?`)) { S.tables = S.tables.filter(x => x !== t); ui.table = null; save(); render(); } break; }
    case "addCol": colForm(null); break;
    case "editCol": { const t = tbl(); colForm(t.columns.find(c => c.id === id)); break; }
    case "addRow": { const t = tbl(); const r = newRow(t); t.rows.push(r); save(); render(); const f = $(`tc-${r.id}-${t.columns[0].id}`); if (f) f.focus(); break; }
    case "delRow": { const t = tbl(); const r = t.rows.find(x => x.id === id); const filled = Object.values(r.cells).some(v => v !== "" && v !== false); if (!filled || confirm("Zmazať riadok?")) { t.rows = t.rows.filter(x => x !== r); save(); render(); } break; }
  }
});

document.addEventListener("submit", ev => {
  const f = ev.target;
  if (f.dataset.form === "quickTask") {
    ev.preventDefault();
    const sec = f.dataset.sec; const inp = $(`qa-${sec}`); const title = inp.value.trim();
    if (!title) { inp.focus(); return; }
    S.tasks.push({ id: uid("t"), sectionId: sec, title, owner: $(`qo-${sec}`).value, phase: suggestPhase(), due: "", note: "", done: false, order: Date.now() });
    if (ui.taskFilter === "done") ui.taskFilter = "open";
    save(); render(); const again = $(`qa-${sec}`); if (again) again.focus(); toast("Úloha pridaná");
  }
});

document.addEventListener("change", ev => {
  const el = ev.target;
  if (el.dataset && el.dataset.notif) { notifPref(el.dataset.notif, el.checked); return; }
  if (el.dataset && el.dataset.upload) { const files = [...el.files]; el.value = ""; if (files.length) uploadFiles(el.dataset.upload, el.dataset.id, files); return; }
  if (el.id === "importFile") { if (el.files[0]) importJson(el.files[0]); el.value = ""; return; }
  const d = el.dataset || {};
  if (d.act === "toggleTask") { const t = S.tasks.find(x => x.id === d.id); t.done = el.checked; save(); renderSoon(); return; }
  if (d.act === "owner") { ui.owner = el.value; render(); return; }
  if (d.act === "guestSide") { ui.guestSide = el.value; render(); return; }
  if (d.act === "guestRsvp") { ui.guestRsvp = el.value; render(); return; }
  if (d.act === "guestEve") { ui.guestEve = el.value; render(); return; }
  if (d.act === "guestGroup") { ui.guestGroup = el.value; render(); return; }
  if (d.bud) { const e = S.budget.find(x => x.id === d.bud); if (!e) return; e[d.k] = ["planned", "actual", "paid"].includes(d.k) ? num(el.value) : el.value; if (d.k === "status" && el.value === "zaplatene" && cost(e) > num(e.paid) && confirm("Označiť ako celé zaplatené (Zaplatené = cena)?")) e.paid = cost(e); save(); renderSoon(); return; }
  if (d.guest) { const g = S.guests.find(x => x.id === d.guest); if (!g) return; g[d.k] = el.value; save(); renderSoon(); return; }
  if (d.person) { const g = S.guests.find(x => x.id === d.person); const p = g && g.people.find(x => x.id === d.pid); if (!p) return; p[d.k] = d.k === "allergies" ? el.value.trim() : el.value; save(); renderSoon(); return; }
  if (d.drink) {
    // „Nepije“ vylučuje ostatné druhy a naopak
    if (el.checked) el.closest(".pf-drinks").querySelectorAll("[data-drink]").forEach(x => { if (x !== el && (d.drink === NO_DRINK || x.dataset.drink === NO_DRINK)) x.checked = false; });
    return;
  }
  if (d.act === "drinkRate") { S.settings.drinkRates = { ...(S.settings.drinkRates || {}), [d.k]: el.value === "" ? "" : Math.max(0, num(el.value)) }; save(); renderSoon(); return; }
  if (el.id === "f_evening") { const ed = $("peopleEd"); if (ed) ed.classList.toggle("eve", el.checked); return; }
  if (d.f === "kid") {
    // prepnutie dospelý/dieťa: ukáž vek a ponúkni detské menu a porciu, ak sú ešte predvolené
    const card = el.closest(".person"), kid = el.value === "k";
    const set = (k, from, to) => { const s = card.querySelector(`[data-f="${k}"]`); if (s.value === from) s.value = to; };
    card.querySelector(".pf-age").classList.toggle("is-off", !kid);
    card.querySelector(".pf-drinks").classList.toggle("is-off", kid);
    if (kid) { set("menu", "standard", "detske"); set("portion", "cela", "polovicna"); } else { set("menu", "detske", "standard"); set("portion", "polovicna", "cela"); }
    return;
  }
  if (d.tbl) {
    const t = S.tables.find(x => x.id === d.tbl); const r = t && t.rows.find(x => x.id === d.row); const c = t && t.columns.find(x => x.id === d.col); if (!r || !c) return;
    r.cells[c.id] = c.type === "check" ? el.checked : c.type === "number" ? (el.value === "" ? "" : num(el.value)) : el.value;
    save(); if (c.type !== "text" && c.type !== "date") renderSoon(); return;
  }
  if (d.act === "tblTitle") { const t = S.tables.find(x => x.id === d.id); t.title = el.value.trim() || "Bez názvu"; save(); renderSoon(); }
});

let noteTimer;
document.addEventListener("input", ev => {
  const el = ev.target; const d = el.dataset || {};
  if (d.act === "guestQ") { ui.guestQ = el.value; render(); return; }
  if (d.note) {
    const n = S.notes.find(x => x.id === d.note); if (!n) return;
    n[d.k] = el.value; n.updated = Date.now();
    clearTimeout(noteTimer); noteTimer = setTimeout(() => save(), 400);
  }
});

/* ---------- Swipovanie na mobile ----------
   úloha doprava = hotové, doľava = akcie (Budúci týždeň, Upraviť); týždne na Prehľade;
   hlavné záložky (Prehľad, Úlohy, Rozpočet, Hostia); okno potiahnuté nadol sa zavrie. */
(function swipes() {
  const mobile = matchMedia("(max-width:760px), (max-height:500px) and (pointer:coarse)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ACTS_W = 168, LOCK = 10;
  let g = null, openRow = null, swallow = 0;
  const hScroll = el => { for (; el && el !== document.body; el = el.parentElement) { if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; } return false; };
  const typing = el => el.closest("textarea,select,[contenteditable],input:not([type=checkbox]):not([type=radio]):not([type=button])");
  const closeRow = () => { if (!openRow) return; openRow.classList.remove("acts-open"); openRow.style.removeProperty("--dx"); openRow = null; };
  const slideIn = (el, dir) => { if (calm.matches || !el) return; el.classList.remove("slide-l", "slide-r"); void el.offsetWidth; el.classList.add(dir < 0 ? "slide-l" : "slide-r"); };
  const tabStep = dir => { const i = MOBILE_TABS.findIndex(m => m[0] === tab()); const n = MOBILE_TABS[i + dir]; return i < 0 || !n ? null : n[0]; };

  document.addEventListener("touchstart", ev => {
    g = null; swallow = 0;  // nové ťuknutie hneď po swipe sa nesmie stratiť
    if (ev.touches.length !== 1) return;
    const t = ev.touches[0], el = ev.target;
    if (openRow && !openRow.isConnected) openRow = null;  // po prekreslení
    if (openRow && !openRow.contains(el)) { closeRow(); swallow = Date.now(); return; }
    if (modalOpen) {
      const m = $("modal");
      if (m.contains(el) && $("modalBack").scrollTop <= 0 && !typing(el) && !el.closest(".hist")) g = { kind: "modal", el: m, x: t.clientX, y: t.clientY };
      return;
    }
    if (!mobile.matches || t.clientX < 16 || typing(el) || hScroll(el)) return;
    const row = el.closest(".row[data-task]");
    if (row) g = { kind: "row", el: row, base: row.classList.contains("acts-open") ? -ACTS_W : 0, acts: !!el.closest(".row-acts") };
    else if (el.closest(".wk-swipe")) g = { kind: "week", el: el.closest(".wk-swipe") };
    else if (MOBILE_TABS.some(m => m[0] === tab()) && $("view").contains(el)) g = { kind: "tab", el: $("view") };
    if (g) { g.x = t.clientX; g.y = t.clientY; }
  }, { passive: true });

  document.addEventListener("touchmove", ev => {
    if (!g) return;
    const t = ev.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return;
      const ok = g.kind === "modal" ? dy > 0 && dy > Math.abs(dx) : Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!ok) { g = null; return; }
      g.on = true; g.el.classList.add("dragging");
      if (g.kind === "row" && openRow && openRow !== g.el) closeRow();
    }
    ev.preventDefault();
    if (g.kind === "modal") { g.d = dy; g.el.style.transform = `translateY(${dy}px)`; return; }
    if (g.kind === "row") {
      let v = g.base + dx;
      if (v < -ACTS_W) v = -ACTS_W - (-ACTS_W - v) * 0.25;  // odpor za akciami
      g.d = v; g.el.style.setProperty("--dx", v + "px");
      g.el.classList.toggle("sw-r", v > 0); g.el.classList.toggle("sw-l", v < 0);
      g.el.classList.toggle("sw-go", v > 80);
      return;
    }
    const can = g.kind === "week" || tabStep(dx < 0 ? 1 : -1);
    g.d = dx; g.el.style.transform = `translateX(${can ? dx * 0.6 : dx * 0.15}px)`;
  }, { passive: false });

  const end = () => {
    if (!g) return;
    const k = g, d = k.d || 0; g = null;
    // ťuknutie na otvorený riadok mimo tlačidiel ho len zatvorí
    if (!k.on) { if (k.kind === "row" && k.base && !k.acts) { closeRow(); swallow = Date.now(); } return; }
    swallow = Date.now();
    k.el.classList.remove("dragging");
    if (k.kind === "modal") {
      if (d > 110) closeModal();
      k.el.style.transform = "";
      return;
    }
    if (k.kind === "row") {
      const row = k.el, task = S.tasks.find(x => x.id === row.dataset.task);
      row.classList.remove("sw-r", "sw-l", "sw-go");
      if (d > 80 && task) {
        row.style.removeProperty("--dx");
        task.done = !task.done; save(); render();
        toast(task.done ? `Hotové: ${task.title}` : `Znovu otvorené: ${task.title}`);
      } else if (d < -60) { row.classList.add("acts-open"); row.style.setProperty("--dx", -ACTS_W + "px"); openRow = row; }
      else { row.classList.remove("acts-open"); row.style.removeProperty("--dx"); if (openRow === row) openRow = null; }
      return;
    }
    k.el.style.transform = "";
    if (Math.abs(d) < 60) return;
    const dir = d < 0 ? 1 : -1;
    if (k.kind === "week") { ui.week += dir; render(); slideIn(document.querySelector(".wk-swipe"), dir); return; }
    const next = tabStep(dir); if (!next) return;
    location.hash = next;  // hashchange vykreslí a posunie hore
    slideIn($("view"), dir);
  };
  document.addEventListener("touchend", end, { passive: true });
  document.addEventListener("touchcancel", () => { if (g && g.on) { g.d = 0; end(); } g = null; }, { passive: true });
  // po potiahnutí neklikať na to, čo bolo pod prstom
  document.addEventListener("click", ev => { if (Date.now() - swallow < 350) { ev.stopPropagation(); ev.preventDefault(); swallow = 0; } }, true);
  window.addEventListener("hashchange", closeRow);
})();

$("modalBack").addEventListener("mousedown", ev => { if (ev.target.id === "modalBack") closeModal(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && modalOpen) closeModal(); });
// offline režim (sw.js); na localhost len pri testoch s ?sw
if ("serviceWorker" in navigator && (location.protocol === "https:" || /[?&]sw\b/.test(location.search))) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { }));
}
window.addEventListener("hashchange", () => { render(); window.scrollTo({ top: 0 }); });
window.addEventListener("beforeunload", () => { clearTimeout(noteTimer); save(true); });

window.whenUnlocked(secret => {
  // mená vráti funkcia „unlock“ pri odomknutí, nie sú vo verejnom kóde
  let changed = false;
  if (secret && !S.settings.nameA && secret.nameA) { S.settings.nameA = secret.nameA; changed = true; }
  if (secret && !S.settings.nameB && secret.nameB) { S.settings.nameB = secret.nameB; changed = true; }
  if (changed) save(true);
  document.title = `${nameA()} & ${nameB()} · Svadobný plánovač`;
  render();
  if (!me()) askWho();
  if (secret && secret.sb) startSync(secret.sb);
});
})();
