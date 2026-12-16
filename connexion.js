// KitClub — page de connexion / création de compte
// Les comptes sont gérés par Supabase (voir cloud.js).

const $ = (q) => document.querySelector(q);
const panels = { login: document.getElementById('login') };
const title = document.getElementById('auth-title');
const sub = document.getElementById('auth-sub');
const sw = document.getElementById('auth-switch');

// La création de compte a sa propre page, en 4 étapes (inscription.html)
const toSignup = () => { location.replace(`inscription.html${location.search}`); };
if (location.hash === '#creer') toSignup();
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

// Validation des champs avant l'envoi
function check(form) {
  let ok = UX.checkAll(form);
  form.querySelectorAll('.field input').forEach((input) => {
    const bad = !input.checkValidity();
    input.closest('.field').classList.toggle('is-error', bad);
    if (bad) ok = false;
  });
  return ok;
}
// Validation pendant la saisie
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
  if (/captcha/i.test(m)) return KCcaptchaKO;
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
  $('#resend').hidden = true;
  let captchaToken;
  try { captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch { busy(f, false); say(f, KCcaptchaKO, 'error'); return; }
  const { error } = await KC.sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value, options: { captchaToken } });
  busy(f, false);
  if (error) {
    say(f, why(error), 'error');
    // Adresse jamais confirmée : on propose de renvoyer le lien
    if (/email not confirmed/i.test(error.message || '')) $('#resend').hidden = false;
    return;
  }
  enter();
});

// Renvoyer le lien de confirmation de l'inscription (même page « adresse vérifiée » que l'inscription)
$('#resend').addEventListener('click', async () => {
  const f = panels.login;
  const email = f.email.value.trim();
  const btn = $('#resend');
  btn.disabled = true;
  let captchaToken;
  try { captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch { say(f, KCcaptchaKO, 'error'); btn.disabled = false; return; }
  const { error } = await KC.sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: KC.base() + 'verifie.html', captchaToken } });
  if (error) { say(f, why(error), 'error'); btn.disabled = false; return; }
  say(f, `Nouveau lien envoyé à ${email}. Clique dessus, puis reviens te connecter ici.`, 'ok');
  setTimeout(() => { btn.disabled = false; }, 60e3);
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
  f.email.closest('.field').classList.remove('is-error'); // adresse valide : plus de rouge
  const link = e.currentTarget;
  if (link.getAttribute('aria-disabled') === 'true') return;
  link.setAttribute('aria-disabled', 'true');
  say(f, 'Envoi du lien…');
  let captchaToken;
  try { captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch { link.removeAttribute('aria-disabled'); say(f, KCcaptchaKO, 'error'); return; }
  const { error } = await KC.sb.auth.resetPasswordForEmail(email, { redirectTo: KC.base() + 'connexion.html', captchaToken });
  if (error) { link.removeAttribute('aria-disabled'); say(f, why(error), 'error'); return; }
  // Même message que le compte existe ou non : on ne révèle pas quelles adresses sont inscrites
  say(f, `Si un compte existe pour ${email}, un lien pour changer le mot de passe vient d’y être envoyé. Pense à regarder dans les indésirables.`, 'ok');
  setTimeout(() => link.removeAttribute('aria-disabled'), 60e3);
});

// Retour du lien « mot de passe oublié » : choisir un nouveau mot de passe
const reset = document.getElementById('reset');
function showReset() {
  Object.values(panels).forEach((p) => { p.hidden = true; });
  sw.hidden = true;
  reset.hidden = false;
  title.textContent = 'Choisis un nouveau mot de passe.';
  sub.textContent = 'Un mot de passe que tu n’utilises nulle part ailleurs.';
  reset.password.focus();
}
// Jauge du nouveau mot de passe : même règle et mêmes messages qu'à l'inscription
reset.password.addEventListener('input', () => {
  const v = reset.password.value;
  const err = UX.passRule(v);
  let level = 0;
  if (v && !err) level = v.length >= 12 && /[^a-zA-Z0-9]/.test(v) ? 3 : 2;
  else if (v.length >= 8) level = 1;
  reset.querySelector('.meter').dataset.level = String(level);
  const txt = document.getElementById('r-meter-txt');
  txt.textContent = !v ? '8 caractères minimum, avec au moins une lettre et un chiffre.'
    : err || (level === 3 ? 'Très bon mot de passe.' : 'Bien. 12 caractères et un symbole pour un très bon mot de passe.');
  txt.classList.toggle('is-error', Boolean(err && v.length >= 8));
  reset.password.closest('.field').classList.remove('is-error');
});
reset.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!check(reset)) { say(reset, UX.passRule(reset.password.value) || 'Choisis un nouveau mot de passe.', 'error'); return; }
  busy(reset, true, 'Enregistrement…');
  const { error } = await KC.sb.auth.updateUser({ password: reset.password.value });
  busy(reset, false);
  if (error) { say(reset, /different|same/i.test(error.message || '') ? 'C’est déjà ton mot de passe actuel : choisis-en un autre.' : why(error), 'error'); return; }
  // Le lien a servi : il ne doit plus traîner dans la barre d'adresse ni l'historique
  history.replaceState(null, '', location.pathname);
  // Mot de passe changé : on déconnecte les autres appareils (au cas où quelqu'un y était connecté)
  try { await KC.sb.auth.signOut({ scope: 'others' }); } catch { /* rien */ }
  say(reset, 'Mot de passe changé. Direction ton tableau de bord…', 'ok');
  setTimeout(() => { location.href = 'tableau-de-bord.html#accueil'; }, 1200);
});
