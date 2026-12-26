// Vystřihne zvuky činností z nahrávek z Freesoundu do public/audio/sfx/.
//
// Nahrávky v repozitáři nejsou, jen výsledné střihy. Všechny jsou CC0; odkazy na stránky jsou
// v docs/ZVUKY.md. Každou stáhni jako <číslo>.mp3 do jedné složky a spusť (potřebuje ffmpeg):
//   node scripts/cut-sfx.mjs <složka> [zvuk…]
// Hlasitosti ve hře a co je smyčka: src/data/sfx.ts

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/audio/sfx/', import.meta.url));
const SR = 44100;
/** Smyčka má na obou koncích kousek navíc (MP3 přidává ticho na začátek); stejné číslo je v src/data/sfx.ts. */
const LOOP_PAD = 0.1;
const PEAK = 0.89; // -1 dB

/**
 * cuts: [číslo nahrávky, začátek, délka] v sekundách, každý střih = jedna varianta. Čtvrtá položka je
 *   druhá vrstva pod zvukem: [číslo nahrávky, začátek, hlasitost vůči první].
 * hp / lp: ořez hloubek (dunění mikrofonu) a výšek v Hz. fadeIn / fadeOut v sekundách.
 * boost: o kolik dB zesílit nad špičku -1 dB; ojedinělé špičky (kapky, kamínky) se zaoblí.
 * loop: délka prolnutí konce do začátku v sekundách.
 * reverse: hotový střih se otočí, takže hraje pozpátku.
 */
