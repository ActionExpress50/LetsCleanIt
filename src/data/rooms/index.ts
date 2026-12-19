import type { HouseDef, RoomDef } from '../types';
import houseJson from '../house.json';
import kitchen from './kitchen.json';
import livingroom from './livingroom.json';
import bathroom from './bathroom.json';
import kidsroom from './kidsroom.json';
import laundry from './laundry.json';
import garage from './garage.json';
import garden from './garden.json';
import attic from './attic.json';

/** Registr místností. Novou místnost přidáš: JSON soubor + řádek sem. */
export const ROOMS: Record<string, RoomDef> = {
  kitchen: kitchen as RoomDef,
  livingroom: livingroom as RoomDef,
  bathroom: bathroom as RoomDef,
  kidsroom: kidsroom as RoomDef,
  laundry: laundry as RoomDef,
  garage: garage as RoomDef,
  garden: garden as RoomDef,
  attic: attic as RoomDef,
};

export const HOUSE: HouseDef = houseJson as HouseDef;
