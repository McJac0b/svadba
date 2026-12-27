# Svadobný plánovač

Statická webová aplikácia (HTML + CSS + JavaScript, bez knižníc a bez buildu) na plánovanie svadby.

## Čo obsahuje

| Záložka | Čo v nej je |
|---|---|
| **Prehľad** | odpočet dní, plnenie checklistu (zvlášť ženích / nevesta / spolu), rozpočet, platby, hostia, program; plán po týždňoch s úlohami aj **platbami** daného týždňa (v tomto týždni aj tie po termíne); karta **Ešte neodpovedali** s pozvánkami, ktoré majú odkaz na odpoveď, ale zatiaľ neodpovedali (Kopírovať / Poslať odkaz); karta **Čo zmenil/a partner** s detailom pri každej zmene („Stav: Nápad → Rezervované“, pri hosťoch aj zmeny pri osobách) |
| **Checklist** | ~100 úloh v 10 sekciách (vrátane **Ženích** a **Nevesta**), vlastné sekcie, rýchle pridávanie úloh, filtre podľa stavu a osoby, zoskupenie podľa sekcií alebo času |
| **Rozpočet** | editovateľná tabuľka podľa kategórií: odhad, dohodnutá cena, zaplatené, zostáva, termín platby, stav, kto platí; súčty, grafy, export do Excelu |
| **Ponuky** | porovnanie sál a dodávateľov po kategóriách: cena (spolu alebo na osobu), kapacita, voľné termíny, kontakt, plusy a mínusy, stav a hodnotenie od ženícha aj nevesty; **Vybrať** zapíše víťaza do Rozpočtu |
| **Dodávatelia** | karty z položiek Rozpočtu, ktoré majú dodávateľa: cena, zaplatené, zostáva a termín, kontakt, poznámka, prílohy (napr. zmluva); telefón, e-mail a web z poľa Kontakt sa dajú ťuknutím zavolať, napísať alebo otvoriť |
| **Hostia** | pozvánky (rodina, pár, jednotlivec) so zoznamom osôb; pri každej osobe dospelý/dieťa a vek, menu, porcia, alergie, alkohol (viac druhov alebo nepije) a vlastná odpoveď; za pozvánku strana, skupina, stôl, kontakt, ubytovanie, odvoz, dar; počet pozvánok (spoločná pre rodinu alebo vlastná pre každého dospelého, automaticky podľa skupiny: kamaráti každý svoju) a koľko je rozdaných, po skupinách; súhrny menu, porcií a alergií, odhad alkoholu (fľaše, litre, sudy) s nastaviteľnou spotrebou, export do Excelu po osobách; **večerní hostia** (celá pozvánka, bez obradu a večere): nerátajú sa do menu a porcií, alkohol áno, štítok Večer a filter, na stránke pre hostí bez výberu menu a s textom o večernej zábave od času z Nastavení |
| **Stoly** | zasadací poriadok: stoly s počtom miest, neusadení hostia, usadenie ťuknutím (aj celá pozvánka naraz), upozornenie na plný stôl; tlač zoznamu podľa stolov pre sálu a abecedného zoznamu „Kto kde sedí“, **menovky** (8 na A4, preložené, meno z oboch strán) a **podklady pre sálu** (počty jedál a porcií, alergie, po stoloch, ubytovanie, odvoz, odhad alkoholu) |
| **Harmonogram** | body programu s časom, názvom, popisom, miestom a zodpovednou osobou + **náhľad časovej osi** (dá sa vytlačiť / uložiť ako PDF) + režim **Svadobný deň**: cez celý displej veľkým písmom „Teraz“ a „Ďalšie“ (o koľko minút) podľa aktuálneho času, prebehnuté body sivo, obnovuje sa samo; mimo dňa svadby s nápisom „Skúšobný náhľad“ |
| **Poznámky** | kartičky s automatickým ukladaním |
| **Tabuľky** | vlastné tabuľky so stĺpcami typu text / číslo / zaškrtávacie / dátum, súčty, export; pripravené: Porovnanie ponúk, Kto čo platí, Kontakty, Svadobné dary |

### 3D sála

Záložka **3D sála** (na mobile v menu **Viac**) otvorí stránku `sala.html`. Stačí nahrať scénu z telefónu, teda GLB alebo splat (SPZ, PLY, SPLAT), prípadne začať s prázdnou miestnosťou. Potom tu poskladáte celú svadbu: rozloženie stolov v metroch v skenovanej alebo nakreslenej miestnosti, výzdoba, osvetlenie, mená hostí pri stoličkách, prechádzka, obrázky, video, PDF pôdorys a zoznam pre dekoratérku.