const SOUNDS = {
  /** vodní trysky v myčce aut stříkají na karoserii */
  hose: { loop: 0.5, hp: 90, boost: 6, cuts: [[536154, 41.3, 4.6]] },
  /** tryska se zavře a zbytek vody dokape */
  hose_end: { hp: 200, fadeIn: 0.004, fadeOut: 0.3, boost: 6, cuts: [[452663, 60.47, 0.75]] },
  /** vlhká utěrka vrže na skle, jako houbička na umytém laku */
  sponge: { hp: 250, fadeIn: 0.03, fadeOut: 0.08, boost: 4, cuts: [[272477, 0.16, 0.32], [272477, 0.95, 0.34], [272477, 1.72, 0.36], [272477, 6.4, 0.38]] },
  /** stlačení pumpičky na kolo, vzduch zasyčí do pneumatiky */
  pump: { hp: 200, fadeIn: 0.02, fadeOut: 0.12, cuts: [[371838, 0.78, 0.44], [371838, 2.0, 0.44], [371838, 3.32, 0.44], [371838, 4.65, 0.46]] },
  /** klíč cinkne o ostatní nářadí a dozní */
  metal: { hp: 100, fadeIn: 0.003, fadeOut: 0.2, cuts: [[143906, 12.585, 0.5], [143906, 13.72, 0.5], [143906, 20.47, 0.62], [59323, 12.065, 0.8], [59323, 17.965, 0.55]] },
  /** nářadí se zvedne ze země */
  metal_pick: { hp: 150, fadeIn: 0.01, fadeOut: 0.1, cuts: [[143906, 25.26, 0.4], [143906, 18.28, 0.32], [59322, 9.83, 0.27]] },
  /** koště žene vodu po dvoře; bez výšek to zní jako mokrý hadr */
  mop: { hp: 200, lp: 5000, fadeIn: 0.08, fadeOut: 0.15, cuts: [[252646, 20.6, 0.6], [252646, 21.4, 0.55], [252646, 22.2, 0.6], [252646, 23.1, 0.55]] },
  /** tah koštětem s švihnutím na konci */
  broom: { hp: 150, fadeIn: 0.02, fadeOut: 0.12, cuts: [[500023, 0.28, 0.42], [500023, 1.27, 0.45], [500023, 2.26, 0.42], [500023, 3.17, 0.42]] },
  /** kamínky se rozsypou */
  grit: { hp: 500, boost: 9, fadeIn: 0.005, fadeOut: 0.08, cuts: [[179341, 1.2, 0.2], [179341, 8.05, 0.2], [179341, 6.05, 0.2], [179341, 12.3, 0.2]] },
  /** cvaknutí západky */
  clip: { hp: 100, fadeIn: 0.003, fadeOut: 0.08, cuts: [[403715, 19.82, 0.18]] },
  /** voda šplouchne na zem */
  splash: { hp: 150, boost: 8, fadeIn: 0.01, fadeOut: 0.3, cuts: [[174637, 1.74, 1.15]] },
  /** garážová vrata se ručně zvedají */
  garage_door: { loop: 0.3, hp: 60, cuts: [[658071, 0.95, 2.2]] },
  /** vrata dopadnou na zem */
  garage_slam: { hp: 50, fadeIn: 0.003, fadeOut: 0.25, cuts: [[371852, 1.995, 0.6]] },
  /** vrata poskočí a znovu ťuknou o zem */
  garage_bounce: { hp: 50, fadeIn: 0.003, fadeOut: 0.15, cuts: [[403715, 15.255, 0.32]] },
  /** ptáček za vraty zacvrliká */
  bird: { hp: 1000, fadeIn: 0.01, fadeOut: 0.15, cuts: [[182502, 1.93, 1.05]] },
  /** myška zapíská */
  mouse: { hp: 1500, lp: 9000, fadeIn: 0.005, fadeOut: 0.05, cuts: [[463789, 17.46, 0.8], [463789, 19.12, 0.6]] },
  /** klakson auta, krátce dvakrát */
  horn: { hp: 100, fadeIn: 0.005, fadeOut: 0.06, cuts: [[349922, 1.45, 0.56]] },
  /** zvonek na kole, dvakrát */
  bell: { hp: 200, fadeIn: 0.003, fadeOut: 0.6, cuts: [[688055, 19.52, 1.7]] },
  /** talíř se položí na dřevo */
  plate: { hp: 80, boost: 6, fadeIn: 0.003, fadeOut: 0.15, cuts: [[420440, 5.21, 0.4], [420440, 7.72, 0.4], [420440, 12.42, 0.45], [420440, 21.07, 0.45], [420440, 33.64, 0.45]] },
  /** menší keramika (hrnek, miska) cinkne výš */
  cup: { hp: 150, boost: 4, fadeIn: 0.003, fadeOut: 0.12, cuts: [[382643, 4.03, 0.3], [382643, 10.6, 0.3], [382643, 12.275, 0.4], [382643, 22.54, 0.3]] },
  /** příbor cinkne o ostatní */
  cutlery: { hp: 200, fadeIn: 0.003, fadeOut: 0.1, cuts: [[771253, 7.63, 0.35], [771253, 9.22, 0.22], [771253, 20.17, 0.35], [771253, 22.2, 0.3]] },
  /** prázdná plastová láhev se promáčkne */
  plastic: { hp: 150, boost: 6, fadeIn: 0.003, fadeOut: 0.08, cuts: [[762416, 0.17, 0.47], [762416, 1.31, 0.3], [762416, 1.54, 0.42]] },
  /** igelitový sáček zašustí */
  bag: { hp: 300, boost: 6, fadeIn: 0.03, fadeOut: 0.12, cuts: [[151216, 0.36, 0.5], [151216, 0.86, 0.55]] },
  /** noviny zašustí */
  paper: { hp: 250, boost: 6, fadeIn: 0.02, fadeOut: 0.12, cuts: [[332109, 0.18, 0.4], [332109, 2.52, 0.5], [332109, 2.8, 0.6]] },
  /** papírová krabice dopadne */
  cardboard: { hp: 70, boost: 4, fadeIn: 0.003, fadeOut: 0.12, cuts: [[465451, 3.57, 0.3], [465451, 5.93, 0.45], [465451, 8.56, 0.4]] },
  /** láhve cinknou v bedně */
  glass: { hp: 150, fadeIn: 0.003, fadeOut: 0.15, cuts: [[253338, 14.1, 0.45], [253338, 15.86, 0.45], [253338, 16.84, 0.4], [253338, 19.54, 0.55]] },
  /** západka myčky povolí a dvířka se sklopí */
  dw_open: { hp: 70, boost: 6, fadeIn: 0.01, fadeOut: 0.2, cuts: [[50705, 22.74, 0.5], [50705, 28.2, 0.55]] },
  /** dvířka myčky zaklapnou */
  dw_close: { hp: 70, boost: 8, fadeIn: 0.005, fadeOut: 0.2, cuts: [[50705, 21.81, 0.5], [50705, 26.7, 0.5]] },
  /** myčka uvnitř stříká vodu na nádobí */
  dw_run: { loop: 0.5, hp: 80, boost: 4, cuts: [[734818, 1, 6]] },
  /** dvoukřídlá skříňka se otevře */
  cupboard_open: { hp: 120, fadeIn: 0.005, fadeOut: 0.2, cuts: [[511934, 1.605, 1]] },
  /** dvířka skříňky zaklapnou */
  cupboard_close: { hp: 90, fadeIn: 0.005, fadeOut: 0.2, cuts: [[511934, 5.475, 0.6]] },
  /** dřevěný šuplík se vysune */
  drawer_open: { hp: 100, fadeIn: 0.005, fadeOut: 0.12, cuts: [[232933, 0.23, 0.36], [232933, 5.85, 0.4]] },
  /** šuplík zajede a dorazí */
  drawer_close: { hp: 80, boost: 6, fadeIn: 0.02, fadeOut: 0.15, cuts: [[232933, 0.99, 0.6], [232933, 3.66, 0.6]] },
  /** víko plastové popelnice se zvedne */
  lid_open: { hp: 80, fadeIn: 0.005, fadeOut: 0.08, cuts: [[873434, 12.8, 0.18], [873434, 13.42, 0.2], [873434, 13.94, 0.2]] },
  /** víko plastové popelnice klapne */
  lid_close: { hp: 70, boost: 4, fadeIn: 0.003, fadeOut: 0.1, cuts: [[873435, 0.02, 0.25], [873435, 1.02, 0.25], [873435, 2.11, 0.27]] },
  /** ruka přejede po látce */
  cloth: { hp: 250, lp: 6000, fadeIn: 0.05, fadeOut: 0.12, cuts: [[554561, 3.42, 0.5], [554561, 5.92, 0.5], [554561, 8.35, 0.5], [554561, 11.72, 0.45]] },
  /** pánev cinkne o háček */
  pan: { hp: 100, fadeIn: 0.003, fadeOut: 0.3, cuts: [[390000, 0.245, 0.75], [390000, 1.06, 0.39]] },
  /** pánev se zvedne z linky */
  pan_pick: { hp: 150, fadeIn: 0.005, fadeOut: 0.2, cuts: [[209002, 0.745, 0.45]] },
  /** jemné tření po hrubém dřevě a po látce; bez výšek to zní jako suchý hadr na stole */
  scrub: { hp: 200, lp: 3500, fadeIn: 0.08, fadeOut: 0.15, cuts: [[204948, 0.98, 0.31, [554561, 25.7, 1.2]], [204948, 1.67, 0.3, [554561, 28.8, 1.2]], [204948, 2.32, 0.38, [554561, 31.4, 1.2]], [204948, 7.63, 0.42, [554561, 0.95, 1.2]]] },
  /** z kohoutku teče voda do dřezu */
  tap: { loop: 0.5, hp: 150, boost: 4, cuts: [[107116, 0.5, 5]] },
  /** hodiny tiknou */
  tick: { hp: 1500, fadeIn: 0.005, fadeOut: 0.03, cuts: [[442647, 0.31, 0.12], [442647, 1.32, 0.12], [442647, 2.32, 0.12], [442647, 3.32, 0.12]] },
  /** míč dvakrát poskočí */
  ball: { hp: 80, boost: 4, fadeIn: 0.003, fadeOut: 0.12, cuts: [[329684, 0.055, 0.58], [329684, 0.41, 0.5]] },
  /** kolečka autíčka zadrkotají */
  toy_car: { hp: 300, boost: 8, fadeIn: 0.03, fadeOut: 0.12, cuts: [[398516, 1.07, 0.4], [398516, 1.5, 0.45]] },
  /** dřevěné kostky o sebe ťuknou */
  block: { hp: 100, boost: 4, fadeIn: 0.003, fadeOut: 0.08, cuts: [[245919, 0.05, 0.16], [245919, 0.205, 0.2], [245919, 0.33, 0.3]] },
  /** plyšák měkce dopadne */
  plush: { hp: 60, boost: 10, fadeIn: 0.01, fadeOut: 0.12, cuts: [[872227, 0.08, 0.28], [389799, 2.62, 0.34]] },
  /** gumová kachnička pískne */
  duck: { hp: 500, lp: 9000, fadeIn: 0.01, fadeOut: 0.08, cuts: [[201285, 1.76, 0.44], [201285, 3.08, 0.42], [201285, 3.96, 0.4]] },
  /** plastová hračka cvakne o ostatní */
  toy: { hp: 150, boost: 4, fadeIn: 0.003, fadeOut: 0.08, cuts: [[233644, 0.275, 0.2], [133978, 0.18, 0.32]] },
  /** polštář dopadne na gauč */
  pillow: { hp: 60, boost: 6, fadeIn: 0.03, fadeOut: 0.15, cuts: [[389799, 0.55, 0.4], [389799, 1.62, 0.32], [389799, 3.38, 0.35]] },
  /** ovladač se položí na skříňku */
  remote: { hp: 100, boost: 6, fadeIn: 0.003, fadeOut: 0.08, cuts: [[426631, 6.16, 0.2]] },
  /** koberec se táhne po podlaze */
  rug_drag: { loop: 0.4, hp: 250, lp: 3500, boost: 4, cuts: [[269760, 14.3, 2.4]] },
  /** narovnaný koberec plácne o zem */
  rug: { hp: 50, boost: 4, fadeIn: 0.06, fadeOut: 0.2, cuts: [[83235, 0.5, 0.5]] },
  /** vysavač */
  vacuum: { loop: 0.5, hp: 70, boost: 2, cuts: [[146200, 7.8, 4.2]] },
  /** motor vysavače dobíhá */
  vacuum_end: { hp: 70, boost: 2, fadeIn: 0.03, fadeOut: 0.8, cuts: [[146200, 12.1, 1.9]] },
  /** vypínač lampy cvakne */
  switch: { hp: 150, boost: 4, fadeIn: 0.003, fadeOut: 0.08, cuts: [[235540, 0.34, 0.2], [235540, 4.13, 0.2], [235540, 10.22, 0.2]] },
  /** závěsy přejedou po garnýži */
  curtain: { hp: 200, lp: 8000, fadeIn: 0.04, fadeOut: 0.2, cuts: [[51138, 0.42, 0.75], [51138, 2.34, 0.75], [51137, 2.9, 0.75]] },
  /** tlačítko staré televize: zapnout a vypnout */
  tv_on: { hp: 150, boost: 4, fadeIn: 0.003, fadeOut: 0.1, cuts: [[693859, 0.03, 0.26]] },
  tv_off: { hp: 150, boost: 4, fadeIn: 0.003, fadeOut: 0.1, cuts: [[693859, 1.09, 0.22]] },
  /** z obou kohoutků teče voda do vany */
  bath: { loop: 0.5, hp: 90, boost: 4, cuts: [[143245, 37, 6]] },
  /** kohoutky se zavřou a zbytek vody doteče */
  bath_end: { hp: 150, boost: 8, fadeIn: 0.02, fadeOut: 0.6, cuts: [[143245, 68.4, 1.6]] },
  /** něco malého žbluňkne do vody */
  plop: { hp: 120, boost: 8, fadeIn: 0.003, fadeOut: 0.15, cuts: [[390005, 0.285, 0.55], [364700, 0.035, 0.45], [390005, 0.465, 0.4]] },
  /** kartáček ťukne o kelímek a o ostatní kartáčky */
  toothbrush: { hp: 200, boost: 6, fadeIn: 0.002, fadeOut: 0.08, cuts: [[391353, 0.243, 0.18, [401773, 0.012, 0.6]], [391353, 0.468, 0.38, [401773, 0.012, 0.6]], [391353, 1.28, 0.42, [401773, 0.012, 0.6]]] },
  /** ručník se plácnutím rozvine */
  towel: { hp: 80, boost: 6, fadeIn: 0.01, fadeOut: 0.15, cuts: [[580967, 1.79, 0.4], [580967, 3.62, 0.5], [580967, 8.13, 0.45]] },
  /** hustý gel se vymačkává z lahve */
  gel: { hp: 200, lp: 7000, boost: 4, fadeIn: 0.02, fadeOut: 0.12, cuts: [[103354, 0.05, 0.4], [103354, 1.86, 0.5], [103354, 3.17, 0.4]] },
  /** mokrý hadr čvachtá ve vodě, jako štětka v míse */
  toilet_brush: { hp: 200, lp: 6000, boost: 8, fadeIn: 0.05, fadeOut: 0.15, cuts: [[391116, 1.66, 0.45], [391116, 12.2, 0.45], [391116, 12.62, 0.45], [391116, 16.85, 0.45]] },
  /** páčka cvakne a záchod spláchne */
  flush: { hp: 70, boost: 6, fadeIn: 0.01, fadeOut: 1, cuts: [[274448, 0.05, 3.3]] },
  /** okno se otevře */
  window_open: { hp: 80, boost: 4, fadeIn: 0.01, fadeOut: 0.2, cuts: [[166781, 1.1, 0.75]] },
  /** okno se zavře a klika zaklapne */
  window_close: { hp: 80, boost: 6, fadeIn: 0.05, fadeOut: 0.2, cuts: [[166781, 4.2, 0.75]] },
  /** ptáček zatřepotá křídly */
  wings: { hp: 200, boost: 6, fadeIn: 0.05, fadeOut: 0.2, cuts: [[438259, 7.15, 0.62], [438259, 8.95, 0.8]] },
  /** kapky z konve, jako malý deštík */
  rain: { loop: 0.5, hp: 250, cuts: [[532890, 3, 5]] },
  /** voda z umyvadla odteče a zabublá v odpadu */
  drain: { hp: 180, boost: 6, fadeIn: 0.1, fadeOut: 0.4, cuts: [[223050, 0.35, 1.8]] },
  /** prostěradlo se rozprostře po posteli */
  sheet: { hp: 200, lp: 9000, boost: 6, fadeIn: 0.12, fadeOut: 0.25, cuts: [[207274, 0.4, 0.95], [207274, 2.15, 0.7]] },
  /** peřina měkce žuchne na postel */
  duvet: { hp: 80, lp: 8000, boost: 8, fadeIn: 0.05, fadeOut: 0.25, cuts: [[207274, 10.02, 0.75], [207274, 12.55, 0.65]] },
  /** knížka ťukne o dřevo */
  book: { hp: 70, boost: 6, fadeIn: 0.003, fadeOut: 0.12, cuts: [[824382, 1.425, 0.3], [824382, 7.49, 0.3], [824382, 10.535, 0.3]] },
  /** ramínko cinkne na tyči */
  hanger: { hp: 200, boost: 4, fadeIn: 0.003, fadeOut: 0.12, cuts: [[248020, 1.875, 0.35], [248020, 2.82, 0.42], [248020, 3.665, 0.35]] },
  /** oblečení se složí */
  fabric: { hp: 100, lp: 9000, boost: 6, fadeIn: 0.05, fadeOut: 0.2, cuts: [[701647, 9.86, 0.5], [701647, 12.25, 0.55]] },
  /** pastelka zachrastí mezi ostatními */
  crayon: { hp: 200, boost: 6, fadeIn: 0.005, fadeOut: 0.1, cuts: [[871479, 5.82, 0.35], [871479, 20.72, 0.3], [871479, 24.47, 0.3], [871479, 29.4, 0.35]] },
  /** zip na penálu */
  zip: { hp: 150, boost: 4, fadeIn: 0.05, fadeOut: 0.03, cuts: [[157289, 1.65, 0.65]] },
  /** malá raketka vyletí a zapíská */
  rocket: { hp: 200, boost: 2, fadeIn: 0.02, fadeOut: 0.6, cuts: [[140726, 0.02, 1.3]] },
  /** raketka přistává: stejný zvuk pozpátku */
  rocket_land: { reverse: true, hp: 200, boost: 2, fadeIn: 0.02, fadeOut: 0.6, cuts: [[140726, 0.02, 1.3]] },
  /** vánek se zvedne a zase utichne */
  puff: { hp: 150, lp: 1500, fadeIn: 0.6, fadeOut: 1, cuts: [[369698, 3, 2.4]] },
  /** déšť bubnuje venku na sklo; bez výšek zní tlumeně, jako za zavřeným oknem */
  rain_window: { loop: 0.5, hp: 120, lp: 1500, boost: 4, cuts: [[616530, 20.3, 5]] },
  /** prací prášek se sype do šuplíku */
  powder: { loop: 0.4, hp: 400, lp: 7000, boost: 4, cuts: [[199930, 1.5, 3]] },
  /** dvířka pračky zaklapnou */
  washer_close: { hp: 70, boost: 6, fadeIn: 0.01, fadeOut: 0.2, cuts: [[616287, 1.3, 0.5], [616287, 4.57, 0.5], [616287, 8.32, 0.5]] },
  /** západka povolí a dvířka pračky se otevřou */
  washer_open: { hp: 80, boost: 4, fadeIn: 0.01, fadeOut: 0.2, cuts: [[616287, 2.84, 0.5], [616287, 7.215, 0.45]] },
  /** pračka pere, prádlo se převaluje v bubnu */
  washer_run: { loop: 0.5, hp: 90, lp: 7000, boost: 6, cuts: [[218199, 154.4, 3.8]] },
  /** žehlička přejede po látce a sykne pára */
  iron: { hp: 300, lp: 7000, fadeIn: 0.2, fadeOut: 0.4, cuts: [[365071, 0.5, 0.9, [554561, 3.42, 0.7]], [425046, 3.6, 0.85, [554561, 5.92, 0.7]], [425046, 21, 0.9, [554561, 8.35, 0.7]]] },
  /** žehlicí prkno se sklapne a cvakne */
  iron_board: { hp: 80, boost: 6, fadeIn: 0.003, fadeOut: 0.2, cuts: [[161222, 7.97, 0.75]] },
  /** kočička krátce mňoukne */
  meow: { hp: 200, fadeIn: 0.01, fadeOut: 0.1, cuts: [[436541, 0.01, 0.55], [262312, 0.02, 0.55]] },
  /** hrom v dálce, tlumeně za zavřeným oknem */
  thunder: { hp: 60, lp: 1200, boost: 8, fadeIn: 0.05, fadeOut: 0.9, cuts: [[195522, 5.66, 1.6], [195522, 7.2, 1.6]] },
  /** sušicí kulička měkce poskočí */
  dryer_ball: { hp: 80, boost: 6, fadeIn: 0.003, fadeOut: 0.1, cuts: [[394355, 2.365, 0.25], [394355, 3.05, 0.25], [394355, 3.55, 0.22]] },
  /** voda z konve kropí záhon */
  watering: { loop: 0.5, hp: 200, boost: 4, cuts: [[532890, 4.2, 4]] },
  /** stopka jablka křupne a listí na větvi zašustí */
  apple_pick: { hp: 300, lp: 8000, boost: 8, fadeIn: 0.003, fadeOut: 0.2, cuts: [[322413, 0.23, 0.42, [437356, 5.38, 0.7]], [552006, 3.07, 0.42, [437356, 2.6, 0.7]], [552006, 13.93, 0.42, [437356, 5.45, 0.7]]] },
  /** jablko lehce ťukne a proutí košíku zapraská; bez hloubek, ať to nezní jako buben */
  apple: { hp: 400, lp: 7000, boost: 6, fadeIn: 0.004, fadeOut: 0.15, cuts: [[209012, 0.108, 0.3, [202965, 3.25, 0.9]], [209012, 0.108, 0.3, [202965, 3.5, 0.9]], [209012, 0.108, 0.3, [202965, 5.05, 0.9]]] },
  /** jahoda měkce dosedne mezi ostatní */
  berry: { hp: 250, lp: 5000, boost: 4, fadeIn: 0.02, fadeOut: 0.1, cuts: [[151235, 0.13, 0.2], [151229, 0.07, 0.12]] },
  /** hrábě ženou suché listí po trávě */
  rake: { hp: 300, lp: 7000, boost: 4, fadeIn: 0.12, fadeOut: 0.2, cuts: [[347557, 10.2, 0.55], [347557, 11.2, 0.55], [347557, 7.6, 0.55]] },
  /** pár lístků zašustí */
  leaf: { hp: 400, lp: 9000, boost: 6, fadeIn: 0.03, fadeOut: 0.12, cuts: [[347557, 2.27, 0.26], [347557, 11.45, 0.26], [347557, 4.9, 0.28]] },
  /** listí na větvi nebo na hromádce se zatřese */
  leaves: { hp: 300, lp: 9000, boost: 4, fadeIn: 0.05, fadeOut: 0.35, cuts: [[437356, 5.3, 0.9], [437356, 2.45, 0.9]] },
  /** mrkvička křupne a žvýká se */
  crunch: { hp: 150, lp: 10000, boost: 10, fadeIn: 0.005, fadeOut: 0.12, cuts: [[106392, 0.025, 0.35], [405629, 2.57, 0.42], [405629, 4.26, 0.4]] },
  /** ježek čenichá */
  sniff: { hp: 700, lp: 9000, boost: 6, fadeIn: 0.02, fadeOut: 0.1, cuts: [[643733, 5.5, 0.62], [643733, 6.04, 0.62]] },
  /** koník zařehtá */
  neigh: { hp: 200, lp: 7000, boost: 2, fadeIn: 0.05, fadeOut: 0.5, cuts: [[347036, 1.35, 2.3]] },
  /** kopyto dopadne do trávy; bez výšek je to jen měkké ťuknutí */
  hoof: { hp: 100, lp: 1800, boost: 6, fadeIn: 0.003, fadeOut: 0.06, cuts: [[481917, 117.515, 0.13], [481917, 118.04, 0.14], [481917, 118.425, 0.14], [481917, 118.865, 0.14]] },
  /** prachovka na tyči ometá pavučinu: měkký smeták bez výšek, jen vánek */
  duster: { hp: 300, lp: 4500, boost: 4, fadeIn: 0.1, fadeOut: 0.16, cuts: [[241350, 4.12, 0.36], [241350, 5.02, 0.4], [241350, 6.87, 0.36], [241350, 8.62, 0.38]] },
  /** smetáček přejede víko truhly, krátce tam a zpátky */
  brush: { hp: 500, lp: 8000, boost: 2, fadeIn: 0.05, fadeOut: 0.08, cuts: [[86113, 0.07, 0.3], [86113, 0.25, 0.28], [86113, 0.42, 0.26], [86113, 0.72, 0.25]] },
  /** smeták na koberci: tahy koštětem bez výšek, vlákna je ztlumí */
  carpet: { hp: 150, lp: 2800, boost: 4, fadeIn: 0.05, fadeOut: 0.14, cuts: [[500023, 0.28, 0.42], [500023, 1.27, 0.45], [500023, 2.26, 0.42], [500023, 3.17, 0.42]] },
  /** víko truhly zavrže v pantech */
  chest_creak: { hp: 250, lp: 6000, boost: 2, fadeIn: 0.06, fadeOut: 0.12, cuts: [[590147, 0.32, 0.5]] },
  /** víko truhly dopadne a petlice cvakne */
  chest_close: { hp: 90, lp: 8000, boost: 6, fadeIn: 0.003, fadeOut: 0.15, cuts: [[271378, 4.66, 0.35, [573650, 1.87, 0.4]]] },
  /** pružiny staré postele */
  bed: { hp: 150, lp: 7000, boost: 6, fadeIn: 0.02, fadeOut: 0.12, cuts: [[118605, 11.95, 0.5], [118605, 13.99, 0.66]] },
  /** houpací křeslo zavrže, jedno zhoupnutí */
  rocking: { hp: 200, lp: 7000, boost: 6, fadeIn: 0.03, fadeOut: 0.12, cuts: [[124972, 1.18, 0.4], [124972, 2.72, 0.46], [124972, 4.05, 0.42], [124972, 7.55, 0.46]] },
  /** víčko hrací skříňky */
  music_open: { hp: 150, lp: 9000, boost: 4, fadeIn: 0.004, fadeOut: 0.08, cuts: [[795444, 1.255, 0.2]] },
  music_close: { hp: 150, lp: 9000, boost: 4, fadeIn: 0.004, fadeOut: 0.06, cuts: [[795444, 2.775, 0.15]] },
  /** hrací skříňka hraje začátek Brahmsovy ukolébavky (celou první větu) */
  music_box: { loop: 0.05, hp: 350, lp: 12000, boost: 3, cuts: [[158206, 16.9, 8.2]] },
};

