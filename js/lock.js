/* Zámok plánovača – 8-miestny číselný kód.
   Mená (a prípadne ďalšie údaje) sú v js/lock-config.js zašifrované AES-GCM kľúčom odvodeným z kódu (PBKDF2).
   Kód nie je nikde uložený – správny je ten, ktorým sa dá obsah rozšifrovať.
   Toto je ochrana pred zvedavcami a scrapermi, nie bankové zabezpečenie. */
(function () {
  "use strict";
  const LEN = 8;
  const REMEMBER_KEY = "svadba-odomknute";
  const ATTEMPTS_KEY = "svadba-pokusy";
  let resolveUnlock;
  const unlocked = new Promise(r => { resolveUnlock = r; });
  window.whenUnlocked = fn => unlocked.then(fn);

  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function decrypt(pin, cfg) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(cfg.salt), iterations: cfg.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(cfg.iv) }, key, b64(cfg.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  function finish(secret) {
    document.body.classList.remove("locked");
    const el = document.getElementById("lock"); if (el) el.remove();
    resolveUnlock(secret);
  }
  window.lockPlanner = function () {
    try { localStorage.removeItem(REMEMBER_KEY); sessionStorage.removeItem(REMEMBER_KEY); } catch (e) { }
    location.reload();
  };

  // Už odomknuté na tomto zariadení?
  try {
    const saved = localStorage.getItem(REMEMBER_KEY) || sessionStorage.getItem(REMEMBER_KEY);
    // zapamätané odomknutie platí len pre aktuálny lock-config (po jeho zmene treba kód zadať znova)
    if (saved) { const s = JSON.parse(saved); if (s && s.nameA && window.LOCK && s.cfg === window.LOCK.ct) { finish(s.secret); return; } }
  } catch (e) { }

  const cfg = window.LOCK;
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
      ${cfg && cfg.isDefault ? `<p class="lock-warn">Používa sa predvolený kód <b>12345678</b>. Pred zverejnením si nastavte vlastný (README → Zmena kódu).</p>` : ""}
    </div>`;
  document.body.appendChild(box);

  const input = box.querySelector("#pinInput");
  const msg = box.querySelector("#lockMsg");
  let pin = "", busy = false;

    const attempts = () => { try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{"n":0,"t":0}'); } catch (e) { return { n: 0, t: 0 }; } };
  const setAttempts = a => { try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(a)); } catch (e) { } };

  async function check() {
    const a = attempts();
    const wait = a.t - Date.now();
    if (wait > 0) { msg.textContent = `Príliš veľa pokusov. Skúste o ${Math.ceil(wait / 1000)} s.`; pin = ""; input.value = ""; return; }
    busy = true; msg.textContent = "Overujem…";
    try {
      if (!cfg || !window.crypto || !crypto.subtle) throw new Error("nocrypto");
      const secret = await decrypt(pin, cfg);
      setAttempts({ n: 0, t: 0 });
      const store = box.querySelector("#remember").checked ? localStorage : sessionStorage;
      try { store.setItem(REMEMBER_KEY, JSON.stringify({ nameA: secret.nameA, cfg: cfg.ct, secret })); } catch (e) { }
      finish(secret);
    } catch (e) {
      if (e && e.message === "nocrypto") { msg.textContent = "Tento prehliadač nepodporuje odomknutie. Otvorte stránku cez https."; busy = false; return; }
      const n = a.n + 1;
      setAttempts({ n, t: n >= 5 ? Date.now() + 30000 * Math.pow(2, n - 5) : 0 });
      msg.textContent = n >= 5 ? "Nesprávny kód. Ďalší pokus o chvíľu." : "Nesprávny kód, skúste znova.";
      box.querySelector(".lock-card").classList.remove("shake"); void box.offsetWidth; box.querySelector(".lock-card").classList.add("shake");
      pin = ""; input.value = ""; busy = false;
    }
  }
  input.addEventListener("input", () => { if (busy) return; pin = input.value.replace(/\D/g, "").slice(0, LEN); input.value = pin; if (pin.length === LEN) check(); });
  box.querySelector("#pinForm").addEventListener("submit", e => {
    e.preventDefault(); if (busy) return;
    if (pin.length === LEN) check(); else { msg.textContent = `Kód má ${LEN} číslic.`; input.focus(); }
  });
  input.focus();
})();
