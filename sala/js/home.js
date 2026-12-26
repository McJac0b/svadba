/* Úvodná obrazovka: nahrať scénu, moje scény. Tu sa rozhoduje, čo sa stane so súbormi, ktoré používateľ vyberie alebo pretiahne. */
import { $, esc, ask, say, toast, busy, pickFile, plural, icon } from "./dom.js";
import { freshProject, resizeRoom } from "./project.js";
import { openMesh, openSplat } from "./scanflow.js";
import { photoWizard } from "./foto.js";
import { autoLayout } from "./autolayout.js";
import { STYLES, PALETTES, DEFAULT_DECOR } from "./catalog.js";
import { addPicture, addModel, storeProject } from "./panels.js";

export const isHome = () => document.body.classList.contains("home");
const urls = new Map();
const when = t => { if (!t) return ""; const d = new Date(t), n = new Date(), p = v => String(v).padStart(2, "0"); return d.toDateString() === n.toDateString() ? `dnes ${d.getHours()}:${p(d.getMinutes())}` : `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`; };

export async function showHome(A) {
  if (A.wiz) return; if (A.film) return; if (!isHome()) { A.store.flush(); await snapshot(A); } if (A.view.mode === "walk") A.setMode("3d"); A.setTool(null); A.sel.clear(); A.compare = null; document.body.classList.add("home"); $("home").hidden = false; await renderHome(A); $("home").querySelector("[data-act=upload]")?.focus({ preventScroll: true });
}
export function hideHome() { document.body.classList.remove("home"); $("home").hidden = true; }
/* malý náhľad scény do zoznamu */
async function snapshot(A) {
  const V = A.view, id = A.scenes.active; if (!A.scenes.has(id) || !V?.p || V.size.w < 50) return;
  try { const t = V.text.visible, u = V.tool.visible; V.text.visible = V.tool.visible = false; V.render(); const c = document.createElement("canvas"); c.width = 400; c.height = 250; const s = V.el, l = (V.pad?.l || 0) / V.size.w * s.width, W = s.width - l, k = Math.min(W / 400, s.height / 250); c.getContext("2d").drawImage(s, l + (W - 400 * k) / 2, (s.height - 250 * k) / 2, 400 * k, 250 * k, 0, 0, 400, 250); V.text.visible = t; V.tool.visible = u; V.invalidate();
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82)); if (blob) { await A.files.put({ id: "nahlad-" + id, name: "nahlad.jpg", type: "image/jpeg", blob }); URL.revokeObjectURL(urls.get(id)); urls.delete(id); } } catch (e) { }
}
async function thumb(A, id) { if (!urls.has(id)) { const f = await A.files.get("nahlad-" + id).catch(() => null); if (f) urls.set(id, URL.createObjectURL(f.blob)); } return urls.get(id); }

