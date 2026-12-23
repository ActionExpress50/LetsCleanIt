import { describe, expect, it } from 'vitest';
import { HandStrokes } from '../../src/core/handStrokes';

/** Přejede body po 16 ms a vrátí indexy, kde začal nový tah. */
function turns(points: [number, number][], h = new HandStrokes(), t0 = 0): number[] {
  return points.flatMap(([x, y], i) => (h.move(x, y, t0 + i * 16) ? [i] : []));
}

describe('HandStrokes', () => {
  it('rovný tah začne jen jednou', () => {
    expect(turns([[0, 0], [20, 0], [40, 2], [60, 0], [80, 1]])).toEqual([0]);
  });

  it('obrat pozná hned, i s krokem na další řádek', () => {
    expect(turns([[0, 0], [30, 0], [60, 0], [90, 0], [60, 0], [30, 0]])).toEqual([0, 4]);
    expect(turns([[0, 0], [30, 0], [60, 0], [90, 0], [90, 14], [60, 14], [30, 14]])).toEqual([0, 5]);
  });

  it('kroužení je jeden dlouhý tah', () => {
    const circle = Array.from({ length: 40 }, (_, i): [number, number] => [Math.cos(i / 5) * 80, Math.sin(i / 5) * 80]);
    expect(turns(circle)).toEqual([0]);
  });

  it('třes na místě není tah, pohyb po pauze ano', () => {
    const h = new HandStrokes();
    expect(turns([[0, 0], [3, 0], [-3, 0], [3, 1]], h)).toEqual([0]);
    expect(h.move(40, 0, 1000)).toBe(true);
  });
});
