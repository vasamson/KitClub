// KitClub — tableau de bord
// Les données du club sont rangées en ligne (Supabase, voir cloud.js).

(async () => {
const defaults = { club: '', name: '', email: '', c1: '#2f55d4', c2: '#0f1b3d', colorsSet: false, logo: '', sponsors: [], partnerLogos: [], riders: [], members: [], visuals: [], plan: 'decouverte', created: 0 };

/* ---------- Forfaits (définis dans config.js) ---------- */
const FREE_LIMIT = KITCLUB.freeLimit;
const isFree = () => !(KITCLUB.offres[data.plan] || KITCLUB.offres.decouverte).illimite;
const usedCount = () => Math.max(data.created || 0, (data.visuals || []).length);
let data;
try { data = { ...defaults, ...(await KC.load()) }; } catch (err) {
  if (err.message !== 'non connecté') {
    console.error(err);
    document.body.insertAdjacentHTML('afterbegin', '<p style="position:fixed;inset:auto 16px 16px;z-index:99;padding:14px 18px;border-radius:14px;background:#1d1d1f;color:#fff;font-size:14px">Impossible de charger ton club. Vérifie ta connexion internet puis recharge la page.</p>');
  }
  return;
}

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Enregistre en ligne, regroupé : une frappe au clavier ne déclenche pas un envoi à chaque lettre
let saveT;
function save(note) {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    KC.saveKit(data)
      .then(() => { if (note) flash(note); paintRiders(); })
      .catch((err) => { console.error(err); flash('Enregistrement impossible. Vérifie ta connexion.', true); });
  }, 400);
  return true;
}
let flashT;
function flash(text, bad) {
  const el = $('#saved');
  if (!el) return;
  el.textContent = text;
  el.style.color = bad ? '#e30000' : '';
  clearTimeout(flashT);
  flashT = setTimeout(() => { el.textContent = ''; }, 2400);
}
const initials = (s) => { const w = (s || '?').trim().split(/\s+/); return /^[A-Z]{2,3}$/.test(w[0]) ? w[0] : (w.map((x) => x[0]).join('').slice(0, 2).toUpperCase() || '?'); };
const clubName = () => data.club || 'Mon club';

/* ---------- Navigation entre les écrans ---------- */
const views = [...$$('.view')];
function go(name) {
  if (!document.getElementById('v-' + name)) name = 'accueil';
  views.forEach((v) => { v.hidden = v.id !== 'v-' + name; });
  $$('.side__nav a').forEach((a) => a.classList.toggle('is-on', a.dataset.view === name));
  document.title = `${document.getElementById('v-' + name).dataset.title} — KitClub`;
  if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  window.scrollTo({ top: 0 });
  document.getElementById('v-' + name).querySelectorAll('.lib, .photos-grid, #riders-body, #members, #sponsors').forEach(UX.cascade);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-view]');
  if (!a) return;
  e.preventDefault();
  go(a.dataset.view);
});
addEventListener('hashchange', () => go(location.hash.slice(1)));

/* ---------- Identité du club partout ---------- */
function paintClub() {
  document.documentElement.style.setProperty('--c1', data.c1);
  document.documentElement.style.setProperty('--c2', data.c2);
  $('#side-club').textContent = clubName();
  $('#sp-name').textContent = clubName();
  const logo = $('#side-logo');
  const prev = $('#logo-preview');
  if (data.logo) {
    logo.style.backgroundImage = `url("${data.logo}")`;
    logo.textContent = '';
    logo.classList.add('has-img');
    prev.style.backgroundImage = `url("${data.logo}")`;
    prev.classList.add('has-img');
    $('#logo-remove').hidden = false;
  } else {
    logo.style.backgroundImage = '';
    logo.textContent = initials(clubName());
    logo.classList.remove('has-img');
    prev.style.backgroundImage = '';
    prev.classList.remove('has-img');
    $('#logo-remove').hidden = true;
  }
  $('#hello-name').textContent = data.name ? `, ${data.name}` : '';
}

