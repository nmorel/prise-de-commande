import { useEffect, useRef, useState } from 'preact/hooks';
import { countMenuProducts } from '../domain/menu';
import { parseMenuImport, serializeMenuExport } from '../domain/storage';
import type { Menu } from '../domain/types';
import type { SwStatus } from '../sw-register';
import { IconCheck, IconClose, IconDownload, IconUpload } from './Icons';

interface ConfigMenuDialogProps {
  menu: Menu;
  swStatus: SwStatus;
  onImport: (menu: Menu) => void;
  onLoadExample: () => void;
  onResetEmpty: () => void;
  onClose: () => void;
}

export function ConfigMenuDialog({
  menu,
  swStatus,
  onImport,
  onLoadExample,
  onResetEmpty,
  onClose,
}: ConfigMenuDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<Menu | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'example' | 'empty' | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleExport = async () => {
    const json = serializeMenuExport(menu);
    const filename = 'menu-prise-de-commande.json';
    const blob = new Blob([json], { type: 'application/json' });

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const file = new File([blob], filename, { type: 'application/json' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Menu Prise de commande' });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fall through to standard file download
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleFileChange = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setImportError(null);
    setConfirmAction(null);
    try {
      const text = await file.text();
      const result = parseMenuImport(text);
      if (!result.ok) {
        setImportError(result.error);
        setPendingImport(null);
      } else {
        setPendingImport(result.menu);
      }
    } catch {
      setImportError('Impossible de lire ce fichier.');
      setPendingImport(null);
    }
  };

  const currentCount = countMenuProducts(menu);

  return (
    <div
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Options du menu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="modal-card modal-card--compact">
        <div class="modal-header">
          <button
            type="button"
            class="icon-btn icon-btn--ghost"
            aria-label="Fermer"
            onClick={onClose}
          >
            <IconClose size={20} />
          </button>
          <h2 class="modal-title">Menu et sauvegarde</h2>
          <span class="modal-header-spacer" />
        </div>

        <div class="modal-body">
          <div class="menu-action-list">
            <button type="button" class="btn-secondary btn-full menu-action-btn" onClick={handleExport}>
              <IconDownload size={18} />
              <span>Exporter le menu (JSON)</span>
            </button>

            <button
              type="button"
              class="btn-secondary btn-full menu-action-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} />
              <span>Importer un menu (JSON)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json,text/plain"
              class="visually-hidden"
              data-testid="import-menu-input"
              onChange={handleFileChange}
            />
          </div>

          {importError && (
            <p class="form-error" role="alert">
              {importError}
            </p>
          )}

          {pendingImport && (
            <div class="confirm-box" data-testid="import-preview">
              <p class="confirm-text">
                Importer {pendingImport.categories.length}{' '}
                {pendingImport.categories.length > 1 ? 'catégories' : 'catégorie'} et{' '}
                {countMenuProducts(pendingImport)} produits ? Le menu actuel et la commande en cours
                seront remplacés.
              </p>
              <div class="editor-secondary-actions">
                <button
                  type="button"
                  class="btn-secondary"
                  onClick={() => setPendingImport(null)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  class="btn-primary"
                  onClick={() => {
                    onImport(pendingImport);
                    onClose();
                  }}
                >
                  Remplacer le menu
                </button>
              </div>
            </div>
          )}

          <div class="menu-divider" />

          {!confirmAction ? (
            <div class="menu-action-list">
              <button
                type="button"
                class="btn-secondary btn-full"
                onClick={() => {
                  if (currentCount === 0) {
                    onLoadExample();
                    onClose();
                  } else {
                    setConfirmAction('example');
                  }
                }}
              >
                Charger l’exemple Buvette
              </button>
              <button
                type="button"
                class="btn-danger-outline btn-full"
                onClick={() => {
                  if (currentCount === 0) {
                    onResetEmpty();
                    onClose();
                  } else {
                    setConfirmAction('empty');
                  }
                }}
              >
                Partir de zéro
              </button>
            </div>
          ) : (
            <div class="confirm-box">
              <p class="confirm-text">
                {confirmAction === 'example'
                  ? 'Remplacer le menu actuel par l’exemple Buvette ?'
                  : 'Effacer tous les boutons actuels pour partir de zéro ?'}
              </p>
              <div class="editor-secondary-actions">
                <button
                  type="button"
                  class="btn-secondary"
                  onClick={() => setConfirmAction(null)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  class="btn-danger"
                  onClick={() => {
                    if (confirmAction === 'example') {
                      onLoadExample();
                    } else {
                      onResetEmpty();
                    }
                    onClose();
                  }}
                >
                  Confirmer
                </button>
              </div>
            </div>
          )}

          <div class="pwa-status-box">
            <div class="pwa-status-line">
              {swStatus.offlineReady ? (
                <>
                  <IconCheck size={15} />
                  <span>
                    Prêt hors ligne{swStatus.version ? ` · v${swStatus.version.slice(0, 7)}` : ''}
                  </span>
                </>
              ) : (
                <span>Stockage 100 % local sur cet appareil</span>
              )}
            </div>
            <p class="helper-text">
              Installation : menu du navigateur → Installer (Android/PC) ou Partager → Sur l’écran
              d’accueil (iPhone/iPad).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
