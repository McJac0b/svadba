/* „Čo povedali hostia“ na veľkej obrazovke. Hostia tipovali doma, v sále hádajú stoly nahlas a mobil nikto nepotrebuje.
   Posúva ju starejší z mobilu, klávesnica či prezentačný ovládač pri projektore, alebo beží sama. */
import { $, esc, pl, volaj, prstene, pokoj } from "./spolu.js";
const SAMO = { otazka: 40, tipy: 14, pravda: 12, koniec: 0 };
/* veta podľa toho, koľkí to vedeli */
export function komentar(v, spolu) { const p = spolu ? v / spolu : 0; return !spolu ? "Toto nikto netipoval, takže je to na vás." : !v ? "Nevedel to vôbec nikto." : `${v} z ${spolu} ${v === 1 ? "to vedel" : v < 5 ? "to vedeli" : "to vedelo"}. ${p >= 0.75 ? "Poznáte nás až príliš dobre." : p >= 0.5 ? "Väčšina to mala správne." : p >= 0.3 ? "Tu sa názory rozišli." : "Toto ste nečakali."}`; }
export function hadajStena(S, { w, sprav }) {
  let sig = "", faza = "", od = 0, posiela = false, H = null;
  async function posun(akcia) { if (posiela || !H?.n) return; posiela = true; const r = await volaj("hadaj", { w, akcia, faza: H.faza, i: H.i }); posiela = false; if (r.status === 200) sprav(r); }
  const klaves = e => { if (e.ctrlKey || e.metaKey || e.altKey || !H?.zapnute) return; const a = { ArrowRight: "dalej", PageDown: "dalej", " ": "dalej", Enter: "dalej", ArrowLeft: "spat", PageUp: "spat", s: "samo", S: "samo" }[e.key]; if (!a || e.target.closest?.("button, input")) return; e.preventDefault(); if (!e.repeat) posun(a); }; document.addEventListener("keydown", klaves);
  function kresli(h) {
    const k = `${h.faza}${h.i}`; if (k !== faza) { faza = k; od = Date.now(); } const s = JSON.stringify(h); if (s !== sig) {
      const nova = !$(".s-had", S) || $(".s-had", S).dataset.i !== String(h.i); sig = s;
      if (h.faza === "koniec") S.innerHTML = `<header>${prstene}<h1>Čo povedali hostia</h1><time></time></header><section class="s-znalci"><p>${h.znalci.length ? "Najlepšie nás poznajú" : "Ďakujeme všetkým, ktorí tipovali"}</p><ol class="${h.znalci.length > 3 ? "vela" : ""}">${h.znalci.map(z => `<li class="m${z.m}"><i>${z.m}</i><div><b>${esc(z.meno)}</b>${z.stol ? `<span>${esc(z.stol)}</span>` : ""}</div><strong>${z.b}<small> z ${h.n}</small></strong></li>`).join("")}</ol>${h.dalsi ? `<p>a rovnako dobre ešte ${h.dalsi} ${pl(h.dalsi, "hosť", "hostia", "hostí")}</p>` : ""}</section>${h.stoly.length ? `<footer class="s-stoly"><span>Stoly</span>${h.stoly.map((x, i) => `<div style="--w:${x.p}%"><i>${i + 1}</i><b>${esc(x.stol)}</b><em>${x.p} %</em></div>`).join("")}</footer>` : ""}`;
      else {
        const naj = Math.max(1, ...(h.p || []));
        if (nova) S.innerHTML = `<header>${prstene}<h1>Čo povedali hostia</h1><time>${h.i + 1} / ${h.n}</time></header><section class="s-had" data-i="${h.i}"><h2>${esc(h.q)}</h2><div>${h.a.map((a, i) => `<p class="q${i}"><u></u><i>${"ABCD"[i]}</i><b>${esc(a)}</b><em></em></p>`).join("")}</div></section><footer class="s-pod"><p aria-live="polite"></p><u class="s-cas" hidden></u></footer>`;
        const B = $(".s-had", S), pis = () => { B.className = `s-had ${h.faza}`; B.querySelectorAll("p").forEach((e, i) => { const p = h.p && h.spolu ? h.p[i] / h.spolu : 0; e.style.setProperty("--w", h.p ? `${h.p[i] / naj * 100}%` : "0%"); e.querySelector("em").textContent = h.p ? `${Math.round(p * 100)} %` : ""; e.classList.toggle("dobre", h.ok === i); e.classList.toggle("zle", h.ok !== undefined && h.ok !== i); }); }; nova && h.faza !== "otazka" && !pokoj() ? requestAnimationFrame(() => requestAnimationFrame(pis)) : pis();
        $(".s-pod p", S).textContent = h.faza === "otazka" ? "Poraďte sa pri stole a tipujte nahlas." : h.faza === "tipy" ? h.spolu ? `Takto tipovalo ${h.spolu} ${pl(h.spolu, "hosť", "hostia", "hostí")} doma. A ako to bolo naozaj?` : "Doma na toto nikto netipoval. A ako to bolo naozaj?" : komentar(h.p[h.ok], h.spolu);
      }
    }
    /* hra, ktorá beží sama: pásik ukazuje, koľko času zostáva */
    const c = $(".s-cas", S), t = SAMO[h.faza]; if (c) { c.hidden = !h.samo; c.style.transform = `scaleX(${Math.max(0, 1 - (Date.now() - od) / 1000 / t)})`; } if (h.samo && t && Date.now() - od > t * 1000) posun("dalej");
  }
  return { stav(h, zapnute) { H = { ...h, zapnute }; if (h.faza) { kresli(h); return true; } sig = ""; return false; }, konci() { document.removeEventListener("keydown", klaves); } };
}
