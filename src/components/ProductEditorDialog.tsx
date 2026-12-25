import { useEffect, useRef, useState } from 'preact/hooks';
import { formatCents, formatCentsForInput, parsePriceToCents } from '../domain/money';
import { getPaletteEntry, PALETTE } from '../domain/palette';
import type { ColorId, Product } from '../domain/types';
import { IconCheck, IconClose, IconCopy, IconMove, IconTrash } from './Icons';

interface ProductEditorDialogProps {
  product: Product | null;
  defaultColor: ColorId;
  slotIndex: number;
  onSave: (data: { name: string; priceCents: number; color: ColorId }) => void;
  onDelete?: () => void;
  onStartMove?: () => void;
  onStartDuplicate?: () => void;
  onClose: () => void;
}

export function ProductEditorDialog({
  product,
  defaultColor,
  slotIndex,
  onSave,
  onDelete,
  onStartMove,
  onStartDuplicate,
  onClose,
}: ProductEditorDialogProps) {
  const [name, setName] = useState(product?.name ?? '');
  const [priceText, setPriceText] = useState(
    product ? formatCentsForInput(product.priceCents) : '',
  );
  const [color, setColor] = useState<ColorId>(product?.color ?? defaultColor);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const parsedPrice = parsePriceToCents(priceText);
  const swatch = getPaletteEntry(color);

  const toggleSign = () => {
    const trimmed = priceText.trim();
    if (trimmed.startsWith('-')) {
      setPriceText(trimmed.slice(1));
    } else if (trimmed.startsWith('+')) {
      setPriceText(`-${trimmed.slice(1)}`);
    } else {
      setPriceText(`-${trimmed}`);
    }
    setError(null);
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Indiquez un nom de produit.');
      return;
    }
    if (parsedPrice === null) {
      setError('Prix invalide (exemple : 2,50 ou -1,00).');
      return;
    }
    onSave({ name: trimmedName, priceCents: parsedPrice, color });
  };

  return (
    <div
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={product ? 'Modifier le produit' : 'Nouveau produit'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form class="modal-card" onSubmit={handleSubmit}>
        <div class="modal-header">
          <button
            type="button"
            class="icon-btn icon-btn--ghost"
            aria-label="Fermer"
            onClick={onClose}
          >
            <IconClose size={20} />
          </button>
          <h2 class="modal-title">
            {product ? 'Modifier le produit' : `Emplacement ${slotIndex + 1}`}
          </h2>
          {product && onDelete ? (
            <button
              type="button"
              class="icon-btn icon-btn--danger"
              aria-label="Supprimer ce produit"
              onClick={onDelete}
            >
              <IconTrash size={19} />
            </button>
          ) : (
            <span class="modal-header-spacer" />
          )}
        </div>

        <div class="modal-body">
          <div class="preview-wrap" aria-hidden="true">
            <div
              class="tile tile-product tile-preview"
              style={{ '--tile-bg': swatch.bg, '--tile-fg': swatch.fg } as Record<string, string>}
            >
              <span class="tile-badge-row" />
              <span class="tile-name tile-name--md">{name.trim() || 'Nom du produit'}</span>
              <span class="tile-price">
                {parsedPrice !== null ? formatCents(parsedPrice) : '0,00 €'}
              </span>
            </div>
          </div>

          <label class="field">
            <span class="field-label">Nom du produit</span>
            <input
              ref={nameInputRef}
              type="text"
              class="field-input"
              maxLength={40}
              placeholder="Ex. Pression A 25cl"
              value={name}
              onInput={(e) => {
                setName((e.currentTarget as HTMLInputElement).value);
                setError(null);
              }}
            />
          </label>

          <label class="field">
            <span class="field-label">Prix (€)</span>
            <div class="price-input-row">
              <input
                type="text"
                inputMode="decimal"
                class="field-input price-input"
                placeholder="2,50"
                value={priceText}
                onInput={(e) => {
                  setPriceText((e.currentTarget as HTMLInputElement).value);
                  setError(null);
                }}
              />
              <button
                type="button"
                class="btn-secondary sign-toggle-btn"
                aria-label="Inverser le signe du prix (consigne)"
                title="Prix négatif (ex. retour consigne)"
                onClick={toggleSign}
              >
                ±
              </button>
            </div>
          </label>

          <fieldset class="field color-fieldset">
            <legend class="field-label">Couleur du bouton</legend>
            <div class="palette-grid">
              {PALETTE.map((entry) => {
                const selected = entry.id === color;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    class={`palette-swatch ${selected ? 'palette-swatch--selected' : ''}`}
                    style={{ backgroundColor: entry.bg, color: entry.fg }}
                    aria-label={entry.label}
                    aria-pressed={selected}
                    onClick={() => setColor(entry.id)}
                  >
                    {selected && <IconCheck size={18} />}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}

          {product && (onStartMove || onStartDuplicate) && (
            <div class="editor-secondary-actions">
              {onStartMove && (
                <button type="button" class="btn-secondary" onClick={onStartMove}>
                  <IconMove size={16} />
                  <span>Déplacer</span>
                </button>
              )}
              {onStartDuplicate && (
                <button type="button" class="btn-secondary" onClick={onStartDuplicate}>
                  <IconCopy size={16} />
                  <span>Dupliquer</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div class="modal-footer">
          <button type="submit" class="btn-primary btn-full">
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
}
