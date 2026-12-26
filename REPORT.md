# Správa: 3D sála v plánovači

Vetva `claude/focused-heisenberg-uaxhzu`. Živá databáza ostala nedotknutá.

## Ako si to vyskúšať

V priečinku repozitára:

```bash
git fetch origin claude/focused-heisenberg-uaxhzu
```

```bash
git switch claude/focused-heisenberg-uaxhzu
```

```bash
python3 -m http.server 8000
```

1. **Ukážka s vymyslenými hosťami:** http://localhost:8000/sala.html?ukazka. Má vlastné úložisko, nič sa v nej nedá pokaziť.
2. **S vašimi stolmi:** otvorte http://localhost:8000/, odomknite kódom a kliknite na záložku **3D sála**. Pozor, plánovač sa pritom ako vždy pripojí na vašu živú databázu. Samotná 3D sála do nej nezapisuje.
3. **Import skenu bez skenu:** v ukážke **Sála → Ukážkový sken**. Je zámerne chybný: iná mierka, náklon, diery, zvlnená podlaha.

Prejdite si: pridať stôl, potiahnuť ho, zhora / 3D / prechádzka, Výzdoba a farby, večer a sviečky, porovnanie variantov, Kontrola, Výstupy → PDF.

## Čo funguje

Overené automaticky v Chromiu na vymyslených dátach:

- **Scény:** úvodná obrazovka, kde stačí nahrať alebo pretiahnuť súbor, viac scén vedľa seba, splat aj bez GLB.
- **Ponuka:** 7 tvarov stolov, 8 hotových zostáv, desiatky kusov vybavenia a výzdoby s náhľadmi a hľadaním, vlastné nápisy, 8 hotových štýlov, 12 paliet.
- **Úpravy:** skupiny, rozkopírovanie do radov a kruhu, výška nad zemou, farby jednotlivých predmetov, 10 podláh, 5 druhov stien, trámy, záhrada bez stien.
- **Sála:** sken GLB s vyrovnaním podlahy a mierkou z dvoch bodov, splat zarovnaný tromi a viac bodmi, ručné kreslenie stien, dverí, okien, stĺpov, pódia a baru, skrytie stropu, stien a zvyškov nábytku.
- **Rozloženie:** stoly z plánovača, úprava rozmerov a miest, vybavenie, prichytávanie, zarovnanie, viacnásobný výber, zámok, vzdialenosti, upozornenia, automatický návrh.
- **Výzdoba:** farby, šablóny, doplnky, šesť osvetlení s jasom, vlastný obrázok a GLB, varianty vedľa seba.
- **Hostia:** mená pri stoloch bez tých, čo neprídu, presné miesta, pravidlá kto s kým, prehľad neusadených.
- **Výstupy:** obrázky do 4K, video preletu, PDF v mierke, zoznam pre dekoratérku, CSV s kategóriami Rozpočtu.
- **Offline**, automatické ukladanie, späť a znova, export a import projektu, telefón.
- **Pôvodný plánovač:** HTML všetkých záložiek je zhodné s `main`, pribudol iba odkaz 3D sála. Prešli aj stoly, tlač a offline.

### Namerané

| Čo | Výsledok |
|---|---|
| Kocka 1 m po nastavení mierky | hrany do 1 cm z dát, do 2 cm pri klikaní v prehliadači |
| Zarovnanie splatu bodmi | priemerná odchýlka 5,3 cm na vymyslenom skene |
| 15 stolov, vyše 100 stoličiek a výzdoba | 116 kresliacich volaní, 561 tisíc trojuholníkov |
| Prestavba scény / kontrola kolízií | 4,4 ms / 0,6 ms |
| V pokoji | nekreslí sa nič |

## Čo nie je overené alebo má obmedzenia

- **Skutočný sken.** Nemal som žiadny. Je to najväčšia neznáma.
- **Plynulosť na skutočnej grafickej karte.** Testy bežali na softvérovom vykresľovaní, preto uvádzam počty volaní, nie snímky za sekundu.
- **Safari a iPhone.** Skúšané len v Chromiu, telefón iba ako emulácia. Nahrávanie videa závisí od prehliadača; v Safari môže vzniknúť MP4 alebo nemusí ísť vôbec.
- **Živé prihlásenie** kódom som zámerne neskúšal.
- **Rozloženie je len v jednom prehliadači.** Druhé zariadenie ho uvidí až po exporte a importe súboru.
- **Splat a predmety:** podlaha splatu môže miestami prekryť tanečný parket alebo nohy stolov. Na plánovanie prepnite na mesh.
- **Záves pri prednej stene** môže zakryť výhľad; otočte pohľad alebo použite pohľad zhora.
- **Kontrola uličiek a dverí je pomôcka**, neposudzuje požiarne ani iné predpisy.

- **Priestor z fotky:** rozpoznanie cez Claude je overené len s vymyslenými odpoveďami a fotkami vykreslenými z 3D. Ako presne odhadne skutočnú sálu, treba vyskúšať. Miestnosť je vždy obdĺžnik.

## Čo vyskúšať na skutočnom skene

1. Naskenujte sálu podľa `SKENOVANIE.md` a zapíšte kontrolné rozmery.
2. Nájde aplikácia podlahu sama? Ak nie, vyrovnajte ju tromi bodmi.
3. Sedí šírka dverí a dĺžka sály na pár centimetrov?
4. Je pohyb plynulý na vašom Macu? Ak nie, exportujte menší GLB.
5. Zostane sken po zatvorení a otvorení prehliadača?
6. Dá sa splat zarovnať na mesh tromi rohmi?

Ak niečo zlyhá, pošlite mi text chyby a veľkosť súboru. Sken do repozitára nedávajte.

## Návrh synchronizácie dvoch zariadení

Hotové sú body 1 až 4 a 6 (tlačidlo **Zdieľať** pri názve sály, `js/riadok.js` a `sala/js/spolocna.js`). Skeny (bod 5) sa neprenášajú.

1. **Rozloženie** (bežne desiatky kB, bez mien a bez skenov) uložiť do existujúcej tabuľky `planner` ako **nový riadok `id = 'sala'`**. Stav plánovača v riadku `main` sa tak nemení. Prístupové pravidlá sú rovnaké; treba overiť, či história a upozornenia nepočítajú len s riadkom `main`.
2. **Zápis s verziou:** `update … where id = 'sala' and version = N`, tak ako plánovač. Ak neprejde, načítať nový stav a zlúčiť.
3. **Zlučovanie po predmetoch** podľa `id`, k tomu spoločný základ z poslednej synchronizácie. Presun rôznych stolov sa spojí; pri tom istom stole platí neskoršia zmena a používateľ dostane správu.
4. **Doručenie** cez Realtime, ktorý už plánovač používa.
5. **Skeny** do súkromného úložiska Supabase, v rozložení len odkaz a kontrolný súčet. Najprv overiť limit veľkosti súboru a cenu; dovtedy stačí nahrať ten istý súbor na oboch zariadeniach.
6. **Prvé zapnutie** sa opýta, ktoré rozloženie je platné, a druhé odloží ako súbor.

## Testy

```bash
node --test sala/tests/logika.test.mjs
```

```bash
node sala/tests/e2e.cjs
```

Druhý príkaz potrebuje Playwright s Chromiom. Všetky cudzie adresy vrátane databázy blokuje. Rozhodnutia sú v `DECISIONS.md`, stav fáz v `PROGRESS.md`, zapojenie v `INTEGRATION.md`.
