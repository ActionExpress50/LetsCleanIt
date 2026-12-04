import type { RoomDef, Voice } from './types';
import phrasesJson from './phrases.json';

export const PHRASES: Record<string, Voice> = phrasesJson;

/** Všechny věty, které hra může říct. Používá generátor hlasu (přes JSON) a test úplnosti. */
export function collectVoices(rooms: RoomDef[], phrases: Record<string, Voice> = PHRASES): Voice[] {
  const out: Voice[] = [...Object.values(phrases)];
  for (const r of rooms) {
    out.push(r.intro, r.done);
    for (const t of r.tasks) out.push(t.voice);
  }
  return out;
}
