# Hrajeme si, uklízíme (LetsCleanIt)

Dětská hra na tablet pro pětileté dítě: uklízí v místnostech domu a na zahradě.
Bez čtení (obrázky + hlas), bez prohrávání, bez reklam, offline.

Koncept: [`docs/KONCEPT.md`](docs/KONCEPT.md) · Osnova a plán: [`docs/ROADMAP.md`](docs/ROADMAP.md) · Test v BlueStacks: [`docs/HANDOFF-BLUESTACKS.md`](docs/HANDOFF-BLUESTACKS.md) · **Google Play:** [`docs/GOOGLE-PLAY.md`](docs/GOOGLE-PLAY.md)

Jméno hry, ID aplikace a verze jsou v [`app.config.json`](app.config.json).

## Rychlý start

Potřebuješ Node.js 24.

```bash
npm install
```

```bash
npm run dev
```

Vite vypíše dvě adresy:

- `Local: http://localhost:5173/`: na počítači,
- `Network: http://192.168.x.x:5173/`: **otevři na tabletu ve stejné Wi-Fi**. Změny v kódu se na tabletu projeví hned.

## Testovací prostředí

| Kde | Jak | K čemu |
|---|---|---|
| Počítač / tablet v Wi-Fi | `npm run dev` | vývoj, okamžité změny |
| Produkční build lokálně | `npm run build`, pak `npm run preview` | ověření PWA a offline režimu |
| **GitHub Pages** | automaticky po merge do `main` | hraní na tabletu odkudkoli, „Přidat na plochu“ |
| Automatické testy | `npm run check` | vše najednou (typy, unit, build, e2e) |
| **Android aplikace** | GitHub → Actions → Android build | AAB pro Google Play + APK pro BlueStacks, viz [`docs/GOOGLE-PLAY.md`](docs/GOOGLE-PLAY.md) |

### Ladicí přepínače v URL

Přidej k adrese, např. `http://localhost:5173/?debug&hint=3`:

| Parametr | Co dělá |
|---|---|
| `?debug` | ladicí panel: reset postupu, odemknout vše, splnit místnost, nápověda hned, poslední věta a stav hlasu |
| `?hint=3` | nápověda po 3 s nečinnosti (výchozí 10 s) |
| `?room=kitchen` | rovnou do místnosti, bez úvodu a mapy (`livingroom` = obývák, `bathroom` = koupelna, `kidsroom` = dětský pokoj, `laundry` = prádelna, `garage` = garáž, `garden` = zahrada, `attic` = podkroví) |
| `?mute` | bez zvuku a hlasu |
| `?voice` | zapne mluvené komentáře – zatím jsou ve výchozím stavu utlumené, hrají jen zvukové efekty |
| `?seed=42` | nepořádek pokaždé na stejném místě |
| `?renderer=webgl` | vykreslování přes WebGL místo výchozího Canvasu (`auto` = vybere Phaser). Jen pro srovnání: WebGL na emulátorech a slabých tabletech padá a hra pak zůstane bílá |

### GitHub Pages: jednorázové nastavení

1. Na GitHubu: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Po merge do `main` se hra nasadí na `https://actionexpress50.github.io/LetsCleanIt/`.
   Jinou větev nasadíš ručně: **Actions → Deploy na GitHub Pages → Run workflow** (vyber větev).
   Pokud to Pages odmítne, povol tu větev v **Settings → Environments → github-pages**.
3. Na tabletu otevři adresu v Chrome / Safari a dej **Přidat na plochu**. Hra pak běží na celou obrazovku a funguje i bez internetu.

## Testy

```bash
npm test
```

Unit testy (Vitest): postup a ukládání, měření umytí a vysátí, validace herních dat, nápověda.

```bash
npm run test:e2e
```

E2E testy (Playwright) proti produkčnímu buildu (build udělají samy). Projdou celou kuchyň, obývák, koupelnu, dětský pokoj, prádelnu, garáž, zahradu i podkroví jen „prstem“
(tažení, drhnutí, vysávání), ověří vrácení špatně položeného předmětu, nápovědu po nečinnosti,
uložení postupu po znovuotevření, reset celého domu, offline režim a manifest.

```bash
npm run check
```

Všechno najednou. Totéž běží v CI na každý push (`.github/workflows/ci.yml`).

## Struktura

```
src/
  data/               ← OBSAH HRY (JSON), bez kódu
    house.json        mapa domu: místnosti, pořadí odemykání, samolepky
    rooms/kitchen.json úkoly kuchyně (pozice, cíle, hlasové věty)
    rooms/livingroom.json úkoly obýváku
    rooms/bathroom.json úkoly koupelny
    rooms/kidsroom.json úkoly dětského pokoje
    rooms/laundry.json úkoly prádelny
    rooms/garage.json úkoly garáže
    rooms/garden.json úkoly zahrady (poslední místnost, pak velká oslava)
    types.ts          datový model
  tasks/              ← herní mechaniky, znovupoužitelné
    Task.ts           společný základ (nápověda, dokončení)
    DragTask.ts       drag + sort + sequence + count (na cíl / do více cílů / popořadě / přesný počet)
    ScrubTask.ts      scrub (drhnutí špíny, utírání prachu)
    CoverTask.ts      cover (přejet celou plochu: vysávání koberce, žehlení, zametání)
    HoldTask.ts       hold (podrž prst, něco se plní nebo zmizí: vana, kolo, bláto pod hadicí)
    tool.ts           nástroj, se kterým se pracuje (houbička, prachovka, vysavač)
    registry.ts       typ z JSONu → komponenta
  scenes/             Boot → Title → Map → Room
  ui/                 lišta úkolů, ručička s nápovědou, efekty, tlačítka, mraky a maskot
  art/                grafika kreslená kódem (Canvas 2D): předměty, ovládání, pozadí
  core/               logika bez Phaseru (testovatelná): postup, pokrytí, nečinnost,
                      validace dat, zvuk/hlas, URL přepínače
tests/unit/           Vitest
tests/e2e/            Playwright
```

