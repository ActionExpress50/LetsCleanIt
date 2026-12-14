import { describe, expect, it } from 'vitest';
import app from '../../app.config.json';

/** app.config.json = jméno a identita hry pro web i Android aplikaci (Google Play). */
describe('app.config.json', () => {
  it('jméno se vejde do Google Play a pod ikonu', () => {
    expect(app.name.length).toBeGreaterThan(0);
    expect(app.name.length).toBeLessThanOrEqual(30); // limit názvu v Google Play
    expect(app.shortName.length).toBeLessThanOrEqual(12); // aby se pod ikonou neořízl
  });

  it('ID aplikace má platný tvar (po prvním nahrání do Google Play se už nesmí změnit)', () => {
    expect(app.appId).toMatch(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/);
    expect(app.appId).toBe('io.github.actionexpress50.letscleanit');
  });

  it('verze je ve tvaru 1.2.3', () => {
    expect(app.versionName).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('kontakt je prázdný, nebo e-mail', () => {
    expect(app.contactEmail === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(app.contactEmail)).toBe(true);
  });
});
