import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  addCategory,
  createStarterMenu,
  deleteCategory,
  deleteProductAt,
  duplicateProductTo,
  moveCategory,
  moveOrSwapProduct,
  renameCategory,
  upsertProduct,
  type ProductInput,
} from '../domain/menu';
import {
  createEmptyOrder,
  createEmptySession,
  getOrderLines,
  getOrderTotalCents,
  incrementOrderItem,
  pruneOrderForMenu,
  recordCompletedOrder,
  revertCompletedOrder,
  setOrderItemQuantity,
} from '../domain/order';
import { createExampleBuvetteMenu } from '../domain/preset';
import {
  STORAGE_KEYS,
  loadMenuFromStorage,
  loadOrderFromStorage,
  loadSessionFromStorage,
  saveJsonToStorage,
} from '../domain/storage';
import type { Menu, OrderState, PaymentMethod, SessionStats } from '../domain/types';

const MAX_UNDO_HISTORY = 50;
const SNACKBAR_DURATION_MS = 5000;

export interface SnackbarItem {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export interface AppStore {
  menu: Menu | null;
  order: OrderState;
  session: SessionStats;
  canUndo: boolean;
  corruptedStorage: boolean;
  storageError: string | null;
  snackbar: SnackbarItem | null;
  dismissSnackbar: () => void;
  dismissStorageError: () => void;
  loadExampleMenu: () => void;
  startFromScratch: () => void;
  importMenu: (nextMenu: Menu) => void;
  // Order actions
  tapProduct: (productId: string) => void;
  setQuantity: (productId: string, qty: number) => void;
  undoOrderStep: () => void;
  clearOrder: () => void;
  completeOrder: (method: PaymentMethod) => void;
  resetSession: () => void;
  // Config actions
  saveProduct: (categoryId: string, slotIndex: number, input: ProductInput) => boolean;
  removeProduct: (categoryId: string, slotIndex: number) => void;
  moveProduct: (fromCatId: string, fromSlot: number, toCatId: string, toSlot: number) => void;
  duplicateProduct: (fromCatId: string, fromSlot: number, toCatId: string, toSlot: number) => void;
  createNewCategory: (name: string) => string | null;
  updateCategoryName: (categoryId: string, name: string) => void;
  reorderCategory: (categoryId: string, direction: -1 | 1) => void;
  removeCategory: (categoryId: string) => void;
}

export function useAppStore(): AppStore {
  const initialMenuResult = useRef(loadMenuFromStorage(window.localStorage));
  const [menu, setMenuState] = useState<Menu | null>(initialMenuResult.current.menu);
  const [corruptedStorage, setCorruptedStorage] = useState<boolean>(
    initialMenuResult.current.corrupted,
  );
  const [order, setOrderState] = useState<OrderState>(() => {
    const loaded = loadOrderFromStorage(window.localStorage);
    return initialMenuResult.current.menu
      ? pruneOrderForMenu(loaded, initialMenuResult.current.menu)
      : createEmptyOrder();
  });
  const [session, setSessionState] = useState<SessionStats>(() =>
    loadSessionFromStorage(window.localStorage),
  );
  const [undoStack, setUndoStack] = useState<OrderState[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<SnackbarItem | null>(null);

  const snackbarTimerRef = useRef<number | null>(null);
  const snackbarSeqRef = useRef(0);

  const persist = useCallback((key: string, value: unknown): boolean => {
    const ok = saveJsonToStorage(window.localStorage, key, value);
    if (!ok) {
      setStorageError(
        'Impossible d’enregistrer localement (stockage saturé ou navigation privée).',
      );
    } else {
      setStorageError(null);
    }
    return ok;
  }, []);

  const showSnackbar = useCallback(
    (message: string, onUndo?: () => void, undoLabel = 'Annuler') => {
      if (snackbarTimerRef.current !== null) {
        window.clearTimeout(snackbarTimerRef.current);
      }
      snackbarSeqRef.current += 1;
      const id = snackbarSeqRef.current;
      setSnackbar({ id, message, onUndo, undoLabel });
      snackbarTimerRef.current = window.setTimeout(() => {
        setSnackbar((current) => (current?.id === id ? null : current));
        snackbarTimerRef.current = null;
      }, SNACKBAR_DURATION_MS);
    },
    [],
  );

  const dismissSnackbar = useCallback(() => {
    if (snackbarTimerRef.current !== null) {
      window.clearTimeout(snackbarTimerRef.current);
      snackbarTimerRef.current = null;
    }
    setSnackbar(null);
  }, []);

  useEffect(() => {
    return () => {
      if (snackbarTimerRef.current !== null) {
        window.clearTimeout(snackbarTimerRef.current);
      }
    };
  }, []);

  // Sync changes made in another tab
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === STORAGE_KEYS.menu || event.key === null) {
        const res = loadMenuFromStorage(window.localStorage);
        setMenuState(res.menu);
        setCorruptedStorage(res.corrupted);
        if (res.menu) {
          setOrderState((prev) => pruneOrderForMenu(prev, res.menu!));
        }
      }
      if (event.key === STORAGE_KEYS.order || event.key === null) {
        const loadedOrder = loadOrderFromStorage(window.localStorage);
        setOrderState(loadedOrder);
        setUndoStack([]);
      }
      if (event.key === STORAGE_KEYS.session || event.key === null) {
        setSessionState(loadSessionFromStorage(window.localStorage));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const commitMenu = useCallback(
    (nextMenu: Menu, clearActiveOrder = false): boolean => {
      if (!persist(STORAGE_KEYS.menu, nextMenu)) {
        return false;
      }
      dismissSnackbar();
      setMenuState(nextMenu);
      setCorruptedStorage(false);

      if (clearActiveOrder) {
        const empty = createEmptyOrder();
        setOrderState(empty);
        setUndoStack([]);
        persist(STORAGE_KEYS.order, empty);
      } else {
        setOrderState((prev) => {
          const pruned = pruneOrderForMenu(prev, nextMenu);
          if (pruned !== prev) {
            persist(STORAGE_KEYS.order, pruned);
            setUndoStack([]);
          }
          return pruned;
        });
      }
      return true;
    },
    [dismissSnackbar, persist],
  );

  const commitOrderWithUndo = useCallback(
    (updater: (prev: OrderState) => OrderState) => {
      setOrderState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((stack) => [...stack.slice(-(MAX_UNDO_HISTORY - 1)), prev]);
        persist(STORAGE_KEYS.order, next);
        return next;
      });
    },
    [persist],
  );

