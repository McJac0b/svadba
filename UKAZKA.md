# Svadba pre hostí: ako si to vyskúšať a čo zapnúť

Zmysel celej veci: **doma pár drobností, na svadbe mobil vo vrecku, po svadbe film a album.** QR kódy, hľadanie miesta, program aj hra v mobile sú vypnuté.

## 1. Päť minút na mobile

Ukážka nepotrebuje databázu. Hostia aj fotky sú vymyslení a všetko ostáva vo vašom prehliadači. Je na `https://mcjac0b.github.io/svadba/hostia.html?ukazka`.

V ukážke cez Claude nefunguje priamy fotoaparát (ponúkne sa ten v mobile), nahrávanie hlasu, sťahovanie ani režim offline. Na nasadenej stránke tieto obmedzenia nie sú.

Úplne hore je tmavý pás **Ukážka**. Ťuknutím naň zmeníte čas a to, kto sa pozerá: Hosť, Starejší, Živá stena alebo My dvaja.

| Minúta | Čo spraviť | Čo uvidíte |
|---|---|---|
| 0:00 | Otvorte ukážku a vyberte svoje meno. | Týždeň pred svadbou, tri drobnosti na doma. |
| 0:15 | **Ako dobre nás poznáš?** | 10 otázok, 10 ťuknutí. Výsledok sa hosť dozvie až na svadbe. |
| 1:00 | Pás hore, **Svadba, 16:45**. Odfoťte niečo a nič ďalšie nestláčajte. | Jedno veľké tlačidlo. Fotka sa po 4 sekundách odovzdá sama a obrazovka povie **Mobil do vrecka**. |
| 1:45 | Pás hore, **19:05**, **Živá stena**. Ťuknite na plochu (na počítači šípka vpravo). | Hra **Čo povedali hostia**: otázka, čo tipovali doma, pravda, nakoniec kto vás pozná najlepšie. Stoly hádajú nahlas, nikto nevyberá mobil. To isté ovláda **Starejší**. |
| 3:00 | Pás hore, **Deň po svadbe, 12:30**, **Hosť**. **Otvoriť album**, potom **Pustiť film**. | Film zo svadby s hudbou, asi dva a pol minúty. Otočte mobil a film sa otočí s ním. |
| 4:30 | Pás hore, **My dvaja**. | Kontrola záberov, otázky, odkazy pre hostí a **Pustiť film zo svadby** na televízor. |

## 2. Čo treba pred svadbou zapnúť

Stránka pre hostí už naživo beží. Pred skúškou naostro nasaďte znova SQL aj funkciu `hostia` (postup je na konci tejto časti), lebo sa zmenil skúšobný režim. Celý priebeh s platným odkazom na živom serveri však ešte nikto neoveril, na to je krok 2.

1. V plánovači otvorte **Pre hostí → Otázky o vás**. Upravte 10 otázok, teraz sú vymyslené, a zaškrtnite **Otázky sú hotové, ukázať ich hosťom**. Bez toho ich hostia neuvidia.
2. **Skúška naostro:** Pre hostí → **Odhalenie a skúška** → **Skúšobný režim**. Odfoťte na mobile aspoň päť záberov a ťuknite na **Odhaliť o 2 minúty**. Potom **Skončiť skúšku** a **Vymazať skúšobné fotky a hru**. Žiadny čas už nastavovať netreba. Skúšobné sú iba fotky a hra. Odkaz, tip alebo pesnička, ktorú pri skúške pošlete, je skutočná a ostane.
3. Asi dva týždne pred svadbou: **Pošlite hosťom ich odkaz**. Pri každej pozvánke je WhatsApp, SMS aj kopírovanie a vidno, kto už má hotovo. Neskôr stačí zaškrtnúť **Ukázať len tých, čo ešte nemajú hotovo**.
4. **Starejšiemu** pošlite jeho odkaz. **Živú stenu** otvorte na počítači pri projektore na celú obrazovku (F11). Hru posúva starejší z mobilu, šípky, prezentačný ovládač, alebo kláves **S** a beží sama.

