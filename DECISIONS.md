# Rozhodnutia pri 3D sále

Čo zadanie nechalo otvorené a prečo som zvolil práve toto.

## Technika

1. **three.js 0.180.0, nie najnovšia verzia.** Spark 2.4.0 (splaty) je vyvíjaný a testovaný s touto verziou. Novšie three by bolo riziko bez prínosu.
2. **Spark 2.4.0 sa sťahuje až pri prvom splate.** Má 2,8 MB a väčšina návštev ho nepotrebuje.
3. **Čistá logika je oddelená od three.js.** Rozmery, kontroly, usádzanie a výpočet podlahy sa testujú v Node bez prehliadača.
4. **Komprimované GLB:** meshopt podporujem, Draco a KTX2 nie. Vyžadovali by ďalšie dekodéry. Ukáže sa zrozumiteľná chyba s návodom.
5. **PDF je obrázok v presnej mierke (220 DPI), nie vektor.** Vlastný malý zapisovač sa zaobíde bez knižnice aj bez vkladania písma s diakritikou. Text v PDF sa preto nedá označiť.
6. **Video nahráva prehliadač** (`MediaRecorder`) v reálnom čase. Formát je MP4 alebo WebM podľa toho, čo prehliadač vie.

## Dáta

7. **Stoly pridané v 3D sa do plánovača nezapisujú.** Zadanie zakazuje meniť `S`. Dajú sa priradiť k stolu z plánovača, potom preberú jeho hostí.
8. **Zamknuté zariadenie neukáže mená ani stoly.** Inak by 3D sála obišla kód hlavnej stránky.
9. **V projekte ani v exporte `.sala` nie sú mená**, len id. Export sa dá poslať dekoratérke bez údajov hostí. PDF „bez mien“ je predvolené.
10. **Export je štandardne bez skenu** (sken má desiatky MB a je to súkromný priestor). Dá sa zapnúť.
11. **Ukážka `sala.html?ukazka` má vlastné úložisko** a vymyslených hostí, takže sa ňou nedá nič pokaziť.

## Správanie

12. **Najužšia ulička 60 cm medzi obsadenými stoličkami, voľno pred dverami 120 cm.** Sú to východiskové hodnoty na plánovanie, nie norma; obe sa dajú zmeniť. Aplikácia o predpisoch nič netvrdí a píše to pri kontrole.
13. **Varianty výzdoby zdieľajú nábytok.** Porovnáva sa výzdoba, nie rozloženie; presun stola platí vo všetkých variantoch.
14. **Mená hostí v 3D vidno do 9,5 m od kamery,** v pohľade zhora vždy. Pri pohľade na celú sálu by sa prekrývali.
15. **Steny medzi kamerou a sálou sa skrývajú samy**, dá sa to vypnúť.
16. **Pohľady a prepínače sa cez „späť“ nevracajú**, vracajú sa len zmeny sály.
17. **Overovanie skenu ide cez vymyslený chybný sken** (iná mierka, náklon, diery, zvlnená podlaha, zvyšky nábytku). Skutočný sken v repozitári nie je a nesmie byť.
18. **Splat sa pred klikaním bodov zarovná automaticky na mesh** (asi na 15 cm), aby sa rovnaké body ľahko hľadali. Presné zarovnanie robia až body používateľa.
19. **Nerovnosti podlahy skenu do 6 cm sa vyhladia len vizuálne.** Súbor ani merania sa nemenia.
20. **Pri prechádzke a porovnaní variantov sa bočný panel skryje**, aby scéna mala celú plochu.
21. **Na telefóne sa sála na šírku otočí** dlhšou stranou dohora, inak by bola príliš malá.
22. **Spodná lišta na telefóne má priehľadnosť 0,999.** Obchádza chybu Chromia, ktorá pri nepriehľadnej lište odreže vrch plátna.

## Vlastná záložka a rozšírená ponuka

