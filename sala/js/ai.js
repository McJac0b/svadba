/* Napojenie na Claude, keď je 3D sála otvorená ako stránka v Claude. Na bežnom webe window.claude neexistuje a tieto tlačidlá sa neukážu.
   Nič sa neposiela samo: každé volanie vzíde z kliknutia používateľa. Mená hostí sa neposielajú nikdy. */
import { TYPES, PALETTES, LIGHTS, STYLES, CLOTHS, CENTERS, COVERS, CHAIRS, FOLDS, COLOR_ROLES, DEFAULT_DECOR, isDecor } from "./catalog.js";
import { FLOORS, WALLS, uid, cleanProject, cleanDecor, resizeRoom } from "./project.js";
import { clamp, polyBounds } from "./geom.js";
import { autoLayout } from "./autolayout.js";

let fn = null;
export const ready = (async () => { try { fn = await window.claude?.use?.("sample") || null; } catch (e) { fn = null; } document.documentElement.classList.toggle("ai", !!fn); return !!fn; })();
export const hasAi = () => !!fn;
export const maxImages = async () => { try { return (await fn.limits()).images?.maxCount || 0; } catch (e) { return 0; } };
const ERR = { not_granted: "Claude nemá povolenie odpovedať na tejto stránke. Povoľte ho pri ďalšom otvorení.", sampling_disabled: "Claude na tomto účte nie je dostupný.", rate_limited: "Claude je teraz vyťažený alebo ste vyčerpali limit. Skúste to neskôr.", image_rejected: "Fotku sa nepodarilo odoslať. Použite JPG alebo PNG.", images_unavailable: "V tejto aplikácii sa fotky Claude poslať nedajú. Rohy steny označte ručne.", refused: "Claude túto požiadavku odmietol. Skúste ju zadať inak.", invalid_json: "Odpoveď sa nedala prečítať. Skúste to ešte raz.", session_expired: "Prihláste sa do Claude znova.", prompt_too_large: "Scéna je na túto úpravu príliš veľká." };
export const aiError = e => ERR[e?.code] || "Claude neodpovedal. Skúste to ešte raz.";
export const askJson = (text, o = {}) => fn.json(text, { cache: false, ...o });

const N = (v, d, a, b) => { v = typeof v === "string" ? parseFloat(v) : v; return typeof v === "number" && isFinite(v) ? clamp(v, a, b) : d; };
const COL = (v, d) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const ONE = (v, L, d) => L.some(q => q[0] === v) ? v : d;
const ARR = v => Array.isArray(v) ? v : [], OBJ = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const keys = L => L.map(q => q[0]).join("|"), NOFILE = k => k !== "picture" && k !== "model";
const list = () => Object.entries(TYPES).filter(([k]) => NOFILE(k)).map(([k, t]) => `${k} (${t.label}, ${t.w}×${t.d}×${t.h || "room height"})`).join("; ");

