/**
 * Datový model hry. Místnosti a úkoly jsou čistá data (JSON),
 * aby šlo přidávat obsah bez změn kódu a později je převzít i do Godotu.
 *
 * Souřadnice jsou v "návrhovém" rozlišení 1280×800 (tablet na šířku)
 * a označují STŘED objektu.
 */
import type { SampleId } from './sfx';

export const TASK_TYPES = ['drag', 'sort', 'scrub', 'wash', 'cover', 'flatten', 'hold', 'sequence', 'count'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** Co hra řekne. `text` se čte syntézou řeči (TTS), dokud neexistuje nahrávka `file`. */
export interface Voice {
  text: string;
  file?: string;
}

export interface Placed {
  /** Klíč textury – zatím generovaná placeholder grafika, později PNG se stejným jménem. */
  sprite: string;
  x: number;
  y: number;
}

/**
 * Jak cíl reaguje na předměty:
 *  - `open` (výchozí): předměty zůstanou vidět na cíli (police, stůl),
 *  - `lid`: koš s víkem – nad košem se víko odklopí, předmět spadne dovnitř a víko klapne
 *    (potřebuje textury `<sprite>_lid` a `<sprite>_inside`),
 *  - `appliance`: spotřebič – po uložení všeho se zavře a pustí (myčka, pračka;
 *    potřebuje `<sprite>_door`),
 *  - `box`: otevřená krabice – předmět zapadne dovnitř a kouká z ní horní půlkou
 *    (potřebuje `<sprite>_inside` = zadní stěna a dno, `<sprite>` = přední stěna),
 *  - `cupboard`: skříňka s policemi (zóny) – dvířka se otevřou, až se do ní dá uklízet
 *    (hned na začátku úkolu, nebo ve druhé fázi), a po uložení všeho se zavřou (potřebuje `<sprite>_door`),
 *  - `drawer`: šuplík s přihrádkami (zóny) – vysune se, až se do něj dá uklízet, a po uložení
 *    všeho se zasune (`<sprite>` = čelo šuplíku, `<sprite>_inside` = vnitřek vidět zepředu a trochu shora).
 *  - `washer`: pračka s kulatým okénkem – prádlo zapadne do bubnu, dvířka se zavřou, buben
 *    se točí, pračka se třese, cinkne a dvířka se otevřou (potřebuje `<sprite>_door` a `<sprite>_swirl`;
 *    otvor bubnu je `WASHER_DRUM` v kresbě prádelny).
 *  - `eat`: zvířátko – předmět mu doletí do pusy a zmizí, zvířátko chroupe (`<sprite>_munch`).
 *    Nad ním jsou puntíky, kolik toho ještě sní (`count_dot`, `count_dot_full`).
 */
export type TargetBehavior = 'open' | 'lid' | 'appliance' | 'box' | 'cupboard' | 'drawer' | 'washer' | 'eat';
export const TARGET_BEHAVIORS: readonly TargetBehavior[] = ['open', 'lid', 'appliance', 'box', 'cupboard', 'drawer', 'washer', 'eat'];

/** Část cíle, kam patří jen některé předměty (koše v myčce: talíře dolů, hrnky nahoru). */
export interface DropZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Předměty se v zóně skládají na sebe (talíře na polici), ne vedle sebe. */
  stack?: boolean;
  /** Předměty v zóně visí z její horní hrany (šaty na tyči ve skříni). */
  hang?: boolean;
}

export interface DropTarget extends Placed {
  id: string;
  /** Velikost "přistávací" plochy pro předměty. */
  w: number;
  h: number;
  behavior?: TargetBehavior;
  /** Přesná místa uvnitř cíle. Předmět pak míří na id zóny, ne na id cíle. */
  zones?: DropZone[];
  /**
   * Kam se uložené předměty postaví, popořadě (polštáře na gauči). Bez nich se `open` cíl
   * skládá do mřížky. `scale` a `angle` = jak předmět na místě vypadá.
   */
  slots?: Slot[];
  /**
   * `box`: kolik předmětu kouká nad okraj (0–1, výchozí 0.68 = hračka kouká dvěma třetinami).
   * Ovoce v košíku a misce je schované uvnitř, koukají jen vršky.
   */
  peek?: number;
}

