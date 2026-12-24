# Zvuky činností

Zvuky jsou v `public/audio/sfx/<jméno>_<číslo>.mp3`. Seznam, hlasitosti, pauzy mezi tahy a co je smyčka
je v `src/data/sfx.ts`. Úkol si je vybírá v JSONu místnosti:

```json
"sound": { "work": "broom", "crumb": "grit" }
```

Předměty v tažení mohou mít každý svůj zvuk podle toho, z čeho jsou. Zazní tiše při zvednutí a naplno, když
předmět dopadne na místo (do koše až na dně):

```json
{ "id": "jar", "sprite": "jar", "target": "glass", "sound": "glass" }
```

Dvířka myčky, skříňka, šuplík a víka košů mají zvuk rovnou v `src/tasks/targets.ts`.

Úkol bez `sound` zní jako dřív (krátké tóny ze `src/core/audio.ts`). Stejný tón zahraje i tehdy, když
soubor chybí nebo se ještě nenačetl, takže hra kvůli zvuku nikdy nespadne. Zatím má zvuky garáž a kuchyň (issue #47).

## Jak přidat nebo vyměnit zvuk

1. Licence musí dovolit použití ve vydané aplikaci. Bereme jen **CC0** a ověřujeme ji na stránce zvuku.
2. Nahrávku uložit jako `<číslo z Freesoundu>.mp3` do složky mimo repozitář.
3. V `scripts/cut-sfx.mjs` zapsat, odkud kam se stříhá. Jeden střih = jeden tah nebo úder = jedna varianta.
   Počet variant musí sedět s `variants` v `src/data/sfx.ts`.
4. `node scripts/cut-sfx.mjs <složka> <zvuk>` vystřihne, ořízne dunění, srovná hlasitost a uloží mono MP3.
   Smyčku (`loop`) sám prolne, aby navazovala, a na oba konce přidá 0,1 s (`LOOP_PAD`).
5. Dopsat řádek do tabulky.

Zvuk houbičky, hadru a koště začne s každým tahem ruky (`HandStrokes`). `turnGap` je nejkratší pauza při
obratu, `gap` pauza při dlouhém tahu jedním směrem.

## Odkud zvuky jsou

Všechno jsou nahrávky z Freesoundu pod licencí
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (autora není nutné uvádět, ale víme, komu
poděkovat). Licence ověřené na stránkách zvuků 23. 12. 2026. Stříhalo se z náhledových MP3, které jdou
stáhnout bez účtu.

| Zvuk | Kde zní | Nahrávka |
|---|---|---|
| `hose` | voda z hadice | [Morphagene Carwash Reel.wav](https://freesound.org/people/makenoisemusic/sounds/536154/), makenoisemusic |
| `hose_end` | hadice se pustí a dokape | [water spray in plastic bucket fill from hose with nozzle.wav](https://freesound.org/people/kyles/sounds/452663/), kyles |
| `splash` | voda steče z auta na zem | [Spilling Water On The Floor](https://freesound.org/people/altfuture/sounds/174637/), altfuture |
| `sponge` | mytí auta houbičkou | [Squeaky window cleaner.wav](https://freesound.org/people/Jim%20Goad/sounds/272477/), Jim Goad |
| `pump` | pumpička na kolo | [J8_pumping tire.mp3](https://freesound.org/people/Iamgiorgio/sounds/371838/), Iamgiorgio |
| `clip` | hadička zacvakne na ventilek | [Transport truck roll up door open - close edited.wav](https://freesound.org/s/403715/), douglasbruce |
| `metal_pick` | zvednutí nářadí | [toolbox automobile workshop.wav](https://freesound.org/people/ruicustodio/sounds/143906/), ruicustodio<br>[wrenches_rustle_clank.wav](https://freesound.org/people/vibe_crc/sounds/59322/), vibe_crc |
| `metal` | pověšení nářadí | [toolbox automobile workshop.wav](https://freesound.org/people/ruicustodio/sounds/143906/), ruicustodio<br>[wrenches_thrown_or_dropped.wav](https://freesound.org/people/vibe_crc/sounds/59323/), vibe_crc |
| `mop` | vytírání hadrem | [Escoba barriendo / broom sweeping water](https://freesound.org/people/yetcop/sounds/252646/), yetcop |
| `broom` | koště | [Broom 1.mp3](https://freesound.org/people/Hope-Sounds/sounds/500023/), Hope-Sounds |
| `grit` | smetené piliny a kamínky | [Gravel Impacts and Falls.wav](https://freesound.org/people/lolamadeus/sounds/179341/), lolamadeus |
| `garage_door` | vrata (ťuknutí) | [Garage Door Opening Manually.](https://freesound.org/people/Tom_Kaszuba/sounds/658071/), Tom_Kaszuba |
| `garage_slam` | vrata dopadnou | [J4_Garage_Door.mp3](https://freesound.org/people/Iamgiorgio/sounds/371852/), Iamgiorgio |
| `garage_bounce` | vrata při dovření poskočí | [Transport truck roll up door open - close edited.wav](https://freesound.org/s/403715/), douglasbruce |
| `bird` | ptáček za vraty | [Birds Chirping 02](https://freesound.org/people/swiftoid/sounds/182502/), swiftoid |
| `mouse` | myška v krabici (ťuknutí) | [Mouse Squeaks.wav](https://freesound.org/people/shyguy014/sounds/463789/), shyguy014 |
| `horn` | klakson (ťuknutí na auto) | [Car Horn Honk.wav](https://freesound.org/people/DeVern/sounds/349922/), DeVern |
| `bell` | zvonek na kole (ťuknutí) | [Traditional Bicycle Bell.wav](https://freesound.org/people/trpete/sounds/688055/), trpete |
| `plate` | talíře a miska | [Plates Set Down.wav](https://freesound.org/people/davjanus/sounds/420440/), davjanus |
| `cup` | hrnky | [Ceramic Plate Set Down.wav](https://freesound.org/people/bbrocer/sounds/382643/), bbrocer |
| `cutlery` | vidlička a lžíce | [Silverware / Cutlery Clinking Sound](https://freesound.org/people/olehenriksen/sounds/771253/), olehenriksen |
| `plastic` | plastová láhev a kelímek od jogurtu | [crushing empty plastic water bottle by hand - 3](https://freesound.org/people/FOSSarts/sounds/762416/), FOSSarts |
| `bag` | igelitový sáček | [Crumpling Plastic](https://freesound.org/people/OwlStorm/sounds/151216/), OwlStorm |
| `paper` | noviny | [newspaper_rustle.wav](https://freesound.org/people/rambler52/sounds/332109/), rambler52 |
| `cardboard` | papírová krabice | [foley_Cardboard Box Drop.wav](https://freesound.org/people/ittou/sounds/465451/), ittou |
| `glass` | skleněná láhev a sklenice | [Beer bottles clinking inside a box](https://freesound.org/people/jmayoff/sounds/253338/), jmayoff |
| `dw_open`, `dw_close` | dvířka myčky | [Dishwasher Door.wav](https://freesound.org/people/RutgerMuller/sounds/50705/), RutgerMuller |
| `dw_run` | myčka myje | [Dishwasher in use - Recorded stereo at 5 cm](https://freesound.org/people/Lowtr/sounds/734818/), Lowtr |
| `cupboard_open`, `cupboard_close` | skříňka v kuchyni a skříň v dětském pokoji | [big cabinet doors open and close.wav](https://freesound.org/people/lartti/sounds/511934/), lartti |
| `drawer_open`, `drawer_close` | šuplík na příbory | [Wooden Drawer Opening/Closing.mp3](https://freesound.org/people/bmusic92/sounds/232933/), bmusic92 |
| `lid_open` | víko koše se zvedne | [Trash Can Slams Denoised 01](https://freesound.org/people/loganzsound/sounds/873434/), loganzsound |
| `lid_close` | víko koše klapne | [Trash Can Slams Denoised 02](https://freesound.org/people/loganzsound/sounds/873435/), loganzsound |
| `pan_pick` | zvednutí pánve | [Pots and Pans Clatter 1](https://freesound.org/people/OwlStorm/sounds/209002/), OwlStorm |
| `pan` | pánev na háčku a v dřezu | [metal banging- high pitch](https://freesound.org/people/morganveilleux/sounds/390000/), morganveilleux |
| `scrub` | drhnutí pánve houbičkou | [Sanding_a_Piece_Of_Wood.wav](https://freesound.org/people/CapsLok/sounds/204948/), CapsLok<br>[fabric rubbing / pulling](https://freesound.org/people/dynamique/sounds/554561/), dynamique |
| `tap` | voda z kohoutku | [Water_Sink.wav](https://freesound.org/people/tec_studio/sounds/107116/), tec_studio |
| `cloth` | utírání pánve utěrkou | [fabric rubbing / pulling](https://freesound.org/people/dynamique/sounds/554561/), dynamique |
| `tick` | hodiny na zdi (ťuknutí) | [Clock tick 1.mp3](https://freesound.org/people/TheHiraHira/sounds/442647/), TheHiraHira |
