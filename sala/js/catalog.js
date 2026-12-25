/* Zoznam predmetov, ich rozmery (m) a pôdorysné tvary. Bez závislosti na three.js, aby sa dal testovať samostatne. */
import { circle, rect, clamp, rotPt } from "./geom.js";

const T = (label, group, w, d, h, x = {}) => ({ label, group, w, d, h, min: 0.2, max: 12, ...x });
/* cat: skupina v ponuke; roles: farby svadby, ktoré sa dajú pri predmete zmeniť; stand: stojí pri stene; text: má vlastný nápis; plain: bez voľby farby
   group: stol (stoly so stoličkami), vybava (vybavenie), stavba (pevné časti sály), deko (výzdoba – patrí k variantu) */
export const TYPES = {
  round:   T("Okrúhly stôl", "stol", 1.8, 1.8, 0.75, { round: true, seats: 8, table: true, min: 0.6, max: 4 }),
  rect:    T("Obdĺžnikový stôl", "stol", 2.4, 0.9, 0.75, { seats: 8, table: true, min: 0.5, max: 12 }),
  head:    T("Hlavný stôl", "stol", 4.8, 0.9, 0.75, { seats: 8, table: true, oneSide: true, min: 0.5, max: 16 }),
  oval:    T("Oválny stôl", "stol", 2.4, 1.2, 0.75, { seats: 8, table: true, min: 0.8, max: 8 }),
  square:  T("Štvorcový stôl", "stol", 1.4, 1.4, 0.75, { seats: 8, table: true, min: 0.6, max: 4 }),
  cocktail:T("Koktejlový stolík", "stol", 0.7, 0.7, 1.1, { round: true, seats: 0, table: true, min: 0.4, max: 1.2 }),
  kids:    T("Detský stôl", "stol", 1.8, 0.8, 0.55, { seats: 6, table: true, min: 0.5, max: 6 }),
  buffet:  T("Bufet", "vybava", 3, 0.8, 0.9, { cloth: true }),
  bar:     T("Bar", "vybava", 2.6, 0.7, 1.1),
  candy:   T("Candy bar", "vybava", 1.8, 0.7, 0.9, { cloth: true }),
  cake:    T("Stôl na tortu", "vybava", 0.9, 0.9, 0.75, { round: true, cloth: true }),
  gifts:   T("Stôl na dary", "vybava", 1.6, 0.7, 0.75, { cloth: true }),
  dance:   T("Tanečný parket", "vybava", 5, 5, 0.02, { flat: true, max: 20 }),
  dj:      T("DJ", "vybava", 2, 0.9, 1.1),
  band:    T("Kapela", "vybava", 4, 2.5, 0.25, { max: 12 }),
  photo:   T("Fotokútik", "vybava", 2.4, 2, 2.2),
  cart:    T("Sladký vozík", "vybava", 1.4, 0.7, 2.1, { roles: ["runner", "accent", "flower1", "napkin", "wood"] }),
  champagne: T("Veža z pohárov", "vybava", 0.9, 0.9, 0.75, { round: true, max: 3 }),
  fountain:T("Čokoládová fontána", "vybava", 0.9, 0.9, 0.75, { round: true, max: 3 }),
  guestbook: T("Stolík s knihou hostí", "vybava", 0.7, 0.7, 0.8, { round: true, max: 2, roles: ["flower1", "flower2", "metal"] }),
  sofa:    T("Pohovka", "vybava", 2, 0.85, 0.8, { max: 5 }),
  armchair:T("Kreslo", "vybava", 0.85, 0.85, 0.8, { max: 2 }),
  coffee:  T("Konferenčný stolík", "vybava", 0.8, 0.8, 0.42, { round: true, max: 2, roles: ["flower1", "flower2", "metal"] }),
  bench:   T("Lavica", "vybava", 1.8, 0.35, 0.45, { max: 5 }),
  rows:    T("Stoličky na obrad", "vybava", 2.5, 2.7, 0.92, { min: 0.5, max: 20 }),
  lectern: T("Rečnícky pult", "vybava", 0.6, 0.45, 1.15, { max: 2, roles: ["flower1", "flower2", "green"] }),
  piano:   T("Klavír", "vybava", 1.5, 1.85, 1, { max: 3 }),
  speaker: T("Reproduktor", "vybava", 0.45, 0.42, 1.9, { max: 1.5 }),
  screen:  T("Premietacie plátno", "vybava", 2.4, 0.5, 2.4, { max: 8 }),
  kidszone:T("Detský kútik", "vybava", 2.4, 2.4, 0.02, { max: 8 }),
  highchair: T("Detská stolička", "vybava", 0.5, 0.5, 0.9, { max: 1 }),
  coats:   T("Vešiak na kabáty", "vybava", 1.6, 0.5, 1.7, { max: 5 }),
  divider: T("Paraván", "vybava", 2.2, 0.4, 1.9, { max: 8 }),
  stage:   T("Pódium", "stavba", 4, 2.5, 0.4, { platform: true, max: 16 }),
  pillar:  T("Stĺp", "stavba", 0.4, 0.4, 0, { min: 0.1, max: 3, full: true }),
  pillarR: T("Okrúhly stĺp", "stavba", 0.4, 0.4, 0, { min: 0.1, max: 3, full: true, round: true }),
  wall:    T("Priečka", "stavba", 3, 0.12, 0, { min: 0.05, max: 30, full: true }),
  arch:    T("Slavobrána", "deko", 2.2, 0.6, 2.4, { gate: true, roles: ["flower1", "flower2", "green", "metal"] }),
  moongate:T("Kruhová slavobrána", "deko", 2.3, 0.6, 2.4, { gate: true, roles: ["flower1", "flower2", "green", "metal"] }),
  balloonarch: T("Balónová girlanda", "deko", 3, 0.6, 2.4, { gate: true, max: 12, roles: ["accent", "flower1", "runner", "metal"] }),
  flowerwall: T("Kvetinová stena", "deko", 2.4, 0.3, 2.3, { wall: true, max: 10, roles: ["flower1", "flower2", "green"] }),
  flowers: T("Kvetinový stojan", "deko", 0.5, 0.5, 1.5, { round: true, roles: ["flower1", "flower2", "green", "metal"] }),
  bigvase: T("Veľká váza", "deko", 0.45, 0.45, 1.1, { round: true, roles: ["flower1", "flower2", "green"] }),
  urnflowers: T("Kvety v antickej váze", "deko", 0.7, 0.7, 1.05, { round: true, roles: ["flower1", "flower2", "green"] }),
  column:  T("Stĺpik s kvetmi", "deko", 0.55, 0.55, 1.35, { round: true, roles: ["flower1", "flower2", "green"] }),
  pampasv: T("Pampová tráva", "deko", 0.7, 0.7, 1.6, { round: true, roles: ["flower2"] }),
  blossom: T("Rozkvitnutý strom", "deko", 1.8, 1.8, 2.6, { round: true, roles: ["flower1", "flower2"] }),
  tree:    T("Olivovník", "deko", 1.1, 1.1, 2.1, { round: true, roles: ["green"] }),
  plant:   T("Izbová rastlina", "deko", 0.8, 0.8, 1.25, { round: true }),
  balloons:T("Balóny", "deko", 0.7, 0.7, 2.1, { round: true, roles: ["accent", "flower1", "metal"] }),
  lanterns:T("Lampáše so sviečkami", "deko", 0.7, 0.5, 0.6),
  candlestand: T("Podlahové svietniky", "deko", 0.8, 0.8, 1.3, { round: true, roles: ["metal"] }),
  aislecandles: T("Sviečky pozdĺž uličky", "deko", 1.7, 5, 0.45, { gate: true, max: 25, roles: ["flower1", "green"] }),
  aisle:   T("Koberec do uličky", "deko", 1.2, 6, 0.024, { flat: true, max: 40 }),
  rug:     T("Vzorovaný koberec", "deko", 2.5, 1.8, 0.026, { flat: true, max: 12, roles: ["runner", "napkin", "flower1"] }),
  petals:  T("Lupienky na zemi", "deko", 1.2, 4, 0.03, { flat: true, max: 20, roles: ["flower1", "flower2"], plain: true }),
  neon:    T("Neónový nápis", "deko", 1.8, 0.08, 0.7, { wall: true, y: 1.6, max: 8, text: "Eva & Adam" }),
  letters: T("Svietiace písmená", "deko", 2.6, 0.25, 1, { max: 12, text: "LÁSKA" }),
  welcome: T("Uvítacia tabuľa", "deko", 0.75, 0.6, 1.5, { max: 3, text: "Vitajte / na našej svadbe" }),
  uplight: T("Farebný reflektor", "deko", 0.24, 0.24, 2.4, { round: true, max: 1 }),
  sparkler:T("Studený ohňostroj", "deko", 3, 0.3, 2.2, { gate: true, max: 12 }),
  chandelier: T("Luster", "deko", 1.2, 1.2, 2.5, { hang: true, max: 5, roles: ["metal"] }),
  lampions:T("Papierové lampióny", "deko", 3, 2, 2.5, { hang: true, max: 20, roles: ["flower1", "runner"] }),
  ceilingdrape: T("Stropný baldachýn", "deko", 6, 6, 2.9, { hang: true, max: 25, roles: ["flower1", "flower2", "green", "metal"] }),
  hanggreen: T("Zavesená zeleň", "deko", 4, 0.3, 2.8, { hang: true, max: 30, min: 0.5, roles: ["green", "flower1", "flower2"], plain: true }),
  bunting: T("Vlajočky", "deko", 5, 0.1, 2.9, { hang: true, max: 30, min: 1, roles: ["runner", "napkin", "flower1"] }),
  discoball: T("Disco guľa", "deko", 0.5, 0.5, 2.6, { hang: true, max: 2 }),
  lights:  T("Svetelná reťaz", "deko", 6, 0.1, 3, { hang: true, max: 30, min: 1 }),
  drape:   T("Záves", "deko", 3, 0.2, 3, { min: 0.2, max: 20 }),
  picture: T("Obrázok na stojane", "deko", 0.7, 0.5, 1, { min: 0.1, max: 6 }),
  model:   T("Vlastný 3D model", "deko", 1, 1, 1, { min: 0.02, max: 20 })
};
/* rozdelenie ponuky; čo tu nie je, sa ukáže v poslednej skupine */
export const GROUPS = {
  vybava: [["Jedlo a nápoje", ["buffet", "bar", "candy", "cart", "cake", "champagne", "fountain"]], ["Zábava", ["dance", "dj", "band", "photo", "piano", "speaker", "screen"]], ["Sedenie", ["sofa", "armchair", "coffee", "bench", "rows"]], ["Hostia a deti", ["gifts", "guestbook", "lectern", "coats", "divider", "kidszone", "highchair"]]],
  deko: [["Brány a pozadia", ["arch", "moongate", "balloonarch", "flowerwall", "drape"]], ["Kvety a zeleň", ["flowers", "bigvase", "urnflowers", "column", "pampasv", "blossom", "tree", "plant"]], ["Svetlo a sviečky", ["lanterns", "candlestand", "aislecandles", "uplight", "sparkler"]], ["Nad hlavami", ["lights", "chandelier", "lampions", "ceilingdrape", "hanggreen", "bunting", "discoball"]], ["Na zem", ["aisle", "rug", "petals"]], ["Nápisy a balóny", ["neon", "letters", "welcome", "balloons"]]]
};
/* hotové zostavy: [typ, x, z, otočenie v stupňoch, úprava] okolo stredu */
export const SETS = [
  { k: "u", name: "Stoly do U", items: [["head", 0, -2.4, 0, { w: 6, seats: 10 }], ["rect", -2.55, 0.3, 90, { w: 4.5, seats: 14 }], ["rect", 2.55, 0.3, 90, { w: 4.5, seats: 14 }]] },
  { k: "t", name: "Stoly do T", items: [["head", 0, -2.4, 0, { w: 4.8, seats: 8 }], ["rect", 0, 0.3, 90, { w: 4.5, seats: 14 }]] },
  { k: "e", name: "Stoly do E", items: [["head", 0, -2.4, 0, { w: 8.4, seats: 14 }], ...[-3.75, 0, 3.75].map(x => ["rect", x, 0.3, 90, { w: 4.5, seats: 14 }])] },
  { k: "long", name: "Dlhá spoločná tabuľa", items: [-3, 0, 3].map(x => ["rect", x, 0, 0, { seats: 10, w: 3 }]) },
  { k: "obrad", name: "Miesto na obrad", items: [["arch", 0, -3.4, 0], ["rows", -2, 0.4, 0, { w: 2.5, d: 3.6 }], ["rows", 2, 0.4, 0, { w: 2.5, d: 3.6 }], ["aisle", 0, -0.35, 0, { d: 5.2 }], ["column", -1.6, -3.2, 0], ["column", 1.6, -3.2, 0]] },
  { k: "lounge", name: "Posedenie", items: [["rug", 0, 0, 0, { w: 3, d: 2.4 }], ["sofa", 0, -0.95, 0], ["armchair", -1.2, 0.75, 150], ["armchair", 1.2, 0.75, 210], ["coffee", 0, 0.15, 0], ["plant", 1.55, -0.95, 0]] },
  { k: "vitaj", name: "Uvítanie hostí", items: [["welcome", 0, 0, 0], ["urnflowers", -0.85, 0, 0], ["guestbook", 1, 0, 0], ["lanterns", -0.2, 0.75, 0]] },
  { k: "foto", name: "Fotostena", items: [["flowerwall", 0, 0, 0], ["neon", 0, 0.32, 0, { w: 1.5, h: 0.6, y: 1.35 }], ["balloons", -1.7, 0.2, 0], ["pampasv", 1.7, 0.2, 0]] }
];
/* poradie náhľadov v sala/ikony.webp (10 v riadku); po zmene spustite node tools/sala-ikony.cjs */
export const THUMBS = [...Object.keys(TYPES).filter(k => !["picture", "model"].includes(k)), ...SETS.map(s => `set-${s.k}`)];
export const isDecor = type => TYPES[type]?.group === "deko";
export const isTable = it => !!TYPES[it.type]?.table;
export const labelOf = it => it.name || TYPES[it.type]?.label || "Predmet";

