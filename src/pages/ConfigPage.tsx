import { useEffect, useState } from 'preact/hooks';
import { CategoryEditorDialog } from '../components/CategoryEditorDialog';
import { CategoryRail } from '../components/CategoryRail';
import { ConfigMenuDialog } from '../components/ConfigMenuDialog';
import { IconArrowLeft, IconMore, IconPlus } from '../components/Icons';
import { ProductEditorDialog } from '../components/ProductEditorDialog';
import { ProductGrid, type PlacementState } from '../components/ProductGrid';
import { getLastOccupiedRow, suggestSlotColor } from '../domain/menu';
import { GRID_ROWS, type Category, type Menu, type Product } from '../domain/types';
import type { AppStore } from '../store/appStore';
import type { SwStatus } from '../sw-register';

interface ConfigPageProps {
  menu: Menu;
  store: AppStore;
  swStatus: SwStatus;
  onNavigateOrder: () => void;
}

interface EditingSlot {
  categoryId: string;
  slotIndex: number;
  product: Product | null;
}

export function ConfigPage({ menu, store, swStatus, onNavigateOrder }: ConfigPageProps) {
  const [selectedCatId, setSelectedCatId] = useState<string>(() => menu.categories[0]?.id ?? '');
  const [visibleRowsByCat, setVisibleRowsByCat] = useState<Record<string, number>>({});
  const [editingSlot, setEditingSlot] = useState<EditingSlot | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | 'new' | null>(null);
  const [menuDialogOpen, setMenuDialogOpen] = useState(false);
  const [placement, setPlacement] = useState<PlacementState | null>(null);

  useEffect(() => {
    if (menu.categories.length === 0) {
      setSelectedCatId('');
      return;
    }
    if (!menu.categories.some((c) => c.id === selectedCatId)) {
      setSelectedCatId(menu.categories[0]!.id);
    }
  }, [menu.categories, selectedCatId]);

  const activeCategory =
    menu.categories.find((c) => c.id === selectedCatId) ?? menu.categories[0] ?? null;

  const activeCatIndex = activeCategory
    ? menu.categories.findIndex((c) => c.id === activeCategory.id)
    : -1;

  const currentVisibleRows = activeCategory
    ? Math.min(
        GRID_ROWS,
        Math.max(visibleRowsByCat[activeCategory.id] ?? 7, getLastOccupiedRow(activeCategory) + 2),
      )
    : 7;

  const handleTapSlot = (slotIndex: number, product: Product | null) => {
    if (!activeCategory) return;

    if (placement) {
      const sameSlot =
        placement.sourceCategoryId === activeCategory.id && placement.sourceSlot === slotIndex;
      if (sameSlot) {
        setPlacement(null);
        return;
      }
      if (placement.kind === 'move') {
        store.moveProduct(
          placement.sourceCategoryId,
          placement.sourceSlot,
          activeCategory.id,
          slotIndex,
        );
      } else {
        store.duplicateProduct(
          placement.sourceCategoryId,
          placement.sourceSlot,
          activeCategory.id,
          slotIndex,
        );
      }
      setPlacement(null);
      return;
    }

    setEditingSlot({ categoryId: activeCategory.id, slotIndex, product });
  };

  return (
    <div class="app-shell">
      <header class="topbar topbar--edit">
        <div class="topbar-left">
          <button
            type="button"
            class="icon-btn icon-btn--edit"
            aria-label="Retour à la prise de commande"
            onClick={() => {
              setPlacement(null);
              onNavigateOrder();
            }}
          >
            <IconArrowLeft size={21} />
          </button>
          <h1 class="topbar-title">Modifier les boutons</h1>
        </div>
        <div class="topbar-actions">
          <button
            type="button"
            class="icon-btn icon-btn--edit"
            aria-label="Options du menu (importer, exporter)"
            onClick={() => setMenuDialogOpen(true)}
          >
            <IconMore size={21} />
          </button>
        </div>
      </header>

      {placement && (
        <div class="placement-banner" role="status">
          <span>
            {placement.kind === 'move'
              ? `Touchez une case pour déplacer « ${placement.productName} »`
              : `Touchez une case vide pour dupliquer « ${placement.productName} »`}
          </span>
          <button
            type="button"
            class="placement-cancel-btn"
            onClick={() => setPlacement(null)}
          >
            Annuler
          </button>
        </div>
      )}

      {!activeCategory ? (
        <main class="empty-menu-main">
          <div class="empty-menu-box">
            <h2>Aucune catégorie</h2>
            <p>Créez votre première catégorie pour y placer vos boutons.</p>
            <button
              type="button"
              class="btn-primary btn-lg"
              onClick={() => setEditingCategory('new')}
            >
              <IconPlus size={18} />
              <span>Créer une catégorie</span>
            </button>
          </div>
        </main>
      ) : (
        <main class="grid-area grid-area--config">
          <CategoryRail
            mode="config"
            categories={menu.categories}
            activeCategoryId={activeCategory.id}
            onSelect={setSelectedCatId}
            onEditCategory={(cat) => setEditingCategory(cat)}
            onAddCategory={() => setEditingCategory('new')}
          />
          <ProductGrid
            mode="config"
            category={activeCategory}
            visibleConfigRows={currentVisibleRows}
            placement={placement}
            onTapSlot={handleTapSlot}
            onAddRow={() => {
              setVisibleRowsByCat((prev) => ({
                ...prev,
                [activeCategory.id]: Math.min(GRID_ROWS, currentVisibleRows + 1),
              }));
            }}
          />
        </main>
      )}

      {editingSlot && activeCategory && (
        <ProductEditorDialog
          product={editingSlot.product}
          defaultColor={suggestSlotColor(activeCategory, editingSlot.slotIndex)}
          slotIndex={editingSlot.slotIndex}
          onSave={(data) => {
            store.saveProduct(editingSlot.categoryId, editingSlot.slotIndex, {
              id: editingSlot.product?.id,
              ...data,
            });
            setEditingSlot(null);
          }}
          onDelete={
            editingSlot.product
              ? () => {
                  store.removeProduct(editingSlot.categoryId, editingSlot.slotIndex);
                  setEditingSlot(null);
                }
              : undefined
          }
          onStartMove={
            editingSlot.product
              ? () => {
                  setPlacement({
                    kind: 'move',
                    sourceCategoryId: editingSlot.categoryId,
                    sourceSlot: editingSlot.slotIndex,
                    productName: editingSlot.product!.name,
                  });
                  setEditingSlot(null);
                }
              : undefined
          }
          onStartDuplicate={
            editingSlot.product
              ? () => {
                  setPlacement({
                    kind: 'duplicate',
                    sourceCategoryId: editingSlot.categoryId,
                    sourceSlot: editingSlot.slotIndex,
                    productName: editingSlot.product!.name,
                  });
                  setEditingSlot(null);
                }
              : undefined
          }
          onClose={() => setEditingSlot(null)}
        />
      )}

      {editingCategory && (
        <CategoryEditorDialog
          category={editingCategory === 'new' ? null : editingCategory}
          canMoveUp={editingCategory !== 'new' && activeCatIndex > 0}
          canMoveDown={
            editingCategory !== 'new' &&
            activeCatIndex >= 0 &&
            activeCatIndex < menu.categories.length - 1
          }
          canDelete={editingCategory !== 'new' && menu.categories.length > 1}
          onSaveName={(name) => {
            if (editingCategory === 'new') {
              const createdId = store.createNewCategory(name);
              if (createdId) setSelectedCatId(createdId);
            } else {
              store.updateCategoryName(editingCategory.id, name);
            }
            setEditingCategory(null);
          }}
          onMove={
            editingCategory !== 'new'
              ? (dir) => {
                  store.reorderCategory(editingCategory.id, dir);
                }
              : undefined
          }
          onDelete={
            editingCategory !== 'new'
              ? () => {
                  store.removeCategory(editingCategory.id);
                  setEditingCategory(null);
                }
              : undefined
          }
          onClose={() => setEditingCategory(null)}
        />
      )}

      {menuDialogOpen && (
        <ConfigMenuDialog
          menu={menu}
          swStatus={swStatus}
          onImport={(imported) => {
            store.importMenu(imported);
            setPlacement(null);
          }}
          onLoadExample={() => {
            store.loadExampleMenu();
            setPlacement(null);
          }}
          onResetEmpty={() => {
            store.startFromScratch();
            setPlacement(null);
          }}
          onClose={() => setMenuDialogOpen(false)}
        />
      )}
    </div>
  );
}
