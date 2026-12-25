import {
  SCHEMA_VERSION,
  type Cents,
  type Menu,
  type OrderLine,
  type OrderState,
  type PaymentMethod,
  type SessionStats,
} from './types';

export function createEmptyOrder(): OrderState {
  return {
    schema: SCHEMA_VERSION,
    qty: {},
  };
}

export function incrementOrderItem(order: OrderState, productId: string, delta = 1): OrderState {
  const current = order.qty[productId] ?? 0;
  const nextQty = current + delta;
  return setOrderItemQuantity(order, productId, nextQty);
}

export function setOrderItemQuantity(order: OrderState, productId: string, qty: number): OrderState {
  const safeQty = Math.max(0, Math.min(999, Math.trunc(qty)));
  const next = { ...order.qty };
  if (safeQty <= 0) {
    delete next[productId];
  } else {
    next[productId] = safeQty;
  }
  return {
    schema: SCHEMA_VERSION,
    qty: next,
  };
}

export function pruneOrderForMenu(order: OrderState, menu: Menu): OrderState {
  const validIds = new Set<string>();
  for (const cat of menu.categories) {
    for (const slot of cat.slots) {
      if (slot) validIds.add(slot.id);
    }
  }

  let changed = false;
  const nextQty: Record<string, number> = {};
  for (const [productId, quantity] of Object.entries(order.qty)) {
    if (validIds.has(productId) && Number.isInteger(quantity) && quantity > 0) {
      nextQty[productId] = quantity;
    } else {
      changed = true;
    }
  }

  return changed ? { schema: SCHEMA_VERSION, qty: nextQty } : order;
}

/**
 * Returns order lines ordered deterministically by category and grid slot position.
 */
export function getOrderLines(menu: Menu, order: OrderState): OrderLine[] {
  const lines: OrderLine[] = [];
  for (const category of menu.categories) {
    for (let slotIndex = 0; slotIndex < category.slots.length; slotIndex += 1) {
      const product = category.slots[slotIndex];
      if (!product) continue;
      const quantity = order.qty[product.id] ?? 0;
      if (quantity <= 0) continue;
      lines.push({
        product,
        categoryId: category.id,
        slotIndex,
        quantity,
        lineTotalCents: product.priceCents * quantity,
      });
    }
  }
  return lines;
}

export function getOrderTotalCents(lines: readonly OrderLine[]): Cents {
  return lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
}

export function getOrderItemCount(lines: readonly OrderLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function createEmptySession(): SessionStats {
  return {
    schema: SCHEMA_VERSION,
    cash: { count: 0, cents: 0 },
    card: { count: 0, cents: 0 },
  };
}

export function recordCompletedOrder(
  session: SessionStats,
  method: PaymentMethod,
  totalCents: Cents,
): SessionStats {
  const bucket = session[method];
  return {
    ...session,
    [method]: {
      count: bucket.count + 1,
      cents: bucket.cents + totalCents,
    },
  };
}

export function revertCompletedOrder(
  session: SessionStats,
  method: PaymentMethod,
  totalCents: Cents,
): SessionStats {
  const bucket = session[method];
  if (bucket.count <= 0) return session;
  return {
    ...session,
    [method]: {
      count: bucket.count - 1,
      cents: bucket.cents - totalCents,
    },
  };
}
