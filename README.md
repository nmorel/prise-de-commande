<img src="public/icons/icon.svg" width="64" height="64" alt="Prise de commande">

# Prise de commande

Application Web (PWA) locale et hors ligne de prise de commande rapide pour bar, buvette et événements, déployable directement sur GitHub Pages sans serveur.

## Fonctionnalités

- **Prise de commande rapide (`#/`)** : grille fixe 4 colonnes préservant les emplacements (mémoire musculaire), ajout au toucher avec badge quantité, annulation instantanée (`↶`), récapitulatif en panneau latéral (desktop) ou bottom sheet (mobile), validation locale Espèces / Carte avec compteur de session.
- **Configuration des boutons (`#/config`)** : gestion jusqu'à 12 catégories, jusqu'à 40 emplacements (4×10) par catégorie, palette de 12 couleurs à contraste WCAG AA garanti, prix signés (`±` pour les retours consigne), déplacement/échange et duplication sans glisser-déposer fragile, import/export JSON pour équiper plusieurs appareils.
- **100 % local et installable (PWA)** : Service Worker généré de façon déterministe avec précache complet sous `/prise-de-commande/`, stockage local préfixé, aucune dépendance serveur ni police distante.

## Développement

```bash
bun install
bun run dev        # Serveur de développement Vite
bun run check      # Typecheck + tests unitaires + build de production
bun run test:e2e   # Tests E2E Playwright (incluant le test hors ligne serveur coupé)
```

## Déploiement GitHub Pages

Le workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) vérifie, construit et publie `dist/` sur GitHub Pages à chaque push sur `master`. Dans les paramètres du dépôt GitHub (*Settings → Pages*), sélectionnez **GitHub Actions** comme source.
