# Svadba pre hostí: zadanie

Vytvor jednu mobilnú stránku, ktorú hosť otvorí cez QR kód bez appky a registrácie. Hostí je približne 100. Rob po jednej v tomto poradí:

1. NÁJDI SI MIESTO. Animácia prevedie hosťa z pohľadu na celú sálu od vchodu až k jeho stolu a stoličke, potom uvidí, kto sedí pri ňom. Má byť plynulá aj na staršom mobile: ľahká verzia bez skenu a jednoduchá náhrada, ak 3D nejde.
   QR: oboje. Osobný odkaz z pozvánky hosťa spozná rovno. Spoločný QR pri vstupe si vypýta meno.

2. SVADOBNÝ FOTOAPARÁT. 15 záberov na hosťa, počet sa dá zmeniť. Priprav 25 zábavných fotoúloh, každý hosť dostane 5 náhodných, upravíme si ich v nastaveniach. Príklad: „Odfoť niekoho, kto plače od smiechu.“
   - Pred odoslaním hosť záber vidí a môže ho zopakovať. Po odoslaní ho už nevidí ani on, iba „Uložené, uvidíš zajtra o 12:00“ a počet zostávajúcich.
   - Pred prvou fotkou mu jednou vetou povedz, kto a kedy ju uvidí.

3. ODKAZY, textové aj hlasové. Hosť si vyberie: pre všetkých, iba pre novomanželov, alebo otvoriť až na prvé výročie.

4. ODHALENIE. Fotky aj odkazy sú tajné do dňa po svadbe o 12:00 nášho času, dátum a čas sa dajú zmeniť.
   - Dovtedy hostia vidia iba počítadlo, napríklad „Už 214 tajných záberov“.
   - Zámok stráži server. Otestuj zmenu času v mobile, priamu adresu aj API.
   - Od 10:00 vieme my dvaja nevhodné veci skryť. O 12:00 sa zvyšok zverejní automaticky. Prístup správcu Supabase nám neprekáža, šifrovanie nerob.
   - Na tom istom odkaze sa spustí animácia vyvolávania fotiek v tmavej komore a potom galéria s filtrom podľa stolov a úloh. Iba pre hostí s odkazom. Autor si svoju fotku vie zmazať, my stiahneme všetko naraz.

5. ŽIVÁ STENA na projektor: čo je teraz a čo nasleduje, hra stolov, odpočet do odhalenia, počítadlo tajných záberov. Fotky ani odkazy neukazuje.

6. HRA STOLOV. Kvíz o nás, 10 otázok s výberom zo 4 možností. Otázky púšťame my alebo starejší z mobilu. Každý hosť odpovedá za svoj stôl, body stola sú priemer jeho hráčov, aby veľký stôl nemal výhodu. Poradie ide naživo na stenu. Daj ukážkové otázky, upravíme si ich.

7. PRAKTICKÉ: program, menu, odvoz, ubytovanie, želanie pesničky pre DJ-a.

8. PREKVAP MA. 5 nápadov do IDEAS.md a najlepší ako funkčná ukážka. Osobný alebo zábavný, nie ďalší formulár.

VZHĽAD: elegantný, hravý, jednotný s plánovačom. Animácia miesta má byť najkrajšia.

SÚKROMIE: spoločný QR nesmie dať zoznam hostí. Hľadanie od 3 písmen, najviac pár výsledkov, limit pokusov, ktorý nezablokuje celú sálu na jednej Wi-Fi. Alergie, kontakty, dary a poznámky sa hosťom nikdy neposielajú. Všetko kontroluj na serveri.

SLABÝ SIGNÁL: miesto a program fungujú po prvom otvorení offline. Fotky čakajú skryté v mobile, odošlú sa neskôr a po potvrdení sa z úložiska stránky zmažú.

ÚLOŽISKO: fotky zmenši v mobile. Vypočítaj miesto pre 100 hostí s 15 fotkami a hlasové odkazy a napíš, či stačí bezplatná Supabase alebo treba platenú na mesiac svadby.

PRAVIDLÁ: do rána nie som pri počítači, na nič sa nepýtaj. Pri neistote rozhodni sám a zapíš to do DECISIONS.md. Iba svoja vetva, nikdy main, žiadna živá Supabase. SQL a funkcie priprav ako súbory s postupom a otestuj lokálne s vymyslenými hosťami. Repozitár je verejný, nedávaj doň skutočné údaje. Po každej úlohe testy, commit, push a aktualizácia NEXT.md. Radšej 3 skvelé veci než 8 polovičných.

Na konci sprav UKAZKA.md: ako si každú vec vyskúšam na mobile za 5 minút a čo treba pred svadbou zapnúť. Potom sa zastav.

Doplnok k zadaniu: ostatné úlohy o plánovaní sály v NEXT.md sú zrušené. Ak v repozitári ešte nie je synchronizácia rozloženia podľa REPORT.md, ide ako prvá, mapa z nej berie polohy stolov.
