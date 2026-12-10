// KitClub : page ouverte par le lien de confirmation (inscription ou changement d'adresse e-mail).
// Supabase a déjà validé l'adresse avant d'envoyer ici. Cette page n'utilise PAS les jetons
// de connexion présents dans l'adresse : elle ne charge pas Supabase et efface l'adresse tout de suite.
// Le compte ne s'ouvre donc pas sur cet appareil : c'est la page d'inscription restée ouverte
// qui voit la validation et passe au paiement.
(() => {
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  const failed = hash.has('error') || hash.has('error_description') || query.has('error');
  const fromLink = hash.has('access_token') || query.has('code') || hash.get('type') === 'signup';
  // Changement d'adresse : Supabase demande de cliquer sur un lien dans l'ancienne ET la nouvelle boîte.
  // Après le premier clic, il renvoie ici avec un simple message (pas encore de jeton).
  const halfway = hash.has('message') && !fromLink;
  const suite = query.get('suite');
  const paid = suite === 'paiement';
  // Plus aucune trace des jetons dans l'adresse ni dans l'historique
  history.replaceState(null, '', location.pathname);

  const box = document.getElementById('verif');
  const t = document.getElementById('verif-t');
  const p = document.getElementById('verif-p');
  if (failed) {
    box.classList.add('is-ko');
    document.title = 'Lien expiré — KitClub';
    t.textContent = 'Ce lien a expiré ou a déjà servi';
    p.textContent = 'Si ton adresse est déjà vérifiée, retourne sur la page où tu étais. Sinon, demande un nouveau lien depuis la page de connexion.';
  } else if (halfway) {
    document.title = 'Encore une étape — KitClub';
    t.textContent = 'Premier lien validé';
    p.textContent = 'Clique maintenant sur le lien reçu dans ton autre boîte mail pour terminer le changement d’adresse.';
  } else if (!fromLink) {
    box.classList.add('is-ko');
    document.title = 'Vérification de l’adresse — KitClub';
    t.textContent = 'Ouvre le lien reçu par e-mail';
    p.textContent = 'Cette page s’affiche quand tu cliques sur le lien de confirmation.';
  } else if (suite === 'rejoindre') {
    p.textContent = 'Connecte-toi sur kitclub.fr avec cette adresse : tu arriveras directement dans ton club.';
  } else if (suite === 'email') {
    document.title = 'Adresse e-mail changée — KitClub';
    t.textContent = 'Nouvelle adresse e-mail confirmée';
    p.textContent = 'Tu peux fermer cette page. La prochaine fois, connecte-toi avec ta nouvelle adresse.';
  } else if (!paid) {
    p.textContent = 'Retourne sur la page où tu étais pour finir ton inscription.';
  }
  box.hidden = false;
})();
