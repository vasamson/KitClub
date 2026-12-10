// KitClub : page ouverte par le lien de confirmation de l'inscription.
// Supabase a déjà validé l'adresse avant d'envoyer ici. Cette page n'utilise PAS les jetons
// de connexion présents dans l'adresse : elle ne charge pas Supabase et efface l'adresse tout de suite.
// Le compte ne s'ouvre donc pas sur cet appareil : c'est la page d'inscription restée ouverte
// qui voit la validation et passe au paiement.
(() => {
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  const failed = hash.has('error') || hash.has('error_description') || query.has('error');
  const fromLink = hash.has('access_token') || query.has('code') || hash.get('type') === 'signup';
  const paid = query.get('suite') === 'paiement';
  // Plus aucune trace des jetons dans l'adresse ni dans l'historique
  history.replaceState(null, '', location.pathname);

  const box = document.getElementById('verif');
  const t = document.getElementById('verif-t');
  const p = document.getElementById('verif-p');
  if (failed) {
    box.classList.add('is-ko');
    document.title = 'Lien expiré — KitClub';
    t.textContent = 'Ce lien a expiré ou a déjà servi';
    p.textContent = 'Si ton adresse est déjà vérifiée, retourne sur la page où tu étais. Sinon, recommence l’inscription.';
  } else if (!fromLink) {
    box.classList.add('is-ko');
    document.title = 'Vérification de l’adresse — KitClub';
    t.textContent = 'Ouvre le lien reçu par e-mail';
    p.textContent = 'Cette page s’affiche quand tu cliques sur le lien de confirmation.';
  } else if (!paid) {
    p.textContent = 'Retourne sur la page où tu étais pour finir ton inscription.';
  }
  box.hidden = false;
})();
