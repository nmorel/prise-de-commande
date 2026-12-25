import { useEffect, useMemo, useState } from 'preact/hooks';
import { CategoryRail } from '../components/CategoryRail';
import { IconChevronRight, IconReceipt, IconSettings, IconTrash, IconUndo } from '../components/Icons';
import { OrderSummaryContent, OrderSummarySheet } from '../components/OrderSummary';
import { ProductGrid } from '../components/ProductGrid';
import { SessionDialog } from '../components/SessionDialog';
import { getPopulatedCategories } from '../domain/menu';
import { formatCents } from '../domain/money';
import { getOrderItemCount, getOrderLines, getOrderTotalCents } from '../domain/order';
import type { Menu } from '../domain/types';
import type { AppStore } from '../store/appStore';
import type { SwStatus } from '../sw-register';

interface OrderPageProps {
  menu: Menu;
  store: AppStore;
  swStatus: SwStatus;
  onApplyUpdate: () => void;
  onNavigateConfig: () => void;
}

export function OrderPage({
  menu,
  store,
  swStatus,
  onApplyUpdate,
  onNavigateConfig,
}: OrderPageProps) {
  const populatedCategories = useMemo(() => getPopulatedCategories(menu), [menu]);
  const [selectedCatId, setSelectedCatId] = useState<string>(
    () => populatedCategories[0]?.id ?? '',
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 960px)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 960px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (e.matches) setSheetOpen(false);
    };
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (populatedCategories.length === 0) {
      setSelectedCatId('');
      return;
    }
    if (!populatedCategories.some((c) => c.id === selectedCatId)) {
      setSelectedCatId(populatedCategories[0]!.id);
    }
  }, [populatedCategories, selectedCatId]);

  const activeCategory =
    populatedCategories.find((c) => c.id === selectedCatId) ?? populatedCategories[0] ?? null;

  const lines = useMemo(() => getOrderLines(menu, store.order), [menu, store.order]);
  const totalCents = useMemo(() => getOrderTotalCents(lines), [lines]);
  const itemCount = useMemo(() => getOrderItemCount(lines), [lines]);
  const sessionCount = store.session.cash.count + store.session.card.count;

  useEffect(() => {
    if (lines.length === 0 && sheetOpen) {
      setSheetOpen(false);
    }
  }, [lines.length, sheetOpen]);

  const showRail = populatedCategories.length > 1;

  return (
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-left">
          <h1 class="topbar-title">Prendre commande</h1>
        </div>
        <div class="topbar-actions">
          <button
            type="button"
            class="icon-btn icon-btn--ghost session-trigger-btn"
            aria-label="Voir le compteur de session"
            onClick={() => setSessionOpen(true)}
          >
            <IconReceipt size={20} />
            {sessionCount > 0 && <span class="session-badge">{sessionCount}</span>}
          </button>
          <button
            type="button"
            class="icon-btn icon-btn--ghost"
            aria-label="Configurer les boutons"
            onClick={onNavigateConfig}
          >
            <IconSettings size={21} />
          </button>
        </div>
      </header>

      {swStatus.updateAvailable && itemCount === 0 && (
        <div class="update-banner" role="status">
          <span>Nouvelle version disponible.</span>
          <button type="button" class="update-banner-btn" onClick={onApplyUpdate}>
            Mettre à jour
          </button>
        </div>
      )}

      {!activeCategory ? (
        <main class="empty-menu-main">
          <div class="empty-menu-box">
            <h2>Aucun bouton configuré</h2>
            <p>Ajoutez vos produits pour commencer à prendre des commandes.</p>
            <button type="button" class="btn-primary btn-lg" onClick={onNavigateConfig}>
              Configurer les boutons
            </button>
          </div>
        </main>
      ) : (
        <div class="order-workspace">
          <main class="grid-area">
            {showRail && (
              <CategoryRail
                mode="order"
                categories={populatedCategories}
                activeCategoryId={activeCategory.id}
                onSelect={setSelectedCatId}
              />
            )}
            <ProductGrid
              mode="order"
              category={activeCategory}
              quantities={store.order.qty}
              onTapProduct={(product) => store.tapProduct(product.id)}
            />
          </main>

          {isDesktop && (
            <aside class="desktop-summary-panel" aria-label="Récapitulatif de la commande">
              <OrderSummaryContent
                lines={lines}
                totalCents={totalCents}
                itemCount={itemCount}
                isSheet={false}
                canUndo={store.canUndo}
                onUndo={store.undoOrderStep}
                onSetQty={store.setQuantity}
                onClear={store.clearOrder}
                onComplete={store.completeOrder}
              />
            </aside>
          )}
        </div>
      )}

      {activeCategory && !isDesktop && (
        <footer class="order-bottom-bar">
          <div class="bottom-bar-utils">
            <button
              type="button"
              class="icon-btn icon-btn--surface"
              aria-label="Vider la commande"
              disabled={itemCount === 0}
              onClick={store.clearOrder}
            >
              <IconTrash size={20} />
            </button>
            <button
              type="button"
              class="icon-btn icon-btn--surface"
              aria-label="Annuler la dernière action"
              disabled={!store.canUndo}
              onClick={store.undoOrderStep}
            >
              <IconUndo size={20} />
            </button>
          </div>

          <div class="bottom-bar-total-wrap">
            <span class="bottom-bar-count">
              {itemCount > 0 ? `${itemCount} art.` : 'Vide'}
            </span>
            <span class="bottom-bar-total" data-testid="running-total">
              {formatCents(totalCents)}
            </span>
          </div>

          <button
            type="button"
            class="btn-primary subtotal-btn"
            disabled={itemCount === 0}
            onClick={() => setSheetOpen(true)}
          >
            <span>Sous-total</span>
            <IconChevronRight size={18} />
          </button>
        </footer>
      )}

      {!isDesktop && (
        <OrderSummarySheet
          open={sheetOpen}
          lines={lines}
          totalCents={totalCents}
          itemCount={itemCount}
          onClose={() => setSheetOpen(false)}
          onSetQty={store.setQuantity}
          onClear={store.clearOrder}
          onComplete={store.completeOrder}
        />
      )}

      {sessionOpen && (
        <SessionDialog
          session={store.session}
          onReset={store.resetSession}
          onClose={() => setSessionOpen(false)}
        />
      )}
    </div>
  );
}