export interface Slot {
  x: number;
  y: number;
  scale?: number;
  angle?: number;
  /** vrstva předmětu na místě (peřina přes polštář) */
  depth?: number;
  /** předmět se na místě pohupuje (kachnička na vodě) */
  float?: boolean;
  /**
   * Místo jen pro tenhle předmět (id). Bez něj se místa rozdávají popořadě, jak předměty
   * přicházejí; s ním nezáleží na pořadí (polštář a peřina na postel v libovolném pořadí).
   */
  item?: string;
}

export interface DragItem extends Placed {
  id: string;
  /** id cílového místa (nebo zóny cíle), kam předmět patří */
  target: string;
  /** zmenšení obrázku (předměty mají odpovídat velikosti kuchyně) */
  scale?: number;
  /** natočení ve stupních (vidlička ležící na boku) */
  angle?: number;
  /**
   * Kam předmět patří ve druhé fázi úkolu (`then`): umyté nádobí z myčky do skříňky.
   * id cíle nebo zóny z `then.targets`.
   */
  then?: string;
  /**
   * Jak předmět vypadá, když je uložený (ručník na háčku visí, peřina na posteli je rozprostřená).
   * Bez něj zůstane stejný obrázek.
   */
  placedSprite?: string;
  /** Jak předmět vypadá po uložení ve druhé fázi (čisté tričko na šňůře visí na kolíčcích). */
  thenSprite?: string;
  /**
   * Jak předmět vypadá v ruce (prostěradlo přehozené přes křeslo se při zvednutí zmuchlá do
   * náruče). Po vrácení na místo zase vypadá jako předtím.
   */
  carrySprite?: string;
  /**
   * `sequence`: krok, ve kterém předmět přijde na řadu (výchozí = pořadí v `items`).
   * Předměty se stejným krokem jdou v libovolném pořadí (polštář a peřina).
   */
  step?: number;
  /**
   * Z čeho předmět je (talíř, sklo, papír): tak zazní, když se zvedne (tiše) a když dopadne na místo.
   * Bez něj platí `sound.pick` a `sound.place` úkolu.
   */
  sound?: SampleId;
}

/**
 * Zvuky činnosti ze souborů (`src/data/sfx.ts`). Co není vyplněné, zní jako všude jinde (krátký tón).
 */
export interface TaskSound {
  /** práce s nástrojem: voda z hadice, tah houbičkou, zametání, zdvih pumpičky; `flatten`: koberec se táhne */
  work?: SampleId;
  /** předmět se zvedne; `false` = potichu, i když má předmět vlastní zvuk (ten zazní až na místě) */
  pick?: SampleId | false;
  /** předmět dopadne na své místo (kov cinkne, narovnaný koberec plácne o zem); `hold`: šuplík zajede (`close`) */
  place?: SampleId;
  /** nástroj sebere drobek; `false` = potichu (prach) */
  crumb?: SampleId | false;
  /** špína se objeví (`appearAfter`: voda steče na zem) */
  appear?: SampleId;
  /** nasadí se hadička (`hoseSwitch`) */
  clip?: SampleId;
  /** `wash`: z kohoutku teče voda (smyčka) */
  rinse?: SampleId;
  /** `wash`: tah utěrkou */
  wipe?: SampleId;
}

interface TaskBase {
  id: string;
  type: TaskType;
  /** Klíč textury pro ikonu v liště úkolů. */
  icon: string;
  voice: Voice;
  /**
   * Úkol jde dělat, až jsou hotové tyto úkoly (id dřívějších úkolů místnosti).
   * Vysavač počká, až z koberce zmizí hračky a polštáře a koberec bude narovnaný.
   */
  after?: string[];
  /**
   * Úkol se dá dělat hned, ale jeho závěrečná animace (pračka se pustí) počká, až budou hotové
   * tyto úkoly. Prádlo jde do pračky i před práškem; prát se začne, až bude nasypaný prášek.
   */
  finishAfter?: string[];
  /** Co se řekne, když je všechno na místě, ale ještě se čeká na `finishAfter` („Ještě prášek!“). */
  waitVoice?: Voice;
  sound?: TaskSound;
}

/**
 * `drag` = jeden cíl, `sort` = více cílů podle vlastnosti, `sequence` = předměty jdou na místo
 * jen popořadě podle `step` (ustlat postel: prostěradlo, pak polštář a peřina, nakonec zajíček), `count` = na cíl
 * má přijít přesně `count` předmětů (počítání). Všechno řeší stejná komponenta.
 * `then` = druhá fáze: až cíle doběhnou (myčka domyje), předměty s `then` se uklízí znovu
 * na nové cíle (skříňka, šuplík, věšáček). Úkol je hotový až po ní.
 */