export const CHAIR = { w: 0.45, d: 0.48, pitch: 0.6, zone: 0.55 }; // pitch = šírka na osobu, zone = koľko od hrany stola zaberá obsadená stolička
/* koľko stoličiek sa pohodlne zmestí (60 cm na osobu) */
export function maxSeats(it) {
  if (TYPES[it.type].round) return Math.max(1, Math.floor(Math.PI * (it.w + 0.3) / CHAIR.pitch));
  if (it.type === "oval") return Math.max(2, Math.floor(Math.PI * ((it.w + it.d) / 2 + 0.3) / CHAIR.pitch));
  if (it.type === "square") return Math.max(1, 2 * Math.floor(it.w / CHAIR.pitch + 0.01) + 2 * Math.floor(it.d / CHAIR.pitch + 0.01));
  if (it.type === "kids") return Math.max(1, 2 * Math.floor(it.w / 0.5 + 0.01));
  const side = Math.floor(it.w / CHAIR.pitch + 0.01);
  return it.type === "head" ? Math.max(1, side) : Math.max(1, side * 2 + (it.ends ? 2 : 0));
}
/* Miesta pri stole v jeho vlastných súradniciach; stolička sa pozerá na stôl: { x, z, rot, plate:[x,z] } */
export function chairLayout(it, seats) {
  const n = clamp(Math.round(seats || 0), 0, 40), out = [];
  if (it.type === "oval") { // rovnaké rozostupy po obvode elipsy
    const A = it.w / 2, B = it.d / 2, K = 360, len = [0]; for (let i = 1; i <= K; i++) { const p = i / K * Math.PI * 2, q = (i - 1) / K * Math.PI * 2; len.push(len[i - 1] + Math.hypot((A + 0.16) * (Math.sin(p) - Math.sin(q)), (B + 0.16) * (Math.cos(p) - Math.cos(q)))); }
    for (let i = 0, k = 0; i < n; i++) { while (len[k] < (i + 0.5) / n * len[K]) k++; const a = k / K * Math.PI * 2, nx = Math.sin(a) / A, nz = Math.cos(a) / B, l = Math.hypot(nx, nz), u = nx / l, v = nz / l, x = Math.sin(a) * A, z = Math.cos(a) * B; out.push({ x: x + u * 0.16, z: z + v * 0.16, rot: Math.atan2(u, v), plate: [x - u * 0.22, z - v * 0.22] }); }
    return out;
  }
  if (it.type === "square") { // po stranách: vpredu, vzadu, vpravo, vľavo
    const F = [[0, it.w, it.d], [Math.PI, it.w, it.d], [Math.PI / 2, it.d, it.w], [-Math.PI / 2, it.d, it.w]];
    F.forEach(([rot, L, D], s) => { const k = Math.floor(n / 4) + (s < n % 4 ? 1 : 0); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k * L - L / 2, at = q => { const [x, z] = rotPt(t, q, rot); return [x, z]; }, p = at(D / 2 + 0.16), pl = at(Math.max(0.05, D / 2 - 0.2)); out.push({ x: p[0], z: p[1], rot, plate: pl }); } });
    return out;
  }
  if (TYPES[it.type].round) {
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
  if (it.type === "oval") return { k: "p", pts: Array.from({ length: 28 }, (_, i) => { const a = -i / 28 * Math.PI * 2, [x, z] = rotPt(Math.sin(a) * (it.w / 2 + (it.pad || 0)), Math.cos(a) * (it.d / 2 + (it.pad || 0)), it.rot); return [it.x + x, it.z + z]; }) };
  return TYPES[it.type].round ? circle(it.x, it.z, it.w / 2) : rect(it.x, it.z, it.w, it.d, it.rot);
}
/* Pôdorys vrátane obsadených stoličiek. */
export function zoneShape(it, seats) {
  const t = TYPES[it.type]; if (!t.table || !seats) return bodyShape(it);
  const c = CHAIR.zone;
  if (t.round) return circle(it.x, it.z, it.w / 2 + c); if (it.type === "oval") return bodyShape({ ...it, pad: c });
  const L = chairLayout(it, seats), f = L.some(s => s.z > it.d / 2) ? c : 0, b = L.some(s => s.z < -it.d / 2) ? c : 0, e1 = L.some(s => s.x > it.w / 2) ? c : 0, e0 = L.some(s => s.x < -it.w / 2) ? c : 0;
  return rect(it.x, it.z, it.w + e0 + e1, it.d + f + b, it.rot, (e1 - e0) / 2, (f - b) / 2);
}
export const toWorld = (it, x, z) => { const [a, b] = rotPt(x, z, it.rot); return [it.x + a, it.z + b]; };

