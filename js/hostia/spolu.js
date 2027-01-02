/* Spoločné drobnosti stránok pre hostí: spojenie so serverom, hodiny, texty, okienka. */
export const $ = (q, r = document) => r.querySelector(q);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pl = (n, a, b, c) => n === 1 ? a : n >= 2 && n <= 4 ? b : c;
export const UKAZKA = /[?&]ukazka\b/.test(location.search) || document.documentElement.dataset.ukazka === "1";
export const hash = () => new URLSearchParams(location.hash.slice(1));
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const pokoj = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const ulozisko = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };

/* ---------- server ---------- */
let demo = null, posun = 0, naj = Infinity;
export const teraz = () => Date.now() + posun; // čas servera, hodiny v mobile nemusia sedieť
export const ukazka = async () => demo ??= await (await import("./ukazka.js")).spusti();
/* vráti { status, ...odpoveď }; status 0 = bez spojenia */
export async function volaj(m, body = {}, x = {}) {
  const a = performance.now(); let r;
  if (UKAZKA) { const d = await ukazka(); r = await d.volaj(m, body, x); }
  else try {
    const L = window.LOCK || {}, c = new AbortController(), t = setTimeout(() => c.abort(), x.subor ? 90000 : 15000), h = { ...(x.token ? { authorization: `Bearer ${x.token}` } : {}) }; let b;
    if (x.subor) { b = new FormData(); b.set("json", JSON.stringify({ m, ...body })); b.set("subor", x.subor); if (x.nahlad) b.set("nahlad", x.nahlad); } else { b = JSON.stringify({ m, ...body }); h["content-type"] = "application/json"; }
    const q = await fetch(L.fn || `${L.url}/functions/v1/hostia`, { method: "POST", headers: h, body: b, signal: c.signal, cache: "no-store", referrerPolicy: "no-referrer" }); clearTimeout(t); r = { status: q.status, ...await q.json() };
  } catch (e) { return { status: 0, chyba: "siet" }; }
  const T = r.teraz ?? r.stav?.teraz ?? r.data?.stav?.teraz, d = performance.now() - a; if (T) { const p = T + d / 2 - Date.now(); if (UKAZKA || d < naj + 40 || Math.abs(p - posun) > 5000) { posun = p; naj = Math.min(naj, d); } } return r;
}
export const nastavPosun = p => { posun = p; };
export const chyba = r => ({ siet: "Nie je signál. Skús to o chvíľu.", limit: "Priveľa pokusov. Skús to o pár minút.", odkaz: "Tento odkaz neplatí. Skontroluj, či je celý.", relacia: "Otvor stránku znova cez svoj odkaz." }[r.chyba] || "Nepodarilo sa. Skús to ešte raz.");
/* opakovaný dopyt; ms() určuje rozostup, na skrytej stránke stojí */
export function opakuj(fn, ms) { let t = 0, zije = true, bezi = false; const krok = async () => { clearTimeout(t); if (!zije || bezi) return; if (!document.hidden) { bezi = true; try { await fn(); } catch (e) { console.error(e); } bezi = false; } if (zije) t = setTimeout(krok, ms()); }, hned = () => { if (!document.hidden) krok(); }; document.addEventListener("visibilitychange", hned); addEventListener("online", hned); krok(); return { hned: krok, stop() { zije = false; clearTimeout(t); document.removeEventListener("visibilitychange", hned); removeEventListener("online", hned); } }; }