/* ---------- priestor z fotiek ---------- */
export const photoPrompt = (n, known) => `You are measuring a real event venue from ${n === 1 ? "one photo" : n + " photos of the same room"} so it can be rebuilt as a simple 3D box room (rectangle floor plan). Work carefully like a surveyor: use doors (2.0–2.1 m), chairs (seat 0.45 m, back 0.9 m), tables (0.75 m high), people and bricks as scale references.

Walls are numbered as seen by a person standing in the room and looking at the wall that photo 1 faces: 0 = the wall photo 1 faces, 1 = wall on the right, 2 = wall behind the camera, 3 = wall on the left. "width" is the length of walls 0 and 2, "depth" the length of walls 1 and 3 (the room usually extends behind the camera).
${known ? `The user already measured: ${known}. Keep these values.\n` : ""}
Reply with only one JSON object:
{"room": true, "name": "short Slovak name", "width": m, "depth": m, "height": m, "sure": 0..1,
"photos": [{"face": 0..3, "corners": [[x,y],[x,y],[x,y],[x,y]]}],
"floor": "${keys(FLOORS)}", "floorTint": "#rrggbb", "wallStyle": "${keys(WALLS)}", "wall": "#rrggbb", "ceil": "#rrggbb", "beams": bool, "outdoor": bool, "light": "${keys(LIGHTS)}",
"openings": [{"kind":"door|window","wall":0..3,"center":0..1,"w":m,"h":m,"y":m}],
"items": [{"type":"...","x":0..1,"z":0..1,"rot":deg,"w":m,"d":m,"h":m,"seats":n,"color":"#rrggbb"}],
"note": "one Slovak sentence: what is uncertain and worth measuring"}

"photos" has exactly ${n} entr${n === 1 ? "y" : "ies"}, in order. "corners" are the 4 corners of the faced wall in that photo, as fractions of the image width and height from the top left: where the wall meets ceiling at left, ceiling at right, floor at right, floor at left. If furniture hides a corner, extend the edges; a corner outside the picture may be below 0 or above 1.
"center" of an opening is its position along the wall from left to right as seen from inside the room; "y" is the sill height (0 for doors). List every door and window you can see.
"items" are the real things standing in the room now: x = 0 at wall 3 (left), 1 at wall 1 (right); z = 0 at wall 0, 1 at wall 2. Include columns, stage, bar, tables, chandeliers, sofas. Use only these types (default w×d×h in metres): ${list()}. rot 0 means the front faces wall 2, positive is counter-clockwise seen from above. Do not invent things you cannot see. At most 60 items.
If the pictures do not show a room or venue, reply {"room": false, "note": "Slovak explanation"}.`;

/* odpoveď Claude → bezpečné hodnoty pre sprievodcu */
export function cleanPhoto(j, n) {
  j = OBJ(j); if (j.room === false) return { room: false, note: String(j.note || "").slice(0, 300) };
  const W = N(j.width, 12, 2, 100), D = N(j.depth, 15, 2, 100), H = N(j.height, 3.2, 2, 20), P = ARR(j.photos);
  return {
    room: true, name: String(j.name || "Sála z fotky").slice(0, 60), W, D, H, note: String(j.note || "").slice(0, 300), sure: N(j.sure, 0.5, 0, 1),
    photos: Array.from({ length: n }, (_, i) => { const p = OBJ(P[i]), c = ARR(p.corners), ok = c.length === 4 && c.every(q => Array.isArray(q) && q.length === 2 && q.every(v => typeof v === "number" && isFinite(v))); return { face: Math.round(N(p.face, i % 4, 0, 3)), quad: ok && goodQuad(c) ? c.map(q => q.map(v => clamp(v, -0.12, 1.12))) : null }; }),
    look: { floor: ONE(j.floor, FLOORS, "wood"), floorTint: COL(j.floorTint, "#ffffff"), wallStyle: ONE(j.wallStyle, WALLS, "plain"), wall: COL(j.wall, "#f3ece4"), ceil: COL(j.ceil, "#f8f5f0"), beams: j.beams === true, open: j.outdoor === true }, light: ONE(j.light, LIGHTS, "day"),
    openings: ARR(j.openings).slice(0, 60).map(OBJ).filter(o => ["door", "window"].includes(o.kind) && Number.isInteger(o.wall) && o.wall >= 0 && o.wall < 4).map(o => { const L = o.wall % 2 ? D : W, h = N(o.h, o.kind === "door" ? 2.05 : 1.4, 0.3, H - 0.05), w = Math.min(N(o.w, 1, 0.4, 12), L); return { id: uid("o"), ph: true, kind: o.kind, wall: o.wall, w, h, y: o.kind === "door" ? 0 : N(o.y, 0.9, 0, Math.max(0, H - h - 0.02)), at: clamp(N(o.center, 0.5, 0, 1) * L, w / 2, L - w / 2) }; }),
    items: ARR(j.items).slice(0, 60).map(OBJ).filter(i => Object.hasOwn(TYPES, i.type) && NOFILE(i.type)).map(i => { const t = TYPES[i.type], w = N(i.w, t.w, t.min, t.max), d = t.round ? w : N(i.d, t.d, 0.02, t.max); return { id: uid("i"), type: i.type, x: (N(i.x, 0.5, 0, 1) - 0.5) * W, z: (N(i.z, 0.5, 0, 1) - 0.5) * D, rot: N(i.rot, 0, -360, 360) * Math.PI / 180, w, d, h: t.full ? 0 : t.hang ? N(i.h, Math.min(t.h, H - 0.2), 1.8, H) : N(i.h, t.h, 0.02, Math.min(6, H)), ...(t.table ? { seats: Math.round(N(i.seats, t.seats, 0, 40)) } : {}), ...(t.text ? { text: t.text } : {}), ...(COL(i.color, "") && !t.table && !t.roles ? { color: i.color } : {}) }; })
  };
}
/* štvoruholník musí byť vypuklý, v správnom poradí a dosť veľký */
export function goodQuad(q) { let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4], s = q[(i + 2) % 4], c = (r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0]); if (c <= 1e-5) return false; a += p[0] * r[1] - r[0] * p[1]; } return a / 2 > 0.004 && q[0][0] < q[1][0] && q[3][0] < q[2][0] && q[0][1] < q[3][1]; }