/** Vystřižený a ořezaný kus nahrávky, mono. Filtr se rozběhne už před střihem, ať na začátku nelupne. */
function cut(file, start, length, { hp, lp }) {
  const lead = Math.min(0.2, start);
  const filters = [`highpass=f=${hp}`, lp && `lowpass=f=${lp}`, `atrim=start=${lead}`].filter(Boolean).join(',');
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', String(start - lead), '-t', String(lead + length), '-i', file, '-ac', '1', '-ar', String(SR), '-af', filters, '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  );
  return Float32Array.from({ length: raw.length >> 2 }, (_, i) => raw.readFloatLE(i * 4));
}

function fade(d, fadeIn, fadeOut) {
  const a = fadeIn * SR;
  const b = fadeOut * SR;
  return d.map((v, i) => v * Math.min(1, i / a) * Math.min(1, (d.length - 1 - i) / b));
}

/** Konec se prolne do začátku, takže smyčka naváže; na obě strany přijde LOOP_PAD navíc. */
function seamless(d, cross) {
  const c = Math.round(cross * SR);
  const n = d.length - c;
  const body = d.slice(0, n);
  for (let i = 0; i < c; i++) {
    const k = ((i / c) * Math.PI) / 2;
    body[i] = d[i] * Math.sin(k) + d[n + i] * Math.cos(k);
  }
  const pad = Math.round(LOOP_PAD * SR);
  return Float32Array.from({ length: n + pad * 2 }, (_, i) => body[(i - pad + n) % n]);
}

