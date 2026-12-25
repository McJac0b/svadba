/* Offline režim plánovača.
   - Stránka (index.html): najprv sieť, bez internetu posledná uložená verzia → nové verzie sa načítajú hneď, keď je internet.
   - 3D sála (sala.html): rovnako, ale jej súbory sa uložia až po prvom otvorení, aby nezdržovali plánovač.
   - Súbory s ?v=N a knižnice z CDN: z vyrovnávacej pamäte (verzia je v adrese, takže nikdy nie sú staré).
   - Spoločná databáza (Supabase) sa neukladá: dáta má aplikácia v localStorage a po pripojení ich zosynchronizuje. */
const CACHE = "svadba-offline";
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const STATIC = ["./", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"];

// adresy súborov, na ktoré odkazuje stránka (css/js s ?v=N a knižnica z CDN)
const assetsOf = html => [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])
  .filter(u => /\?v=\d+$/.test(u) || CDN.test(u))
  .map(u => new URL(u, self.registration.scope).href);

// všetky adresy s ?v=N kdekoľvek v stránke, aj tie z import mapy, ktoré sa načítajú až podľa potreby
const versionedOf = html => [...html.matchAll(/"([^"\s]+\?v=\d+)"/g)].map(m => new URL(m[1], self.registration.scope).href);
const PAGES = ["./", "sala.html"];
const pageUrl = p => new URL(p, self.registration.scope).href;

// uloží stránku a jej súbory; staré verzie súborov (iné ?v=N), ktoré nepotrebuje žiadna uložená stránka, zmaže
async function storePage(res, page = "./") {
  const cache = await caches.open(CACHE);
  const html = await res.clone().text();
  await cache.put(pageUrl(page), res.clone());
  const want = assetsOf(html);
  await Promise.all(want.map(async u => {
    if (await cache.match(u)) return;
    try { const r = await fetch(u, CDN.test(u) ? { mode: "cors", credentials: "omit" } : {}); if (r.ok) await cache.put(u, r); } catch (e) { }
  }));
  const versioned = new Set(versionedOf(html));
  for (const p of PAGES) if (p !== page) { const other = await cache.match(pageUrl(p)); if (other) versionedOf(await other.text()).forEach(u => versioned.add(u)); }
  for (const req of await cache.keys()) if (/\?v=\d+$/.test(req.url) && !versioned.has(req.url)) await cache.delete(req);
}

self.addEventListener("install", ev => {
  ev.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(STATIC.slice(1).map(u => cache.add(u).catch(() => { })));
    const res = await fetch("./", { cache: "no-store" });
    if (res.ok) await storePage(res);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", ev => ev.waitUntil(self.clients.claim()));

self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // iné stránky (napr. odpoved.html pre hostí) idú priamo do siete, aby sa neuložili namiesto plánovača
  const scope = new URL(self.registration.scope);
  const isApp = url.origin === location.origin && (url.pathname === scope.pathname || url.pathname === scope.pathname + "index.html");
  const isSala = url.origin === location.origin && url.pathname === scope.pathname + "sala.html";
  if (req.mode === "navigate" && url.origin === location.origin && !isApp && !isSala) return;
  if (req.mode === "navigate" && (isApp || isSala)) {
    const page = isSala ? "sala.html" : "./";
    ev.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: "no-store" });
        if (res.ok) ev.waitUntil(storePage(res.clone(), page));
        return res;
      } catch (e) {
        return (await caches.match(pageUrl(page))) || Response.error();
      }
    })());
    return;
  }

  const own = url.origin === location.origin;
  if ((own && /^\?v=\d+$/.test(url.search)) || CDN.test(req.url)) {
    // verzia v adrese → stačí pamäť
    ev.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") { const c = await caches.open(CACHE); ev.waitUntil(c.put(req, res.clone())); }
      return res;
    })());
  } else if (own) {
    // ikony, manifest a pod.: najprv sieť, bez internetu pamäť
    ev.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) { const c = await caches.open(CACHE); ev.waitUntil(c.put(req, res.clone())); }
        return res;
      } catch (e) {
        return (await caches.match(req)) || Response.error();
      }
    })());
  }
  // všetko ostatné (Supabase, …) ide priamo do siete
});

// ---------- upozornenia (funkcia „notify“ v Supabase) ----------
self.addEventListener("push", ev => {
  let m = {};
  try { m = ev.data ? ev.data.json() : {}; } catch (e) { m = { body: ev.data ? ev.data.text() : "" }; }
  ev.waitUntil(self.registration.showNotification(m.title || "Svadobný plánovač", {
    body: m.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: m.tag || undefined, lang: "sk", data: { url: m.url || "./" }
  }));
});
self.addEventListener("notificationclick", ev => {
  ev.notification.close();
  const url = new URL((ev.notification.data && ev.notification.data.url) || "./", self.registration.scope).href;
  ev.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) if (w.url.startsWith(self.registration.scope)) { await w.focus(); if ("navigate" in w) await w.navigate(url).catch(() => { }); return; }
    await self.clients.openWindow(url);
  })());
});
