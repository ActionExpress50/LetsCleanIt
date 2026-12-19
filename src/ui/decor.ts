import type Phaser from 'phaser';
import type { Placed } from '../data/types';
import { addWallClock } from './WallClock';
import { WallPicture } from './WallPicture';
import { Toilet } from './Toilet';
import { NightLamp } from './NightLamp';
import { CatBasket } from './CatBasket';
import { Radio } from './Radio';
import { BirdHouse } from './BirdHouse';
import { addRakePlace, CarrotMouse, FencePony, FlowerButterfly, LeafHedgehog, SunShower, TreeBird } from './GardenLife';
import { SillFlower } from './SillFlower';
import { WindowWind } from './WindowWind';
import { Cactus, Curtains, FloorLamp, LivingPicture, LivingTv } from './LivingRoomLife';
import { addBrushHolder, BathCactus, BathWindow, Shampoos, SinkTap } from './BathroomLife';
import { addHamper, CeilingLamp, LaundryWindow, ShelfBalls, SpillBottle } from './LaundryLife';
import { addBroomHook, BikeBell, CarHorn, GarageDoor, MouseBox } from './GarageLife';
import { AtticBed, AtticWindow, MusicBox, Rocker } from './AtticLife';
import { addBunting, KidsWindow, PotFlowers, ShelfRocket, TablePaper, WardrobeStars } from './KidsRoomLife';

/**
 * Živé dekorace: `decor` místnosti s tímhle klíčem nevytvoří obrázek, ale tuhle věc.
 * Ostatní dekorace jsou jen obrázky.
 */