export async function renderHome(A) {
  const L = A.scenes.list(), T = await Promise.all(L.map(s => thumb(A, s.id)));
  $("home").innerHTML = `<div class="h-in"><header><h1>${L.length ? "Vaše sály v 3D" : "Vaša sála v 3D"}</h1><p>Nahrajte sken alebo fotku sály a rozmiestnite v nej stoly, kvety a všetko ostatné.</p></header>
    <div class="h-two"><button type="button" class="h-drop" data-act="upload">${icon("up")}<b>Nahrať scénu</b><span>alebo sem súbor pretiahnite</span><small>GLB, SPZ, PLY alebo SPLAT zo Scaniverse, Polycamu a podobných aplikácií</small></button>
    <button type="button" class="h-drop" data-act="photoNew">${icon("foto")}<b>Priestor z fotky</b><span>stačí jedna, viac uhlov je lepších</span><small>JPG alebo PNG, na ktorej vidno stenu, podlahu a strop</small></button></div>
    <div class="h-alt"><button type="button" class="btn" data-act="noScan">Začať bez skenu</button><button type="button" class="btn" data-act="uploadDemo">Skúsiť ukážkový sken</button><button type="button" class="btn" data-act="demoScene">Pozrieť hotovú ukážku</button><button type="button" class="btn" data-act="openProject">Otvoriť projekt</button></div>
    <p class="h-note">Skeny a scény ostávajú len v tomto prehliadači.<span class="ai-only"> Fotky sa odošlú Claude, len keď kliknete na rozpoznanie.</span> <button type="button" class="s-link" data-act="scanHelp">Ako naskenovať alebo odfotiť sálu</button></p>
    ${A.shared?.remote && !A.shared.id ? `<div class="h-spol"><span><b>${esc(A.shared.remote.data?.name || "Spoločná sála")}</b> je v spoločnej databáze. Podľa nej hostia nájdu svoje miesto.</span><button type="button" class="btn primary" data-act="adopt">Otvoriť spoločnú sálu</button></div>` : ""}
    ${L.length ? `<section><h2>Moje scény</h2><ul class="h-list">${L.map((s, i) => `<li class="${s.id === A.scenes.active ? "on" : ""}"><button type="button" class="h-open" data-act="sceneOpen" data-id="${s.id}" ${s.bad ? "disabled" : ""}><span class="h-img">${T[i] ? `<img src="${T[i]}" alt="">` : icon("room")}</span><b>${esc(s.name)}</b><small>${s.tables} ${plural(s.tables, "stôl", "stoly", "stolov")}${s.scan || s.splat ? " · so skenom" : ""}${A.shared?.id === s.id ? " · spoločná" : ""}${s.updated ? ` · ${when(s.updated)}` : ""}</small></button><span class="h-acts"><button type="button" class="btn sm ghost" data-act="sceneRename" data-id="${s.id}" ${s.bad ? "disabled" : ""}>Premenovať</button><button type="button" class="btn sm icon ghost" data-act="sceneCopy" data-id="${s.id}" title="Vytvoriť kópiu" aria-label="Vytvoriť kópiu: ${esc(s.name)}" ${s.bad ? "disabled" : ""}>${icon("copy")}</button><button type="button" class="btn sm icon ghost danger" data-act="sceneDel" data-id="${s.id}" title="Zmazať" aria-label="Zmazať: ${esc(s.name)}">${icon("trash")}</button></span></li>`).join("")}</ul></section>` : ""}</div>`;
}
/* ---------- scény ---------- */
export function openScene(A, id) {
  A.store.open(A.scenes.use(id)); A.shared?.show(); A.sel.clear(); A.compare = null; A.box = null; A.seatPick = null; A.setTool(null); A.view.layer.group.visible = true; A.view.what = ""; hideHome(); if (A.p.view === "room" || A.p.scan[A.p.view]) { } else A.p.view = "room"; A.sync(); A.view.frame(A.p.room.corners);
  if (A.store.loadError) say("Projekt sa nedal načítať", `${A.store.loadError} Pôvodné dáta som odložil a začínate s prázdnou sálou.`);
}
export function newScene(A, p) { const id = A.scenes.create(p); openScene(A, id); return id; }
async function dropScene(A, id) { A.scenes.remove(id); A.files.drop?.(["nahlad-" + id]); if (id !== A.scenes.active) return; const n = A.scenes.list().find(s => !s.bad); A.store.pending = false; clearTimeout(A.store.timer); A.store.open(A.scenes.use(n ? n.id : "1")); A.sel.clear(); A.view.what = ""; A.sync(); A.view.frame(A.p.room.corners); }
const nameOf = f => (f.name || "Scéna").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 60) || "Scéna";

