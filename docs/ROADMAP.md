# Osnova projektu a plán

Navazuje na [KONCEPT.md](KONCEPT.md). Stav: ✅ hotovo · 🟡 rozpracováno · ⬜ čeká.

## Technické rozhodnutí

| Oblast | Volba | Proč |
|---|---|---|
| Engine | **Phaser 3** + TypeScript | podle konceptu; dotyk, tweeny, částice, render textury pro drhnutí |
| Build | **Vite** | rychlý dev server, `--host` pro tablet ve Wi-Fi |
| PWA | **vite-plugin-pwa** (Workbox) | manifest + service worker = „Přidat na plochu“ a offline |
| Data | JSON v `src/data/` | obsah bez změn kódu, přenositelné do Godotu |
| Uložení | `localStorage`, verzované (`pomocnicek.progress.v1`) | bez backendu; poškozená data hru neshodí |
| Hlas | MP3 vygenerované Piper TTS (hlas Kasandra), přehrávané přes WebAudio; syntéza prohlížeče jen jako záloha → později MP3 od rodiče | syntéza řeči v prohlížeči na BlueStacks a části tabletů nemluví |
| Grafika | kreslená kódem přes Canvas 2D (`src/art/`), případně později PNG | žádné licence, offline, stejné klíče textur |
| Testy | Vitest (logika) + Playwright (hraní „prstem“) | akceptační kritéria jsou automatické testy |
| Hosting | GitHub Pages přes Actions | zdarma, statické, HTTPS (nutné pro PWA) |

Návrhové rozlišení **1280×800** (tablet na šířku), škálování `FIT`. Všechny dotykové plochy ≥ 80 px
v návrhových jednotkách. Na telefonu se úměrně zmenší, viz bod „Telefon“ níže.

## Architektura

```
Boot ─▶ Title (▶ odemkne zvuk, celá obrazovka) ─▶ Map ─▶ Room(roomId)
                                                  ▲          │
                                                  └─ oslava ◀┘
```

- **RoomScene** je jedna obecná scéna. Z JSONu vytvoří lištu úkolů a pro každý úkol komponentu podle `type`.
- **Task** (abstraktní): `create()`, `getHint()`, `forceComplete()`, `describe()`; hlásí `onActivity` a `onComplete`.
- **Mechaniky** jsou samostatné třídy: `DragTask` (drag i sort), `ScrubTask`, `CoverTask`. Další typy přibydou jako nové třídy.
  Nástroj (houbička, prachovka, vysavač) je společný `ToolView`.
