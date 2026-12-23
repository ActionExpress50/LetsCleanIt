# Zvuky činností

Zvuky jsou v `public/audio/sfx/<jméno>_<číslo>.mp3`. Seznam, hlasitosti, pauzy mezi tahy a co je smyčka
je v `src/data/sfx.ts`. Úkol si je vybírá v JSONu místnosti:

```json
"sound": { "work": "broom", "crumb": "grit" }
```

Úkol bez `sound` zní jako dřív (krátké tóny ze `src/core/audio.ts`). Stejný tón zahraje i tehdy, když
soubor chybí nebo se ještě nenačetl, takže hra kvůli zvuku nikdy nespadne. Zatím má zvuky jen garáž (issue #47).

## Jak nahradit zvuk nahrávkou

1. Licence musí dovolit použití ve vydané aplikaci. Bereme jen **CC0** (Freesound, Kenney).
2. Vystřihnout jeden tah nebo úder, mono MP3, špička kolem -1 dB. Víc variant = soubory `_1`, `_2`…
   a počet ve `variants`.
3. Smyčka (`loop`) má na začátku i na konci 0,1 s navíc, hraje se jen prostředek (`LOOP_PAD`) a musí navazovat.
4. Zvuk smazat ze `scripts/generate-sfx.mjs`, jinak by ho další spuštění skriptu přepsalo.
5. Dopsat řádek do tabulky.

## Odkud zvuky jsou

| Zvuk | Kde zní | Zdroj | Licence |
|---|---|---|---|
| všechny (`hose`, `sponge`, `pump`, `metal`, `metal_pick`, `mop`, `broom`, `grit`, `clip`, `splash`, `garage_door`, `horn`, `bell`) | garáž | vytvořené skriptem `scripts/generate-sfx.mjs` | vlastní |