export interface DragTaskDef extends TaskBase {
  type: 'drag' | 'sort' | 'sequence' | 'count';
  targets: DropTarget[];
  items: DragItem[];
  /**
   * `count`: kolik předmětů má na cíl přijít (nakrmit králíčka třemi mrkvičkami z pěti).
   * Úkol je hotový, jakmile jich je tolik; zbylé zůstanou ležet. Cíl ukazuje puntíky, kolik ještě.
   */
  count?: number;
  /** `sound`: jak předmět dopadne na místo ve druhé fázi (mokré prádlo plácne na šňůře); bez něj jako v první. */
  then?: { voice: Voice; targets: DropTarget[]; sound?: SampleId };
}

/**
 * Nástroj, se kterým se pracuje (houbička, prachovka, vysavač). Dítě ho musí sebrat a pracovat
 * s ním, prst sám nic neudělá. Po puštění se nástroj vrátí na své místo.
 * `origin` = bod obrázku, kterým nástroj čistí (zlomky šířky a výšky, výchozí střed):
 * vysavač čistí hubicí dole, prachovka peříčky nahoře. `x`, `y` = kde ten bod leží.
 */
export interface ToolDef extends Placed {
  scale?: number;
  origin?: [number, number];
  /** Jak nástroj leží na svém místě (stupně): prachovka pohozená na zemi. */
  angle?: number;
  /** Kam se dívá, když stojí na místě: 1 = doprava (jak je nakreslený), -1 = doleva. */
  face?: number;
  /** Při tahu se natáčí: obrátí se po směru pohybu a nakloní se do jízdy (vysavač). */
  turn?: boolean;
  /**
   * Obrázek zepředu, který se ukáže uprostřed otočky (vysavač se při obracení na chvilku
   * podívá na nás), ať se nástroj neotáčí jako placatá kartička.
   */
  turnSprite?: string;
  /**
   * Zametá (koště): při tahu se nakloní jako při opravdovém zametání, štětiny vedou
   * a násada se táhne za nimi. Origin má být dole (štětiny).
   */
  sweep?: boolean;
  /**
   * Se `sweep`: bod rukojeti, za který ruka nástroj drží (zlomky obrázku jako `origin`).
   * Nástroj se máchá kolem ruky, takže se nejvíc hýbe čisticí konec (peří prachovky).
   */
  grip?: [number, number];
  /** Vrstva, ve které nástroj leží na svém místě (výchozí 30, nad vším): hubice visí vzadu. */
  depth?: number;
  /**
   * Kam se nástroj po splnění úkolu uklidí (místo, kam patří). Bez toho se vrátí, odkud vzal.
   * Když ho dítě zrovna drží, vyklouzne z ruky a jde tam sám.
   */
  stow?: ToolStow;
}

export interface ToolStow {
  x: number;
  y: number;
  angle?: number;
  scale?: number;
  /** kam se tam dívá (viz `face`) */
  face?: number;
  /** na místě vymění obrázek (vysavač usne) */
  sprite?: string;
  /** vrstva na místě (výchozí 30): smeták opřený v koutě je za stolem a křeslem */
  depth?: number;
  /**
   * Nástroj se schová dovnitř (do skříňky): na místě se ukáže obrázek otevřených
   * dvířek `sprite` se středem v `x`, `y`, nástroj zajede dovnitř a dvířka se zavřou.
   */
  into?: Placed;
}

