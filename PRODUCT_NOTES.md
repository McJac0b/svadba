# Čo by potrebovala komerčná verzia

Len poznámky, nič z toho nie je naprogramované.

**Najväčšia neistota:** či páry a sály vôbec zvládnu urobiť použiteľný sken. Overil by som to na 3 až 5 skutočných sálach skôr, než sa začne stavať čokoľvek ďalšie.

## Nevyhnutné

- **Účty a oddelené svadby.** Dnes je jeden plánovač pre jeden pár so spoločným kódom. Treba používateľov, projekty, roly (pár, koordinátorka, sála, dekoratérka) a pozvánky.
- **Úložisko skenov na serveri.** Desiatky až stovky MB na sálu, nahrávanie po častiach, prístupové práva, mazanie po svadbe, náklady na prenos.
- **Spracovanie skenov.** Zmenšenie meshu, kompresia (Draco alebo Meshopt, KTX2), postupné načítanie splatu. Bez toho budú veľké skeny na telefóne padať.
- **Synchronizácia a súbeh úprav** (prvý krok je v `REPORT.md`).
- **Osobné údaje.** Mená hostí, alergie a deti sú citlivé: právny základ, zmluvy so spracovateľmi, lehoty mazania, export a výmaz na žiadosť.
- **Platby, faktúry, podpora, zálohy, sledovanie chýb.**

## Čo by predávalo

- **Knižnica sál:** sála sa naskenuje raz a používajú ju všetky páry. Platiť môže sála, lebo jej to pomáha predávať termíny.
- **Katalóg skutočného vybavenia** sály a požičovní (rozmery, počty, ceny) namiesto všeobecných modelov.
- **Zdieľaný odkaz iba na prezeranie** pre rodičov, dekoratérku a sálu, s komentármi.
- **Cenová ponuka zo zoznamu položiek** priamo dodávateľovi.
- Overené rozloženia od koordinátoriek ako šablóny.

## Riziká

- **Zodpovednosť za rozmery a predpisy.** Aplikácia nesmie tvrdiť, že rozloženie vyhovuje. Treba podmienky používania a overenie rozmerov sálou.
- **Práva k skenu a k vzhľadu priestoru:** súhlas prevádzkovateľa, prípadne architekta alebo majiteľa diel na stenách.
- **Závislosť od cudzej skenovacej appky:** formáty a podmienky sa môžu zmeniť. Preto má zostať aj ručné obkreslenie podľa rozmerov.
- **Rozdiely zariadení:** staršie telefóny, iOS Safari a jeho limity pamäte.

## Licencie

Použité knižnice (three.js, Spark) sú MIT, komerčné použitie je možné s ponechaním textu licencie. Modely sú vlastné. Pred predajom treba overiť podmienky výstupov zo skenovacej appky.
