import { MAX_CATEGORIES, type Category } from '../domain/types';
import { IconEdit, IconPlus } from './Icons';

interface CategoryRailProps {
  mode: 'order' | 'config';
  categories: readonly Category[];
  activeCategoryId: string;
  onSelect: (categoryId: string) => void;
  onEditCategory?: (category: Category) => void;
  onAddCategory?: () => void;
}

export function CategoryRail({
  mode,
  categories,
  activeCategoryId,
  onSelect,
  onEditCategory,
  onAddCategory,
}: CategoryRailProps) {
  return (
    <nav class="category-rail" aria-label="Catégories">
      <div class="category-rail-list" role="tablist" aria-orientation="vertical">
        {categories.map((cat) => {
          const active = cat.id === activeCategoryId;
          return (
            <div key={cat.id} class={`rail-item ${active ? 'rail-item--active' : ''}`}>
              <button
                type="button"
                role="tab"
                aria-selected={active}
                class={`rail-btn ${active ? 'rail-btn--active' : ''}`}
                onClick={() => onSelect(cat.id)}
              >
                <span class="rail-btn-label">{cat.name}</span>
              </button>
              {mode === 'config' && active && onEditCategory && (
                <button
                  type="button"
                  class="rail-edit-btn"
                  aria-label={`Modifier la catégorie ${cat.name}`}
                  onClick={() => onEditCategory(cat)}
                >
                  <IconEdit size={14} />
                  <span>Éditer</span>
                </button>
              )}
            </div>
          );
        })}

        {mode === 'config' && categories.length < MAX_CATEGORIES && onAddCategory && (
          <button
            type="button"
            class="rail-add-btn"
            aria-label="Ajouter une catégorie"
            onClick={onAddCategory}
          >
            <IconPlus size={18} />
            <span>Cat.</span>
          </button>
        )}
      </div>
    </nav>
  );
}
