# Předávka: testování hry v BlueStacks

Zadání pro session Claude Code, která běží **na počítači uživatele** a má přístup k BlueStacks přes ADB.
Předchozí session běžela v cloudu a k BlueStacks se nedostala. Tenhle dokument nese všechno, co potřebuješ vědět.

## Úkol

1. Otestovat nasazenou hru v BlueStacks (Android emulátor), jako by ji hrála pětiletá holčička na tabletu.
2. Zapsat výsledky do sekce [Výsledky testu](#výsledky-testu) na konci tohoto souboru.
3. Opravit nalezené chyby, ověřit testy, založit PR, a když projde CI, sloučit ho (viz [Pravidla](#pravidla)).
4. Znovu ověřit opravu v BlueStacks.

**Hlavní podezření:** dřív v BlueStacks nebyl slyšet hlas. Oprava (hlas z MP3 nahrávek místo syntézy
řeči prohlížeče) je nasazená v PR #2, v BlueStacks ale ještě nikdo neověřil, že funguje.

## Kontext projektu

- Hra **Malý pomocníček**: dítě uklízí místnosti domu. Neumí číst, takže vše je obrázkem a hlasem (česky).
  Žádné prohrávání, časové limity, reklamy. Detaily v `docs/KONCEPT.md`.
- Repo: https://github.com/ActionExpress50/LetsCleanIt (veřejné), větev `main` se sama nasazuje.
- **Hra běží na:** https://actionexpress50.github.io/LetsCleanIt/
- Technologie: Phaser 3 + TypeScript + Vite, PWA (offline, „Přidat na plochu“), postup v `localStorage`.
- Hotové je MVP: mapa domu, **kuchyň** se třemi úkoly, oslava, samolepka. Plán dalších fází je v `docs/ROADMAP.md`.
- Jak projekt spustit, testovat a kde co je: `README.md`. **Přečti si ho jako první.**

### Co hra dělá (pro orientaci na obrazovce)

Návrhové rozlišení je **1280×800** a hra se do okna škáluje se zachováním poměru (může mít okraje).

| Obrazovka | Co tam je (návrhové souřadnice, střed) |
|---|---|
| Úvod | velké zelené tlačítko ▶ (640, 540). Ťuknutí odemkne zvuk a na dotykovém zařízení zapne celou obrazovku |
| Mapa | karty místností: kuchyň (210, 290), obývák (490, 290)… Zamčené mají zámek. Zahrada vpravo (1110, 450). Samolepky dole |
| Kuchyň | domeček (70, 66), lišta úkolů nahoře uprostřed (3 ikony kolem x = 508 / 640 / 772, y = 66) |
| | **Myčka** vestavěná vlevo pod deskou (147, 558), otevřená: talíře do dolního koše (122, 598), hrnek a miska do horního (147, 516), vidlička a lžíce do košíčku (238, 600). Nádobí leží na lince, v dřezu a na zemi |
| | **Pánev** na lince vpravo od dřezu (845, 404): sebrat **houbičku** (736, 368) a drhnout s ní, prst sám nic neumyje (90 %) |
| | **Koše** na zemi: žlutý = plast (1052, 690), modrý = papír (1200, 690). Odpadky na lince a na zemi |

Chování:
- Při vstupu do kuchyně zazní úvodní věta a postupně všechny tři úkoly (ikony v liště při tom „hupsnou“).
- Ťuknutí na ikonu úkolu přehraje jeho instrukci znovu.
- Předmět na špatném místě se jemně vrátí (bez trestu). Splněný úkol = hvězdička v liště.
- Po ~10 s nečinnosti ukáže ručička, co dál, a zazní instrukce.
- Po všech úkolech: záblesk, konfety, fanfára, samolepka, velký domeček zpět na mapu. Pak se odemkne obývák
  (ten zatím nemá obsah, ukáže 🚧 a řekne „Tady se ještě staví…“).

### Ladicí přepínače v URL

| Parametr | Co dělá |
|---|---|
| `?debug` | panel vpravo nahoře: reset postupu, odemknout vše, splnit místnost, nápověda hned, **stav hlasu** |
| `?hint=3` | nápověda po 3 s místo 10 s |
| `?room=kitchen` | rovnou do kuchyně |
| `?mute` | bez zvuku (na test hlasu **nepoužívat**) |
| `?seed=1` | nepořádek vždy na stejném místě (opakovatelné souřadnice) |
| `?renderer=webgl` | WebGL místo výchozího Canvasu (v BlueStacks WebGL padá, viz výsledky) |

Řádek `🎙️` v ladicím panelu ukazuje, odkud jde hlas, např.
`nahrávky 6 (cs_CZ-kasandra-medium) · přehráno 4/TTS 0/chyb 0 · audio running · TTS cs: žádný (0 hlasů)`.
Správně je **přehráno > 0, chyb 0, audio running**. Zvuk sám neuslyšíš, tohle je jeho důkaz.

## Jak ovládat BlueStacks přes ADB

### Připojení

1. V BlueStacks: **Nastavení → Pokročilé → Android Debug Bridge (ADB)** zapnout. Ukáže adresu, obvykle `127.0.0.1:5555`.
   BlueStacks 16 může použít jiný port (na tomhle počítači `127.0.0.1:6610`). Zjistíš ho tak, že najdeš port,
   na kterém poslouchá proces `HD-Player` (`Get-NetTCPConnection -State Listen` + `Get-Process HD-Player`).
2. ADB: buď `adb` z Android platform-tools, nebo přibalený
   `"C:\Program Files\BlueStacks_nxt\HD-Adb.exe"` (cesta se může lišit podle verze; BlueStacks 16: `BlueStacks_polar`).
3. Lokální build místo GitHub Pages: `npx vite preview --port 4173 --host 127.0.0.1` (na Windows nutně IPv4)
   a `adb reverse tcp:4173 tcp:4173`, pak v BlueStacks `http://localhost:4173/`. Opravu tak ověříš ještě před merge.
4. Pokud se Chrome otevře v malém plovoucím okně, spusť ho s `am start --windowingMode 1 ...` nebo v titulku okna
   zvol „Full screen“.
5. Připojení a kontrola:
   ```
   adb connect 127.0.0.1:5555
   adb devices
   adb shell wm size
   adb shell getprop ro.build.version.release
   ```

### Ovládání

```
# otevřít hru (s ladicím panelem a pevným rozmístěním)
adb shell am start -a android.intent.action.VIEW -d "https://actionexpress50.github.io/LetsCleanIt/?debug&seed=1"

# ťuknutí / tažení (souřadnice v pixelech obrazovky zařízení, ne hry)
adb shell input tap X Y
adb shell input swipe X1 Y1 X2 Y2 800        # 800 ms = pomalé tažení prstem

# drhnutí: několik swipů tam a zpět přes pánev
adb shell input swipe X1 Y X2 Y 400

# screenshot (NE přes `adb exec-out ... > soubor` v PowerShellu, rozbije binární data)
adb shell screencap -p /sdcard/shot.png
adb pull /sdcard/shot.png shot.png

# konzole prohlížeče (chyby JS)
adb logcat -d -s chromium:* | findstr /i "console error"
```

Souřadnice hry → obrazovka: udělej screenshot, najdi plátno hry (má okraje, pokud poměr stran nesedí
s 1280×800) a přepočítej `x_screen = left + x_game * scale`, `y_screen = top + y_game * scale`.
Po prvním ťuknutí na ▶ se hra přepne na celou obrazovku a souřadnice se změní. Udělej nový screenshot.

Pokud BlueStacks nemá Chrome, nainstaluj ho z Play Store (výchozí prohlížeč BlueStacks nemusí umět PWA
ani WebAudio jako Chrome).

### Volitelně: přímý přístup do stránky (DevTools)

Chrome na Androidu vystavuje DevTools přes ADB. Můžeš tak číst stav hry přímo:

```
adb forward tcp:9222 localabstract:chrome_devtools_remote
```

Pak např. Playwright `chromium.connectOverCDP('http://localhost:9222')` a v otevřené stránce
`window.__pomocnicek.voiceStats`, `window.__pomocnicek.voiceLog`,
`window.__pomocnicek.game.scene.getScene('Room').debugInfo()` (pozice předmětů a stav úkolů).
Když to nepůjde, stačí ladicí panel a screenshoty.

## Testovací checklist

Hraj **bez** `?mute`. Ke každému bodu screenshot, výsledek zapiš do tabulky níže.

1. **Spuštění:** stránka se načte, úvodní obrazovka s ▶. Bez chyb v `logcat`.
2. **Celá obrazovka:** po ťuknutí na ▶ hra vyplní obrazovku na šířku. Jsou kolem velké pruhy?
3. **Mapa:** kuchyň je odemčená a pulzuje, ostatní mají zámek. Ťuknutí na zamčenou se jen zatřese.
4. **Hlas (hlavní bod):** po vstupu do kuchyně ladicí panel ukáže `přehráno` ≥ 1, pak 4, `chyb 0`, `audio running`.
   Ťuknutí na ikonu úkolu zvýší `přehráno` o 1.
5. **Myčka:** všech 5 kusů nádobí jde přetáhnout swipem do myčky. Hvězdička u ikony.
6. **Špatné místo:** talíř do modrého koše se vrátí zpět, nic se nepokazí.
7. **Třídění:** láhev, kelímek a taška do žlutého, noviny a krabice do modrého. Hvězdička.
8. **Pánev:** drhnutí swipy přes pánev špínu postupně maže. Je to pro dítě rozumně rychlé? Hvězdička.
9. **Nápověda:** s `?hint=3` se po nečinnosti objeví ručička a zazní instrukce (stav hlasu se zvýší).
10. **Oslava:** konfety, samolepka, velký domeček. Domeček vede na mapu, kuchyň má hvězdičku, obývák je odemčený.
11. **Uložení:** zavřít kartu a otevřít znovu. Postup a samolepka zůstaly.
12. **Přidat na plochu:** v menu Chrome ⋮ → „Přidat na plochu“ / „Instalovat aplikaci“. Spustit z plochy.
13. **Offline:** po prvním načtení vypnout síť (`adb shell svc wifi disable` a `adb shell svc data disable`,
    nebo režim letadlo v BlueStacks). Hra z plochy se spustí a hlas hraje. Síť pak zase zapnout.
14. **Výkon:** plynulé tažení? Trhá se drhnutí nebo konfety?

## Pokud hlas pořád nehraje

Kde hledat (kód v `src/core/audio.ts`):
- `chyb > 0`: MP3 se nepodařilo stáhnout nebo dekódovat. Zkontroluj v DevTools síť
  (`audio/tts/*.mp3`) a jestli BlueStacks Chrome umí `AudioContext.decodeAudioData` s MP3.
  Případná oprava: přidat OGG/Opus variantu v `scripts/generate-voice.mjs` a volit formát podle `canPlayType`.
- `audio suspended` / `neodemčeno`: AudioContext se neodemkl dotykem. `unlockAudio()` se volá z tlačítek a
  `pointerdown`. Možná je v BlueStacks potřeba volat `resume()` přímo v `touchend`.
- `přehráno > 0`, `chyb 0`, `running`, a přesto ticho: problém mimo hru (hlasitost BlueStacks / Windows,
  výstupní zařízení). Ověř jiným webem se zvukem.

## Pravidla

- Komunikuj s uživatelem **česky**. Komentáře v kódu a commity jsou taky česky.
- Nikdy necommituj přímo do `main`. Pracuj na vlastní větvi a založ PR.
- Před pushem spusť `npm run check` (typy, unit testy, build, e2e v Playwright). Musí projít.
- Uživatel dovolil **sloučit PR sám, když projdou testy v CI** (workflow `CI`). Po sloučení se `main` sám nasadí
  na GitHub Pages (workflow `Deploy na GitHub Pages`, ~1 min). Pak ověř opravu znovu v BlueStacks.
- Testy nikdy nevypínej ani nepřeskakuj, abys dostal zelenou.
- Nová věta, kterou hra říká, potřebuje nahrávku: `scripts/generate-voice.mjs` (návod v hlavičce souboru,
  hlas Kasandra). Unit test `voice.test.ts` hlídá, že žádná nechybí.
- Dotykové plochy aspoň 80 px (návrhových), žádné prohrávání ani chybové hlášky pro dítě.

## Výsledky testu

- Datum: 5. 12. 2026
- Verze BlueStacks / Androidu: BlueStacks Desktop 16.0.3.1018, Android 16
- Prohlížeč: Chrome 150.0.7871.187
- Rozlišení obrazovky: 1920×1080, devicePixelRatio 1,5 (stránka 1280×720 CSS px)

Ovládání: skutečné dotyky přes `adb shell input tap/swipe`, stav hry přes Chrome DevTools (`adb forward tcp:9222`).
Produkční verze (`main` před opravou) v BlueStacks **vůbec nenaběhla** (bod 1). Body 2–14 jsou proto otestované
na produkčním buildu větve s opravou (`vite preview` + `adb reverse`, stejný kód, jaký se nasadí).

| # | Bod | Výsledek | Poznámka / screenshot |
|---|---|---|---|
| 1 | Spuštění | ❌ → ✅ | Před opravou bílé plátno: WebGL renderer spadl při startu (`Framebuffer Unsupported`), GPU proces Chromu opakovaně padal. S Canvas rendererem úvod s ▶ naběhne, konzole bez chyb |
| 2 | Celá obrazovka | ✅ | Po ▶ celá obrazovka na šířku; po stranách úzké pruhy (poměr 16:10 hry na 16:9 displeji, 96 px na stranu = 5 %) |
| 3 | Mapa | ✅ | Kuchyň odemčená, ostatní se zámkem; ťuknutí na zamčený obývák nikam nevede |
| 4 | Hlas | ❌ → ✅ | Hlas z nahrávek jde (`chyb 0`, `audio running`), ale před opravou zazněla jen úvodní věta: nápověda skočila hned při vstupu a frontu vět smazala. Po opravě `přehráno 4`; ťuknutí na ikonu úkolu +1 |
| 5 | Myčka | ✅ | Všech 5 kusů nádobí swipem do myčky, hvězdička |
| 6 | Špatné místo | ✅ | Láhev do modrého koše se vrátila na původní místo, bez trestu |
| 7 | Třídění | ✅ | 3× plast do žlutého, 2× papír do modrého, hvězdička |
| 8 | Pánev | ✅ | Hotovo po 4 tazích prstem (9 % → 42 % → 72 % → 91 %), pro dítě přiměřené |
| 9 | Nápověda | ✅ (opraveno) | S `?hint=3` ručička i instrukce. Před opravou nápověda přerušovala úvod; teď přijde 3 s po konci poslední věty. Dotyk ji schová |
| 10 | Oslava | ✅ | Hvězdičky, samolepka, „Hurá! Kuchyň je krásně uklizená…“, velký domeček → mapa; kuchyň s hvězdičkou, obývák odemčený (🚧 + „Tady se ještě staví…“) |
| 11 | Uložení | ✅ | Po úplném ukončení Chromu (`am force-stop`) postup i samolepka zůstaly |
| 12 | Přidat na plochu | ⚠️ nelze v BlueStacks | Chrome hlásí stránku jako instalovatelnou (`installabilityErrors: []`, manifest bez chyb), ale v menu položku „Přidat na plochu“ / „Instalovat“ nenabízí (Chrome v BlueStacks bez přihlášených Google služeb). Ověřit na skutečném tabletu |
| 13 | Offline | ✅ | Server vypnutý → hra se načetla ze service workeru (precache 13 souborů vč. 6 MP3), v kuchyni `přehráno 4`, `chyb 0` |
| 14 | Výkon | ✅ | Canvas renderer: stálých 60 FPS při tahání, drhnutí i konfetách, žádný snímek nad 17 ms |

### Nalezené problémy a opravy

- **Bílá obrazovka v BlueStacks (WebGL).** Phaser s `Phaser.AUTO` zvolil WebGL a jeho renderer při startu spadl
  (`Error: Framebuffer status: Framebuffer Unsupported`, pak opakovaná ztráta WebGL kontextu). Žádná scéna se nespustila.
  Oprava: výchozí renderer je Canvas (`src/core/config.ts`, `src/main.ts`). Hra nepoužívá nic, co by umělo jen WebGL
  (drhnutí jde přes `RenderTexture.erase`, to Canvas zvládá). WebGL jde zapnout `?renderer=webgl`.
- **Hlas: zazněla jen úvodní věta.** Časovač nápovědy v `RoomScene.create()` startoval od `this.time.now`, jenže hodiny
  scény stojí do jejího prvního snímku na čase startu hry. Kdo strávil na úvodu a mapě přes 10 s, dostal nápovědu hned
  při vstupu: přerušila úvod a smazala frontu instrukcí. Platí pro každé zařízení, ne jen BlueStacks. Oprava: časovač
  bere čas herní smyčky (`game.loop.time`). Nový e2e test „nápověda nepřeruší úvod…“.
- **Nápověda skákala do mluvení.** Časovač běžel i během řeči, takže s krátkou prodlevou (nebo u delších vět)
  nápověda přerušila instrukce. Oprava: dokud hraje věta (`isSpeaking()`), nečinnost se nepočítá.
