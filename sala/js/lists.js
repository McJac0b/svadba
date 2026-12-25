/* Zoznam položiek pre dekoratérku a sálu + CSV. Kategórie a položky sa volajú rovnako ako v Rozpočte (js/data.js). */
import { TYPES, labelOf, isTable, DEFAULT_DECOR } from "./catalog.js";
import { seatsOf, decorFor, colorFor } from "./project.js";

const m = v => (Math.round(v * 100) / 100).toString().replace(".", ",");
const HALL = "Sála a catering", DECO = "Kvety a výzdoba", PRINT = "Oznámenia a tlačoviny";
const BUDGET = { photo: ["Foto a video", "Fotokútik"], dj: ["Hudba a program", "DJ / kapela"], band: ["Hudba a program", "DJ / kapela"] };

export function itemList(p, planner, v) {
  const rows = new Map();
  const add = (cat, item, what, size, color, qty, unit = "ks", note = "") => { if (!(qty > 0)) return; const k = [cat, item, what, size, color, unit, note].join("|"); const r = rows.get(k); if (r) r.qty += qty; else rows.set(k, { cat, item, what, size, color, qty, unit, note }); };
  for (const it of p.items) {
    const t = TYPES[it.type]; if (t.group === "stavba" && it.type !== "stage") continue;
    const dim = t.round ? `Ø ${m(it.w)} m` : `${m(it.w)} × ${m(it.d)} m`, [cat, item] = BUDGET[it.type] || [HALL, "Prenájom sály"];
    add(cat, item, t.label, dim, "", 1);
    if (t.cloth) { add(DECO, "Výzdoba sály", "Obrus", `na ${dim}`, v.palette.cloth, 1); continue; }
    if (!isTable(it)) continue;
    const n = seatsOf(it, planner), d = decorFor(v, it.id), c = r => colorFor(v, d, r), people = it.ref && planner?.ok ? planner.coming.filter(x => x.table === it.ref).length : n;
    add(HALL, "Prenájom sály", "Stolička", "", "", n);
    if (d.cloth !== "none") add(DECO, "Výzdoba sály", `Obrus ${d.cloth === "long" ? "dlhý po zem" : "krátky"}`, `na ${dim}`, c("cloth"), 1);
    if (d.runner) add(DECO, "Výzdoba sály", "Behúň", `dĺžka ${m(it.w + 0.5)} m`, c("runner"), 1);
    if (d.cover === "cover" || d.cover === "sash") add(DECO, "Výzdoba sály", "Obliečka na stoličku", "", c("cloth"), n);
    if (d.cover === "sash" || d.cover === "bow") add(DECO, "Výzdoba sály", "Mašľa na stoličku", "", c("napkin"), n);
    if (d.plates) add(HALL, "Prenájom sály", "Tanier (sada)", "", "", n);
    if (d.glasses) add(HALL, "Prenájom sály", "Pohár", "", "", n * d.glasses);
    if (d.napkins) add(DECO, "Výzdoba sály", "Obrúsok", "", c("napkin"), n);
    if (d.cards) add(PRINT, "Menovky a menu karty", "Menovka", "", "", people, "ks", it.ref ? "podľa usadených hostí" : "podľa stoličiek");
    const spots = centerCount(it);
    if (["low", "mix"].includes(d.center)) add(DECO, "Výzdoba sály", "Nízka kytica vo váze", "", c("flower1"), spots);
    if (d.center === "tall") add(DECO, "Výzdoba sály", "Vysoká váza s kyticou", "", c("flower1"), spots);
    if (d.center === "green") add(DECO, "Výzdoba sály", "Zeleň po stole", `${m(it.type === "round" ? it.w * 0.8 : it.w * 0.9)} m`, c("green"), 1);
    if (["mix", "candles", "green"].includes(d.center)) add(DECO, "Výzdoba sály", "Sviečka", "", "", d.candles * spots);
  }
  for (const it of v.items) {
    const t = TYPES[it.type], own = it.name && it.name !== t.label ? it.name : "";
    if (it.type === "lights") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} m`, "", 1);
    else if (it.type === "drape") add(DECO, "Výzdoba sály", t.label, `${m(it.w)} × ${m(it.h)} m`, it.color || v.palette.runner, 1);
    else add(DECO, "Výzdoba sály", own || t.label, `${m(it.w)} × ${m(it.h)} m`, it.type === "picture" || it.type === "model" ? "" : it.color || (it.type === "balloons" ? v.palette.accent : v.palette.flower1), 1);
  }
  const order = [HALL, DECO, PRINT, "Hudba a program", "Foto a video"];
  return [...rows.values()].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
}
/* koľko výzdob v strede stola podľa jeho dĺžky */
export const centerCount = it => it.type === "round" ? 1 : Math.max(1, Math.round(it.w / 1.6));
export function totals(p, planner) {
  const t = p.items.filter(isTable); return { tables: t.length, chairs: t.reduce((s, i) => s + seatsOf(i, planner), 0) };
}
const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const csv = rows => "\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n") + "\r\n";
export const listCsv = list => csv([["Kategória", "Položka v Rozpočte", "Čo", "Rozmer", "Farba", "Počet", "Jednotka", "Poznámka"], ...list.map(r => [r.cat, r.item, r.what, r.size, r.color, r.qty, r.unit, r.note])]);
