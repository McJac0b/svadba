# 3D sála do svadobného plánovača: zadanie pre Claude Code

Do existujúceho plánovača v repozitári `McJac0b/svadba` pridaj 3D časť: nahrám do nej sken sály z iPhonu a naplánujem stoly, výzdobu a rozsadenie (približne 100 hostí). Neskôr sa z nej môže stať komerčný produkt, preto ju drž oddelenú od zvyšku.

Pracuj samostatne, nikto nie je pri počítači. Nezačínaj novú aplikáciu.

## Čo už existuje

- Statický web bez knižníc a bez buildu: `index.html`, `js/app.js` (logika a stav `S`), `js/data.js`, `css/style.css`, `sw.js` (offline).
- Vetva `main` sa podľa README nasadzuje na GitHub Pages. **Zmena v `main` teda znamená zmenu živého webu.**
- Stoly sú v `S.seatTables` ako `{ id, name, seats }`. Hostia sú v `S.guests[].people[]` a miesto majú v `p.seat` (id stola).
- Už fungujú: hostia, rozsadenie k stolom, rozpočet, ponuky, tlač zasadacieho poriadku a menovky. Nerob ich znova.
- Stav sa synchronizuje do živej Supabase databázy. Adresa je v `js/lock-config.js`.

Pred prácou si to over v kóde. Ak sa niečo líši, platí kód.

## Ako 3D časť zapojiť

- Samostatná stránka `sala.html` s vlastným priečinkom `sala/` a odkazom zo záložky Stoly. `js/app.js` meň čo najmenej.
- Bez buildu: ES moduly a knižnice s pevnou verziou uložené v repozitári, aj s licenciami. Hlavná stránka ich nesmie načítavať.
- Stoly a hostí čítaj z existujúceho stavu a prepájaj cez ich `id`. Nevytváraj druhý zoznam hostí.
- Polohy, rozmery a výzdobu ulož oddelene do vlastného kľúča v prehliadači, skeny do IndexedDB. Spoločný stav `S` ani databázu dnes nemeň. Návrh synchronizácie medzi dvomi zariadeniami len opíš v `REPORT.md`.
- Prevezmi farby, písma a štýl z `css/style.css`.
- Ak meníš súbory s `?v=N` alebo `sw.js`, zachovaj ich spôsob verzovania a offline režim.

## Ako vznikne sken

Vlastnú skenovaciu appku teraz **nerob**. Sálu naskenujem v hotovej appke (Scaniverse) a z Macu nahrám:

- **GLB**: mesh, z ktorého sa berú rozmery, podlaha a kolízie
- **SPZ alebo PLY**: Gaussian splat, voliteľný fotorealistický vzhľad

Skutočný sken ešte nemám. Vytvor preto ukážkovú sálu a testovacie súbory napodobňujúce chyby skenu: diery v stenách, zlé natočenie, posunutý stred, nerovnú podlahu a zvyšky nábytku.

## Pravidlá

- Pracuj iba vo vetve `feature/3d-sala`, alebo vo vetve, ktorú ti pridelí prostredie. Túto vetvu priebežne pushuj, aby sa práca nestratila. **Nikdy nepushuj ani nemerguj do `main`.**
- **Nepripájaj sa na živú Supabase.** Pri testoch blokuj všetky požiadavky na jej adresu a používaj vymyslený stav v `localStorage`. `js/lock-config.js` nemeň.
- Repozitár je verejný. Nikdy doň necommituj skutočné skeny, mená hostí, kontakty, ceny, zálohy ani kľúče. Ukážkové dáta si vymysli.
- Skeny zostávajú v prehliadači používateľa. Žiadne platené služby ani nový server.
- Interné jednotky sú metre. Rozmery z meshu majú prednosť pred vzhľadom zo splatu.
- 3D modely nábytku a výzdoby vytvor vlastným kódom. Cudzie použi len s licenciou povoľujúcou komerčné použitie a zapíš ich do `LICENSES.md`.
- Commitni po každej dokončenej časti. Nemaž existujúce funkcie ani dáta.
- Púšťaj naraz najviac jeden prehliadač a jeden server.
- Rozhodnutia píš do `DECISIONS.md`, stav do `PROGRESS.md`.
- Po 3 neúspešných pokusoch problém zapíš a pokračuj ďalej. Nekonči po jednej fáze.

Odporúčaný základ: čisté ES moduly, Three.js a Spark (`@sparkjsdev/spark`) na splaty. Najprv over v aktuálnej dokumentácii, že ich verzie spolu fungujú.

## Fáza 1: Malá funkčná verzia (v0.1)