/* ---------- úprava scény slovami ---------- */
const deg = r => Math.round(r * 180 / Math.PI), r2 = v => Math.round(v * 100) / 100;
export function editPrompt(p, v, wish) {
  const b = polyBounds(p.room.corners), R = p.room;
  return `You edit a wedding venue layout for the user of a 3D planner. Coordinates are metres; floor x ${r2(b.x0)}…${r2(b.x1)}, z ${r2(b.z0)}…${r2(b.z1)} (z grows towards the entrance side), height ${r2(R.height)}. rot in degrees, 0 = front faces +z, counter-clockwise from above.
Room: ${JSON.stringify({ corners: R.corners.map(c => c.map(r2)), floor: R.floor, wallStyle: R.wallStyle, wall: R.wall, ceil: R.ceil, beams: R.beams, open: R.open, openings: R.openings.map(o => ({ kind: o.kind, wall: o.wall, at: r2(o.at), w: r2(o.w) })) })}
Items: ${JSON.stringify([...p.items, ...v.items].slice(0, 220).map(i => ({ id: i.id, type: i.type, ...(i.name ? { name: i.name } : {}), x: r2(i.x), z: r2(i.z), rot: deg(i.rot), w: r2(i.w), d: r2(i.d), h: r2(i.h), ...(i.seats != null ? { seats: i.seats } : {}), ...(i.locked ? { locked: true } : {}) })))}
Table decor: ${JSON.stringify(v.base)}. Palette: ${JSON.stringify(v.palette)}. Light: ${v.light}.

Item types (default w×d×h): ${list()}.
The user's wish (Slovak): """${wish.slice(0, 2000)}"""

Reply with only a JSON object {"say": "one or two Slovak sentences: what you changed", "ops": [...]}. Operations, applied in order:
{"op":"layout","guests":n,"seats":n,"shape":"round|rect","head":bool,"dance":bool,"dj":bool,"bar":bool,"buffet":bool,"candy":bool} – replaces all unlocked tables and equipment with an automatic layout that keeps aisles; use it for "arrange for N guests"
{"op":"add","type":"...","x":m,"z":m,"rot":deg,"w":m,"d":m,"h":m,"y":m,"seats":n,"text":"...","name":"...","color":"#rrggbb"} – only type is required; leave x and z out to let the app find a free place
{"op":"set","id":"...", any of the same fields} – change an existing item
{"op":"del","id":"..."}
{"op":"style","name":"${STYLES.map(s => s.name).join("|")}"} – ready-made look
{"op":"decor","set":{"cloth":"${keys(CLOTHS)}","center":"${keys(CENTERS)}","cover":"${keys(COVERS)}","chair":"${keys(CHAIRS)}","fold":"${keys(FOLDS)}","candles":0-12,"glasses":0-3,"runner":bool,"overlay":bool,"charger":bool,"plates":bool,"napkins":bool,"cards":bool,"menu":bool,"favors":bool,"petals":bool}} – any subset, all tables
{"op":"palette","set":{${COLOR_ROLES.map(([k]) => `"${k}":"#rrggbb"`).join(",")}}} – any subset
{"op":"light","value":"${keys(LIGHTS)}"}
{"op":"room","set":{"w":m,"d":m,"height":m,"floor":"${keys(FLOORS)}","floorTint":"#rrggbb","wallStyle":"${keys(WALLS)}","wall":"#rrggbb","ceil":"#rrggbb","beams":bool,"open":bool}} – any subset
Keep at least 0.6 m between chairs of neighbouring tables, keep doors free, never touch locked items. If the wish cannot be done, return empty ops and explain in "say".`;
}
/* vykoná operácie na kópii projektu; vráti nový projekt a počet zmien. find(p, v, it) nájde voľné miesto. */
export function applyOps(p0, active, planner, j, find) {
  let p = JSON.parse(JSON.stringify(p0)), n = 0; const V = () => p.variants.find(v => v.id === active) || p.variants[0], get = id => p.items.find(i => i.id === id) || V().items.find(i => i.id === id);
  const fields = (it, o) => { const t = TYPES[it.type], b = polyBounds(p.room.corners); if (o.x != null) it.x = N(o.x, it.x, b.x0, b.x1); if (o.z != null) it.z = N(o.z, it.z, b.z0, b.z1); if (o.rot != null) it.rot = N(o.rot, deg(it.rot), -720, 720) * Math.PI / 180; if (o.w != null) { it.w = N(o.w, it.w, t.min, t.max); if (t.round) it.d = it.w; } if (o.d != null && !t.round) it.d = N(o.d, it.d, 0.02, t.max); if (o.h != null) it.h = N(o.h, it.h, 0, 12); if (o.y != null) it.y = N(o.y, 0, -5, 20); if (o.seats != null && t.table) it.seats = Math.round(N(o.seats, t.seats, 0, 40)); if (typeof o.text === "string" && t.text) it.text = o.text.slice(0, 80); if (typeof o.name === "string") it.name = o.name.slice(0, 80); if (COL(o.color, "")) { it.color = o.color; } };
  for (const o of ARR(OBJ(j).ops).slice(0, 400).map(OBJ)) {
    const v = V();
    if (o.op === "layout") { const q = autoLayout(p, planner, { guests: Math.round(N(o.guests, 80, 1, 1000)), seats: Math.round(N(o.seats, 8, 2, 20)), shape: o.shape === "rect" ? "rect" : "round", ...Object.fromEntries(["head", "dance", "dj", "bar", "buffet", "candy"].map(k => [k, o[k] === true])) }); p.items = [...q.keep, ...q.items]; const ids = new Set(p.items.map(i => i.id)); p.variants.forEach(w => { for (const k of Object.keys(w.tables)) if (!ids.has(k)) delete w.tables[k]; }); n++; }
    else if (o.op === "add" && Object.hasOwn(TYPES, o.type) && NOFILE(o.type)) { const t = TYPES[o.type], it = { id: uid("i"), type: o.type, x: 0, z: 0, rot: 0, w: t.w, d: t.d, h: t.hang ? Math.min(t.h, p.room.height - 0.2) : t.h, ...(t.table ? { seats: t.seats } : {}), ...(t.y ? { y: t.y } : {}), ...(t.text ? { text: t.text } : {}) }; fields(it, o); if (o.x == null || o.z == null) find?.(p, v, it); (isDecor(it.type) ? v.items : p.items).push(it); n++; }
    else if (o.op === "set") { const it = get(o.id); if (it && !it.locked) { fields(it, o); n++; } }
    else if (o.op === "del") { const it = get(o.id); if (it && !it.locked) { p.items = p.items.filter(i => i !== it); v.items = v.items.filter(i => i !== it); p.variants.forEach(w => delete w.tables[it.id]); n++; } }
    else if (o.op === "style") { const s = STYLES.find(s => s.name === o.name); if (s) { v.palette = { ...PALETTES[s.pal], chair: s.chairCol }; v.light = s.light; v.base = { ...DEFAULT_DECOR, ...s.base }; v.tables = {}; n++; } }
    else if (o.op === "decor") { const c = cleanDecor(o.set); v.base = { ...v.base, ...c }; for (const k of Object.keys(v.tables)) v.tables[k] = { ...v.tables[k], ...c }; n++; }
    else if (o.op === "palette") { const s = OBJ(o.set); for (const [k] of COLOR_ROLES) if (COL(s[k], "")) { v.palette[k] = s[k]; n++; } }
    else if (o.op === "light") { v.light = ONE(o.value, LIGHTS, v.light); n++; }
    else if (o.op === "room") { const s = OBJ(o.set), R = p.room; if (s.w != null || s.d != null) resizeRoom(p, N(s.w, 0, 2, 200), N(s.d, 0, 2, 200)); if (s.height != null) R.height = N(s.height, R.height, 1.8, 20); R.floor = ONE(s.floor, FLOORS, R.floor); R.wallStyle = ONE(s.wallStyle, WALLS, R.wallStyle); for (const k of ["wall", "ceil", "floorTint"]) R[k] = COL(s[k], R[k]); if (s.wall || s.wallStyle || s.floor) R.photoOn = false; for (const k of ["beams", "open"]) if (typeof s[k] === "boolean") R[k] = s[k]; n++; }
  }
  return { p: cleanProject(p), n };
}

