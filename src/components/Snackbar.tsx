import type { SnackbarItem } from '../store/appStore';

interface SnackbarProps {
  item: SnackbarItem | null;
}

export function Snackbar({ item }: SnackbarProps) {
  if (!item) return null;

  return (
    <div class="snackbar" role="status" aria-live="polite" data-testid="snackbar">
      <span class="snackbar-msg">{item.message}</span>
      {item.onUndo && (
        <button type="button" class="snackbar-undo" onClick={item.onUndo}>
          {item.undoLabel ?? 'Annuler'}
        </button>
      )}
    </div>
  );
}
