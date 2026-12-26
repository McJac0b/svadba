# Ako je 3D sála zapojená do plánovača

3D sála je samostatná stránka `sala.html` s vlastným priečinkom `sala/`. Hlavný plánovač o nej vie len toľko, že na záložke **Stoly** má odkaz.

## Čo sa zmenilo v pôvodných súboroch

| Súbor | Zmena |
|---|---|
| `js/app.js` | jeden odkaz `3D sála` v hlavičke Zasadacieho poriadku |
| `index.html` | verzie súborov `?v=35` → `?v=36` |
| `sw.js` | pozná druhú stránku `sala.html`; pri mazaní starých verzií berie do úvahy súbory oboch stránok |

`js/lock-config.js`, `js/lock.js`, `js/data.js`, `js/plan.js`, `css/style.css`, `odpoved.html` a priečinok `supabase/` sú bez zmeny. Databáza sa nemení.

## Čo 3D sála číta

Len z `localStorage` tohto prehliadača a len na čítanie (`sala/js/planner.js`):

- `svadba-planovac-v1`: `seatTables[{id, name, seats}]` a `guests[].people[]` (meno, `seat`, `rsvp`, dieťa).
- `svadba-odomknute`: či je zariadenie odomknuté. Zamknuté zariadenie mená ani stoly neukáže.

Odpoveď hosťa sa počíta rovnako ako v `js/app.js`: `osoba.rsvp || pozvánka.rsvp || "neodoslane"`. Kto má `nepride`, v 3D sále nie je.

Prepojenie ide výhradne cez `id`. Stôl v sále má `ref = seatTables[].id`, hosť má kľúč `idPozvánky:idOsoby`. Druhý zoznam hostí neexistuje. Keď sa v inej karte zmení plánovač, sála sa prekreslí (udalosť `storage` a návrat do okna).

## Čo 3D sála zapisuje

| Kde | Kľúč | Obsah |
|---|---|---|
| `localStorage` | `svadba-sala-v1` | miestnosť, predmety, výzdoba, poradie miest (len id), pravidlá, nastavenia |
| IndexedDB | `svadba-sala` | skeny GLB, splaty, vlastné obrázky a modely |
| oboje | `svadba-sala-ukazka-v1`, `svadba-sala-ukazka` | to isté pre ukážku `sala.html?ukazka` |

Do `svadba-planovac-v1` nezapisuje nikdy. Do Supabase zapíše jedinú scénu, ktorú označíte tlačidlom **Zdieľať**, a to do riadku `id = 'sala'` tabuľky `planner`. Riadok `main` nemení. Knižnicu Supabase načíta až na odomknutom zariadení.

Presné miesto pri stole je iba v `svadba-sala-v1` (`seating`). `p.seat` (ku ktorému stolu hosť patrí) sa mení len v plánovači.

## Súbory

```
sala.html                  stránka, import mapa a zoznam súborov s verziou
sala/sala.css              rozloženie; farby, písma a tlačidlá sú z css/style.css
sala/js/                   ES moduly, bez buildu
  geom, scanmath, catalog, project, planner, seating, checks, autolayout, lists   čistá logika (dá sa testovať v Node)
  models, labels, room3d, scan3d, view, assets                                    three.js
  app, panels, scanflow, outputs, dom, idb                                        ovládanie a rozhranie
sala/vendor/               three.js a Spark, presné verzie, licencie v LICENSES.md
sala/ukazka/               vymyslený sken na vyskúšanie
sala/tests/                testy
tools/sala-verzia.mjs      prepíše zoznam verzií v sala.html
```

## Verzie a offline

- Hlavná stránka: pri zmene jej súborov zvýšte `?v=N` v `index.html` ako doteraz. Rovnaké číslo má mať `css/style.css` aj v `sala.html` (stráži test).
- 3D sála: po každej zmene v `sala/` spustite `node tools/sala-verzia.mjs`. Zvýši číslo vo všetkých odkazoch.
- Service worker uloží súbory 3D sály až po jej prvom otvorení. Kto ju nepoužíva, nič navyše nesťahuje. Knižnica na splaty (2,8 MB) sa stiahne až pri prvom splate; kým ho raz neotvoríte s internetom, offline ho neuvidíte.
