/**
 * Běhová konfigurace. Ladicí přepínače se zapínají parametry v URL, např.:
 *   ?debug            – ladicí panel (reset postupu, odemknout vše, splnit místnost…)
 *   ?hint=3           – žárovka s nápovědou se nabídne už po 3 s nečinnosti místo 10 s
 *   ?room=kitchen     – rovnou do místnosti (přeskočí úvod a mapu)
 *   ?mute             – bez zvuku a hlasu
 *   ?voice            – zapne mluvené komentáře (zatím jsou ve výchozím stavu vypnuté)
 *   ?seed=42          – pevné rozmístění nepořádku (opakovatelné testy)
 *   ?renderer=webgl   – vykreslování přes WebGL (`auto` = nech vybrat Phaser); výchozí je canvas
 */

/**
 * Výchozí renderer je Canvas: hra má pár obrázků a jednu vrstvu špíny, výkon WebGL nepotřebuje.
 * WebGL na emulátorech (BlueStacks) a slabých tabletech padá při startu („Framebuffer Unsupported“,
 * ztráta kontextu) a dítě pak vidí jen bílou plochu. Canvas tyhle potíže nemá.
 */
export type RendererChoice = 'canvas' | 'webgl' | 'auto';

export interface RuntimeConfig {
  debug: boolean;
  hintDelayMs: number;
  startRoom: string | null;
  mute: boolean;
  /** Mluvené komentáře (úvod místnosti, instrukce, pochvala). Zatím vypnuté, zapne je `?voice`. */
  voice: boolean;
  seed: number | null;
  renderer: RendererChoice;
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
  const r = p.get('renderer');
  const renderer: RendererChoice = r === 'webgl' || r === 'auto' ? r : 'canvas';
  return {
    renderer,
    debug: p.has('debug'),
    hintDelayMs: hint !== null && hint > 0 ? hint * 1000 : 10_000,
    startRoom: p.get('room'),
    mute: p.has('mute'),
    voice: p.has('voice'),
    seed: num('seed'),
  };
}

export const config: RuntimeConfig = parseConfig(typeof location !== 'undefined' ? location.search : '');