### Jak přidat obsah

- **Novou místnost:** `src/data/rooms/<id>.json` + řádek v `src/data/rooms/index.ts`. Na mapě už je (`house.json`).
  Unit test `data.test.ts` hned zkontroluje, že JSON dává smysl (cíle existují, nic není mimo obrazovku, plochy ≥ 80 px).
  Cíl přetahování může mít `"behavior"`: `"lid"` = koš s víkem (předmět propadne dovnitř),
  `"appliance"` = spotřebič, který se po naplnění zavře a pustí (myčka; oslava místnosti počká),
  `"box"` = otevřená krabice (hračka zapadne dovnitř a kouká z ní),
  bez něj předměty zůstanou vidět na cíli. `"slots"` = přesná místa, kam se předměty popořadě postaví
  (polštáře na gauči); místo může mít `"depth"` (kachnička mezi vodou a stěnou vany) a `"float": true`
  (pohupuje se na vodě). Předmět s `"placedSprite"` po uložení změní obrázek (ručník na háčku visí).
  - Místo, nad kterým dítě drží předmět, se vždycky žlutě ohraničí (`src/ui/outline.ts`): podle tvaru kresby,
    u cíle se zónami jen zóna pod předmětem. Svítí i nad špatným místem, znamená „sem to teď pustíš“.
  - `sequence` = předměty jdou na místo jen popořadě, jak jsou v `items` (ustlat postel); který ještě
    nepřišel na řadu, se vrátí a ten správný poskočí. `"behavior": "cupboard"` u úkolu bez druhé fáze
    (skříň na oblečení) se otevře hned a po uklizení zavře; zóna s `"hang": true` = věci visí z její horní hrany.
  - Úkol s `"after": ["jiný"]` počká: předmět se zatím vrátí a ukáže se, co je potřeba udělat dřív
    (kachničky až do napuštěné vany).
  - `hold`: podržet prst. Buď na ovládání (`"control"` s pohyblivým `"part"`: kohoutek se otočí,
    pumpička jezdí), nebo s nástrojem (`"tool"`: konev nad kytkou). `"spots"` = co se plní:
    `"fill": "level"` = hladina stoupá zdola, `"fade"` = postupně se objeví obrázek `"done"`.
    `"ms"` = jak dlouho držet; puštění nic nezkazí.
  - `scrub` a `cover` můžou mít `"tool"` (houbička, prachovka, vysavač): prst sám nic neumyje, dítě musí nástroj sebrat.
    `"origin": [0.5, 0.92]` = kterým bodem obrázku nástroj čistí (vysavač hubicí dole). `scrub` má `"dirt"`:
    `"grime"` (jídlo, bublinky) nebo `"dust"` (prach, obláčky). `cover` potřebuje texturu `<objekt>_dirt`
    (zašpiněná vrstva přes celý objekt).
- **Zvuky činností:** `"sound"` v úkolu a soubory v `public/audio/sfx/`, viz [docs/ZVUKY.md](docs/ZVUKY.md).
- **Hlas:** každá věta je MP3 nahrávka v `public/audio/`. Syntéza řeči prohlížeče je jen záloha,
  protože na řadě zařízení (BlueStacks, tablety bez českého hlasu) vůbec nemluví.
  - Po změně nebo přidání textu přegeneruj nahrávky (Piper TTS, běží offline):
    ```bash
    PIPER_BIN=.venv-piper/bin/piper PIPER_MODEL=cesta/cs_CZ-kasandra-medium.onnx node scripts/generate-voice.mjs
    ```
    Instalace Piperu a odkud stáhnout model je popsaná v hlavičce `scripts/generate-voice.mjs`.
    Unit test `voice.test.ts` selže, když nějaká věta nahrávku nemá.
  - **Vlastní hlas rodiče:** nahraj MP3 do `public/audio/`, v JSONu doplň `"voice": { "text": "...", "file": "kitchen_dishes.mp3" }`.
    Vlastní nahrávka má přednost před vygenerovanou.
- **Grafiku:** všechno kreslí kód v `src/art/` (Canvas 2D s přechody, stíny a obrysy, jednotný styl v `paint.ts`).
  - Předmět: položka v `objects.ts` se stejným klíčem jako `sprite` v JSONu. Rozměr textury = velikost na obrazovce.
  - Pozadí místnosti: textura `room_<id>` v `backdrops.ts` (bez ní má místnost jen barvu zdi a podlahy z JSONu).
  - Kresby místnosti: `src/art/<místnost>.ts` (rozvržení jako konstanta, např. `BATHROOM`) a řádek v `src/art/all.ts`.
  - Unit test `art.test.ts` selže, když nějaký obrázek z dat nemá kresbu.
  - Canvas renderer neumí obarvovat (tint), proto mají třpytky a konfety barevné výřezy (`frames`).
  - **Vlastní obrázky:** PNG do `public/art/` a v `BootScene.preload()` `this.load.image('plate', 'art/plate.png')`.
    Načtená textura má přednost před nakreslenou se stejným jménem.

## Zdroje a licence

- Hlas: **Kasandra** (Piper, `cs_CZ-kasandra-medium`), autor Ondřej Šimek,
  licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  [model](https://huggingface.co/rhasspy/piper-voices/tree/main/cs/cs_CZ/kasandra). Věty jsou vygenerované z tohoto modelu.
- Grafika: vlastní, kreslená kódem (`src/art/`).
