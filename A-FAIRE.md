# KitClub · ce qu'il reste à faire

Mis à jour le vendredi 18 décembre 2026 (matin).
Ouverture publique le **1er janvier 2027**. Stripe est prêt en production.

---

## En bref (soir du 14/12)
- [x] Nouveau logo reçu et en ligne sur le site (15/12)
- [x] Nouveau logo : Stripe et mails Supabase (15/12 au soir)
- [x] Droits du logo (signés le 15/12)
- [x] Réponse mairie (adresse) : reçue le 15/12
- [ ] **INPI : la correction du 15/12 (Y00311064034) a été REJETÉE le 17/12** (un changement d'adresse ne passe pas par une « correction »). **Nouvelle formalité de MODIFICATION signée le 18/12** (changement administratif d'adresse suite à une décision de la mairie, hors transfert, date d'effet 15/12/2026, pièces : pièce d'identité + mail de la mairie). Reste à attendre la validation du greffe de Brest (voir section 1)
- [ ] Recharger l'Effectif (U17)
- [x] Paiement test Stripe (16/12, mode test) : Club 59 € et résiliation, engagement 12 mois (résiliation bien repoussée à la fin), Organisateur 179 €, suppression de compte. Fonction, clés et compte de test supprimés ensuite.
- [x] Guides visibles Google (15/12)
- [ ] Posts Instagram : 5 publiés (bannière, Bienvenue, Voici notre logo), « Tout ton club » (16/12), reste J-15 (jeu. 17), carrousel du bouton lecture, puis J-7, J-1 et « C'est ouvert »
- [x] Pages connexion, rejoindre et vérification refaites en deux colonnes (15/12)
- [ ] Mail d'ouverture (Brevo)
- [ ] Supabase Pro (fin décembre)
- [ ] Ouverture le 1er janvier

## 1. 🔴 Urgent (décembre)

**Logo**
- [x] Nouveau logo reçu le 15/12 (dossier `Graphisme/`) et en ligne sur le site, les icônes et l'image de partage. Visuels Instagram, vidéo et Figma refaits.
- [x] Photo de profil **Instagram** changée (15/12).

