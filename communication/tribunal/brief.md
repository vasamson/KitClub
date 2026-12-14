# Tribunal KitClub : consignes communes à tous les jurés

## Le produit
KitClub (https://kitclub.fr) est un service en ligne français pour les **clubs cyclistes** (souvent des associations de bénévoles).
- Le club crée des visuels Instagram et Facebook prêts à publier : résultats de course, podium, affiche, engagés, programme, recrutement, bilan de saison, remerciements partenaires…
- Il le fait à partir de modèles, avec son logo, ses couleurs, son effectif et ses photos (détourage automatique).
- Ouverture publique le 1er janvier 2027.

Forfaits :
- Découverte : gratuit, 3 visuels, filigrane.
- Club : 59 € par mois sans engagement, 49 € par mois avec 12 mois d'engagement, ou 490 € par an. Illimité, 3 utilisateurs.
- Club Pro : 99 / 79 / 790 €. Tout le forfait Club, 10 utilisateurs, aide prioritaire.
- Organisateur : 179 € par course, paiement unique, actif jusqu'à 30 jours après la course. L'espace « Mon épreuve » (engagés, dossards, émargement, résultats par départ (un départ regroupe une ou plusieurs catégories), page publique de la course) est aussi inclus dans Club et Club Pro.

## Où regarder
Code source local (lecture seule, NE MODIFIE RIEN) : `/Users/valentinsamson/Downloads/KitClub`

| Page | Fichiers |
|---|---|
| Page d'attente publique actuelle | `index.html`, `attente.js` |
| Vraie page d'accueil, mise en ligne le 1er janvier | `apercu.html`, `site.css`, `script.js` |
| Inscription | `inscription.html`, `inscription.js` |
| Connexion | `connexion.html`, `connexion.js` |
| Confirmation d'e-mail | `verifie.html`, `verifie.js` |
| Tableau de bord | `tableau-de-bord.html`, `app.js`, `app.css` |
| Éditeur de visuels | `editeur.html`, `editeur.js`, `templates.js`, `photos.js` |
| Espace Organisateur « Mon épreuve » | `tableau-de-bord.html` (section `v-orga`), `orga.js`, `cloud.js` |
| Page publique d'une course | `course.html`, `course.js`, `course.css` |

Autres fichiers à connaître :
- Offres et prix : `config.js`.
- Pages légales : `conditions.html`, `confidentialite.html`, `mentions-legales.html`.
- Guides SEO : `communication-club-cycliste.html`, `visuel-podium-cyclisme.html`, `resultats-course-velo-instagram.html`, `affiche-course-cycliste.html`.
- Exemples de visuels produits : `assets/exemples/*.jpg`. Ouvre-les avec l'outil Read pour les VOIR.
- Base et paiement : `supabase/schema.sql`, `supabase/functions/`.

Tu peux lire les pages publiques en ligne (https://kitclub.fr, https://kitclub.fr/apercu.html, etc.) avec WebFetch.

## Interdits absolus
- Ne crée AUCUN compte, n'envoie AUCUN formulaire sur le site en ligne : ni liste d'attente, ni inscription, ni connexion.
- N'appelle pas l'API Supabase ou Stripe.
- Ne modifie aucun fichier du projet. Pour « vivre » le parcours connecté (inscription → tableau de bord → éditeur → paiement), lis le HTML et le JS de chaque écran et imagine-le comme l'utilisateur le verrait.
- Si un outil (capture d'écran, navigateur) est refusé, continue avec la lecture du code et des images.

## Grille de notation (total sur 100)
1. Première impression et clarté de la promesse : /15
2. Inscription et prise en main : /15
3. Facilité d'usage de l'éditeur et du tableau de bord : /20
4. Qualité et beauté des visuels produits : /15
5. Prix et rapport qualité/prix : /10
6. Confiance (légal, sécurité, paiement, sérieux) : /10
7. Mobile, rapidité, accessibilité : /10
8. Différence face à la concurrence (Canva, etc.) : /5

## Format de ta réponse (en français, 450 mots maximum)
- **Qui je suis** : 1 phrase.
- **Notes** : les 8 critères avec la note, chacune justifiée en une demi-phrase, puis le TOTAL /100.
- **Ce qui m'a plu** : 3 points maximum.
- **Ce qui me bloque ou m'agace** : 5 points maximum, concrets, avec le fichier ou l'écran concerné.
- **J'achète ?** : oui ou non, quel forfait, en une phrase.
- **Ma priorité n°1 à corriger** : 1 phrase.

Sois honnête et exigeant, comme un vrai client. Pas de complaisance.
