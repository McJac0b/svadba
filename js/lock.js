/* Zámok plánovača – 8-miestny číselný kód.
   Kód overuje funkcia „unlock“ v Supabase (s obmedzením počtu pokusov) a pri správnom kóde vráti
   mená a prihlásenie do spoločnej databázy. Na webe (js/lock-config.js) je len adresa projektu
   a verejný kľúč; kód, heslo k databáze ani mená tu nie sú. */
(function () {
  "use strict";
  const LEN = 8;
  const REMEMBER_KEY = "svadba-odomknute";
  const AUTH_KEY = "svadba-sb-auth"; // prihlásenie supabase-js (rovnaký kľúč používa app.js)
  const cfg = window.LOCK || {};
  let resolveUnlock;
  const unlocked = new Promise(r => { resolveUnlock = r; });
  window.whenUnlocked = fn => unlocked.then(fn);

  // persist = false → prihlásenie platí len do zatvorenia prehliadača (sessionStorage)
  function finish(names, persist, session) {
    document.body.classList.remove("locked");
    const el = document.getElementById("lock"); if (el) el.remove();
    resolveUnlock({ nameA: names.nameA, nameB: names.nameB, sb: { url: cfg.url, key: cfg.key, persist, session } });
  }
  window.lockPlanner = function () {
    try { [localStorage, sessionStorage].forEach(s => { s.removeItem(REMEMBER_KEY); s.removeItem(AUTH_KEY); }); } catch (e) { }
    location.reload();
  };

  // Už odomknuté na tomto zariadení? (platí len pre aktuálny projekt v lock-config)
  try {
    const fromLocal = localStorage.getItem(REMEMBER_KEY), saved = fromLocal || sessionStorage.getItem(REMEMBER_KEY);
    if (saved) { const s = JSON.parse(saved); if (s && s.nameA && s.cfg === cfg.url) { finish(s, !!fromLocal); return; } }
  } catch (e) { }

  document.body.classList.add("locked");
  const box = document.createElement("div");
  box.id = "lock";
  box.innerHTML = `
    <div class="lock-card" role="dialog" aria-modal="true" aria-labelledby="lockTitle">
      <svg class="lock-rings" viewBox="0 0 64 40" aria-hidden="true"><circle cx="24" cy="20" r="14" fill="none" stroke="#c4577f" stroke-width="3"/><circle cx="40" cy="20" r="14" fill="none" stroke="#4f8fc0" stroke-width="3"/></svg>
      <h1 id="lockTitle">Svadobný plánovač</h1>
      <p class="lock-sub" id="lockMsg">Zadajte 8-miestny kód</p>
      <form class="pin-form" id="pinForm" novalidate>
        <input id="pinInput" class="pin-field" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" enterkeyhint="go" maxlength="${LEN}" placeholder="••••••••" aria-label="Kód" aria-describedby="lockMsg">
        <button class="btn primary pin-go" type="submit">Odomknúť</button>
      </form>
      <label class="remember"><input type="checkbox" id="remember" checked> Zapamätať si na tomto zariadení</label>
    </div>`;
  document.body.appendChild(box);

  const input = box.querySelector("#pinInput");
  const msg = box.querySelector("#lockMsg");
  let pin = "", busy = false;

  const fail = text => {
    msg.textContent = text;
    const card = box.querySelector(".lock-card"); card.classList.remove("shake"); void box.offsetWidth; card.classList.add("shake");
    pin = ""; input.value = ""; busy = false; input.focus();
  };
  async function check() {
    if (!cfg.url || !cfg.key) { msg.textContent = "Chýba nastavenie spoločnej databázy (js/lock-config.js)."; return; }
    busy = true; msg.textContent = "Overujem…";
    let res, body = {};
    try {
      res = await fetch(`${cfg.url}/functions/v1/unlock`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.key, Authorization: `Bearer ${cfg.key}` }, body: JSON.stringify({ pin }) });
      body = await res.json().catch(() => ({}));
    } catch (e) {
      return fail(navigator.onLine ? "Spoločná databáza neodpovedá. Skúste o chvíľu." : "Bez internetu sa dá odomknúť len zapamätané zariadenie.");
    }
    if (res.status === 401) return fail(body.left > 0 ? "Nesprávny kód, skúste znova." : "Nesprávny kód. Ďalší pokus o 15 minút.");
    if (res.status === 429) return fail(`Príliš veľa nesprávnych pokusov. Skúste o ${body.retryMin || 15} minút.`);
    if (!res.ok || !body.session) return fail("Odomknutie zlyhalo. Skúste o chvíľu.");
    const persist = box.querySelector("#remember").checked;
    try { (persist ? localStorage : sessionStorage).setItem(REMEMBER_KEY, JSON.stringify({ cfg: cfg.url, nameA: body.nameA, nameB: body.nameB })); } catch (e) { }
    finish(body, persist, body.session);
  }
  input.addEventListener("input", () => { if (busy) return; pin = input.value.replace(/\D/g, "").slice(0, LEN); input.value = pin; if (pin.length === LEN) check(); });
  box.querySelector("#pinForm").addEventListener("submit", e => {
    e.preventDefault(); if (busy) return;
    if (pin.length === LEN) check(); else { msg.textContent = `Kód má ${LEN} číslic.`; input.focus(); }
  });
  input.focus();
})();
