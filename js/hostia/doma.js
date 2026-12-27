/* Pred svadbou, doma: tri drobnosti, ktoré na svadbe nahradia mobil. Otázky o mladomanželoch, odkaz a pesnička. */
import { $, esc, pl, volaj, chyba, toast, ikona, prstene, mena, teraz, datum, denIso } from "./spolu.js";
import * as fronta from "./fronta.js";
const MENU = { standard: "štandardné", vegetarian: "vegetariánske", vegan: "vegánske", bezlepok: "bezlepkové", detske: "detské", ine: "podľa dohody" };
export const hlava = p => `<header class="h-hlava">${prstene}<h1>${mena(p)}</h1></header>`;
const odst = t => esc(t).split(/\n{2,}/).map(b => `<p>${b.replace(/\n/g, "<br>")}</p>`).join("").replace(/(https:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
/* menu, odvoz, ubytovanie: zatvorené karty, ktoré si hosť otvorí, len keď ich potrebuje */
export function prakticke({ info: I = {}, ja }) {
  const k = (t, x) => x ? `<details class="h-karta"><summary><h2>${t}</h2></summary><div class="h-text">${x}</div></details>` : "", M = ja.menu ? `<p class="h-moje">Tvoje menu: <b>${MENU[ja.menu] || esc(ja.menu)}</b></p>` : "";
  const U = ja.ubytovanie === undefined ? "" : `<p class="h-moje">${ja.ubytovanie ? `Máš u nás nahlásené ubytovanie${ja.noci ? ` na <b>${ja.noci} ${pl(ja.noci, "noc", "noci", "nocí")}</b>` : ""}.` : "Ubytovanie nemáš nahlásené."}</p>`, O = ja.odvoz === undefined ? "" : `<p class="h-moje">${ja.odvoz ? "Máš nahlásený odvoz." : "Odvoz nemáš nahlásený."}</p>`;
  return k("Menu", (I.menu || M) && M + odst(I.menu || "")) + k("Odvoz", (I.odvoz || ja.odvoz) && O + odst(I.odvoz || "")) + k("Ubytovanie", (I.ubytovanie || ja.ubytovanie) && U + odst(I.ubytovanie || ""));
}
export const wifi = I => I?.wifi ? `<details class="h-karta"><summary><h2>Wi-Fi</h2></summary><div class="h-text">${odst(I.wifi)}</div></details>` : "";
export const pesnForm = max => max ? `<form class="h-karta h-pesn"><h2>Pesnička pre DJ-a</h2><p class="muted">Napíš, na čo si zatancuješ. Každý môže poslať najviac ${max}.</p><div class="h-riadok"><input class="input" name="p" maxlength="120" required autocomplete="off" aria-label="Názov pesničky a interpret" placeholder="Interpret a názov"><button class="btn primary">Poslať</button></div></form>` : "";
export function napojPesn(o, G, hotovo) { $(".h-pesn", o)?.addEventListener("submit", async e => { e.preventDefault(); const f = e.target, b = $("button", f); b.disabled = true; const r = await volaj("pesnicka", { s: G.s, id: fronta.uuid(), nazov: f.p.value }); b.disabled = false; if (r.ok) { f.p.value = ""; toast(r.zostava ? `Poslané DJ-ovi. Môžeš poslať ešte ${r.zostava}.` : "Poslané DJ-ovi."); if (G.stav.doma) G.stav.doma.pesnicky++; hotovo?.(r); } else toast(r.chyba === "plno" ? "Svoje pesničky si už poslal všetky." : chyba(r)); }); }

/* ---------- úvod ---------- */
export function doma(o, G, { ukaz }) {
  function kresli() {
    const { ja, par, otazky: Q = [], pesnicky: max } = G.data, v = G.stav, D = v.doma || { tipy: {}, pesnicky: 0 }, dni = v.svadba ? Math.round((Date.parse(denIso(v.svadba)) - Date.parse(denIso(teraz()))) / 864e5) : null, n = Q.filter(q => D.tipy[q.id] !== undefined).length;
    const R = [Q.length && ["otazky", "hra", "Ako dobre nás poznáš?", n === Q.length ? "Hotovo. Čo ste tipovali, uvidíme na svadbe." : n ? `Zostáva ${Q.length - n} ${pl(Q.length - n, "otázka", "otázky", "otázok")}` : `${Q.length} ${pl(Q.length, "otázka", "otázky", "otázok")}, dve minúty`, n === Q.length],
      v.svadba && ["odkaz", "odkaz", "Nechaj nám odkaz", v.odkazov ? `${v.odkazov} ${pl(v.odkazov, "zapečatený odkaz", "zapečatené odkazy", "zapečatených odkazov")}. Môžeš pridať ďalší.` : "Pár viet alebo hlas. Otvoríme ho až po svadbe.", !!v.odkazov],
      max && ["pesnicka", "noty", "Pesnička na parket", D.pesnicky ? `Poslané: ${D.pesnicky} z ${max}` : "Na čo si určite zatancuješ?", !!D.pesnicky]].filter(Boolean), hot = R.length && R.every(r => r[4]);
    o.innerHTML = `${hlava(par)}<section class="d"><p class="d-dni">${dni === null ? "Dátum ešte ladíme." : dni > 0 ? `<b>${dni}</b> ${pl(dni, "deň", "dni", "dní")} do svadby` : "Svadba je dnes"}</p><h2>${esc(ja.meno.split(" ")[0])}, ${hot ? "ďakujeme, máš hotovo" : !R.length ? "tešíme sa na teba" : ["", "ešte jedna drobnosť", "dve drobnosti na doma", "tri drobnosti na doma"][R.filter(r => !r[4]).length]}</h2>
      <ul class="d-u">${R.map(([k, i, t, x, ok]) => `<li><button data-ist="${k}" class="${ok ? "ok" : ""}"><i>${ikona(ok ? "ok" : i)}</i><span><b>${t}</b><small>${x}</small></span>${ikona("sipka")}</button></li>`).join("")}</ul>
      <div class="d-vrecko">${ikona("vrecko")}<p><b>Na svadbe nechaj mobil vo vrecku.</b> Nájdeš tu len fotoaparát s ${v.foto.pocet === 1 ? "jedným záberom" : `${v.foto.pocet} zábermi`}. ${v.svadba ? `Otvorí sa sám ${datum(v.svadba)}, aj bez signálu.` : ""}</p></div></section>${prakticke(G.data)}`;
  }
  const klik = e => { const b = e.target.closest("[data-ist]"); if (b) ukaz(b.dataset.ist); }; o.addEventListener("click", klik); kresli();
  return { konci() { o.removeEventListener("click", klik); }, stav: kresli, fronta: kresli };
}

/* ---------- otázky: jedna na obrazovku, ťuknutie uloží a ide ďalej ---------- */
export function otazky(o, G, { ukaz, uloz }) {
  const Q = G.data.otazky || [], T = (G.stav.doma ??= { tipy: {}, pesnicky: 0 }).tipy; let i = Math.max(0, Q.findIndex(q => T[q.id] === undefined)), ide = false, zije = true;
  function kresli() {
    if (!Q.length) { o.innerHTML = `<section class="f-dom"><div class="f-obalka">${ikona("hra")}</div><h1>Tipovanie je uzavreté</h1><p>Čo povedali hostia, uvidíš na svadbe na veľkej obrazovke. Mobil na to netreba.</p><button class="btn primary velky" data-dom>Späť</button></section>`; return; }
    if (i >= Q.length) { o.innerHTML = `<section class="f-dom f-ulozene"><div class="f-obalka">${ikona("ok")}</div><h1>Zapísané</h1><p>Na svadbe sa na veľkej obrazovke ukáže, čo ste tipovali a ako to naozaj bolo. Troch, ktorí nás poznajú najlepšie, vyhlásime.</p><button class="btn primary velky" data-dom>Hotovo</button><button class="btn ghost" data-i="0">Prejsť si odpovede</button></section>`; return; }
    const q = Q[i], moja = T[q.id]; o.innerHTML = `<section class="q d-q"><div class="d-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${Q.length}" aria-valuenow="${i + 1}" aria-label="Otázka ${i + 1} z ${Q.length}">${Q.map((x, j) => `<i class="${T[x.id] !== undefined ? "ok" : ""} ${j === i ? "tu" : ""}"></i>`).join("")}</div><h1 tabindex="-1">${esc(q.q)}</h1><div class="q-o">${q.a.map((a, j) => `<button class="q${j} ${moja === j ? "moja" : ""}" data-v="${j}"><i>${"ABCD"[j]}</i><span>${esc(a)}</span>${moja === j ? ikona("ok") : ""}</button>`).join("")}</div><div class="d-kroky">${i ? `<button class="btn ghost" data-i="${i - 1}">Predošlá</button>` : "<span></span>"}${moja !== undefined ? `<button class="btn ghost" data-i="${i + 1}">Ďalej</button>` : ""}</div></section>`;
  }
  const klik = async e => { const b = e.target.closest("button"); if (!b || ide) return; if (b.dataset.dom !== undefined) return ukaz("domov"); if (b.dataset.i) { i = +b.dataset.i; kresli(); return $("h1", o)?.focus({ preventScroll: true }); } if (b.dataset.v === undefined) return; const q = Q[i], v = +b.dataset.v; ide = true; o.querySelectorAll(".q-o button").forEach(x => x.classList.toggle("moja", x === b)); const r = await volaj("tip", { s: G.s, id: q.id, volba: v }); ide = false; if (!r.ok) { if (zije) { kresli(); toast(r.chyba === "neskoro" ? "Tipovanie je už uzavreté." : chyba(r)); } return; } T[q.id] = v; if (G.stav.doma) G.stav.doma.tipy = T; uloz(); if (!zije) return; const d = Q.findIndex((x, j) => j > i && T[x.id] === undefined); i = d >= 0 ? d : Q.some(x => T[x.id] === undefined) ? Q.findIndex(x => T[x.id] === undefined) : Q.length; setTimeout(() => { if (zije) { kresli(); $("h1", o)?.focus({ preventScroll: true }); } }, 260); };
  o.addEventListener("click", klik); if (Q.length && Q.every(q => T[q.id] !== undefined)) i = Q.length; kresli(); return { konci() { zije = false; o.removeEventListener("click", klik); } };
}
export function pesnicka(o, G, { ukaz, uloz }) { const kresli = () => { const max = G.data.pesnicky, n = G.stav.doma?.pesnicky || 0; o.innerHTML = `<section class="f-dom"><div class="f-obalka">${ikona("noty")}</div><h1>Pesnička na parket</h1><p>${n >= max ? "Všetky tvoje pesničky už má DJ." : "DJ ich dostane zoradené. Kedy ich zahrá, je prekvapenie."}</p></section>${n >= max ? "" : pesnForm(max)}`; napojPesn(o, G, r => { uloz(); if (!r.zostava) ukaz("domov"); }); }; kresli(); }