/* ---------- Accueil ---------- */
const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
$('#today').textContent = today.charAt(0).toUpperCase() + today.slice(1);

function paintHome() {
  const steps = {
    logo: !!data.logo,
    colors: data.colorsSet,
    sponsors: data.sponsors.length > 0,
    riders: data.riders.length > 0,
    first: Array.isArray(data.visuals) && data.visuals.length > 0,
  };
  let done = 0;
  $$('#todo li').forEach((li) => {
    const ok = steps[li.dataset.step];
    li.classList.toggle('is-done', ok);
    if (ok) done++;
  });
  $('#ring').style.setProperty('--p', (done / 5) * 100);
  $('#ring-txt').textContent = `${done}/5`;

  const n = data.riders.length;
  $('#riders-count').textContent = n;
  $('#riders-s').textContent = n > 1 ? 's' : '';
  const mini = $('#riders-mini');
  mini.innerHTML = '';
  data.riders.slice(0, 4).forEach((r) => {
    const li = document.createElement('li');
    const av = document.createElement('span'); av.className = 'avatar'; av.textContent = initials(`${r.first} ${r.last}`);
    const nm = document.createElement('span'); nm.textContent = `${r.first} ${r.last.toUpperCase()}`;
    const ct = document.createElement('span'); ct.textContent = r.cat;
    li.append(av, nm, ct);
    mini.append(li);
  });
}

/* ---------- Effectif ---------- */
function paintRiders() {
  const body = $('#riders-body');
  body.innerHTML = '';
  data.riders.forEach((r, i) => {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const av = document.createElement('span'); av.className = 'avatar'; av.textContent = initials(`${r.first} ${r.last}`);
    const nm = document.createElement('span'); nm.textContent = `${r.first} ${r.last.toUpperCase()}`;
    td1.append(av, nm);
    const td2 = document.createElement('td');
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = r.cat;
    td2.append(tag);
    const td3 = document.createElement('td'); td3.className = 't-right';
    const del = document.createElement('button');
    del.className = 'icon-btn'; del.type = 'button';
    del.setAttribute('aria-label', `Retirer ${r.first} ${r.last}`);
    del.innerHTML = '<svg><use href="#i-trash"/></svg>';
    del.addEventListener('click', () => {
      data.riders.splice(data.riders.indexOf(r), 1); save(); paintAll();
      UX.undo(`${r.first} ${r.last} retiré de l’effectif.`, {
        restore: () => { data.riders.push(r); data.riders.sort((a, b) => a.last.localeCompare(b.last, 'fr')); save(); paintAll(); },
      });
    });
    td3.append(del);
    tr.append(td1, td2, td3);
    body.append(tr);
  });
  $('#riders-empty').hidden = data.riders.length > 0;
  $('.table').hidden = data.riders.length === 0;
}
$('#riders-first')?.addEventListener('click', () => $('#r-first').focus());
$('#rider-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const first = f.first.value.trim();
  const last = f.last.value.trim();
  if (!first || !last) return;
  data.riders.push({ first, last, cat: f.cat.value });
  data.riders.sort((a, b) => a.last.localeCompare(b.last, 'fr'));
  save();
  f.first.value = ''; f.last.value = '';
  f.first.focus();
  paintAll();
});

/* ---------- Kit du club ---------- */
const kClub = $('#k-club');
kClub.value = data.club;
kClub.addEventListener('input', () => { data.club = kClub.value.trim(); save(); paintClub(); });
kClub.addEventListener('change', () => flash('Nom enregistré.'));

['c1', 'c2'].forEach((k) => {
  const input = $('#k-' + k);
  input.value = data[k];
  $('#k-' + k + '-txt').textContent = data[k].toUpperCase();
  input.addEventListener('input', () => {
    data[k] = input.value;
    data.colorsSet = true;
    $('#k-' + k + '-txt').textContent = input.value.toUpperCase();
    save();
    paintClub();
    paintHome();
  });
  input.addEventListener('change', () => flash('Couleurs enregistrées.'));
});

