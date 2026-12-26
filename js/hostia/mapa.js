/* Jednoduchá mapa sály (SVG). Ukáže sa hneď, stačí aj starému mobilu a pri slabom signáli nahradí 3D animáciu. */
import { TYPES, isTable, bodyShape, labelOf } from "../../sala/js/catalog.js";
import { polyBounds } from "../../sala/js/geom.js";
import { openingPos } from "../../sala/js/project.js";
import { esc } from "./spolu.js";
import { stolicky, dlzka } from "./cesta.js";

const f = v => Math.round(v * 100) / 100, P = L => L.map((p, i) => `${i ? "L" : "M"}${f(p[0])} ${f(p[1])}`).join("");
const tvar = (s, x) => s.k === "c" ? `<circle cx="${f(s.x)}" cy="${f(s.z)}" r="${f(s.r)}" ${x}/>` : `<path d="${P(s.pts)}Z" ${x}/>`;
export function mapa(M, m, { cesta = true } = {}) {
  const { plan, it } = M, b = polyBounds(plan.room.corners), pad = 1.2, w = b.x1 - b.x0 + pad * 2, h = b.z1 - b.z0 + pad * 2, z = Math.max(w, h) / 22, L = plan.items.filter(i => !TYPES[i.type].hang && !TYPES[i.type].wall);
  const dvere = plan.room.openings.map(o => { const q = openingPos(plan.room, o); if (!q) return ""; const tx = -q.nz * o.w / 2, tz = q.nx * o.w / 2; return `<path d="M${f(q.x - tx)} ${f(q.z - tz)}L${f(q.x + tx)} ${f(q.z + tz)}" class="m-${o.kind}"/>`; }).join("");
  const items = L.map(i => { const moj = i === it, s = bodyShape(i), cls = moj ? "m-moj" : isTable(i) ? "m-stol" : TYPES[i.type].flat ? "m-plocha" : TYPES[i.type].full ? "m-stlp" : "m-vec"; return `${stolicky(i).map((c, k) => `<circle cx="${f(c.x)}" cy="${f(c.z)}" r=".2" class="${moj && k === m.ja ? "m-ja" : moj ? "m-okolo" : "m-stolicka"}"/>`).join("")}${tvar(s, `class="${cls}"`)}${!isTable(i) && (TYPES[i.type].group === "vybava" && Math.max(i.w, i.d) > 1.5) ? `<text x="${f(i.x)}" y="${f(i.z + z * 0.14)}" font-size="${f(Math.min(z * 0.5, Math.max(i.w, i.d) * 0.17))}" class="m-t">${esc(labelOf(i).replace("Tanečný parket", "Parket"))}</text>` : ""}`; }).join("");
  const c = M.cesta && cesta ? `<path d="${P(M.cesta)}" class="m-cesta" pathLength="1" style="stroke-width:${f(z * 0.2)};--ms:${Math.round(1200 + dlzka(M.cesta) * 120)}ms"/>` : "", v = M.vchod, k = M.chair;
  return `<svg class="mapa" viewBox="${f(b.x0 - pad)} ${f(b.z0 - pad)} ${f(w)} ${f(h)}" role="img" aria-label="${it ? `Mapa sály s cestou od vchodu k stolu ${esc(m.stol.nazov)}` : "Mapa sály"}"><path d="${P(plan.room.corners)}Z" class="m-sala"/>${dvere}${items}${c}
    ${v ? `<g transform="translate(${f(v.x - v.nx * 0.55)} ${f(v.z - v.nz * 0.55)})"><circle r="${f(z * 0.32)}" class="m-vchod"/><text y="${f(z * 0.14)}" font-size="${f(z * 0.4)}" class="m-vt">V</text></g>` : ""}${it ? `<circle cx="${f(k?.x ?? it.x)}" cy="${f(k?.z ?? it.z)}" r="${f(z * 0.24)}" class="m-puls"/>` : ""}</svg>`;
}
