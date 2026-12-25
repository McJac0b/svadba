/* Zoznam predmetov, ich rozmery (m) a pôdorysné tvary. Bez závislosti na three.js, aby sa dal testovať samostatne. */
import { circle, rect, clamp, rotPt } from "./geom.js";

const T = (label, group, w, d, h, x = {}) => ({ label, group, w, d, h, min: 0.2, max: 12, ...x });
/* group: stol (stoly so stoličkami), vybava (vybavenie), stavba (pevné časti sály), deko (výzdoba – patrí k variantu) */
export const TYPES = {
  round:   T("Okrúhly stôl", "stol", 1.8, 1.8, 0.75, { round: true, seats: 8, table: true, min: 0.6, max: 4 }),
  rect:    T("Obdĺžnikový stôl", "stol", 2.4, 0.9, 0.75, { seats: 8, table: true, min: 0.5, max: 12 }),
  head:    T("Hlavný stôl", "stol", 4.8, 0.9, 0.75, { seats: 8, table: true, oneSide: true, min: 0.5, max: 16 }),
  buffet:  T("Bufet", "vybava", 3, 0.8, 0.9, { cloth: true }),
  bar:     T("Bar", "vybava", 2.6, 0.7, 1.1),
  candy:   T("Candy bar", "vybava", 1.8, 0.7, 0.9, { cloth: true }),
  cake:    T("Stôl na tortu", "vybava", 0.9, 0.9, 0.75, { round: true, cloth: true }),
  gifts:   T("Stôl na dary", "vybava", 1.6, 0.7, 0.75, { cloth: true }),
  dance:   T("Tanečný parket", "vybava", 5, 5, 0.02, { flat: true, max: 20 }),
  dj:      T("DJ", "vybava", 2, 0.9, 1.1),
  band:    T("Kapela", "vybava", 4, 2.5, 0.25, { max: 12 }),
  photo:   T("Fotokútik", "vybava", 2.4, 2, 2.2),
  stage:   T("Pódium", "stavba", 4, 2.5, 0.4, { platform: true, max: 16 }),
  pillar:  T("Stĺp", "stavba", 0.4, 0.4, 0, { min: 0.1, max: 3, full: true }),
  pillarR: T("Okrúhly stĺp", "stavba", 0.4, 0.4, 0, { min: 0.1, max: 3, full: true, round: true }),
  wall:    T("Priečka", "stavba", 3, 0.12, 0, { min: 0.05, max: 30, full: true }),
  arch:    T("Slavobrána", "deko", 2.2, 0.6, 2.4),
  flowers: T("Kvetinový stojan", "deko", 0.5, 0.5, 1.5, { round: true }),
  bigvase: T("Veľká váza", "deko", 0.45, 0.45, 1.1, { round: true }),
  balloons:T("Balóny", "deko", 0.7, 0.7, 2.1, { round: true }),
  lanterns:T("Lampáše so sviečkami", "deko", 0.7, 0.5, 0.6),
  lights:  T("Svetelná reťaz", "deko", 6, 0.1, 3, { hang: true, max: 30, min: 1 }),
  drape:   T("Záves", "deko", 3, 0.2, 3, { min: 0.2, max: 20 }),
  picture: T("Obrázok na stojane", "deko", 0.7, 0.5, 1, { min: 0.1, max: 6 }),
  model:   T("Vlastný 3D model", "deko", 1, 1, 1, { min: 0.02, max: 20 })
};
export const isDecor = type => TYPES[type]?.group === "deko";
export const isTable = it => !!TYPES[it.type]?.table;
export const labelOf = it => it.name || TYPES[it.type]?.label || "Predmet";

