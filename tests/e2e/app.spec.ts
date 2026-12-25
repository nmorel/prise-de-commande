import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const DIST_DIR = resolve(process.cwd(), 'dist');
const BASE_PATH = '/prise-de-commande/';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

async function startSubpathServer(): Promise<{ server: Server; url: string; close: () => Promise<void> }> {
  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0] ?? '/';
    if (!urlPath.startsWith(BASE_PATH)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    let relPath = urlPath.slice(BASE_PATH.length);
    if (relPath === '' || relPath.endsWith('/')) {
      relPath += 'index.html';
    }
    const filePath = join(DIST_DIR, relPath);
    if (!filePath.startsWith(DIST_DIR) || !existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const mime = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
    res.end(readFileSync(filePath));
  });

  await new Promise<void>((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => resolvePromise());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind server');
  }

  return {
    server,
    url: `http://127.0.0.1:${addr.port}${BASE_PATH}`,
    close: () =>
      new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
      }),
  };
}

test.describe('Prise de commande PWA E2E', () => {
  test('first run, screenshot 33,00 € flow, muscle-memory holes, undo, checkout, and reload persistence', async ({
    page,
  }) => {
    const srv = await startSubpathServer();
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(srv.url);

      // First run screen appears (no silent fake prices)
      await expect(page.getByRole('heading', { name: 'Prise de commande' })).toBeVisible();
      await page.getByRole('button', { name: /Charger l’exemple Buvette/i }).click();

      // Verify muscle-memory holes in Row 0 (slots 0 and 3 are spacers, slots 1 and 2 are Soft)
      await expect(page.locator('[data-slot="0"].tile-spacer')).toHaveCount(1);
      await expect(page.locator('[data-slot="3"].tile-spacer')).toHaveCount(1);
      await expect(page.locator('[data-slot="1"]')).toContainText('Soft 25cl');

      // Reproduce the exact 4 taps from the screenshots -> 33,00 €
      await page.getByRole('button', { name: /Pression A 25cl/ }).click();
      await page.getByRole('button', { name: /Pression B 50cl/ }).click();
      await page.getByRole('button', { name: /Pression C 100cl/ }).click();
      await page.getByRole('button', { name: /Bouteille rouge 75cl/ }).click();

      await expect(page.getByTestId('running-total')).toHaveText(/33,00\s*€/);

      // Rapid taps on one tile all count accurately
      const softBtn = page.getByRole('button', { name: /Soft 25cl/ });
      for (let i = 0; i < 10; i += 1) {
        await softBtn.click();
      }
      await expect(softBtn.getByTestId('tile-badge')).toHaveText('×10');

      // Undo removes one step cleanly
      await page.getByRole('button', { name: 'Annuler la dernière action' }).click();
      await expect(softBtn.getByTestId('tile-badge')).toHaveText('×9');

      // Reload persists active order & menu
      await page.reload();
      await expect(page.getByRole('button', { name: /Soft 25cl/ }).getByTestId('tile-badge')).toHaveText('×9');

      // Open summary sheet and adjust quantity down to 0 for Soft 25cl -> back to 33,00 €
      await page.getByRole('button', { name: /Sous-total/ }).click();
      await expect(page.getByTestId('summary-lines')).toBeVisible();
      for (let i = 0; i < 9; i += 1) {
        await page.getByRole('button', { name: 'Retirer un Soft 25cl' }).click();
      }
      await expect(page.getByTestId('summary-total')).toHaveText(/33,00\s*€/);

      // Complete order with Espèces -> resets order & increments session counter
      await page.getByRole('button', { name: 'Espèces' }).click();
      await expect(page.getByTestId('running-total')).toHaveText(/0,00\s*€/);
      await expect(page.getByTestId('snackbar')).toContainText('Espèces');

      // Check session modal shows 1 Espèces order for 33,00 €
      await page.getByRole('button', { name: 'Voir le compteur de session' }).click();
      await expect(page.getByRole('dialog', { name: 'Compteur de session' })).toContainText('Espèces (1)');
      await expect(page.getByRole('dialog', { name: 'Compteur de session' })).toContainText(/33,00\s*€/);
    } finally {
      await srv.close();
    }
  });

  test('config page: create product, signed price, move/swap, category edit, and JSON import/export', async ({
    page,
  }) => {
    const srv = await startSubpathServer();
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(srv.url);
      await page.getByRole('button', { name: 'Créer mes boutons' }).click();

      // Should land on ConfigPage with amber header
      await expect(page.getByRole('heading', { name: 'Modifier les boutons' })).toBeVisible();

      // Configure slot 1 (index 1, leaving slot 0 empty!)
      await page.locator('[data-slot="1"]').click();
      await page.getByLabel('Nom du produit').fill('Eau 50cl');
      await page.getByLabel('Prix (€)').fill('1,50');
      await page.getByRole('button', { name: 'Ciel' }).click();
      await page.getByRole('button', { name: 'Enregistrer' }).click();

      // Configure slot 2 with negative consigne using ± toggle
      await page.locator('[data-slot="2"]').click();
      await page.getByLabel('Nom du produit').fill('Retour consigne');
      await page.getByLabel('Prix (€)').fill('1,00');
      await page.getByRole('button', { name: /Inverser le signe/ }).click();
      await page.getByRole('button', { name: 'Enregistrer' }).click();

      await expect(page.locator('[data-slot="2"]')).toContainText(/-1,00\s*€/);

      // Move slot 1 to slot 0
      await page.locator('[data-slot="1"]').click();
      await page.getByRole('button', { name: 'Déplacer' }).click();
      await page.locator('[data-slot="0"]').click();
      await expect(page.locator('[data-slot="0"]')).toContainText('Eau 50cl');
      await expect(page.locator('[data-slot="1"]')).toHaveClass(/tile-empty/);

      // Export JSON and re-import after reset
      await page.getByRole('button', { name: /Options du menu/ }).click();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: /Exporter le menu/ }).click(),
      ]);
      const downloadPath = await download.path();
      expect(downloadPath).toBeTruthy();

      // Reset to empty
      await page.getByRole('button', { name: 'Partir de zéro' }).click();
      await page.getByRole('button', { name: 'Confirmer' }).click();
      await expect(page.locator('[data-slot="0"]')).toHaveClass(/tile-empty/);

      // Import exported file back
      await page.getByRole('button', { name: /Options du menu/ }).click();
      await page.getByTestId('import-menu-input').setInputFiles(downloadPath!);
      await expect(page.getByTestId('import-preview')).toContainText('2 produits');
      await page.getByRole('button', { name: 'Remplacer le menu' }).click();
      await expect(page.locator('[data-slot="0"]')).toContainText('Eau 50cl');

      // Return to Order page and verify signed sum (1,50 - 1,00 = 0,50 €)
      await page.getByRole('button', { name: 'Retour à la prise de commande' }).click();
      await page.getByRole('button', { name: /Eau 50cl/ }).click();
      await page.getByRole('button', { name: /Retour consigne/ }).click();
      await expect(page.getByTestId('running-total')).toHaveText(/0,50\s*€/);

      // Complete order to trigger 5s snackbar, then open product editor and verify
      // focus remains in the price field after the snackbar auto-dismisses
      await page.getByRole('button', { name: /Sous-total/ }).click();
      await page.getByRole('button', { name: 'Espèces' }).click();
      await expect(page.getByTestId('snackbar')).toBeVisible();
      await page.getByRole('button', { name: 'Configurer les boutons' }).click();
      await page.locator('[data-slot="0"]').click();
      const priceInput = page.getByLabel('Prix (€)');
      await priceInput.click();
      await expect(page.getByTestId('snackbar')).toBeHidden({ timeout: 7_000 });
      await expect(priceInput).toBeFocused();
      await page.keyboard.press('Escape');
    } finally {
      await srv.close();
    }
  });

  test('no horizontal overflow across mobile, tablet, and desktop viewports', async ({ page }) => {
    const srv = await startSubpathServer();
    try {
      await page.goto(srv.url);
      await page.getByRole('button', { name: /Charger l’exemple Buvette/i }).click();

      for (const viewport of [
        { width: 320, height: 640 },
        { width: 360, height: 800 },
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(viewport);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `Overflow at ${viewport.width}x${viewport.height}`).toBe(false);
      }

      // Verify bottom bar controls do not overlap or clip at 320px even with 1 200+ € total
      await page.setViewportSize({ width: 320, height: 640 });
      await page.evaluate(() => {
        localStorage.setItem(
          'prise-de-commande:v1:order',
          JSON.stringify({ schema: 1, qty: { 'p-pc-150': 65 } }), // 65 * 19 € = 1 235,00 €
        );
      });
      await page.reload();
      await expect(page.getByTestId('running-total')).toHaveText(/1[\s\u00A0\u202F]235,00\s*€/);

      const undoBox = await page.getByRole('button', { name: 'Annuler la dernière action' }).boundingBox();
      const wrapBox = await page.locator('.bottom-bar-total-wrap').boundingBox();
      const totalBox = await page.getByTestId('running-total').boundingBox();
      const subtotalBox = await page.getByRole('button', { name: /Sous-total/ }).boundingBox();
      expect(undoBox && wrapBox && totalBox && subtotalBox).toBeTruthy();
      expect(undoBox!.x + undoBox!.width).toBeLessThanOrEqual(totalBox!.x + 1);
      expect(totalBox!.x).toBeGreaterThanOrEqual(wrapBox!.x - 1);
      expect(totalBox!.x + totalBox!.width).toBeLessThanOrEqual(subtotalBox!.x + 1);
      expect(subtotalBox!.x + subtotalBox!.width).toBeLessThanOrEqual(320);

      // Verify desktop undo button works even after removing the last item
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.getByRole('button', { name: /Pression A 25cl/ }).click();
      const desktopUndo = page.getByRole('button', { name: 'Annuler la dernière action' });
      await expect(desktopUndo).toBeVisible();
      await expect(desktopUndo).toBeEnabled();
      await desktopUndo.click();
      await expect(page.getByTestId('summary-total')).toHaveText(/1[\s\u00A0\u202F]235,00\s*€/);
    } finally {
      await srv.close();
    }
  });

  test('offline PWA: serves both routes and completes orders with the HTTP server completely stopped', async ({
    browser,
  }) => {
    const srv = await startSubpathServer();
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    const page = await context.newPage();

    try {
      await page.goto(srv.url);
      await page.getByRole('button', { name: /Charger l’exemple Buvette/i }).click();

      // Wait until the Service Worker is active and controlling this page
      await page.waitForFunction(async () => {
        if (!('serviceWorker' in navigator)) return false;
        await navigator.serviceWorker.ready;
        return navigator.serviceWorker.controller !== null;
      });

      // Verify manifest is reachable and valid
      const manifestOk = await page.evaluate(async () => {
        const res = await fetch('/prise-de-commande/manifest.webmanifest');
        if (!res.ok) return false;
        const json = await res.json();
        return json.display === 'standalone' && json.scope === '/prise-de-commande/';
      });
      expect(manifestOk).toBe(true);
    } finally {
      // ACTUALLY STOP THE SERVER before testing offline!
      await srv.close();
    }

    // Open a brand new page while the HTTP server is completely dead!
    const offlinePage = await context.newPage();
    await offlinePage.setViewportSize({ width: 390, height: 844 });
    await offlinePage.goto(`${srv.url}#/`);
    await expect(offlinePage.getByRole('heading', { name: 'Prendre commande' })).toBeVisible();
    await offlinePage.getByRole('button', { name: /Pression A 25cl/ }).click();
    await expect(offlinePage.getByTestId('running-total')).toHaveText(/2,50\s*€/);

    // Also open Config route directly offline
    await offlinePage.goto(`${srv.url}#/config`);
    await expect(offlinePage.getByRole('heading', { name: 'Modifier les boutons' })).toBeVisible();

    await context.close();
  });
});
