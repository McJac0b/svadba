# Skenovanie sály: postup na jednu stranu

**So sebou:** telefón s appkou Scaniverse (nabitý, aspoň 5 GB voľných), zvinovací meter alebo laserový merač, papierová páska, tento papier.

## Pred skenovaním

1. Zapnite všetky svetlá, zatiahnite závesy proti priamemu slnku.
2. Odsuňte, čo sa dá, zo stredu sály. Zvyšok sa dá v aplikácii skryť.
3. Nalepte na podlahu **dva krížiky z pásky** čo najďalej od seba (ideálne 5 m a viac) a odmerajte ich vzdialenosť. Z nej sa nastaví mierka.
4. Zavrite dvere do chodby. Zrkadlá a veľké sklá zakryte alebo skenujte zboku.

## Kontrolné rozmery (zapíšte v metroch)

| Čo | Rozmer |
|---|---|
| Vzdialenosť krížikov na podlahe (**mierka**) | ______ m |
| Dĺžka sály, stena po stenu | ______ m |
| Šírka sály, stena po stenu | ______ m |
| Výška stropu (najnižšie miesto) | ______ m |
| Šírka hlavných dverí | ______ m |
| Šírka druhých dverí | ______ m |
| Stĺp: rozmer a vzdialenosť od dvoch stien | ______ m |
| Pódium alebo bar: šírka × hĺbka × výška | ______ m |
| Stôl sály: priemer alebo dĺžka × šírka, počet miest | ______ m |

Odfoťte aj zásuvky, vypínače a miesto pre DJ.

## Skenovanie

1. V Scaniverse zvoľte režim na veľký priestor. Ak appka ponúka **Mesh** aj **Splat**, urobte **oba skeny**. Dôležitejší je mesh, z neho sú rozmery.
2. Začnite v rohu a choďte **pomaly pozdĺž stien** dokola, telefón vo výške pŕs, 1,5 až 3 m od steny.
3. Druhé kolo prejdite stredom sály a zaberte podlahu aj spodok stien.
4. Nech sa zábery prekrývajú aspoň do polovice. Neotáčajte sa rýchlo na mieste, netočte proti oknu.
5. Skončite tam, kde ste začali. Pozrite si sken ešte v sále; ak chýba kus steny alebo podlahy, zopakujte ho.

## Export a nahratie

1. Mesh exportujte ako **GLB**, splat ako **SPZ** (alebo PLY). Preneste ich do Macu cez AirDrop.
2. V plánovači otvorte záložku **3D sála** a súbor nahrajte alebo pretiahnite do okna. GLB a splat môžete vybrať naraz.
3. Ak rozmery sedia, stačí **Použiť sken**. Presnejšie to bude cez **Nastaviť mierku a orez**: skontrolujte podlahu, kliknite na dva krížiky a zadajte odmeranú vzdialenosť, orežte okolie, uložte.
4. Pravítkom hore **premerajte dvere a dĺžku sály** a porovnajte s tabuľkou. Rozdiel do 5 cm na celej sále je v poriadku. Pri väčšom dajte **Upraviť** a zadajte mierku z dlhšej vzdialenosti.
5. Ak máte iba splat, funguje aj sám, mesh je však na meranie presnejší. K meshu splat pridáte cez **Pridať splat (SPZ, PLY)** a zarovnáte aspoň 3 rovnakými bodmi, najlepšie rohmi v rôznej výške.

Limity: GLB do 400 MB a 6 miliónov trojuholníkov, splat do 500 MB. Plynulý pohyb čakajte skôr do 120 MB a 2 miliónov trojuholníkov. Skeny **nikdy nedávajte do repozitára**, je verejný.
