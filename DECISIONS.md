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
