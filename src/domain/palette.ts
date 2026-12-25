import type { ColorId } from './types';

export interface PaletteEntry {
  id: ColorId;
  label: string;
  bg: string;
  fg: string;
}

export const SURFACE_BG = '#111214';

export const PALETTE: readonly PaletteEntry[] = [
  { id: 'blue', label: 'Bleu', bg: '#2563DB', fg: '#FFFFFF' },
  { id: 'sky', label: 'Ciel', bg: '#8CCBFF', fg: '#111214' },
  { id: 'green', label: 'Vert', bg: '#1B7F3B', fg: '#FFFFFF' },
  { id: 'lime', label: 'Citron', bg: '#B5E048', fg: '#111214' },
  { id: 'yellow', label: 'Jaune', bg: '#FFD21F', fg: '#111214' },
  { id: 'orange', label: 'Orange', bg: '#FF9A3D', fg: '#111214' },
  { id: 'red', label: 'Rouge', bg: '#C9252D', fg: '#FFFFFF' },
  { id: 'rose', label: 'Rosé', bg: '#FFB3C7', fg: '#111214' },
  { id: 'violet', label: 'Violet', bg: '#8449D0', fg: '#FFFFFF' },
  { id: 'brown', label: 'Marron', bg: '#8A5533', fg: '#FFFFFF' },
  { id: 'white', label: 'Blanc', bg: '#F4F1EA', fg: '#111214' },
  { id: 'slate', label: 'Gris', bg: '#646C7C', fg: '#FFFFFF' },
] as const;

const PALETTE_MAP = new Map<ColorId, PaletteEntry>(PALETTE.map((entry) => [entry.id, entry]));

export function isColorId(value: unknown): value is ColorId {
  return typeof value === 'string' && PALETTE_MAP.has(value as ColorId);
}

export function getPaletteEntry(id: ColorId): PaletteEntry {
  return PALETTE_MAP.get(id) ?? PALETTE[0]!;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function linearizeChannel(c: number): number {
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex);
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
