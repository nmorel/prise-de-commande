export interface SwStatus {
  supported: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
  version: string | null;
}

type Listener = (status: SwStatus) => void;

const listeners = new Set<Listener>();
let waitingWorker: ServiceWorker | null = null;
let reloadingForUpdate = false;
let currentStatus: SwStatus = {
  supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  offlineReady: false,
  updateAvailable: false,
  version: null,
};

function emit(patch: Partial<SwStatus>): void {
  currentStatus = { ...currentStatus, ...patch };
  for (const listener of listeners) {
    listener(currentStatus);
  }
}

export function getSwStatus(): SwStatus {
  return currentStatus;
}

export function subscribeSwStatus(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentStatus);
  return () => {
    listeners.delete(listener);
  };
}

function queryWorkerVersion(worker: ServiceWorker | null): void {
  if (!worker) return;
  try {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent<{ version?: string }>) => {
      if (event.data?.version) {
        emit({ version: event.data.version });
      }
    };
    worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
  } catch {
    // ignore if worker is not accepting messages yet
  }
}

export function applySwUpdate(): void {
  if (!waitingWorker) return;
  reloadingForUpdate = true;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    void navigator.storage.persist().catch(() => {});
  }

  if (!import.meta.env.PROD) return;

  const swUrl = `${import.meta.env.BASE_URL}sw.js`;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForUpdate) {
      window.location.reload();
      return;
    }
    emit({ offlineReady: true });
    queryWorkerVersion(navigator.serviceWorker.controller);
  });

  if (navigator.serviceWorker.controller) {
    emit({ offlineReady: true });
    queryWorkerVersion(navigator.serviceWorker.controller);
  }

  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register(swUrl, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: 'none',
      });

      const trackInstalling = (worker: ServiceWorker | null) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              waitingWorker = worker;
              emit({ updateAvailable: true });
            } else {
              emit({ offlineReady: true });
              queryWorkerVersion(registration.active);
            }
          }
        });
      };

      if (registration.waiting && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting;
        emit({ updateAvailable: true });
      }

      if (registration.active) {
        emit({ offlineReady: Boolean(navigator.serviceWorker.controller || registration.active) });
        queryWorkerVersion(registration.active);
      }

      if (registration.installing) {
        trackInstalling(registration.installing);
      }

      registration.addEventListener('updatefound', () => {
        trackInstalling(registration.installing);
      });
    } catch {
      // Service worker registration failed (e.g. insecure context); app remains functional locally.
    }
  };

  if (document.readyState === 'complete') {
    void register();
  } else {
    window.addEventListener(
      'load',
      () => {
        void register();
      },
      { once: true },
    );
  }
}
