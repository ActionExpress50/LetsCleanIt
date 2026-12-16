# Dětská hra na tablet – „Malý pomocníček“

Koncept a zadání prvního prototypu. Dokument slouží jako vstup pro implementaci v Claude Code.

## 1. Cíl

Hra pro pětileté dítě (holčička), ve které plní domácí úkoly v místnostech domu a na zahradě. Dítě má zažít uspokojení z proměny nepořádku v pořádek. Hra má volitelně přesahovat do reálného života (skutečné drobné úkoly).

## 2. Cílová skupina a omezení

- Věk 5 let, **neumí číst** → veškeré instrukce obrázkem a namluveným hlasem (čeština).
- Ovládání jen dotykem: tap, drag & drop, tažení prstem, podržení.
- Velké dotykové plochy (min. ~80 px), žádné drobné prvky u okrajů.
- **Žádné prohrávání, žádné časové limity, žádné reklamy, žádné nákupy.**
- Jedna místnost = 3–5 minut hraní.
- Funguje offline.
- Primárně tablet na šířku, sekundárně telefon.

## 3. Základní herní smyčka

1. Dítě vybere místnost na mapě domu.
2. Místnost je v nepořádku. Nahoře je lišta s 3–7 úkoly (ikony). Úkol může čekat na jiný (vysavač až po uklizení hraček z koberce): jeho ikona je do té doby vybledlá.
3. Hlas představí úkol („Dej nádobí do myčky!“). Tap na ikonu úkolu přehraje instrukci znovu.
4. Úkoly lze plnit v libovolném pořadí.
5. Splněný úkol → ikona se odškrtne hvězdičkou, krátká animace a zvuk.
6. Po splnění všech úkolů → místnost se „rozzáří“ (třpytky, veselá hudba), dítě dostane odměnu (samolepku).
7. Návrat na mapu.

### Zpětná vazba
- Správná akce: zvuk + drobná animace (odskok, třpytka).
- Špatná akce (např. předmět na špatné místo): předmět se jemně vrátí zpět, neutrální zvuk, **žádný trest ani chybové hlášení**.
- Nápověda: po ~10 s nečinnosti se zvýrazní, co dál (pulzující předmět, ukazující ručička).

## 4. Herní mechaniky (znovupoužitelné typy úkolů)

Každý úkol je instance jednoho z typů. Typy implementovat jako znovupoužitelné komponenty, úkoly definovat daty.

| Typ | Popis | Příklady |
|---|---|---|
| `drag` | Přetáhni předměty na cílové místo (případně podle kategorie) | nádobí do myčky, hračky do krabic podle barvy, prádlo do pračky |
| `scrub` | Drhni prstem, špína postupně mizí (maska) | mytí pánve, okna, zrcadla, auta |
| `cover` | Přejeď prstem celou plochu (procento pokrytí) | vysávání, zametání, shrabování listí |
| `hold` | Podrž prst, dokud se něco nenaplní | zalévání květin, napouštění vany |
| `sequence` | Seřaď kroky ve správném pořadí | ustlat postel, připravit svačinu |
| `count` | Polož správný počet předmětů | prostřít pro 4, 3 mrkve králíkovi |
| `sort` | Roztřiď do více cílů podle vlastnosti | třídění odpadu, prádlo podle barev, párování ponožek |

Poznámka: `sort` je rozšířený `drag` s více cíli. Lze ho implementovat jako jednu komponentu.

## 5. Místa a jejich úkoly

| Místo | Úkoly |
|---|---|
| **Kuchyň** | nádobí do myčky (`drag`), umýt pánev, která do myčky nesmí (`scrub`), utřít stůl (`scrub`), vynést koš a roztřídit plast/papír (`sort`) |
| **Obývák** | vysát koberec (`cover`), uklidit hračky do krabic podle barvy (`sort`), srovnat polštáře (`drag`), ovladač na skříňku (`drag`), narovnat shrnutý koberec (`flatten`), utřít prach (`scrub`) |
| **Koupelna** | umýt umyvadlo (`scrub`), pověsit ručníky (`drag`), uklidit kartáčky do kelímku (`drag`), napustit vanu (`hold`), vyčistit záchod: gel (`hold` s nástrojem) a štětka (`scrub`) |
| **Dětský pokoj** | ustlat postel (`sequence`), knížky do poličky (`drag`), oblečení do skříně podle druhu (`sort`) |
| **Prádelna** | třídit prádlo podle barev (`sort`), pověsit prádlo na šňůru (`drag`), párovat ponožky (`sort`) |
| **Zahrada** | zalít květiny (`hold`), sklidit mrkev a jahody (`drag`), shrabat listí (`cover`), nakrmit slepice/králíka (`count`) |
| **Garáž** | umýt auto (`scrub`), nafouknout kolo (`hold`), uklidit nářadí na stěnu podle obrysů (`drag`) |