/* ---------- výzdoba stolov ---------- */
export const CLOTHS = [["none", "Bez obrusu"], ["long", "Dlhý po zem"], ["mid", "Do polovice"], ["short", "Krátky"]];
export const CENTERS = [["none", "Nič"], ["low", "Nízka kytica"], ["tall", "Vysoká váza"], ["mix", "Kytica a sviečky"], ["candles", "Len sviečky"], ["green", "Zeleň po stole"], ["bud", "Malé vázičky"], ["bowl", "Kvety v mise"], ["lantern", "Lampáš"], ["candelabra", "Svietnik"], ["float", "Plávajúce sviečky"], ["pampas", "Pampová tráva"], ["branch", "Rozkvitnuté konáre"]];
export const CHAIRS = [["chiavari", "Chiavari"], ["cross", "S krížom"], ["ghost", "Priehľadné"], ["soft", "Čalúnené"], ["fold", "Skladacie"]];
export const FOLDS = [["cone", "Postavený"], ["flat", "Rozložený pod príborom"], ["roll", "Zrolovaný"]];
export const COVERS = [["none", "Bez obliečky"], ["cover", "Obliečka"], ["sash", "Obliečka s mašľou"], ["bow", "Len mašľa"]];
export const DEFAULT_DECOR = { cloth: "long", runner: false, plates: true, glasses: 2, napkins: true, cards: true, center: "mix", candles: 3, cover: "none", chair: "chiavari", fold: "cone", charger: true, overlay: false, menu: false, favors: false, petals: false };
export const PALETTES = [
  { name: "Púdrová ružová", cloth: "#fffdf9", runner: "#eac9d1", napkin: "#d9a3b1", flower1: "#e8a9ba", flower2: "#fbf1ee", green: "#7f9a7a", accent: "#b5476f", metal: "#c9a45c" },
  { name: "Šalvia a biela", cloth: "#ffffff", runner: "#c4d1c0", napkin: "#9db39a", flower1: "#ffffff", flower2: "#e9e4d3", green: "#6d8b6a", accent: "#58775a", metal: "#c9a45c" },
  { name: "Bordó a zlatá", cloth: "#fbf7f0", runner: "#7c2338", napkin: "#7c2338", flower1: "#8e2440", flower2: "#e5b9a8", green: "#5d7355", accent: "#7c2338", metal: "#c7a04f" },
  { name: "Modrá a krémová", cloth: "#fdfaf2", runner: "#a9c1d6", napkin: "#5f87ab", flower1: "#8fb0cf", flower2: "#ffffff", green: "#86997f", accent: "#2f6f9f", metal: "#b9bec4" },
  { name: "Terakota", cloth: "#fbf5ec", runner: "#d79a78", napkin: "#c4714c", flower1: "#d9835f", flower2: "#f3d9bd", green: "#8a9470", accent: "#b2562f", metal: "#b98a4a" },
  { name: "Levanduľa", cloth: "#fffefe", runner: "#cfc3e2", napkin: "#a995c9", flower1: "#b7a2d8", flower2: "#f4eefb", green: "#86a088", accent: "#7a5ea8", metal: "#b9bec4" },
  { name: "Eukalyptus", cloth: "#fbfaf5", runner: "#b9c7bb", napkin: "#7f9a8b", flower1: "#f6f1e7", flower2: "#dfe5d8", green: "#7c9c8c", accent: "#4f7566", metal: "#b8a07a" },
  { name: "Čierna a zlatá", cloth: "#ffffff", runner: "#2a282c", napkin: "#2a282c", flower1: "#ffffff", flower2: "#efe2c4", green: "#5c6b55", accent: "#b8913d", metal: "#c9a045" },
  { name: "Smaragd", cloth: "#fdfbf5", runner: "#1f5d4c", napkin: "#1f5d4c", flower1: "#ffffff", flower2: "#e8d9b5", green: "#3f7058", accent: "#1f5d4c", metal: "#c9a45c" },
  { name: "Broskyňová", cloth: "#fffdf8", runner: "#f6cdb4", napkin: "#ee9f7d", flower1: "#f4ab8b", flower2: "#fff0df", green: "#8ea67f", accent: "#d9734c", metal: "#c9a45c" },
  { name: "Slonovina", cloth: "#f8f2e6", runner: "#e6d9c2", napkin: "#d3c1a1", flower1: "#fbf5e9", flower2: "#e8d6bb", green: "#97a58a", accent: "#a98a5c", metal: "#b8a07a" },
  { name: "Lúka", cloth: "#ffffff", runner: "#f3d77a", napkin: "#7fa6cf", flower1: "#f0c23f", flower2: "#e0678c", green: "#6f9a58", accent: "#e0678c", metal: "#c2c4c6" }
].map(p => ({ chair: p.metal, wood: "#b98d5f", plate: "#ffffff", ...p }));
export const COLOR_ROLES = [["cloth", "Obrusy a obliečky"], ["runner", "Behúne a závesy"], ["napkin", "Obrúsky a mašle"], ["flower1", "Kvety – hlavná"], ["flower2", "Kvety – doplnková"], ["green", "Zeleň"], ["accent", "Balóny a detaily"], ["metal", "Kov"], ["chair", "Stoličky"], ["wood", "Drevo stolov"], ["plate", "Taniere"]];
export const LIGHTS = [["day", "Deň"], ["golden", "Zlatá hodina"], ["dusk", "Súmrak"], ["evening", "Večer"], ["candles", "Sviečky"], ["party", "Party"]];
/* hotové štýly: farby, prestretie a svetlo naraz */
export const STYLES = [
  { name: "Romantický", pal: 0, chairCol: "#c9a45c", light: "day", base: { cloth: "long", runner: false, center: "mix", candles: 4, cover: "none", chair: "chiavari", charger: true, petals: true } },
  { name: "Rustikálny", pal: 6, chairCol: "#a47a50", light: "golden", base: { cloth: "none", runner: true, center: "green", candles: 4, cover: "none", chair: "cross", charger: false, fold: "flat", menu: true } },
  { name: "Boho", pal: 4, chairCol: "#a47a50", light: "golden", base: { cloth: "none", runner: true, center: "pampas", candles: 0, cover: "none", chair: "cross", charger: true, fold: "roll" } },
  { name: "Glamour", pal: 7, chairCol: "#c9a045", light: "evening", base: { cloth: "long", overlay: false, runner: true, center: "candelabra", candles: 0, cover: "none", chair: "chiavari", charger: true, glasses: 3, menu: true } },
  { name: "Záhradný", pal: 11, chairCol: "#ffffff", light: "day", base: { cloth: "short", runner: false, center: "bud", candles: 0, cover: "none", chair: "fold", charger: false, fold: "flat" } },
  { name: "Minimalistický", pal: 1, chairCol: "#ffffff", light: "day", base: { cloth: "long", runner: false, center: "float", candles: 0, cover: "none", chair: "ghost", charger: false, fold: "flat", glasses: 2 } },
  { name: "Zámocký", pal: 8, chairCol: "#e6dccb", light: "candles", base: { cloth: "long", overlay: true, runner: false, center: "tall", candles: 0, cover: "none", chair: "soft", charger: true, glasses: 3, favors: true } },
  { name: "Klasický biely", pal: 10, chairCol: "#b8a07a", light: "day", base: { cloth: "long", runner: false, center: "low", candles: 2, cover: "sash", chair: "chiavari", charger: false } }
];
