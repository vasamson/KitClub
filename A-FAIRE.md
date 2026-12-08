# KitClub · ce qu'il reste à faire

Mis à jour le lundi 7 décembre 2026 au soir, pour reprendre le mardi 8 décembre.
Ouverture publique prévue le **1er janvier 2027**. On peut ouvrir plus tôt : l'entreprise est immatriculée, il manque surtout Stripe.

---

## 0. Demain matin (mardi 8 décembre), dans l'ordre

**Papiers (15 min)**
- [x] Date de début d'activité vérifiée le 8 décembre : **1er janvier 2027** (annuaire des entreprises, source Insee).
  - Ouverture le 1er janvier : rien à faire.
  - Pour ouvrir avant : avancer la date gratuitement sur formalites.entreprises.gouv.fr (modification), avant d'encaisser le premier paiement.
- [ ] **ACRE** : vérifier sur urssaf.fr si on y a droit et faire la demande. Délai : 45 jours après la création, donc avant le **21 janvier 2027** environ.
- [x] SIRET trouvé le 8 décembre : 133 725 812 00019, ajouté aux mentions légales.

**Pilotage (5 min)**
- [ ] Vérifier que la petite fonction SQL `is_site_owner` a bien été lancée dans Supabase.
- [ ] Recharger le tableau de bord (Cmd + Maj + R) : le lien « Pilotage » doit apparaître dans la barre et le menu du compte.
- [ ] Ouvrir Pilotage une fois sur l’ordinateur et une fois sur le téléphone : ça suffit pour que tes propres visites ne soient plus comptées.

**Stripe (le gros morceau, c'est lui qui débloque l'ouverture)**
- [x] Compte Stripe créé le 8 décembre (sans Managed Payments). Pas encore vérifié en production : SIRET, IBAN et pièce d'identité seront demandés via « Basculer sur le compte de production ».
- [x] **En mode test**, 3 produits créés le 8 décembre (taxes incluses « Oui ») : KitClub Club (59, 49, 490), KitClub Club Pro (99, 79, 790), KitClub Organisateur (179, ponctuel).
- [ ] **On reprend ici** : créer les 7 liens de paiement en mode test, depuis Catalogue › produit › `…` sur le tarif › Créer un lien de paiement. Réglages de chaque lien :
  - quantité non modifiable ; Managed Payments décoché ; **« Collecter les taxes automatiquement » décoché** ;
  - noms des clients ✅, noms d'entreprises ✅ (facultatif), adresses de facturation uniquement ✅, téléphone ❌, essai ❌ ;
  - Options avancées : codes promo ❌, numéro fiscal ❌ ;
  - onglet Page de confirmation : redirection vers `https://kitclub.fr/tableau-de-bord.html?paiement=1` ;
  - après création, sur la page du lien, métadonnée `plan` (`club`, `pro` ou `organisateur`), plus `engagement` = `12` pour les 2 liens avec engagement ;
  - liens avec engagement : texte « Engagement de 12 mois, puis sans engagement au même prix. » ; lien Organisateur : « Créer une facture après le paiement ».
- [ ] Stripe › Paramètres › Infos publiques : URL des conditions `https://kitclub.fr/conditions.html`, puis cocher « Exiger le consentement aux Conditions » sur chaque lien.
- [ ] Envoyer les 7 adresses `buy.stripe.com/test_…` à Claude, qui les met dans `config.js` **en local seulement** (jamais de liens de test en ligne) pour les paiements tests.
- [ ] Déployer le webhook et abonner les 7 événements (liste en partie 3).
- [ ] Faire un paiement test : le club passe au bon forfait, et l'argent apparaît dans Pilotage.
- [ ] Tester l'engagement 12 mois : résilier dans le portail, la fin doit tomber à la date d'engagement.

**Décider la date d'ouverture**
- [ ] Si on ouvre avant le 1er janvier :
  - changer les textes « ouverture le 1er janvier » du site (Claude s'en occupe) ;
  - faire la bascule de la partie 6 (apercu.html devient index.html, pages guides indexées) ;
  - envoyer le mail à la liste d'attente (« c'est ouvert en avance »).

**Ensuite, dans la semaine**
- [ ] Créer 2 ou 3 visuels de A à Z avec un vrai résultat du club.
- [ ] Captcha Turnstile sur la liste d'attente et l'inscription.
- [ ] Double authentification GitHub, Supabase et Ionos, puis « Enforce HTTPS » sur GitHub Pages.
- [ ] Créer la page Facebook et préparer les posts Instagram.

