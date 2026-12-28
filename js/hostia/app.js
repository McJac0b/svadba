/* Stránka pre hostí. #k=… osobný odkaz z pozvánky, #e=… spoločný QR kód (štandardne vypnutý).
   Mení sa podľa času: pred svadbou úlohy na doma, v deň svadby len fotoaparát, po odhalení album a film.
   Miesto, program, hra v mobile a vlna sú vypnuté, kým ich mladomanželia nezapnú (casti v js/hostia/jadro.js). */
import { $, esc, hash, volaj, chyba, opakuj, toast, otazka, ikona, prstene, ulozisko, pokoj, teraz, programTeraz, UKAZKA, datum } from "./spolu.js";
import { hlava, doma, otazky, pesnicka, prakticke, wifi, pesnForm, napojPesn } from "./doma.js";
import { moje } from "./cesta.js";
import { mapa } from "./mapa.js";
import { foto } from "./foto.js";
import { odkaz } from "./odkaz.js";
import { hra } from "./hra.js";
import { galeria } from "./galeria.js";
import { vlna } from "./vlna.js";
import * as fronta from "./fronta.js";

const KEY = UKAZKA ? "svadba-hostia-ukazka-ja" : "svadba-hostia", casti = () => G.stav?.casti || {};
const NAZOV = () => G.stav.odhalene ? "Album" : G.stav.foto.faza === "ide" ? "Foto" : "Doma";
/* spodné menu je len vtedy, keď je zapnutá niektorá z častí navyše */
const taby = () => { const c = casti(), x = [c.miesto && ["miesto", "Miesto"], c.hra && ["hra", "Hra"], c.program && ["program", "Program"]].filter(Boolean); return x.length ? [["domov", NAZOV()], ["odkaz", "Odkaz"], ...x] : []; };
export const G = { root: null, s: null, data: null, stav: null, tab: "domov", off: null };
let mojaVlna = null, dopyt = null, nesleduj = null;
const RIAD = { konci() { dopyt?.stop(); dopyt = null; nesleduj?.(); G.off?.konci?.(); G.off = null; mojaVlna?.konci(); mojaVlna = null; } };
const uloz = () => ulozisko.set(KEY, { odkaz: G.odkaz, s: G.s, data: { ...G.data, stav: G.stav?.server || G.stav }, tab: G.tab });
/* Bez odpovede servera rozhodne v svadobný deň čas: fotoaparát sa otvorí, aj keď mobil od rána nemal signál. Všetko ostatné otvára iba server.
   Skúška sa začiatkom svadobného dňa končí, jej zábery ani odhalenie už neplatia. Pôvodný stav ostáva v „server“, ukladá sa iba ten. */
function podlaCasu(v) {
  const S = v?.svadba, t = teraz(); if (!S || t < S) return v; const n = v.skuska ? { ...v, skuska: false, odhalene: false, ...(v.odhalenie < S ? { odhalenie: undefined, kontrola: undefined } : {}), foto: { ...v.foto, faza: "pred", zostava: v.foto.pocet, hotove: [] } } : v;
  return n.foto.faza !== "pred" || t >= (n.odhalenie || S + 1296e5) ? v : { ...n, foto: { ...n.foto, faza: "ide" }, server: v };
}

export async function start(root) { RIAD.konci(); await otvorStranku(root); return RIAD; }
async function otvorStranku(root) {
  G.root = root; const h = hash(), st = ulozisko.get(KEY); G.odkaz = h.get("k") ? `k${h.get("k")}` : h.get("e") ? `e${h.get("e")}` : "";
  if (st?.s && st.data?.ja && (!G.odkaz || st.odkaz === G.odkaz)) { Object.assign(G, { s: st.s, odkaz: st.odkaz, data: st.data, stav: podlaCasu(st.data.stav) }); return domov(h.get("t") || "domov"); }
  if (!G.odkaz) return sprava("Vitaj", "Otvor stránku cez odkaz zo svojej pozvánky.");
  return kto();
}
function sprava(t, x, znova) { G.root.innerHTML = `<main class="h-uvod">${prstene}<h1>${esc(t)}</h1><p>${esc(x)}</p>${znova ? `<button class="btn primary velky" data-znova>Skúsiť znova</button>` : ""}</main>`; $("[data-znova]")?.addEventListener("click", () => start(G.root)); }

