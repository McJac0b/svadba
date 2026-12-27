/* Offline režim stránky pre hostí (len hostia.html). Po prvom otvorení má mobil uloženú stránku, písma aj 3D animáciu.
   Údaje hosťa drží stránka sama; fotky, album ani odpovede servera sa sem nikdy neukladajú. */
const CACHE = "svadba-hostia", FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, PAGE = new URL("hostia.html", self.location).href;
/* ukážka a stránky pre organizátorov do offline balíka hostí nepatria */
const potrebne = html => [...new Set([...html.matchAll(/"([^"\s]+\?v=\d+)"/g)].map(m => new URL(m[1], PAGE).href).filter(u => !/ukazka|lista|sprava|starejsi|stena|zip|riadok|jadro|autolayout|checks|planner|scanmath|film|mp4/.test(u)).concat([...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css[^"]+)"/g)].map(m => m[1].replace(/&amp;/g, "&"))))];
async function uloz(res) {
  const c = await caches.open(CACHE), html = await res.clone().text(), L = potrebne(html); const stav = await Promise.all(L.map(async u => { if (await c.match(u)) return true; try { const r = await fetch(u, FONT.test(u) ? { mode: "cors", credentials: "omit" } : {}); if (!r.ok) return false; await c.put(u, r.clone()); if (/googleapis/.test(u)) for (const m of (await r.text()).matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)) if (!await c.match(m[1])) { const f = await fetch(m[1], { mode: "cors", credentials: "omit" }); if (f.ok) await c.put(m[1], f); } return true; } catch (e) { return FONT.test(u); } }));
  if (stav.every(Boolean)) { await c.put(PAGE, res.clone()); for (const r of await c.keys()) if (/\?v=\d+$/.test(r.url) && !L.includes(r.url)) await c.delete(r); }
}
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(fetch(PAGE, { cache: "no-store" }).then(r => { if (r.ok) return uloz(r); })); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate" && u.origin === location.origin && u.pathname === new URL(PAGE).pathname) {
    /* slabý signál: na sieť čaká najviac 2,5 sekundy, potom sa použije uložená stránka */
    e.respondWith((async () => { const c = await caches.open(CACHE), stara = await c.match(PAGE), siet = fetch(e.request).then(r => { if (r.ok) e.waitUntil(uloz(r.clone())); return r; }); if (!stara) return siet; siet.catch(() => { }); return Promise.race([siet.catch(() => stara), new Promise(r => setTimeout(() => r(stara), 2500))]); })());
  } else if (u.origin === location.origin && /\?v=\d+$/.test(u.href) || FONT.test(u.href)) e.respondWith(caches.open(CACHE).then(async c => await c.match(e.request) || fetch(e.request)));
});