## 1. À faire en premier lundi (rapide)

- [x] ~~Lancer le SQL de l'audit sécurité~~ : c'est fait, vérifié le 7 décembre (`join_waitlist` répond et l'insertion directe est refusée).
- [x] **Lancer le nouveau SQL du 7 décembre** (fait le 7 décembre) : c'est la section « Renforcement sécurité 2026-12-07 » tout en bas de `supabase/schema.sql`. Supabase › SQL Editor, coller la section, Run. Elle fait deux choses :
  - limiter les essais de codes testeur/admin à 5 ratés par heure ;
  - faire expirer le forfait Organisateur 90 jours après son paiement.
- [x] Tour de kitclub.fr fait le 7 décembre : toutes les pages publiques s'affichent, sans erreur ni débordement, sur ordinateur et téléphone. **Corrigé** : la page guide `communication-club-cycliste.html` était en 404 (exclue par erreur dans `_config.yml`).
- [x] **Lecture des classements testée** le 7 décembre avec de vrais classements DirectVelo (60 et 84 coureurs), le format PDF de la fédération, la presse et les tableaux avec dossards. Corrigé : PDF tout en majuscules, numéros de licence, plusieurs catégories collées ensemble (le podium prend la catégorie où le club fait son meilleur résultat).
- [ ] Créer soi-même 2 ou 3 visuels de A à Z avec un vrai résultat du club, pour voir ce qui coince à l'usage.

## 2. Mis de côté volontairement (à reprendre plus tard)

- [x] **Fin d'engagement automatique** (codé le 7 décembre) :
  - colonne `engagement_end` sur `subscriptions` (SQL « Fin d'engagement automatique » en bas de `schema.sql`) ;
  - remplie par le webhook Stripe quand le lien porte la métadonnée `engagement=12` ;
  - affichée sur la page Abonnement (« Engagé jusqu'au … ») ;
  - une résiliation demandée pendant l'engagement est repoussée par le webhook à la date de fin.
  - **À tester en mode test Stripe** : abonnement engagé, résilier dans le portail, vérifier que la fin passe à la date d'engagement.
- [ ] **Captcha anti-robots (Cloudflare Turnstile)** sur la liste d'attente et l'inscription. Il faudra ajouter son domaine à la CSP de **toutes** les pages.
- [x] Protection anti-iframe sur toutes les pages publiques (dans `protect.js`, testée le 7 décembre).

## 3. Entreprise immatriculée le 7 décembre (RCS Brest 133 725 812)

- [x] Mentions légales remplies le 7 décembre (nom, EI, adresse, RCS, TVA).
- [ ] **Stripe** : créer le compte et les **7 liens de paiement** (détail dans `SUPABASE.md`) :
  - Club : sans engagement 59 €/mois, engagé 12 mois 49 €/mois, annuel 490 €/an ;
  - Club Pro : sans engagement 99 €/mois, engagé 12 mois 79 €/mois, annuel 790 €/an ;
  - Organisateur : 179 € par course.

  Dans Stripe (Paramètres › Entreprise et Factures), renseigner pour que les factures soient en règle :
  - nom « Valentin Samson EI », nom commercial KitClub, adresse ;
  - SIRET 133 725 812 00019 ;
  - la mention « TVA non applicable, article 293 B du CGI » dans le pied de facture.

  Les liens « engagé » doivent porter la métadonnée `engagement=12`. Ensuite, coller les liens dans `config.js` et faire un paiement test.
  Réglages à vérifier sur **chaque** lien, pour que personne ne puisse tricher sur le prix :
  - **ne pas** cocher « autoriser le client à modifier la quantité » ;
  - **ne pas** activer les codes promo, sauf si on le veut vraiment ;
  - métadonnée `plan` bien remplie (club, pro ou organisateur).
- [ ] Déployer le webhook `supabase/functions/stripe-webhook`, puis dans Stripe abonner ces événements :
  - `checkout.session.completed` ;
  - `checkout.session.async_payment_succeeded` ;
  - `customer.subscription.updated` ;
  - `customer.subscription.deleted` ;
  - `invoice.paid`, `invoice.payment_failed` et `charge.refunded` (pour le tableau de bord pilotage.html).

  Faire un paiement test, puis un faux appel sans signature : il doit répondre « Signature invalide ».
- [ ] Si l'adresse pose problème (248 Lankleuzen ou 248 Kergloff Vihan), demander un certificat de numérotage à la mairie.

## 4. Sécurité côté comptes (à faire soi-même)

- [ ] Activer la double authentification sur GitHub, Supabase et Ionos.
- [ ] Supabase : mot de passe d'au moins 8 caractères, avec des lettres et des chiffres.
- [ ] GitHub Pages : cocher « Enforce HTTPS ».
- [ ] Facultatif : DMARC en « quarantine » et un enregistrement CAA chez Ionos.

## 5. Communication avant l'ouverture

- [ ] Instagram @kitclub.fr :
  - publier la frise de lancement (3 posts dans `communication/instagram/`, à publier dans l'ordre 3, 2, 1) ;
  - préparer les **9 premiers posts**.
- [ ] Créer la page Facebook.
- [ ] Préparer la campagne Brevo pour le mail d'ouverture (modèle dans `communication/email-ouverture.html`).

## 6. Le jour J (1er janvier 2027)

- [ ] Déposer la marque **KitClub à l'INPI** juste avant : classes 09, 35 et 42, ou seulement la 42 (190 €) si le budget est serré.
- [ ] Remplacer le teaser `index.html` par `apercu.html` (renommer apercu.html en index.html), enlever sa ligne robots noindex et remettre la balise canonical.
- [ ] Enlever le noindex des 4 pages guides et les ajouter à `sitemap.xml` :
  - communication-club-cycliste ;
  - visuel-podium-cyclisme ;
  - resultats-course-velo-instagram ;
  - affiche-course-cycliste.
- [ ] Search Console : soumettre à nouveau `https://kitclub.fr/sitemap.xml` et demander l'indexation de la page d'accueil.
- [ ] Mail d'ouverture à la liste d'attente :
  - exporter la table `waitlist` en CSV depuis Supabase ;
  - l'importer dans Brevo et envoyer la campagne ;
  - puis **supprimer les lignes de la waitlist**, comme promis dans la politique de confidentialité.
- [ ] Passer Supabase en **Pro** dès les premiers clients payants, pour avoir les sauvegardes.

---

## Vérification sécurité des 14 points (7 décembre 2026)

| Point | Résultat |
|---|---|
| /admin | Aucune page admin. /admin, SUPABASE.md, supabase/, .git, A-FAIRE.md répondent tous 404 |
| Changer l'ID | Bloqué : chaque club ne voit que ses données (RLS testé en direct) |
| Clé API | Seule la clé publique est dans le site, ce qui est normal. Aucune clé secrète dans le code ni l'historique |
| Le prix | Le prix est fixé chez Stripe, pas dans le navigateur |
| Quantité −1 | Rien à saisir côté site. Bien laisser la quantité non modifiable dans Stripe |
| Faux paiement | Le webhook vérifie la signature Stripe. **Corrigé** : un prélèvement pas encore encaissé n'active plus le forfait |
| Code promo ×100 | Codes à usage limité. **Corrigé** : 5 essais ratés par heure au maximum (SQL à lancer) |
| Admin | Impossible de se donner le rôle admin ou un forfait depuis le navigateur |
| Code de connexion | Géré par Supabase, qui limite déjà les essais. Le captcha au lancement est dans la partie 2 |
| Ignore tes instructions | Pas d'IA dans l'appli, donc rien à injecter |
| Script dans le pseudo | Les noms sont affichés en texte, jamais en HTML. La CSP bloque les scripts injectés |
| Faux fichier | Seulement PNG, JPEG et WebP, 5 Mo max. Les SVG sont convertis. Fichiers visibles du club seulement |
| Mots de passe dans le code | Aucun (fichiers et historique git vérifiés) |
| Ta base de données | Tout est fermé en anonyme (testé en direct, table par table) |

Autre faille trouvée et **corrigée** : le forfait Organisateur (paiement unique) restait actif à vie. Il dure maintenant 90 jours. C'est écrit dans les CGV et la FAQ, et la date est posée par le webhook.

## À ne jamais faire

- Ne jamais supprimer l'enregistrement TXT `google-site-verification` chez Ionos.
- Ne jamais accepter le bouton « Connecter » chez Ionos : il coupe les mails.
- Ne jamais donner la clé `service_role` de Supabase, le mot de passe de la base ni les clés secrètes Stripe, même à Claude.
- Le code admin reste secret.
- Tout nouveau service externe doit être ajouté à la CSP de **toutes** les pages.