const logoInput = $('#k-logo');
const drop = $('#drop');
function readLogo(file) {
  if (!file) return;
  if (!/^image\//.test(file.type)) { flash('Choisis une image (PNG, SVG ou JPG).', true); return; }
  if (file.size > 2 * 1024 * 1024) { flash('Le logo dépasse 2 Mo.', true); return; }
  flash('Envoi du logo…');
  KC.setLogo(file)
    .then((url) => { data.logo = url; flash('Logo enregistré.'); paintAll(); })
    .catch((err) => { console.error(err); flash('Envoi du logo impossible. Réessaie.', true); });
}
logoInput.addEventListener('change', () => readLogo(logoInput.files[0]));
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
drop.addEventListener('drop', (e) => readLogo(e.dataTransfer.files[0]));
$('#logo-remove').addEventListener('click', () => {
  data.logo = ''; logoInput.value = ''; paintAll();
  KC.clearLogo().then(() => flash('Logo retiré.')).catch(() => flash('Impossible de retirer le logo.', true));
});

function paintSponsors() {
  const ul = $('#sponsors');
  ul.innerHTML = '';
  data.sponsors.forEach((s, i) => {
    const li = document.createElement('li');
    const t = document.createElement('span'); t.textContent = s;
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Retirer ${s}`);
    b.innerHTML = '<svg><use href="#i-x"/></svg>';
    b.addEventListener('click', () => {
      const at = data.sponsors.indexOf(s);
      data.sponsors.splice(at, 1); save(); paintAll();
      UX.undo(`${s} retiré des partenaires.`, { restore: () => { data.sponsors.splice(at, 0, s); save(); paintAll(); } });
    });
    li.append(t, b);
    ul.append(li);
  });
}
$('#sponsor-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('#k-sponsor');
  const v = input.value.trim();
  if (!v) return;
  data.sponsors.push(v);
  input.value = '';
  save('Partenaire ajouté.');
  paintAll();
});

/* ---------- Équipe ---------- */
const SEATS = { decouverte: 1, admin: 1000 };
const seats = () => SEATS[data.plan] || 3;
const inviteMsg = (text, kind) => { const m = $('#invite-msg'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };
let teamCount = 1;
async function paintTeam() {
  let t;
  try { t = await KC.team(); } catch { return; }
  teamCount = t.members.length + t.invites.length;
  $('#team-n').textContent = `${teamCount}/${seats() >= 1000 ? '∞' : seats()}`;
  $('#team-sub').textContent = data.plan === 'decouverte' ? 'Le forfait Découverte inclut 1 utilisateur. Le forfait Club en inclut 3.' : seats() >= 1000 ? 'Utilisateurs illimités.' : `Ton forfait inclut ${seats()} utilisateurs.`;
  const ul = $('#members');
  ul.innerHTML = '';
  const isAdmin = data.role === 'admin';
  const row = (avatar, name, role, onRemove, label) => {
    const li = document.createElement('li');
    const av = document.createElement('span'); av.className = 'avatar'; av.textContent = avatar;
    const box = document.createElement('div');
    const b = document.createElement('b'); b.textContent = name;
    const r = document.createElement('span'); r.textContent = role;
    box.append(b, r); li.append(av, box);
    if (onRemove && isAdmin) {
      const del = document.createElement('button'); del.type = 'button'; del.className = 'icon-btn';
      del.setAttribute('aria-label', label); del.innerHTML = '<svg><use href="#i-x"/></svg>';
      del.style.marginLeft = 'auto';
      del.addEventListener('click', () => {
        li.hidden = true;
        UX.undo(`${name.replace(' (toi)', '')} retiré.`, {
          commit: async () => { try { await onRemove(); } catch { inviteMsg('Action impossible. Réessaie.', 'error'); } paintTeam(); },
          restore: () => { li.hidden = false; },
        });
      });
      li.append(del);
    }
    ul.append(li);
  };
  t.members.forEach((m) => {
    const nm = m.me ? `${m.first_name || data.name || 'Toi'} (toi)` : (m.first_name || 'Bénévole');
    row(initials(m.first_name || (m.me ? data.name : '') || '?'), nm, m.role === 'admin' ? 'Administrateur' : 'Bénévole',
      m.me ? null : () => KC.removeMember(m.user_id), `Retirer ${m.first_name || 'ce bénévole'} du club`);
  });
  t.invites.forEach((i) => row('@', i.email, 'Invitation en attente', () => KC.cancelInvite(i.id), `Annuler l’invitation de ${i.email}`));
}
$('#invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#inv-email');
  const email = input.value.trim();
  if (data.role !== 'admin') { inviteMsg('Seul l’administrateur du club peut inviter des bénévoles.', 'error'); return; }
  if (teamCount >= seats()) {
    inviteMsg(data.plan === 'decouverte' ? 'Le forfait Découverte inclut 1 utilisateur. Passe au forfait Club pour inviter 2 bénévoles.' : `Ton forfait inclut ${seats()} utilisateurs : retire quelqu’un pour en inviter un autre.`, 'error');
    return;
  }
  if (!UX.checkAll(e.target)) return;
  const btn = e.target.querySelector('[type="submit"]');
  UX.busy(btn, true, 'Invitation…');
  try {
    await KC.invite(email);
    input.value = '';
    inviteMsg(`C’est noté ! Dis à ${email} de créer son compte sur kitclub.fr avec cette adresse : il rejoindra ton club automatiquement.`, 'ok');
    paintTeam();
  } catch (err) { inviteMsg(err.message.includes('déjà') ? err.message : 'Invitation impossible. Réessaie.', 'error'); }
  UX.busy(btn, false);
});
UX.live($('#inv-email'));

/* ---------- Suppression du compte ---------- */
$('#delete-account').addEventListener('click', async () => {
  const msg = $('#delete-msg');
  const admin = data.role === 'admin';
  const what = admin
    ? `Tout le compte de ${clubName()} sera supprimé : kit, effectif, visuels, photos, et l’accès des bénévoles. C’est définitif.`
    : 'Ton compte sera supprimé et tu n’auras plus accès au club. Les visuels du club restent en place.';
  const typed = prompt(`${what}\n\nPour confirmer, écris SUPPRIMER :`);
  if (typed === null) return;
  if (typed.trim().toUpperCase() !== 'SUPPRIMER') { msg.className = 'form-note is-error'; msg.textContent = 'Suppression annulée : il fallait écrire SUPPRIMER.'; return; }
  msg.className = 'form-note'; msg.textContent = '';
  const btn = $('#delete-account');
  UX.busy(btn, true, 'Suppression…');
  try {
    await KC.deleteAccount(admin);
    location.replace('index.html');
  } catch (err) {
    console.error(err);
    msg.className = 'form-note is-error';
    msg.textContent = 'La suppression n’a pas abouti. Écris à contact@kitclub.fr, on s’en occupe sous 48 h.';
    UX.busy(btn, false);
  }
});

/* ---------- Abonnement ---------- */
const OFFRES = KITCLUB.offres;
let billing = 'mois'; // forfait Club : au mois ou à l'année
const payMsg = (text, kind) => { const m = $('#pay-msg'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };

// Ouvre le lien de paiement Stripe de l'offre (réglé dans config.js)
function pay(key) {
  const linkKey = key === 'club' ? `club_${billing}` : key;
  const link = KITCLUB.stripe[linkKey];
  if (!link) {
    payMsg('Pour activer ce forfait, écris à contact@kitclub.fr ou appelle le 07 69 51 71 40.');
    console.warn(`KitClub : lien Stripe « ${linkKey} » manquant dans config.js`);
    return;
  }
  const url = new URL(link);
  if (data.email) url.searchParams.set('prefilled_email', data.email);
  url.searchParams.set('client_reference_id', data.clubId); // le webhook Stripe sait ainsi quel club activer
  location.href = url.toString();
  return true;
}

function offerCard(key) {
  const o = OFFRES[key];
  const card = document.createElement('article');
  card.className = `panel sub${key === 'club' ? ' sub--up' : ''}`;
  card.dataset.offre = key;
  const tag = key === 'club' ? '<p class="sub__tag sub__tag--blue">Recommandé</p>' : '<p class="sub__tag">&nbsp;</p>';
  const price = key === 'club'
    ? `<div class="billing" role="radiogroup" aria-label="Facturation"><button type="button" data-b="mois" class="${billing === 'mois' ? 'is-on' : ''}">Mensuel</button><button type="button" data-b="an" class="${billing === 'an' ? 'is-on' : ''}">Annuel <small>2 mois offerts</small></button></div>
       <p class="sub__price">${billing === 'an' ? '490&nbsp;€<small> /an</small>' : '49&nbsp;€<small> /mois</small>'}</p>`
    : `<p class="sub__price">${o.prix.replace(' ', '&nbsp;')}<small> ${o.detail.startsWith('par') ? '/' + o.detail.replace('par ', '') : ''}</small></p>`;
  card.innerHTML = `${tag}<h2>${o.nom}</h2>${price}<ul>${o.liste.map((t) => `<li>${t}</li>`).join('')}</ul><button class="pill${key === 'club' ? '' : ' pill--line'}" type="button">Choisir ${o.nom}</button>`;
  card.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { billing = b.dataset.b; paintPlan(); }));
  card.querySelector('.pill').addEventListener('click', (e) => { if (pay(key)) UX.busy(e.currentTarget, true, 'Ouverture du paiement…'); });
  return card;
}

function paintPlan() {
  const cur = OFFRES[data.plan] || OFFRES.decouverte;
  $('#side-plan').textContent = data.plan === 'admin' ? 'Administrateur' : `Forfait ${cur.nom}`;
  $('#cur-name').textContent = cur.nom;
  $('#cur-price').innerHTML = `${cur.prix.replace(' ', '&nbsp;')}<small> ${cur.detail}</small>`;
  const ul = $('#cur-list');
  ul.innerHTML = '';
  cur.liste.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
  const grid = $('#offers');
  grid.innerHTML = '';
  ['club', 'pro', 'organisateur'].filter((k) => data.plan !== 'admin' && k !== data.plan)
    .forEach((k) => grid.append(offerCard(k)));
  const wanted = new URLSearchParams(location.search).get('offre');
  const card = wanted && grid.querySelector(`[data-offre="${wanted}"]`);
  if (card) card.classList.add('is-wanted');
  // Encadré « Tu as un code ? » caché aux clubs : il n'apparaît qu'avec l'adresse tableau-de-bord.html?code#abonnement
  $('#code-panel').hidden = !(isFree() && new URLSearchParams(location.search).has('code'));
}

// Retour de Stripe : le forfait est activé côté serveur par le webhook (supabase/functions/stripe-webhook)
if (new URLSearchParams(location.search).has('paiement')) {
  history.replaceState(null, '', location.pathname + '#abonnement');
  setTimeout(() => payMsg(data.plan === 'decouverte' ? 'Paiement reçu, merci ! Ton forfait sera actif dans quelques instants : recharge la page.' : `Paiement reçu, merci ! Ton forfait ${OFFRES[data.plan].nom} est actif.`, 'ok'));
}

$('#code-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#code');
  const msg = $('#code-msg');
  msg.className = 'form-note'; msg.textContent = '';
  if (data.role !== 'admin') { msg.className = 'form-note is-error'; msg.textContent = 'Seul l’administrateur du club peut utiliser un code.'; return; }
  const btn = e.target.querySelector('[type="submit"]');
  UX.busy(btn, true, 'Vérification…');
  try {
    data.plan = await KC.redeem(input.value);
    input.value = '';
    paintAll();
    payMsg(data.plan === 'admin' ? 'Accès administrateur activé : tout est illimité.' : `Forfait ${(OFFRES[data.plan] || OFFRES.club).nom} activé.`, 'ok');
  } catch (err) {
    msg.className = 'form-note is-error';
    msg.textContent = err.message;
  }
  UX.busy(btn, false);
});

/* ---------- Nouveau visuel : ouvre l'éditeur ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open-new]');
  if (!b) return;
  location.href = `editeur.html?type=${b.dataset.openNew || 'podium'}`;
});

/* ---------- Mes visuels ---------- */
const kitFor = () => ({ club: data.club, c1: data.c1, c2: data.c2, logo: data.logo, sponsors: data.sponsors, partnerLogos: data.partnerLogos || [], riders: data.riders, watermark: isFree() });
function visualCard(vis) {
  const mv = PCT.migrate(vis);
  const t = PCT.TPL[mv.tpl];
  const card = document.createElement('article');
  card.className = 'vcard';
  const thumb = document.createElement('a');
  thumb.className = 'vcard__thumb';
  thumb.href = `editeur.html?id=${encodeURIComponent(vis.id)}`;
  thumb.setAttribute('aria-label', `Ouvrir ${t.nom}`);
  const cv = document.createElement('canvas');
  thumb.append(cv);
  if (Array.isArray(vis.slides) && vis.slides.length > 1) {
    const count = document.createElement('span'); count.className = 'vcard__count';
    count.textContent = `${vis.slides.length} diapos`;
    thumb.append(count);
  }
  PCT.render(cv, mv, kitFor(), 0.3).then(() => cv.classList.add('is-ready')).catch(() => {});
  const kind = document.createElement('p'); kind.className = 'vcard__kind'; kind.textContent = t.nom;
  const title = document.createElement('p'); title.className = 'vcard__title';
  const tx = mv.text || {};
  title.textContent = tx.course || tx.titre || tx.haut || t.nom;
  const date = document.createElement('p'); date.className = 'vcard__date';
  date.textContent = new Date(vis.updatedAt || vis.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  card.append(thumb, kind, title, date);
  return card;
}
function paintLibrary() {
  const list = Array.isArray(data.visuals) ? data.visuals : [];
  const lib = $('#lib');
  lib.innerHTML = ''; lib.removeAttribute('aria-busy');
  list.forEach((vis, i) => {
    const card = visualCard(vis);
    const actions = document.createElement('div');
    actions.className = 'vcard__actions';
    const open = document.createElement('a');
    open.href = `editeur.html?id=${encodeURIComponent(vis.id)}`;
    open.textContent = 'Ouvrir';
    const del = document.createElement('button');
    del.type = 'button';
    del.setAttribute('aria-label', 'Supprimer ce visuel');
    del.innerHTML = '<svg><use href="#i-trash"/></svg>';
    del.addEventListener('click', () => {
      const at = data.visuals.indexOf(vis);
      data.visuals.splice(at, 1); paintLibrary();
      UX.undo('Visuel supprimé.', {
        commit: () => KC.deleteVisual(vis.id).catch(() => {
          data.visuals.splice(Math.min(at, data.visuals.length), 0, vis); paintLibrary();
          UX.toast('Suppression impossible. Réessaie.', true);
        }),
        restore: () => { data.visuals.splice(Math.min(at, data.visuals.length), 0, vis); paintLibrary(); },
      });
    });
    const copy = document.createElement('a');
    copy.href = `editeur.html?copie=${encodeURIComponent(vis.id)}`;
    copy.textContent = 'Dupliquer';
    actions.append(open, copy, del);
    card.append(actions);
    lib.append(card);
  });
  $('#lib-empty').hidden = list.length > 0;

  const home = $('#lib-home');
  home.innerHTML = ''; home.removeAttribute('aria-busy');
  list.slice(0, 4).forEach((vis) => home.append(visualCard(vis)));
  $('#lib-home-empty').hidden = list.length > 0;

  // Forfait Découverte : 3 visuels offerts au total (une suppression ne rend pas de crédit)
  const n = usedCount();
  $('#usage-n').textContent = isFree() ? Math.min(n, FREE_LIMIT) : list.length;
  $('#usage-max').textContent = isFree() ? `/${FREE_LIMIT}` : '';
  $('#usage-sub').textContent = isFree() ? 'visuels utilisés sur les 3 offerts du forfait Découverte' : 'visuels créés';
  $('#usage-bar').style.width = `${Math.min(100, (n / FREE_LIMIT) * 100)}%`;
  $('#usage-track').hidden = !isFree();
  $('#usage-cta').hidden = !isFree();
  $('#usage-note').textContent = !isFree() ? 'Visuels illimités.' : n >= FREE_LIMIT ? 'Tes 3 visuels offerts sont utilisés.' : '';
  $('#usage-note').classList.toggle('is-warn', isFree() && n >= FREE_LIMIT);
}

/* ---------- Déconnexion ---------- */
$('#logout').addEventListener('click', async (e) => {
  e.preventDefault();
  await KC.signOut();
  location.href = 'index.html';
});

/* ---------- Démarrage ---------- */
/* ---------- Créer un visuel : les modèles, avec leur aperçu ---------- */
let kindCat = 'tous';
let kindsKey = '';
// Échelle de rendu : nette sur écran Retina, sans dessiner plus grand que nécessaire
const thumbScale = (w) => Math.min(0.6, Math.max(0.22, ((w || 300) * (window.devicePixelRatio || 1)) / 1080));
function paintKinds() {
  const box = $('#kinds-app');
  const kit = kitFor();
  const key = JSON.stringify([kit.club, kit.c1, kit.c2, kit.logo, kit.sponsors, (kit.riders || []).length]);
  if (key === kindsKey && box.children.length) { paintQuick(kit, key); return; }
  kindsKey = key;
  box.innerHTML = '';
  const inCat = (id) => kindCat === 'tous' || (PCT.CATS.find((c) => c.id === kindCat) || { tpls: [] }).tpls.includes(id);
  // Filtres : Tous, Résultats, Annonces, Vie du club, Remerciements
  const cats = $('#kinds-cats');
  if (cats) {
    cats.innerHTML = '';
    [{ id: 'tous', nom: 'Tous', tpls: PCT.LIST }, ...PCT.CATS].forEach((c) => {
      const f = document.createElement('button');
      f.type = 'button'; f.className = 'chip';
      f.append(c.nom);
      const n = document.createElement('small'); n.textContent = c.tpls.length; f.append(n);
      f.setAttribute('aria-pressed', String(c.id === kindCat));
      f.addEventListener('click', () => {
        kindCat = c.id;
        cats.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === f)));
        box.querySelectorAll('button').forEach((x) => { x.hidden = !inCat(x.dataset.openNew); });
      });
      cats.append(f);
    });
  }
  PCT.LIST.forEach((id, i) => {
    const t = PCT.TPL[id];
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.openNew = id; b.hidden = !inCat(id);
    b.style.setProperty('--i', i);
    const fig = document.createElement('span'); fig.className = 'kind__fig';
    const cv = document.createElement('canvas');
    fig.append(cv);
    const go = document.createElement('i'); go.className = 'kind__go'; go.textContent = 'Utiliser'; fig.append(go);
    const name = document.createElement('b'); name.textContent = t.nom;
    if ((PCT.NEW || []).includes(id)) { const nb = document.createElement('em'); nb.className = 'kind__new'; nb.textContent = 'Nouveau'; name.append(nb); }
    const desc = document.createElement('span'); desc.textContent = t.desc;
    b.append(fig, name, desc);
    box.append(b);
    const ex = PCT.sample(id, kit);
    PCT.render(cv, ex.v, ex.club, thumbScale(box.clientWidth / 4)).then(() => cv.classList.add('is-ready')).catch(() => {});
  });
  paintQuick(kit, key);
}
// Accueil : « Créer rapidement » avec une vraie miniature de chaque modèle
let quickKey = '';
function paintQuick(kit, key) {
  if (key === quickKey) return;
  quickKey = key;
  document.querySelectorAll('.quick [data-open-new]').forEach((b) => {
    let cv = b.querySelector('canvas');
    if (!cv) { cv = document.createElement('canvas'); b.prepend(cv); b.classList.add('has-thumb'); }
    const ex = PCT.sample(b.dataset.openNew, kit);
    PCT.render(cv, ex.v, ex.club, thumbScale(b.clientWidth || 160)).then(() => cv.classList.add('is-ready')).catch(() => {});
  });
}

/* ---------- Photothèque ---------- */
async function paintPhotos() {
  const grid = $('#photos-grid');
  const list = await PCPhotos.list('photo');
  grid.innerHTML = ''; grid.removeAttribute('aria-busy');
  list.forEach((p) => {
    const fig = document.createElement('figure'); fig.className = 'photo';
    const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy';
    PCPhotos.thumb(p).then((u) => { if (u) img.src = u; });
    const del = document.createElement('button'); del.type = 'button'; del.className = 'photo__del';
    del.setAttribute('aria-label', 'Supprimer la photo'); del.innerHTML = '<svg><use href="#i-trash"/></svg>';
    del.addEventListener('click', () => {
      fig.hidden = true;
      $('#photos-empty').hidden = grid.querySelectorAll('.photo:not([hidden])').length > 0;
      UX.undo('Photo supprimée.', {
        commit: () => PCPhotos.remove(p.id).then(paintPhotos),
        restore: () => { fig.hidden = false; $('#photos-empty').hidden = true; },
      });
    });
    fig.append(img, del); grid.append(fig);
  });
  $('#photos-empty').hidden = list.length > 0;
}
$('#ph-file').addEventListener('change', async (e) => {
  const msg = $('#ph-msg'); msg.className = 'form-note'; msg.innerHTML = '<span class="spin" aria-hidden="true" style="display:inline-block;vertical-align:-2px;margin-right:8px"></span>Ajout en cours…';
  for (const f of e.target.files) { try { await PCPhotos.add(f); } catch (err) { msg.className = 'form-note is-error'; msg.textContent = err.message; } }
  e.target.value = '';
  if (!msg.classList.contains('is-error')) msg.textContent = 'Photos ajoutées.';
  paintPhotos();
});

/* ---------- Logos des partenaires ---------- */
async function paintLogos() {
  const box = $('#logos');
  box.innerHTML = '';
  for (const id of data.partnerLogos || []) {
    const u = await PCPhotos.url(id);
    if (!u) continue;
    const item = document.createElement('div'); item.className = 'logo-item';
    const img = document.createElement('img'); img.src = u; img.alt = '';
    const del = document.createElement('button'); del.type = 'button'; del.setAttribute('aria-label', 'Retirer ce logo');
    del.innerHTML = '<svg><use href="#i-x"/></svg>';
    del.addEventListener('click', () => {
      const before = [...data.partnerLogos];
      data.partnerLogos = data.partnerLogos.filter((x) => x !== id); save(); paintLogos();
      UX.undo('Logo retiré.', {
        commit: () => PCPhotos.remove(id),
        restore: () => { data.partnerLogos = before; save(); paintLogos(); },
      });
    });
    item.append(img, del); box.append(item);
  }
}
$('#logo-files').addEventListener('change', async (e) => {
  for (const f of e.target.files) {
    try { const id = await PCPhotos.add(f, 'logo'); data.partnerLogos = [...(data.partnerLogos || []), id]; } catch (err) { flash(err.message, true); }
  }
  e.target.value = '';
  save('Logos ajoutés.');
  paintLogos();
});

function paintAll() { paintClub(); paintHome(); paintRiders(); paintSponsors(); paintLibrary(); paintPlan(); paintKinds(); paintPhotos(); paintLogos(); paintTeam(); }
paintAll();
document.body.classList.remove('is-booting');
go(location.hash.slice(1) || 'accueil');
})();
