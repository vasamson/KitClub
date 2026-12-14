// KitClub — création du compte du club, en 4 étapes : forfait, club, compte, paiement.
// Même allure que le tableau de bord. Le compte est créé à la dernière étape (Supabase, voir cloud.js),
// puis le paiement s'ouvre depuis le tableau de bord (lien Stripe de config.js, avec l'identifiant du club).

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const O = KITCLUB.offres;
const PLANS = ['decouverte', 'club', 'pro', 'organisateur'];
const qs = new URLSearchParams(location.search);
const st = {
  // Sans offre choisie : l'essai gratuit (rien de payant n'est coché d'office)
  plan: PLANS.includes(qs.get('offre')) ? qs.get('offre') : 'decouverte',
  f: KITCLUB.formules[qs.get('f')] ? qs.get('f') : 'mois',
  step: 1,
};
const eur = (n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}&nbsp;€`;
const paid = () => st.plan !== 'decouverte';

// Prix d'un forfait : affiché, à payer aujourd'hui, et ce qui suit
function price(key = st.plan, f = st.f) {
  const o = O[key];
  if (o.tarifs) {
    const t = o.tarifs; const n = t[f];
    const year = f === 'an' ? t.an : n * 12;
    const save = Math.round((1 - year / (t.mois * 12)) * 100);
    return {
      n, per: f === 'an' ? '/an' : '/mois', save,
      terms: f === 'mois' ? 'Sans engagement, résiliable à tout moment'
        : f === 'engage' ? `Engagement 12 mois, soit ${eur(year)} au total (l’annuel revient à ${eur(t.an)})`
          : `Payé d’avance, soit ${eur(Math.round((t.an / 12) * 10) / 10)} par mois`,
      then: f === 'mois' ? `Puis ${eur(n)} les mois suivants. Sans engagement, résiliable à tout moment.`
        : f === 'engage' ? `Puis ${eur(n)} les mois suivants, 12 mois au minimum. Ensuite, résiliable à tout moment.`
          : `Puis ${eur(n)} chaque année, payés d’avance. Tu peux arrêter quand tu veux avant le renouvellement.`,
    };
  }
  if (key === 'organisateur') return { n: 179, per: '/course', terms: 'Paiement unique, sans abonnement', then: 'Paiement unique, sans abonnement. Actif jusqu’à 30 jours après ta course, et au moins 90 jours après le paiement.' };
  return { n: 0, per: '', terms: '3 visuels offerts, une seule fois', then: '3 visuels offerts, sans carte bancaire. Tu passes au forfait Club quand tu veux.' };
}

/* ---------- 1. Forfait : les cartes du tableau de bord (Abonnement) ---------- */
function paintPlans() {
  const fbox = $('#ins-formula');
  fbox.innerHTML = '';
  Object.entries(KITCLUB.formules).forEach(([k, f]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === st.f)); b.className = k === st.f ? 'is-on' : '';
    b.textContent = f.nom;
    const sv = Math.max(price('club', k).save, price('pro', k).save);
    if (sv > 0) { const sm = document.createElement('small'); sm.textContent = `jusqu’à −${sv} %`; b.append(' ', sm); }
    b.addEventListener('click', () => { st.f = k; paintAll(); });
    fbox.append(b);
  });
  const box = $('#ins-plans');
  box.innerHTML = '';
  PLANS.forEach((k) => {
    const o = O[k]; const p = price(k); const on = k === st.plan;
    const card = document.createElement('article');
    card.className = `panel sub${on ? ' is-wanted' : ''}`;
    card.innerHTML = `${k === 'club' ? '<p class="sub__badge">Recommandé</p>' : ''}<h2></h2><p class="sub__desc"></p>
      <p class="sub__price">${eur(p.n)}<small> ${p.per}</small></p>
      <p class="sub__terms">${p.terms}${p.save > 0 ? ` <b class="sub__save">−${p.save}&nbsp;%</b>` : ''}</p>
      <button class="pill${on ? '' : ' pill--line'}" type="button"></button><ul></ul>`;
    card.querySelector('h2').textContent = o.nom;
    card.querySelector('.sub__desc').textContent = o.desc;
    const btn = card.querySelector('.pill');
    btn.textContent = on ? `Continuer avec ${o.nom}` : `Choisir ${o.nom}`;
    btn.addEventListener('click', () => { st.plan = k; done.add(1); paintAll(); go(2); });
    o.liste.forEach((t) => { const li = document.createElement('li'); li.textContent = t; card.querySelector('ul').append(li); });
    box.append(card);
  });
}

/* ---------- Ce qui est déjà choisi, sous chaque étape de la barre ---------- */
function paintRail() {
  const o = O[st.plan]; const p = price();
  $('#sv-1').textContent = o.tarifs ? `${o.nom} · ${KITCLUB.formules[st.f].court}` : o.nom;
  const club = $('#s-club').value.trim();
  $('#sv-2').textContent = club || 'Nom et couleurs';
  const mail = $('#s-email').value.trim();
  $('#sv-3').textContent = done.has(3) && mail ? mail : 'E-mail et mot de passe';
  $('#step4-label').textContent = paid() ? 'Paiement' : 'Confirmation';
  $('#sv-4').innerHTML = paid() ? `${eur(p.n)} aujourd’hui` : 'Sans carte bancaire';
}

/* ---------- 2. Couleurs : palette de maillots, choix libre et aperçu ---------- */
const JERSEY = [['#d62828', 'Rouge'], ['#7a1d2e', 'Bordeaux'], ['#f77f00', 'Orange'], ['#ffd60a', 'Jaune'], ['#2a9d4b', 'Vert'],
  ['#4cc9f0', 'Bleu ciel'], ['#0071e3', 'Bleu'], ['#1d3fd1', 'Bleu roi'], ['#0f1b3d', 'Marine'], ['#6a3fb5', 'Violet'], ['#e8508f', 'Rose'], ['#111111', 'Noir'], ['#ffffff', 'Blanc']];
let cKey = 'c1';
const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 170; };
const grid = $('#cpick-grid');
JERSEY.forEach(([hex, name]) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'cpick__sw'; b.dataset.hex = hex; b.title = name;
  b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name);
  b.style.setProperty('--sw', hex);
  if (light(hex)) b.classList.add('is-light');
  b.addEventListener('click', () => setColor(hex));
  grid.insertBefore(b, grid.lastElementChild);
});
function setColor(hex) { $(`#s-${cKey}`).value = hex; paintBadge(); }
function paintBadge() {
  $('#ins-bname').textContent = $('#s-club').value.trim() || 'Mon club';
  const badge = $('#ins-badge'), c1 = $('#s-c1').value, c2 = $('#s-c2').value;
  badge.style.setProperty('--c1', c1);
  badge.style.setProperty('--c2', c2);
  badge.classList.toggle('is-light', light(c1));
  ['c1', 'c2'].forEach((k) => {
    const v = $(`#s-${k}`).value;
    $(`#s-${k}-txt`).textContent = v.toUpperCase();
    document.querySelector(`.cpick__tab[data-k="${k}"] i`).style.background = v;
  });
  const cur = $(`#s-${cKey}`).value.toLowerCase();
  let known = false;
  $$('.cpick__sw').forEach((b) => { const on = b.dataset.hex === cur; known ||= on; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  const more = grid.querySelector('.cpick__more');
  more.classList.toggle('is-on', !known);
  more.style.setProperty('--sw', known ? '' : cur);
}
$$('.cpick__tab').forEach((tab) => tab.addEventListener('click', () => {
  cKey = tab.dataset.k;
  $$('.cpick__tab').forEach((t) => { const on = t === tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
  ['c1', 'c2'].forEach((k) => { $(`#s-${k}`).hidden = k !== cKey; });
  paintBadge();
}));
['c1', 'c2'].forEach((k) => $(`#s-${k}`).addEventListener('input', paintBadge));
paintBadge();
$('#s-club').addEventListener('input', () => { paintBadge(); paintRail(); });

/* ---------- 3. Mot de passe ---------- */
$$('[data-eye]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.eye);
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    btn.textContent = visible ? 'Afficher' : 'Masquer';
    btn.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
  });
});
const pass = $('#s-pass');
pass.addEventListener('input', () => {
  // Même règle que partout sur le site (UX.passRule) ; la jauge dit seulement si on peut faire mieux
  const v = pass.value;
  const err = UX.passRule(v);
  let level = 0;
  if (v && !err) level = v.length >= 12 && /[^a-zA-Z0-9]/.test(v) ? 3 : 2;
  else if (v.length >= 8) level = 1;
  $('.meter').dataset.level = String(level);
  $('#meter-txt').textContent = !v ? '8 caractères minimum, avec au moins une lettre et un chiffre.'
    : err || (level === 3 ? 'Très bon mot de passe.' : 'Bien. 12 caractères et un symbole pour un très bon mot de passe.');
  $('#meter-txt').classList.toggle('is-error', Boolean(err && v.length >= 8));
  pass.closest('.field').classList.remove('is-error');
});
$$('.field input').forEach((input) => { if (input.id !== 's-pass') UX.live(input); });

/* ---------- 4. Récapitulatif : le bandeau « forfait actuel » du tableau de bord ---------- */
function paintRecap() {
  const o = O[st.plan]; const p = price();
  $('#cur-name').textContent = o.tarifs ? `${o.nom} · ${KITCLUB.formules[st.f].nom}` : o.nom;
  $('#cur-price').innerHTML = p.n ? `${eur(p.n)}${p.per}` : 'Gratuit';
  $('#cur-desc').textContent = o.desc;
  const ul = $('#cur-list'); ul.innerHTML = '';
  o.liste.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
  $('#pay-today').innerHTML = paid() ? `<b>${eur(p.n)}</b> à payer aujourd’hui` : '<b>0&nbsp;€</b> à payer';
  $("#pay-then").textContent = p.then.replace(/&nbsp;/g, "\u00a0") + (st.plan === 'club' || st.plan === 'pro' ? ' Première souscription : satisfait ou remboursé pendant 14 jours.' : st.plan === 'organisateur' ? ' Remboursé tant qu’aucun visuel de la course n’est créé.' : '');
  $('#ins-go').textContent = paid() ? 'Créer le compte et payer' : 'Créer le compte du club';
  $('#t4-txt').textContent = paid() ? 'Paiement' : 'Confirmation';
  $('#s4-sub').textContent = paid() ? 'Vérifie tes informations. On crée le compte, puis tu règles sur la page sécurisée de Stripe.' : 'Vérifie tes informations, puis crée le compte du club.';
  $('#ins-trust').hidden = !paid();
  const rows = [['Club', $('#s-club').value.trim(), 2], ['Prénom', $('#s-name').value.trim(), 2], ['E-mail', $('#s-email').value.trim(), 3]];
  const dl = $('#ins-recap'); dl.innerHTML = '';
  rows.forEach(([k, v, step]) => {
    const d = document.createElement('div');
    d.innerHTML = '<dt></dt><dd></dd><button type="button" class="link-btn link-btn--ink">Modifier</button>';
    d.querySelector('dt').textContent = k;
    d.querySelector('dd').textContent = v;
    d.querySelector('button').addEventListener('click', () => go(step));
    dl.append(d);
  });
}

/* ---------- Navigation entre les étapes ---------- */
const done = new Set();
function go(n) {
  st.step = n;
  $$('.ins-step').forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
  $$('#ins-steps li').forEach((li) => {
    const k = Number(li.dataset.go);
    li.classList.toggle('is-on', k === n);
    li.classList.toggle('is-done', done.has(k) && k !== n);
    const b = li.querySelector('button');
    b.disabled = n === 5 || !(k <= n || done.has(k - 1));
    if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  if (n === 4) paintRecap();
  paintRail();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const first = document.querySelector(`.ins-step[data-step="${n}"] .field input`);
  if (first && !first.value) setTimeout(() => first.focus({ preventScroll: true }), 50);
}
function paintAll() { paintPlans(); paintRail(); if (st.step === 4) paintRecap(); }
$$('#ins-steps li').forEach((li) => li.querySelector('button').addEventListener('click', () => go(Number(li.dataset.go))));
$$('[data-prev]').forEach((b) => b.addEventListener('click', () => go(st.step - 1)));

const say = (form, text, kind) => { const m = form.querySelector('.form-note'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };
function check(form) {
  let ok = UX.checkAll(form);
  form.querySelectorAll('.field input').forEach((input) => {
    const bad = !input.checkValidity();
    input.closest('.field').classList.toggle('is-error', bad);
    if (bad) ok = false;
  });
  return ok;
}
$('#f2').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!check(e.target)) { say(e.target, 'Écris le nom du club et ton prénom.', 'error'); return; }
  say(e.target, ''); done.add(2); go(3);
});
$('#f3').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const perr = UX.passRule(f.password.value);
  if (perr) { pass.closest('.field').classList.add('is-error'); $('#meter-txt').textContent = perr; $('#meter-txt').classList.add('is-error'); }
  if (!check(f) || perr) { say(f, perr ? `Mot de passe : ${perr}` : 'Vérifie ton e-mail et ton mot de passe.', 'error'); return; }
  if (f.password.value.toLowerCase().includes(f.email.value.trim().toLowerCase().split('@')[0]) && f.email.value.split('@')[0].length >= 4) {
    pass.closest('.field').classList.add('is-error');
    say(f, 'Le mot de passe ne doit pas reprendre ton adresse e-mail.', 'error'); return;
  }
  if (!f.terms.checked) { say(f, 'Accepte les conditions pour continuer.', 'error'); return; }
  say(f, ''); done.add(3); go(4);
});

