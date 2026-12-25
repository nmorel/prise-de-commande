import {
  GRID_COLS,
  GRID_ROWS,
  MAX_CATEGORIES,
  SCHEMA_VERSION,
  SLOTS_PER_CATEGORY,
  type Category,
  type Cents,
  type ColorId,
  type Menu,
  type Product,
} from './types';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptySlots(): (Product | null)[] {
  return Array.from({ length: SLOTS_PER_CATEGORY }, () => null);
}

export function createCategory(name: string, id = generateId()): Category {
  return {
    id,
    name: name.trim() || 'Catégorie',
    slots: createEmptySlots(),
  };
}

export function createEmptyMenu(): Menu {
  return {
    schema: SCHEMA_VERSION,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    categories: [],
  };
}

export function createStarterMenu(): Menu {
  return {
    schema: SCHEMA_VERSION,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    categories: [createCategory('Boissons')],
  };
}

export function addCategory(menu: Menu, name: string): { menu: Menu; category: Category } | null {
  if (menu.categories.length >= MAX_CATEGORIES) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  const category = createCategory(trimmed);
  return {
    category,
    menu: {
      ...menu,
      categories: [...menu.categories, category],
    },
  };
}

export function renameCategory(menu: Menu, categoryId: string, name: string): Menu {
  const trimmed = name.trim();
  if (!trimmed) return menu;
  return {
    ...menu,
    categories: menu.categories.map((cat) =>
      cat.id === categoryId ? { ...cat, name: trimmed } : cat,
    ),
  };
}

export function moveCategory(menu: Menu, categoryId: string, direction: -1 | 1): Menu {
  const index = menu.categories.findIndex((cat) => cat.id === categoryId);
  if (index === -1) return menu;
  const target = index + direction;
  if (target < 0 || target >= menu.categories.length) return menu;
  const next = [...menu.categories];
  const [moved] = next.splice(index, 1);
  if (!moved) return menu;
  next.splice(target, 0, moved);
  return { ...menu, categories: next };
}

export function deleteCategory(menu: Menu, categoryId: string): Menu {
  return {
    ...menu,
    categories: menu.categories.filter((cat) => cat.id !== categoryId),
  };
}

export interface ProductInput {
  id?: string;
  name: string;
  priceCents: Cents;
  color: ColorId;
}

export function upsertProduct(
  menu: Menu,
  categoryId: string,
  slotIndex: number,
  input: ProductInput,
): { menu: Menu; product: Product } | null {
  if (slotIndex < 0 || slotIndex >= SLOTS_PER_CATEGORY) return null;
  const trimmedName = input.name.trim();
  if (!trimmedName) return null;

  const existingCat = menu.categories.find((cat) => cat.id === categoryId);
  if (!existingCat) return null;

  const existingSlot = existingCat.slots[slotIndex] ?? null;
  if (input.id) {
    for (const cat of menu.categories) {
      for (let i = 0; i < cat.slots.length; i += 1) {
        const slot = cat.slots[i];
        if (slot && slot.id === input.id && (cat.id !== categoryId || i !== slotIndex)) {
          return null;
        }
      }
    }
  }
  const product: Product = {
    id: input.id ?? existingSlot?.id ?? generateId(),
    name: trimmedName,
    priceCents: input.priceCents,
    color: input.color,
  };

  const nextCategories = menu.categories.map((cat) => {
    if (cat.id !== categoryId) return cat;
    const nextSlots = [...cat.slots];
    nextSlots[slotIndex] = product;
    return { ...cat, slots: nextSlots };
  });

  return { menu: { ...menu, categories: nextCategories }, product };
}

export function deleteProductAt(
  menu: Menu,
  categoryId: string,
  slotIndex: number,
): { menu: Menu; removedId: string | null } {
  if (slotIndex < 0 || slotIndex >= SLOTS_PER_CATEGORY) {
    return { menu, removedId: null };
  }
  const targetCat = menu.categories.find((cat) => cat.id === categoryId);
  const existing = targetCat?.slots[slotIndex] ?? null;
  if (!targetCat || !existing) {
    return { menu, removedId: null };
  }

  return {
    removedId: existing.id,
    menu: {
      ...menu,
      categories: menu.categories.map((cat) => {
        if (cat.id !== categoryId) return cat;
        const nextSlots = [...cat.slots];
        nextSlots[slotIndex] = null;
        return { ...cat, slots: nextSlots };
      }),
    },
  };
}

