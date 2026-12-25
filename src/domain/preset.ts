import { createEmptySlots } from './menu';
import {
  GRID_COLS,
  GRID_ROWS,
  SCHEMA_VERSION,
  type Category,
  type ColorId,
  type Menu,
  type Product,
} from './types';

function makeProduct(id: string, name: string, priceCents: number, color: ColorId): Product {
  return { id, name, priceCents, color };
}

function buildCategory(
  id: string,
  name: string,
  entries: readonly (readonly [number, Product])[],
): Category {
  const slots = createEmptySlots();
  for (const [index, product] of entries) {
    slots[index] = product;
  }
  return { id, name, slots };
}

/**
 * Built-in "Buvette" preset matching the reference screenshots (including preserved holes
 * in row 1 slots 0 and 3) plus a second "Snacks" category demonstrating multi-category & consigne.
 */
export function createExampleBuvetteMenu(): Menu {
  const boissons = buildCategory('preset-boissons', 'Boissons', [
    // Row 0: slots 0 and 3 deliberately empty (muscle-memory gaps)
    [1, makeProduct('p-soft-25', 'Soft 25cl', 250, 'blue')],
    [2, makeProduct('p-soft-33', 'Soft 33cl', 300, 'blue')],
    // Row 1: Pression A (green)
    [4, makeProduct('p-pa-25', 'Pression A 25cl', 250, 'green')],
    [5, makeProduct('p-pa-50', 'Pression A 50cl', 450, 'green')],
    [6, makeProduct('p-pa-100', 'Pression A 100cl', 900, 'green')],
    [7, makeProduct('p-pa-150', 'Pression A 150cl', 1300, 'green')],
    // Row 2: Pression B (yellow)
    [8, makeProduct('p-pb-25', 'Pression B 25cl', 300, 'yellow')],
    [9, makeProduct('p-pb-50', 'Pression B 50cl', 550, 'yellow')],
    [10, makeProduct('p-pb-100', 'Pression B 100cl', 1100, 'yellow')],
    [11, makeProduct('p-pb-150', 'Pression B 150cl', 1600, 'yellow')],
    // Row 3: Pression C (red)
    [12, makeProduct('p-pc-25', 'Pression C 25cl', 350, 'red')],
    [13, makeProduct('p-pc-50', 'Pression C 50cl', 650, 'red')],
    [14, makeProduct('p-pc-100', 'Pression C 100cl', 1300, 'red')],
    [15, makeProduct('p-pc-150', 'Pression C 150cl', 1900, 'red')],
    // Row 4: Vins & bouteilles
    [16, makeProduct('p-blanc-15', 'Blanc 15cl', 200, 'sky')],
    [17, makeProduct('p-rose-15', 'Rosé 15cl', 200, 'rose')],
    [18, makeProduct('p-biere-33', 'Bière bouteille 33cl', 450, 'brown')],
    [19, makeProduct('p-rouge-75', 'Bouteille rouge 75cl', 1200, 'violet')],
  ]);

  const snacks = buildCategory('preset-snacks', 'Snacks', [
    [0, makeProduct('p-frites', 'Frites', 350, 'orange')],
    [1, makeProduct('p-hotdog', 'Hot-dog', 450, 'orange')],
    [2, makeProduct('p-crepe', 'Crêpe sucre', 250, 'white')],
    [3, makeProduct('p-gateau', 'Part gâteau', 200, 'rose')],
    [4, makeProduct('p-consigne-plus', 'Consigne gobelet', 100, 'slate')],
    [5, makeProduct('p-consigne-minus', 'Retour consigne', -100, 'slate')],
  ]);

  return {
    schema: SCHEMA_VERSION,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    categories: [boissons, snacks],
  };
}