export interface ScrubTaskDef extends TaskBase {
  type: 'scrub';
  /**
   * `area` = kde je špína: elipsa jako zlomky šířky a výšky objektu (vnitřek pánve).
   * Bez ní levé ~2/3 objektu (stará kulatá pánev).
   */
  object: Placed & { w: number; h: number; area?: { cx: number; cy: number; rx: number; ry: number } };
  /** Kolik špíny (0–1) musí zmizet, aby byl úkol splněný. */
  threshold: number;
  brushRadius?: number;
  /** Počet fleků špíny. */
  dirtSpots?: number;
  /** Jak špína vypadá: textura s výřezy fleků. `grime` (výchozí) = zaschlé jídlo, `dust` = prach. */
  dirt?: string;
  /**
   * Čím se drhne (houbička). Když je zadaný, prst sám nic neumyje: dítě musí houbičku
   * sebrat a drhnout s ní. Po puštění se houbička vrátí na své místo.
   */
  tool?: ToolDef;
  /**
   * Kolikrát je potřeba každé místo přejet (zaschlý prach). Špína po každém tahu zesvětlá.
   * Bez něj (1) zmizí na první přejetí.
   */
  passes?: number;
  /**
   * Nejmenší zploštění fleků (0–1). Fleky se zplošťují podle tvaru plochy (pánev zboku),
   * na umyvadle mají zůstat poznat jako zubní pasta.
   */
  dirtFlat?: number;
  /**
   * Špína se ukáže až po jiném úkolu (prach na víku truhly je vidět, až víko sklapne).
   * Objeví se, až doběhne jeho závěrečná animace; obvykle se dává i do `after`.
   */
  appearAfter?: string;
}

/**
 * `cover`: přejeď nástrojem celou plochu (vysát koberec, zamést, shrabat listí).
 * Na rozdíl od `scrub` je špinavá celá plocha (elipsa velikosti objektu), ne jen fleky.
 * Přes objekt leží textura `<sprite>_dirt` (stejně velká), kterou nástroj postupně stírá.
 */
export interface CoverTaskDef extends TaskBase {
  type: 'cover';
  object: Placed & { w: number; h: number };
  tool: ToolDef;
  /** Kolik plochy (0–1) musí být projeto. */
  threshold: number;
  /** Poloměr stopy nástroje v px. */
  brushRadius?: number;
  /**
   * Počet drobků a chuchvalců prachu (náhodně rozházených, ať koberec pokaždé vypadá jinak).
   * Vysavač je nasaje, když přes ně přejede, a úkol je hotový, až zmizí všechny.
   */
  crumbs?: number;
  /** Kolikrát je potřeba každé místo koberce přejet. Bez něj (1) stačí jednou. */
  passes?: number;
  /**
   * Čím se pracuje: `vacuum` (výchozí: vrčí a práší se), `iron` (žehlička syčí a páří),
   * `broom` (koště šustí a práší, drobky odletí ve směru tahu), `rake` (hrábě šustí),
   * `mop` (hadr vytírá vodu: čvachtá a bublinky). Mění jen zvuk a obláčky.
   */
  style?: 'vacuum' | 'iron' | 'broom' | 'rake' | 'mop';
  /**
   * Špína se objeví až po jiném úkolu (louže na zemi až po opláchnutí auta hadicí).
   * Do té doby je vrstva neviditelná; obvykle se dává i do `after`.
   */
  appearAfter?: string;
  /**
   * Jiný úkol `cover` (vytírání louží), který při práci uklidí i tuhle špínu pod sebou:
   * kde hadr vytře vodu, zmizí i prach a drobky.
   */
  cleanedBy?: string;
  /** Vrstva špíny (výchozí 3): louže leží nad prachem. */
  layer?: number;
  /**
   * Jaký tvar se měří: `ellipse` (výchozí, koberec) nebo `rect` (pruh podlahy: obdélník
   * s malým okrajem, který se trefovat nemusí).
   */
  shape?: 'ellipse' | 'rect';
  /** Textura drobků (`crumbs` = drobky a prach, `leaves` = listí); výchozí `crumbs`. */
  crumbSprite?: string;
  /**
   * Kam se drobky rozházejí (střed a rozměr obdélníku), když ne po celé elipse: v garáži jen
   * před kolem a pumpičkou, ať se neschovají za ně.
   */
  crumbArea?: Placed & { w: number; h: number };
  /**
   * Věci pod objektem, které úkol kreslí sám (žehlicí prkno se stojanem) a po splnění se uklidí.
   * Leží pod objektem (`depth` pod 2).
   */
  props?: (Placed & { depth?: number; putAway?: PutAway })[];
  /** Kam se po splnění uklidí sám objekt (vyžehlená košile se složí na poličku). */
  putAway?: PutAway;
  /**
   * Hromádka, kam se shrabané drobky hrnou (listí hráběmi na hromádku). Roste, jak se hrabe,
   * a po splnění zůstane. `x` = střed, `y` = spodek hromádky.
   */
  pile?: Placed;
}

