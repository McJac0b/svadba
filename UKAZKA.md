# Svadba pre hostí: ako si to vyskúšať a čo zapnúť

## 1. Päť minút na mobile

Ukážka nepotrebuje databázu. Hostia, stoly aj fotky sú vymyslení a všetko ostáva vo vašom prehliadači. Kým zmeny nie sú v `main`, otvorte ju cez odkaz, ktorý ste dostali v chate. Po zlúčení bude na `https://mcjac0b.github.io/svadba/hostia.html?ukazka`.

V ukážke cez Claude nefunguje priamy fotoaparát (ponúkne sa ten v mobile), nahrávanie hlasu, sťahovanie, tlač ani režim offline. Na nasadenej stránke tieto obmedzenia nie sú.

Úplne hore je tmavý pás **Ukážka**. Ťuknutím naň zmeníte čas a to, kto sa pozerá: Hosť, Starejší, Živá stena alebo My dvaja.

| Minúta | Čo spraviť | Čo uvidíte |
|---|---|---|
| 0:00 | Otvorte ukážku a vyberte svoje meno. | Sála zhora, vchod a let po svetelnej ceste až k vašej stoličke. Pri stole menovky, pod ním kto sedí vľavo a vpravo. Skúste aj **Celá sála** a **Mapa**. |
| 0:45 | **Foto**, potom ťuknite na jednu z piatich úloh. | Veta, kto a kedy fotku uvidí. Fotoaparát, náhľad, **Odfotiť znova** alebo **Odovzdať**, potom „Uložené, uvidíš zajtra o 12:00“ a koľko záberov zostáva. |
| 1:30 | **Odkaz**, napíšte vetu alebo ju nahovorte. | Tri možnosti: pre všetkých, iba pre mladomanželov, na prvé výročie. |
| 2:00 | Pás hore, **Starejší**, spustite otázku. Pás hore, **Hosť**, záložka **Hra**. | Odpoveď na otázku. Starejší potom ukáže správnu a **Živá stena** poradie stolov. |
| 3:00 | **Starejší**, Svetelná vlna, **1. Vyzvať hostí** a potom spustiť. Prepnite na **Živá stena**. | Vlna svetla po stoloch podľa toho, kde kto sedí. Najlepšie sa skúša naostro na dvoch mobiloch. |
| 3:45 | Pás hore, **Ráno po svadbe, 10:05**, **My dvaja**. | Kontrola pred odhalením: ťuknutím skryjete, čo nemajú hostia vidieť. **Stiahnuť všetko** uloží jeden súbor ZIP. |
| 4:15 | Pás hore, **11:59:40**, **Hosť**, záložka **Foto**. Počkajte 20 sekúnd. | O 12:00 sa samy vyvolajú fotky v tmavej komore a otvorí sa album s výberom stola a úlohy. Svoju fotku môžete zmazať. |
| 4:50 | **Program**. | Program s tým, čo je práve teraz, menu, odvoz, ubytovanie a pesnička pre DJ-a. |

Skúška bez signálu: po prvom otvorení zapnite režim lietadlo a stránku obnovte. Miesto aj program idú ďalej. Funguje to na nasadenej stránke, nie v náhľade v Claude.

## 2. Čo treba pred svadbou zapnúť

Zatiaľ nič z toho nie je na živej databáze. Kroky 1 až 3 robíte vy v Supabase, zaberú asi 10 minút.

