import { OBJECTS } from './objects';
import { UI } from './ui';
import { BACKDROPS } from './backdrops';
import { LIVINGROOM_ART } from './livingroom';
import { BATHROOM_ART } from './bathroom';
import { KIDSROOM_ART } from './kidsroom';
import { LAUNDRY_ART } from './laundry';
import { GARAGE_ART } from './garage';
import { GARDEN_ART } from './garden';
import { TITLE_ART } from './title';
import { ATTIC_ART } from './attic';
import { FINALE_ART } from './finale';
import type { ArtDef } from './types';

/**
 * Všechny kresby hry pod klíči textur. Bez Phaseru, takže je unit testy můžou zkontrolovat v Node.
 * Novou místnost přidáš: `src/art/<místnost>.ts` s `<MÍSTNOST>_ART` + řádek sem.
 */
export const ART: Record<string, ArtDef> = {
  ...OBJECTS,
  ...UI,
  ...BACKDROPS,
  ...LIVINGROOM_ART,
  ...BATHROOM_ART,
  ...KIDSROOM_ART,
  ...LAUNDRY_ART,
  ...GARAGE_ART,
  ...GARDEN_ART,
  ...TITLE_ART,
  ...ATTIC_ART,
  ...FINALE_ART,
};
