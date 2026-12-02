# Brancher KitClub sur Supabase

Aujourd'hui, les comptes et les données des clubs sont gardés dans le navigateur. Résultat : un club qui change d'ordinateur perd tout, n'importe qui peut s'activer un forfait payant en tapant une adresse, et les codes testeur et admin sont lisibles dans `config.js`.

Supabase règle les trois problèmes : de vrais comptes, une base de données en ligne, un stockage pour les logos et les photos, et des règles de sécurité vérifiées côté serveur. C'est gratuit jusqu'à un usage confortable (largement de quoi lancer).

Le travail est déjà préparé dans le dossier `supabase/` :

- `schema.sql` : toute la base (tables, sécurité, stockage des photos).
- `functions/stripe-webhook/index.ts` : le programme qui active un forfait quand Stripe confirme un paiement.

## Ce que tu fais (environ 20 minutes)

### 1. Créer le projet Supabase
1. Crée un compte sur https://supabase.com. Idéalement, crée d'abord une organisation au nom de ta société mère, puis le projet dedans.
2. **New project**, nom : `kitclub`.
3. Région : **Europe (Paris ou Francfort)**. Les données des clubs restent en Europe, ce qui est plus simple pour le RGPD.
4. Choisis un mot de passe de base de données solide et garde-le dans ton gestionnaire de mots de passe.

### 2. Créer la base
1. Dans le projet, ouvre **SQL Editor › New query**.
2. Colle tout le contenu de `supabase/schema.sql` et clique sur **Run**.
3. Tout en bas du fichier, il y a deux lignes en commentaire pour les codes testeur et admin. Choisis de **nouveaux** codes (les anciens sont publics, ils étaient dans `config.js`) et lance ces deux lignes avec tes codes.

Le schéma n'a pas pu être testé avant (pas de base de données sur ton Mac). S'il affiche une erreur, copie-la-moi telle quelle et je corrige.

### 3. Régler la connexion
Dans **Authentication › URL Configuration** :
- **Site URL** : l'adresse du site une fois en ligne (en attendant : `http://127.0.0.1:5500` pour Live Server).
- **Redirect URLs** : ajoute la même adresse suivie de `/tableau-de-bord.html`.

Dans **Authentication › Providers › Email** : laisse **Confirm email** activé. Les clubs confirmeront leur adresse.

### 4. Me donner les deux clés publiques
Dans **Project Settings › API**, copie-moi :
- la **Project URL** (`https://xxxx.supabase.co`) ;
- la clé **anon public**.

Ces deux-là sont faites pour être dans le site, elles ne donnent accès qu'à ce que les règles de sécurité autorisent.

**Ne me donne jamais** la clé `service_role`, ni le mot de passe de la base : elles ouvrent tout.

## Ce que je fais ensuite
1. Brancher l'inscription et la connexion sur les vrais comptes, et « Mot de passe oublié » sur l'envoi d'e-mail.
2. Ranger le kit du club, l'effectif et les visuels dans la base, les logos et les photos dans le stockage en ligne.
3. Supprimer l'activation de forfait par l'adresse `?paiement=` et retirer les codes de `config.js`. Le code se vérifie côté serveur.
4. Faire fonctionner les invitations de bénévoles.

## Plus tard : les paiements Stripe
Quand tu ouvres les paiements :
1. Dans Stripe, crée un lien de paiement par forfait (Club mensuel, Club annuel, Club Pro, Organisateur). Dans chaque lien, ajoute une métadonnée `plan` = `club`, `pro` ou `organisateur`.
2. Colle les liens dans `config.js` (rubrique `stripe`). Je m'occupe d'y ajouter automatiquement l'identifiant du club.
3. On déploie ensemble le webhook (`supabase/functions/stripe-webhook`) et on le déclare dans Stripe (**Developers › Webhooks**), avec les événements `checkout.session.completed`, `customer.subscription.updated` et `customer.subscription.deleted`.
4. Dans Supabase › Edge Functions › Secrets, tu ajoutes `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`. Ce sont des clés secrètes : tu les colles toi-même, sans me les envoyer.
