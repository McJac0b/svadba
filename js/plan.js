/* Týždenný plán príprav (od 30. 11. 2026, svadba v septembri 2027, 1. 2. – 30. 6. 2027 v zahraničí).
   w = pondelok týždňa (termín úlohy je nedeľa toho týždňa), t = názov úlohy.
   Úloha bez `id` je zo šablóny (js/data.js) a dostane len termín. Úloha s `id` je nová:
   s = sekcia, o = kto (A ženích, B nevesta, AB spolu), n = poznámka.
   Úlohy z posledného mesiaca, týždňa, dňa D a po svadbe tu nie sú: termín majú podľa dátumu svadby. */
window.WEEKLY_PLAN = {
  version: 1,
  items: [
    // ---- doma: december ----
    { w: "2026-11-30", t: "Dohodnúť si predstavu svadby: veľkosť, štýl, ročné obdobie" },
    { w: "2026-11-30", t: "Stanoviť celkový rozpočet" },
    { w: "2026-11-30", t: "Predbežný zoznam hostí", n: "Stačí približný počet, podľa neho vyberáte sálu." },
    { w: "2026-11-30", t: "Rozhodnúť: cirkevný alebo civilný obrad" },
    { w: "2026-11-30", id: "wp-soboty", t: "Vypísať septembrové soboty, ktoré vám vyhovujú", s: "s-zaklad", o: "AB", n: "Aspoň 3 termíny, aby bolo z čoho vyberať podľa sály a obradu." },
    { w: "2026-11-30", id: "wp-dopyt-saly", t: "Poslať dopyt 5–8 sálam na voľné septembrové termíny", s: "s-sala", o: "AB", n: "Pýtajte sa aj na cenu menu na osobu, kapacitu a ubytovanie." },

    { w: "2026-12-07", t: "Obhliadnuť 3–5 sál a porovnať ponuky" },
    { w: "2026-12-07", t: "Dohodnúť s rodičmi, kto čím prispeje" },
    { w: "2026-12-07", id: "wp-lehoty", t: "Overiť na matrike / fare voľné termíny a lehoty", s: "s-obrad", o: "AB", n: "Spýtajte sa, kedy najskôr sa dá podať žiadosť a či musíte prísť osobne. Od februára do júna nebudete doma." },
    { w: "2026-12-07", t: "Zistiť zoznam potrebných dokladov", n: "Čo sa dá, vybavte do konca januára, kým ste doma." },
    { w: "2026-12-07", id: "wp-doklady", t: "Skontrolovať platnosť občianskych preukazov a pasov", s: "s-zaklad", o: "AB", n: "Kvôli pobytu v zahraničí aj svadobnej ceste." },
    { w: "2026-12-07", t: "Inšpirácia na šaty, vybrať salóny" },
    { w: "2026-12-07", id: "wp-licencia", t: "Zistiť, či treba licenciu z vašej farnosti", s: "s-obrad", o: "AB", n: "Treba ju, ak sa sobášite v inej farnosti, než kam patríte. Vybavuje sa na fare podľa bydliska." },

    { w: "2026-12-14", t: "Zvoliť termín svadby (aj náhradný)", n: "Podľa voľnej sály a obradu. Dátum zapíšte v Nastaveniach." },
    { w: "2026-12-14", t: "Rezervovať sálu, podpísať zmluvu, zaplatiť zálohu" },
    { w: "2026-12-14", t: "Rezervovať termín na matrike / na fare" },
    { w: "2026-12-14", t: "DJ / kapela", n: "Pri tradičnej svadbe kapela – dobré bývajú obsadené aj rok dopredu, rezervujte spolu so sálou." },
    { w: "2026-12-14", id: "wp-nauka-termin", t: "Dohodnúť termín predmanželskej prípravy", s: "s-obrad", o: "AB", n: "Spýtajte sa, či sa dá ešte v januári, víkendovou formou, online alebo v júli a auguste." },
    { w: "2026-12-14", id: "wp-salony", t: "Objednať sa na skúšky šiat v salónoch na január", s: "s-nevesta", o: "B", n: "Šaty treba objednať pred odchodom do zahraničia." },

    { w: "2026-12-21", t: "Vybrať svedkov", n: "Cez sviatky sa ich môžete spýtať osobne." },
    { w: "2026-12-21", t: "Save the date pre najbližších", n: "Cez sviatky osobne rodine, ostatným správou." },
    { w: "2026-12-21", id: "wp-hostia-rodina", t: "Prebrať s rodičmi zoznam hostí", s: "s-hostia", o: "AB", n: "Zapisujte rovno do záložky Hostia." },

    { w: "2026-12-28", t: "Vybrať starejšieho / moderátora" },
    { w: "2026-12-28", id: "wp-zastupca", t: "Určiť človeka doma, ktorý za vás vybaví veci osobne", s: "s-zaklad", o: "AB", n: "Rodič alebo svedok: preberie zásielky, zájde k dodávateľovi, keď treba." },

    // ---- doma: január (posledné týždne pred odchodom) ----
    { w: "2027-01-04", t: "Fotograf: porovnať portfóliá a rezervovať" },
    { w: "2027-01-04", t: "Skúšky a výber šiat" },

    { w: "2027-01-11", t: "Objednať / rezervovať šaty", n: "Posledná šanca pred odchodom. Skúšky a úpravy dohodnite na júl." },
    { w: "2027-01-11", t: "Kameraman" },
    { w: "2027-01-11", t: "Vybrať a objednať obrúčky", n: "Veľkosť si dajte odmerať osobne." },
    { w: "2027-01-11", t: "Predmanželská príprava (pri cirkevnom sobáši)", n: "Dohodnite termín: ešte v januári, online alebo v júli." },

    { w: "2027-01-18", t: "Vybrať družbov a družičky" },
    { w: "2027-01-18", t: "Hudba na obrad: organista, spevák, kvarteto" },
    { w: "2027-01-18", t: "Zabezpečiť ubytovanie pre hostí z ďaleka", n: "Predbežne zablokujte izby v sále alebo blízko nej." },
    { w: "2027-01-18", id: "wp-ochutnavka-termin", t: "Dohodnúť so sálou termín ochutnávky na júl", s: "s-sala", o: "AB", n: "" },

    { w: "2027-01-25", id: "wp-kontrola", t: "Kontrola pred odchodom: je všetko podstatné zarezervované?", s: "s-zaklad", o: "AB", n: "Sála, obrad, fotograf, hudba, šaty, obrúčky. Čo chýba, dorezervujte tento týždeň." },
    { w: "2027-01-25", id: "wp-odovzdat", t: "Odovzdať kontakty a kópie zmlúv človeku, ktorý vás zastupuje", s: "s-zaklad", o: "AB", n: "" },

    // ---- v zahraničí: február – jún (všetko na diaľku) ----
    { w: "2027-02-01", id: "wp-hovor", t: "Dohodnúť si pravidelný týždenný čas na svadbu", s: "s-zaklad", o: "AB", n: "Napríklad v nedeľu večer prejsť úlohy na ďalší týždeň." },
    { w: "2027-02-08", t: "Farebná paleta a štýl výzdoby" },
    { w: "2027-02-15", t: "Florista: kytica, pierka, výzdoba", n: "Konzultácia online, osobne až v júli." },
    { w: "2027-02-22", t: "Rezervovať svadobnú cestu" },

    { w: "2027-03-01", t: "Navrhnúť a objednať oznámenia", n: "Tlač s doručením domov do konca mája." },
    { w: "2027-03-08", t: "Pozvánky na hostinu" },
    { w: "2027-03-15", t: "Svadobná torta: cukrárka, príchuť, dizajn", n: "Rezervujte na diaľku, ochutnávka v júli." },
    { w: "2027-03-22", t: "Fotokútik / zábava pre hostí" },
    { w: "2027-03-29", t: "Vybrať štýl obleku (ladiť k šatám)" },

    { w: "2027-04-05", t: "Svadobné auto a odvoz hostí" },
    { w: "2027-04-12", t: "Nápoje: zo sály alebo vlastné (korkovné)" },
    { w: "2027-04-19", t: "Zákusky a koláče (rodina / cukráreň)", n: "Rozdeľte, kto z rodiny čo pečie a koľko, a kedy koláče prinesú do sály." },
    { w: "2027-04-26", t: "Výzdoba sály: obrusy, stredy stolov, sviečky" },

    { w: "2027-05-03", t: "Výzdoba kostola / miesta obradu" },
    { w: "2027-05-03", t: "Kniha hostí alebo jej alternatíva" },
    { w: "2027-05-10", t: "Rozhodnúť o priezvisku po sobáši" },
    { w: "2027-05-17", t: "Závoj, šperky, doplnky" },
    { w: "2027-05-17", t: "Košeľa, kravata / motýlik, manžetové gombíky" },
    { w: "2027-05-24", id: "wp-kadernicka", t: "Rezervovať kaderníčku a vizážistku na svadobný deň", s: "s-nevesta", o: "B", n: "Skúšky v júli." },
    { w: "2027-05-31", id: "wp-adresy", t: "Rozdeliť, kto komu odovzdá oznámenie", s: "s-hostia", o: "AB", n: "Rozdávať budete v júli; vzdialeným ich pošlite poštou." },

    { w: "2027-06-07", t: "Šaty na čepčenie / druhé šaty" },
    { w: "2027-06-14", id: "wp-jul", t: "Dohodnúť termíny na júl: skúšky, ochutnávky, stretnutia", s: "s-zaklad", o: "AB", n: "Kaderníčka, vizážistka, salón, krajčír, florista, cukrárka, farár / oddávajúci." },
    { w: "2027-06-21", t: "Vybrať čítania / texty a kto ich prečíta" },

    // ---- doma: júl ----
    { w: "2027-07-05", t: "Rozoslať / rozniesť oznámenia", n: "Termín odpovede dajte do polovice augusta." },
    { w: "2027-07-05", t: "Osvedčenie z matriky pre cirkevný sobáš", n: "Rodné listy a občianske preukazy oboch. Osvedčenie platí 3 mesiace, odovzdáte ho farárovi." },
    { w: "2027-07-05", id: "wp-krstne", t: "Krstné listy (obaja)", s: "s-obrad", o: "AB", n: "Z farnosti krstu, zvyčajne nie staršie než 3 – 6 mesiacov (overte na fare). Môžu ich vybaviť rodičia." },
    { w: "2027-07-12", id: "wp-protokol", t: "Snúbenecký protokol na fare", s: "s-obrad", o: "AB", n: "Osobne obaja s farárom; prineste krstné listy a osvedčenie z matriky. Potom nasledujú ohlášky." },
    { w: "2027-07-05", t: "Oblek: kúpiť alebo ušiť na mieru", n: "Šitie na mieru trvá 6–8 týždňov, objednajte hneď po návrate." },

    { w: "2027-07-12", t: "Ochutnávka menu" },
    { w: "2027-07-12", t: "Vybrať menu: predjedlo, polievka, hlavný chod, večera, polnočné" },
    { w: "2027-07-12", t: "Dohodnúť priebeh obradu s farárom / oddávajúcim" },

    { w: "2027-07-19", t: "Úprava šiat (1–3 skúšky)" },
    { w: "2027-07-19", t: "Svadobné topánky – rozchodiť doma" },
    { w: "2027-07-19", t: "Spodná bielizeň a podväzok" },
    { w: "2027-07-19", t: "Topánky, opasok, ponožky" },
    { w: "2027-07-19", t: "Gravírovanie obrúčok" },

    { w: "2027-07-26", t: "Kaderníčka – skúšobný účes" },
    { w: "2027-07-26", t: "Vizážistka – skúšobné líčenie" },
    { w: "2027-07-26", t: "Zozbierať potvrdenia účasti" },

    // ---- doma: august ----
    { w: "2027-08-02", t: "Playlist: nástup, prvý tanec, piesne, ktoré nechcete" },
    { w: "2027-08-02", t: "Kytica (s floristom)" },
    { w: "2027-08-02", t: "Pierko (s floristom)" },
    { w: "2027-08-02", id: "wp-pierka", t: "Pierka pre hostí", s: "s-vyzdoba", o: "AB", n: "Počet podľa potvrdených hostí; objednať u floristky alebo vyrobiť." },

    { w: "2027-08-09", t: "Pripomenúť sa tým, čo neodpovedali" },
    { w: "2027-08-09", t: "Zistiť diéty, alergie a preferencie hostí" },
    { w: "2027-08-09", t: "Detské menu a špeciálne diéty" },
    { w: "2027-08-09", t: "Úprava obleku" },

    { w: "2027-08-16", t: "Zasadací poriadok a rozloženie stolov" },
    { w: "2027-08-16", t: "Pripraviť odobierku so starejším" },
    { w: "2027-08-16", t: "Čepčenie: kto čepčí, hudba, rekvizity" },
    { w: "2027-08-16", t: "Príhovor pre hostí" },

    { w: "2027-08-23", t: "Nahlásiť konečný počet hostí a jedál" },
    { w: "2027-08-23", t: "Menovky a tabuľa so zasadacím poriadkom" },
    { w: "2027-08-23", t: "Uvítacia tabuľa a program pre hostí" },
    { w: "2027-08-23", t: "Výslužky pre hostí" },
    { w: "2027-08-23", t: "Darčeky pre svedkov a rodičov" },

    { w: "2027-08-30", t: "Kto nesie obrúčky, vankúšik" },
    { w: "2027-08-30", t: "Lupene / bublifuky na odchod z obradu" },
    { w: "2027-08-30", t: "Bolerko / kabátik podľa počasia" },
    { w: "2027-08-30", t: "Výzdoba auta" }
  ]
};
