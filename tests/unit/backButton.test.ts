import { describe, expect, it } from 'vitest';
import { backAction } from '../../src/core/backButton';

describe('tlačítko Zpět na Androidu', () => {
  it('na úvodu a na mapě hru zavře', () => {
    expect(backAction(['Title'], false)).toBe('exit');
    expect(backAction(['Map'], false)).toBe('exit');
  });
  it('při oslavě zavře jen oslavu', () => {
    expect(backAction(['Map'], true)).toBe('closeFinale');
  });
  it('s otevřeným resetem na úvodu zavře jen okénko', () => {
    expect(backAction(['Title'], false, true)).toBe('closeReset');
  });
  it('v místnosti nic neudělá (dítě ho spustí omylem při přetahování)', () => {
    expect(backAction(['Room'], false)).toBe('ignore');
  });
  it('při načítání nic neudělá', () => {
    expect(backAction(['Boot'], false)).toBe('ignore');
    expect(backAction([], false)).toBe('ignore');
  });
});
