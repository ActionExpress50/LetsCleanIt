import { describe, expect, it } from 'vitest';
import { CoverageGrid } from '../../src/core/coverage';

describe('CoverageGrid', () => {
  it('bez špíny je hotovo', () => {
    expect(new CoverageGrid(100, 100).ratio()).toBe(1);
  });

  it('postupně čistí jen špinavé buňky', () => {
    const g = new CoverageGrid(200, 100, 10);
    g.markDirty(50, 50, 30);
    expect(g.ratio()).toBe(0);
    // drhnutí jinde nic nedělá
    expect(g.paint(170, 50, 20)).toBe(0);
    const half = g.paint(35, 50, 20);
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    expect(g.paint(50, 50, 40)).toBe(1);
  });

  it('najde ještě špinavé místo pro nápovědu', () => {
    const g = new CoverageGrid(200, 100, 10);
    g.markDirty(150, 50, 10);
    const spot = g.findDirtySpot()!;
    expect(Math.abs(spot.x - 150)).toBeLessThanOrEqual(10);
    g.paint(150, 50, 30);
    expect(g.findDirtySpot()).toBeNull();
  });

  it('markAllDirty pro vysávání celé plochy', () => {
    const g = new CoverageGrid(40, 40, 10);
    g.markAllDirty();
    g.paint(10, 10, 15);
    expect(g.ratio()).toBeGreaterThan(0);
    expect(g.ratio()).toBeLessThan(1);
  });

  it('okraje mimo plochu nepadají', () => {
    const g = new CoverageGrid(50, 50, 10);
    g.markDirty(-100, -100, 20);
    expect(() => g.paint(500, 500, 100)).not.toThrow();
  });

  it('elipsa (koberec): rohy obdélníku se nepočítají', () => {
    const g = new CoverageGrid(200, 100, 10);
    g.markEllipseDirty(100, 50, 100, 50);
    // roh je mimo elipsu: vyčištění rohu nic nepřidá
    expect(g.paint(5, 5, 8)).toBe(0);
    // střed ano, a přejetí celé plochy je 100 %
    expect(g.paint(100, 50, 20)).toBeGreaterThan(0);
    for (let x = 0; x <= 200; x += 20) g.paint(x, 50, 60);
    expect(g.ratio()).toBe(1);
  });
});

describe('CoverageGrid: víc tahů', () => {
  it('s menším amount je potřeba místo přejet víckrát', () => {
    const g = new CoverageGrid(100, 100, 10);
    g.markDirty(50, 50, 20);
    expect(g.paint(50, 50, 30, 0.34)).toBe(0);
    expect(g.paint(50, 50, 30, 0.34)).toBe(0);
    expect(g.paint(50, 50, 30, 0.34)).toBe(1);
  });
});