## 6. Motivace a progrese

- **Postavička-nezbeda:** zlobivé štěně nebo kocour, který dělá nepořádek. Vysvětluje, proč se nepořádek vrací (místnosti lze hrát opakovaně), a dává dítěti roli pomocníka.
- **Mapa domu:** místnosti se postupně odemykají. Začíná se kuchyní, zahrada je „velká odměna“ na konci.
- **Samolepky:** sbírka samolepek (album). Případně dekorace do vlastního pokojíčku ve hře.
- **Most do reality (volitelné):** po dokončení místnosti se může objevit karta „A teď doopravdy: zalij kytku“. Rodič potvrdí (rodičovská brána, viz níže) → zlatá samolepka.
- **Opakované hraní:** při dalším vstupu se pozice nepořádku mírně náhodně mění.

## 7. Rodičovská část

- Přístup přes rodičovskou bránu (např. podržet tlačítko 3 s, nebo jednoduchý příklad typu „7 + 5“).
- Potvrzování reálných úkolů.
- Zapnutí/vypnutí karet s reálnými úkoly.
- Reset postupu.
- Hlasitost hudby a hlasu zvlášť.

## 8. Technické řešení

### Prototyp (MVP)
- **Webová aplikace (PWA):** HTML + JavaScript/TypeScript, herní engine **Phaser 3**.
- Instalovatelná na tablet přes „Přidat na plochu“, funguje offline (service worker + manifest).
- Bez backendu. Postup se ukládá do `localStorage`.
- Hosting: jakýkoli statický hosting (GitHub Pages apod.).

### Později (pokud se hra uchytí)
- Přechod na **Godot 4** a export jako nativní aplikace pro Android/iOS.
- Proto držet herní data (místnosti, úkoly) oddělená od kódu.

### Datový model (návrh)
Místnosti a úkoly definovat v JSON, aby šlo přidávat obsah bez změn kódu:

```json
{
  "id": "kitchen",
  "name": "Kuchyň",
  "background": "kitchen_bg.png",
  "unlockAfter": null,
  "tasks": [
    {
      "id": "dishwasher",
      "type": "drag",
      "icon": "icon_dishwasher.png",
      "voice": "kitchen_dishwasher.mp3",
      "items": ["plate1", "plate2", "cup1", "fork1"],
      "target": "dishwasher_zone"
    },
    {
      "id": "pan",
      "type": "scrub",
      "icon": "icon_pan.png",
      "voice": "kitchen_pan.mp3",
      "object": "pan",
      "threshold": 0.9
    }
  ],
  "reward": "sticker_kitchen"
}
```

### Grafika a zvuk
- Prototyp: jednoduché vektorové tvary nebo volně licencované sady (např. Kenney.nl, CC0).
- Hlas: namluvený rodičem (krátké MP3/OGG, jedna věta na soubor). Pro prototyp lze dočasně použít TTS.
- Žádná postava ani prvek převzatý z existujících pohádek či značek. Vše vlastní.

## 9. MVP – rozsah prvního kroku

**Jedna místnost: Kuchyň**, která pokryje tři mechaniky:

1. `drag`: nádobí do myčky (4–6 předmětů)
2. `scrub`: umýt pánev
3. `sort`: vynést koš a roztřídit odpad (plast / papír, 4–6 předmětů)

Plus:
- jednoduchá mapa domu s jednou odemčenou místností (kuchyň) a ostatními jako zámky,
- lišta úkolů s ikonami a odškrtáváním,
- závěrečná oslava a jedna samolepka,
- ukládání postupu do `localStorage`,
- PWA manifest + offline režim.

### Akceptační kritéria MVP
- [ ] Hra se spustí na tabletu v prohlížeči a jde přidat na plochu jako aplikace.
- [ ] Funguje bez internetu po prvním načtení.
- [ ] Všechny tři úkoly v kuchyni jdou dokončit jen dotykem, bez čtení.
- [ ] Špatně umístěný předmět se vrátí zpět bez negativní zpětné vazby.
- [ ] Po ~10 s nečinnosti se zobrazí nápověda.
- [ ] Po splnění všech úkolů proběhne oslava a přidá se samolepka.
- [ ] Postup přežije zavření a znovuotevření aplikace.
- [ ] Všechny dotykové prvky mají min. ~80 px.

## 10. Další kroky po MVP

1. Otestovat s dcerou: co ji baví, co nechápe, kde se zasekne.
2. Upravit mechaniky podle pozorování.
3. Přidat další místnosti (obývák, zahrada), mechaniky `cover` a `hold`.
4. Přidat postavičku-nezbedu.
5. Přidat rodičovskou bránu a karty s reálnými úkoly.
6. Nahrát vlastní hlas.