/* ---------- kto som ---------- */
async function kto() {
  sprava("Vitaj", "Chvíľu, hľadám pozvánku."); const k = G.odkaz[0] === "k" && G.odkaz.slice(1), r = await volaj(k ? "pozvanka" : "vstup", k ? { k } : { e: G.odkaz.slice(1) }); if (r.status !== 200) return sprava(r.chyba === "odkaz" ? "Odkaz neplatí" : "Nepodarilo sa", chyba(r), r.chyba !== "odkaz");
  const vyber = async (id, b) => { b.disabled = true; b.classList.add("caka"); const q = await volaj("som", k ? { k, id } : { z: r.z, id }); if (q.status !== 200) { b.disabled = false; b.classList.remove("caka"); return toast(chyba(q)); } G.s = q.s; G.data = q.data; G.stav = q.data.stav; uloz(); domov("domov", true); };
  const L = L => L.map(o => `<li><button class="h-osoba" data-id="${esc(o.id)}"><span>${esc(o.meno)}</span>${ikona("sipka")}</button></li>`).join("");
  if (k) { if (!r.osoby.length) return sprava("Vitaj", "Na tejto pozvánke zatiaľ nikto nepotvrdil účasť. Ozvi sa mladomanželom."); G.root.innerHTML = `${hlava(r.par)}<main class="h-uvod h-kto"><h2>${r.osoby.length > 1 ? "Kto práve drží mobil?" : "Si to ty?"}</h2><ul class="h-osoby">${L(r.osoby)}</ul><p class="muted">${r.osoby.length > 1 ? "Každý si môže otvoriť pozvánku aj vo svojom mobile a mať vlastné fotky a odpovede." : ""}</p></main>`; }
  else {
    G.root.innerHTML = `${hlava(r.par)}<main class="h-uvod h-kto"><h2><label for="hm">Ako sa voláš?</label></h2><input id="hm" class="input" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search" placeholder="Aspoň 3 písmená mena"><ul class="h-osoby" id="hv"></ul><p class="muted" id="hs" role="status">Napíš začiatok mena alebo priezviska.</p></main>`;
    let c = 0, n = 0; $("#hm").addEventListener("input", e => { clearTimeout(c); const q = e.target.value.trim(), i = ++n; if (q.replace(/\s/g, "").length < 3) { $("#hv").innerHTML = ""; $("#hs").textContent = "Napíš začiatok mena alebo priezviska."; return; } c = setTimeout(async () => { const x = await volaj("hladaj", { z: r.z, q }); if (i !== n) return; $("#hv").innerHTML = x.osoby ? L(x.osoby) : ""; $("#hs").textContent = x.status !== 200 ? chyba(x) : x.vela ? "Takých mien je viac. Pridaj priezvisko." : x.osoby.length ? "" : "Nikoho takého nevidím. Skús priezvisko alebo sa opýtaj starejšieho."; }, 450); }); $("#hm").focus({ preventScroll: true });
  }
  $(".h-osoby").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) vyber(k ? +b.dataset.id : b.dataset.id, b); });
}

