// KitClub — page de connexion / création de compte
// Rien n'est encore envoyé : à brancher plus tard (Supabase, Firebase…).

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
  let ok = true;
  form.querySelectorAll('.field input').forEach((input) => {
    const bad = !input.checkValidity();
    input.closest('.field').classList.toggle('is-error', bad);
    if (bad) ok = false;
  });
  return ok;
}
document.querySelectorAll('.field input').forEach((input) => {
  input.addEventListener('input', () => input.closest('.field').classList.remove('is-error'));
});

/* ---------- Essai fait sur la page d'accueil : on reprend le nom et la couleur du club ---------- */
let essai = null;
try { essai = JSON.parse(sessionStorage.getItem('kitclub-essai') || 'null'); } catch { essai = null; }
if (essai && essai.club && panels.signup.club && !panels.signup.club.value) panels.signup.club.value = essai.club;

/* ---------- Offre choisie sur le site (connexion.html?offre=club) ---------- */
const offreKey = new URLSearchParams(location.search).get('offre');
const offre = typeof PELOCOMM !== 'undefined' && PELOCOMM.offres[offreKey] ? PELOCOMM.offres[offreKey] : null;
const chosen = document.getElementById('chosen');
if (offre && chosen) {
  chosen.hidden = false;
  chosen.querySelector('b').textContent = `${offre.nom} · ${offre.prix}`;
  chosen.querySelector('span').textContent = offre.detail;
}
// Après la connexion : vers le paiement de l'offre choisie, sinon vers l'accueil du tableau de bord
function enter() {
  try { localStorage.setItem('pelocomm-session', '1'); } catch { /* navigation privée */ }
  location.href = offre && offreKey !== 'decouverte'
    ? `tableau-de-bord.html?offre=${offreKey}#abonnement`
    : 'tableau-de-bord.html#accueil';
}
// Inscription après l'essai de la page d'accueil : le visuel essayé s'ouvre dans l'éditeur, déjà rempli
function enterAfterTrial() {
  const paid = offre && offreKey !== 'decouverte';
  const tpls = ['podium', 'resultats']; const formats = ['post', 'story', 'facebook'];
  if (paid || !essai || !essai.paste || !tpls.includes(essai.tpl)) return enter();
  try {
    localStorage.setItem('pelocomm-session', '1');
    sessionStorage.setItem('pelocomm-paste', essai.paste);
    sessionStorage.removeItem('kitclub-essai');
  } catch { return enter(); }
  location.href = `editeur.html?type=${essai.tpl}&format=${formats.includes(essai.format) ? essai.format : 'post'}`;
}

panels.login.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = panels.login.querySelector('.auth__msg');
  msg.className = 'auth__msg';
  if (!check(panels.login)) {
    msg.textContent = 'Vérifie ton e-mail et ton mot de passe.';
    msg.classList.add('is-error');
    return;
  }
  enter();
});

panels.signup.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = panels.signup.querySelector('.auth__msg');
  msg.className = 'auth__msg';
  const terms = panels.signup.querySelector('[name="terms"]');
  if (!check(panels.signup)) {
    msg.textContent = 'Il manque des informations, ou le mot de passe est trop court.';
    msg.classList.add('is-error');
    return;
  }
  if (!terms.checked) {
    msg.textContent = 'Accepte les conditions pour continuer.';
    msg.classList.add('is-error');
    return;
  }
  try {
    const saved = JSON.parse(localStorage.getItem('pelocomm') || '{}');
    saved.club = panels.signup.club.value.trim();
    saved.name = panels.signup.name.value.trim();
    saved.email = panels.signup.email.value.trim();
    if (essai && /^#[0-9a-f]{6}$/i.test(essai.c1 || '') && /^#[0-9a-f]{6}$/i.test(essai.c2 || '')) { saved.c1 = essai.c1; saved.c2 = essai.c2; saved.colorsSet = true; }
    localStorage.setItem('pelocomm', JSON.stringify(saved));
  } catch { /* stockage indisponible : on continue quand même */ }
  enterAfterTrial();
});

// Mot de passe oublié : l'envoi de l'e-mail arrivera avec les vrais comptes (Supabase)
document.getElementById('forgot').addEventListener('click', (e) => {
  e.preventDefault();
  const msg = panels.login.querySelector('.auth__msg');
  msg.className = 'auth__msg';
  msg.textContent = 'Écris-nous et on te renvoie un accès.';
});
