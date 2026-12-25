import { describe, expect, test } from 'bun:test';
import {
  addCategory,
  countMenuProducts,
  createStarterMenu,
  deleteCategory,
  deleteProductAt,
  duplicateProductTo,
  getLastOccupiedRow,
  getPopulatedCategories,
  moveCategory,
  moveOrSwapProduct,
  suggestSlotColor,
  upsertProduct,
} from '../../src/domain/menu';
import { createExampleBuvetteMenu } from '../../src/domain/preset';
import { MAX_CATEGORIES } from '../../src/domain/types';

describe('menu domain operations', () => {
  test('preserves slot holes in example preset', () => {
    const menu = createExampleBuvetteMenu();
    const boissons = menu.categories[0]!;
    expect(boissons.slots[0]).toBeNull();
    expect(boissons.slots[1]?.name).toBe('Soft 25cl');
    expect(boissons.slots[2]?.name).toBe('Soft 33cl');
    expect(boissons.slots[3]).toBeNull();
    expect(getLastOccupiedRow(boissons)).toBe(4);
    expect(countMenuProducts(menu)).toBe(24);
  });

  test('moves and swaps products across slots and categories without shifting neighbors', () => {
    const menu = createExampleBuvetteMenu();
    const catId = menu.categories[0]!.id;
    const snacksId = menu.categories[1]!.id;

    // Move Soft 25cl (slot 1) into empty slot 0
    const moved = moveOrSwapProduct(menu, catId, 1, catId, 0);
    expect(moved.categories[0]!.slots[0]?.name).toBe('Soft 25cl');
    expect(moved.categories[0]!.slots[1]).toBeNull();
    expect(moved.categories[0]!.slots[2]?.name).toBe('Soft 33cl');

    // Swap slot 0 (Soft 25cl) with slot 2 (Soft 33cl)
    const swapped = moveOrSwapProduct(moved, catId, 0, catId, 2);
    expect(swapped.categories[0]!.slots[0]?.name).toBe('Soft 33cl');
    expect(swapped.categories[0]!.slots[2]?.name).toBe('Soft 25cl');

    // Move across categories
    const cross = moveOrSwapProduct(swapped, catId, 0, snacksId, 10);
    expect(cross.categories[0]!.slots[0]).toBeNull();
    expect(cross.categories[1]!.slots[10]?.name).toBe('Soft 33cl');
  });

  test('duplicates product into empty slot with fresh id, and refuses occupied slot', () => {
    const menu = createExampleBuvetteMenu();
    const catId = menu.categories[0]!.id;
    const duped = duplicateProductTo(menu, catId, 1, catId, 0);
    const orig = duped.categories[0]!.slots[1]!;
    const copy = duped.categories[0]!.slots[0]!;
    expect(copy.name).toBe(orig.name);
    expect(copy.priceCents).toBe(orig.priceCents);
    expect(copy.id).not.toBe(orig.id);

    // Target slot 2 is occupied by Soft 33cl -> must stay untouched
    const blocked = duplicateProductTo(duped, catId, 1, catId, 2);
    expect(blocked).toBe(duped);
    expect(blocked.categories[0]!.slots[2]?.name).toBe('Soft 33cl');
  });

  test('rejects stale upsert that would create duplicate product IDs across slots', () => {
    const menu = createExampleBuvetteMenu();
    const catId = menu.categories[0]!.id;
    const existingId = menu.categories[0]!.slots[1]!.id;
    const result = upsertProduct(menu, catId, 0, {
      id: existingId,
      name: 'Stale edit',
      priceCents: 300,
      color: 'blue',
    });
    expect(result).toBeNull();
  });

  test('suggests left or above neighbor color for new slots', () => {
    const menu = createExampleBuvetteMenu();
    const boissons = menu.categories[0]!;
    // Slot 3 has Soft 33cl (blue) to its left
    expect(suggestSlotColor(boissons, 3)).toBe('blue');
    // Slot 20 (row 5 col 0) has Blanc 15cl (sky) directly above
    expect(suggestSlotColor(boissons, 20)).toBe('sky');
  });

  test('enforces max 12 categories and reorders cleanly', () => {
    let menu = createStarterMenu();
    for (let i = 2; i <= MAX_CATEGORIES; i += 1) {
      const res = addCategory(menu, `Cat ${i}`);
      expect(res).not.toBeNull();
      menu = res!.menu;
    }
    expect(menu.categories.length).toBe(MAX_CATEGORIES);
    expect(addCategory(menu, 'Overflow')).toBeNull();

    const secondId = menu.categories[1]!.id;
    const movedUp = moveCategory(menu, secondId, -1);
    expect(movedUp.categories[0]!.id).toBe(secondId);

    const afterDelete = deleteCategory(movedUp, secondId);
    expect(afterDelete.categories.length).toBe(MAX_CATEGORIES - 1);
  });

  test('deleteProductAt removes only the targeted slot and getPopulatedCategories filters empties', () => {
    const starter = createStarterMenu();
    const catId = starter.categories[0]!.id;
    expect(getPopulatedCategories(starter)).toHaveLength(0);

    const upserted = upsertProduct(starter, catId, 5, {
      name: 'Café',
      priceCents: 150,
      color: 'brown',
    })!;
    expect(getPopulatedCategories(upserted.menu)).toHaveLength(1);

    const { menu: cleared, removedId } = deleteProductAt(upserted.menu, catId, 5);
    expect(removedId).toBe(upserted.product.id);
    expect(getPopulatedCategories(cleared)).toHaveLength(0);
  });
});