// Messages de Supabase traduits pour les clubs
function why(error) {
  const m = (error && error.message) || '';
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
  if (/captcha/i.test(m)) return KCcaptchaKO;
  if (/security purposes|after \d+ seconds/i.test(m)) return 'Patiente une minute avant de réessayer.';
  if (/error sending/i.test(m)) return 'L’e-mail n’a pas pu être envoyé. Réessaie dans quelques minutes, ou écris à contact@kitclub.fr.';
  if (/rate limit|too many/i.test(m)) return 'Trop de tentatives. Patiente quelques minutes et réessaie.';
  if (/password/i.test(m) && /least|short|weak/i.test(m)) return 'Mot de passe trop faible : 8 caractères minimum, avec des lettres et des chiffres.';
  if (/fetch|network/i.test(m)) return 'Pas de connexion internet. Vérifie ton réseau et réessaie.';
  return 'Une erreur est survenue. Réessaie, ou écris à contact@kitclub.fr.';
}
// Après la création : le tableau de bord ouvre tout de suite le paiement du forfait choisi
const after = () => (paid() ? `tableau-de-bord.html?offre=${st.plan}&f=${st.f}&payer=1#abonnement` : 'tableau-de-bord.html#accueil');

$('#f4').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const btn = $('#ins-go');
  UX.busy(btn, true, 'Création du compte…'); say(f, '');
  const email = $('#s-email').value.trim();
  let captchaToken;
  try { captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch { UX.busy(btn, false); say(f, KCcaptchaKO, 'error'); return; }
  const { data, error } = await KC.sb.auth.signUp({
    email,
    password: $('#s-pass').value,
    options: {
      // offre et f : le forfait choisi, pour le reproposer si le club se connecte sans avoir payé
      data: { club: $('#s-club').value.trim(), name: $('#s-name').value.trim(), c1: $('#s-c1').value, c2: $('#s-c2').value, ...(paid() ? { offre: st.plan, f: st.f } : {}) },
      // Le lien du mail ouvre une simple page « adresse vérifiée » qui ne connecte pas l'appareil (voir verifie.js)
      emailRedirectTo: KC.base() + (paid() ? 'verifie.html?suite=paiement' : 'verifie.html'),
      captchaToken,
    },
  });
  if (error) { UX.busy(btn, false); say(f, why(error), 'error'); return; }
  if (data.session) { location.href = after(); return; }
  UX.busy(btn, false);
  // Supabase renvoie un compte sans identité quand l'adresse est déjà prise
  if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) { say(f, 'Un compte existe déjà avec cet e-mail. Connecte-toi.', 'error'); return; }
  $('#done-txt').textContent = `On vient d’envoyer un lien à ${email}. Clique dessus pour vérifier ton adresse, même depuis ton téléphone.`;
  $('#wait-sub').textContent = paid()
    ? 'Garde cette page ouverte : dès que l’adresse est vérifiée, elle passe toute seule au paiement.'
    : 'Garde cette page ouverte : dès que l’adresse est vérifiée, elle ouvre ton tableau de bord.';
  done.add(4);
  go(5);
  waitConfirm(email, $('#s-pass').value);
});

