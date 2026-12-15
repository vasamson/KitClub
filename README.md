# KitClub

Les visuels Instagram et Facebook des clubs cyclistes, à leurs couleurs, en 2 minutes.
Site statique (HTML, CSS, JavaScript sans framework) servi par GitHub Pages sur https://kitclub.fr, avec Supabase pour les comptes et les données.

## Les pages

| Page | Rôle |
| --- | --- |
| `index.html` | Page d'attente publique (« Bientôt ») |
| `apercu.html` | Vrai site vitrine, caché (noindex) jusqu'au lancement |
| `connexion.html` | Connexion, création de compte, mot de passe oublié |
| `tableau-de-bord.html` | L'application du club (accueil, effectif, kit du club, équipe, abonnement) |
| `editeur.html` | L'éditeur de visuels |
| `affiche-course-cycliste.html`, `communication-club-cycliste.html`, `resultats-course-velo-instagram.html`, `visuel-podium-cyclisme.html` | Guides pour le référencement (noindex jusqu'au lancement) |
| `mentions-legales.html`, `confidentialite.html`, `conditions.html` | Pages légales |
| `404.html` | Page introuvable |

## Les fichiers

- `styles.css` : base commune (boutons, champs, barre de navigation, logo).
- `site.css` : site vitrine, guides et pages légales.
- `app.css` : application (connexion, tableau de bord, éditeur).
- `config.js` : réglages communs (liens de paiement Stripe, offres) et protection anti-iframe.
- `cloud.js` : lien avec Supabase (comptes, club, photos, quotas).
- `templates.js` : moteur des visuels et ses modèles.
- `photos.js` : photothèque du club.
- `detourage.js` : détourage du coureur (MediaPipe, hébergé dans `vendor/mediapipe/`).
- `protect.js` : bloque le clic droit et le glisser sur les images.
- `script.js`, `connexion.js`, `app.js`, `editeur.js` : le code de chaque page.
- `Graphisme/` : le logo KitClub dans toutes ses versions et la charte graphique (`KitClub-charte-graphique.pdf`). Non publié sur le site.
- `assets/logo/` : les versions du logo utilisées par le site et les mails.
- `assets/` : photos de démo, exemples de visuels, logos des sources de résultats.
- `fonts/` : polices Inter et Barlow Condensed, hébergées sur le site.
- `vendor/` : bibliothèques Supabase et MediaPipe, hébergées sur le site.
- `supabase/` : base de données (`schema.sql`), modèles d'e-mails, webhook Stripe. Voir `SUPABASE.md`.

## À savoir

- Chaque page porte une politique de sécurité (balise `Content-Security-Policy`) et charge `protect.js`. Tout nouveau service externe (Stripe, statistiques, CDN) doit être ajouté à cette balise sur **toutes** les pages.
- Après une modification d'un fichier CSS ou JS, augmenter son numéro `?v=` dans les pages qui le chargent, sinon les navigateurs gardent l'ancienne version.
- Pour tester en local : `python3 -m http.server 5511` dans le dossier, puis http://localhost:5511.
