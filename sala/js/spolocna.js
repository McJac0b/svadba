/* Spoločná sála: jedna scéna sa synchronizuje medzi zariadeniami cez riadok „sala“ v tabuľke planner a mapa pre hostí z nej berie polohy stolov.
   Neposielajú sa skeny, fotky stien, nastavenia zobrazenia ani mená (v rozložení sú len id). Ostatné scény ostávajú iba v prehliadači. */
import { pripoj, Riadok } from "../../js/riadok.js";
import { cleanProject } from "./project.js";
import { $, ask, say, toast, inClaude } from "./dom.js";
import { openScene, renderHome, isHome } from "./home.js";
const KEY = "svadba-sala-spolocna", SHARED = ["name", "items", "variants", "active", "templates", "seating", "rules"];
export const pack = p => { const { photo, photoOn, ...room } = p.room; return JSON.parse(JSON.stringify({ app: p.app, v: p.v, room, ...Object.fromEntries(SHARED.map(k => [k, p[k]])) })); };
/* spoločné údaje + to, čo patrí len tomuto zariadeniu (sken, fotky stien, zobrazenie) */
export function unpack(row, mine) { const r = cleanProject({ ...row, ...(mine ? { settings: mine.settings, view: mine.view, scan: mine.scan } : {}) }); if (mine) { r.room.photo = mine.room.photo; r.room.photoOn = mine.room.photoOn; r.updated = mine.updated; } return r; }
export const mergeOpt = { whole: p => p === "room" || /^seating\../.test(p) };
const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, put = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) { } };

export function initShared(A) {
  if (A.demo || inClaude()) return; const X = A.shared = { id: get(), state: "", remote: null, client: null, row: null };
  const show = () => { const b = $("spolBtn"); if (!b) return; const on = X.id && X.id === A.scenes.active, t = { ok: "Spoločná", saving: "Ukladám…", offline: "Čaká na internet", gone: "Spoločná (chyba)" }[X.state] || "Pripájam…"; b.hidden = !X.client && !X.id; b.textContent = on ? t : X.id ? "Iba tu" : "Zdieľať"; b.dataset.s = on ? X.state : ""; b.title = on ? "Túto sálu vidíte obaja a hostia podľa nej nájdu svoje miesto." : "Táto scéna je len v tomto prehliadači."; };
  X.show = show; const active = () => X.id === A.scenes.active;
  const load = () => active() ? A.p : A.scenes.read(X.id);
  const save = p => { if (active()) { A.store.p = p; A.store.last = JSON.stringify(p); A.store.undoStack = []; A.store.redoStack = []; A.store.save(); A.store.emit({ external: true, history: true }); } else localStorage.setItem(A.scenes.key(X.id), JSON.stringify(p)); };
  function bind() {
    const r = X.row = new Riadok({ client: X.client, id: "sala", opt: mergeOpt, get: () => { if (!A.scenes.has(X.id) && !active()) { unbind(); return r.base; } return pack(load()); }, status: s => { X.state = s; show(); if (s === "gone") toast("Spoločná sála bola z databázy odstránená. Vaša kópia ostala tu."); },
      apply: (row, { clash }) => { if (row) { save(unpack(row, load())); if (isHome()) renderHome(A); } if (clash.length) toast("Partner menil to isté ako vy. Platí vaša novšia zmena.", 5000); else if (row) toast("Načítané zmeny od partnera"); } });
    r.hold = () => A.dragging?.() || !!A.wiz; const known = r.loadBase(); r.listen(); return known;
  }
  function unbind() { X.row?.stop(); X.row = null; X.id = null; X.state = ""; put(null); show(); }
  X.changed = () => { if (X.row && active()) X.row.changed(); };
  /* otvorí partnerovu sálu ako novú scénu; doterajšie scény ostanú, ako sú */
  X.adopt = async () => { const row = await probe(); if (!row) return toast("V databáze zatiaľ žiadna spoločná sála nie je."); const p = unpack(row.data), id = A.scenes.create(p); X.id = id; put(id); bind(); X.row.setBase(row.version, row.data); X.state = "ok"; openScene(A, id); show(); };
  const probe = async () => X.remote = await new Riadok({ client: X.client, id: "sala" }).read();
  X.share = async () => {
    try {
      if (!X.client) await X.connect(); if (!X.client) return say("Najprv odomknite plánovač", "Spoločná sála používa rovnaké prihlásenie ako plánovač. Otvorte ho, zadajte kód a vráťte sa sem."); const row = await probe(), on = active();
      if (on) { if (await ask({ title: "Spoločná sála", text: "Túto sálu vidíte obaja a hostia podľa nej nájdu svoje miesto. Skeny a fotky stien sa neposielajú, ostávajú v tomto prehliadači.", ok: "Rozumiem", cancel: "Prestať zdieľať tu" }) === null) { if (await ask({ title: "Prestať zdieľať na tomto zariadení?", text: "Partnerovi a hosťom ostane posledná spoločná verzia. Vaše ďalšie zmeny uvidíte len vy.", ok: "Prestať zdieľať" })) unbind(); } return; }
      if (row) { const w = await ask({ title: "Spoločná sála už existuje", text: `V databáze je „${row.data.name}“.`, ok: "Pokračovať", fields: [{ k: "v", label: "Čo chcete urobiť?", type: "select", value: "open", opts: [["open", "Otvoriť spoločnú sálu"], ["mine", "Nahradiť ju touto scénou"]] }] }); if (!w) return; if (w.v === "open") { if (X.id && A.scenes.has(X.id)) return openScene(A, X.id); return X.adopt(); } A.scenes.create({ ...unpack(row.data), name: `${row.data.name} (pôvodná spoločná)`.slice(0, 80) }); }
      else if (!await ask({ title: "Zdieľať túto sálu?", text: "Uvidíte ju obaja a hostia podľa nej nájdu svoje miesto. Skeny a fotky stien sa neposielajú, ostávajú v tomto prehliadači.", ok: "Zdieľať" })) return;
      A.store.pending = true; A.store.flush(); X.row?.stop(); X.id = A.scenes.active; put(X.id); bind(); X.row.dirty = false; await X.row.publish(pack(A.p)); toast("Sála je spoločná"); show();
    } catch (e) { await say("Zdieľanie sa nepodarilo", "Skontrolujte pripojenie na internet a skúste to znova."); }
  };
  X.connect = async () => {
    X.client ||= await pripoj(); if (!X.client) return show();
    if (X.id && (A.scenes.has(X.id) || active())) { if (!X.row) { const known = bind(); if (known && !X.row.dirty) { await X.row.pull(); X.row.changed(0); if (!X.row.dirty) { X.state = "ok"; } } else await X.row.pull(); } }
    else { X.id = null; if (await probe()) { if (isHome()) renderHome(A); else toast("Partner zdieľa sálu. Nájdete ju v Scénach.", 5000); } } show();
  };
  const go = () => X.connect().catch(() => { X.state = "offline"; show(); window.addEventListener("online", go, { once: true }); }); show(); go();
}
