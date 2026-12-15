// KitClub — page « Rejoindre ton club », ouverte depuis le lien d'invitation (rejoindre.html?email=…)
// Le bénévole crée seulement son accès : à sa première connexion, il entre dans le club
// qui l'a invité (cloud.js › ensureClub). Pas de nom de club, pas de forfait.
const $ = (q) => document.querySelector(q);
const form = $('#join');
const say = (text, kind) => { const m = form.querySelector('.auth__msg'); m.className = `auth__msg${kind ? ` is-${kind}` : ''}`; m.textContent = text; };

const email = new URLSearchParams(location.search).get('email');
if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) form.email.value = email;

document.querySelectorAll('[data-eye]').forEach((btn) => btn.addEventListener('click', () => {
  const input = document.getElementById(btn.dataset.eye);
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.textContent = show ? 'Masquer' : 'Afficher';
}));
form.querySelectorAll('.field input').forEach((i) => UX.live(i));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!UX.checkAll(form)) { say('Vérifie les champs en rouge.', 'error'); return; }
  const perr = UX.passRule(form.password.value);
  if (perr) { form.password.closest('.field').classList.add('is-error'); say(`Mot de passe : ${perr}`, 'error'); return; }
  if (!form.terms.checked) { say('Coche la case des conditions pour continuer.', 'error'); return; }
  const btn = form.querySelector('[type=submit]');
  UX.busy(btn, true, 'Création…');
  const mail = form.email.value.trim().toLowerCase();
  let captchaToken;
  try { captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch { UX.busy(btn, false); say(KCcaptchaKO, 'error'); return; }
  const { data, error } = await KC.sb.auth.signUp({
    email: mail,
    password: form.password.value,
    options: { data: { name: form.name.value.trim().slice(0, 60), join: true }, emailRedirectTo: `${KC.base()}verifie.html?suite=rejoindre`, captchaToken },
  });
  UX.busy(btn, false);
  if (error) {
    say(/registered|exists/i.test(error.message || '') ? 'Cette adresse a déjà un compte KitClub : connecte-toi depuis « J’ai déjà un compte ».'
      : /captcha/i.test(error.message || '') ? KCcaptchaKO
      : /rate|seconds/i.test(error.message || '') ? 'Trop de demandes d’un coup. Réessaie dans une minute.'
        : 'Création impossible pour le moment. Réessaie.', 'error');
    return;
  }
  // Adresse déjà inscrite : Supabase répond sans erreur mais sans identité (pour ne pas révéler les comptes)
  if (data?.user && !(data.user.identities || []).length) { say('Cette adresse a déjà un compte KitClub : connecte-toi depuis « J’ai déjà un compte ».', 'error'); return; }
  form.querySelectorAll('input, button').forEach((x) => { x.disabled = true; });
  say(`C’est presque fini : clique sur le lien envoyé à ${mail} (regarde aussi dans les indésirables), puis connecte-toi. Tu arriveras directement dans ton club.`, 'ok');
});

// Jauge du mot de passe : même règle et mêmes messages qu'à l'inscription
const jpass = $('#j-pass');
jpass.addEventListener('input', () => {
  const v = jpass.value;
  const err = UX.passRule(v);
  let level = 0;
  if (v && !err) level = v.length >= 12 && /[^a-zA-Z0-9]/.test(v) ? 3 : 2;
  else if (v.length >= 8) level = 1;
  form.querySelector('.meter').dataset.level = String(level);
  const txt = $('#j-meter-txt');
  txt.textContent = !v ? '8 caractères minimum, avec au moins une lettre et un chiffre.'
    : err || (level === 3 ? 'Très bon mot de passe.' : 'Bien. 12 caractères et un symbole pour un très bon mot de passe.');
  txt.classList.toggle('is-error', Boolean(err && v.length >= 8));
  jpass.closest('.field').classList.remove('is-error');
});
