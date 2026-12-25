import { useEffect, useState } from 'preact/hooks';
import { formatCents } from '../domain/money';
import type { SessionStats } from '../domain/types';
import { IconCard, IconCash, IconClose } from './Icons';

interface SessionDialogProps {
  session: SessionStats;
  onReset: () => void;
  onClose: () => void;
}

export function SessionDialog({ session, onReset, onClose }: SessionDialogProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalCount = session.cash.count + session.card.count;
  const totalCents = session.cash.cents + session.card.cents;

  return (
    <div
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Compteur de session"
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
          <h2 class="modal-title">Session locale</h2>
          <span class="modal-header-spacer" />
        </div>

        <div class="modal-body">
          <div class="session-rows">
            <div class="session-row">
              <span class="session-label">
                <IconCash size={18} />
                <span>Espèces ({session.cash.count})</span>
              </span>
              <span class="session-amount">{formatCents(session.cash.cents)}</span>
            </div>
            <div class="session-row">
              <span class="session-label">
                <IconCard size={18} />
                <span>Carte ({session.card.count})</span>
              </span>
              <span class="session-amount">{formatCents(session.card.cents)}</span>
            </div>
            <div class="session-row session-row--total">
              <span>Total ({totalCount})</span>
              <span class="session-amount">{formatCents(totalCents)}</span>
            </div>
          </div>

          <p class="helper-text">
            Compteur enregistré uniquement sur cet appareil pour suivre vos validations.
          </p>

          {totalCount > 0 && (
            <div class="danger-zone">
              {!confirmReset ? (
                <button
                  type="button"
                  class="btn-danger-outline btn-full"
                  onClick={() => setConfirmReset(true)}
                >
                  Remettre le compteur à zéro
                </button>
              ) : (
                <div class="confirm-box">
                  <p class="confirm-text">Effacer les totaux de cette session ?</p>
                  <div class="editor-secondary-actions">
                    <button
                      type="button"
                      class="btn-secondary"
                      onClick={() => setConfirmReset(false)}
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      class="btn-danger"
                      onClick={() => {
                        onReset();
                        setConfirmReset(false);
                      }}
                    >
                      Remettre à zéro
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