// Page d'attente : dès que l'adresse est vérifiée (souvent depuis le téléphone), cet écran
// se connecte tout seul et passe à la suite. Le mot de passe reste en mémoire le temps de l'attente,
// jamais enregistré. Vérification discrète toutes les 10 s, et tout de suite au retour sur l'onglet
// ou au clic sur le bouton. (Supabase limite les connexions à 30 toutes les 5 minutes.)
function waitConfirm(email, password) {
  const CYCLE = 10e3;
  const end = Date.now() + 30 * 60e3;
  const btn = $('#wait-btn');
  const lbl = $('#wait-lbl');
  let busy = false;
  let timer = 0;
  let over = false;
  const label = (t) => { lbl.textContent = t; };
  label('En attente de validation');
  const later = () => { clearTimeout(timer); timer = setTimeout(check, CYCLE); };
  function stop() {
    over = true; clearTimeout(timer);
    document.removeEventListener('visibilitychange', onBack);
  }
  async function check() {
    if (busy || over) return;
    if (Date.now() > end) {
      stop();
      label('Se connecter');
      $('#wait-sub').textContent = 'Toujours pas vérifiée ? Clique sur le lien reçu par e-mail, puis connecte-toi.';
      btn.onclick = () => { location.href = 'connexion.html'; };
      return;
    }
    busy = true; clearTimeout(timer);
    let ok = false;
    try {
      const captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined);
      const { data } = await KC.sb.auth.signInWithPassword({ email, password, options: { captchaToken } });
      ok = !!(data && data.session);
    } catch { /* réseau : on réessaie au prochain tour */ }
    busy = false;
    if (ok) {
      stop();
      btn.classList.add('is-ok');
      btn.disabled = true;
      lbl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Adresse e-mail vérifiée';
      $('#wait-sub').textContent = paid() ? 'Ouverture du paiement…' : 'Ouverture de ton tableau de bord…';
      setTimeout(() => { location.href = after(); }, 1400);
      return;
    }
    if (!document.hidden) later();
  }
  // Retour sur l'onglet (après avoir validé sur le téléphone) : on vérifie tout de suite
  function onBack() { if (!document.hidden && !over) check(); }
  btn.onclick = () => { if (!over) check(); };
  document.addEventListener('visibilitychange', onBack);
  later();
}

// Déjà connecté : direction le tableau de bord
KC.session().then((u) => { if (u) location.href = after(); }).catch(() => {});

paintBadge();
paintAll();
go(1);