Où il faut encore mettre le nouveau logo :
- [x] **Stripe** › Paramètres › Image de marque : icône K, logo bleu sans fond, couleur de la marque `#F5F5F7` (fond de la page de paiement) et couleur d'accentuation `#2443CB` (boutons), faits le 15/12 au soir. Attention : chez Stripe, « marque » = fond, « accentuation » = boutons.
- [x] **Mails Supabase** : les 4 modèles recollés le 15/12 au soir (confirmation, lien de connexion, changement d'adresse, mot de passe), avec leurs objets. Dossier `logos/` supprimé.
  - [x] **Mails de notification Supabase** (anglais vus le 15/12 : « Your password was changed ») : modèles français collés le 15/12 au soir. Modèles : `supabase/emails/mot-de-passe-modifie.html` dans « Password changed » et `supabase/emails/email-modifie.html` dans « Email address changed » (Authentication › Emails › Notifications).
  - [x] Test avec un vrai mail (« Mot de passe oublié ? ») le 15/12 à 21 h 36 : logo, titre et bouton bleu s'affichent bien. L'aperçu de Supabase, lui, n'affichait pas le logo : sans importance.
- [x] **Instagram** : image du milieu de la bannière republiée avec le nouveau logo (15/12).

Droits :
- [x] **Cession de droits d'auteur** signée par le graphiste, à titre gratuit (15/12).
- [x] Version signée gardée par Valentin dans son dossier perso.
- [x] **Fichiers sources** du logo reçus (gardés par Valentin).
- [ ] **Ne pas déposer l'INPI avec l'ancien logo.**

**Adresse de l'entreprise**
- L'adresse officielle est **248 Kergloff Vihan, 29270 Kergloff** (site, devis et factures justes).
- [x] Mail envoyé à la mairie le 14/12 : quelle adresse est officielle, Kergloff Vihan ou Lankleuzen (la Base Adresse Nationale n'a que Lankleuzen, en double).
- [x] Réponse de la mairie reçue le 15/12 : l'adresse officielle est bien 248 Kergloff Vihan, elle fait corriger la Base Adresse Nationale.
- [ ] **Corriger l'adresse au registre INPI** (Lankleuzen → Kergloff Vihan). La « correction » du 15/12 a été **rejetée le 17/12** par l'INPI (Y00311064034) : seules les corrections prouvées par un extrait Sirene/Kbis/RBE passent, un changement d'adresse doit être une « modification ». **Modification signée le 18/12 vers 10 h 35** : « changement administratif de l'adresse suite à une décision de la mairie (hors transfert) », établissement 133 725 812 00019 (SIRET inchangé), date d'effet 15/12/2026, pièces jointes : pièce d'identité + PDF du mail de la mairie du 15/12 (type « justificatif du libellé de l'adresse »). Il reste :
  - [x] Modification saisie et signée avec FranceConnect+ (18/12).
  - [ ] Attendre la validation du greffe de Brest (« Formalité validée » dans « État d'avancement des formalités »). Surveiller les mails (y compris indésirables) : un rejet ou une demande de régularisation peut arriver.
  - [ ] Supprimer l'ancien brouillon de modification (il y en a 2 dans « vos brouillons »).
  - [ ] Vérifier ensuite sur annuaire-entreprises.data.gouv.fr/entreprise/133725812 que l'adresse affiche Kergloff Vihan.
  - Ne pas payer de certificat : la correction est gratuite. Ne pas déposer la marque avant que la correction soit validée.

**Aides et statut**
- [x] Inscrit à France Travail le 10 décembre 2026 (motif : rupture anticipée du contrat d'apprentissage d'un commun accord, projet : trouver un emploi).
- [x] Adresse e-mail France Travail validée le 10 décembre.
- [x] **Attestation employeur Italvet** et **certificat de travail** (01/09/2025 au 27/11/2026) envoyés à France Travail le 11 décembre (Mes échanges et documents › Informer d'un événement › Reprise ou perte d'emploi). Suivi : « Transmettre et suivre un document ».
- [ ] Au rendez-vous : parler de KitClub (micro-entreprise, début le 1er janvier) et choisir entre ARE mensuelle et ARCE **avant** de faire la demande d'ACRE.
- [ ] Chaque mois : s'actualiser, et déclarer tout contrat signé ou chiffre d'affaires KitClub.
- [ ] **ACRE** : vérifier sur urssaf.fr si on y a droit et faire la demande avant le **21 janvier 2027** environ.

**Études et alternance (contrat terminé le 27 novembre)**
- [ ] Date limite pour trouver une nouvelle alternance : **vers le 27 février 2027**. Sinon, stage pour valider le diplôme.
- [ ] Demander à l'école si, avec le statut étudiant-entrepreneur, le stage peut être **remplacé par le travail sur KitClub**.
- [ ] Si une alternance reprend : vérifier dans le contrat l'absence de clause d'exclusivité ou de non-concurrence, et prévenir l'employeur pour Pépite.

## 2. 🟠 Avant l'ouverture

**Semaine du 21/12 : commercial et marketing (décidé le 15/12)**
- [ ] **GitHub en privé** (à partir du 19/12 après 14 h) : pack étudiant approuvé le 16/12. Vérifier que **Pro** est actif (Settings › Billing), puis dépôt KitClub › Settings › General › Change visibility › Make private, et vérifier que kitclub.fr répond. **Pas avant Pro, sinon le site tombe.**
- [ ] **Avant août 2027** (fin du Pro étudiant) : payer GitHub Pro (~4 $/mois) ou héberger ailleurs (Cloudflare Pages, gratuit), sinon le site s'arrête.
- [ ] Regarder le nombre d'inscrits sur la **liste d'attente** (table `waitlist` dans Supabase) : c'est l'indicateur principal avant l'ouverture.
- [ ] Faire une liste de **clubs cyclistes que tu connais** à contacter à la main (3 ou 4 premiers clubs avant ou le jour de l'ouverture), avec un message court à leur envoyer.
- [ ] Remplacer les **photos d'exemple** (voir plus bas) : photos de club amateur, pas de maillots pros.
- [ ] Plan de publication des deux dernières semaines : J-7, J-1 et « C'est ouvert » à écrire.
- [ ] Revoir le prix et le contenu de Club Pro (jugé peu défendable par le jury).

**Stripe**
- [x] Paramètres › Factures (10 décembre) : préfixe KITCLUB, mémo, bas de page avec Valentin Samson EI, SIRET, « TVA non applicable, article 293 B du CGI » et pénalités de retard.
- [x] Portail client configuré (10 décembre) : résiliation en fin de période, pas de changement d'offre ni de pause. Ouvert depuis KitClub par la fonction `stripe-portal`.
- [x] Page **Mon compte** en ligne (prénom, e-mail, mot de passe, suppression) et bouton « Gérer mon paiement et mes factures ». Prénom et mot de passe testés le 10 décembre.
- [x] Tester le changement d'adresse e-mail dans Mon compte. Clos le 16/12 à ta demande : le seul essai n’a pas abouti, cause inconnue.
- [x] Factures : mémo « Facture réglée par carte bancaire à la commande… » et lien « Payer en ligne » désactivé (10 décembre). Le PDF d'une facture reste figé à « à régler » : la preuve de paiement est le **reçu**, disponible dans le portail.
- [x] Nouveau parcours d'inscription testé le 10 décembre : page « Adresse e-mail vérifiée » sans connexion, puis passage au paiement.
- [x] **Test de paiement réel** fait le 10 décembre : paiement de 59 €, forfait activé, portail, résiliation en fin de période, annulation, remboursement, suppression du compte. Base propre (aucun membre ni fichier orphelin).
- [x] **Factures au nom de l'association** (vérifié le 11 décembre, déjà réglé sur les 7 liens : nom d'entreprise facultatif, adresse de facturation) : dans chacun des 7 liens de paiement (Stripe › Liens de paiement › Modifier), cocher « Collecter l'adresse de facturation » et « Autoriser les achats en tant qu'entreprise » (nom et n° fiscal). La facture portera alors le nom du club.
- [x] SQL `supabase/maj-2026-12-10-suppressions.sql` lancé le 10 décembre (seul l'admin supprime coureurs et photos).
- [x] Tester : « Télécharger les données du club » (Mon compte), « Les 3 formats d'un coup » et « Partager » sur téléphone dans l'éditeur, le récapitulatif avant paiement, la date de course dans un visuel de victoire. Validé le 16/12 (export testé ; « Partager » sur téléphone clos à ta demande, sans essai).
- [x] Tester l'engagement 12 mois : résilier pendant l'engagement, la fin doit tomber à la date d'engagement. Fait le 16/12 en mode test.
- [x] Redirect URLs Supabase : `https://kitclub.fr/**` déjà présent (vérifié le 10 décembre).
- [ ] Ménage : le produit Club a des prix 49 € et 490 € en double. **Ne rien archiver** sans vérifier quel prix sert à quel lien.
- [x] Redéployer la fonction `stripe-webhook` (sécurité double paiement du 10/12).
- [x] Stripe › Paramètres › Billing › Récupération des revenus : après les relances, **résilier l'abonnement** (sinon un club qui ne paie plus garde son forfait).
- [x] Stripe › Paramètres › Billing › E-mails clients : activer les mails « paiement échoué », « carte bientôt expirée » et le **rappel avant renouvellement** des abonnements annuels et engagés (obligatoire : les associations sont protégées comme les particuliers pour la reconduction).

**Nouvelles pages d'accès (15/12)**
- [x] Connexion, « Rejoins ton club » et vérification de l'e-mail refaites en deux colonnes (panneau bleu et blanc, logo, grand pictogramme penché), vérifiées en image sur ordinateur.
- [x] Tester une **vraie connexion**, « mot de passe oublié », et le nouveau mot de passe depuis le lien reçu. Fait le 16/12.
- [x] Regarder les trois pages sur **téléphone** (contrôlées seulement à 500 px de large). Clos le 16/12 à ta demande (vu à 500 px, pas sur un vrai téléphone).
- [x] Tester « Rejoins ton club » avec une vraie invitation, puis la page « Adresse e-mail vérifiée » (réussie et lien expiré). Clos le 16/12 (invitation testée ; page « e-mail vérifiée » non retestée).

**Supabase et site**
- [x] Lancé le 10 décembre : `supabase/maj-2026-12-10-equipe.sql` dans Supabase › SQL Editor (rôle admin transmissible, un bénévole ne supprime que ses visuels).
- [x] Lancé le 10 décembre : `supabase/maj-2026-12-10-jury2.sql` (auteur des visuels verrouillé, nom de coureur obligatoire, rejoindre un club quand on a déjà un compte Découverte).
- [x] Lancé le 11 décembre : `supabase/maj-2026-12-11-infos-club.sql` (Réseaux et infos du club : discipline, ville, Instagram, Facebook, site web). 
- [x] Lancé le 11 décembre : `supabase/maj-2026-12-12-organisateur.sql` (espace Organisateur : épreuves, engagés, résultats, page publique de la course). 
- [x] Tester : un compte Découverte invité par un autre club voit le bandeau « … t'invite » et peut le rejoindre. Clos le 16/12 à ta demande, sans essai.
- [x] Tester une invitation de bout en bout : Équipe › inviter une 2e adresse › « Envoyer l'invitation » › page Rejoindre › connexion › arrivée dans le club. Fait le 16/12 (vue bénévole vérifiée aussi ; compte de test ventes@kitclub.fr supprimé ensuite).
- [ ] Club Pro : fonctions retirées de l'offre (vidéos, publication directe) à remettre quand elles existeront.
- [x] Tribunal 3e passage (11/12 au soir) : **77/100** (Léa 75, Gérard 79, Nathalie 78, Julien 75, Sofia 81, Mathis 74). Tous achèteraient.
- [x] **Corrections du tribunal faites le 14/12** : suppression des engagés limitée au forfait actif, places vérifiées par le serveur à l'invitation, message « club complet », enregistrement d'une épreuve champ par champ ; « Satisfait ou remboursé 14 jours » près des prix et au paiement ; durée Organisateur identique partout (30 jours après la course, 90 jours minimum) ; page de course (onglets au clavier, focus visible, abandons seuls affichés, partage avec le nom de la course) ; textes 11 px agrandis, petits boutons 36 px, focus plus visible, « Séries » devient « Campagnes » ; page **devis.html** pour les trésoriers ; engagés et résultats de Mon épreuve envoyés à l'éditeur, un visuel par départ (10 résultats ou 20 engagés par diapo).
- [x] SQL `maj-2026-12-14-tribunal.sql` lancé le 14/12.
- [x] SQL `supabase/maj-2026-12-14-mineurs.sql` lancé le 14/12 (colonnes vérifiées) : l'accord des parents pour la photo d'un coureur mineur est gardé en ligne (date et membre qui a confirmé).
- [x] **Facture Organisateur** (16/12) : « Créer une facture au format PDF » activé sur le lien réel (0,4 % par facture). Le pied de page par défaut du compte (SIRET, mention 293 B) est bien réglé ; un coup d’œil à la première facture reste utile.
- [ ] **Photos d'exemple** : `action.jpg`, `peloton.jpg` et `race.jpg` (assets/demo, licence Pexels) montrent des équipes pros (Tudor, UAE, BORA…) et ne font que 1100×734. Les remplacer par des photos de course amateur, verticales, au moins 1080×1350, dont on a les droits (photos à soi ou d'un photographe qui donne son accord écrit), puis régénérer les 11 exemples (cohérence « Open 2 », vide de bilan-saison-club.jpg).
- [x] Format carré (1:1) ajouté aux 15 modèles, et légende avec hashtags proposée à l'étape Format de l'éditeur (14/12).
- [x] (14/12) Redéployé `stripe-webhook` et `stripe-portal` (Edge Functions › coller le fichier › Deploy) : un paiement unique avec facture n'est plus compté deux fois, et sa facture s'appelle « Forfait Organisateur ».
- [ ] Plus tard (Julien) : partenaires propres à l'épreuve, aperçu de partage avec le nom de la course (demanderait une petite fonction serveur).
- [x] Pilotage : vérifier que `is_site_owner` est lancé, et ouvrir Pilotage une fois sur l'ordi et une fois sur le téléphone. Validé le 16/12 (ouvert sur ordi et en largeur étroite).
- [x] Le bleu du site passe au bleu du nouveau logo (#2443CB), comme dans la charte.
- [ ] Créer soi-même 2 ou 3 visuels de A à Z avec un vrai résultat du club, pour voir ce qui coince à l'usage.
- [x] **Captcha anti-robots (Cloudflare Turnstile)** en place le 14/12 : connexion, inscription, invitation, mot de passe oublié (vérifié par Supabase) et liste d'attente (fonction join-waitlist, SQL lancé). Domaines autorisés dans le widget : kitclub.fr et www.kitclub.fr. Si un jour le site change de domaine, l'ajouter dans Cloudflare › Turnstile, sinon plus personne ne peut se connecter (code 110200).

**Retours du jury (10 décembre) encore à faire**
Gros chantiers (déjà notés plus haut : visuels d'exemple, mode Organisateur) :
- [ ] **Visuels d'exemple** (Léa, Nathalie, Mathis) : vraies photos de club amateur nettes et autorisées, plus de maillots pros, au moins un exemple détouré avec le texte derrière le coureur, un carrousel en vitrine, mises en page variées. Corriger le vide entre le chiffre et « VICTOIRES » sur `bilan-saison-club.jpg`, et l'incohérence « Open 2 » avec des coureurs Élite et Junior.
- [ ] **Mode Organisateur** (Julien, 64/100, n'achète pas) : import d'un fichier CSV ou d'un classement complet, un visuel de résultats par catégorie (top 10, toutes équipes), liste des engagés importable en volume (200 coureurs) sans passer par l'effectif, affiche avec horaires, parcours et QR d'inscription, format carré et affiche à imprimer (A4/A3). Le 14/12 : textes alignés sur l'existant (résultats « de chaque départ », un visuel par départ, 20 engagés et 10 classés par image, import CSV et collage déjà là).
- [ ] **« Je suis Valentin »** (Gérard) : un visage, un nom, une ville et deux lignes « qui je suis » sur l'accueil, à côté du téléphone. Mis de côté pour le moment.

Plus petits :
- [x] Proposer une légende et des hashtags avec chaque visuel (Léa). Fait le 14/12 (étape Format de l'éditeur).
- [x] Le 14/12 : formats expliqués dans l'éditeur (Fil Instagram, Plein écran 24 h…), « top 10 » devenu « dans les 10 premiers », « Séries » devenu « Kits de campagne », Pilotage n'est visible que du patron. Point de départ : moins de jargon pour les non-initiés : « post », « story », « top 10 », « Séries », « Pilotage » (Gérard). Il trouve aussi le menu du tableau de bord trop chargé.
- [x] (11 déc., réponse sous 24 h en semaine) Club Pro : chiffrer l'« aide prioritaire » (par exemple réponse sous 24 h), sinon difficile à défendre en AG (Nathalie, marché).
- [x] (11 déc.) Rappeler l'accord des parents au moment d'ajouter un coureur mineur ou sa photo, pas seulement dans la page confidentialité (Nathalie).
- [x] (11 déc.) Tableau de bord hors connexion : réessayer l'enregistrement de l'effectif et prévenir avant de quitter la page (Mathis).
- [x] (11 déc.) Ne plus mettre l'adresse e-mail en clair dans le lien d'invitation `rejoindre.html?email=…` (Mathis).
- [x] (11 déc.) Textes alternatifs des guides et scripts de l'accueil en différé (Sofia).
- [ ] Images d'exemple en WebP (Sofia) : à faire avec les nouveaux visuels d'exemple.
- [ ] Plus tard (marché) : planification ou publication directe sur Instagram et Facebook, visuels animés pour les Reels, récupération automatique des résultats depuis les sites de classement.

**Sécurité des comptes (à faire soi-même)**
- [x] Double authentification sur GitHub, Supabase et Ionos (faite le 11 décembre).
- [x] Supabase : mot de passe d’au moins 8 caractères, avec des lettres et des chiffres (+ Secure password change, mails « mot de passe / e-mail changé »).
- [x] GitHub Pages : « Enforce HTTPS » coché (vérifié le 10/12).
- [ ] Facultatif : DMARC en « quarantine » et un enregistrement CAA chez Ionos.

**Supabase**
- [ ] Passer Supabase en **Pro** (environ 25 $ par mois) juste avant l'ouverture : Settings › Billing. Même projet, mêmes clés, rien à changer dans le site. Surtout pour la **sauvegarde quotidienne** (aucune en gratuit) et pour que le projet ne soit plus mis en pause. Garder le plafond de dépenses activé. Si un jour on prend un serveur plus puissant, le faire le soir : redémarrage d'une à deux minutes.

**Communication**
- [ ] Instagram @kitclub.fr (règles dans `communication/instagram/strategie-instagram.md`, posts rangés par mois dans `communication/posts-publies/`) :
  - [x] Publiés : bannière (3 images), Bienvenue (14/12), image du milieu au nouveau logo et « Voici notre logo » (15/12).
  - [ ] **Jeudi 17/12** : compte à rebours J-15 (`da/compte-j15.jpg`, légende prête).
  - [x] « Tout ton club dans une seule app » publié le 16/12.
  - [ ] **Semaine suivante** : carrousel du bouton lecture caché dans le logo (`da/logo-1.jpg` à `logo-4.jpg`).
  - [ ] Puis J-7, J-1 et « C'est ouvert » (à écrire). Le post « Ouverture » (`da/ouverture.jpg`) ne doit **pas** être publié : photo de coureurs pros reconnaissables, à refaire avec une autre photo.
  - [ ] Après chaque publication : passer la ligne en « Publié » dans `communication/posts-publies/LISEZ-MOI.md`.
- [ ] Créer la page Facebook.
- [ ] Préparer la campagne Brevo pour le mail d'ouverture (modèle dans `communication/email-ouverture.html`).

## 3. 🟢 Le jour J (1er janvier 2027)

- [ ] **Tribunal 4e passage (14/12) : 78/100** (Léa 76, Gérard 79, Nathalie 79, Julien 76, Sofia 82, Mathis 78). Reste ouvert :
  - [x] `supabase/maj-2026-12-14-droits.sql` lancé : déclencheur `clubs_admin_only` présent (vérifié le 14/12). Identité du club réservée à l'admin côté serveur.
  - [ ] À trancher : Club Pro peu défendable (300 € de plus pour 7 places) (Nathalie). Engagement 12 mois gardé tel quel.
  - [ ] Visuels d'exemple : photos pros et floues, « Open 2 » incohérent, gabarits trop semblables (Léa, Nathalie, Mathis). Attend les nouvelles photos.
  - [x] Fait le 14/12 : 20 images réparties entre tous les départs + message si ça coupe ; zip au-delà de 4 images ; rappel de l'adresse sur Rejoindre ; invitation la plus récente prise en premier ; boutons plus grands au toucher ; contour clavier visible en contraste élevé ; annuel « arrêt possible avant renouvellement » ; identité du club réservée à l'admin.
  - [x] Fait le 14/12 (soir) (« Post » et « Story » gardés : ce sont les vrais noms) : petits textes gris à 13 px et plus foncés sur téléphone ; image JPG de secours si la vitrine de l'accueil ne se dessine pas ; résultats Organisateur importables en fichier CSV (colonnes Place, Nom, Prénom, Club reconnues). Polices : déjà en WOFF2 hébergées sur le site, découpées par alphabet, seules celles affichées sont téléchargées : rien à gagner de plus sans changer le style.
- Décision du 14/12 : **plus de nouvelles idées avant l'ouverture**, on finit et on nettoie l'existant. Après l'ouverture : préparer le code pour d'autres sports, puis course à pied et trail vers février-mars (une fois 10 clubs payants).
- [ ] Idée (14/12, à décider) : ouvrir avant le 1er janvier pour Google. Étape 1 : rendre les 4 guides indexables, boutons vers la liste d'attente. Étape 2, maintenant que le nouveau logo est en place : vraie page d'accueil et comptes Découverte ouverts, paiement bloqué jusqu'au 1er janvier (début de la micro-entreprise), Supabase en Pro.
- [ ] Déposer la marque **KitClub à l'INPI** juste avant, avec le nouveau logo : classes 09, 35 et 42, ou seulement la 42 (190 €) si le budget est serré.
- [ ] Remplacer le teaser `index.html` par `apercu.html` (renommer apercu.html en index.html), enlever sa ligne robots noindex (la balise canonical est déjà en place).
- [ ] **Le jour J : remettre les boutons des 4 guides vers `inscription.html`** (ils mènent à la liste d'attente `index.html#join`, qui disparaît avec le teaser) et les textes « Créer le compte du club ». Version d'avant : commit 81f82e3.
- [x] (15/12) Noindex enlevé des 4 pages guides, ajoutées à `sitemap.xml`, nouveau design :
  - communication-club-cycliste ;
  - visuel-podium-cyclisme ;
  - resultats-course-velo-instagram ;
  - affiche-course-cycliste.
- [x] (15/12) Sitemap renvoyé dans Search Console : Google y lit maintenant 8 pages (4 de plus).
- [ ] Facultatif : demander l'indexation des 4 guides un par un (Inspection de l'URL › Demander une indexation), pour aller plus vite. Laissé de côté le 15/12.
- [ ] Search Console, le jour J : soumettre à nouveau `https://kitclub.fr/sitemap.xml` et demander l'indexation de la page d'accueil.
- [ ] Mail d'ouverture à la liste d'attente :
  - exporter la table `waitlist` en CSV depuis Supabase ;
  - l'importer dans Brevo et envoyer la campagne ;
  - puis **supprimer les lignes de la waitlist**, comme promis dans la politique de confidentialité.

## 4. Après l'ouverture

**Au premier vrai paiement**
- [ ] Stripe › Webhooks › KitClub Supabase › Événements envoyés : chaque ligne doit être **200 OK**. Si erreur : capture à Claude (Stripe réessaie pendant 3 jours).
- [ ] Vérifier que la date d'échéance et les frais Stripe sont bien remplis.

**Dès les premiers clubs payants**
- [ ] **Passer Supabase en Pro (25 $/mois)** : sauvegardes quotidiennes, pas de mise en pause, 100 Go pour les photos (voir le rapport du 9 décembre).
- [x] Compte bancaire pro ouvert le 11 décembre (RIB dédié KitClub).
- [x] RIB pro mis dans **Stripe** le 14 décembre (Paramètres › Comptes bancaires et virements). Si Stripe demande une vérification, la faire : les virements du lundi passent alors sur le nouveau compte.
- [ ] Mettre le RIB pro pour le **prélèvement URSSAF** des cotisations (autoentrepreneur.urssaf.fr › Mon compte › Coordonnées bancaires), avant la première déclaration.
- [ ] Payer les frais KitClub (Ionos, Supabase Pro, graphiste) avec la carte pro.
- [ ] Garder le RIB perso pour **France Travail** (les allocations sont personnelles, pas à changer).

**Pépite Bretagne**
- [x] Candidature envoyée sur la plateforme SNEE le 10 décembre 2026 (dossier, CV Pépite, certificat de scolarité, avis SIRENE). Pas de mail à envoyer en plus.
- [ ] Préparer l'oral devant le comité (Claude peut aider à préparer le pitch).
- [ ] Une fois le statut obtenu : regarder le Prix Pépite (l'édition 2026 fermait le 12 juin) et le D2E.

**Si besoin**
- [x] Adresse officielle (avis SIRENE) : 248 Kergloff Vihan, 29270 Kergloff. Reportée dans les mentions légales et dans Stripe le 10 décembre.

---

## Déjà fait

**Entreprise** : immatriculée le 7 décembre (RCS Brest 133 725 812, SIRET 133 725 812 00019), début d'activité le 1er janvier 2027. Mentions légales et conditions remplies.

**Stripe (8 et 9 décembre)**
- Paiement test réussi de bout en bout (inscription, validation du mail, paiement, forfait activé, paiement noté dans Pilotage), données de test supprimées ensuite.
- Compte en production : EI, catégorie « Logiciels en tant que service », libellé bancaire `KITCLUB.FR`, virements chaque lundi, Radar Lite, pas de Stripe Tax ni de Climate.
- 3 produits et 7 liens réels dans `config.js` (pages d'inscription cachées et en noindex jusqu'au 1er janvier), case « J'accepte les conditions » activée.
- Webhook de production « KitClub Supabase » (7 événements), compatible avec l'API 2026-11-18. Clés `STRIPE_WEBHOOK_SECRET` et `STRIPE_SECRET_KEY` dans Supabase (clé limitée, elle ne peut pas sortir d'argent).
- Fonction `stripe-stats` déployée : carte « Stripe en direct » dans Pilotage.
- Fin d'engagement automatique : colonne `engagement_end`, remplie par le webhook, affichée sur la page Abonnement, résiliation repoussée à la date de fin.

**Site et sécurité (7 décembre)**
- SQL de l'audit et du renforcement lancés : 5 essais ratés par heure sur les codes, forfait Organisateur limité à 90 jours.
- Tour complet de kitclub.fr sur ordinateur et téléphone, page guide en 404 corrigée.
- Lecture des classements testée sur de vrais classements (DirectVelo, PDF de la fédération, presse, tableaux avec dossards).
- Protection anti-iframe sur toutes les pages publiques.
- Inscription : la page d'attente passe toute seule au paiement dès que l'e-mail est validé.

**Communication**
- Nouveau logo du graphiste en place sur le site (15/12).
- Bannière Instagram publiée (3 posts) et stratégie Instagram écrite.
- Posts publiés : Bienvenue (14/12), nouveau logo et « Voici notre logo » (15/12). Dossier `communication/posts-publies/` rangé par mois, avec toutes les légendes.
- Pages connexion, rejoindre et vérification refaites au nouveau design (15/12).
- Présentation « Modèle d'affaire » mise à jour sur Figma (nouvelle DA, vrais prix, 3 scénarios à 10, 60 et 100 clubs).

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
| Code promo ×100 | Codes à usage limité, 5 essais ratés par heure au maximum |
| Admin | Impossible de se donner le rôle admin ou un forfait depuis le navigateur |
| Code de connexion | Géré par Supabase, qui limite déjà les essais. Captcha prévu avant l'ouverture |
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