/* ---------- kostra ---------- */
function domov(tab, prvy) {
  G.root.innerHTML = `<div class="h-app"><div class="h-pas" id="pas" hidden></div><button class="h-spat" id="spat" hidden>${ikona("sipka")} Späť</button><main id="obsah" tabindex="-1"></main><nav class="h-nav" aria-label="Časti stránky" hidden></nav></div>`; menu();
  $(".h-nav").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) ukaz(b.dataset.tab); }); $("#spat").addEventListener("click", () => ukaz("domov")); $("#pas").addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b?.dataset.do === "vlna") spustiVlnu(); else if (b) ukaz(b.dataset.do); });
  ukaz(taby().some(t => t[0] === tab) ? tab : "domov", prvy); nesleduj = fronta.sleduj(x => { if (x.s && x.s !== G.s) return; if (x.stav) novyStav(x.stav); if (x.odmietnute) toast(x.odmietnute === "plno" ? "Film je už plný, tento záber sa neodoslal." : "Záber sa nepodarilo uložiť."); G.off?.fronta?.(x); }); fronta.posli();
  /* pri otvorení celý balík, potom už len malý stav; na odpoveď sa pri slabom signáli čaká dlho, preto najprv čas */
  let cely = 0; dopyt = opakuj(async () => { const cas = podlaCasu(G.stav); if (cas !== G.stav) prijmi(cas); if (Date.now() - cely > 6e5) { const r = await volaj("data", { s: G.s }); if (r.status === 200) { cely = Date.now(); noveData(r); } else if (r.chyba === "relacia") { dopyt.stop(); ulozisko.set(KEY, null); if (G.odkaz) kto(); else sprava("Otvor odkaz znova", chyba(r)); } else odpojene(r); } else { const r = await volaj("stav", { s: G.s }); r.status === 200 ? novyStav(r) : odpojene(r); } }, () => { const v = G.stav; return v?.svetlo ? 2000 : G.tab === "hra" && v?.kviz.faza !== "koniec" ? 3000 : v && !v.odhalene && v.odhalenie - teraz() < 90000 && v.odhalenie - teraz() > -60000 ? 5000 : 60000; });
}
function menu() { const T = taby(), n = $(".h-nav"), x = JSON.stringify(T); if (!n || n.dataset.x === x) return; n.dataset.x = x; n.hidden = !T.length; $(".h-app").classList.toggle("bez-nav", !T.length); n.innerHTML = T.map(([k, l]) => `<button data-tab="${k}" ${k === G.tab ? "aria-current" : ""}>${ikona(k === "domov" ? l === "Doma" ? "domov" : "foto" : k)}<span>${l}</span><i hidden></i></button>`).join(""); }
const odpojene = r => { if (r.status === 0) document.documentElement.classList.add("bez-siete"); const v = podlaCasu(G.stav); if (v !== G.stav && r.chyba !== "relacia") prijmi(v); };
function noveData(d) { document.documentElement.classList.remove("bez-siete"); const { status, ...x } = d, ine = JSON.stringify([x.miesto, x.program, x.info, x.ja, x.otazky]) !== JSON.stringify([G.data.miesto, G.data.program, G.data.info, G.data.ja, G.data.otazky]); G.data = x; novyStav(x.stav); if (ine && (["miesto", "program"].includes(G.tab) || G.tab === "domov" && G.stav.foto.faza === "pred")) ukaz(G.tab); }
export function novyStav({ status, ...v }) { document.documentElement.classList.remove("bez-siete"); prijmi(v); }
function prijmi(v) { const bolo = G.stav; G.stav = v; uloz(); menu(); pas(); const skryta = ["miesto", "program", "hra"].includes(G.tab) && !casti()[G.tab]; if (skryta || bolo && G.tab === "domov" && (bolo.odhalene !== v.odhalene || bolo.foto.faza !== v.foto.faza)) ukaz("domov"); else G.off?.stav?.(v, bolo); if (bolo && bolo.stol !== v.stol) { volaj("data", { s: G.s }).then(r => r.status === 200 && noveData(r)); } }
/* pás hore: čo sa práve deje a stojí za ťuknutie */
function pas() {
  const v = G.stav, e = $("#pas"); if (!e || !v) return; const k = v.kviz, P = v.svetlo && !(v.svetlo.od && teraz() > v.svetlo.od + v.svetlo.trva) ? ["vlna", "Svetelná vlna", "Pridaj svoj mobil"] : casti().hra && !v.odhalene && ["bezi", "vyhodnotene"].includes(k.faza) && G.tab !== "hra" ? ["hra", `Hra stolov: ${k.i + 1}. otázka`, "Hrať"] : v.odhalene && G.tab !== "domov" ? ["domov", "Album je odomknutý", "Otvoriť"] : null; e.hidden = !P; if (P && e.dataset.x !== P.join()) { e.dataset.x = P.join(); e.innerHTML = `<button data-do="${P[0]}"><b>${P[1]}</b><span>${P[2]} ${ikona("sipka")}</span></button>`; } if (!P) e.dataset.x = ""; const i = $('[data-tab="hra"] i'); if (i) i.hidden = k.faza !== "bezi" || k.volba !== null; if (!v.svetlo && mojaVlna) { mojaVlna.konci(); mojaVlna = null; } else mojaVlna?.stav(v.svetlo);
}
function spustiVlnu() { const M = moje(G.data.miesto), p = M.chair || M.it, b = M.plan.room.corners, r = Math.max(...b.map(q => Math.abs(q[0]))), z = Math.max(...b.map(q => Math.abs(q[1]))); mojaVlna ??= vlna({ x: p ? p.x / r : Math.random() * 2 - 1, z: p ? p.z / z : Math.random() * 2 - 1, zavri: () => { mojaVlna = null; } }); mojaVlna.stav(G.stav.svetlo); dopyt?.hned(); }
export function ukaz(tab, prvy) {
  G.off?.konci?.(); G.off = null; G.tab = tab; menu(); $("#spat").hidden = tab === "domov" || taby().some(t => t[0] === tab); document.querySelectorAll("[data-tab]").forEach(b => b.toggleAttribute("aria-current", b.dataset.tab === tab)); const o = $("#obsah"); o.className = `t-${tab}`; o.innerHTML = ""; pas(); const f = G.stav.foto.faza; G.off = { domov: G.stav.odhalene ? galeria : f === "ide" ? foto : domaSNie, otazky, pesnicka, miesto: stranaMiesto, odkaz, hra, program: stranaProgram }[tab](o, G, { novyStav, ukaz, prvy, uloz }) || null; scrollTo(0, 0); dopyt?.hned();
}
function domaSNie(o, g, x) { const b = document.createElement("div"); o.append(b); const r = doma(b, g, x); o.insertAdjacentHTML("beforeend", tyNie()); napojNie(o); return r; }

