/* Stránka pre hostí: potvrdenie účasti cez osobný odkaz (…/odpoved.html#k=KĽÚČ).
   Hovorí len s funkciou „rsvp“ v Supabase; hosť vidí a mení iba svoju pozvánku. */
(function () {
  "use strict";
  const MENU = [["standard", "Štandardné"], ["vegetarian", "Vegetariánske"], ["vegan", "Vegánske"], ["bezlepok", "Bezlepkové"], ["detske", "Detské"], ["ine", "Iné (napíšte do alergií)"]];
  const DRINKS = [["pivo", "Pivo"], ["vino_b", "Biele víno"], ["vino_c", "Červené víno"], ["sekt", "Prosecco / sekt"], ["tvrdy", "Tvrdý alkohol"], ["nepije", "Nepije"]];
  const WD = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"];
  const cfg = window.LOCK || {};
  const box = document.getElementById("rs");
  const token = (new URLSearchParams(location.hash.slice(1)).get("k") || "").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtD = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${+m[3]}. ${+m[2]}. ${m[1]}` : ""; };
  const wd = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? WD[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ""; };
  let inv = null;
  window.addEventListener("hashchange", () => location.reload()); // iný odkaz v tej istej karte

  async function call(body) {
    const res = await fetch(`${cfg.url}/functions/v1/rsvp`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.key, Authorization: `Bearer ${cfg.key}` }, body: JSON.stringify({ token, ...body }) });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  function head() {
    const c = inv.couple || {};
    const eve = !!c.evening; // večerný hosť: bez obradu a večere
    const when = c.date ? `${wd(c.date)} ${fmtD(c.date)}${!eve && c.time ? ` o ${esc(c.time)}` : ""}` : "";
    return `<header class="rs-head"><svg viewBox="0 0 64 40" aria-hidden="true"><circle cx="24" cy="20" r="14" fill="none" stroke="#c4577f" stroke-width="3"/><circle cx="40" cy="20" r="14" fill="none" stroke="#4f8fc0" stroke-width="3"/></svg>
      <h1>${esc(c.nameA || "")}<span class="amp">&amp;</span>${esc(c.nameB || "")}</h1>
      ${when ? `<p><b>${when}</b></p>` : ""}${eve ? `<p>Pozývame vás na večernú zábavu${c.eveningFrom ? ` od <b>${esc(c.eveningFrom)}</b>` : ""}</p>${c.venue ? `<p>Miesto: ${esc(c.venue)}</p>` : ""}`
        : `${c.ceremony ? `<p>Obrad: ${esc(c.ceremony)}</p>` : ""}${c.venue ? `<p>Hostina: ${esc(c.venue)}</p>` : ""}`}</header>`;
  }
  const hostia = () => `hostia.html#k=${encodeURIComponent(token)}`; // úlohy na doma, v deň svadby fotoaparát, potom album pre hosťa s týmto odkazom
  function message(title, text) { box.innerHTML = `${inv ? head() : ""}<div class="card rs-msg"><h2>${title}</h2><p>${text}</p></div>`; if (inv) pozvi(); }
  const pozvi = () => maHostia().then(ok => { const c = box.querySelector(".rs-msg"); if (ok && c && !c.querySelector(".rs-dalej")) c.insertAdjacentHTML("beforeend", `<p class="rs-dalej">Máme pre vás ešte pár drobností na doma, aby na svadbe mohli mobily ostať vo vrecku.</p><p><a class="btn primary" href="${hostia()}">Pozrieť</a></p>`); });
  /* stránka pre hostí sa ponúkne, len keď je jej server už zapnutý */
  const maHostia = async () => { try { return (await fetch(cfg.fn || `${cfg.url}/functions/v1/hostia`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ m: "pozvanka", k: token }) })).ok; } catch (e) { return false; } };

  function form(prev) {
    const a = prev || {}, byId = id => (a.people || []).find(p => p.id === id) || {};
    const person = p => {
      const x = byId(p.id), n = `p_${esc(p.id)}`;
      return `<section class="card rs-card" data-p="${esc(p.id)}"><h2>${esc(p.name)}</h2>
        <div class="rs-yn" role="radiogroup" aria-label="Príde ${esc(p.name)}?">
          <label><input type="radio" name="${n}" value="pride" ${x.rsvp === "pride" ? "checked" : ""}><span>Príde</span></label>
          <label><input type="radio" name="${n}" value="nepride" ${x.rsvp === "nepride" ? "checked" : ""}><span>Nepríde</span></label></div>
        <div class="rs-more" ${x.rsvp === "pride" ? "" : "hidden"}>
          ${(inv.couple || {}).evening ? "" : `<label class="f">Menu<select class="input" data-k="menu">${MENU.map(([k, l]) => `<option value="${k}" ${(x.menu || (p.kid ? "detske" : "standard")) === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>`}
          <label class="f">Alergie alebo diéta<input class="input" data-k="allergies" value="${esc(x.allergies)}" placeholder="napr. laktóza, orechy" maxlength="300"></label>
          ${p.kid ? "" : `<div class="f"><span style="font-size:14px;font-weight:600;color:var(--muted)">Čo rád/a pije</span><div class="rs-drinks">${DRINKS.map(([k, l]) => `<label><input type="checkbox" data-drink="${k}" ${(x.drinks || []).includes(k) ? "checked" : ""}>${l}</label>`).join("")}</div></div>`}
        </div></section>`;
    };
    box.innerHTML = `${head()}
      <p class="rs-intro">Pozvánka pre <b>${esc(inv.title)}</b>.<br>${inv.deadline ? `Potvrďte nám, prosím, účasť do <b>${fmtD(inv.deadline)}</b>.` : "Potvrďte nám, prosím, účasť."}</p>
      <form id="rsForm" novalidate>${inv.people.map(person).join("")}
        <section class="card rs-card"><h2>Pre všetkých</h2><div class="rs-more">
          <label class="rs-row"><input type="checkbox" id="lodging" ${a.lodging ? "checked" : ""}> Potrebujeme ubytovanie</label>
          <label class="f" id="nightsF" ${a.lodging ? "" : "hidden"}>Počet nocí<select class="input" id="nights">${[1, 2, 3].map(n => `<option value="${n}" ${(a.nights || 1) === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
          <label class="rs-row"><input type="checkbox" id="transport" ${a.transport ? "checked" : ""}> Potrebujeme odvoz</label>
          <label class="f">Odkaz pre nás (nepovinné)<textarea class="input" id="note" rows="3" maxlength="1000" placeholder="pieseň, na ktorú si zatancujete, otázka…">${esc(a.note)}</textarea></label>
        </div></section>
        <button class="btn primary rs-send" type="submit">${prev ? "Uložiť zmenu" : "Odoslať odpoveď"}</button>
        <p class="rs-err" id="rsErr" role="alert"></p></form>
      <p class="rs-foot">Odpoveď môžete zmeniť cez tento istý odkaz${inv.deadline ? ` do ${fmtD(inv.deadline)}` : ""}.</p>`;
    const f = document.getElementById("rsForm");
    f.addEventListener("change", e => {
      const t = e.target;
      document.getElementById("rsErr").textContent = "";
      if (t.type === "radio") t.closest("[data-p]").querySelector(".rs-more").hidden = t.value !== "pride";
      if (t.id === "lodging") document.getElementById("nightsF").hidden = !t.checked;
      if (t.dataset.drink === "nepije" && t.checked) t.closest(".rs-drinks").querySelectorAll("[data-drink]").forEach(c => { if (c !== t) c.checked = false; });
      else if (t.dataset.drink && t.checked) { const n = t.closest(".rs-drinks").querySelector('[data-drink="nepije"]'); if (n) n.checked = false; }
    });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const err = document.getElementById("rsErr");
      const people = [...f.querySelectorAll("[data-p]")].map(s => ({
        id: s.dataset.p, rsvp: (s.querySelector("input[type=radio]:checked") || {}).value || "",
        menu: (s.querySelector('[data-k="menu"]') || {}).value || "", allergies: s.querySelector('[data-k="allergies"]').value,
        drinks: [...s.querySelectorAll("[data-drink]:checked")].map(c => c.dataset.drink)
      }));
      const missing = people.find(p => !p.rsvp);
      if (missing) { err.textContent = `Vyberte, prosím, či príde: ${inv.people.find(p => p.id === missing.id).name}.`; return; }
      const answers = { people, lodging: document.getElementById("lodging").checked, nights: Number(document.getElementById("nights").value), transport: document.getElementById("transport").checked, note: document.getElementById("note").value };
      const btn = f.querySelector(".rs-send"); btn.disabled = true; err.textContent = "";
      try {
        const r = await call({ mode: "save", answers });
        if (r.status === 403) { message("Termín na odpovede uplynul", "Ak sa niečo zmenilo, ozvite sa nám, prosím, priamo."); return; }
        if (!r.body.ok) throw new Error("save");
        const yes = people.filter(p => p.rsvp === "pride").length;
        box.innerHTML = `${head()}<div class="card rs-msg"><h2>${yes ? "Ďakujeme, tešíme sa na vás!" : "Ďakujeme za odpoveď"}</h2>
          <p>${yes ? `Zapísali sme ${yes} ${yes === 1 ? "osobu" : yes < 5 ? "osoby" : "osôb"}.` : "Bude nám ľúto, že neprídete."}</p>
          <p class="muted small">Odpoveď môžete zmeniť cez tento istý odkaz${inv.deadline ? ` do ${fmtD(inv.deadline)}` : ""}.</p>
          <button class="btn" type="button" id="again">Zmeniť odpoveď</button></div>`;
        document.getElementById("again").onclick = () => form(answers); if (yes) pozvi();
      } catch (x) { err.textContent = "Odoslanie sa nepodarilo. Skontrolujte pripojenie na internet a skúste znova."; btn.disabled = false; }
    });
  }

  (async () => {
    if (!token || !cfg.url) { message("Odkaz nie je úplný", "Otvorte, prosím, odkaz alebo QR kód z pozvánky ešte raz."); return; }
    try {
      const r = await call({ mode: "get" });
      if (r.status === 404) { message("Odkaz nie je platný", "Skontrolujte, prosím, či ste odkaz skopírovali celý, alebo naskenujte QR kód z pozvánky."); return; }
      if (!r.body.people) throw new Error("get");
      inv = r.body;
      document.title = `Potvrdenie účasti · ${(inv.couple || {}).nameA || ""} & ${(inv.couple || {}).nameB || ""}`;
      const den = inv.couple?.date, dnes = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(new Date());
      if (den && dnes >= den && await maHostia()) { location.replace(hostia()); return; } // v deň svadby a po nej rovno k fotoaparátu a albumu
      if (!inv.open) { message("Termín na odpovede uplynul", `Odpovedať sa dalo do ${fmtD(inv.deadline)}. Ak sa niečo zmenilo, ozvite sa nám, prosím, priamo.`); return; }
      form(inv.answers);
    } catch (e) { message("Pozvánku sa nepodarilo načítať", "Skontrolujte pripojenie na internet a skúste stránku obnoviť."); }
  })();
})();
