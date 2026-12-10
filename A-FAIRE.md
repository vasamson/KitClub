# KitClub · ce qu'il reste à faire

Mis à jour le mardi 8 décembre 2026 au soir.
Ouverture publique prévue le **1er janvier 2027**. **Stripe est prêt en production** : on peut encaisser dès maintenant.

---

## 0. Où on en est (8 décembre au soir)

**Fait le 8 décembre**
- [x] Date de début d'activité vérifiée : **1er janvier 2027** (annuaire des entreprises). SIRET 133 725 812 00019 ajouté aux mentions légales et aux conditions.
- [x] Nouveau logo du graphiste partout (site, favicons, mails, Instagram, charte PDF), logo empilé dans les en-têtes.
- [x] **Stripe en mode test** : 3 produits, 7 liens de paiement, webhook déployé et branché.
- [x] **Paiement test réussi** de bout en bout : inscription, validation du mail, paiement, forfait Club activé (engagé jusqu'au 8 déc. 2027), paiement noté dans Pilotage. Comptes, club et journal de test supprimés ensuite.
- [x] Webhook rendu compatible avec la version d'API Stripe 2026-11-18 ; date d'échéance et frais Stripe désormais remplis dès le paiement.
- [x] Inscription : la page d'attente passe toute seule au paiement dès que l'e-mail est validé (même depuis le téléphone), avec un bouton qui se remplit en 10 s et vérifie. Une session restée sur un compte supprimé est désormais oubliée.
- [x] **Stripe en production** :
  - compte activé (EI, catégorie « Logiciels en tant que service », libellé bancaire `KITCLUB.FR`, virements automatiques chaque lundi, Radar Lite gratuit, pas de Stripe Tax ni de Climate) ;
  - produits, 7 liens et marque copiés depuis le test ; métadonnées `plan` / `engagement` vérifiées ;
  - destination webhook de production « KitClub Supabase » (7 événements) ;
  - clés de production dans Supabase : `STRIPE_WEBHOOK_SECRET` et `STRIPE_SECRET_KEY` (clé « accès complet sauf opérations sensibles », elle ne peut pas sortir d'argent) ;
  - **7 liens réels en ligne dans `config.js`** (les pages d'inscription restent cachées et en noindex jusqu'au 1er janvier) ;
  - URL des conditions et de la confidentialité dans les infos publiques, case « J'accepte les conditions » activée sur les 7 liens.

**🔴 Logo (9 décembre)**
- [ ] Le « Kit » du logo du graphiste reprend les tracés du logo de Kit.com : il prépare une **V2 originale**. À sa réception : vérification par Claude, puis remplacement partout (site, icônes, mails, charte, Instagram, vidéo).
- [ ] Demander au graphiste les fichiers sources et une **cession de droits d'auteur écrite**.
- [ ] **Ne pas déposer l'INPI avec l'ancien logo.**

**Études et alternance (contrat terminé le 27 novembre)**
- [ ] Date limite pour trouver une nouvelle alternance : **vers le 27 février 2027**. Sinon, stage pour valider le diplôme.
- [ ] Demander à l'école si, avec le statut étudiant-entrepreneur, le stage peut être **remplacé par le travail sur KitClub**.
- [ ] S'inscrire à France Travail et demander si on a droit au chômage (ARE). Si oui, choisir entre ARE mensuelle et ARCE (capital) **avant** de faire la demande d'ACRE.
- [ ] Si une alternance reprend : vérifier dans le contrat l'absence de clause d'exclusivité ou de non-concurrence, et prévenir l'employeur pour Pépite.

**Pépite Bretagne (statut étudiant-entrepreneur)**
- [ ] Envoyer le mail (avec la phrase sur la fin de l'alternance) à contact@pepitebretagne.fr pour connaître la date du prochain comité.
- [ ] Candidater sur la plateforme nationale SNEE en choisissant Pépite Bretagne : présentation du projet, motivation, CV (Claude peut préparer la présentation).
- [ ] Une fois le statut obtenu : regarder le Prix Pépite (l'édition 2026 fermait le 12 juin) et le D2E.

**À surveiller**
- [ ] **Premier vrai paiement** : Stripe › Webhooks › KitClub Supabase › Événements envoyés → chaque ligne doit être **200 OK**. Si erreur : capture à Claude (Stripe réessaie pendant 3 jours).
- [ ] Vérifier sur ce premier paiement que la date d'échéance et les frais Stripe sont bien remplis.

**À faire bientôt**
- [x] **Déployer la fonction `stripe-stats`** (fait le 9 décembre, la carte affiche « Production ») (Supabase › Edge Functions › Deploy a new function › Via Editor, nom `stripe-stats`, coller `supabase/functions/stripe-stats/index.ts`, « Verify JWT » activé). Elle affiche la carte « Stripe en direct » dans Pilotage.
- [ ] **Passer Supabase en Pro (25 $/mois)** dès les premiers clubs payants : sauvegardes quotidiennes, pas de mise en pause, 100 Go pour les photos (voir le rapport du 9 décembre).
- [ ] **ACRE** : vérifier sur urssaf.fr si on y a droit et faire la demande avant le **21 janvier 2027** environ.
- [ ] Stripe › Paramètres › Factures : nom « Valentin Samson EI », SIRET, et la mention « TVA non applicable, article 293 B du CGI » en pied de facture.
- [ ] Stripe › Portail client : résiliation **en fin de période** seulement.
- [ ] Tester l'engagement 12 mois : résilier pendant l'engagement, la fin doit tomber à la date d'engagement.
- [ ] Ouvrir un compte bancaire dédié à KitClub, puis changer l'IBAN dans Stripe (Paramètres › Virements). Obligatoire seulement au-delà de 10 000 € de CA deux années de suite, mais plus simple pour les comptes.
- [ ] Ménage dans Stripe : le produit Club a des prix 49 € et 490 € en double. **Ne rien archiver** sans vérifier quel prix sert à quel lien.
- [ ] Recoller les 4 modèles de mails (nouveau logo) dans Supabase › Authentication › Emails.
- [ ] Pilotage : vérifier que `is_site_owner` est lancé, et ouvrir Pilotage une fois sur l'ordi et une fois sur le téléphone.
- [ ] Décider si le bleu du site passe au bleu du nouveau logo (#2443CB).

**Décider la date d'ouverture**
- [ ] Si on ouvre avant le 1er janvier :
  - avancer la date de début d'activité (gratuit, formalites.entreprises.gouv.fr) **avant** le premier paiement ;
  - changer les textes « ouverture le 1er janvier » du site (Claude s'en occupe) ;
  - faire la bascule de la partie 6 et envoyer le mail à la liste d'attente.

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
  - Date de fin bien posée lors du paiement test du 8 décembre. **Reste à tester** : une résiliation pendant l'engagement.
- [ ] **Captcha anti-robots (Cloudflare Turnstile)** sur la liste d'attente et l'inscription. Il faudra ajouter son domaine à la CSP de **toutes** les pages.
- [x] Protection anti-iframe sur toutes les pages publiques (dans `protect.js`, testée le 7 décembre).

## 3. Entreprise immatriculée le 7 décembre (RCS Brest 133 725 812)

- [x] Mentions légales remplies le 7 décembre (nom, EI, adresse, RCS, TVA).
- [x] **Stripe** : compte, 7 liens et webhook en place, en test puis en production (8 décembre, détail en partie 0).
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