1. **SQL Editor → New query:** vložte celý `supabase/hostia.sql`, **Run**. Doterajších dát sa nedotkne a dá sa spustiť opakovane.
2. **Edge Functions → Deploy a new function → Via Editor:** názov `hostia`, vložte `supabase/functions/hostia/index.ts`. V nastaveniach funkcie vypnite **Verify JWT**. Žiadny nový kľúč netreba.
3. **Zlúčte vetvu do `main`,** aby sa stránky nasadili.
4. V plánovači doplňte **dátum svadby**. Bez neho ostane všetko zamknuté.
5. V **3D sále** rozmiestnite stoly a kliknite **Zdieľať**. Dovtedy majú hostia len orientačnú mapu. Skontrolujte hlavne **dvere**, od najširších sa začína cesta.
6. V plánovači otvorte **Pre hostí**. Prejdite si kartu **Pripravenosť**, upravte 10 otázok kvízu (teraz sú vymyslené), 25 úloh, menu, odvoz, ubytovanie a Wi-Fi.
7. **Skúšobný režim** (Pre hostí → Odhalenie) povolí fotiť hneď. Vyskúšajte to na dvoch mobiloch a skúšobné zábery potom vymažte tlačidlom. V deň svadby sa režim vypne sám.
8. **Vytlačte kartičky** so spoločným QR na stoly. Pozvánky nemeňte, ich osobný odkaz sám ponúkne miesto a v deň svadby tam hosťa rovno presmeruje.
9. **Starejšiemu** pošlite jeho odkaz. **Živú stenu** otvorte na počítači pri projektore a prehliadač dajte na celú obrazovku (F11).
10. Týždeň vopred prepnite Supabase na **Pro** (nižšie prečo).

V deň svadby už nič nezapínate. Ráno po nej máte od 10:00 do 12:00 čas niečo skryť, inak sa všetko zverejní samo.

## 3. Stačí bezplatná Supabase?

Fotka sa v mobile zmenší na 1600 px. Na skúšobných záberoch s umelým šumom vyšla na 0,2 až 0,4 MB. Stránka ju stláča, kým nemá najviac asi 0,65 MB.

| 100 hostí | Bežne | Najhorší prípad |
|---|---|---|
| 1 500 fotiek (0,3 MB, najviac 0,65 MB) | 450 MB | 975 MB |
| 1 500 náhľadov (asi 25 kB) | 38 MB | 38 MB |
| 100 hlasových odkazov po 90 s (48 kb/s) | 54 MB | 54 MB |
| **Miesto spolu** | **asi 540 MB** | **asi 1,07 GB** |
| Prezeranie: 100 hostí, každý všetky náhľady a 100 fotiek | asi 7 GB | asi 10 GB |

Bezplatný plán má podľa dostupných zdrojov 1 GB miesta, 5 GB prenosu mesačne (a ďalších 5 GB z medzipamäte) a projekt pri týždni nečinnosti pozastaví.

**Odporúčanie: na mesiac svadby Pro, od 25 USD.** Miesto by bežne stačilo aj zadarmo, ale prenos pri odhalení nie je istý a výpadok práve o 12:00 za to nestojí. Pro uvádza 100 GB miesta a 250 GB prenosu, takže rezerva je veľká. Cenník si pred zapnutím overte na `supabase.com/pricing`, na oficiálnu stránku som sa odtiaľto nedostal.

Po svadbe si dajte **Stiahnuť všetko** a môžete sa vrátiť na bezplatný plán, ak sa celý projekt zmestí do jeho limitov. **Odkazy na prvé výročie v ZIP nie sú**, tie sa otvoria až o rok. Projekt dovtedy nemažte a občas otvorte plánovač, aby sa nepozastavil.

## 4. Čo ešte overené nie je

- Všetko bežalo na lokálnej Supabase s vymyslenými hosťami a v prehliadači Chromium. **Skutočný iPhone a Android vyskúšajte vy**, hlavne fotoaparát, nahrávanie hlasu a 3D.
- iPhone maže stránke uložené údaje, ak ju hosť dlhší čas neotvorí, a pri zavretej stránke sa čakajúce fotky neodosielajú. Odošlú sa po jej ďalšom otvorení. Hosťom so slabým signálom to povedzte.
- Záťaž 100 skutočných mobilov naraz na jednej Wi-Fi sa odtiaľto overiť nedala, len 100 súbežných požiadaviek na server.
- Cez spoločný QR si môže niekto vybrať cudzie meno. Uvidí jeho miesto, nič súkromné.