/* ---------- miesto ---------- */
function stranaMiesto(o, _, { prvy }) {
  const { ja, miesto: m, par } = G.data, M = moje(m), meno = ja.meno.split(" ")[0]; let sp = null, zije = true;
  if (!m.stol) { o.innerHTML = `${hlava(par)}<section class="h-uvod"><h2>Ahoj, ${esc(meno)}</h2><p>${ja.vecer ? "Čakáme ťa na večernej zábave. Pevné miesto nemáš, sadni si, kde ti bude dobre." : "Tvoje miesto ešte vyberáme. Keď bude hotové, uvidíš ho tu."}</p></section>${tyNie()}`; return napojNie(o); }
  const N = m.spolu.filter(q => !q.ja), sused = [["Vľavo", M.vlavo], ["Vpravo", M.vpravo]].filter(x => x[1]);
  o.innerHTML = `<section class="m3" id="m3"><div class="m3-mapa">${M.it ? mapa(M, m) : ""}</div><div class="m3-hore"><p>Ahoj, ${esc(meno)}</p><h1>${esc(m.stol.nazov)}</h1></div><div class="m3-dole"><button class="m3-b" data-m="znova">${ikona("znova")}<span>Znova</span></button><button class="m3-b" data-m="celok">Celá sála</button><button class="m3-b" data-m="mapa" aria-pressed="false">Mapa</button></div><button class="m3-b m3-skip" data-m="skip" hidden>Preskočiť</button></section>
    <section class="h-karta h-susedia"><h2>${N.length ? "S kým sedíš" : "Zatiaľ sedíš sám"}</h2>${sused.length ? `<div class="h-dvaja">${sused.map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join("")}</div>` : ""}${N.length ? `<ul class="h-mena">${N.filter(q => q.m !== M.vlavo && q.m !== M.vpravo).map(q => `<li>${esc(q.m)}</li>`).join("")}</ul>` : ""}
    ${m.plan.orientacny ? `<p class="muted">Mapa je zatiaľ orientačná, rozloženie sály ešte ladíme.</p>` : !M.it ? `<p class="muted">Tvoj stôl ešte nie je na mape sály.</p>` : ""}</section>${tyNie()}`;
  const box = $("#m3"), skip = $(".m3-skip"), setMapa = z => { box.classList.toggle("len-mapa", z); $('[data-m="mapa"]').setAttribute("aria-pressed", String(z)); $('[data-m="mapa"]').textContent = z && sp ? "3D sála" : "Mapa"; if (z) { const s = $(".m3-mapa", box); s.innerHTML = s.innerHTML; } };
  if (!M.it) { box.classList.add("bez"); return napojNie(o); }
  const pomale = () => { sp?.konci(); sp = null; box.classList.remove("ma3d"); setMapa(true); $('[data-m="celok"]').hidden = $('[data-m="mapa"]').hidden = true; skip.hidden = true; };
  const trojka = async (hraj) => { try { const D = await import("./miesto3d.js"); if (!zije) return; if (!D.podpora()) return pomale(); sp = D.sprievodca(box, M, m, { pokoj: pokoj(), onPomale: pomale, onFaza: f => { skip.hidden = !["sala", "vchod", "cesta"].includes(f); box.dataset.faza = f; } }); box.classList.add("ma3d"); G.sprievod = sp; hraj && !pokoj() ? sp.prehraj() : sp.stol(); } catch (e) { console.warn(e); if (zije) pomale(); } };
  box.addEventListener("click", e => { const k = e.target.closest("[data-m]")?.dataset.m; if (k === "znova") { if (sp && !box.classList.contains("len-mapa")) sp.prehraj(); else { const s = $(".m3-mapa", box); s.innerHTML = s.innerHTML; } } if (k === "celok") { setMapa(false); sp?.celok(); } if (k === "skip") sp?.preskoc(); if (k === "mapa") setMapa(!box.classList.contains("len-mapa")); });
  const setri = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || ""); if (hash().get("mapa") || setri && prvy) pomale(); else { const videl = ulozisko.get(KEY + "-cesta"); ulozisko.set(KEY + "-cesta", 1); setTimeout(() => zije && trojka(prvy || !videl), 60); }
  napojNie(o); return { konci() { zije = false; sp?.konci(); G.sprievod = null; } };
}
const tyNie = () => `<p class="h-nie"><button class="btn ghost sm" data-nie>Nie som ${esc(G.data.ja.meno)}</button></p>`;
function napojNie(o) { $("[data-nie]", o)?.addEventListener("click", async () => { if (!await otazka({ title: "Zmeniť hosťa?", text: "V tomto mobile sa otvorí výber mena. Odoslané fotky ostanú uložené.", ok: "Zmeniť" })) return; dopyt?.stop(); G.off?.konci?.(); G.off = null; ulozisko.set(KEY, null); ulozisko.set(KEY + "-cesta", null); G.s = null; if (G.odkaz) kto(); else sprava("Hotovo", "Otvor znova odkaz zo svojej pozvánky."); }); }

