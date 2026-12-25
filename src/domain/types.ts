export const GRID_COLS = 4;
export const GRID_ROWS = 10;
export const SLOTS_PER_CATEGORY = GRID_COLS * GRID_ROWS;
export const MAX_CATEGORIES = 12;
export const MAX_PRICE_CENTS = 999_999; // ±9 999,99 €
export const SCHEMA_VERSION = 1;

export type ColorId =
  | 'blue'
  | 'sky'
  | 'green'
  | 'lime'
  | 'yellow'
  | 'orange'
  | 'red'
  | 'rose'
  | 'violet'
  | 'brown'
  | 'white'
  | 'slate';

export type Cents = number;

export interface Product {
  id: string;
  name: string;
  priceCents: Cents;
  color: ColorId;
}

export interface Category {
  id: string;
  name: string;
  slots: (Product | null)[];
}

export interface Menu {
  schema: typeof SCHEMA_VERSION;
  cols: typeof GRID_COLS;
  rows: typeof GRID_ROWS;
  categories: Category[];
}

export interface OrderState {
  schema: typeof SCHEMA_VERSION;
  qty: Record<string, number>;
}

export interface OrderLine {
  product: Product;
  categoryId: string;
  slotIndex: number;
  quantity: number;
  lineTotalCents: Cents;
}

export type PaymentMethod = 'cash' | 'card';

export interface PaymentTotals {
  count: number;
  cents: Cents;
}

export interface SessionStats {
  schema: typeof SCHEMA_VERSION;
  cash: PaymentTotals;
  card: PaymentTotals;
}

export interface MenuExportPayload {
  app: 'prise-de-commande';
  schema: typeof SCHEMA_VERSION;
  exportedAt: string;
  menu: Menu;
}