/** Nejhlasitějších 50 ms (průměr): podle toho se srovnají varianty, špička by zvýhodnila ty s lupnutím. */
function loudness(d) {
  const w = Math.min(d.length, Math.round(0.05 * SR));
  let sum = 0;
  let max = 0;
  for (let i = 0; i < d.length; i++) {
    sum += d[i] ** 2 - (i >= w ? d[i - w] ** 2 : 0);
    max = Math.max(max, sum);
  }
  return Math.sqrt(max / w);
}

const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Do poloviny špičky beze změny, výš se signál plynule zaoblí, takže nikdy nepřeleze PEAK. */
function soften(v) {
  const knee = PEAK / 2;
  const a = Math.abs(v);
  return a <= knee ? v : Math.sign(v) * (knee + (PEAK - knee) * Math.tanh((a - knee) / (PEAK - knee)));
}

const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Použití: node scripts/cut-sfx.mjs <složka s nahrávkami> [zvuk…]');
function recording(id) {
  const file = resolve(dir, `${id}.mp3`);
  if (!existsSync(file)) throw new Error(`Chybí ${file}, stáhni https://freesound.org/s/${id}/`);
  return file;
}

mkdirSync(OUT, { recursive: true });
for (const [name, def] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const variants = def.cuts.map(([id, start, length, under]) => {
    let d = cut(recording(id), start, length, def);
    if (under) {
      const [id2, start2, level2] = under;
      const u = cut(recording(id2), start2, length, def);
      const k = (level2 * loudness(d)) / loudness(u);
      d = d.map((v, i) => v + (u[i] ?? 0) * k);
    }
    const done = def.loop ? seamless(d, def.loop) : fade(d, def.fadeIn, def.fadeOut);
    return def.reverse ? done.reverse() : done;
  });
  // všechny varianty stejně nahlas; bez `boost` má nejvyšší špička -1 dB
  const level = Math.min(...variants.map((d) => (PEAK * loudness(d)) / peak(d)));
  const boost = 10 ** ((def.boost ?? 0) / 20);
  variants.forEach((d, i) => {
    const k = (level / loudness(d)) * boost;
    const samples = d.map((v) => (def.boost ? soften(v * k) : v * k));
    const out = `${name}_${i + 1}.mp3`;
    execFileSync(
      'ffmpeg',
      ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', join(OUT, out)],
      { input: Buffer.from(samples.buffer) },
    );
    console.log(`🔊 sfx/${out}  ${(d.length / SR).toFixed(2)} s`);
  });
}