/** Místo, kam se věc po úkolu uklidí; `sprite` = jak tam vypadá (složená košile, sklapnuté prkno). */
export interface PutAway {
  x: number;
  y: number;
  sprite?: string;
  /** vrstva na místě */
  depth?: number;
  /** za kolik ms po splnění úkolu se věc vydá na místo (ať se uklízí popořadě) */
  delay?: number;
  /** jak věc na místě dosedne; bez něj krátké tóny při zvednutí i dosednutí */
  sound?: SampleId;
}

/**
 * `flatten`: narovnat shrnutý kraj (koberec). Přeložený kus `flap` leží vlevo od přehybu
 * (origin vpravo uprostřed = přehyb v `x`, `y`), pod ním je vidět `under` (podlaha,
 * origin vlevo uprostřed). Dítě chytí přeložený kus a táhne ho doprava, přes přehyb:
 * kus se zvedne, překlopí a koberec se rozvine až do kraje.
 */
export interface FlattenTaskDef extends TaskBase {
  type: 'flatten';
  flap: Placed;
  /** Co je vidět tam, odkud se kus přeložil (textura o rozměru přeloženého kusu). */
  under: string;
  /** Kolik px je potřeba táhnout doprava na úplné narovnání. */
  pull: number;
  /** O kolik px přečnívá oblý ohyb přehybu doprava přes osu (pravý kraj obrázku `flap`). */
  overhang?: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * `wash`: umýt předmět celý, krok za krokem (pánev): houbičkou vydrhnout jídlo (jako `scrub`),
 * pod kohoutkem opláchnout pěnu s bylinkami (`rinse`: předmět se táhne do dřezu), utěrkou otřít
 * kapky (`dry`) a pověsit na háček (`store`). Každý krok má svou větu.
 */
export interface WashTaskDef extends Omit<ScrubTaskDef, 'type' | 'tool'> {
  type: 'wash';
  /** houbička */
  tool: ToolDef;
  rinse: {
    voice: Voice;
    /** kam předmět pustit (dřez) */
    sink: Rect;
    /** odkud teče voda (ústí kohoutku) */
    spout: { x: number; y: number };
    /** počet bylinek v pěně */
    spots?: number;
  };
  dry: {
    voice: Voice;
    /** utěrka */
    tool: ToolDef;
    /** počet kapek */
    spots?: number;
  };
  store: {
    voice: Voice;
    /** háček: předmět visí na `slots[0]` a má texturu `<sprite>_hang` */
    target: DropTarget;
  };
}

/**
 * Místo, které se při `hold` plní (vana, kolo, kytka).
 *  - `level`: hladina stoupá zdola (obrázek se odkrývá od spodku), `done` = hladina s pěnou,
 *  - `fade`: přes obrázek se postupně objeví `done` (splasklé kolo → nafouknuté, svadlá kytka → rozkvetlá),
 *  - `clear`: obrázek postupně zmizí (bláto z auta se opláchne),
 *  - `grow`: obrázek projde mezikroky `<done>_grow1` … `<done>_grow<grow>` až do `done` (svadlá kytka
 *    se při zalévání narovná a rozkvete), nic se neprolíná.
 * `from` = s jakou velikostí místo začíná (kytka roste do 1). `w`, `h` = kam míří nástroj.
 */
export interface HoldSpot extends Placed {
  id: string;
  w: number;
  h: number;
  fill: 'level' | 'fade' | 'clear' | 'grow';
  /** `grow`: kolik má místo mezikroků (textur `<done>_grow1` …) */
  grow?: number;
  done?: string;
  from?: number;
  /** vrstva (vana: voda je za přední stěnou vany) */
  depth?: number;
  /** po naplnění se místo zavře a zmizí (šuplík na prášek zajede do pračky) */
  close?: boolean;
  /** ventilek (kam se nasadí hadička pumpičky, viz `HoldTaskDef.hoseSwitch`), posun od středu */
  valve?: { dx: number; dy: number };
  /**
   * Při plnění se místo zvedne o tolik px (splasklé kolo leží níž, nafouknuté se zvedne);
   * scéna dostane událost `spot-rise`, ať se s ním zvedne i rám kola.
   */
  rise?: number;
  /** Místo jede s jiným místem s `rise` („úkol.místo“): bláto na kole se zvedá s kolem. */
  rideOn?: string;
  /**
   * Co se pod místem při plnění objevuje (mokrá hlína pod zalitou kytkou): textura `sprite`
   * se středem `dy` px pod středem místa. Zůstane i po naplnění.
   */
  soak?: { sprite: string; dy: number };
}

/**
 * Co se drží prstem: kohoutek, pumpička. `part` = pohyblivý kus (kolečko kohoutku se otočí,
 * píst pumpičky jezdí nahoru a dolů), leží na stejném místě jako `sprite`.
 */
export interface HoldControl extends Placed {
  w: number;
  h: number;
  part?: string;
  /**
   * Víc pohyblivých kusů (baterie: kohout s teplou a se studenou vodou). `dx`, `dy` = posun
   * od středu ovládání, `dir` = kam se při `turn` otočí (1 po směru hodinek, -1 proti).
   */
  parts?: { sprite: string; dx: number; dy: number; dir?: number }[];
  anim?: 'turn' | 'pump';
  /**
   * Budík s ručičkou (pumpička): ručička `sprite` (otáčí se kolem spodku) leží `dx`, `dy` od
   * středu ovládání a ukazuje, jak je místo naplněné: od úhlu `from` (prázdné) po `to` (plné).
   */
  gauge?: { sprite: string; dx: number; dy: number; from: number; to: number };
}

/**
 * `hold`: podrž prst, něco se plní. Buď se drží ovládání (`control`: kohoutek napouští vanu,
 * pumpička nafukuje kolo), nebo se nosí nástroj (`tool`: konev) nad každé místo a drží se tam.
 * Pustit jde kdykoli, nic se neztratí, jen se čeká.
 */
export interface HoldTaskDef extends TaskBase {
  type: 'hold';
  /** jak dlouho (ms) je potřeba držet, než se místo naplní */
  ms: number;
  spots: HoldSpot[];
  control?: HoldControl;
  tool?: ToolDef;
  /** proud vody z kohoutku, teče jen při držení (origin nahoře uprostřed = ústí kohoutku) */
  stream?: Placed;
  /**
   * co z nástroje padá: `water` (výchozí, bublinky a kapky), `powder` (prášek na praní)
   * `gel` (modrý čisticí gel do záchodu) nebo `spray` (hadice: z hubice stříká proud vody,
   * dokud ji dítě drží)
   */
  pour?: 'water' | 'powder' | 'gel' | 'spray';
  /**
   * Hadička od ovládání (pumpičky) se nasazuje na jedno místo po druhém (ventilek kola, `valve`).
   * Ovládání plní jen místo, kde je hadička; když je hotové, dítě hadičku přetáhne na další.
   * `x`, `y` = kde hadička vychází z pumpičky, `sprite` = koncovka hadičky.
   */
  hoseSwitch?: { x: number; y: number; sprite: string };
  /**
   * Nástroj je na hadici: vede z navijáku (`x`, `y`) k přípojce na nástroji, která leží
   * `dx`, `dy` px od bodu nástroje (`origin`, ústí hubice) v nenatočeném obrázku.
   */
  hose?: { x: number; y: number; dx: number; dy: number };
  /**
   * Ometá se (prachovka na pavučiny): místo pod nástrojem se plní jen, když s ním dítě hýbe
   * (ometá sem a tam), ne když ho nad místem jen drží. Nástroj musí být přímo na místě.
   */
  rub?: boolean;
}

/** Úkoly, které řeší DragTask (přetahování předmětů na cíle). */
export const DRAG_TYPES = ['drag', 'sort', 'sequence', 'count'] as const;
export function isDragTask(t: { type: string }): t is DragTaskDef {
  return (DRAG_TYPES as readonly string[]).includes(t.type);
}

export type TaskDef = DragTaskDef | ScrubTaskDef | WashTaskDef | CoverTaskDef | FlattenTaskDef | HoldTaskDef;

export interface RoomDef {
  id: string;
  name: string;
  /** Barva stěny / pozadí (hex). Později obrázek. */
  background: string;
  floor: string;
  intro: Voice;
  done: Voice;
  /** Statické dekorace na pozadí (linka, sporák…). */
  decor: Placed[];
  tasks: TaskDef[];
  /** id samolepky, kterou dítě dostane za dokončení */
  reward: string;
}

export interface Sticker {
  id: string;
  emoji: string;
  color: string;
}

export interface HouseRoom {
  id: string;
  name: string;
  emoji: string;
  /** Místnost se odemkne po dokončení této místnosti (null = hned). */
  unlockAfter: string | null;
  sticker: Sticker;
}

export interface HouseDef {
  rooms: HouseRoom[];
}