export const CHAIR = { w: 0.45, d: 0.48, pitch: 0.6, zone: 0.55 }; // pitch = šírka na osobu, zone = koľko od hrany stola zaberá obsadená stolička
/* koľko stoličiek sa pohodlne zmestí (60 cm na osobu) */
export function maxSeats(it) {
  if (it.type === "round") return Math.max(1, Math.floor(Math.PI * (it.w + 0.3) / CHAIR.pitch));
  const side = Math.floor(it.w / CHAIR.pitch + 0.01);
  return it.type === "head" ? Math.max(1, side) : Math.max(1, side * 2 + (it.ends ? 2 : 0));
}
/* Miesta pri stole v jeho vlastných súradniciach; stolička sa pozerá na stôl: { x, z, rot, plate:[x,z] } */
export function chairLayout(it, seats) {
  const n = clamp(Math.round(seats || 0), 0, 40), out = [];
  if (it.type === "round") {
    const r = it.w / 2 + 0.16, pr = Math.max(0.12, it.w / 2 - 0.22);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; out.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, rot: a, plate: [Math.sin(a) * pr, Math.cos(a) * pr] }); }
    return out;
  }
  const edge = it.d / 2 + 0.16, pz = Math.max(0.05, it.d / 2 - 0.2);
  const row = (k, s) => { for (let i = 0; i < k; i++) { const x = (i + 0.5) / k * it.w - it.w / 2; out.push({ x: s > 0 ? x : -x, z: s * edge, rot: s > 0 ? 0 : Math.PI, plate: [s > 0 ? x : -x, s * pz] }); } };
  if (it.type === "head") { row(n, -1); return out; } // sedia na jednej strane, tvárou do sály (+z)
  const ends = it.ends ? Math.min(2, n) : 0, rest = n - ends, a = Math.ceil(rest / 2);
  row(a, 1);
  if (ends > 1) out.push({ x: -(it.w / 2 + 0.16), z: 0, rot: -Math.PI / 2, plate: [-(it.w / 2 - 0.2), 0] });
  row(rest - a, -1);
  if (ends > 0) out.push({ x: it.w / 2 + 0.16, z: 0, rot: Math.PI / 2, plate: [it.w / 2 - 0.2, 0] });
  return out;
}
/* Pôdorys samotného predmetu. */
export function bodyShape(it) {
  return TYPES[it.type].round ? circle(it.x, it.z, it.w / 2) : rect(it.x, it.z, it.w, it.d, it.rot);
}
/* Pôdorys vrátane obsadených stoličiek. */
export function zoneShape(it, seats) {
  const t = TYPES[it.type]; if (!t.table || !seats) return bodyShape(it);
  const c = CHAIR.zone;
  if (it.type === "round") return circle(it.x, it.z, it.w / 2 + c);
  const L = chairLayout(it, seats), f = L.some(s => s.z > it.d / 2) ? c : 0, b = L.some(s => s.z < -it.d / 2) ? c : 0, e1 = L.some(s => s.x > it.w / 2) ? c : 0, e0 = L.some(s => s.x < -it.w / 2) ? c : 0;
  return rect(it.x, it.z, it.w + e0 + e1, it.d + f + b, it.rot, (e1 - e0) / 2, (f - b) / 2);
}
export const toWorld = (it, x, z) => { const [a, b] = rotPt(x, z, it.rot); return [it.x + a, it.z + b]; };

/* ---------- výzdoba stolov ---------- */
export const CLOTHS = [["none", "Bez obrusu"], ["long", "Dlhý po zem"], ["short", "Krátky"]];
export const CENTERS = [["none", "Nič"], ["low", "Nízka kytica"], ["tall", "Vysoká váza"], ["mix", "Kytica a sviečky"], ["candles", "Len sviečky"], ["green", "Zeleň po stole"]];
export const COVERS = [["none", "Bez obliečky"], ["cover", "Obliečka"], ["sash", "Obliečka s mašľou"], ["bow", "Len mašľa"]];
export const DEFAULT_DECOR = { cloth: "long", runner: false, plates: true, glasses: 2, napkins: true, cards: true, center: "mix", candles: 3, cover: "none" };
export const PALETTES = [
  { name: "Púdrová ružová", cloth: "#fffdf9", runner: "#eac9d1", napkin: "#d9a3b1", flower1: "#e8a9ba", flower2: "#fbf1ee", green: "#7f9a7a", accent: "#b5476f", metal: "#c9a45c" },
  { name: "Šalvia a biela", cloth: "#ffffff", runner: "#c4d1c0", napkin: "#9db39a", flower1: "#ffffff", flower2: "#e9e4d3", green: "#6d8b6a", accent: "#58775a", metal: "#c9a45c" },
  { name: "Bordó a zlatá", cloth: "#fbf7f0", runner: "#7c2338", napkin: "#7c2338", flower1: "#8e2440", flower2: "#e5b9a8", green: "#5d7355", accent: "#7c2338", metal: "#c7a04f" },
  { name: "Modrá a krémová", cloth: "#fdfaf2", runner: "#a9c1d6", napkin: "#5f87ab", flower1: "#8fb0cf", flower2: "#ffffff", green: "#86997f", accent: "#2f6f9f", metal: "#b9bec4" },
  { name: "Terakota", cloth: "#fbf5ec", runner: "#d79a78", napkin: "#c4714c", flower1: "#d9835f", flower2: "#f3d9bd", green: "#8a9470", accent: "#b2562f", metal: "#b98a4a" },
  { name: "Levanduľa", cloth: "#fffefe", runner: "#cfc3e2", napkin: "#a995c9", flower1: "#b7a2d8", flower2: "#f4eefb", green: "#86a088", accent: "#7a5ea8", metal: "#b9bec4" }
];
export const COLOR_ROLES = [["cloth", "Obrusy a obliečky"], ["runner", "Behúne a závesy"], ["napkin", "Obrúsky a mašle"], ["flower1", "Kvety – hlavná"], ["flower2", "Kvety – doplnková"], ["green", "Zeleň"], ["accent", "Balóny a detaily"], ["metal", "Kov"]];
export const LIGHTS = [["day", "Deň"], ["evening", "Večer"], ["candles", "Sviečky"], ["party", "Party"]];
