import { createEmptyOrder, createEmptySession } from './order';
import { isColorId } from './palette';
import {
  GRID_COLS,
  GRID_ROWS,
  MAX_CATEGORIES,
  MAX_PRICE_CENTS,
  SCHEMA_VERSION,
  SLOTS_PER_CATEGORY,
  type Category,
  type Menu,
  type MenuExportPayload,
  type OrderState,
  type Product,
  type SessionStats,
} from './types';

export const STORAGE_KEYS = {
  menu: 'prise-de-commande:v1:menu',
  order: 'prise-de-commande:v1:order',
  session: 'prise-de-commande:v1:session',
  corrupt: 'prise-de-commande:v1:corrupt',
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateProduct(raw: unknown, seenIds: Set<string>): Product | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) return null;
  if (seenIds.has(raw.id)) return null;
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) return null;
  if (
    typeof raw.priceCents !== 'number' ||
    !Number.isSafeInteger(raw.priceCents) ||
    Math.abs(raw.priceCents) > MAX_PRICE_CENTS
  ) {
    return null;
  }
  if (!isColorId(raw.color)) return null;

  seenIds.add(raw.id);
  return {
    id: raw.id,
    name: raw.name.trim(),
    priceCents: raw.priceCents,
    color: raw.color,
  };
}

export function validateMenu(raw: unknown): Menu | null {
  if (!isRecord(raw)) return null;
  if (raw.schema !== SCHEMA_VERSION) return null;
  if (raw.cols !== GRID_COLS || raw.rows !== GRID_ROWS) return null;
  if (!Array.isArray(raw.categories) || raw.categories.length > MAX_CATEGORIES) return null;

  const seenCategoryIds = new Set<string>();
  const seenProductIds = new Set<string>();
  const categories: Category[] = [];

  for (const rawCat of raw.categories) {
    if (!isRecord(rawCat)) return null;
    if (typeof rawCat.id !== 'string' || rawCat.id.trim().length === 0) return null;
    if (seenCategoryIds.has(rawCat.id)) return null;
    if (typeof rawCat.name !== 'string' || rawCat.name.trim().length === 0) return null;
    if (!Array.isArray(rawCat.slots) || rawCat.slots.length > SLOTS_PER_CATEGORY) return null;

    const slots: (Product | null)[] = Array.from({ length: SLOTS_PER_CATEGORY }, () => null);
    for (let i = 0; i < rawCat.slots.length; i += 1) {
      const rawSlot = rawCat.slots[i];
      if (rawSlot === null || rawSlot === undefined) {
        slots[i] = null;
      } else {
        const product = validateProduct(rawSlot, seenProductIds);
        if (!product) return null;
        slots[i] = product;
      }
    }

    seenCategoryIds.add(rawCat.id);
    categories.push({
      id: rawCat.id,
      name: rawCat.name.trim(),
      slots,
    });
  }

  return {
    schema: SCHEMA_VERSION,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    categories,
  };
}

export function validateOrder(raw: unknown): OrderState | null {
  if (!isRecord(raw)) return null;
  if (raw.schema !== SCHEMA_VERSION) return null;
  if (!isRecord(raw.qty)) return null;

  const qty: Record<string, number> = {};
  for (const [productId, value] of Object.entries(raw.qty)) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 999) {
      return null;
    }
    qty[productId] = value;
  }

  return { schema: SCHEMA_VERSION, qty };
}

export function validateSession(raw: unknown): SessionStats | null {
  if (!isRecord(raw)) return null;
  if (raw.schema !== SCHEMA_VERSION) return null;
  if (!isRecord(raw.cash) || !isRecord(raw.card)) return null;

  const cashCount = raw.cash.count;
  const cashCents = raw.cash.cents;
  const cardCount = raw.card.count;
  const cardCents = raw.card.cents;

  if (
    typeof cashCount !== 'number' ||
    !Number.isSafeInteger(cashCount) ||
    cashCount < 0 ||
    typeof cashCents !== 'number' ||
    !Number.isSafeInteger(cashCents) ||
    typeof cardCount !== 'number' ||
    !Number.isSafeInteger(cardCount) ||
    cardCount < 0 ||
    typeof cardCents !== 'number' ||
    !Number.isSafeInteger(cardCents)
  ) {
    return null;
  }

  return {
    schema: SCHEMA_VERSION,
    cash: { count: cashCount, cents: cashCents },
    card: { count: cardCount, cents: cardCents },
  };
}

export interface LoadMenuResult {
  menu: Menu | null;
  corrupted: boolean;
}

export function loadMenuFromStorage(storage: StorageLike): LoadMenuResult {
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEYS.menu);
  } catch {
    return { menu: null, corrupted: false };
  }
  if (raw === null) return { menu: null, corrupted: false };

  try {
    const parsed: unknown = JSON.parse(raw);
    const menu = validateMenu(parsed);
    if (menu) return { menu, corrupted: false };
  } catch {
    // fall through to backup corrupt payload
  }

  try {
    storage.setItem(STORAGE_KEYS.corrupt, raw);
  } catch {
    // ignore backup quota errors
  }
  return { menu: null, corrupted: true };
}

export function loadOrderFromStorage(storage: StorageLike): OrderState {
  try {
    const raw = storage.getItem(STORAGE_KEYS.order);
    if (!raw) return createEmptyOrder();
    const parsed: unknown = JSON.parse(raw);
    return validateOrder(parsed) ?? createEmptyOrder();
  } catch {
    return createEmptyOrder();
  }
}

export function loadSessionFromStorage(storage: StorageLike): SessionStats {
  try {
    const raw = storage.getItem(STORAGE_KEYS.session);
    if (!raw) return createEmptySession();
    const parsed: unknown = JSON.parse(raw);
    return validateSession(parsed) ?? createEmptySession();
  } catch {
    return createEmptySession();
  }
}

export function saveJsonToStorage(storage: StorageLike, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function serializeMenuExport(menu: Menu, now = new Date()): string {
  const payload: MenuExportPayload = {
    app: 'prise-de-commande',
    schema: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    menu,
  };
  return JSON.stringify(payload, null, 2);
}

export type ParseImportResult =
  | { ok: true; menu: Menu }
  | { ok: false; error: string };

export function parseMenuImport(jsonText: string): ParseImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Le fichier ne contient pas un JSON valide.' };
  }

  if (isRecord(parsed) && parsed.app === 'prise-de-commande' && 'menu' in parsed) {
    if (parsed.schema !== SCHEMA_VERSION) {
      return { ok: false, error: 'Version de fichier non prise en charge.' };
    }
    const menu = validateMenu(parsed.menu);
    if (!menu) {
      return { ok: false, error: 'La structure du menu dans ce fichier est invalide.' };
    }
    return { ok: true, menu };
  }

  const directMenu = validateMenu(parsed);
  if (directMenu) {
    return { ok: true, menu: directMenu };
  }

  return { ok: false, error: 'Ce fichier ne correspond pas à un menu Prise de commande.' };
}
