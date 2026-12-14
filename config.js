// Sécurité : l'appli ne s'affiche jamais à l'intérieur d'un autre site (protection contre le « clickjacking »)
if (window.top !== window.self) { try { window.top.location.replace(window.location.href); } catch { document.documentElement.style.display = 'none'; } }

// KitClub — réglages communs à toutes les pages.
// Liens de paiement, codes et offres.

const KITCLUB = {
  // Paiement : colle ici tes liens de paiement Stripe (Stripe › Liens de paiement).
  // Dans chaque lien, règle « Après le paiement » sur une redirection vers :
  //   https://kitclub.fr/tableau-de-bord.html?paiement=1
  // Le forfait est activé par le webhook Stripe (côté serveur), pas par cette adresse.
  // Un lien par forfait et par formule :
  //   _mois   = mensuel sans engagement
  //   _engage = mensuel avec engagement de 12 mois (dans Stripe : abonnement mensuel,
  //             métadonnées plan = club ou pro, et engagement = 12)
  //   _an     = annuel payé d'avance
  stripe: {
    club_mois: 'https://buy.stripe.com/14A6oGeoT7mQ3nb9UTfUQ03',
    club_engage: 'https://buy.stripe.com/00wcN4bcHdLe0aZ3wvfUQ06',
    club_an: 'https://buy.stripe.com/6oUcN46Wr7mQbTH2srfUQ05',
    pro_mois: 'https://buy.stripe.com/28E4gyfsX5eIbTH8QPfUQ01',
    pro_engage: 'https://buy.stripe.com/eVqcN4dkPfTm8Hv3wvfUQ04',
    pro_an: 'https://buy.stripe.com/9B69AS80vcHa9Lz4AzfUQ02',
    organisateur: 'https://buy.stripe.com/7sYeVc1C7az22j71onfUQ00',
  },

  // Les trois formules des forfaits Club et Club Pro
  formules: {
    mois: { nom: 'Sans engagement', court: 'Sans engagement' },
    engage: { nom: 'Engagement 12 mois', court: '12 mois' },
    an: { nom: 'Annuel', court: 'Annuel' },
  },

  // Les codes club (administrateur) sont vérifiés par la base Supabase :
  // ils ne sont plus écrits ici. Pour en ajouter, voir SUPABASE.md.

  // Visuels offerts avec le forfait Découverte
  freeLimit: 3,

  // Les offres, telles qu'affichées dans l'application
  offres: {
    decouverte: { nom: 'Découverte', prix: '0 €', detail: '3 visuels offerts, une seule fois', illimite: false, desc: 'Pour essayer, sans carte bancaire.',
      liste: ['3 visuels offerts', 'Petit filigrane KitClub', 'Tous les types de visuels', '1 utilisateur'] },
    club: { nom: 'Club', desc: 'Tout ce qu’il faut pour la saison.', prix: '49 €', detail: 'par mois avec engagement 12 mois · 59 € sans engagement · 490 € par an', illimite: true,
      tarifs: { mois: 59, engage: 49, an: 490 },
      liste: ['Visuels illimités, sans filigrane', 'Tous les modèles et formats', 'Effectif et import des résultats', 'Organisation de vos courses : engagés, dossards, résultats', '3 utilisateurs'] },
    pro: { nom: 'Club Pro', desc: 'Pour les clubs qui publient beaucoup.', prix: '79 €', detail: 'par mois avec engagement 12 mois · 99 € sans engagement · 790 € par an', illimite: true,
      tarifs: { mois: 99, engage: 79, an: 790 },
      liste: ['Tout le forfait Club', '10 utilisateurs', 'Aide prioritaire : réponse sous 24 h en semaine'] },
    organisateur: { nom: 'Organisateur', desc: 'Toute la com de ton épreuve, sans abonnement.', prix: '179 €', detail: 'par course', illimite: true,
      liste: ['Engagés, dossards et émargement', 'Résultats de chaque départ et page de la course', 'Affiche, engagés, podiums, partenaires', 'Actif jusqu’à 30 jours après la course (90 jours minimum)'] },
    admin: { nom: 'Administrateur', desc: 'Accès complet à KitClub.', prix: '0 €', detail: 'accès complet', illimite: true,
      liste: ['Tout illimité', 'Tous les modèles et formats', 'Sans filigrane', 'Accès à toutes les fonctions'] },
  },
};

// Quel forfait active chaque lien de paiement
KITCLUB.paiements = {
  club_mois: 'club', club_engage: 'club', club_an: 'club',
  pro_mois: 'pro', pro_engage: 'pro', pro_an: 'pro',
  organisateur: 'organisateur',
};