23. **3D sála je v menu ako záložka, no ostáva samostatnou stránkou.** 3D knižnice sa tak nesťahujú, kým ju neotvoríte.
24. **Scén môže byť viac, prvá si nechala pôvodné úložisko.** Staršie rozloženie sa teda nestratí. Zrušený import po sebe nenechá prázdnu scénu.
25. **Splat funguje aj bez GLB.** Podlaha a rozmery sa odhadnú z bodov, preto sprievodca upozorní, keď nevyzerajú ako skutočná sála.
26. **Zostavy sú skupiny predmetov.** Prvý klik vyberie celú skupinu, druhý jeden kus. Vnútri skupiny sa nehlásia úzke uličky ani výzdoba cez seba, skutočné prekrytie nábytku áno.
27. **Koberec a lupienky môžu ležať pod čímkoľvek**, kontrola ich preto neporovnáva.
28. **Hotový štýl prepíše aj výzdobu jednotlivých stolov**, aby výsledok sedel. Vráti sa jedným krokom späť.
29. **Náhľady v ponuke sú jeden vopred nakreslený obrázok** (80 kB), nie živé 3D. Panel je tak rýchly aj na telefóne.
30. **Všetky nové modely sú vlastný kód**, bez cudzích súborov a licencií.
31. **Priestor z fotky je kváder.** Štyri rohy jednej steny a rozmery určia polohu fotoaparátu, fotka sa potom premietne na steny a strop. Funguje bez Claude, rohy sa označia ručne. Rozmery sú odhad a aplikácia to hovorí.
32. **Čo na fotkách nevidno, doplní sa farbou steny v rovnakej výške.** Nič sa nevymýšľa. Podlaha sa z fotky štandardne neberie, lebo by na nej zostal rozmazaný nábytok.
33. **Rozpoznanie fotky, slovné úpravy a predmety cez Claude fungujú len na stránke v Claude** a len po kliknutí. Vtedy sa fotka alebo rozloženie odošle Claude na účet používateľa. Mená hostí sa neposielajú. Na bežnom webe tieto tlačidlá nie sú a nič sa neodosiela.
34. **Odpoveď od Claude sa berie ako nedôveryhodný vstup**: prejde rovnakou kontrolou ako súbor projektu, neznáme príkazy sa zahodia a celá úprava je jeden krok späť.
35. **Stránka v Claude je kópia, ktorú pripraví `tools/claude-stranka.mjs`.** Má vlastné úložisko a s plánovačom na webe ani so Supabase nie je prepojená. Hostia sa prenášajú súborom zálohy, z ktorého si nechá len mená, účasť a stoly.
36. **Spoločná je vždy jedna scéna a zdieľa sa až po kliknutí na „Zdieľať“.** Nič sa neodošle samo a ostatné scény ostávajú v prehliadači. Druhé zariadenie ju otvorí ako novú scénu, takže sa nič neprepíše.
37. **Súbeh úprav:** zmeny rôznych predmetov sa spoja. Pri tom istom predmete platí neskoršia zmena a používateľ dostane správu. Steny, dvere a okná sa berú vždy ako celok.
38. **Skeny, fotky stien a nastavenia zobrazenia sa neposielajú**, v spoločnom riadku nie sú ani mená.

## Svadba pre hostí

