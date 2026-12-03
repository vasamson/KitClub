// Sécurité : l'appli ne s'affiche jamais à l'intérieur d'un autre site (protection contre le « clickjacking »)
if (window.top !== window.self) { try { window.top.location.replace(window.location.href); } catch { document.documentElement.style.display = 'none'; } }

// KitClub — réglages communs à toutes les pages.
// Liens de paiement, codes et offres.

const PELOCOMM = {
  // Paiement : colle ici tes liens de paiement Stripe (Stripe › Liens de paiement).
  // Dans chaque lien, règle « Après le paiement » sur une redirection vers :
  //   https://kitclub.fr/tableau-de-bord.html?paiement=1
  // Le forfait est activé par le webhook Stripe (côté serveur), pas par cette adresse.
  stripe: {
    club_mois: '',
    club_an: '',
    pro: '',
    organisateur: '',
  },

  // Les codes club (administrateur) sont vérifiés par la base Supabase :
  // ils ne sont plus écrits ici. Pour en ajouter, voir SUPABASE.md.

  // Visuels offerts avec le forfait Découverte
  freeLimit: 3,

  // Les offres, telles qu'affichées dans l'application
  offres: {
    decouverte: { nom: 'Découverte', prix: '0 €', detail: '3 visuels offerts, une seule fois', illimite: false,
      liste: ['3 visuels offerts', 'Petit filigrane KitClub', 'Tous les types de visuels', '1 utilisateur'] },
    club: { nom: 'Club', prix: '49 €', detail: 'par mois, ou 490 € par an', illimite: true,
      liste: ['Visuels illimités, sans filigrane', 'Tous les modèles et formats', 'Effectif et import des résultats', '3 utilisateurs'] },
    pro: { nom: 'Club Pro', prix: '79 €', detail: 'par mois', illimite: true,
      liste: ['Tout le forfait Club', 'Vidéos automatiques, dès leur sortie', 'Publication directe, dès sa sortie', 'Aide prioritaire'] },
    organisateur: { nom: 'Organisateur', prix: '149 €', detail: 'par course', illimite: true,
      liste: ['Affiche de la course', 'Liste des engagés', 'Résultats par catégorie', 'Visuels partenaires'] },
    admin: { nom: 'Administrateur', prix: '0 €', detail: 'accès complet', illimite: true,
      liste: ['Tout illimité', 'Tous les modèles et formats', 'Sans filigrane', 'Accès à toutes les fonctions'] },
  },
};

// Quel forfait active chaque lien de paiement
PELOCOMM.paiements = { club_mois: 'club', club_an: 'club', pro: 'pro', organisateur: 'organisateur' };
