/**
 * Běhová konfigurace. Ladicí přepínače se zapínají parametry v URL, např.:
 *   ?debug            – ladicí panel (reset postupu, odemknout vše, splnit místnost…)
 *   ?hint=3           – nápověda už po 3 s místo 10 s
 *   ?room=kitchen     – rovnou do místnosti (přeskočí úvod a mapu)
 *   ?mute             – bez zvuku a hlasu
 *   ?seed=42          – pevné rozmístění nepořádku (opakovatelné testy)
 */
export interface RuntimeConfig {
  debug: boolean;
  hintDelayMs: number;
  startRoom: string | null;
  mute: boolean;
  seed: number | null;
}

export function parseConfig(search: string): RuntimeConfig {
  const p = new URLSearchParams(search);
  const num = (key: string) => {
    const v = p.get(key);
    if (v === null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const hint = num('hint');
  return {
    debug: p.has('debug'),
    hintDelayMs: hint !== null && hint > 0 ? hint * 1000 : 10_000,
    startRoom: p.get('room'),
    mute: p.has('mute'),
    seed: num('seed'),
  };
}

export const config: RuntimeConfig = parseConfig(typeof location !== 'undefined' ? location.search : '');
