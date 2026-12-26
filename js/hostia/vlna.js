/* Svetelná vlna: každý mobil v sále svieti podľa toho, kde sedí jeho majiteľ, takže svetlo putuje sálou.
   Všetky mobily počítajú z času servera, počas vlny preto signál netreba. Zmeny sú pomalé, bez blikania. */
import { esc, teraz, ikona } from "./spolu.js";
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ZLATA = [255, 186, 92], RUZOVA = [236, 88, 132], CERV = [255, 60, 70], NOC = [24, 10, 18], hl = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, kopec = d => Math.exp(-d * d * 5);
/* t = 0…1 priebeh, x a z = −1…1 poloha v sále; vráti farbu [r, g, b] */
export function svetlo(t, x, z, trva = 60000) {
  const s = t * trva / 1000; if (t < 0 || t >= 1) return NOC; let f, c;
  if (s < 20) { const p = s % 5 / 5 * 3.4 - 1.7, dir = Math.floor(s / 5) % 2 ? -1 : 1; f = kopec(x * dir - p); c = mix(ZLATA, RUZOVA, Math.floor(s / 5) % 2); }
  else if (s < 36) { const r = Math.hypot(x, z), p = (s - 20) % 4 / 4 * 2.2 - 0.3; f = kopec((r - p) * 1.3); c = mix(RUZOVA, ZLATA, r / 1.4); }
  else if (s < 48) { const p = (s - 36) % 1.5 / 1.5; f = 0.15 + 0.85 * Math.max(kopec((p - 0.18) * 4), 0.7 * kopec((p - 0.48) * 4)); c = CERV; }
  else { f = 0.35 + 0.65 * hl(48, 54, s) * (0.75 + 0.25 * Math.sin(s * 1.6 + x * 5 + z * 7)); f *= 1 - hl(58.5, 60, s); c = mix(ZLATA, [255, 236, 200], 0.4); }
  return mix(NOC, c, Math.min(1, f)).map(Math.round);
}
export const rgb = c => `rgb(${c.join()})`;
export function vlna({ x, z, zavri }) {
  let S = null, zije = true, zamok = null; const d = document.createElement("div"); d.className = "vlna"; d.innerHTML = `<button class="k-b" aria-label="Zavrieť">${ikona("zavri")}</button><div class="vlna-t" role="status"></div>`; document.body.append(d); const T = d.querySelector(".vlna-t"); let txt = null; const pis = (a, b = "") => { if (txt !== a) { txt = a; T.innerHTML = a ? `<h1>${esc(a)}</h1><p>${esc(b)}</p>` : ""; } };
  const bdi = async () => { try { zamok ??= await navigator.wakeLock?.request("screen"); zamok?.addEventListener("release", () => { zamok = null; }); } catch (e) { } }; bdi(); document.addEventListener("visibilitychange", bdi);
  const api = { stav(v) { S = v; }, konci() { if (!zije) return; zije = false; zamok?.release().catch(() => { }); document.removeEventListener("visibilitychange", bdi); d.remove(); zavri?.(); } }; d.querySelector("button").onclick = api.konci;
  (function kresli() { if (!zije) return; requestAnimationFrame(kresli); if (!S?.od) { d.style.background = rgb(NOC); return pis("Priprav sa", "Zvýš jas na maximum a nechaj túto obrazovku otvorenú."); } const t = (teraz() - S.od) / S.trva; if (t < 0) { const n = Math.ceil(-t * S.trva / 1000); d.style.background = rgb(NOC); return pis(String(n), "Zdvihni mobil nad hlavu, displejom k mladomanželom."); } if (t >= 1) { d.style.background = rgb(NOC); return pis("Ďakujeme", "Bolo to krásne."); } pis(""); d.style.background = rgb(svetlo(t, x, z, S.trva)); })(); return api;
}