39. **Jedna funkcia `hostia` a samostatné tabuľky.** Doterajšie funkcie ani tabuľky sa nemenia. Pravidlá sú v `js/hostia/jadro.js`, z neho sa vygeneruje súbor na nasadenie, a tie isté pravidlá používa aj ukážka bez servera.
40. **Zámok drží databáza podľa svojich hodín.** Tabuľky aj súbory sú zavreté pre hostí aj pre váš spoločný účet. Obsah vydá až po termíne, takže nepomôže posunúť čas v mobile, poznať adresu ani volať server priamo.
41. **Šifrovanie nie je**, podľa zadania. Kto má vlastnícky prístup do Supabase (vy), technicky vidí súbory v správe projektu. V aplikácii ich nevidíte.
42. **Bez dátumu svadby ostáva všetko zamknuté.** Termín odhalenia skôr než v deň svadby platí iba v skúšobnom režime, ktorý sa v deň svadby sám vypne.
43. **Vy dvaja vidíte zábery 2 hodiny pred hosťami**, teda od 10:00. Ak nespravíte nič, o 12:00 sa zverejnia samy.
44. **Odkazy na prvé výročie nemajú zadné dvierka.** Do výročia vidíte len ich počet. Riziko: projekt Supabase musí dovtedy existovať. Bezplatný sa pri nečinnosti pozastaví, preto ho treba občas otvoriť alebo obnoviť.
45. **Oneskorené fotky sa prijmú ešte 7 dní po odhalení.** Mobil bez signálu tak nepríde o nič. Fotiť sa dá od začiatku dňa svadby.
46. **Spoločný QR ukáže iba miesto a program.** Menu a ubytovanie vidí hosť len cez osobný odkaz. Cez spoločný QR sa dá vybrať aj cudzie meno, overiť sa to bez hesla nedá. Preto tam nič súkromné nie je a cudziu fotku takto zmazať nejde.
47. **Limity sú hlavne na zariadenie.** 20 hľadaní za 10 minút na mobil, spoločný strop pre celú Wi-Fi je taký vysoký, že naň 100 hostí nenarazí.
48. **Vchod sú najširšie dvere v rozložení sály.** Bez dverí sa použije stred najdlhšej steny. Cesta obchádza stoly a drží sa od stien.
49. **Bez zdieľanej sály z 3D sa ukáže orientačná mapa** podľa plánu v plánovači a stránka to povie.
50. **3D sa pustí iba tam, kde ho mobil zvládne.** Inak, a pri vypnutých animáciách v systéme, je kreslená mapa s cestou. Mapa je vidno hneď, 3D sa načíta nad ňou.
51. **Hosťom tykáme**, vám dvom vykáme.
52. **Body v hre stolov: 100 za správnu odpoveď,** rýchlosť sa neráta. Skóre stola je priemer tých, čo hrali, takže malý stôl nie je v nevýhode. Odpoveď sa nedá zmeniť a správna sa do mobilov pošle až po vyhodnotení.
53. **Stena nikdy nedostane fotky ani odkazy,** ani po odhalení. Server jej posiela len program, hru a počty.
54. **Vyvolaný album platí jeden odkaz naveky, adresy súborov nie.** Platia hodinu a mobil si pýta nové.
55. **Knižnica na QR kódy je súčasťou repozitára** (qrcode-generator, MIT), nič sa neťahá z cudzej adresy.
56. **Z prekvapení je hotová svetelná vlna,** ostatné sú v `IDEAS.md`.
57. **Synchronizácia si po pripojení dočíta stav.** Zmena uložená v okamihu, keď sa druhé zariadenie ešte pripájalo, k nemu predtým prišla až po prepnutí okna.
58. **Svadba s mobilom vo vrecku.** Spoločný QR, miesto, program, hra v mobiloch a svetelná vlna sú vypnuté, nie zmazané. Vypnuté veci odmieta aj server. Zapnúť sa dajú v Pre hostí → Časti navyše.
59. **Čo sa dá, presunulo sa domov:** otázky o vás, odkaz a pesnička. Na svadbe ostáva len fotoaparát.
60. **5 záberov a 1 úloha namiesto 15 a 5.** Staré predvolené čísla sa prepnú samy, vlastné nastavenie ostane.
61. **Fotka sa odovzdá sama po 4 sekundách,** aby hosť nemusel nič potvrdzovať. Dovtedy ju môže odfotiť znova.
62. **Hra beží na stene, nie v mobiloch.** Ukazuje, čo hostia tipovali doma. Posúva ju starejší, klávesnica pri stene alebo beží sama. Stena dostane správnu odpoveď až vo chvíli, keď ju má ukázať.
63. **Mená na stene:** len traja najlepší (pri rovnosti najviac šiesti). Ostatní nie, nech sa nikto nehanbí.
64. **Otázky treba schváliť,** kým ich hostia uvidia. Vzorové sú vymyslené a nesmú odísť omylom.
65. **Skúšobné sú iba fotky a hra.** Pred svadbou bez skúšky vzniknúť nemôžu. Odkazy, tipy a pesničky sú vždy skutočné, skúšobný album ich neukáže a vymazanie skúšky sa ich nedotkne. Odhalenie sa skúša tlačidlom „o 2 minúty“.
66. **Film sa skladá v prehliadači každého hosťa,** nie na serveri. Nič to nestojí, nič sa nikam neposiela a všetci vidia rovnaký strih.
67. **Výber do filmu:** najprv dostane miesto každý autor, až potom niekto druhé. Rozmazané, tmavé a takmer rovnaké zábery idú nabok, v záverečnej mozaike sú všetky. Tváre sa nerozpoznávajú.
68. **Hudba je vlastná,** vypočíta sa z vašich mien a dátumu. Známu pieseň by sme bez licencie nemohli ani použiť, ani zdieľať.
69. **Vo filme sú len krstné mená** a len odkazy pre všetkých. Odkazy iba pre vás dvoch a skryté fotky sa doň nedostanú, ani keď ho púšťate vy.
70. **Dlhé odkazy sa neskracujú.** Text nad 190 znakov a hlas nad 26 sekúnd ostanú v albume, do filmu nejdú.
71. **Čas záberu je čas odfotenia,** aj keď sa pre slabý signál odoslal neskôr. Inak by ranné odosielanie pomiešalo kapitoly.
72. **Video sa ukladá v 720p** cez WebCodecs a vlastný zapisovač MP4 bez knižnice. Kde to nejde, nahrá sa počas prehrávania.
