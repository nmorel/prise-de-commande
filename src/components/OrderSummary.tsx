import { useEffect } from 'preact/hooks';
import { formatCents } from '../domain/money';
import { getPaletteEntry } from '../domain/palette';
import type { OrderLine, PaymentMethod } from '../domain/types';
import { IconCard, IconCash, IconClose, IconMinus, IconPlus, IconTrash, IconUndo } from './Icons';

interface OrderSummaryContentProps {
  lines: readonly OrderLine[];
  totalCents: number;
  itemCount: number;
  isSheet: boolean;
  canUndo?: boolean;
  onUndo?: () => void;
  onClose?: () => void;
  onSetQty: (productId: string, qty: number) => void;
  onClear: () => void;
  onComplete: (method: PaymentMethod) => void;
}

export function OrderSummaryContent({
  lines,
  totalCents,
  itemCount,
  isSheet,
  canUndo,
  onUndo,
  onClose,
  onSetQty,
  onClear,
  onComplete,
}: OrderSummaryContentProps) {
  const isEmpty = lines.length === 0;

  return (
    <div class={`summary-card ${isSheet ? 'summary-card--sheet' : 'summary-card--panel'}`}>
      {isSheet && <div class="sheet-handle" aria-hidden="true" />}

      <div class="summary-header">
        <div class="summary-title-group">
          <h2 class="summary-title">Commande</h2>
          <span class="summary-count-pill">
            {itemCount} {itemCount > 1 ? 'art.' : 'art.'}
          </span>
        </div>

        <div class="summary-header-actions">
          {!isSheet && onUndo && (
            <button
              type="button"
              class="icon-btn icon-btn--ghost"
              aria-label="Annuler la dernière action"
              disabled={!canUndo}
              onClick={onUndo}
            >
              <IconUndo size={18} />
            </button>
          )}
          {!isEmpty && (
            <button
              type="button"
              class="icon-btn icon-btn--ghost"
              aria-label="Vider la commande"
              onClick={() => {
                onClear();
                if (isSheet) onClose?.();
              }}
            >
              <IconTrash size={18} />
            </button>
          )}
          {isSheet && onClose && (
            <button
              type="button"
              class="icon-btn icon-btn--ghost"
              aria-label="Fermer le récapitulatif"
              onClick={onClose}
            >
              <IconClose size={20} />
            </button>
          )}
        </div>
      </div>

      {isEmpty ? (
        <div class="summary-empty">
          <p>Touchez les produits pour composer la commande.</p>
        </div>
      ) : (
        <ul class="summary-lines" data-testid="summary-lines">
          {lines.map((line) => {
            const swatch = getPaletteEntry(line.product.color);
            return (
              <li key={line.product.id} class="summary-line">
                <span
                  class="summary-line-dot"
                  style={{ backgroundColor: swatch.bg }}
                  aria-hidden="true"
                />
                <div class="summary-line-info">
                  <div class="summary-line-name">{line.product.name}</div>
                  <div class="summary-line-unit">{formatCents(line.product.priceCents)}</div>
                </div>
                <div class="summary-stepper">
                  <button
                    type="button"
                    class="stepper-btn"
                    aria-label={`Retirer un ${line.product.name}`}
                    onClick={() => onSetQty(line.product.id, line.quantity - 1)}
                  >
                    <IconMinus size={15} />
                  </button>
                  <span class="stepper-qty" data-testid={`line-qty-${line.product.id}`}>
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    class="stepper-btn"
                    aria-label={`Ajouter un ${line.product.name}`}
                    onClick={() => onSetQty(line.product.id, line.quantity + 1)}
                  >
                    <IconPlus size={15} />
                  </button>
                </div>
                <div class="summary-line-total">{formatCents(line.lineTotalCents)}</div>
              </li>
            );
          })}
        </ul>
      )}

      <div class="summary-footer">
        <div class="summary-total-row">
          <span class="summary-total-label">Total</span>
          <span class="summary-total-value" data-testid="summary-total">
            {formatCents(totalCents)}
          </span>
        </div>

        <div class="summary-pay-actions">
          <button
            type="button"
            class="pay-btn pay-btn--cash"
            disabled={isEmpty}
            onClick={() => {
              onComplete('cash');
              if (isSheet) onClose?.();
            }}
          >
            <IconCash size={20} />
            <span>Espèces</span>
          </button>
          <button
            type="button"
            class="pay-btn pay-btn--card"
            disabled={isEmpty}
            onClick={() => {
              onComplete('card');
              if (isSheet) onClose?.();
            }}
          >
            <IconCard size={20} />
            <span>Carte</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface OrderSummarySheetProps extends Omit<OrderSummaryContentProps, 'isSheet'> {
  open: boolean;
  onClose: () => void;
}

export function OrderSummarySheet({ open, onClose, ...rest }: OrderSummarySheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      class="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Récapitulatif de la commande"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <OrderSummaryContent {...rest} isSheet={true} onClose={onClose} />
    </div>
  );
}
