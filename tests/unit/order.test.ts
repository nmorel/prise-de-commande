import { describe, expect, test } from 'bun:test';
import {
  createEmptyOrder,
  createEmptySession,
  getOrderItemCount,
  getOrderLines,
  getOrderTotalCents,
  incrementOrderItem,
  pruneOrderForMenu,
  recordCompletedOrder,
  revertCompletedOrder,
  setOrderItemQuantity,
} from '../../src/domain/order';
import { createExampleBuvetteMenu } from '../../src/domain/preset';

describe('order calculations & session stats', () => {
  test('reproduces the exact 33,00 € screenshot order in deterministic grid order', () => {
    const menu = createExampleBuvetteMenu();
    let order = createEmptyOrder();

    // Tap in reverse order to prove lines stay sorted by grid position
    order = incrementOrderItem(order, 'p-rouge-75'); // 12,00 €
    order = incrementOrderItem(order, 'p-pc-100'); // 13,00 €
    order = incrementOrderItem(order, 'p-pb-50'); // 5,50 €
    order = incrementOrderItem(order, 'p-pa-25'); // 2,50 €

    const lines = getOrderLines(menu, order);
    expect(lines.map((l) => l.product.name)).toEqual([
      'Pression A 25cl',
      'Pression B 50cl',
      'Pression C 100cl',
      'Bouteille rouge 75cl',
    ]);
    expect(getOrderItemCount(lines)).toBe(4);
    expect(getOrderTotalCents(lines)).toBe(3300);
  });

  test('supports signed negative products (retour consigne) in total', () => {
    const menu = createExampleBuvetteMenu();
    let order = createEmptyOrder();
    order = incrementOrderItem(order, 'p-pa-25'); // +2,50 €
    order = incrementOrderItem(order, 'p-consigne-minus'); // -1,00 €

    const lines = getOrderLines(menu, order);
    expect(getOrderTotalCents(lines)).toBe(150);
  });

  test('prunes deleted products from an active order and removes zero-qty items', () => {
    const menu = createExampleBuvetteMenu();
    let order = createEmptyOrder();
    order = incrementOrderItem(order, 'p-pa-25', 2);
    order = incrementOrderItem(order, 'non-existent-id', 3);

    const pruned = pruneOrderForMenu(order, menu);
    expect(pruned.qty).toEqual({ 'p-pa-25': 2 });

    const zeroed = setOrderItemQuantity(pruned, 'p-pa-25', 0);
    expect(zeroed.qty).toEqual({});
  });

  test('records and reverts local session totals by payment method', () => {
    let session = createEmptySession();
    session = recordCompletedOrder(session, 'cash', 3300);
    session = recordCompletedOrder(session, 'card', 1200);
    expect(session.cash).toEqual({ count: 1, cents: 3300 });
    expect(session.card).toEqual({ count: 1, cents: 1200 });

    session = revertCompletedOrder(session, 'cash', 3300);
    expect(session.cash).toEqual({ count: 0, cents: 0 });
    expect(session.card).toEqual({ count: 1, cents: 1200 });
  });
});
