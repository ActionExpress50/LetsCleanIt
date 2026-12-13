import { describe, expect, it } from 'vitest';
import { parseConfig } from '../../src/core/config';
import { clockAngles } from '../../src/core/clock';
import { IdleTracker } from '../../src/core/idle';
import { jitter, seededRng } from '../../src/core/random';

describe('parseConfig', () => {
  it('výchozí hodnoty', () => {
    expect(parseConfig('')).toEqual({
      debug: false, hintDelayMs: 10_000, startRoom: null, mute: false, voice: false, seed: null, renderer: 'canvas',
    });
  });
  it('ladicí parametry', () => {
    expect(parseConfig('?debug&hint=3&room=kitchen&mute&voice&seed=7&renderer=webgl')).toEqual({
      debug: true, hintDelayMs: 3000, startRoom: 'kitchen', mute: true, voice: true, seed: 7, renderer: 'webgl',
    });
  });
  it('renderer: jen canvas / webgl / auto, jinak canvas', () => {
    expect(parseConfig('?renderer=auto').renderer).toBe('auto');
    expect(parseConfig('?renderer=xyz').renderer).toBe('canvas');
  });
  it('nesmyslná nápověda = výchozí', () => {
    expect(parseConfig('?hint=abc').hintDelayMs).toBe(10_000);
  });
});

describe('IdleTracker', () => {
  it('nápověda po 10 s nečinnosti, dotyk ji odloží', () => {
    const t = new IdleTracker(10_000, 0);
    expect(t.isIdle(9_999)).toBe(false);
    expect(t.isIdle(10_000)).toBe(true);
    t.poke(10_000);
    expect(t.isIdle(15_000)).toBe(false);
  });
});

describe('random', () => {
  it('se stejným semínkem stejný výsledek', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('jitter drží rozsah', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 100; i++) {
      const p = jitter(100, 100, 10, rng);
      expect(Math.abs(p.x - 100)).toBeLessThanOrEqual(10);
      expect(Math.abs(p.y - 100)).toBeLessThanOrEqual(10);
    }
  });

  it('hodiny: ručičky podle skutečného času', () => {
    expect(clockAngles(new Date(2026, 11, 13, 12, 0, 0))).toEqual({ hour: 0, minute: 0 });
    expect(clockAngles(new Date(2026, 11, 13, 16, 30, 0))).toEqual({ hour: 135, minute: 180 });
    expect(clockAngles(new Date(2026, 11, 13, 9, 15, 30)).minute).toBeCloseTo(93, 5);
  });
});
