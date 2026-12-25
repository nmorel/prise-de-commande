import { describe, expect, test } from 'bun:test';
import { contrastRatio, PALETTE, SURFACE_BG } from '../../src/domain/palette';

describe('palette WCAG contrast guarantees', () => {
  test('every palette color meets WCAG AA text contrast (>= 4.5:1) and tile-edge contrast (>= 3:1)', () => {
    expect(PALETTE.length).toBe(12);
    for (const entry of PALETTE) {
      const textContrast = contrastRatio(entry.bg, entry.fg);
      const bgContrast = contrastRatio(entry.bg, SURFACE_BG);
      expect(textContrast).toBeGreaterThanOrEqual(4.5);
      expect(bgContrast).toBeGreaterThanOrEqual(3.0);
    }
  });
});