- **core/** neobsahuje Phaser, proto se dá testovat v Node: `progress`, `coverage` (měření umytí/vysátí),
  `idle` (nápověda), `validate` (kontrola dat), `random` (nepořádek s „semínkem“).

## Fáze 0: Základ projektu ✅

- ✅ Vite + TS + Phaser 3, struktura složek, datový model
- ✅ PWA manifest, ikony, service worker (offline po prvním načtení)
- ✅ Testovací prostředí: dev server pro tablet ve Wi-Fi, ladicí URL přepínače a `?debug` panel
- ✅ Unit testy + e2e testy, CI na každý push, nasazení na GitHub Pages

## Fáze 1: MVP Kuchyň 🟡

- ✅ Mapa domu: kuchyň odemčená, ostatní místnosti zamčené (zámek, zatřesení)
- ✅ Lišta úkolů s ikonami, tap = zopakuj instrukci, splněno = hvězdička
- ✅ `drag`: nádobí do myčky (5 předmětů)
- ✅ `scrub`: umýt pánev (práh 90 %)
- ✅ `sort`: odpadky plast / papír (žlutý / modrý koš)
- ✅ Špatné místo = předmět se jemně vrátí, neutrální zvuk
- ✅ Nápověda po 10 s nečinnosti (ručička + pulzování + zopakování věty)
- ✅ Oslava (záblesk, konfety, fanfára) + samolepka, uložení postupu
- ✅ Nepořádek se při každé hře mírně posune
- ✅ Hlas z nahrávek (funguje i bez českého hlasu v zařízení a offline)
- ⬜ **Otestovat na skutečném tabletu** (výkon, TTS hlas, fullscreen, Přidat na plochu na Androidu i iPadu)
- ⬜ Otestovat s dcerou (viz checklist níže)

### Akceptační kritéria MVP → automatický test

| Kritérium | Ověřeno |
|---|---|
| Spustí se v prohlížeči, jde přidat na plochu | e2e `manifest umožní přidat na plochu` + ručně na tabletu |
| Funguje bez internetu po prvním načtení | e2e `funguje offline po prvním načtení` |
| Všechny tři úkoly jdou dokončit jen dotykem | e2e `celá kuchyň jde dohrát jen dotykem…` |
| Špatný předmět se vrátí bez negativní odezvy | e2e `špatně položený předmět se vrátí zpět` |
| Nápověda po ~10 s nečinnosti | e2e `po nečinnosti se ukáže nápověda…` + unit `IdleTracker` |
| Oslava + samolepka | e2e (stav `celebrated`, samolepka v postupu) |
| Postup přežije zavření a znovuotevření | e2e (reload) + unit `progress` |
| Dotykové prvky ≥ 80 px | unit `data.test.ts` (validátor) + konstanty v UI |

### Checklist pro test s dítětem

- Pozná bez vysvětlení, že se má na kuchyň na mapě ťuknout?
- Pochopí z hlasu, co má dělat? Ťuká na ikony v liště, aby slyšela instrukci znovu?
- Zvládne táhnout předmět, nebo ho „pouští“ cestou? (→ větší tolerance cílů)
- Drhnutí: baví ji, nebo je to moc dlouhé? (→ `threshold`, `brushRadius` v JSONu)
- Kdy se zasekla a pomohla nápověda? Není 10 s moc / málo? (→ `?hint=`)
- Chce kuchyň hrát znovu?

## Fáze 2: Úpravy podle testování ⬜

- Ladění velikostí, tolerancí, délky úkolů a hlasových vět podle pozorování
- Případně „magnet“: předmět blízko správného cíle se přitáhne sám
- Hlasitost hudby/hlasu, jemná podkresová hudba

## Fáze 3: Nové mechaniky a místnosti 🟡

- ✅ `cover`: vysávání koberce vysavačem (měří se celá elipsa koberce, `CoverageGrid.markEllipseDirty`);
  stejná mechanika poslouží pro zametání a hrabání listí
- ✅ `flatten`: narovnat shrnutý kraj tahem přes přehyb (koberec; později ubrus, deka)
- ✅ `hold`: podrž prst, něco se plní. Ovládání (kohoutek napouští vanu, pumpička) nebo nástroj (konev nad kytkou);
  hladina stoupá (`level`), nebo se objeví hotový obrázek (`fade`)
- ✅ **Koupelna**: podržet kohoutek a napustit vanu (`hold`), kachničky do vany (`drag` s `after`, plavou a pohupují se),
  kartáčky a pasta do kelímku na poličce (`drag`, kelímek jako krabice), ručníky na věšák (`drag` s `placedSprite`:
  na háčku visí), houbičkou umýt zubní pastu z umyvadla (`scrub`, 2 tahy). Záchod se na ťuknutí spláchne.
  - ✅ Vyčistit záchod: nalít modrý gel z lahve (`hold` s nástrojem, `pour: gel`), pak vydrhnout štětkou
    (`scrub` s `after`); záchod se sám spláchne a gel odplaví. Vanová baterie s teplou a studenou vodou
    (`control.parts`). Efekty: okno (přiletí ptáček), kaktus (zalije ho mráček), umyvadlo (napustí se
    a samo vypustí), šampon spadne do vany (`src/ui/BathroomLife.ts`).
- ✅ **Obývák**: hračky do krabic podle barvy (`sort`, krabice `box`), polštáře na gauč (`drag` s místy `slots`),
  prachovkou utřít prach z televize (`scrub` s `dirt: dust`), vysát koberec (`cover`). Odemkne se po kuchyni.
  - ✅ Ovladač od televize na skříňku (`drag`), shrnutý koberec narovnat tahem (`flatten`).
  - ✅ Vysavač čeká, až z koberce zmizí hračky a polštáře a koberec je narovnaný (`after` v datech úkolu).
  - ⬜ Otestovat s dcerou: pozná barvy krabic? Nebaví vysávání moc dlouho? (→ `threshold`, `brushRadius` v JSONu)
- ✅ **Kuchyň, delší úklid**: umyté nádobí z myčky se uklízí dál (`drag` s druhou fází `then`: talíře a miska
  do skříňky `cupboard`, hrnky na věšáček, příbory do šuplíku `drawer`); pánev se myje krok za krokem
  (`wash`: houbička → opláchnout pěnu s bylinkami pod kohoutkem → utřít kapky utěrkou → pověsit na háček)
  - Nové věty kroků zatím nemají nahrávku (nahrávky jsou doplněk, ne povinnost: bez nich se čte syntézou)
- ✅ `sequence`: předměty jdou na místo popořadě (ustlat postel); jinak se vrátí a správný poskočí
- ✅ **Dětský pokoj**: ustlat postel popořadě (prostěradlo, polštář, peřina, zajíček), knížky do poličky (postaví se
  hřbetem), oblečení do otevřené skříně (šaty a tričko na tyč na ramínka, kalhoty a svetr složené do police; skříň
  se pak zavře), pastelky do krabičky na stolku, houbičkou smýt čmáranice ze zdi. Noční lampička na ťuknutí
  ztmaví pokoj, rozsvítí hvězdičky a zahraje ukolébavku.
- ✅ **Prádelna**: krabici s práškem podržet nad šuplíkem pračky (`hold` s nástrojem), špinavé prádlo do pračky
  (cíl `washer`: dvířka se zavřou, za okénkem se točí prádlo v pěně, pračka se třese, cinkne) a vyprané pověsit na šňůru
  na kolíčky (druhá fáze `then` s `thenSprite`), ponožky do párů na lavičce (`sort`), vyžehlit zmačkanou košili
  (`cover` se `style: iron`: žehlička syčí a páří). Kočička v košíku se na ťuknutí probudí a mňoukne.
- ✅ **Garáž**: hadicí opláchnout bláto z auta (`hold` s nástrojem na hadici, místa `clear` mizí), pak auto vydrhnout
  houbičkou (`scrub` s `after`: dokud je auto od bláta, houbička nedrhne), pumpičkou nafouknout obě pneumatiky kola
  (`hold` s pístem `pump`), nářadí pověsit na desku do jeho obrysu (`sort`), koštětem zamést piliny (`cover` se
  `style: broom`, až je nářadí ze země). Rádio na ťuknutí zahraje písničku a létají z něj noty.
- ✅ **Zahrada** (poslední místnost): konví zalít tři svadlé kytičky, až rozkvetou a usmějí se (`hold` s nástrojem),
  jablíčka ze stromu do košíku a jahody ze záhonu do misky (`sort`), hráběmi shrabat listí z trávníku (`cover` se
  `style: rake` a `crumbSprite: leaves`), nakrmit králíčka přesně třemi mrkvičkami z pěti (`count`, cíl `eat`:
  mrkvička doletí do pusy, králíček chroupe a na cedulce se rozsvítí puntík). Z ptačí budky na ťuknutí vylétne ptáček.
- ✅ **Velká odměna**: po uklizení posledního kousku domu se na mapě setmí, vyjede duha, vystoupá zlatý pohár,
  kolem něj přiletí všechny samolepky, bouchají ohňostroje a hraje fanfára. Pohár pak zůstane na mapě vedle alba
  a oslavu pustí znovu.

## Fáze 4: Postavička a motivace ⬜

- Nezbeda (štěně / kocour): úvodní animace „udělal nepořádek“, reakce na úspěch
- Album samolepek jako samostatná obrazovka
- Dekorace vlastního pokojíčku

## Fáze 5: Rodičovská část ⬜

- ✅ Reset celého domu: tlačítko v rohu úvodu, smaže až podržení 3 s (`src/ui/ResetHouse.ts`)
- Rodičovská brána (podržet 3 s + jednoduchý příklad)
- Karty „A teď doopravdy“ + potvrzení rodičem → zlatá samolepka
- Zapnout/vypnout reálné úkoly, hlasitost hudby a hlasu zvlášť
  (`Progress.settings` už je připravené)

## Fáze 6: Vlastní obsah ⬜

- Nahrát vlastní hlas (MP3 / OGG, jedna věta na soubor, `voice.file` v JSONu)
- Vlastní kresby / fotky místo kreslených textur (stejné klíče textur, PNG má přednost)
- Telefon: větší relativní velikost prvků na malé obrazovce

## Později

- Přechod na Godot 4 a nativní aplikace: data v `src/data/` se dají převzít beze změny.