- [ ] `INTEGRATION.md`: stručne, ako súčasná appka funguje a kam sa 3D časť napojí
- [ ] ukážková sála a import vlastného GLB
- [ ] nastavenie podlahy a mierky: označím dva body a zadám skutočnú vzdialenosť
- [ ] načítanie existujúcich stolov zo `S.seatTables` a ich rozmiestnenie v sále
- [ ] okrúhly a obdĺžnikový stôl so stoličkami; pridať, posunúť, otočiť, kopírovať, zmazať
- [ ] pohľad zhora a voľný 3D pohľad
- [ ] krok späť a dopredu, automatické uloženie, export a import projektu do súboru

Over ju v prehliadači, commitni a až potom pokračuj.

## Fáza 2: Spoľahlivý import skenu

- [ ] sprievodca: nahrať, vyrovnať podlahu, nastaviť mierku, orezať, uložiť
- [ ] import splatu a jeho zarovnanie s meshom pomocou aspoň 3 zhodných bodov
- [ ] prepínanie: mesh, splat, zjednodušená miestnosť
- [ ] ručné obkreslenie stien, dverí, okien, stĺpov, pódia a baru, keď je sken neúplný
- [ ] skryť strop alebo prednú stenu, aby bolo vidno dnu
- [ ] skryť zvyšky nábytku zo skenu pomocou orezového boxu
- [ ] zrozumiteľné chyby pri poškodenom alebo priveľkom súbore

## Fáza 3: Stoly a priestor

- [ ] nastaviteľné rozmery stolov a počet miest
- [ ] hlavný stôl, bufet, bar, candy bar, tanečný parket, DJ alebo kapela, fotokútik
- [ ] prichytávanie, zarovnanie, výber viacerých predmetov, zamknutie
- [ ] upozornenie na prekrytie, zatarasené dvere a úzke uličky; minimálna šírka je nastaviteľná
- [ ] zobrazenie vzdialeností medzi predmetmi
- [ ] automatický návrh rozloženia podľa počtu hostí; vždy sa dá ručne upraviť

Aplikácia nesmie tvrdiť, že rozloženie spĺňa požiarne alebo iné predpisy.

## Fáza 4: Výzdoba

- [ ] obrusy, behúne, obliečky stoličiek, taniere, poháre, obrúsky
- [ ] kvety, vázy, sviečky, slavobrána, balóny, svetelné reťaze, závesy, menovky
- [ ] farebná paleta svadby, ktorá sa dá použiť na všetko naraz
- [ ] uložiť hotový stôl ako šablónu a použiť ho na všetky stoly
- [ ] osvetlenie: deň, večer, sviečky, farebné party svetlá
- [ ] vloženie vlastného obrázka (logo, plagát, zasadací poriadok) a vlastného GLB modelu
- [ ] varianty výzdoby a ich porovnanie vedľa seba

## Fáza 5: Hostia v 3D

- [ ] mená existujúcich hostí pri ich stole; tých, čo neprídu, nezobrazuj ako usadených
- [ ] presné miesto pri stole uložené oddelene, existujúce `p.seat` nemeň
- [ ] kto má a nemá sedieť pri sebe, upozornenie na porušenie
- [ ] prehľad neusadených hostí s odkazom na existujúcu záložku Stoly

## Fáza 6: Výstupy

- [ ] prechádzka sálou z výšky očí
- [ ] obrázky vo vysokom rozlíšení a krátke video preletu
- [ ] PDF pôdorysu s rozmermi pre sálu
- [ ] zoznam položiek a počtov pre dekoratérku: stoly, stoličky, obrusy, kvety
- [ ] export zoznamu do CSV, aby sa dal porovnať s existujúcim Rozpočtom

## Fáza 7: Kvalita

- [ ] testy importu, mierky, ukladania, kolízií a usadenia hostí
- [ ] testy hlavných tokov v prehliadači
- [ ] kontrola, že pôvodný plánovač funguje rovnako ako predtým: hostia, stoly, tlač, offline
- [ ] plynulosť s 15 stolmi, 100 stoličkami a výzdobou; opakované predmety vykresľuj cez instancing
- [ ] screenshoty všetkých obrazoviek; pozri si ich a oprav, čo vyzerá zle
- [ ] ovládanie na notebooku a prezeranie na mobile
- [ ] over presnosť: predmet známej veľkosti musí mať po importe správny rozmer

Rozhranie je v slovenčine, elegantné a pokojné. 3D scéna zaberá väčšinu plochy a pridanie stola musí byť zrejmé bez návodu.

## Fáza 8: Odovzdanie

- [ ] doplnená časť v `README.md`: ako 3D sálu spustiť a používať
- [ ] `SKENOVANIE.md`: jednostranový postup do sály vrátane kontrolných rozmerov
- [ ] `REPORT.md`: ako si vetvu ráno vyskúšať, čo funguje, čo nie a čo treba vyskúšať na skutočnom skene
- [ ] `PRODUCT_NOTES.md`: čo by komerčná verzia potrebovala navyše; nič z toho teraz neprogramuj
