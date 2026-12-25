import { useEffect, useRef, useState } from 'preact/hooks';
import { countCategoryProducts } from '../domain/menu';
import type { Category } from '../domain/types';
import { IconClose, IconTrash } from './Icons';

interface CategoryEditorDialogProps {
  category: Category | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canDelete: boolean;
  onSaveName: (name: string) => void;
  onMove?: (direction: -1 | 1) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export function CategoryEditorDialog({
  category,
  canMoveUp,
  canMoveDown,
  canDelete,
  onSaveName,
  onMove,
  onDelete,
  onClose,
}: CategoryEditorDialogProps) {
  const [name, setName] = useState(category?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const productCount = category ? countCategoryProducts(category) : 0;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Indiquez un nom de catégorie.');
      return;
    }
    onSaveName(trimmed);
  };

  return (
    <div
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={category ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form class="modal-card modal-card--compact" onSubmit={handleSubmit}>
        <div class="modal-header">
          <button
            type="button"
            class="icon-btn icon-btn--ghost"
            aria-label="Fermer"
            onClick={onClose}
          >
            <IconClose size={20} />
          </button>
          <h2 class="modal-title">{category ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h2>
          <span class="modal-header-spacer" />
        </div>

        <div class="modal-body">
          <label class="field">
            <span class="field-label">Nom de la catégorie</span>
            <input
              ref={inputRef}
              type="text"
              class="field-input"
              maxLength={24}
              placeholder="Ex. Boissons, Snacks..."
              value={name}
              onInput={(e) => {
                setName((e.currentTarget as HTMLInputElement).value);
                setError(null);
              }}
            />
          </label>

          {error && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}

          {category && onMove && (canMoveUp || canMoveDown) && (
            <div class="field">
              <span class="field-label">Position dans la liste</span>
              <div class="editor-secondary-actions">
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={!canMoveUp}
                  onClick={() => onMove(-1)}
                >
                  ↑ Monter
                </button>
                <button
                  type="button"
                  class="btn-secondary"
                  disabled={!canMoveDown}
                  onClick={() => onMove(1)}
                >
                  ↓ Descendre
                </button>
              </div>
            </div>
          )}

          {category && canDelete && onDelete && (
            <div class="danger-zone">
              {!confirmingDelete ? (
                <button
                  type="button"
                  class="btn-danger-outline btn-full"
                  onClick={() => {
                    if (productCount === 0) {
                      onDelete();
                    } else {
                      setConfirmingDelete(true);
                    }
                  }}
                >
                  <IconTrash size={16} />
                  <span>Supprimer la catégorie</span>
                </button>
              ) : (
                <div class="confirm-box">
                  <p class="confirm-text">
                    Supprimer « {category.name} » et ses {productCount}{' '}
                    {productCount > 1 ? 'produits' : 'produit'} ?
                  </p>
                  <div class="editor-secondary-actions">
                    <button
                      type="button"
                      class="btn-secondary"
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Annuler
                    </button>
                    <button type="button" class="btn-danger" onClick={onDelete}>
                      Confirmer
                    </button>
                  </div>
                </div>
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
