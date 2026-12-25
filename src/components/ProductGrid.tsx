import { getLastOccupiedRow } from '../domain/menu';
import { formatCents } from '../domain/money';
import { getPaletteEntry } from '../domain/palette';
import { GRID_COLS, GRID_ROWS, type Category, type Product } from '../domain/types';
import { IconPlus } from './Icons';

export interface PlacementState {
  kind: 'move' | 'duplicate';
  sourceCategoryId: string;
  sourceSlot: number;
  productName: string;
}

interface ProductGridProps {
  mode: 'order' | 'config';
  category: Category;
  quantities?: Record<string, number>;
  visibleConfigRows?: number;
  placement?: PlacementState | null;
  onTapProduct?: (product: Product) => void;
  onTapSlot?: (slotIndex: number, product: Product | null) => void;
  onAddRow?: () => void;
}

function getTileNameSizeClass(name: string): string {
  const words = name.trim().split(/\s+/);
  let longest = 0;
  for (const w of words) {
    if (w.length > longest) longest = w.length;
  }
  if (longest <= 7 && name.length <= 16) return 'tile-name--lg';
  if (longest <= 10 && name.length <= 24) return 'tile-name--md';
  return 'tile-name--sm';
}

export function ProductGrid({
  mode,
  category,
  quantities,
  visibleConfigRows,
  placement,
  onTapProduct,
  onTapSlot,
  onAddRow,
}: ProductGridProps) {
  const lastOccupiedRow = getLastOccupiedRow(category);

  if (mode === 'order' && lastOccupiedRow < 0) {
    return (
      <div class="grid-empty-category">
        <p>Aucun produit dans « {category.name} ».</p>
      </div>
    );
  }

  const rowCount =
    mode === 'order'
      ? lastOccupiedRow + 1
      : Math.min(GRID_ROWS, Math.max(visibleConfigRows ?? 7, lastOccupiedRow + 2));

  const slotCount = rowCount * GRID_COLS;
  const slots = category.slots.slice(0, slotCount);

  return (
    <div class="grid-scroll">
      <div
        class={`product-grid ${mode === 'config' ? 'product-grid--config' : 'product-grid--order'}`}
        data-testid="product-grid"
      >
        {slots.map((product, slotIndex) => {
          const isSource =
            placement?.sourceCategoryId === category.id && placement?.sourceSlot === slotIndex;

          if (!product) {
            if (mode === 'order') {
              return (
                <div
                  key={slotIndex}
                  class="tile-spacer"
                  data-slot={slotIndex}
                  aria-hidden="true"
                />
              );
            }

            return (
              <button
                key={slotIndex}
                type="button"
                class={`tile tile-empty ${placement ? 'tile-drop-target' : ''}`}
                data-slot={slotIndex}
                aria-label={
                  placement
                    ? `Placer ici (emplacement ${slotIndex + 1})`
                    : `Ajouter un produit à l'emplacement ${slotIndex + 1}`
                }
                onClick={() => onTapSlot?.(slotIndex, null)}
              >
                <IconPlus size={20} />
                <span class="tile-empty-index">{slotIndex + 1}</span>
              </button>
            );
          }

          const color = getPaletteEntry(product.color);
          const qty = mode === 'order' ? (quantities?.[product.id] ?? 0) : 0;
          const sizeClass = getTileNameSizeClass(product.name);
          const blockedDuplicateTarget =
            mode === 'config' && placement?.kind === 'duplicate' && !isSource;

          return (
            <button
              key={slotIndex}
              type="button"
              disabled={blockedDuplicateTarget}
              class={`tile tile-product ${qty > 0 ? 'tile-product--active' : ''} ${
                isSource ? 'tile-product--source' : ''
              } ${placement?.kind === 'move' && !isSource ? 'tile-drop-target' : ''}`}
              style={{ '--tile-bg': color.bg, '--tile-fg': color.fg } as Record<string, string>}
              data-slot={slotIndex}
              data-product-id={product.id}
              aria-label={
                mode === 'order'
                  ? `${product.name}, ${formatCents(product.priceCents)}${qty > 0 ? `, quantité ${qty}` : ''}`
                  : placement
                    ? isSource
                      ? `Annuler l'action sur ${product.name}`
                      : placement.kind === 'duplicate'
                        ? `Emplacement occupé par ${product.name}`
                        : `Échanger avec ${product.name}`
                    : `Modifier ${product.name}, ${formatCents(product.priceCents)}`
              }
              onClick={() => {
                if (mode === 'order') {
                  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(10);
                  }
                  onTapProduct?.(product);
                } else {
                  onTapSlot?.(slotIndex, product);
                }
              }}
            >
              <span class="tile-badge-row">
                {qty > 0 && (
                  <span class="tile-badge" data-testid="tile-badge">
                    ×{qty}
                  </span>
                )}
              </span>
              <span class={`tile-name ${sizeClass}`}>{product.name}</span>
              <span class="tile-price">{formatCents(product.priceCents)}</span>
            </button>
          );
        })}
      </div>

      {mode === 'config' && rowCount < GRID_ROWS && onAddRow && (
        <div class="grid-add-row-wrap">
          <button type="button" class="btn-secondary btn-add-row" onClick={onAddRow}>
            <IconPlus size={16} />
            <span>Ajouter une rangée ({rowCount}/{GRID_ROWS})</span>
          </button>
        </div>
      )}
    </div>
  );
}
