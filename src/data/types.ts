/**
 * Datový model hry. Místnosti a úkoly jsou čistá data (JSON),
 * aby šlo přidávat obsah bez změn kódu a později je převzít i do Godotu.
 *
 * Souřadnice jsou v "návrhovém" rozlišení 1280×800 (tablet na šířku)
 * a označují STŘED objektu.
 */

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
 *  - `cupboard`: skříňka s policemi (zóny) – dvířka se otevřou, až se do ní dá uklízet,
 *    a po uložení všeho se zavřou (potřebuje `<sprite>_door`),
 *  - `drawer`: šuplík s přihrádkami (zóny) – vysune se, až se do něj dá uklízet, a po uložení
 *    všeho se zasune (`<sprite>` = čelo šuplíku, `<sprite>_inside` = vnitřek vidět shora).
 */
export type TargetBehavior = 'open' | 'lid' | 'appliance' | 'box' | 'cupboard' | 'drawer';
export const TARGET_BEHAVIORS: readonly TargetBehavior[] = ['open', 'lid', 'appliance', 'box', 'cupboard', 'drawer'];

/** Část cíle, kam patří jen některé předměty (koše v myčce: talíře dolů, hrnky nahoru). */
export interface DropZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Předměty se v zóně skládají na sebe (talíře na polici), ne vedle sebe. */
  stack?: boolean;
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
}

export interface Slot {
  x: number;
  y: number;
  scale?: number;
  angle?: number;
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
}

/**
 * `drag` = jeden cíl, `sort` = více cílů podle vlastnosti. Obojí řeší stejná komponenta.
 * `then` = druhá fáze: až cíle doběhnou (myčka domyje), předměty s `then` se uklízí znovu
 * na nové cíle (skříňka, šuplík, věšáček). Úkol je hotový až po ní.
 */
export interface DragTaskDef extends TaskBase {
  type: 'drag' | 'sort';
  targets: DropTarget[];
  items: DragItem[];
  then?: { voice: Voice; targets: DropTarget[] };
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

/** Typy, které ještě nemají implementaci – data už je ale mohou popsat. */
export interface PlannedTaskDef extends TaskBase {
  type: 'hold' | 'sequence' | 'count';
  [key: string]: unknown;
}

export type TaskDef = DragTaskDef | ScrubTaskDef | WashTaskDef | CoverTaskDef | FlattenTaskDef | PlannedTaskDef;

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
