import type { HouseDef, RoomDef } from '../types';
import houseJson from '../house.json';
import kitchen from './kitchen.json';
import livingroom from './livingroom.json';

/** Registr místností. Novou místnost přidáš: JSON soubor + řádek sem. */
export const ROOMS: Record<string, RoomDef> = {
  kitchen: kitchen as RoomDef,
  livingroom: livingroom as RoomDef,
};

export const HOUSE: HouseDef = houseJson as HouseDef;