export const LIVE_DECOR: Record<string, (scene: Phaser.Scene, d: Placed) => void> = {
  /** kytička na parapetu, na ťuknutí jí upadne lísteček; x = stonek, y = pata stonku v květináči */
  flower_pot: (scene, d) => {
    scene.data.set('flower', new SillFlower(scene, d.x, d.y));
  },
  /** okno nad dřezem, na ťuknutí za ním vítr rozfouká listí (poloha je dána kresbou okna) */
  wind_leaf: (scene) => {
    scene.data.set('window', new WindowWind(scene));
  },
  /** ručičky hodin podle skutečného času, na ťuknutí se protočí o 12 hodin; x, y = střed ciferníku */
  clock_pin: (scene, d) => addWallClock(scene, d.x, d.y),
  /** obrázek od dítěte, na ťuknutí ožije; x, y = levý horní roh rámečku */
  pic_sun: (scene, d) => {
    scene.data.set('picture', new WallPicture(scene, d.x, d.y));
  },
  /** záchod v koupelně, na ťuknutí se spláchne; x, y = střed obrázku */
  toilet: (scene, d) => {
    scene.data.set('toilet', new Toilet(scene, d.x, d.y));
  },
  /** okno v koupelně: otevře se a přiletí ptáček (poloha je dána kresbou okna) */
  sash_left: (scene) => {
    scene.data.set('window', new BathWindow(scene));
  },
  /** kaktus na parapetu v koupelně: zalije ho mráček a vykvete (poloha je dána kresbou) */
  bath_cactus: (scene) => {
    scene.data.set('cactus', new BathCactus(scene));
  },
  /** umyvadlo v koupelně: ťuknutí na kohoutek ho napustí, samo se vypustí */
  sink_water: (scene) => {
    scene.data.set('sinkTap', new SinkTap(scene));
  },
  /** šampony na okraji vany: ťuknutá lahvička spadne do vany a objeví se nová */
  shampoo_pink: (scene) => {
    scene.data.set('shampoos', new Shampoos(scene));
  },
  /** stojánek na štětku u záchodu (přední stěna před štětkou); x, y = střed */
  brush_holder: (scene, d) => addBrushHolder(scene, d.x, d.y),
  /** noční lampička v dětském pokoji: rozsvítí hvězdičky; x, y = střed lampičky */
  nightlamp: (scene, d) => {
    scene.data.set('nightlamp', new NightLamp(scene, d.x, d.y));
  },
  /** vlaječky v dětském pokoji: visí před oknem (poloha je dána kresbou) */
  kr_bunting: (scene) => addBunting(scene),
  /** okno s duhou v dětském pokoji: zatáhne se, zaprší a duha vykoukne (poloha je dána kresbou) */
  kr_rainbow: (scene) => {
    scene.data.set('rainbow', new KidsWindow(scene));
  },
  /** raketka na poličce: odletí a zase přistane (poloha je dána kresbou) */
  kr_rocket: (scene) => {
    scene.data.set('rocket', new ShelfRocket(scene));
  },
  /** květináček na poličce: kytička zvadne a zase ožije (poloha je dána kresbou) */
  kr_pot: (scene) => {
    scene.data.set('pot', new PotFlowers(scene));
  },
  /** obrázek na stolku: zvedne ho vítr a zase si lehne (poloha je dána kresbou) */
  kr_paper: (scene) => {
    scene.data.set('paper', new TablePaper(scene));
  },
  /** hvězdičky na zavřené skříni sjedou dolů a zase nahoru (poloha je dána kresbou) */
  kr_door_star: (scene) => {
    scene.data.set('wardrobeStars', new WardrobeStars(scene));
  },
  /** kočička spí v košíku v prádelně, na ťuknutí se probudí a mňoukne; x, y = střed košíku */
  cat_basket: (scene, d) => {
    scene.data.set('cat', new CatBasket(scene, d.x, d.y));
  },
  /** koš na prádlo v prádelně: prádlo z něj kouká (poloha je dána kresbou) */
  hamper: (scene) => addHamper(scene),
  /** kulaté okénko v prádelně: pokaždé jiné počasí, pak se vyjasní (poloha je dána kresbou) */
  lw_sun: (scene) => {
    scene.data.set('window', new LaundryWindow(scene));
  },
  /** sušicí kuličky na poličce v prádelně: spadnou a vyskáčou zpátky (poloha je dána kresbou) */
  l_ball_mint: (scene) => {
    scene.data.set('balls', new ShelfBalls(scene));
  },
  /** lahvička aviváže v prádelně: rozlije se a sama se postaví (poloha je dána kresbou) */
  l_bottle: (scene) => {
    scene.data.set('bottle', new SpillBottle(scene));
  },
  /** světlo na stropě v prádelně: rozsvítí se a samo zhasne (poloha je dána kresbou) */
  lw_lamp: (scene) => {
    scene.data.set('lamp', new CeilingLamp(scene));
  },
  /** rádio na poličce v garáži, na ťuknutí zahraje písničku; x, y = střed rádia */
  radio: (scene, d) => {
    scene.data.set('radio', new Radio(scene, d.x, d.y));
  },
  /** garážová vrata: vytáhnou se nahoru a samy sjedou (poloha je dána kresbou) */
  garage_door: (scene) => {
    scene.data.set('door', new GarageDoor(scene));
  },
  /** umyté auto zatroubí a blikne světly (poloha je dána kresbou) */
  car_light: (scene) => {
    scene.data.set('horn', new CarHorn(scene));
  },
  /** zvonek na řídítkách kola (poloha je dána kresbou) */
  g_bell: (scene) => {
    scene.data.set('bell', new BikeBell(scene));
  },
  /** krabice v rohu garáže, vykoukne z ní myška (poloha je dána kresbou) */
  g_box: (scene) => {
    scene.data.set('mouse', new MouseBox(scene));
  },
  /** háček na koště v garáži (provlečený poutkem); x, y = spodek štětin pověšeného koštěte */
  broom_hook: (scene, d) => addBroomHook(scene, d.x, d.y),
  /** stojací lampa v obýváku, na ťuknutí se rozsvítí / zhasne (poloha je dána kresbou) */
  floor_lamp: (scene) => {
    scene.data.set('lamp', new FloorLamp(scene));
  },
  /** závěsy na okně v obýváku, ťuknutí na okno je zatáhne / roztáhne */
  curtain: (scene) => {
    scene.data.set('curtains', new Curtains(scene));
  },
  /** kaktus na poličce v obýváku, na ťuknutí vykvete */
  cactus: (scene) => {
    scene.data.set('cactus', new Cactus(scene));
  },
  /** televize v obýváku, ťuknutí na obrazovku ji zapne (pokaždé jiné zvířátko), sama se vypne */
  tv_bear: (scene) => {
    scene.data.set('tv', new LivingTv(scene));
  },
  /** obrázek nad gaučem v obýváku, na ťuknutí v něm zapadne slunce a přijde noc */
  lr_pic_hills: (scene) => {
    scene.data.set('picture', new LivingPicture(scene));
  },
  /** ptačí budka v zahradě, na ťuknutí vylétne ptáček; x, y = střed budky */
  birdhouse: (scene, d) => {
    scene.data.set('birdhouse', new BirdHouse(scene, d.x, d.y));
  },
  /** slunce na zahradě: přijede mráček, zaprší a ukáže se duha; x, y = střed slunce (v kresbě) */
  garden_sun: (scene, d) => {
    scene.data.set('sun', new SunShower(scene, d.x, d.y));
  },
  /** hromádka shrabaného listí, vykoukne z ní ježek (poloha je dána kresbou, `GARDEN.pile`) */
  hedgehog: (scene) => {
    scene.data.set('hedgehog', new LeafHedgehog(scene));
  },
  /** motýlek v rozkvetlých kytkách (poloha je dána kresbou, `GARDEN.flowers`) */
  butterfly: (scene) => {
    scene.data.set('butterfly', new FlowerButterfly(scene));
  },
  /** za plotem proběhne koník; plot a jabloň jsou vrstva před ním (poloha je dána kresbou) */
  pony: (scene) => {
    scene.data.set('pony', new FencePony(scene));
  },
  /** myší díra u bedýnky: mrkvičky, co králíček nechtěl, zajedou pod zem a myška vykoukne (`GARDEN.crate`) */
  mouse_hole: (scene) => {
    scene.data.set('mouse', new CarrotMouse(scene));
  },
  /** chomáček listí v jabloni, vykoukne z něj ptáček (místa jsou `TreeBird.SPOTS`) */
  leaf_clump: (scene) => {
    scene.data.set('treeBird', new TreeBird(scene));
  },
  /** čárkovaný obrys hrábí u jabloně (`GARDEN.rake`) */
  rake_place: (scene) => addRakePlace(scene),
  /** kulaté okénko ve vikýři: venku obloha, na ťuknutí přiletí ptáček (poloha je dána kresbou) */
  a_window: (scene) => {
    scene.data.set('atticWindow', new AtticWindow(scene));
  },
  /** stará postel v podkroví: zapéruje; x, y = střed obrázku */
  a_bed: (scene, d) => {
    scene.data.set('bed', new AtticBed(scene, d));
  },
  /** houpací křeslo: rozhoupe se (až z něj je pryč prostěradlo); x, y = střed obrázku */
  a_armchair: (scene, d) => {
    scene.data.set('rocker', new Rocker(scene, d));
  },
  /** hrací skříňka na stole: zahraje a tanečnice se točí; x, y = střed spodku krabičky */
  a_musicbox: (scene, d) => {
    scene.data.set('musicbox', new MusicBox(scene, d));
  },
};