- Stoly a hostí číta z plánovača, sama ich nemení. Rozloženie a skeny ostávajú len v prehliadači; na iné zariadenie sa prenesú cez **Výstupy → Stiahnuť projekt**.
- **Scény:** každá sála má vlastný sken, rozloženie a výzdobu. Tlačidlo **Scény** ich prepína, kopíruje a maže.
- **Ponuka:** 7 tvarov stolov, hotové zostavy (U, T, E, dlhá tabuľa, obrad, posedenie, fotostena), vybavenie a výzdoba s náhľadmi a hľadaním, vlastné nápisy, obrázky a modely GLB.
- **Úpravy:** rozmery, otočenie, výška nad zemou, farby jednotlivých predmetov, skupiny, rozkopírovanie do radov alebo do kruhu, hotové štýly, farebné palety, 6 osvetlení, podlahy, steny a strop.
- Vyskúšať bez dát: `sala.html?ukazka`. Ako sálu naskenovať: [`SKENOVANIE.md`](SKENOVANIE.md).
- Po zmene v `sala/` alebo `css/style.css` spustite `node tools/sala-verzia.mjs`, aby prehliadače načítali nové súbory.
- Po pridaní alebo zmene modelu v `sala/js/models*.js` spustite najprv `node tools/sala-ikony.cjs`, ktoré prekreslí náhľady v ponuke.
- Testy: `node --test sala/tests/logika.test.mjs` a `node sala/tests/e2e.cjs` (potrebuje Playwright).

**Priestor z fotky:** nahrajte jednu alebo viac fotiek sály, posuňte 4 body do rohov steny a zadajte rozmery. Vznikne miestnosť s fotkou na stenách. Na stránke v Claude vie rohy, rozmery, okná, dvere a nábytok odhadnúť Claude, sála sa tam dá upravovať slovami a vlastný predmet vznikne z opisu alebo fotky.

### Na mobile

- Spodná lišta (Prehľad, Úlohy, Rozpočet, Hostia, Viac) a kompaktná hlavička; v hlavičkách obrazoviek ostane hlavné tlačidlo, ostatné sú v menu **⋯**.
- Dôležité veci sú hore: stoly pred neusadenými hosťami, zoznam hostí pred súhrnmi, kategórie rozpočtu pred tabuľkou, sekcie úloh ako vodorovný pás.
- **Swipovanie:** úloha doprava = hotová (alebo znovu otvorená), doľava = **Budúci týždeň** / **Upraviť**; týždne na Prehľade a hlavné záložky sa prepínajú potiahnutím do strany; okno sa zavrie potiahnutím nadol. Pás 16 px pri ľavom okraji ostáva pre gesto Späť v iOS.

### Menovky

Elegantný štýl: dvojitý ružový rámik, meno písmom s pätkami (Cormorant Garamond) a ornament, číslo stola pod ním. Pri dlhých menách sa písmo samo zmenší.

## Nasadenie na GitHub Pages

1. Vytvorte nový repozitár na GitHube (napr. `svadba`).
2. Nahrajte doň obsah tohto priečinka tak, aby `index.html` bol v koreni repozitára:
   ```bash
   git init
   git add .
   git commit -m "Svadobný plánovač"
   git branch -M main
   git remote add origin https://github.com/<vas-ucet>/svadba.git
   git push -u origin main
   ```
3. V repozitári otvorte **Settings → Pages**, v časti *Build and deployment* zvoľte **Deploy from a branch**, vetvu `main` a priečinok `/ (root)`, uložte.
4. O minútu-dve bude stránka na `https://<vas-ucet>.github.io/svadba/`.

Lokálne stačí otvoriť `index.html` v prehliadači (alebo `python3 -m http.server`).

## Zámok s kódom

Pri otvorení stránky sa zobrazí políčko na **8-miestny kód** (na mobile s číselnou klávesnicou).

Ako to funguje:
- Kód overuje funkcia **unlock** v Supabase. Pri správnom kóde prihlási spoločný účet a vráti mená. Kód, mená ani heslo k databáze nie sú na webe ani na GitHube, sú len v tajných premenných funkcie.
- Počet pokusov je obmedzený: 5 nesprávnych z jednej adresy za 15 minút a 30 nesprávnych spolu za hodinu. Potom treba počkať. Zapamätané zariadenia to neovplyvní.
- V `js/lock-config.js` je len adresa projektu a verejný kľúč (anon / publishable). Ten je verejný z princípu, dáta chránia pravidlá v databáze.
- Po odomknutí si zariadenie odomknutie pamätá (dá sa vypnúť pri zadávaní kódu) a funguje aj bez internetu. Nové zariadenie potrebuje internet. **Zamknúť** (dole na stránke alebo v menu Viac) ho odhlási.
- `robots.txt` a `noindex` hovoria vyhľadávačom, aby stránku neindexovali.

