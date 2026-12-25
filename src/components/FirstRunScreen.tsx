import { useRef, useState } from 'preact/hooks';
import { countMenuProducts } from '../domain/menu';
import { parseMenuImport } from '../domain/storage';
import type { Menu } from '../domain/types';
import { IconUpload } from './Icons';

interface FirstRunScreenProps {
  corruptedStorage: boolean;
  storageError: string | null;
  onLoadExample: () => void;
  onStartFromScratch: () => void;
  onImportMenu: (menu: Menu) => void;
}

function isIosNonStandalone(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !standalone;
}

export function FirstRunScreen({
  corruptedStorage,
  storageError,
  onLoadExample,
  onStartFromScratch,
  onImportMenu,
}: FirstRunScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<Menu | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const showIosTip = isIosNonStandalone();

  const handleFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setImportError(null);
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
    }
  };

  return (
    <main class="firstrun-page">
      <div class="firstrun-card">
        <img
          src={`${import.meta.env.BASE_URL}icons/icon.svg`}
          width={64}
          height={64}
          alt=""
          class="firstrun-logo"
        />
        <h1 class="firstrun-title">Prise de commande</h1>
        <p class="firstrun-subtitle">
          Caisse rapide locale et hors ligne pour bar, buvette et événements. Aucune donnée ne
          quitte votre appareil.
        </p>

        {corruptedStorage && (
          <div class="alert-box" role="alert">
            Les données locales enregistrées étaient endommagées. Une copie brute a été conservée
            dans le navigateur. Choisissez comment repartir.
          </div>
        )}

        {storageError && (
          <div class="alert-box" role="alert">
            {storageError}
          </div>
        )}

        {showIosTip && (
          <div class="ios-tip-box">
            <strong>Astuce iPhone / iPad :</strong> installez l’application via{' '}
            <em>Partager → Sur l’écran d’accueil</em> avant de créer vos boutons, afin de conserver
            votre menu dans l’app installée.
          </div>
        )}

        <div class="firstrun-actions">
          <button type="button" class="btn-primary btn-full btn-lg" onClick={onStartFromScratch}>
            Créer mes boutons
          </button>
          <button type="button" class="btn-secondary btn-full btn-lg" onClick={onLoadExample}>
            Charger l’exemple Buvette
          </button>
          <button
            type="button"
            class="btn-secondary btn-full btn-lg"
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
            data-testid="firstrun-import-input"
            onChange={handleFile}
          />
        </div>

        {importError && (
          <p class="form-error" role="alert">
            {importError}
          </p>
        )}

        {pendingImport && (
          <div class="confirm-box">
            <p class="confirm-text">
              Menu détecté : {pendingImport.categories.length}{' '}
              {pendingImport.categories.length > 1 ? 'catégories' : 'catégorie'},{' '}
              {countMenuProducts(pendingImport)} produits.
            </p>
            <div class="editor-secondary-actions">
              <button type="button" class="btn-secondary" onClick={() => setPendingImport(null)}>
                Annuler
              </button>
              <button
                type="button"
                class="btn-primary"
                onClick={() => onImportMenu(pendingImport)}
              >
                Importer
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
