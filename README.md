# KitClub

KitClub — la com des clubs cyclistes. Les visuels Instagram et Facebook des clubs, à leurs couleurs.

## Les pages

- `index.html` : le site vitrine, avec l'essai en direct
- `connexion.html` : connexion et création de compte
- `tableau-de-bord.html` : l'application du club (accueil, effectif, kit du club, abonnement…)
- `editeur.html` : l'éditeur de visuels
- `mentions-legales.html`, `confidentialite.html` : pages légales (brouillons, champs « à compléter »)

## Les fichiers

- `styles.css` : base commune (boutons, champs, mise en page)
- `site.css` : style du site vitrine et des pages légales (chargé après `styles.css`)
- `app.css` : style de l'application (connexion, tableau de bord, éditeur)
- `config.js` : **les réglages à remplir avant le lancement** (liens de paiement Stripe, codes club testeur, offres)
- `templates.js` : le moteur des visuels et ses 9 modèles (Victoire, Affiche, Merci, Chiffre, Trio, Partenaires, Podium, Résultats, Engagés)
- `photos.js` : la photothèque du club (photos compressées, gardées dans le navigateur avec IndexedDB)
- `detourage.js` : le détourage du coureur pour passer le texte derrière lui (MediaPipe de Google, licence Apache 2.0, chargé depuis Internet au premier usage)
- `script.js`, `connexion.js`, `app.js`, `editeur.js` : le code de chaque page
- `favicon.svg` : l'icône d'onglet
- `og-image.png` : l'image d'aperçu quand on partage le lien du site (Facebook, WhatsApp, LinkedIn…)

## À savoir

- Le parcours est relié : une offre choisie sur le site mène à l'inscription, puis au paiement de cette offre.
- Paiement : colle les liens de paiement Stripe dans `config.js`. Dans Stripe, la page après paiement doit renvoyer vers `tableau-de-bord.html?paiement=club_mois` (ou `club_an`, `pro`, `organisateur`).
- Les comptes et les données du club sont encore gardés dans le navigateur. Le branchement sur Supabase est préparé dans `supabase/` (base de données, sécurité, webhook Stripe) : voir `SUPABASE.md` pour les étapes.

Pour voir le site : utilise l'extension **Live Server** dans VS Code (clic droit sur `index.html` › Open with Live Server). Ouvert directement en fichier, certains navigateurs ne gardent pas les photos.
