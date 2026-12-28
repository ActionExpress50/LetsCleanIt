# Vydání na Google Play

Hra je zabalená do Android aplikace přes [Capacitor](https://capacitorjs.com/): celá hra je přibalená
v aplikaci, běží bez internetu a aplikace nežádá žádná oprávnění. Podepsaný balíček (AAB) pro Google Play
staví GitHub Actions, takže na počítači nepotřebuješ Android Studio.

| Co | Kde |
|---|---|
| Jméno, ID aplikace, verze, kontakt | [`app.config.json`](../app.config.json): jediné místo, odkud to bere web, titulní obrazovka i Android |
| Android projekt | `android/` (Capacitor 9, cílí na Android 17 / API 37, funguje od Androidu 8) |
| Build AAB + testovací APK | GitHub → **Actions → Android build → Run workflow** |
| Zásady ochrany soukromí | `privacy.html`, na webu `https://actionexpress50.github.io/LetsCleanIt/privacy.html` |
| Ikona, hlavní obrázek, snímky obrazovky | `npm run build && node scripts/make-icons.mjs && node scripts/store-screenshots.mjs` → složka `store/` |

> **ID aplikace** (`io.github.actionexpress50.letscleanit`) se po prvním nahrání do Google Play už nedá změnit.
> Jméno hry měnit jde kdykoli: přepiš `name` a `shortName` v `app.config.json`.

---

## Postup krok za krokem

### 1. Účet vývojáře (jednou)

1. [play.google.com/console](https://play.google.com/console) → osobní účet (*Personal*), poplatek 25 USD.
2. Ověření totožnosti (doklad) a ověření telefonu. Play Console tě taky požádá o přihlášení
   v aplikaci **Play Console** na Android telefonu (ověření zařízení).
3. U osobního účtu platí: než hru pustíš všem, musí ji **12 testerů** mít nainstalovanou v uzavřeném
   testu **14 dní v kuse** (viz krok 7). Začni proto sbírat testery hned: potřebuješ jejich
   e-maily k účtům Google, kterými se přihlašují v Obchodě Play na Androidu.

### 2. Podepisovací klíč (jednou, na tvém počítači)

Klíčem se podepisuje každý balíček, který nahraješ. Google si pak aplikaci přepodepíše vlastním klíčem
(*Play App Signing*), takže tvůj klíč je jen „nahrávací“ a při ztrátě jde přes podporu Google vyměnit.
Stejně ho ale **zálohuj a nikomu nedávej**, do repa nikdy nepatří (`.gitignore` ho blokuje).

Potřebuješ `keytool`, je součástí Javy. Ve Windows nejjednodušeji v PowerShellu:

```powershell
winget install EclipseAdoptium.Temurin.21.JDK
```

Pak otevři **nové** okno PowerShellu, přejdi do složky, kam si klíč uložíš (ne do repa!), a spusť:

```powershell
keytool -genkeypair -v -keystore letscleanit-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

- Zeptá se na heslo (zvol silné a ulož si ho do správce hesel) a na jméno, organizaci, město…
  Stačí vyplnit jméno a zemi `CZ`, zbytek můžeš odentrovat. Nakonec potvrď `yes` (nebo `ano`).
- Vznikne soubor `letscleanit-upload.jks`. **Zálohuj ho** (správce hesel, flashka).

### 3. Klíč do GitHubu (jednou)

Na GitHubu v repu: **Settings → Secrets and variables → Actions → New repository secret**. Vytvoř čtyři:

| Name | Hodnota |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | obsah klíče převedený na text, viz příkaz níže |
| `ANDROID_KEYSTORE_PASSWORD` | heslo z kroku 2 |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | stejné heslo jako výše (keytool ho používá pro obojí) |

Text pro `ANDROID_KEYSTORE_BASE64` dostaneš do schránky v PowerShellu ve složce s klíčem:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\letscleanit-upload.jks")) | Set-Clipboard
```

a pak ho jen vložíš (Ctrl+V) do pole *Secret*.

### 4. Postavit aplikaci

1. GitHub → **Actions → Android build → Run workflow** (větev `main`) → **Run workflow**.
2. Za pár minut je hotovo. Dole na stránce běhu v části **Artifacts** jsou dva ZIPy:
   - `…-google-play-aab`: uvnitř `.aab` pro Google Play (podepsaný, pokud jsou secrets z kroku 3),
   - `…-test-apk`: uvnitř `.apk` k vyzkoušení. **BlueStacks:** přetáhni APK do okna BlueStacks
     (nebo tlačítko *Install APK*). Na tabletu: otevři soubor a povol instalaci z neznámého zdroje.
3. Každý běh má vlastní číslo verze (`versionCode` = číslo běhu), takže Google Play přijme každý nový build.
   Verzi, kterou uvidí lidé (`1.0.0`), měníš v `app.config.json` (`versionName`).

### 5. Založit aplikaci v Play Console

**Vytvořit aplikaci**: název (viz `app.config.json`), výchozí jazyk **čeština – cs-CZ**,
**Hra**, **Zdarma**, zaškrtni prohlášení.

> Zdarma je napořád: placenou se aplikace už udělat nedá (hra zdarma bez reklam je v pořádku).

### 6. Vyplnit „Obsah aplikace“ (App content)

V levém menu **Zásady → Obsah aplikace**. Doporučené odpovědi (hra nic nesbírá, nemá reklamy ani nákupy):

| Sekce | Odpověď |
|---|---|
| **Zásady ochrany soukromí** | `https://actionexpress50.github.io/LetsCleanIt/privacy.html` (stránka se nasadí po merge do `main`) |
| **Přístup k aplikaci** | Všechny funkce jsou dostupné bez zvláštního přístupu (žádné přihlášení) |
| **Reklamy** | Ne, aplikace neobsahuje reklamy |
| **Hodnocení obsahu** | Dotazník IARC: e-mail, kategorie **Hra**; na všechny otázky (násilí, strach, sex, hazard, vulgarismy, drogy, komunikace mezi uživateli, sdílení polohy, nákupy) **Ne** → čekej PEGI 3 |
| **Cílová skupina a obsah** | Věkové skupiny **5 let a mladší** a **6–8 let**. Tím se na hru vztahují zásady pro rodiny (*Families Policy*), které splňuje: zásady soukromí, žádné reklamy, žádné sbírání dat, žádné SDK třetích stran |
| **Bezpečnost údajů** (Data safety) | „Shromažďuje nebo sdílí vaše aplikace některý z požadovaných typů údajů?“ → **Ne**. Tím je formulář hotový |
| **Reklamní ID** | Ne, aplikace ho nepoužívá |
| **Vládní aplikace / Finanční funkce / Zdraví / Zprávy** | Ne / žádné / žádné / ne |

Pokud se u zásad pro rodiny objeví dotaz na kontaktní e-mail nebo na to, zda hra cílí na děti: ano, cílí,
je pro děti. Kontakt je `info@pulsearc.cz` (`contactEmail` v `app.config.json`, ukazuje se i na stránce se zásadami).

### 7. Uzavřený test (14 dní, 12 testerů)

1. **Testování → Uzavřené testování → Vytvořit stopu** (nebo použij výchozí *Closed testing – Alpha*).
2. **Země / oblasti:** Česko (případně i Slovensko).
3. **Testeři:** vytvoř seznam e-mailů (aspoň 12, radši 15 kvůli rezervě), ulož.
4. **Vytvořit vydání** → nahraj `.aab` z kroku 4. Play App Signing nech zapnuté (výchozí).
   Poznámky k vydání třeba: `<cs-CZ>První testovací verze.</cs-CZ>`
5. **Zkontrolovat vydání → Spustit zavádění**. První kontrola od Googlu může trvat i několik dní.
6. Po schválení zkopíruj **odkaz pro přihlášení k testu** (*Join on Android / web*) a pošli ho testerům.
   Každý tester musí: otevřít odkaz přihlášený svým účtem Google → **Stát se testerem** → nainstalovat hru
   z Obchodu Play. A **14 dní se neodhlásit** (odhlášení a nové přihlášení počítá dny od nuly).
7. Google hodnotí i to, že testeři hru opravdu hrají. Popros je, ať si ji pár dní zahrají (stačí s dětmi)
   a pošlou zpětnou vazbu přes Obchod Play nebo tobě. Nové buildy během testu můžeš nahrávat normálně.

### 8. Žádost o produkční přístup

Po 14 dnech: **Přehled (Dashboard) → Požádat o produkční přístup**. Dotazník má tři části, návrh odpovědí:

- **Test:** testery jsem získal z rodiny a mezi přáteli s malými dětmi; hru hráli s dětmi na telefonech
  a tabletech; zpětná vazba vedla k úpravám (sem napiš konkrétní změny, které z testu vzešly).
- **Cílová skupina a přínos:** hra pro děti 3–6 let o uklízení domu, učí běžné domácí činnosti (třídění,
  ukládání věcí na místo), hratelná bez čtení, bez reklam, bez nákupů, offline.
- **Připravenost:** hra je kompletní (7 místností), otestovaná automatickými testy i ručně, Families Policy splněna.

Google odpovídá obvykle do 7 dní. Pak **Produkce → Vytvořit vydání** se stejným AAB (nebo novějším).

### 9. Záznam v obchodě (Main store listing)

Vyplň kdykoli před odesláním ke kontrole. Obrázky jsou ve složce projektu `google-play/`
(vygeneruješ znovu skripty z tabulky nahoře, třeba po změně jména).

| Pole | Co dát |
|---|---|
| Název (max 30 znaků) | `Hrajeme si, uklízíme` (pod ikonou se ukáže kratší `Uklízíme`) |
| Krátký popis (max 80) | `Uklízení domu a zahrady pro malé děti. Bez reklam, bez čtení, bez internetu.` |
| Ikona 512×512 | `icon-512.png` |
| Hlavní obrázek 1024×500 | `feature-graphic.png` |
| Snímky telefonu (2–8) | `screenshots/*.png` (1920×1080) |
| Snímky tabletu 7″ a 10″ | stejné snímky (rozměr vyhovuje i tabletům) |
| Kategorie | Hry → **Vzdělávací** (případně Nenáročné) |
| Kontaktní e-mail | `info@pulsearc.cz` (povinný, ukazuje se v obchodě; stejný je v zásadách soukromí) |

**Úplný popis** (max 4000 znaků):

```
Pomoz domečku zazářit! V kuchyni čeká špinavé nádobí, v obýváku rozházené hračky, v koupelně je potřeba napustit vanu pro kachničky a na zahradě nakrmit králíčka. Za každou uklizenou místnost dostane malý pomocník samolepku a na konci ho čeká velká oslava.

Sedm míst k uklízení: kuchyň, obývák, koupelna, dětský pokoj, prádelna, garáž a zahrada. Děti myjí nádobí, třídí hračky do krabic podle barev, vysávají koberec, ustýlají postel, věší prádlo, myjí auto a sklízí jablíčka.

Pro děti od 3 do 6 let
• Hraje se bez čtení: všechno ukazují obrázky.
• Nedá se prohrát. Když si dítě neví rady, ručička mu ukáže, co dál.
• Jednoduché pohyby: přetáhnout, vydrhnout, podržet prst.

Klid pro rodiče
• Žádné reklamy a žádné nákupy v aplikaci.
• Funguje úplně bez internetu a nežádá žádná oprávnění.
• Nesbírá žádné údaje.
```

---

## Další verze

1. Změny v kódu jako obvykle (PR → merge do `main`).
2. Zvyš `versionName` v `app.config.json` (např. `1.0.0` → `1.1.0`).
3. **Actions → Android build → Run workflow**, stáhni `.aab`.
4. Play Console → příslušná stopa (test nebo produkce) → **Vytvořit vydání** → nahrát → zavést.

## Vývoj na počítači (volitelné)

Na hraní a testy stačí GitHub Actions. Kdo chce Android aplikaci stavět lokálně:
Node.js 24, [Android Studio](https://developer.android.com/studio) (2026.1.4+), pak

```bash
npm run build:android   # build hry v režimu pro aplikaci + kopie do android/
npm run android:open    # otevře projekt v Android Studiu (Run ▶ pustí na emulátoru / tabletu)
```

Podepsaný build lokálně: vytvoř `android/keystore.properties` (je v `.gitignore`):

```properties
storeFile=C:/cesta/k/letscleanit-upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

## Jak je aplikace nastavená

- **Offline a bez oprávnění:** v `AndroidManifest.xml` není ani `INTERNET`. Hra se načítá z balíčku.
- **Bez service workeru:** build `--mode android` vypne PWA (v aplikaci by jen překážel).
- **Na celou obrazovku:** systémové lišty se schovají (tahem od okraje se na chvíli ukážou) a hra se vyhne
  výřezu pro kameru (`env(safe-area-inset-*)` v `index.html`).
- **Otáčení:** na telefonu se hraje jen naležato. Na tabletu a rozloženém skládacím telefonu (kratší strana
  od 600 dp) se hra otáčí a mění velikost volně, vždy se vejde celá (`MainActivity`, `src/core/fitScreen.ts`).
  Android 16+ tam zámek orientace stejně ignoruje a Google Play ho nedoporučuje.
- **Bez `EdgeToEdge.enable()`:** knihovna uvnitř volá zastaralé `setStatusBarColor()` a spol., na které
  Google Play upozorňuje. Zobrazení bez okrajů zapíná od Androidu 15 systém sám.
- **Zpět:** na úvodu a na mapě domu hru zavře (postup zůstane uložený), při oslavě zavře oslavu.
  V místnosti nedělá nic, protože ho dítě snadno spustí tahem od okraje při přetahování věcí.
- **Postup** se ukládá do úložiště aplikace (localStorage), odinstalováním se smaže.