  const loadExampleMenu = useCallback(() => {
    const preset = createExampleBuvetteMenu();
    if (commitMenu(preset, true)) {
      showSnackbar('Menu exemple « Buvette » chargé.');
    }
  }, [commitMenu, showSnackbar]);

  const startFromScratch = useCallback(() => {
    const starter = createStarterMenu();
    commitMenu(starter, true);
  }, [commitMenu]);

  const importMenu = useCallback(
    (nextMenu: Menu) => {
      if (commitMenu(nextMenu, true)) {
        showSnackbar('Menu importé avec succès.');
      }
    },
    [commitMenu, showSnackbar],
  );

  const tapProduct = useCallback(
    (productId: string) => {
      dismissSnackbar();
      commitOrderWithUndo((prev) => incrementOrderItem(prev, productId, 1));
    },
    [commitOrderWithUndo, dismissSnackbar],
  );

  const setQuantity = useCallback(
    (productId: string, qty: number) => {
      commitOrderWithUndo((prev) => setOrderItemQuantity(prev, productId, qty));
    },
    [commitOrderWithUndo],
  );

  const undoOrderStep = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1]!;
      setOrderState(previous);
      persist(STORAGE_KEYS.order, previous);
      return stack.slice(0, -1);
    });
  }, [persist]);

  const clearOrder = useCallback(() => {
    if (Object.keys(order.qty).length === 0) return;
    const snapshot = order;
    const empty = createEmptyOrder();
    setOrderState(empty);
    setUndoStack([]);
    persist(STORAGE_KEYS.order, empty);
    showSnackbar('Commande vidée', () => {
      setOrderState(snapshot);
      persist(STORAGE_KEYS.order, snapshot);
      dismissSnackbar();
    });
  }, [dismissSnackbar, order, persist, showSnackbar]);

  const completeOrder = useCallback(
    (method: PaymentMethod) => {
      if (!menu) return;
      const lines = getOrderLines(menu, order);
      if (lines.length === 0) return;

      const totalCents = getOrderTotalCents(lines);
      const orderSnapshot = order;
      const empty = createEmptyOrder();

      setOrderState(empty);
      setUndoStack([]);
      persist(STORAGE_KEYS.order, empty);

      setSessionState((prev) => {
        const next = recordCompletedOrder(prev, method, totalCents);
        persist(STORAGE_KEYS.session, next);
        return next;
      });

      const methodLabel = method === 'cash' ? 'Espèces' : 'Carte';
      showSnackbar(`Commande validée (${methodLabel})`, () => {
        setOrderState(orderSnapshot);
        persist(STORAGE_KEYS.order, orderSnapshot);
        setSessionState((prev) => {
          const reverted = revertCompletedOrder(prev, method, totalCents);
          persist(STORAGE_KEYS.session, reverted);
          return reverted;
        });
        dismissSnackbar();
      });
    },
    [dismissSnackbar, menu, order, persist, showSnackbar],
  );

  const resetSession = useCallback(() => {
    const empty = createEmptySession();
    setSessionState(empty);
    persist(STORAGE_KEYS.session, empty);
    showSnackbar('Compteur de session remis à zéro.');
  }, [persist, showSnackbar]);

  const saveProduct = useCallback(
    (categoryId: string, slotIndex: number, input: ProductInput): boolean => {
      if (!menu) return false;
      const result = upsertProduct(menu, categoryId, slotIndex, input);
      if (!result) return false;
      return commitMenu(result.menu, false);
    },
    [commitMenu, menu],
  );

  const removeProduct = useCallback(
    (categoryId: string, slotIndex: number) => {
      if (!menu) return;
      const { menu: nextMenu, removedId } = deleteProductAt(menu, categoryId, slotIndex);
      if (!removedId) return;
      commitMenu(nextMenu, false);
    },
    [commitMenu, menu],
  );

  const moveProduct = useCallback(
    (fromCatId: string, fromSlot: number, toCatId: string, toSlot: number) => {
      if (!menu) return;
      const nextMenu = moveOrSwapProduct(menu, fromCatId, fromSlot, toCatId, toSlot);
      if (nextMenu !== menu) {
        commitMenu(nextMenu, false);
      }
    },
    [commitMenu, menu],
  );

  const duplicateProduct = useCallback(
    (fromCatId: string, fromSlot: number, toCatId: string, toSlot: number) => {
      if (!menu) return;
      const nextMenu = duplicateProductTo(menu, fromCatId, fromSlot, toCatId, toSlot);
      if (nextMenu !== menu) {
        commitMenu(nextMenu, false);
      }
    },
    [commitMenu, menu],
  );

  const createNewCategory = useCallback(
    (name: string): string | null => {
      if (!menu) return null;
      const res = addCategory(menu, name);
      if (!res) return null;
      return commitMenu(res.menu, false) ? res.category.id : null;
    },
    [commitMenu, menu],
  );

  const updateCategoryName = useCallback(
    (categoryId: string, name: string) => {
      if (!menu) return;
      const nextMenu = renameCategory(menu, categoryId, name);
      if (nextMenu !== menu) {
        commitMenu(nextMenu, false);
      }
    },
    [commitMenu, menu],
  );

  const reorderCategory = useCallback(
    (categoryId: string, direction: -1 | 1) => {
      if (!menu) return;
      const nextMenu = moveCategory(menu, categoryId, direction);
      if (nextMenu !== menu) {
        commitMenu(nextMenu, false);
      }
    },
    [commitMenu, menu],
  );

  const removeCategory = useCallback(
    (categoryId: string) => {
      if (!menu) return;
      const nextMenu = deleteCategory(menu, categoryId);
      commitMenu(nextMenu, false);
    },
    [commitMenu, menu],
  );

  return {
    menu,
    order,
    session,
    canUndo: undoStack.length > 0,
    corruptedStorage,
    storageError,
    snackbar,
    dismissSnackbar,
    dismissStorageError: () => setStorageError(null),
    loadExampleMenu,
    startFromScratch,
    importMenu,
    tapProduct,
    setQuantity,
    undoOrderStep,
    clearOrder,
    completeOrder,
    resetSession,
    saveProduct,
    removeProduct,
    moveProduct,
    duplicateProduct,
    createNewCategory,
    updateCategoryName,
    reorderCategory,
    removeCategory,
  };
}
