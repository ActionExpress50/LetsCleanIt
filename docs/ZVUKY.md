# Zvuky činností

Zvuky jsou v `public/audio/sfx/<jméno>_<číslo>.mp3`. Seznam, hlasitosti, pauzy mezi tahy a co je smyčka
je v `src/data/sfx.ts`. Úkol si je vybírá v JSONu místnosti:

```json
"sound": { "work": "broom", "crumb": "grit" }
```

Úkol bez `sound` zní jako dřív (krátké tóny ze `src/core/audio.ts`). Stejný tón zahraje i tehdy, když
soubor chybí nebo se ještě nenačetl, takže hra kvůli zvuku nikdy nespadne. Zatím má zvuky jen garáž (issue #47).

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
| `sponge` | mytí auta houbičkou | [Washing and scrubbing.wav](https://freesound.org/people/Kuvainraastaja/sounds/337769/), Kuvainraastaja<br>[Squeaky window cleaner.wav](https://freesound.org/people/Jim%20Goad/sounds/272477/), Jim Goad |
| `pump` | pumpička na kolo | [J8_pumping tire.mp3](https://freesound.org/people/Iamgiorgio/sounds/371838/), Iamgiorgio |
| `clip` | hadička zacvakne na ventilek | [Transport truck roll up door open - close edited.wav](https://freesound.org/s/403715/), douglasbruce |
| `metal_pick` | zvednutí nářadí | [toolbox automobile workshop.wav](https://freesound.org/people/ruicustodio/sounds/143906/), ruicustodio<br>[wrenches_rustle_clank.wav](https://freesound.org/people/vibe_crc/sounds/59322/), vibe_crc |
| `metal` | pověšení nářadí | [toolbox automobile workshop.wav](https://freesound.org/people/ruicustodio/sounds/143906/), ruicustodio<br>[wrenches_thrown_or_dropped.wav](https://freesound.org/people/vibe_crc/sounds/59323/), vibe_crc |
| `mop` | vytírání hadrem (dvě vrstvy) | [Sponge and cloth.wav](https://freesound.org/people/Alexbuk/sounds/391116/), Alexbuk<br>[Escoba barriendo / broom sweeping water](https://freesound.org/people/yetcop/sounds/252646/), yetcop |
| `broom` | koště | [Escoba barriendo / broom sweeping water](https://freesound.org/people/yetcop/sounds/252646/), yetcop |
| `grit` | smetené piliny a kamínky | [Gravel Impacts and Falls.wav](https://freesound.org/people/lolamadeus/sounds/179341/), lolamadeus |
| `garage_door` | vrata (ťuknutí) | [Garage Door Opening Manually.](https://freesound.org/people/Tom_Kaszuba/sounds/658071/), Tom_Kaszuba |
| `garage_slam` | vrata dopadnou | [J4_Garage_Door.mp3](https://freesound.org/people/Iamgiorgio/sounds/371852/), Iamgiorgio |
| `garage_bounce` | vrata při dovření poskočí | [Transport truck roll up door open - close edited.wav](https://freesound.org/s/403715/), douglasbruce |
| `bird` | ptáček za vraty | [Birds Chirping 02](https://freesound.org/people/swiftoid/sounds/182502/), swiftoid |
| `mouse` | myška v krabici (ťuknutí) | [Mouse Squeaks.wav](https://freesound.org/people/shyguy014/sounds/463789/), shyguy014 |
| `horn` | klakson (ťuknutí na auto) | [Car Horn Honk.wav](https://freesound.org/people/DeVern/sounds/349922/), DeVern |
| `bell` | zvonek na kole (ťuknutí) | [Traditional Bicycle Bell.wav](https://freesound.org/people/trpete/sounds/688055/), trpete |