## Kde sú dáta

Bez spoločnej databázy sa všetko ukladá do `localStorage` **v prehliadači, kde plánovač používate**.

- **Záloha dát → Stiahnuť zálohu** uloží `.json` súbor so všetkým.
- **Načítať zálohu** ho nahrá späť (napr. na inom zariadení).
- Pri vymazaní dát prehliadača sa dáta stratia, preto si zálohu sťahujte priebežne.

## Spoločná databáza (Supabase)

Aby ste plánovač upravovali dvaja z rôznych zariadení, dáta sa ukladajú do jednej databázy v Supabase. Obaja len otvoríte stránku a zadáte 8-miestny kód; prihlásenie do databázy prebehne samo. Zmeny partnera sa zobrazia do pár sekúnd. Keď upravujete naraz, zmeny sa zlúčia (napr. jeden mení hostí, druhý rozpočet). Bez internetu sa ukladá do prehliadača a odošle sa po pripojení.

**Jednorazové nastavenie (asi 15 minút):**

1. Na [supabase.com](https://supabase.com) si založte účet a nový projekt (bezplatný plán stačí, región napr. Frankfurt). Heslo databázy si uložte, aplikácia ho nepotrebuje.
2. **SQL Editor → New query**: vložte obsah súboru `supabase/schema.sql` a kliknite **Run**. To isté so súbormi `supabase/unlock.sql`, `supabase/history.sql` (história verzií) a `supabase/storage.sql` (prílohy).
3. **Authentication → Sign In / Providers** (alebo *Settings*): vypnite **Allow new users to sign up**.
4. **Authentication → Users → Add user → Create new user**: zadajte e-mail a dlhé náhodné heslo spoločného účtu (napr. z generátora hesiel), zaškrtnite **Auto Confirm User**. Zadávať ho nebudete, uloží sa len do funkcie.
5. **Edge Functions → Deploy a new function → Via Editor**: názov `unlock`, vložte obsah `supabase/functions/unlock/index.ts` a nasaďte. V nastaveniach funkcie vypnite **Verify JWT** (funkcia je verejná, chráni ju obmedzenie pokusov).
6. **Edge Functions → Secrets**: pridajte `UNLOCK_PIN` (váš 8-miestny kód), `PLANNER_EMAIL` a `PLANNER_PASSWORD` (z bodu 4), `NAME_A` (ženích) a `NAME_B` (nevesta).
7. **Project Settings → API Keys**: skopírujte **Project URL** a kľúč **anon public** (záložka *Legacy API keys*), prípadne **publishable** kľúč. Otvorte lokálne `tools/nastav-kod.html`, vyplňte ich, kliknite **Vygenerovať** a výsledkom nahraďte `js/lock-config.js`.
8. Otvorte stránku **najprv na zariadení, kde máte doterajšie dáta**: tie sa nahrajú do databázy. Na ďalšom zariadení potvrďte **OK = použiť dáta zo spoločnej databázy**.

**Upozornenia na telefón** (súhrn týždňa v pondelok 8:00, platby 3 dni vopred, zmeny od partnera): v **Database → Extensions** zapnite `pg_cron` a `pg_net`; nasaďte funkciu `notify` (obsah `supabase/functions/notify/index.ts`, **Verify JWT** vypnuté); do **Secrets** pridajte `VAPID_PUBLIC`, `VAPID_PRIVATE` a `CRON_SECRET`; spustite `supabase/notify.sql` (s doplneným `CRON_SECRET`). Na telefóne potom **Nastavenia → Zapnúť upozornenia** (na iPhone len v plánovači pridanom na plochu). Verejný kľúč `VAPID_PUBLIC` je aj v `js/app.js`.

**Online odpovede hostí:** spustite `supabase/rsvp.sql` a nasaďte funkciu `rsvp` (obsah `supabase/functions/rsvp/index.ts`, **Verify JWT** vypnuté). V záložke Hostia potom **Odkazy na odpoveď** vytvorí každej pozvánke osobný odkaz (Kopírovať / Poslať) a **QR kódy na tlač**. Hosť na `odpoved.html` vidí len svoju pozvánku a potvrdí účasť, menu, alergie, alkohol, ubytovanie a odvoz do mesiaca pred svadbou; odpoveď sa sama zapíše do Hostí.

**Svadba pre hostí** (otázky a odkazy z domu, fotoaparát, hra na stene, album a film, ktorý sa zloží sám): spustite `supabase/hostia.sql` a nasaďte funkciu `hostia` (obsah `supabase/functions/hostia/index.ts`, **Verify JWT** vypnuté). Nastavuje sa v plánovači cez **Pre hostí**. Podrobný postup, skúška na mobile a výpočet miesta sú v `UKAZKA.md`.

**Zmena kódu:** v Supabase zmeňte secret `UNLOCK_PIN`. Zapamätané zariadenia ostanú odomknuté.

**Zmena hesla spoločného účtu a odhlásenie všetkých zariadení** (SQL Editor, doplňte e-mail a nové heslo, potom ho zmeňte aj v secrete `PLANNER_PASSWORD`):

```sql
update auth.users set encrypted_password = extensions.crypt('NOVÉ_HESLO', extensions.gen_salt('bf')) where email = 'E-MAIL';
delete from auth.refresh_tokens where user_id = (select id::text from auth.users where email = 'E-MAIL');
delete from auth.sessions where user_id = (select id from auth.users where email = 'E-MAIL');
```

Každé zariadenie si pri prvom odomknutí zapamätá, komu patrí. Zmeny od partnera potom vidno na Prehľade (karta „Čo zmenil/a …“) a pri položkách (štítok **Nové**, v detaile „Naposledy upravil/a“). K úlohám, položkám rozpočtu, ponukám a poznámkam sa dajú pridať **prílohy** (fotky a PDF do 20 MB, fotky sa zmenšia), uložené v súkromnom úložisku Supabase. Staršie stavy plánovača si databáza ukladá sama (najviac raz za 10 minút, 60 dní); obnovíte ich v **Záloha dát → História verzií**. Stav synchronizácie je dole na stránke. Bezplatný projekt Supabase sa po týždni bez používania uspí; v Supabase ho jedným klikom zobudíte (dáta ostanú).

## Štruktúra

```
index.html        – kostra stránky
robots.txt        – zákaz indexovania
js/lock-config.js – adresa projektu Supabase a verejný kľúč (generuje tools/nastav-kod.html)
js/lock.js        – obrazovka s kódom
tools/nastav-kod.html – nástroj na vytvorenie js/lock-config.js (otvárajte lokálne)
supabase/schema.sql – tabuľka a prístupové pravidlá pre spoločnú databázu
supabase/unlock.sql – počítadlo pokusov o odomknutie
supabase/history.sql – história verzií a obnovenie staršieho stavu
supabase/storage.sql – úložisko príloh (fotky a PDF)
supabase/notify.sql – zariadenia s upozorneniami a hodinové spúšťanie
supabase/rsvp.sql – pozvánky a odpovede hostí
supabase/hostia.sql – tabuľky, zámok a úložisko pre stránku pre hostí
supabase/functions/hostia/index.ts – stránka pre hostí (Edge Function, generuje ju tools/hostia-funkcia.mjs z js/hostia/jadro.js)
hostia.html, stena.html, starejsi.html, pre-hosti.html – stránky pre hostí, stenu, starejšieho a vás dvoch (generuje ich tools/hostia-verzia.mjs)
supabase/functions/rsvp/index.ts – odpovede hostí cez osobný odkaz (Edge Function)
odpoved.html, js/odpoved.js – stránka, kde hosť potvrdí účasť
supabase/functions/notify/index.ts – upozornenia na telefón (Edge Function)
supabase/functions/unlock/index.ts – overenie kódu (Edge Function)
sw.js             – offline režim
css/style.css     – vzhľad (farby sú premenné v :root na začiatku súboru)
js/data.js        – štartovacie dáta: sekcie a úlohy checklistu, kategórie rozpočtu, program, tabuľky
js/app.js         – celá logika aplikácie
sala.html, sala/  – 3D sála: js/ (moduly), vendor/ (three.js, Spark), tests/
tools/sala-verzia.mjs – čísla verzií súborov 3D sály
tools/claude-stranka.mjs – pripraví 3D sálu ako samostatnú stránku do Claude
tools/sala-ikony.cjs – náhľady predmetov v ponuke (sala/ikony.webp)
```

Úpravy štartovacieho checklistu robte v `js/data.js`. Prejavia sa po kliknutí na **Záloha dát → Obnoviť pôvodné dáta** (to zmaže vaše zmeny, takže najprv si stiahnite zálohu) alebo v novom prehliadači.
