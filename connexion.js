// KitClub — page de connexion / création de compte
// Les comptes sont gérés par Supabase (voir cloud.js).

const seg = document.querySelector('.seg');
const panels = { login: document.getElementById('login') };
const title = document.getElementById('auth-title');
const sub = document.getElementById('auth-sub');
const sw = document.getElementById('auth-switch');

// La création de compte a sa propre page, en 4 étapes (inscription.html)
const toSignup = () => { location.replace(`inscription.html${location.search}`); };
if (location.hash === '#creer') toSignup();
document.getElementById('tab-signup').href = `inscription.html${location.search}`;
sw.querySelector('a').href = `inscription.html${location.search}`;

// Afficher / masquer le mot de passe
document.querySelectorAll('[data-eye]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.eye);
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    btn.textContent = visible ? 'Afficher' : 'Masquer';
    btn.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
  });
});

// Validation simple et envoi (simulé)
function check(form) {
  let ok = UX.checkAll(form);
  form.querySelectorAll('.field input').forEach((input) => {
    const bad = !input.checkValidity();
    input.closest('.field').classList.toggle('is-error', bad);
    if (bad) ok = false;
  });
  return ok;
}
// Validation pendant la saisie (le mot de passe du compte a déjà sa jauge)
document.querySelectorAll('.field input').forEach((input) => {
  UX.live(input);
});

/* ---------- Offre choisie sur le site (connexion.html?offre=club) ---------- */
const offreKey = new URLSearchParams(location.search).get('offre');
const offre = typeof KITCLUB !== 'undefined' && KITCLUB.offres[offreKey] ? KITCLUB.offres[offreKey] : null;
const chosen = document.getElementById('chosen');
if (offre && chosen) {
  chosen.hidden = false;
  chosen.querySelector('b').textContent = `${offre.nom} · ${offre.prix}`;
  chosen.querySelector('span').textContent = offre.detail;
}
// Après la connexion : vers le paiement de l'offre choisie, sinon vers l'accueil du tableau de bord
const target = () => (new URLSearchParams(location.search).get('suite') === 'pilotage' ? 'pilotage.html'
  : offre && offreKey !== 'decouverte' ? `tableau-de-bord.html?offre=${offreKey}#abonnement` : 'tableau-de-bord.html#accueil');
function enter() { location.href = target(); }

const say = (form, text, kind) => {
  const msg = form.querySelector('.auth__msg');
  msg.className = `auth__msg${kind ? ` is-${kind}` : ''}`;
  msg.textContent = text;
};
// Le bouton montre qu'il travaille (roue + verbe en cours)
const busy = (form, on, label) => UX.busy(form.querySelector('[type="submit"]'), on, label);

// Messages de Supabase traduits pour les clubs
function why(error) {
  if (error) console.warn('Supabase :', error.message);
  const m = (error && error.message) || '';
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse : clique sur le lien reçu par e-mail.';
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
  if (/security purposes|after \d+ seconds/i.test(m)) return 'Patiente une minute avant de redemander un e-mail.';
  if (/error sending/i.test(m)) return 'L’e-mail n’a pas pu être envoyé. Réessaie dans quelques minutes, ou écris à contact@kitclub.fr.';
  if (/rate limit|too many/i.test(m)) return 'Trop de tentatives. Patiente quelques minutes et réessaie.';
  if (/password/i.test(m) && /least|short|weak/i.test(m)) return 'Mot de passe trop faible : 8 caractères minimum, avec des lettres et des chiffres.';
  if (/fetch|network/i.test(m)) return 'Pas de connexion internet. Vérifie ton réseau et réessaie.';
  return 'Une erreur est survenue. Réessaie, ou écris à contact@kitclub.fr.';
}

// Déjà connecté : direction le tableau de bord (sauf retour de « mot de passe oublié »)
let recovering = location.hash.includes('type=recovery');
KC.sb.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') { recovering = true; showReset(); }
});
KC.session().then((u) => { if (u && !recovering) enter(); });

panels.login.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = panels.login;
  if (!check(f)) { say(f, 'Vérifie ton e-mail et ton mot de passe.', 'error'); return; }
  busy(f, true, 'Connexion…'); say(f, '');
  const { error } = await KC.sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
  busy(f, false);
  if (error) { say(f, why(error), 'error'); return; }
  enter();
});

// Mot de passe oublié : envoi d'un lien par e-mail
document.getElementById('forgot').addEventListener('click', async (e) => {
  e.preventDefault();
  const f = panels.login;
  const email = f.email.value.trim();
  if (!email || !f.email.checkValidity()) {
    f.email.closest('.field').classList.add('is-error');
    say(f, 'Écris ton e-mail ci-dessus, puis clique à nouveau sur « Mot de passe oublié ».', 'error');
    return;
  }
  const { error } = await KC.sb.auth.resetPasswordForEmail(email, { redirectTo: KC.base() + 'connexion.html' });
  if (error) { say(f, why(error), 'error'); return; }
  say(f, `Si un compte existe pour ${email}, un lien pour changer le mot de passe vient d’y être envoyé.`, 'ok');
});

// Retour du lien « mot de passe oublié » : choisir un nouveau mot de passe
const reset = document.getElementById('reset');
function showReset() {
  Object.values(panels).forEach((p) => { p.hidden = true; });
  seg.hidden = true; sw.hidden = true;
  reset.hidden = false;
  title.textContent = 'Choisis un nouveau mot de passe.';
  sub.textContent = '8 caractères minimum.';
  reset.password.focus();
}
reset.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!check(reset)) { say(reset, '8 caractères minimum.', 'error'); return; }
  busy(reset, true, 'Enregistrement…');
  const { error } = await KC.sb.auth.updateUser({ password: reset.password.value });
  busy(reset, false);
  if (error) { say(reset, why(error), 'error'); return; }
  say(reset, 'Mot de passe changé. Direction ton tableau de bord…', 'ok');
  setTimeout(() => { location.href = 'tableau-de-bord.html#accueil'; }, 1200);
});
