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

Když se má předmět zvedat potichu a zaznít až na místě (šaty na ramínku), dá se k úkolu `"sound": { "pick": false }`.

Dvířka myčky, skříňka, šuplík a víka košů mají zvuk rovnou v `src/tasks/targets.ts`.

Úkol bez `sound` zní jako dřív (krátké tóny ze `src/core/audio.ts`). Stejný tón zahraje i tehdy, když
soubor chybí nebo se ještě nenačetl, takže hra kvůli zvuku nikdy nespadne. Zvuky mají všechny místnosti (issue #47).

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
poděkovat). Licence ověřené na stránkách zvuků 23. až 26. 12. 2026. Stříhalo se z náhledových MP3, které jdou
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
| `grit` | smetené piliny a kamínky, drobky ve vysavači | [Gravel Impacts and Falls.wav](https://freesound.org/people/lolamadeus/sounds/179341/), lolamadeus |
| `garage_door` | vrata (ťuknutí) | [Garage Door Opening Manually.](https://freesound.org/people/Tom_Kaszuba/sounds/658071/), Tom_Kaszuba |
| `garage_slam` | vrata dopadnou | [J4_Garage_Door.mp3](https://freesound.org/people/Iamgiorgio/sounds/371852/), Iamgiorgio |
| `garage_bounce` | vrata při dovření poskočí | [Transport truck roll up door open - close edited.wav](https://freesound.org/s/403715/), douglasbruce |
| `bird` | ptáček za vraty, v koupelně, na zahradě a na okénku v podkroví | [Birds Chirping 02](https://freesound.org/people/swiftoid/sounds/182502/), swiftoid |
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
| `scrub` | drhnutí pánve, umyvadla a zdi houbičkou, utírání starého stolu v podkroví | [Sanding_a_Piece_Of_Wood.wav](https://freesound.org/people/CapsLok/sounds/204948/), CapsLok<br>[fabric rubbing / pulling](https://freesound.org/people/dynamique/sounds/554561/), dynamique |
| `tap` | voda z kohoutku (dřez i umyvadlo) | [Water_Sink.wav](https://freesound.org/people/tec_studio/sounds/107116/), tec_studio |
| `cloth` | utírání pánve utěrkou, prach na televizi | [fabric rubbing / pulling](https://freesound.org/people/dynamique/sounds/554561/), dynamique |
| `tick` | hodiny na zdi (ťuknutí) | [Clock tick 1.mp3](https://freesound.org/people/TheHiraHira/sounds/442647/), TheHiraHira |
| `ball` | míč | [Plastic Bouncing Ball.wav](https://freesound.org/people/Uzbazur/sounds/329684/), Uzbazur |
| `toy_car` | autíčko | [toy car - rolling hot wheels over uneven surface - left to right 01.wav](https://freesound.org/people/Anthousai/sounds/398516/), Anthousai |
| `block` | kostka, hvězdičky na skříni | [Wooden blocks falling.wav](https://freesound.org/people/sophiehall3535/sounds/245919/), sophiehall3535 |
| `plush` | medvídek, zajíček | [Soft Impact - Pillow Hit](https://freesound.org/people/KoimeMatsuchiya/sounds/872227/), KoimeMatsuchiya<br>[Hitting Bed with Pillow.wav](https://freesound.org/people/krnash/sounds/389799/), krnash |
| `duck` | kachnička | [Rubber duck toy squeaking.wav](https://freesound.org/people/panmaterac/sounds/201285/), panmaterac |
| `toy` | plastová hvězdička, šampon v prázdné vaně, raketka přistane | [LEGO Brick Fall 9](https://freesound.org/people/rioforce/sounds/233644/), rioforce<br>[Item Falling (Plastic).mp3](https://freesound.org/people/EchoCinematics/sounds/133978/), EchoCinematics |
| `pillow` | polštáře na gauč, polštář v dětském pokoji | [Hitting Bed with Pillow.wav](https://freesound.org/people/krnash/sounds/389799/), krnash |
| `remote` | ovladač na skříňku | [Picking up and Putting Down Object.wav](https://freesound.org/people/mrh4hn/sounds/426631/), mrh4hn |
| `rug_drag` | koberec se narovnává | [Clothing Rubbing Foley Sound](https://freesound.org/people/ALLANZ10D/sounds/269760/), ALLANZ10D |
| `rug` | narovnaný koberec plácne o zem | [Fluffing Blanket.wav](https://freesound.org/people/mlestn1/sounds/83235/), mlestn1 |
| `vacuum`, `vacuum_end` | vysavač, motor dobíhá | [Vacuum Cleaner.wav](https://freesound.org/people/brumbar/sounds/146200/), brumbar |
| `switch` | lampa (ťuknutí), noční lampička | [lamp click_on_off.wav](https://freesound.org/people/simosco/sounds/235540/), simosco |
| `curtain` | závěsy (ťuknutí) | [Curtains Opening or Closing 2.wav](https://freesound.org/people/RutgerMuller/sounds/51138/), RutgerMuller<br>[Curtains Opening or Closing.wav](https://freesound.org/people/RutgerMuller/sounds/51137/), RutgerMuller |
| `tv_on`, `tv_off` | televize (ťuknutí) | [On/Off Button](https://freesound.org/people/Fission9/sounds/693859/), Fission9 |
| `bath` | voda teče do vany | [pouring water into the bath (both water taps).wav](https://freesound.org/people/Zabuhailo/sounds/143245/), Zabuhailo |
| `bath_end` | voda z kohoutků doteče | [pouring water into the bath (both water taps).wav](https://freesound.org/people/Zabuhailo/sounds/143245/), Zabuhailo |
| `plop` | kachnička nebo šampon žbluňkne do vany | [water splash- small](https://freesound.org/people/morganveilleux/sounds/390005/), morganveilleux<br>[Water Splash](https://freesound.org/people/alegemaate/sounds/364700/), alegemaate |
| `toothbrush` | kartáčky a pasta v kelímku | [Pen and Pencil Falling on the Floor](https://freesound.org/people/VithorMoraes/sounds/391353/), VithorMoraes<br>[Plastic cup dropping](https://freesound.org/people/oztrum/sounds/401773/), oztrum |
| `towel` | ručníky na věšáku | [Fabric flaps](https://freesound.org/people/PelicanPolice/sounds/580967/), PelicanPolice |
| `gel` | čisticí gel do záchodu | [squirting bottle.wav](https://freesound.org/people/cognito%20perceptu/sounds/103354/), cognito perceptu |
| `toilet_brush` | drhnutí štětkou | [Sponge and cloth.wav](https://freesound.org/people/Alexbuk/sounds/391116/), Alexbuk |
| `flush` | spláchnutí záchodu | [Toilet Flushing](https://freesound.org/people/lorenzgillner/sounds/274448/), lorenzgillner |
| `window_open`, `window_close` | okno v koupelně (ťuknutí) | [opening_closing_the_window.wav](https://freesound.org/people/ondrosik/sounds/166781/), ondrosik |
| `wings` | ptáček proletí koupelnou | [G21-05-Wing Flutter.wav](https://freesound.org/people/craigsmith/sounds/438259/), craigsmith |
| `rain` | mráček zalévá kaktus | [Watering with a Watering Can.mp3](https://freesound.org/people/Bricklover/sounds/532890/), Bricklover |
| `drain` | umyvadlo se vypustí | [Water Going Down the Drain and Drips.wav](https://freesound.org/people/ProductionNow/sounds/223050/), ProductionNow |
| `sheet`, `duvet` | prostěradlo a peřina | [Thick Bed Cover Sheet Blanket Ruffle (16-44.1).wav](https://freesound.org/people/cmorris035/sounds/207274/), cmorris035 |
| `book` | knížky do poličky | [Hardcover book hitting table](https://freesound.org/people/nyxlitten/sounds/824382/), nyxlitten |
| `hanger` | šaty a tričko na tyči | [Coat Hangers .wav](https://freesound.org/people/sophiehall3535/sounds/248020/), sophiehall3535 |
| `fabric` | kalhoty a svetr do poličky | [Fabric Flapping](https://freesound.org/people/IENBA/sounds/701647/), IENBA |
| `crayon` | pastelky v penálu | [Crayons moving in Tin Box](https://freesound.org/people/wstarling/sounds/871479/), wstarling |
| `zip` | penál se zapne | [Zipper.wav](https://freesound.org/people/husky70/sounds/157289/), husky70 |
| `rocket`, `rocket_land` | raketka na poličce (ťuknutí), přistává pozpátku | [tiny_rocket.wav](https://freesound.org/people/j1987/sounds/140726/), j1987 |
| `puff` | vánek zvedne obrázek na stolku (ťuknutí) | [Whoosh.wav](https://freesound.org/people/crackles04/sounds/369698/), crackles04 |
| `rain_window` | tlumený déšť za zavřeným oknem v dětském pokoji a v prádelně (ťuknutí) | [120503 Rain on skylight window, interior (2012).wav](https://freesound.org/people/TRP/sounds/616530/), TRP |
| `powder` | prací prášek do šuplíku | [Rice Pour](https://freesound.org/people/thedapperdan/sounds/199930/), thedapperdan |
| `washer_close`, `washer_open` | dvířka pračky | [Opening_and_Closing_Washing_Machine_01.flac](https://freesound.org/people/wwstudioswastaken/sounds/616287/), wwstudioswastaken |
| `washer_run` | pračka pere | [Operate a washing machine](https://freesound.org/people/edhutschek/sounds/218199/), edhutschek |
| `iron` | žehlení | [Steam.wav](https://freesound.org/people/sniperous/sounds/365071/), sniperous, [Ironer Steam](https://freesound.org/people/BEDEEN/sounds/425046/), BEDEEN, a látka z `cloth` |
| `iron_board` | žehlicí prkno se sklapne | [Heatpress squeaking and creaking.wav](https://freesound.org/people/lolamadeus/sounds/161222/), lolamadeus |
| `meow` | kočička v košíku (ťuknutí) | [Cat Meow](https://freesound.org/people/Mafon2/sounds/436541/), Mafon2, [Cat Meow1.wav](https://freesound.org/people/steffcaffrey/sounds/262312/), steffcaffrey |
| `thunder` | tlumený hrom za oknem (ťuknutí) | [Distant Thunder.wav](https://freesound.org/people/sarson/sounds/195522/), sarson |
| `dryer_ball` | sušicí kuličky (ťuknutí) | [bola de tenis caindo.wav](https://freesound.org/people/Negraovictor/sounds/394355/), Negraovictor |
| `watering` | zalévání kytek konví | [Watering with a Watering Can.mp3](https://freesound.org/people/Bricklover/sounds/532890/), Bricklover |
| `apple_pick` | jablko se utrhne | [Twig Snap 02.wav](https://freesound.org/people/Glitchedtones/sounds/322413/), Glitchedtones, [Twig being snapped (multiple takes)](https://freesound.org/people/ZoshP/sounds/552006/), ZoshP, a listí z `leaves` |
| `apple` | jablko do košíku | [Fruit Impact 1](https://freesound.org/people/OwlStorm/sounds/209012/), OwlStorm, [Basket Creak](https://freesound.org/people/sheepfilms/sounds/202965/), sheepfilms |
| `berry` | jahoda do misky | [Grassy Footstep 4](https://freesound.org/people/OwlStorm/sounds/151235/), [Grassy Footstep 2](https://freesound.org/people/OwlStorm/sounds/151229/), OwlStorm |
| `rake` | hrabání listí | [Rustling leaves](https://freesound.org/people/Kinoton/sounds/347557/), Kinoton |
| `leaf` | lístek na hromádku, mrkvička se zvedne | [Rustling leaves](https://freesound.org/people/Kinoton/sounds/347557/), Kinoton |
| `leaves` | ptáček v jabloni a ježek v listí (ťuknutí) | [Rustling leaves](https://freesound.org/people/giddster/sounds/437356/), giddster |
| `crunch` | králíček a myška chroupou mrkvičku | [carrotnom.wav](https://freesound.org/people/j1987/sounds/106392/), j1987, [Apple crunch.wav](https://freesound.org/people/pallen33/sounds/405629/), pallen33 |
| `sniff` | ježek čenichá (ťuknutí) | [Sniffing.mp3](https://freesound.org/people/SnowFightStudios/sounds/643733/), SnowFightStudios |
| `neigh` | koník za plotem (ťuknutí) | [horse's whinny](https://freesound.org/people/Kubuzz/sounds/347036/), Kubuzz |
| `hoof` | koník za plotem (ťuknutí) | [R26-18-Foley Horse Hooves Walking.wav](https://freesound.org/people/craigsmith/sounds/481917/), craigsmith |
| `duster` | ometání pavučin prachovkou | [Broom 02.wav](https://freesound.org/people/lyndseymel/sounds/241350/), lyndseymel |
| `brush` | smetáček na víku truhly | [normal paint strokes_1-2.aif](https://freesound.org/people/acrober/sounds/86113/), acrober |
| `carpet` | smeták na koberci v podkroví | [Broom 1.mp3](https://freesound.org/people/Hope-Sounds/sounds/500023/), Hope-Sounds |
| `chest_creak` | víko truhly zavrže | [Creaking Wood 12.wav](https://freesound.org/people/Greg_Surr/sounds/590147/), Greg_Surr |
| `chest_close` | víko truhly dopadne | [Opening Antique Trunk - Latches and Opening.wav](https://freesound.org/people/OverlookHotelRecords/sounds/271378/), OverlookHotelRecords, [Wooden Chest Lid latches Close_01.wav](https://freesound.org/people/The_Frisbee_of_Peace/sounds/573650/), The_Frisbee_of_Peace |
| `bed` | stará postel zapéruje (ťuknutí) | [bed creaking.WAV](https://freesound.org/people/krb21/sounds/118605/), krb21 |
| `rocking` | houpací křeslo (ťuknutí) | [antique-rocking-chair.aif](https://freesound.org/people/alienistcog/sounds/124972/), alienistcog |
| `music_open`, `music_close` | víčko hrací skříňky (ťuknutí) | [Wooden jewellery box](https://freesound.org/people/randbsoundbites/sounds/795444/), randbsoundbites |
| `music_box` | hrací skříňka hraje Brahmsovu ukolébavku | [Music Box.wav](https://freesound.org/people/Rickbrewin/sounds/158206/), Rickbrewin |
