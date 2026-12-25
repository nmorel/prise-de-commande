import { useCallback, useEffect, useState } from 'preact/hooks';
import { FirstRunScreen } from './components/FirstRunScreen';
import { Snackbar } from './components/Snackbar';
import { countMenuProducts } from './domain/menu';
import { ConfigPage } from './pages/ConfigPage';
import { OrderPage } from './pages/OrderPage';
import { useAppStore } from './store/appStore';
import { applySwUpdate, getSwStatus, subscribeSwStatus, type SwStatus } from './sw-register';

type Route = 'order' | 'config';

function parseHashRoute(hash: string): Route {
  const normalized = hash.replace(/^#/, '').toLowerCase();
  if (normalized === '/config' || normalized === '/configuration') {
    return 'config';
  }
  return 'order';
}

export function App() {
  const store = useAppStore();
  const [route, setRoute] = useState<Route>(() => parseHashRoute(window.location.hash));
  const [swStatus, setSwStatus] = useState<SwStatus>(() => getSwStatus());

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    return subscribeSwStatus(setSwStatus);
  }, []);

  const navigate = useCallback((next: Route) => {
    const targetHash = next === 'config' ? '#/config' : '#/';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }, []);

  if (!store.menu) {
    return (
      <>
        <FirstRunScreen
          corruptedStorage={store.corruptedStorage}
          storageError={store.storageError}
          onLoadExample={() => {
            store.loadExampleMenu();
            navigate('order');
          }}
          onStartFromScratch={() => {
            store.startFromScratch();
            navigate('config');
          }}
          onImportMenu={(imported) => {
            store.importMenu(imported);
            navigate(countMenuProducts(imported) > 0 ? 'order' : 'config');
          }}
        />
        <Snackbar item={store.snackbar} />
      </>
    );
  }

  return (
    <>
      {store.storageError && (
        <div class="storage-error-banner" role="alert">
          <span>{store.storageError}</span>
          <button
            type="button"
            class="storage-error-close"
            aria-label="Fermer l’avertissement"
            onClick={store.dismissStorageError}
          >
            ✕
          </button>
        </div>
      )}

      {route === 'config' ? (
        <ConfigPage
          menu={store.menu}
          store={store}
          swStatus={swStatus}
          onNavigateOrder={() => navigate('order')}
        />
      ) : (
        <OrderPage
          menu={store.menu}
          store={store}
          swStatus={swStatus}
          onApplyUpdate={applySwUpdate}
          onNavigateConfig={() => navigate('config')}
        />
      )}

      <Snackbar item={store.snackbar} />
    </>
  );
}