V deň svadby nič nezapínate. Ráno po nej máte od 10:00 do 12:00 čas niečo skryť. O 12:00 sa hosťom otvorí album aj film.

**Keby sa SQL alebo funkcia niekedy zmenili,** nasaďte znova ten súbor, ktorý sa zmenil:

- **SQL Editor → New query:** vložte celý `supabase/hostia.sql`, **Run**. Doterajších dát sa nedotkne a dá sa spustiť opakovane.
- **Edge Functions → hostia → Code:** nahraďte celý obsah súborom `supabase/functions/hostia/index.ts` a dajte **Deploy**. **Verify JWT** nechajte vypnuté.

## 3. Stačí bezplatná Supabase?

Teraz má hosť 5 záberov namiesto 15 (dá sa zmeniť v karte Fotoaparát). Fotka sa v mobile zmenší na 1600 px, bežne má 0,2 až 0,4 MB, najviac asi 0,65 MB. Film sa nikam nenahráva, skladá ho každý mobil sám.

| 100 hostí | Po 5 záberov | Po 15 záberov |
|---|---|---|
| Fotky (0,3 MB, najhoršie 0,65 MB) | 150 MB, najhoršie 325 MB | 450 MB, najhoršie 975 MB |
| Náhľady (asi 25 kB) | 13 MB | 38 MB |
| 100 hlasových odkazov po 90 s | 54 MB | 54 MB |
| **Miesto spolu** | **asi 220 MB, najhoršie 390 MB** | **asi 540 MB, najhoršie 1,07 GB** |
| Prenos na hosťa: náhľady, 50 fotiek, raz film (asi 14 MB) | 42 MB | 67 MB |
| **Prenos spolu** | **asi 4,2 GB, najhoršie 8 GB** | **asi 7 GB, najhoršie 12 GB** |

Bezplatný plán má podľa dostupných zdrojov 1 GB miesta, 5 GB prenosu mesačne (a ďalších 5 GB z medzipamäte) a projekt pri týždni nečinnosti pozastaví.

**Odporúčanie:** miesto stačí zadarmo s veľkou rezervou. Prenos je na hrane, a väčšina príde naraz o 12:00. Ak nechcete riskovať, zapnite na mesiac svadby **Pro, od 25 USD**. Cenník si pred zapnutím overte na `supabase.com/pricing`, na oficiálnu stránku som sa odtiaľto nedostal.

Po svadbe si dajte **Stiahnuť všetko** a uložte si film. **Odkazy na prvé výročie v ZIP nie sú**, tie sa otvoria až o rok. Projekt dovtedy nemažte a občas otvorte plánovač, aby sa nepozastavil.

## 4. Čo ešte overené nie je

- Všetko bežalo na lokálnej Supabase s vymyslenými hosťami a v prehliadači Chromium. **Skutočný iPhone a Android vyskúšajte vy**, hlavne fotoaparát, nahrávanie hlasu a 3D.
- iPhone maže stránke uložené údaje, ak ju hosť dlhší čas neotvorí, a pri zavretej stránke sa čakajúce fotky neodosielajú. Odošlú sa po jej ďalšom otvorení. Hosťom so slabým signálom to povedzte.
- Záťaž 100 skutočných mobilov naraz na jednej Wi-Fi sa odtiaľto overiť nedala, len 100 súbežných požiadaviek na server.
- **Film** som pozeral a jeho uložené video overil programom ffmpeg, ale hudbu som nepočul, len odmeral. Vypočujte si ju. Na slabšom mobile sa môže skladať aj pol minúty.
- **Uložené video:** v prehliadači, ktorý nevie zvuk AAC (napríklad Firefox), sa uloží so zvukom Opus a WhatsApp alebo iPhone ho nemusia prehrať. Najistejšie je uložiť ho v Chrome na počítači s Windows alebo Macom.
- Spoločný QR je vypnutý. Keby ste ho zapli, môže si cezeň niekto vybrať cudzie meno a uvidí jeho miesto, nič súkromné.
