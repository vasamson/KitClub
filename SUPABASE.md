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

## Paiements Stripe (en production depuis le 8 décembre 2026)

- **Webhook** `supabase/functions/stripe-webhook` : active les forfaits et remplit le journal des paiements (`billing_events`). Événements : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.
- **Chiffres en direct** `supabase/functions/stripe-stats` : lue par Pilotage (solde, virements, abonnements actifs, retards, litiges). Lecture seule, répond uniquement aux comptes de `site_owners`. Déploiement : Edge Functions › Deploy a new function › Via Editor, nom `stripe-stats`, coller le fichier, garder « Verify JWT » activé.
- **Secrets** (Edge Functions › Secrets) : `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`. Tu les colles toi-même, sans jamais les envoyer à personne.
- Liens de paiement dans `config.js`. Si une page charge un script Stripe, ajouter ses adresses à la `Content-Security-Policy` de toutes les pages.

**Ne communique jamais** la clé `service_role` ni le mot de passe de la base : elles donnent accès à tout.
