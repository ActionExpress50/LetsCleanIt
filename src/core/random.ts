export type Rng = () => number;

/** Deterministický generátor (mulberry32) – testy a ladění se semínkem. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mírně posune pozici – "nepořádek je pokaždé trochu jinde". */
export function jitter(x: number, y: number, amount: number, rng: Rng): { x: number; y: number } {
  return {
    x: Math.round(x + (rng() * 2 - 1) * amount),
    y: Math.round(y + (rng() * 2 - 1) * amount),
  };
}