/* ---------- program a praktické veci ---------- */
function stranaProgram(o) {
  const { program: P, par, pesnicky: max, info } = G.data; let c = 0;
  o.innerHTML = `${hlava(par)}<section class="h-prog"><p class="h-kedy" id="kedy"></p><ol>${P.map((h, i) => `<li data-i="${i}" class="d-${esc(h.druh)}"><time>${esc(h.od || "")}</time><div><b>${esc(h.t)}</b>${h.kde ? `<span>${esc(h.kde)}</span>` : ""}</div></li>`).join("") || "<li><div>Program ešte ladíme.</div></li>"}</ol></section>${prakticke(G.data)}${wifi(info)}${pesnForm(max)}${tyNie()}`;
  const tik = () => { const q = programTeraz(P, G.stav.svadba), v = G.stav, e = $("#kedy"); if (!e) return; o.querySelectorAll("[data-i]").forEach(l => { const i = +l.dataset.i; l.classList.toggle("teraz", i === q.teraz); l.classList.toggle("bolo", q.teraz >= 0 ? i < q.teraz : q.dalej > 0 && i < q.dalej || q.dalej < 0 && v.svadba && teraz() > v.svadba); }); e.textContent = q.teraz >= 0 ? `Práve je: ${P[q.teraz].t}` : q.v !== null && q.dalej >= 0 ? `Nasleduje o ${P[q.dalej].od}: ${P[q.dalej].t}` : v.svadba && teraz() < v.svadba ? `Vidíme sa ${datum(v.svadba)}${P[0]?.od ? ` o ${P[0].od}` : ""}` : "Ďakujeme, že si bol pri tom."; }; tik(); c = setInterval(tik, 20000);
  napojPesn(o, G); napojNie(o); return { konci() { clearInterval(c); }, stav: tik };
}
