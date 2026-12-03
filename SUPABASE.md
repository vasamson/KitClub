# KitClub et Supabase

Projet `KitClub`, région West EU (Irlande), plan Free.

## Ce qui est en place

- **Base de données** : tout est dans `supabase/schema.sql` (tables, règles de sécurité RLS, quotas, stockage des photos). C'est la référence complète : pour repartir de zéro, il suffit de le lancer dans SQL Editor.
- **Comptes** : inscription avec confirmation par e-mail, connexion, mot de passe oublié, changement d'adresse, suppression du compte.
- **E-mails** : envoyés par le SMTP Ionos (smtp.ionos.fr:465, contact@kitclub.fr), limite 50 par heure. Les modèles en français sont dans `supabase/emails/` et doivent être recollés dans Authentication › Emails après chaque modification. Si le mot de passe de la boîte mail change, le changer aussi dans Authentication › Emails › SMTP Settings.
- **Stockage** : dossier privé `club-media`, 5 Mo par fichier, PNG, JPEG et WebP seulement.
- **Sécurité** : le Security Advisor ne doit montrer que les avertissements attendus (fonctions réservées aux comptes connectés, protection des mots de passe divulgués qui demande le plan Pro).

## Ajouter un code administrateur ou testeur

Dans SQL Editor :

```sql
insert into public.access_codes (code, plan, max_uses) values ('NOUVEAU-CODE', 'admin', 1);
```

Les codes ne sont jamais écrits dans le site : ils sont vérifiés par la base.

## À faire : les paiements Stripe

1. Dans Stripe, crée un lien de paiement par forfait (Club mensuel, Club annuel, Club Pro, Organisateur). Dans chaque lien, ajoute une métadonnée `plan` = `club`, `pro` ou `organisateur`, et règle « Après le paiement » sur `https://kitclub.fr/tableau-de-bord.html?paiement=1`.
2. Colle les liens dans `config.js` (rubrique `stripe`).
3. Déploie le webhook `supabase/functions/stripe-webhook` et déclare-le dans Stripe (Developers › Webhooks) avec les événements `checkout.session.completed`, `customer.subscription.updated` et `customer.subscription.deleted`.
4. Dans Supabase › Edge Functions › Secrets, ajoute `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`. Ce sont des clés secrètes : tu les colles toi-même, sans jamais les envoyer à personne.
5. Si une page charge un script Stripe, ajoute ses adresses à la balise `Content-Security-Policy` de toutes les pages.

**Ne communique jamais** la clé `service_role` ni le mot de passe de la base : elles donnent accès à tout.