/* ---------- súbory ---------- */
const HINT = { usdz: "USDZ prehliadače nevedia otvoriť. V appke zvoľte export GLB (alebo SPZ).", obj: "Pri exporte zvoľte GLB, ktorý má model aj textúry v jednom súbore.", fbx: "Pri exporte zvoľte GLB.", zip: "Súbor najprv rozbaľte a nahrajte GLB, SPZ alebo PLY z neho.", las: "Toto je len mračno bodov. Exportujte GLB alebo splat (SPZ, PLY).", gltf: "GLTF má textúry v ďalších súboroch. Exportujte GLB, kde je všetko spolu.", ksplat: "Exportujte splat ako SPZ, PLY alebo SPLAT." };
const ext = f => (f.name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || "";
export async function addFiles(A, list) {
  const L = [...list], by = r => L.filter(f => r.test(ext(f))), glb = by(/^glb$/), spl = by(/^(spz|ply|splat)$/), pro = by(/^(sala|json)$/), img = by(/^(png|jpe?g|webp)$/), bad = L.filter(f => ![glb, spl, pro, img].some(q => q.includes(f))); if (!L.length || A.wiz) return A.wiz ? toast("Najprv dokončite import skenu.") : null;
  if (bad.length) await say("Tento súbor neviem otvoriť", `${bad[0].name}: ${HINT[ext(bad[0])] || "Sken má byť vo formáte GLB, SPZ, PLY alebo SPLAT."}`);
  const home = isHome(); let into = "new";
  if (!home && img.length) for (const f of img) await addPicture(A, f); else if (home && img.length) { if (!glb.length && !spl.length && !pro.length) return photoWizard(A, img); toast("Fotky nahrajte samostatne cez Priestor z fotky."); }
  if (!glb.length && !spl.length && !pro.length) return;
  if (!home && (glb.length || spl.length)) { const r = await ask({ title: "Čo s týmto súborom?", ok: "Pokračovať", fields: [{ k: "v", label: (glb[0] || spl[0]).name, type: "select", value: "new", opts: [["new", "Otvoriť ako novú scénu"], ["here", A.p.scan.mesh || A.p.scan.splat ? "Vymeniť sken v tejto scéne" : "Použiť ako sken tejto sály"], ...(glb.length ? [["model", "Pridať do sály ako predmet"]] : [])] }] }); if (!r) return; into = r.v; }
  if (into === "model") { for (const f of glb) await addModel(A, f); return; }
  const pair = glb.length === 1 && spl.length === 1;
  A.queue = [...glb.map(f => ({ mesh: f, splat: pair ? spl[0] : null, into })), ...(pair ? [] : spl.map(f => ({ splat: f, into }))), ...pro.map(f => ({ pro: f }))];
  return next(A);
}
async function next(A) {
  const j = A.queue?.shift(); A.job = null; if (!j) return;
  if (j.pro) { try { await busy("Načítavam projekt…"); const p = await storeProject(A, j.pro); busy(null); newScene(A, p); toast("Projekt je otvorený ako nová scéna."); } catch (e) { busy(null); await say("Projekt sa nedal načítať", e.message); } return next(A); }
  const f = j.mesh || j.splat; if (j.into === "new") { try { j.prev = A.scenes.active; j.created = newScene(A, { ...freshProject(), name: nameOf(f) }); } catch (e) { return say("Scéna sa nedala vytvoriť", e.message); } } else hideHome();
  A.job = j; if (j.mesh) return openMesh(A, j.mesh, j.mesh.name); j.splat = null; return openSplat(A, f, f.name, true);
}
/* sprievodca skončil: k meshu z tej istej dvojice pripojiť splat, zrušenú novú scénu zahodiť, potom ďalší súbor */
export async function wizDone(A, saved) {
  const j = A.job; if (!j) return; if (saved) { j.created = null; if (j.splat) { const f = j.splat; j.splat = null; return openSplat(A, f, f.name); } }
  A.job = null; if (j.created) { await dropScene(A, j.created); if (j.prev && A.scenes.has(j.prev)) A.store.open(A.scenes.use(j.prev)), A.sync(); if (!A.queue.length) return showHome(A); }
  if (A.queue.length) return next(A);
}

const ACCEPT = ".glb,.spz,.ply,.splat,.sala,model/gltf-binary";
export async function homeAction(A, act, d) {
  switch (act) {
    case "home": return showHome(A); case "homeClose": return hideHome();
    case "upload": { const L = await pickFile(ACCEPT, true); if (L?.length) await addFiles(A, L); return; }
    case "uploadDemo": { try { await busy("Sťahujem ukážku…"); const r = await fetch("sala/ukazka/sken-ukazka.glb"); if (!r.ok) throw 0; const b = await r.blob(); busy(null); return addFiles(A, [new File([b], "Ukážková sála.glb")]); } catch (e) { busy(null); return toast("Ukážka sa nedala stiahnuť."); } }
    case "share": return A.shared?.share(); case "adopt": return A.shared?.adopt();
    case "openProject": { const f = await pickFile(".sala,.json,application/json"); if (f) await addFiles(A, [f]); return; }
    case "scanHelp": return say("Ako na sken a fotku", "Fotka: postavte sa do rohu alebo k stene, telefón držte rovno vo výške očí a odfoťte celú protiľahlú stenu aj s kúskom podlahy, stropu a bočných stien. Potom odfoťte zvyšné steny. Sken: v bezplatnej appke Scaniverse pomaly obíďte celú sálu a výsledok exportujte ako GLB alebo SPZ. Vždy si zmerajte aspoň jeden rozmer metrom.");
    case "demoScene": { const p = freshProject(), v = p.variants[0], s = STYLES[0], r = autoLayout(p, { ok: false, tables: [], people: [], coming: [] }, { guests: 100, seats: 8, shape: "round", head: true, dance: true, dj: true, bar: true, buffet: true, candy: true }); p.name = "Ukážková sála"; p.items = r.items; v.palette = { ...PALETTES[s.pal], chair: s.chairCol }; v.base = { ...DEFAULT_DECOR, ...s.base }; p.updated = Date.now(); try { newScene(A, p); } catch (e) { say("Scéna sa nedala vytvoriť", e.message); } return; }
    case "noScan": {
      const r = await ask({ title: "Nová sála bez skenu", text: "Zadajte približné rozmery. Tvar, dvere a okná upravíte potom.", ok: "Vytvoriť sálu", fields: [{ k: "name", label: "Názov", value: "Naša sála" }, { k: "w", label: "Šírka (m)", type: "num", value: 20, min: 3, max: 100 }, { k: "d", label: "Dĺžka (m)", type: "num", value: 13, min: 3, max: 100 }, { k: "h", label: "Výška (m)", type: "num", value: "3,8", min: 2, max: 20 }] }); if (!r) return;
      const p = freshProject(); p.name = r.name || "Naša sála"; resizeRoom(p, r.w, r.d); p.room.height = r.h; p.room.openings.forEach(o => { o.h = Math.min(o.h, r.h - o.y - 0.1); }); p.room.openings = p.room.openings.filter(o => o.h > 0.3); try { newScene(A, p); } catch (e) { say("Scéna sa nedala vytvoriť", e.message); } return;
    }
    case "sceneOpen": return d.id === A.scenes.active && !A.store.isNew ? hideHome() : openScene(A, d.id);
    case "sceneRename": { const cur = A.scenes.list().find(s => s.id === d.id), r = await ask({ title: "Premenovať scénu", fields: [{ k: "name", label: "Názov", value: cur.name }], ok: "Uložiť" }); if (!r?.name) return; if (d.id === A.scenes.active) { A.quiet(p => { p.name = r.name.slice(0, 80); }); A.store.flush(); } else { const j = JSON.parse(A.scenes.raw(d.id)); j.name = r.name.slice(0, 80); A.scenes.storage.setItem(A.scenes.key(d.id), JSON.stringify(j)); } return renderHome(A); }
    case "sceneCopy": { try { A.store.flush(); const p = A.scenes.read(d.id); p.name = `${p.name.slice(0, 70)} (kópia)`; p.updated = Date.now(); const id = A.scenes.create(p), t = await A.files.get("nahlad-" + d.id).catch(() => null); if (t) await A.files.put({ ...t, id: "nahlad-" + id }); } catch (e) { await say("Kópia sa nepodarila", e.message); } return renderHome(A); }
    case "sceneDel": { const s = A.scenes.list().find(s => s.id === d.id); if (!await ask({ title: `Zmazať scénu ${s.name}?`, text: "Zmaže sa jej rozloženie, výzdoba aj sken v tomto prehliadači. Tento krok sa nedá vrátiť. Hostia a stoly v plánovači ostanú.", ok: "Zmazať", danger: true })) return; await dropScene(A, d.id); return renderHome(A); }
  }
}
/* ---------- pretiahnutie súboru ---------- */
export function initDrop(A) {
  let n = 0; const has = e => [...(e.dataTransfer?.types || [])].includes("Files"), off = () => { n = 0; document.body.classList.remove("dropping"); };
  window.addEventListener("dragenter", e => { if (has(e)) { e.preventDefault(); n++; if (!A.wiz) document.body.classList.add("dropping"); } }); window.addEventListener("dragleave", e => { if (has(e) && --n <= 0) off(); });
  window.addEventListener("dragover", e => { if (has(e)) e.preventDefault(); }); window.addEventListener("drop", e => { if (!has(e)) return; e.preventDefault(); off(); addFiles(A, e.dataTransfer.files); });
}
