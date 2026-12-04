// KitClub — page de connexion / création de compte
// Les comptes sont gérés par Supabase (voir cloud.js).

const seg = document.querySelector('.seg');
const tabs = { login: document.getElementById('tab-login'), signup: document.getElementById('tab-signup') };
const panels = { login: document.getElementById('login'), signup: document.getElementById('signup') };
const title = document.getElementById('auth-title');
const sub = document.getElementById('auth-sub');
const sw = document.getElementById('auth-switch');

const texts = {
  login: {
    title: 'Connecte-toi à KitClub.',
    sub: 'Retrouve les visuels de ton club.',
    sw: 'Pas encore de compte&nbsp;? <a href="#creer" class="more" data-go="signup">Crée celui de ton club</a>',
  },
  signup: {
    title: 'Crée le compte de ton club.',
    sub: 'Deux minutes, et tu fais ton premier visuel.',
    sw: 'Déjà un compte&nbsp;? <a href="#" class="more" data-go="login">Connecte-toi</a>',
  },
};

function show(mode) {
  Object.keys(panels).forEach((k) => {
    const on = k === mode;
    panels[k].hidden = !on;
    tabs[k].classList.toggle('is-on', on);
    tabs[k].setAttribute('aria-selected', String(on));
  });
  seg.classList.toggle('is-signup', mode === 'signup');
  title.textContent = texts[mode].title;
  sub.textContent = texts[mode].sub;
  sw.innerHTML = texts[mode].sw;
  history.replaceState(null, '', mode === 'signup' ? '#creer' : location.pathname);
}

tabs.login.addEventListener('click', () => show('login'));
tabs.signup.addEventListener('click', () => show('signup'));
sw.addEventListener('click', (e) => {
  const a = e.target.closest('[data-go]');
  if (!a) return;
  e.preventDefault();
  show(a.dataset.go);
});
if (location.hash === '#creer') show('signup');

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

// Force du mot de passe
const pass = document.getElementById('s-pass');
const meter = document.querySelector('.meter');
const meterTxt = document.getElementById('meter-txt');
pass.addEventListener('input', () => {
  const v = pass.value;
  let level = 0;
  if (v.length >= 8) level = 1;
  if (level && /\d/.test(v) && /[a-zA-Z]/.test(v)) level = 2;
  if (level === 2 && v.length >= 12 && /[^a-zA-Z0-9]/.test(v)) level = 3;
  meter.dataset.level = String(level);
  meterTxt.textContent = ['8 caractères minimum.', 'Correct. Ajoute des chiffres.', 'Bien. 12 caractères et un symbole pour un très bon mot de passe.', 'Très bon mot de passe.'][level];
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
  if (input.id === 's-pass') input.addEventListener('input', () => input.closest('.field').classList.remove('is-error'));
  else UX.live(input);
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
const target = () => (offre && offreKey !== 'decouverte' ? `tableau-de-bord.html?offre=${offreKey}#abonnement` : 'tableau-de-bord.html#accueil');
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

panels.signup.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = panels.signup;
  if (!check(f)) { say(f, 'Il manque des informations, ou le mot de passe est trop court.', 'error'); return; }
  if (!f.terms.checked) { say(f, 'Accepte les conditions pour continuer.', 'error'); return; }
  busy(f, true, 'Création du compte…'); say(f, '');
  const email = f.email.value.trim();
  const { data, error } = await KC.sb.auth.signUp({
    email,
    password: f.password.value,
    options: {
      data: { club: f.club.value.trim(), name: f.name.value.trim() },
      emailRedirectTo: KC.base() + target(),
    },
  });
  busy(f, false);
  if (error) { say(f, why(error), 'error'); return; }
  if (data.session) { enter(); return; }
  // Supabase renvoie un compte sans identité quand l'adresse est déjà prise
  if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) {
    say(f, 'Un compte existe déjà avec cet e-mail. Connecte-toi.', 'error'); return;
  }
  say(f, `C’est presque fini : clique sur le lien envoyé à ${email} pour activer le compte. Pense à regarder dans les spams.`, 'ok');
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