export function moveOrSwapProduct(
  menu: Menu,
  fromCategoryId: string,
  fromSlot: number,
  toCategoryId: string,
  toSlot: number,
): Menu {
  if (
    fromSlot < 0 ||
    fromSlot >= SLOTS_PER_CATEGORY ||
    toSlot < 0 ||
    toSlot >= SLOTS_PER_CATEGORY
  ) {
    return menu;
  }
  if (fromCategoryId === toCategoryId && fromSlot === toSlot) return menu;

  const fromCat = menu.categories.find((c) => c.id === fromCategoryId);
  const toCat = menu.categories.find((c) => c.id === toCategoryId);
  if (!fromCat || !toCat) return menu;

  const sourceProduct = fromCat.slots[fromSlot] ?? null;
  if (!sourceProduct) return menu;
  const targetProduct = toCat.slots[toSlot] ?? null;

  return {
    ...menu,
    categories: menu.categories.map((cat) => {
      if (cat.id !== fromCategoryId && cat.id !== toCategoryId) return cat;
      const nextSlots = [...cat.slots];
      if (cat.id === fromCategoryId) {
        nextSlots[fromSlot] = targetProduct;
      }
      if (cat.id === toCategoryId) {
        nextSlots[toSlot] = sourceProduct;
      }
      return { ...cat, slots: nextSlots };
    }),
  };
}

export function duplicateProductTo(
  menu: Menu,
  fromCategoryId: string,
  fromSlot: number,
  toCategoryId: string,
  toSlot: number,
): Menu {
  if (
    fromSlot < 0 ||
    fromSlot >= SLOTS_PER_CATEGORY ||
    toSlot < 0 ||
    toSlot >= SLOTS_PER_CATEGORY
  ) {
    return menu;
  }
  if (fromCategoryId === toCategoryId && fromSlot === toSlot) return menu;

  const fromCat = menu.categories.find((c) => c.id === fromCategoryId);
  const toCat = menu.categories.find((c) => c.id === toCategoryId);
  if (!fromCat || !toCat) return menu;

  const sourceProduct = fromCat.slots[fromSlot] ?? null;
  if (!sourceProduct) return menu;
  if (toCat.slots[toSlot] !== null) return menu;

  const clone: Product = {
    ...sourceProduct,
    id: generateId(),
  };

  return {
    ...menu,
    categories: menu.categories.map((cat) => {
      if (cat.id !== toCategoryId) return cat;
      const nextSlots = [...cat.slots];
      nextSlots[toSlot] = clone;
      return { ...cat, slots: nextSlots };
    }),
  };
}

export function countCategoryProducts(category: Category): number {
  let count = 0;
  for (const slot of category.slots) {
    if (slot !== null) count += 1;
  }
  return count;
}

export function countMenuProducts(menu: Menu): number {
  return menu.categories.reduce((acc, cat) => acc + countCategoryProducts(cat), 0);
}

export function getPopulatedCategories(menu: Menu): Category[] {
  return menu.categories.filter((cat) => countCategoryProducts(cat) > 0);
}

export function getLastOccupiedRow(category: Category): number {
  for (let i = category.slots.length - 1; i >= 0; i -= 1) {
    if (category.slots[i] !== null) {
      return Math.floor(i / GRID_COLS);
    }
  }
  return -1;
}

export function suggestSlotColor(category: Category, slotIndex: number): ColorId {
  const col = slotIndex % GRID_COLS;
  if (col > 0) {
    const left = category.slots[slotIndex - 1];
    if (left) return left.color;
  }
  if (slotIndex >= GRID_COLS) {
    const above = category.slots[slotIndex - GRID_COLS];
    if (above) return above.color;
  }
  for (let i = slotIndex - 1; i >= 0; i -= 1) {
    const prev = category.slots[i];
    if (prev) return prev.color;
  }
  return 'blue';
}
