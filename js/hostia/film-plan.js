/* Strih svadobného filmu: ktoré fotky, v akom poradí, ako dlho. Čistá logika bez prehliadača, čas sa počíta na doby hudby.
   Pravidlá: každý autor dostane miesto skôr, než niekto dostane druhé; rozmazané, tmavé a rovnaké zábery idú nabok;
   v záverečnej mozaike je každá fotka. */
export const BPM = 84, DOBA = 60 / BPM;
const hod = new Intl.DateTimeFormat("sk-SK", { timeZone: "Europe/Bratislava", hour: "numeric", hourCycle: "h23" }), hodina = t => +hod.formatToParts(t).find(p => p.type === "hour").value;
export const nahoda = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const semeno = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const bity = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; }, rozdiel = (a, b) => a && b ? a.reduce((s, v, i) => s + bity((v ^ b[i]) >>> 0), 0) : 64;

/* známka záberu z náhľadu: ostrosť, svetlo, farby (0 až 1) a odtlačok na hľadanie dvojičiek; p = RGBA pixely w×h */
export function znamka(p, w, h) {
  const n = w * h, L = new Float32Array(n); let svetlo = 0, okraj = 0, farba = 0; for (let i = 0; i < n; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], l = L[i] = 0.299 * r + 0.587 * g + 0.114 * b; svetlo += l; if (l < 14 || l > 246) okraj++; farba += Math.max(r, g, b) - Math.min(r, g, b); } svetlo /= n * 255; okraj /= n; farba /= n * 255;
  let s = 0, s2 = 0, c = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]; s += v; s2 += v * v; c++; } const ostrost = Math.min(1, Math.sqrt(Math.max(0, s2 / c - (s / c) ** 2)) / 26), expo = 1 - Math.min(1, Math.abs(svetlo - 0.46) / 0.46) ** 2;
  const H = [0, 0]; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = q => { const X = Math.floor((x + q) / 9 * w), Y = Math.floor((y + 0.5) / 8 * h); return L[Y * w + X]; }; if (v(0.5) > v(1.5)) H[y >> 2] |= 1 << ((y & 3) * 8 + x); }
  return { z: 0.5 * ostrost + 0.3 * expo * (1 - okraj * 0.8) + 0.2 * Math.min(1, farba * 3), h: H, w, v: h };
}
const autor = f => `${f.meno}|${f.stol}`;
/* M = Map(id → známka). Vráti fotky zoradené podľa času. */
export function vyber(F, M, max, moje = false) {
  const z = f => M.get(f.id)?.z ?? 0.4, S = new Map(); for (const f of [...F].sort((a, b) => z(b) - z(a) || (a.id < b.id ? -1 : 1))) { const k = moje && f.moje ? "ja" : autor(f); S.set(k, [...(S.get(k) || []), f]); }
  const von = [], dvojica = f => von.some(g => rozdiel(M.get(f.id)?.h, M.get(g.id)?.h) < 7 && Math.abs(f.cas - g.cas) < 36e5); if (moje) for (const f of S.get("ja") || []) if (von.length < max * 0.6 && !dvojica(f)) von.push(f); S.delete(moje ? "ja" : "");
  for (let kolo = 0; von.length < max; kolo++) { const K = [...S.values()].map(L => L[kolo]).filter(Boolean).sort((a, b) => z(b) - z(a)); if (!K.length) break; for (const f of K) if (von.length < max && z(f) > (kolo ? 0.3 : 0.16) && !dvojica(f)) von.push(f); }
  return von.sort((a, b) => a.cas - b.cas || (a.id < b.id ? -1 : 1));
}
const KAP = t => { const h = hodina(t); return h < 5 ? "Po polnoci" : h < 12 ? "Ráno" : h < 17 ? "Popoludnie" : h < 21 ? "Večer" : "Noc"; };
/* kapitoly podľa času; malé sa pripoja k predošlej */
export function kapitoly(F, min = 5) { const K = []; for (const f of F) { const n = KAP(f.cas); if (K.at(-1)?.n === n) K.at(-1).f.push(f); else K.push({ n, f: [f] }); } for (let i = 0; i < K.length && K.length > 1;) if (K[i].f.length < min) { if (i) K[i - 1].f.push(...K[i].f); else K[1].f.unshift(...K[0].f); K.splice(i, 1); } else i++; return K; }