/* ---------- vlastný predmet: Claude ho poskladá z jednoduchých telies ---------- */
export const objectPrompt = (text, photo) => `Design a 3D model of one real object for a wedding venue planner, built only from simple solids. ${photo ? "Copy the main object in the attached photo: proportions, colours, parts." : ""}
What the user wants (Slovak): """${(text || "predmet z fotky").slice(0, 1000)}"""
Reply with only a JSON object {"name":"short Slovak name","parts":[...]}. Each part: {"s":"box|cyl|cone|sphere|torus","p":[x,y,z],"d":[w,h,d],"r":[rx,ry,rz],"c":"#rrggbb","m":"matte|gloss|metal|glass|glow"}.
Metres. y is up, the floor is y=0 and nothing goes below it, the front faces +z, the object is centred on x=0, z=0. "p" is the centre of the part, "d" its full size before rotation (cyl and cone stand along y, torus lies as a ring facing z with d = [diameter, diameter, tube thickness]), "r" degrees applied x then y then z. Use realistic size, 8 to 150 parts, real connections with no floating pieces, and enough detail (legs, edges, handles, flowers as small spheres) to be recognised.`;
export function cleanParts(j) {
  const L = ARR(OBJ(j).parts).slice(0, 400).map(OBJ).filter(o => ["box", "cyl", "cone", "sphere", "torus"].includes(o.s) && ARR(o.p).length === 3 && ARR(o.d).length === 3).map(o => ({ s: o.s, p: o.p.map(v => N(v, 0, -15, 15)), d: o.d.map(v => N(v, 0.05, 0.002, 15)), r: [0, 1, 2].map(i => N(ARR(o.r)[i], 0, -360, 360) * Math.PI / 180), c: COL(o.c, "#c9b8a8"), m: ["gloss", "metal", "glass", "glow"].includes(o.m) ? o.m : "matte" }));
  return { name: String(OBJ(j).name || "Vlastný predmet").slice(0, 60), parts: L };
}
