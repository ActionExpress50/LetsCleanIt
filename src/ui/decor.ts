import type Phaser from 'phaser';
import type { Placed } from '../data/types';
import { addWallClock } from './WallClock';
import { WallPicture } from './WallPicture';
import { Toilet } from './Toilet';
import { NightLamp } from './NightLamp';
import { CatBasket } from './CatBasket';
import { Radio } from './Radio';
import { BirdHouse } from './BirdHouse';

/**
 * Živé dekorace: `decor` místnosti s tímhle klíčem nevytvoří obrázek, ale tuhle věc.
 * Ostatní dekorace jsou jen obrázky.
 */
export const LIVE_DECOR: Record<string, (scene: Phaser.Scene, d: Placed) => void> = {
  /** ručičky hodin podle skutečného času; x, y = střed ciferníku */
  clock_pin: (scene, d) => addWallClock(scene, d.x, d.y),
  /** obrázek od dítěte, na ťuknutí ožije; x, y = levý horní roh rámečku */
  pic_sun: (scene, d) => {
    scene.data.set('picture', new WallPicture(scene, d.x, d.y));
  },
  /** záchod v koupelně, na ťuknutí se spláchne; x, y = střed obrázku */
  toilet: (scene, d) => {
    scene.data.set('toilet', new Toilet(scene, d.x, d.y));
  },
  /** noční lampička v dětském pokoji: rozsvítí hvězdičky; x, y = střed lampičky */
  nightlamp: (scene, d) => {
    scene.data.set('nightlamp', new NightLamp(scene, d.x, d.y));
  },
  /** kočička spí v košíku v prádelně, na ťuknutí se probudí a mňoukne; x, y = střed košíku */
  cat_basket: (scene, d) => {
    scene.data.set('cat', new CatBasket(scene, d.x, d.y));
  },
  /** rádio na poličce v garáži, na ťuknutí zahraje písničku; x, y = střed rádia */
  radio: (scene, d) => {
    scene.data.set('radio', new Radio(scene, d.x, d.y));
  },
  /** ptačí budka v zahradě, na ťuknutí vylétne ptáček; x, y = střed budky */
  birdhouse: (scene, d) => {
    scene.data.set('birdhouse', new BirdHouse(scene, d.x, d.y));
  },
};