/* hotový strih. V = { par, titul, fotky (všetky), texty, hlasy: [{…, dlzka}], M, moje, kratky, sirka, vyska } → { sceny, dlzka, energia, mena } */
export function zostav({ par, titul = "", fotky, texty = [], hlasy = [], M = new Map(), moje = false, kratky = false }) {
  const r = nahoda(semeno(`${par.a}${par.b}${par.datum}${moje}`)), F = vyber(fotky, M, kratky ? 20 : 46, moje), S = []; let b = 0; const naSirku = f => { const m = M.get(f.id); return !m || m.w >= m.v; };
  const pridaj = (typ, doby, x = {}) => { S.push({ typ, od: b, doby, s: r(), ...x }); b += doby; }, dalsia = () => b % 4 ? 4 - b % 4 : 0;
  pridaj("titul", 8, { par, titul }); const K = F.length ? kapitoly(F, kratky ? 4 : 5) : [];
  /* odkazy: najprv kratšie, ktoré sa dajú prečítať; nikdy sa neskracujú */
  const T = texty.filter(t => t.obsah.length <= 190).sort((a, b) => (b.moje ? 1 : 0) - (a.moje ? 1 : 0) || a.obsah.length - b.obsah.length).slice(0, kratky ? 2 : 6).sort((a, b) => a.cas - b.cas), H = hlasy.filter(h => h.dlzka <= 26).sort((a, b) => (b.moje ? 1 : 0) - (a.moje ? 1 : 0) || a.dlzka - b.dlzka).slice(0, kratky ? 1 : 3), vsetky = F.length, kazdych = Math.max(3, Math.ceil(vsetky / (T.length + H.length + 1))); let odVlozky = 0; const vlozky = T.map(t => ["t", t]); H.forEach((h, i) => vlozky.splice(Math.min(vlozky.length, 1 + i * 2), 0, ["h", h]));
  const vloz = f => { const v = vlozky.shift(); if (!v) return; odVlozky = 0; if (v[0] === "t") { const n = Math.max(6, Math.ceil((v[1].obsah.length / 14 + 1.6) / DOBA / 2) * 2); pridaj("odkaz", n, { text: v[1].obsah, meno: v[1].meno, foto: f ? [f] : [] }); } else { const n = Math.ceil((v[1].dlzka + 0.8) / DOBA / 4) * 4; pridaj("hlas", n, { hlas: v[1], meno: v[1].meno, foto: f ? [f] : [] }); } };
  K.forEach((k, ki) => {
    const Q = [...k.f], sila = K.length < 2 ? 1 : ki / (K.length - 1), ber = n => { odVlozky += n; return Q.splice(0, n); }; let i = 0; if (K.length > 1) { if (dalsia()) S.at(-1).doby += dalsia(), b += dalsia(); pridaj("kapitola", 4, { text: k.n, foto: [Q[0]] }); }
    while (Q.length) {
      if (odVlozky >= kazdych && vlozky.length) vloz(Q[0]);
      const vzor = sila < 0.4 ? ["plna", "plna", "polaroid", "plna", "dvojica"] : sila < 0.8 ? ["plna", "dvojica", "rychle", "plna", "polaroid"] : ["rychle", "plna", "stvorica", "rychle", "dvojica"], t = vzor[i++ % vzor.length]; if (t === "dvojica" && Q.length > 2) { const j = Q.findIndex((f, j) => j && j < 5 && naSirku(f) === naSirku(Q[0])); if (j > 1) Q.splice(1, 0, ...Q.splice(j, 1)); }
      if (t === "polaroid" && Q.length >= 3) pridaj(t, 8, { foto: ber(3) }); else if (t === "stvorica" && Q.length >= 4) pridaj(t, 8, { foto: ber(4) }); else if (t === "rychle" && Q.length >= 4) pridaj(t, 4, { foto: ber(4) }); else if (t === "dvojica" && Q.length >= 2 && naSirku(Q[0]) === naSirku(Q[1])) pridaj(t, 6, { foto: ber(2) }); else pridaj("plna", sila > 0.6 ? 4 : i % 3 ? 4 : 6, { foto: ber(1) });
    }
  });
  while (vlozky.length) vloz(F.at(-1 - vlozky.length)); if (dalsia()) { const d = dalsia(); S.at(-1).doby += d; b += d; }
  const mena = [...new Set(fotky.map(f => f.meno))].sort((a, b) => a.localeCompare(b, "sk")); if (fotky.length > 5) pridaj("mozaika", 16, { par }); pridaj("zaver", mena.length > 24 ? 14 : 10, { par, mena, titul }); if (dalsia()) { const d = dalsia(); S.at(-1).doby += d; b += d; }
  for (const s of S) { s.t = s.od * DOBA; s.d = s.doby * DOBA; }
  /* sila hudby v každom takte: 0 pokoj, 1 plynie, 2 tancuje sa, 3 vrchol */
  const kap = S.filter(s => s.typ === "kapitola").map(s => s.od), energia = Array.from({ length: b / 4 }, (_, i) => { const d = i * 4, s = S.findLast(s => s.od <= d), n = kap.filter(o => o <= d).length; return s.typ === "titul" || s.typ === "zaver" ? 0 : s.typ === "hlas" ? 0 : s.typ === "mozaika" ? 3 : s.typ === "kapitola" ? 1 : K.length < 2 ? (d > b * 0.45 ? 2 : 1) : n <= 1 ? 1 : 2; });
  return { sceny: S, doby: b, dlzka: b * DOBA, energia, mena, pouzite: F, fotky };
}