/* ---------- čas po slovensky, vždy v čase svadby ---------- */
const TZ = "Europe/Bratislava", F = o => new Intl.DateTimeFormat("sk-SK", { timeZone: TZ, ...o }), hm = F({ hour: "numeric", minute: "2-digit" }), dm = F({ day: "numeric", month: "numeric" }), den = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ });
export const datumR = t => F({ day: "numeric", month: "numeric", year: "numeric" }).format(t);
export const hodina = t => hm.format(t), datum = t => dm.format(t), denIso = t => den.format(t);
export function kedy(t, now = teraz()) { const d = Math.round((Date.parse(denIso(t)) - Date.parse(denIso(now))) / 864e5); return `${d === 0 ? "dnes" : d === 1 ? "zajtra" : d === -1 ? "včera" : datum(t)} o ${hodina(t)}`; }
export const minuty = t => { const [h, m] = hodina(t).split(":").map(Number); return h * 60 + m; };
export function odpocet(ms) { const s = Math.max(0, Math.ceil(ms / 1000)), p = v => String(v).padStart(2, "0"), d = Math.floor(s / 86400); return `${d ? `${d} ${pl(d, "deň", "dni", "dní")} ` : ""}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; }
/* program okolo polnoci: časy pred 5:00 patria k predošlému dňu */
export const casProg = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m) return null; const v = m[1] * 60 + +m[2]; return v < 300 ? v + 1440 : v; };
export function programTeraz(P, svadba, now = teraz()) { const d = svadba ? Math.round((Date.parse(denIso(now)) - Date.parse(denIso(svadba))) / 864e5) : -9; let m = minuty(now); if (d === 1 && m < 300) m += 1440; else if (d !== 0) return { teraz: -1, dalej: d < 0 ? 0 : -1, v: null }; let i = -1; P.forEach((h, j) => { if (casProg(h.od) !== null && casProg(h.od) <= m) i = j; }); const k = i >= 0 && casProg(P[i].do), n = P.findIndex((h, j) => j > i && casProg(h.od) > m); return { teraz: k && k > casProg(P[i].od) && k <= m ? -1 : i, dalej: n, v: n >= 0 ? casProg(P[n].od) - m : null }; }

/* ---------- okienka a ikony ---------- */
let tt; export function toast(t, ms = 3400) { let e = $("#toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.setAttribute("role", "status"); e.popover = "manual"; document.body.append(e); } if (e.showPopover) { /* aj nad otvorenú fotku */ if (e.matches(":popover-open")) e.hidePopover(); e.showPopover(); } e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), ms); }
export function otazka({ title, text = "", ok = "Áno", zrus = "Zrušiť", danger }) { return new Promise(res => { const d = document.createElement("dialog"); d.className = "okno"; d.innerHTML = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}<div class="okno-b"><button class="btn" value="">${esc(zrus)}</button><button class="btn ${danger ? "danger" : "primary"}" value="1">${esc(ok)}</button></div>`; document.body.append(d); d.onclick = e => { const b = e.target.closest("button"); if (b) d.close(b.value); else if (e.target === d) d.close(""); }; d.onclose = () => { d.remove(); res(d.returnValue === "1"); }; d.showModal(); }); }
const I = { domov: '<path d="M4 11.5 12 4.5l8 7M6 10v9h12v-9"/>', vrecko: '<path d="M5 5h14v9.5a7 7 0 0 1-14 0z"/><path d="M5 9h14"/><path d="M9.5 5V2.8h5V5"/>', film: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M7.5 5v14M16.500 5v14M3.500 9.600h4M3.500 14.400h4M16.500 9.600h4M16.500 14.400h4"/>', posli: '<path d="M20.500 3.500 10 14M20.500 3.500l-6.700 17L10 14 3.500 10.200z"/>', miesto: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.6" r="2.4"/>', foto: '<path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.4" r="3.7"/>', odkaz: '<path d="M4 6.5h16v11H4z"/><path d="m4.4 7 7.6 6 7.6-6"/>', hra: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>', program: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.4 2"/>', mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', znova: '<path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3M4.5 18v-4.5H9"/>', otoc: '<path d="M7 7h10l-2.5-2.5M17 17H7l2.5 2.5M20 11v2M4 11v2"/>', zavri: '<path d="m6 6 12 12M18 6 6 18"/>', zamok: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>', kos: '<path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5"/>', stiahni: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14"/>', hraj: '<path d="M8 5.5v13l10.5-6.5z"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>', noty: '<path d="M9 18V6l10-2v12"/><circle cx="6.8" cy="18" r="2.2"/><circle cx="16.8" cy="16" r="2.2"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', vlna: '<path d="M3 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0"/>', sipka: '<path d="m9 5.5 6.5 6.5L9 18.5"/>', obrazok: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="m4 16.5 4.7-4.7 4 4 2.6-2.6 5 5"/><circle cx="15.8" cy="9.3" r="1.4"/>' };
export const ikona = k => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${I[k] || ""}</svg>`;
export const prstene = `<svg class="prstene" viewBox="0 0 64 40" aria-hidden="true"><circle cx="24" cy="20" r="14"/><circle cx="40" cy="20" r="14"/></svg>`;
export const mena = p => `${esc(p.a)}<span class="amp">&amp;</span>${esc(p.b)}`;
/* ---------- QR kód ---------- */
export async function qr(text) { const q = (await import("./qr.js")).default(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }
