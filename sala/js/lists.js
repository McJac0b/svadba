/* Zoznam položiek pre dekoratérku a sálu + CSV. Kategórie a položky sa volajú rovnako ako v Rozpočte (js/data.js). */
import { TYPES, labelOf, isTable, DEFAULT_DECOR } from "./catalog.js";
import { seatsOf, decorFor, colorFor } from "./project.js";

const m = v => (Math.round(v * 100) / 100).toString().replace(".", ",");
const HALL = "Sála a catering", DECO = "Kvety a výzdoba", PRINT = "Oznámenia a tlačoviny";
const BUDGET = { photo: ["Foto a video", "Fotokútik"], dj: ["Hudba a program", "DJ / kapela"], band: ["Hudba a program", "DJ / kapela"], speaker: ["Hudba a program", "DJ / kapela"], piano: ["Hudba a program", "DJ / kapela"] };
const CENTER = { bud: ["Sada malých vázičiek s kvetmi", "flower1"], bowl: ["Kvety v mise", "flower1"], lantern: ["Lampáš s kvetmi", "metal"], candelabra: ["Svietnik na 5 sviečok", "metal"], float: ["Plávajúce sviečky (sada 3 váz)", ""], pampas: ["Pampová tráva vo váze", ""], branch: ["Váza s rozkvitnutými konármi", "flower1"] };

