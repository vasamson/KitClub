// KitClub — réglages communs à toutes les pages.
// C'est le seul fichier à remplir avant le lancement.

const PELOCOMM = {
  // Paiement : colle ici tes liens de paiement Stripe (Stripe › Liens de paiement).
  // Dans chaque lien, règle « Après le paiement » sur une redirection vers :
  //   https://TON-SITE/tableau-de-bord.html?paiement=club_mois   (puis club_an, pro, organisateur)
  stripe: {
    club_mois: '',
    club_an: '',
    pro: '',
    organisateur: '',
  },

  // Codes donnés aux clubs testeurs (forfait Club à 9 € par mois, à vie)
  testerCodes: ['PELOTEST27'],

  // Code administrateur : tout illimité, pour toi (à garder pour toi, à changer avant le lancement)
  adminCodes: ['PELO-ADMIN-2027'],

  // Visuels offerts avec le forfait Découverte
  freeLimit: 3,

  // Les offres, telles qu'affichées dans l'application
  offres: {
    decouverte: { nom: 'Découverte', prix: '0 €', detail: '3 visuels offerts, une seule fois', illimite: false,
      liste: ['3 visuels offerts', 'Petit filigrane KitClub', 'Tous les types de visuels', '1 utilisateur'] },
    club: { nom: 'Club', prix: '65 €', detail: 'par mois, ou 650 € par an', illimite: true,
      liste: ['Visuels illimités, sans filigrane', 'Tous les modèles et formats', 'Effectif et import des résultats', '3 utilisateurs'] },
    pro: { nom: 'Club Pro', prix: '99 €', detail: 'par mois', illimite: true,
      liste: ['Tout le forfait Club', 'Vidéos automatiques, dès leur sortie', 'Publication directe, dès sa sortie', 'Aide prioritaire'] },
    organisateur: { nom: 'Organisateur', prix: '199 €', detail: 'par course', illimite: true,
      liste: ['Affiche de la course', 'Liste des engagés', 'Résultats par catégorie', 'Visuels partenaires'] },
    admin: { nom: 'Administrateur', prix: '0 €', detail: 'accès complet', illimite: true,
      liste: ['Tout illimité', 'Tous les modèles et formats', 'Sans filigrane', 'Accès à toutes les fonctions'] },
    testeur: { nom: 'Club testeur', prix: '9 €', detail: 'par mois, à vie', illimite: true,
      liste: ['Tout le forfait Club', 'Prix fondateur garanti à vie'] },
  },
};

// Quel forfait active chaque lien de paiement
PELOCOMM.paiements = { club_mois: 'club', club_an: 'club', pro: 'pro', organisateur: 'organisateur' };
