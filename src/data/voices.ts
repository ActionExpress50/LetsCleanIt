import { isDragTask, type RoomDef, type Voice } from './types';
import phrasesJson from './phrases.json';

export const PHRASES: Record<string, Voice> = phrasesJson;

/**
 * Všechny věty, které hra může říct. Používá generátor hlasu (přes JSON) a test úplnosti.
 * Kromě úvodní věty úkolu i věty jeho dalších kroků (`then`, `rinse`, `dry`, `store`).
 */
export function collectVoices(rooms: RoomDef[], phrases: Record<string, Voice> = PHRASES): Voice[] {
  const out: Voice[] = [...Object.values(phrases)];
  for (const r of rooms) {
    out.push(r.intro, r.done);
    for (const t of r.tasks) {
      out.push(t.voice);
      if (t.waitVoice) out.push(t.waitVoice);
      if (isDragTask(t) && t.then) out.push(t.then.voice);
      if (t.type === 'wash') out.push(t.rinse.voice, t.dry.voice, t.store.voice);
    }
  }
  return out;
}