export function itemList(p, planner, v) {
  const rows = new Map();
  const add = (cat, item, what, size, color, qty, unit = "ks", note = "") => { if (!(qty > 0)) return; const k = [cat, item, what, size, color, unit, note].join("|"); const r = rows.get(k); if (r) r.qty += qty; else rows.set(k, { cat, item, what, size, color, qty, unit, note }); };
  for (const it of p.items) {
    const t = TYPES[it.type]; if (t.group === "stavba" && it.type !== "stage") continue;
    const dim = t.round ? `Ø ${m(it.w)} m` : `${m(it.w)} × ${m(it.d)} m`, [cat, item] = BUDGET[it.type] || [HALL, "Prenájom sály"];
    if (it.type === "rows") { add(HALL, "Prenájom sály", `Stolička na obrad${CH[v.base.chair] ? ` (${CH[v.base.chair]})` : ""}`, "", it.color || v.palette.chair, rowCount(it)); continue; }
    add(cat, item, t.label, dim, "", 1);
    if (t.cloth) { add(DECO, "Výzdoba sály", "Obrus", `na ${dim}`, v.palette.cloth, 1); continue; }
    if (!isTable(it)) continue;
    const n = seatsOf(it, planner), d = decorFor(v, it.id), c = r => colorFor(v, d, r), people = it.ref && planner?.ok ? planner.coming.filter(x => x.table === it.ref).length : n;
    add(HALL, "Prenájom sály", it.type === "cocktail" ? "Barová stolička" : it.type === "kids" ? "Detská stolička" : `Stolička${CH[d.chair] ? ` (${CH[d.chair]})` : ""}`, "", d.chair === "ghost" ? "" : c("chair"), n);
    if (d.cloth !== "none") add(DECO, "Výzdoba sály", `Obrus ${d.cloth === "long" ? "dlhý po zem" : d.cloth === "mid" ? "do polovice" : "krátky"}`, `na ${dim}`, c("cloth"), 1);
    if (d.overlay) add(DECO, "Výzdoba sály", "Vrchný obrus", `na ${dim}`, c("runner"), 1);
    if (d.runner) add(DECO, "Výzdoba sály", "Behúň", `dĺžka ${m(it.w + 0.5)} m`, c("runner"), 1);
    if (d.cover === "cover" || d.cover === "sash") add(DECO, "Výzdoba sály", "Obliečka na stoličku", "", c("cloth"), n);
    if (d.cover === "sash" || d.cover === "bow") add(DECO, "Výzdoba sály", "Mašľa na stoličku", "", c("napkin"), n);
    if (d.plates) add(HALL, "Prenájom sály", "Tanier (sada)", "", c("plate"), n);
    if (d.plates && d.charger) add(HALL, "Prenájom sály", "Klubový tanier", "", c("metal"), n);
    if (d.menu) add(PRINT, "Menovky a menu karty", "Menu karta", "", "", n); if (d.favors) add(DECO, "Výzdoba sály", "Darček pre hosťa", "", c("runner"), n); if (d.petals) add(DECO, "Výzdoba sály", "Lupienky na stôl", "", c("flower1"), 1, "stôl");
    if (d.glasses) add(HALL, "Prenájom sály", "Pohár", "", "", n * d.glasses);
    if (d.napkins) add(DECO, "Výzdoba sály", "Obrúsok", "", c("napkin"), n);
    if (d.cards) add(PRINT, "Menovky a menu karty", "Menovka", "", "", people, "ks", it.ref ? "podľa usadených hostí" : "podľa stoličiek");
    const spots = centerCount(it);
    if (CENTER[d.center] && it.type !== "cocktail") add(DECO, "Výzdoba sály", CENTER[d.center][0], "", CENTER[d.center][1] && c(CENTER[d.center][1]), spots);
    if (it.type === "cocktail") { if (d.center !== "none") add(DECO, "Výzdoba sály", d.center === "candles" ? "Sviečka" : "Vázička na koktejlový stolík", "", d.center === "candles" ? "" : c("flower1"), 1); continue; }
    if (["low", "mix"].includes(d.center)) add(DECO, "Výzdoba sály", "Nízka kytica vo váze", "", c("flower1"), spots);
    if (d.center === "tall") add(DECO, "Výzdoba sály", "Vysoká váza s kyticou", "", c("flower1"), spots);
    if (d.center === "green") add(DECO, "Výzdoba sály", "Zeleň po stole", `${m(TYPES[it.type].round ? it.w * 0.8 : it.w * 0.9)} m`, c("green"), 1);
    if (["mix", "candles", "green"].includes(d.center)) add(DECO, "Výzdoba sály", "Sviečka", "", "", d.candles * spots);
  }
  for (const it of v.items) {
    const t = TYPES[it.type], own = it.name && it.name !== t.label ? it.name : "";
    if (it.type === "petals") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} × ${m(it.d)} m`, it.cols?.flower1 || v.palette.flower1, 1);
    else if (t.flat || it.type === "ceilingdrape" || it.type === "lampions" || it.type === "aislecandles") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} × ${m(it.d)} m`, it.color || "", 1);
    else if (t.text) add(DECO, "Výzdoba sály", `${t.label}: ${it.text}`, `${m(it.w)} × ${m(it.h)} m`, it.color || "", 1);
    else if (["hanggreen", "bunting", "chandelier", "discoball"].includes(it.type)) add(DECO, "Výzdoba sály", t.label, `${m(it.w)} m`, it.color || "", 1);
    else if (it.type === "lights") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} m`, "", 1);
    else if (it.type === "drape") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} × ${m(it.h)} m`, it.color || v.palette.runner, 1);
    else add(DECO, "Výzdoba sály", own || t.label, `${m(it.w)} × ${m(it.h)} m`, it.type === "picture" || it.type === "model" ? "" : it.color || (it.type === "balloons" ? v.palette.accent : v.palette.flower1), 1);
  }
  const order = [HALL, DECO, PRINT, "Hudba a program", "Foto a video"];
  return [...rows.values()].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
}
const CH = { cross: "s krížom", ghost: "priehľadná", soft: "čalúnená", fold: "skladacia" };
export const rowCount = it => Math.max(1, Math.floor(it.w / 0.5 + 0.01)) * Math.max(1, Math.floor(it.d / 0.9 + 0.01));
/* koľko výzdob v strede stola podľa jeho dĺžky */
export const centerCount = it => TYPES[it.type].round || it.type === "square" ? 1 : Math.max(1, Math.round(it.w / 1.6));
export function totals(p, planner) {
  const t = p.items.filter(isTable); return { tables: t.length, chairs: t.reduce((s, i) => s + seatsOf(i, planner), 0), rows: p.items.filter(i => i.type === "rows").reduce((s, i) => s + rowCount(i), 0) };
}
const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const csv = rows => "\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n") + "\r\n";
export const listCsv = list => csv([["Kategória", "Položka v Rozpočte", "Čo", "Rozmer", "Farba", "Počet", "Jednotka", "Poznámka"], ...list.map(r => [r.cat, r.item, r.what, r.size, r.color, r.qty, r.unit, r.note])]);
