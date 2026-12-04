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
  $$('.side__nav a, .tabbar a').forEach((a) => {
    const on = a.dataset.view === name;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  sideOpen(false);
  if (name === 'kits') paintKits();
  if (name === 'calendrier') paintCal();
  document.title = `${document.getElementById('v-' + name).dataset.title} — KitClub`;
  if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  window.scrollTo({ top: 0 });
  document.getElementById('v-' + name).querySelectorAll('.lib, .photos-grid, #riders-body, #members, #sponsors').forEach(UX.cascade);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-view]');
  if (!a) return;
  e.preventDefault();
  closeLayers();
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

let setupDone = 0;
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
  setupDone = done;
  paintMoment();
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
  const st = statusOf(vis);
  const badge = document.createElement('span'); badge.className = `st-badge st-badge--${st.id}`; badge.textContent = st.nom;
  thumb.append(badge);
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
    const plan = document.createElement('button');
    plan.type = 'button'; plan.className = 'vcard__plan';
    plan.setAttribute('aria-label', `Prévoir la publication de « ${visTitle(vis)} »`);
    plan.innerHTML = '<svg><use href="#i-cal"/></svg>';
    plan.addEventListener('click', () => openPlan(vis));
    actions.append(open, copy, plan, del);
    card.append(actions);
    card._vis = vis;
    lib.append(card);
  });
  $('#lib-empty').hidden = list.length > 0;
  $('#vis-filters').hidden = list.length === 0;
  applyFilters();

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

/* =========================================================
   Organisation : statuts, kits de campagne, calendrier,
   lanceur « Créer », notifications, menu mobile
   ========================================================= */
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const todayKey = () => dayKey(new Date());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (k, opts = { day: 'numeric', month: 'short' }) => fromKey(k).toLocaleDateString('fr-FR', opts);
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const visTitle = (vis) => { const mv = PCT.migrate(vis); const tx = mv.text || {}; return tx.course || tx.titre || tx.haut || PCT.TPL[mv.tpl].nom; };
const visKind = (vis) => PCT.TPL[PCT.migrate(vis).tpl].nom;
const kitOf = (vis) => vis.campaign && KCK.get(vis.campaign);

// Statut d'un visuel. KitClub ne publie pas à ta place : « Publié », c'est toi qui le dis.
function statusOf(vis) {
  if (vis.published) return { id: 'pub', nom: vis.planned ? `Publié le ${fmtDay(vis.planned)}` : 'Publié' };
  if (vis.planned) {
    const t = todayKey();
    if (vis.planned < t) return { id: 'late', nom: `En retard · ${fmtDay(vis.planned)}` };
    if (vis.planned === t) return { id: 'plan', nom: 'À publier aujourd’hui' };
    return { id: 'plan', nom: `Prévu le ${fmtDay(vis.planned)}` };
  }
  if (vis.downloadedAt) return { id: 'ready', nom: 'Téléchargé' };
  return { id: 'draft', nom: 'Brouillon' };
}
// Date affichée dans le calendrier
const calDay = (vis) => vis.planned || (vis.published && vis.publishedAt ? dayKey(vis.publishedAt) : '');

async function saveStatus(vis, msg) {
  try {
    const row = await KC.saveVisual(vis);
    vis.updatedAt = row.updated_at;
    UX.toast(msg);
  } catch (err) {
    console.error(err);
    UX.toast('Enregistrement impossible. Vérifie ta connexion.', true);
  }
  paintLibrary(); paintMoment(); paintNotifs();
  if (!$('#v-calendrier').hidden) paintCal();
}

/* ---------- Fenêtres : Échap, focus gardé dedans puis rendu au bouton d'origine ---------- */
const layers = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
function openLayer(el, first) {
  if (!el.hidden) return;
  layers.push({ el, back: document.activeElement });
  el.hidden = false;
  document.documentElement.classList.add('has-layer');
  (first || el.querySelector(FOCUSABLE))?.focus();
}
function closeLayer(el) {
  const i = layers.findIndex((l) => l.el === el);
  if (i < 0) return;
  const [{ back }] = layers.splice(i, 1);
  el.hidden = true;
  if (!layers.length) document.documentElement.classList.remove('has-layer');
  if (back && document.contains(back)) back.focus();
}
function closeLayers() { [...layers].reverse().forEach((l) => closeLayer(l.el)); }
document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-close]');
  if (x) closeLayer(x.closest('.modal, .drawer'));
});
document.addEventListener('keydown', (e) => {
  const top = layers[layers.length - 1];
  if (e.key === 'Escape') {
    if (top) { e.preventDefault(); closeLayer(top.el); } else if ($('#side').classList.contains('is-open')) sideOpen(false);
    return;
  }
  if (e.key !== 'Tab' || !top) return;
  const f = [...top.el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});

/* ---------- Menu mobile : la barre latérale devient un panneau ---------- */
function sideOpen(on) {
  const side = $('#side');
  if (!side) return;
  side.classList.toggle('is-open', on);
  $('.side-back').hidden = !on;
  $$('[data-side-open]').forEach((b) => b.setAttribute('aria-expanded', String(on)));
  if (on) side.querySelector('a, button')?.focus();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-side-open]')) sideOpen(true);
  else if (e.target.closest('[data-side-close]')) sideOpen(false);
});

/* ---------- Lanceur « Créer » ---------- */
// Une option indisponible reste visible, avec sa raison (plutôt que de disparaître)
function paintCreate() {
  const box = $('#create-list');
  box.innerHTML = '';
  const full = isFree() && usedCount() >= FREE_LIMIT;
  const opts = [
    { m: 'tpl', ic: 'i-new', t: 'Un visuel', d: 'Podium, résultats, affiche… à partir d’un modèle.', run: () => go('nouveau'), off: full && 'Tes 3 visuels offerts sont utilisés.' },
    { m: 'kits', ic: 'i-layers', t: 'Un kit de campagne', d: 'Plusieurs visuels pensés ensemble, au bon moment.', run: () => go('kits') },
    { m: 'cal', ic: 'i-cal', t: 'Prévoir une publication', d: 'Placer un visuel dans le calendrier.', run: () => { calMode = 'liste'; go('calendrier'); } },
    { m: 'pho', ic: 'i-upload', t: 'Des photos', d: 'Les ranger dans la photothèque du club.', run: () => { go('photos'); $('#ph-file').click(); } },
    { m: 'club', ic: 'i-users', t: 'Un coureur', d: 'L’ajouter à l’effectif.', run: () => { go('effectif'); $('#r-first').focus(); } },
  ];
  opts.forEach((o) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'launch__item'; b.dataset.m = o.m;
    b.innerHTML = `<span class="launch__ic"><svg><use href="#${o.ic}"/></svg></span><span class="launch__txt"><b></b><span></span></span><svg class="launch__go"><use href="#i-chev"/></svg>`;
    b.querySelector('b').textContent = o.t;
    b.querySelector('.launch__txt span').textContent = o.off || o.d;
    if (o.off) {
      b.disabled = true; b.classList.add('is-off');
      const up = document.createElement('a');
      up.href = '#abonnement'; up.dataset.view = 'abonnement'; up.className = 'launch__up'; up.textContent = 'Voir les forfaits';
      const wrap = document.createElement('div'); wrap.className = 'launch__row'; wrap.append(b, up);
      box.append(wrap);
      return;
    }
    b.addEventListener('click', () => { closeLayer($('#create')); o.run(); });
    box.append(b);
  });
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-create]')) return;
  sideOpen(false);
  paintCreate();
  openLayer($('#create'), $('#create .launch__item:not([disabled])'));
});

/* ---------- Kits de campagne ---------- */
const FMT_NOM = { post: 'post', story: 'story', facebook: 'Facebook' };
const plural = (n, w) => `${n} ${n > 1 ? ({ story: 'stories', Facebook: 'Facebook' }[w] || w + 's') : w}`;
const fmtSummary = (k) => {
  const c = {};
  k.livrables.forEach((l) => { c[l.format] = (c[l.format] || 0) + 1; });
  return Object.entries(c).map(([f, n]) => plural(n, FMT_NOM[f])).join(' · ');
};
const missing = (k) => k.besoins.filter((b) => !KCK.BESOINS[b].ok(data));
// Dernier visuel fait pour une étape d'un kit (dans les 3 dernières semaines)
const stepDone = (k, i) => {
  const lim = Date.now() - 21 * 864e5;
  return (data.visuals || []).find((x) => x.campaign === k.id && Number(x.step) === i && new Date(x.createdAt).getTime() > lim);
};

let kitsKey = '';
function paintKits() {
  const grid = $('#kits-grid');
  const key = JSON.stringify([data.club, data.c1, data.c2, data.logo, data.riders.length, data.sponsors.length, (data.visuals || []).length]);
  if (key === kitsKey && grid.children.length) return;
  kitsKey = key;
  grid.innerHTML = '';
  const now = new Date().getMonth();
  const kit = kitFor();
  KCK.KITS.forEach((k, i) => {
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'kcard';
    card.style.setProperty('--k', k.couleur);
    card.style.setProperty('--i', i);
    const fan = document.createElement('span'); fan.className = 'kcard__fan';
    k.livrables.slice(0, 3).forEach((l) => {
      const cv = document.createElement('canvas');
      fan.append(cv);
      const ex = PCT.sample(l.tpl, kit);
      ex.v.format = l.format;
      PCT.render(cv, ex.v, ex.club, 0.2).then(() => cv.classList.add('is-ready')).catch(() => {});
    });
    const body = document.createElement('span'); body.className = 'kcard__body';
    const top = document.createElement('span'); top.className = 'kcard__top';
    const per = document.createElement('span'); per.className = 'kcard__period'; per.textContent = k.periode;
    top.append(per);
    if (k.mois.includes(now)) { const m = document.createElement('em'); m.className = 'kcard__now'; m.textContent = 'C’est le moment'; top.append(m); }
    const h = document.createElement('b'); h.textContent = k.nom;
    const p = document.createElement('span'); p.className = 'kcard__desc'; p.textContent = k.accroche;
    const meta = document.createElement('span'); meta.className = 'kcard__meta';
    const done = k.livrables.filter((_, j) => stepDone(k, j)).length;
    meta.textContent = `${plural(k.livrables.length, 'visuel')} · ${fmtSummary(k)}${done ? ` · ${done} fait${done > 1 ? 's' : ''}` : ''}`;
    const miss = missing(k).length;
    const need = document.createElement('span'); need.className = `kcard__need${miss ? ' is-warn' : ''}`;
    need.textContent = miss ? `${miss} élément${miss > 1 ? 's' : ''} à compléter dans le Kit du club` : 'Prêt à utiliser';
    body.append(top, h, p, meta, need);
    card.append(fan, body);
    card.addEventListener('click', () => openKit(k.id));
    grid.append(card);
  });
  UX.cascade(grid);
}

let kv = { id: '', step: 0, fmt: 'tous' };
function openKit(id, step = 0) {
  kv = { id, step, fmt: 'tous' };
  paintKit();
  openLayer($('#kitview'), $('#kv-go'));
}
function paintKit() {
  const k = KCK.get(kv.id);
  const box = $('#kitview .kv');
  box.style.setProperty('--k', k.couleur);
  $('#kv-period').textContent = k.periode;
  $('#kv-title').textContent = k.nom;
  $('#kv-desc').textContent = k.accroche;
  // Prérequis, visibles avant de commencer
  const needs = $('#kv-needs');
  needs.innerHTML = '';
  k.besoins.forEach((b) => {
    const n = KCK.BESOINS[b];
    const ok = n.ok(data);
    const li = document.createElement('li'); li.className = ok ? 'is-ok' : 'is-miss';
    li.innerHTML = `<svg aria-hidden="true"><use href="#${ok ? 'i-check' : 'i-alert'}"/></svg><span></span>`;
    li.querySelector('span').textContent = ok ? n.nom : `${n.nom} : à ajouter`;
    if (!ok) {
      const a = document.createElement('a');
      a.href = `#${n.vue}`; a.dataset.view = n.vue; a.textContent = 'Compléter';
      li.append(a);
    }
    needs.append(li);
  });
  // Filtre par format
  const fmts = [...new Set(k.livrables.map((l) => l.format))];
  const fbox = $('#kv-formats');
  fbox.innerHTML = '';
  if (fmts.length > 1) {
    ['tous', ...fmts].forEach((f) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'chip';
      c.textContent = f === 'tous' ? 'Tous' : PCT.FORMATS[f].label;
      c.setAttribute('aria-pressed', String(kv.fmt === f));
      c.addEventListener('click', () => {
        kv.fmt = f;
        const first = k.livrables.findIndex((l) => f === 'tous' || l.format === f);
        if (f !== 'tous' && k.livrables[kv.step].format !== f) kv.step = first;
        paintKit();
      });
      fbox.append(c);
    });
  }
  // Étapes
  const ol = $('#kv-steps');
  ol.innerHTML = '';
  k.livrables.forEach((l, i) => {
    if (kv.fmt !== 'tous' && l.format !== kv.fmt) return;
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button';
    b.className = `step${i === kv.step ? ' is-on' : ''}`;
    b.setAttribute('aria-pressed', String(i === kv.step));
    const n = document.createElement('span'); n.className = 'step__n'; n.textContent = i + 1;
    const t = document.createElement('span'); t.className = 'step__t';
    const tb = document.createElement('b'); tb.textContent = l.titre;
    const ts = document.createElement('small'); ts.textContent = `${PCT.TPL[l.tpl].nom} · ${PCT.FORMATS[l.format].label} · ${l.quand}`;
    t.append(tb, ts);
    b.append(n, t);
    const d = stepDone(k, i);
    if (d) { const ok = document.createElement('span'); ok.className = 'step__done'; ok.textContent = `Fait le ${fmtDay(dayKey(d.createdAt))}`; b.append(ok); n.classList.add('is-done'); }
    b.addEventListener('click', () => { kv.step = i; paintKit(); });
    li.append(b); ol.append(li);
  });
  // Aperçu du visuel choisi, aux couleurs du club
  const l = k.livrables[kv.step];
  const ex = PCT.sample(l.tpl, kitFor());
  ex.v.format = l.format;
  const cv = $('#kv-canvas');
  cv.classList.remove('is-ready');
  PCT.render(cv, ex.v, ex.club, 0.45).then(() => cv.classList.add('is-ready')).catch(() => {});
  const F = PCT.FORMATS[l.format];
  $('#kv-meta').textContent = `${F.label} · ${F.ratio} · à publier : ${l.quand.toLowerCase()}`;
  const go = $('#kv-go');
  go.href = `editeur.html?type=${l.tpl}&format=${l.format}&campagne=${k.id}&etape=${kv.step}`;
  go.textContent = stepDone(k, kv.step) ? 'Refaire ce visuel' : 'Créer ce visuel';
  const idx = KCK.KITS.indexOf(k);
  $('#kv-prev').disabled = idx === 0;
  $('#kv-next').disabled = idx === KCK.KITS.length - 1;
}
$('#kv-prev').addEventListener('click', () => { const i = KCK.KITS.findIndex((k) => k.id === kv.id); if (i > 0) { kv = { id: KCK.KITS[i - 1].id, step: 0, fmt: 'tous' }; paintKit(); } });
$('#kv-next').addEventListener('click', () => { const i = KCK.KITS.findIndex((k) => k.id === kv.id); if (i < KCK.KITS.length - 1) { kv = { id: KCK.KITS[i + 1].id, step: 0, fmt: 'tous' }; paintKit(); } });

/* ---------- Accueil : « C'est le moment » et la semaine à venir ---------- */
function paintMoment() {
  const box = $('#moment');
  if (!box) return;
  const k = KCK.duMois()[0] || KCK.get('organisation');
  const t = todayKey();
  const week = (data.visuals || []).filter((x) => x.planned && !x.published && x.planned <= addDays(t, 7))
    .sort((a, b) => a.planned.localeCompare(b.planned)).slice(0, 3);
  box.style.setProperty('--k', k.couleur);
  box.innerHTML = `<div class="moment__kit"><p class="moment__tag"><svg aria-hidden="true"><use href="#i-sparkle"/></svg>C’est le moment</p><h2></h2><p class="moment__desc"></p><button class="pill pill--sm" type="button">Voir le kit</button></div><div class="moment__week"><p class="moment__h">À publier cette semaine</p><ul></ul></div>`;
  box.querySelector('h2').textContent = k.nom;
  box.querySelector('.moment__desc').textContent = k.accroche;
  box.querySelector('.pill').addEventListener('click', () => openKit(k.id));
  const ul = box.querySelector('ul');
  if (!week.length) {
    const li = document.createElement('li'); li.className = 'moment__none';
    li.innerHTML = 'Rien de prévu. <a href="#calendrier" data-view="calendrier">Ouvrir le calendrier</a>';
    ul.append(li);
  }
  week.forEach((vis) => {
    const st = statusOf(vis);
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button';
    const d = document.createElement('span'); d.className = `moment__d st-txt--${st.id}`; d.textContent = vis.planned === t ? 'Aujourd’hui' : vis.planned < t ? 'En retard' : fmtDay(vis.planned, { weekday: 'short', day: 'numeric' }).replace(/^./, (c) => c.toUpperCase());
    const n = document.createElement('span'); n.textContent = visTitle(vis);
    b.append(d, n);
    b.addEventListener('click', () => openPlan(vis));
    li.append(b); ul.append(li);
  });
  box.hidden = false;
}

/* ---------- Prévoir une publication ---------- */
let planVis = null;
function openPlan(vis) {
  planVis = vis;
  $('#plan-sub').textContent = `${visKind(vis)} · ${visTitle(vis)}`;
  $('#plan-date').value = vis.planned || '';
  $('#plan-done').checked = !!vis.published;
  $('#plan-clear').hidden = !vis.planned && !vis.published;
  $('#plan-open').href = `editeur.html?id=${encodeURIComponent(vis.id)}`;
  openLayer($('#plan'), $('#plan-date'));
}
$('#plan-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const vis = planVis;
  const date = $('#plan-date').value;
  const done = $('#plan-done').checked;
  if (!date && !done) { $('#plan-date').focus(); UX.toast('Choisis une date ou coche « Déjà publié ».', true); return; }
  vis.planned = date || '';
  if (done && !vis.published) vis.publishedAt = new Date().toISOString();
  vis.published = done;
  closeLayer($('#plan'));
  saveStatus(vis, done ? 'Marqué comme publié.' : `Prévu le ${fmtDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}.`);
});
$('#plan-clear').addEventListener('click', () => {
  const vis = planVis;
  const before = { planned: vis.planned, published: vis.published, publishedAt: vis.publishedAt };
  delete vis.planned; delete vis.published; delete vis.publishedAt;
  closeLayer($('#plan'));
  paintLibrary(); paintMoment(); paintNotifs(); if (!$('#v-calendrier').hidden) paintCal();
  UX.undo('Retiré du calendrier.', {
    commit: () => KC.saveVisual(vis).catch(() => UX.toast('Enregistrement impossible. Réessaie.', true)),
    restore: () => { Object.assign(vis, before); paintLibrary(); paintMoment(); paintNotifs(); if (!$('#v-calendrier').hidden) paintCal(); },
  });
});

/* ---------- Calendrier : mois ou liste ---------- */
let calMode = 'mois';
let calY = new Date().getFullYear();
let calM = new Date().getMonth();
const MOIS = (y, m) => new Date(y, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
function calItem(vis) {
  const st = statusOf(vis);
  const b = document.createElement('button');
  b.type = 'button'; b.className = `ev ev--${st.id}`;
  b.textContent = visTitle(vis);
  b.title = `${visKind(vis)} · ${st.nom}`;
  b.setAttribute('aria-label', `${visTitle(vis)}, ${visKind(vis)}, ${st.nom}`);
  b.addEventListener('click', () => openPlan(vis));
  return b;
}
function paintCal() {
  $$('[data-cal-mode]').forEach((b) => { const on = b.dataset.calMode === calMode; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
  $('#cal-month').hidden = calMode !== 'mois';
  $('#cal-list').hidden = calMode !== 'liste';
  // Les kits suggérés pour le mois affiché
  const mbox = $('#cal-moment');
  mbox.innerHTML = '';
  const shownM = calMode === 'mois' ? calM : new Date().getMonth();
  const ks = KCK.duMois(shownM);
  if (ks.length) {
    const p = document.createElement('p'); p.className = 'cal-moment__h';
    p.textContent = `Temps forts de ${new Date(2000, shownM, 1).toLocaleDateString('fr-FR', { month: 'long' })}`;
    mbox.append(p);
    ks.forEach((k) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'kchip';
      b.style.setProperty('--k', k.couleur);
      b.innerHTML = '<i></i><b></b><span></span>';
      b.querySelector('b').textContent = k.nom;
      b.querySelector('span').textContent = fmtSummary(k);
      b.addEventListener('click', () => openKit(k.id));
      mbox.append(b);
    });
  }
  const list = (data.visuals || []);
  const byDay = {};
  list.forEach((vis) => { const d = calDay(vis); if (d) (byDay[d] = byDay[d] || []).push(vis); });
  const t = todayKey();
  if (calMode === 'mois') {
    $('#cal-title').textContent = MOIS(calY, calM).replace(/^./, (c) => c.toUpperCase());
    const grid = $('#cal-grid');
    grid.innerHTML = '';
    ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].forEach((d) => { const h = document.createElement('span'); h.className = 'cal__dow'; h.textContent = d; grid.append(h); });
    const first = new Date(calY, calM, 1);
    const shift = (first.getDay() + 6) % 7; // semaine qui commence le lundi
    const days = new Date(calY, calM + 1, 0).getDate();
    const cells = Math.ceil((shift + days) / 7) * 7;
    for (let c = 0; c < cells; c++) {
      const date = new Date(calY, calM, c - shift + 1);
      const k = dayKey(date);
      const cell = document.createElement('div');
      cell.className = 'cal__day';
      if (date.getMonth() !== calM) cell.classList.add('is-out');
      if (k === t) cell.classList.add('is-today');
      const n = document.createElement('span'); n.className = 'cal__n'; n.textContent = date.getDate();
      if (k === t) n.setAttribute('aria-label', `${date.getDate()}, aujourd’hui`);
      cell.append(n);
      const evs = byDay[k] || [];
      evs.slice(0, 3).forEach((vis) => cell.append(calItem(vis)));
      if (evs.length > 3) {
        const more = document.createElement('button'); more.type = 'button'; more.className = 'ev ev--more';
        more.textContent = `+ ${evs.length - 3} autres`;
        more.addEventListener('click', () => { calMode = 'liste'; paintCal(); });
        cell.append(more);
      }
      grid.append(cell);
    }
  } else {
    const box = $('#cal-list');
    box.innerHTML = '';
    const section = (titre, items, empty, withPlan) => {
      const sec = document.createElement('section'); sec.className = 'panel clist';
      const h = document.createElement('h2'); h.textContent = titre;
      const c = document.createElement('span'); c.className = 'muted-n'; c.textContent = items.length; h.append(c);
      sec.append(h);
      const ul = document.createElement('ul');
      if (!items.length) { const li = document.createElement('li'); li.className = 'clist__empty'; li.textContent = empty; ul.append(li); }
      items.forEach((vis) => {
        const st = statusOf(vis);
        const li = document.createElement('li');
        const d = document.createElement('span'); d.className = 'clist__d';
        d.textContent = calDay(vis) ? fmtDay(calDay(vis), { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
        const tt = document.createElement('span'); tt.className = 'clist__t';
        const b = document.createElement('b'); b.textContent = visTitle(vis);
        const s = document.createElement('small'); s.textContent = [visKind(vis), kitOf(vis)?.nom].filter(Boolean).join(' · ');
        tt.append(b, s);
        const badge = document.createElement('span'); badge.className = `st-badge st-badge--${st.id}`; badge.textContent = st.nom;
        const act = document.createElement('button'); act.type = 'button'; act.className = 'pill pill--line pill--sm';
        act.textContent = withPlan ? 'Prévoir' : 'Modifier';
        act.setAttribute('aria-label', `${act.textContent} « ${visTitle(vis)} »`);
        act.addEventListener('click', () => openPlan(vis));
        li.append(d, tt, badge, act);
        ul.append(li);
      });
      sec.append(ul);
      box.append(sec);
    };
    const late = list.filter((x) => x.planned && !x.published && x.planned < t).sort((a, b) => a.planned.localeCompare(b.planned));
    const next = list.filter((x) => x.planned && !x.published && x.planned >= t).sort((a, b) => a.planned.localeCompare(b.planned));
    const todo = list.filter((x) => !x.planned && !x.published).slice(0, 12);
    const done = list.filter((x) => x.published).sort((a, b) => (calDay(b) || '').localeCompare(calDay(a) || '')).slice(0, 8);
    if (late.length) section('En retard', late, '', false);
    section('À venir', next, 'Aucune publication prévue. Choisis un visuel ci-dessous et donne-lui une date.', false);
    section('Pas encore prévus', todo, list.length ? 'Tous tes visuels ont une date. Bravo !' : 'Crée un premier visuel pour le placer ici.', true);
    section('Publiés récemment', done, 'Quand tu as publié un visuel, marque-le comme publié pour garder l’historique.', false);
  }
}
$('#cal-prev').addEventListener('click', () => { calM--; if (calM < 0) { calM = 11; calY--; } paintCal(); });
$('#cal-next').addEventListener('click', () => { calM++; if (calM > 11) { calM = 0; calY++; } paintCal(); });
$('#cal-today').addEventListener('click', () => { calY = new Date().getFullYear(); calM = new Date().getMonth(); paintCal(); });
$$('[data-cal-mode]').forEach((b) => b.addEventListener('click', () => { calMode = b.dataset.calMode; paintCal(); }));

/* ---------- Mes visuels : recherche et filtres, gardés dans l'adresse ---------- */
const STATUTS = [
  { id: 'tous', nom: 'Tous', ok: () => true },
  { id: 'brouillons', nom: 'Brouillons', ok: (s) => s === 'draft' },
  { id: 'telecharges', nom: 'Téléchargés', ok: (s) => s === 'ready' },
  { id: 'prevus', nom: 'Prévus', ok: (s) => s === 'plan' || s === 'late' },
  { id: 'publies', nom: 'Publiés', ok: (s) => s === 'pub' },
];
const qs = new URLSearchParams(location.search);
let fQ = qs.get('q') || '';
let fS = STATUTS.some((x) => x.id === qs.get('statut')) ? qs.get('statut') : 'tous';
$('#vis-q').value = fQ;
function keepFilters() {
  const u = new URL(location.href);
  if (fQ) u.searchParams.set('q', fQ); else u.searchParams.delete('q');
  if (fS !== 'tous') u.searchParams.set('statut', fS); else u.searchParams.delete('statut');
  history.replaceState(null, '', u);
}
const norm = (x) => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function applyFilters() {
  const cards = [...$('#lib').children].filter((c) => c._vis);
  const counts = Object.fromEntries(STATUTS.map((x) => [x.id, 0]));
  const words = norm(fQ).split(/\s+/).filter(Boolean);
  let shown = 0;
  cards.forEach((c) => {
    const vis = c._vis;
    const st = statusOf(vis).id;
    const hay = norm([visTitle(vis), visKind(vis), kitOf(vis)?.nom].join(' '));
    const match = words.every((w) => hay.includes(w));
    STATUTS.forEach((x) => { if (match && x.ok(st)) counts[x.id]++; });
    const on = match && STATUTS.find((x) => x.id === fS).ok(st);
    c.hidden = !on;
    if (on) shown++;
  });
  const box = $('#vis-status');
  box.innerHTML = '';
  STATUTS.forEach((x) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
    b.append(x.nom);
    const n = document.createElement('small'); n.textContent = counts[x.id]; b.append(n);
    b.setAttribute('aria-pressed', String(x.id === fS));
    b.addEventListener('click', () => { fS = x.id; keepFilters(); applyFilters(); });
    box.append(b);
  });
  const active = (fQ ? 1 : 0) + (fS !== 'tous' ? 1 : 0);
  $('#vis-count').textContent = cards.length ? `${shown} visuel${shown > 1 ? 's' : ''}${active ? ` sur ${cards.length}` : ''}` : '';
  $('#vis-reset').hidden = !active;
  $('#lib-none').hidden = !(cards.length && !shown);
}
let qT;
$('#vis-q').addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => { fQ = e.target.value.trim(); keepFilters(); applyFilters(); }, 150); });
document.addEventListener('click', (e) => {
  if (!e.target.closest('#vis-reset, [data-vis-reset]')) return;
  fQ = ''; fS = 'tous'; $('#vis-q').value = ''; keepFilters(); applyFilters();
});

/* ---------- Notifications : calculées à partir de l'état du club, sans action automatique ---------- */
const READ_KEY = `kc-lus-${data.clubId || 'club'}`;
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY)) || []); } catch { return new Set(); } };
const markRead = (ids) => { const s = readSet(); ids.forEach((i) => s.add(i)); localStorage.setItem(READ_KEY, JSON.stringify([...s].slice(-200))); };
function notifList() {
  const out = [];
  const t = todayKey();
  const month = t.slice(0, 7);
  (data.visuals || []).forEach((vis) => {
    if (!vis.planned || vis.published) return;
    if (vis.planned === t) out.push({ id: `jour-${vis.id}-${t}`, ic: 'i-clock', m: 'cal', t: `À publier aujourd’hui : ${visTitle(vis)}`, d: 'Une fois publié sur vos réseaux, marque-le comme publié.', vis });
    else if (vis.planned === addDays(t, 1)) out.push({ id: `demain-${vis.id}-${t}`, ic: 'i-clock', m: 'cal', t: `Demain : ${visTitle(vis)}`, d: 'Pense à le télécharger ce soir.', vis });
    else if (vis.planned < t) out.push({ id: `retard-${vis.id}-${vis.planned}`, ic: 'i-alert', m: 'late', t: `En retard : ${visTitle(vis)}`, d: `Prévu le ${fmtDay(vis.planned)}. Publie-le ou change sa date.`, vis });
  });
  if (setupDone < 5) out.push({ id: `kit-club-${setupDone}`, ic: 'i-palette', m: 'tpl', t: `Ton kit du club est rempli à ${setupDone}/5`, d: 'Logo, couleurs, partenaires, coureurs : chaque visuel sort ensuite tout seul à tes couleurs.', view: 'accueil' });
  KCK.duMois().forEach((k) => out.push({ id: `moment-${k.id}-${month}`, ic: 'i-layers', m: 'kits', t: `C’est le moment : ${k.nom}`, d: k.accroche, kit: k.id }));
  if (isFree() && usedCount() >= FREE_LIMIT) out.push({ id: 'quota', ic: 'i-card', m: 'late', t: 'Tes 3 visuels offerts sont utilisés', d: 'Passe au forfait Club pour des visuels illimités et sans filigrane.', view: 'abonnement' });
  if ((PCT.NEW || []).length) out.push({ id: `nouveaux-${PCT.NEW.join('-')}`, ic: 'i-sparkle', m: 'tpl', t: `${PCT.NEW.length} nouveaux modèles`, d: PCT.NEW.map((id) => PCT.TPL[id].nom).join(', '), view: 'nouveau' });
  return out;
}
function paintNotifs() {
  const list = notifList();
  const read = readSet();
  const unread = list.filter((n) => !read.has(n.id)).length;
  $$('[data-unread]').forEach((b) => { b.hidden = !unread; b.textContent = unread > 9 ? '9+' : unread; });
  $$('[data-unread-dot]').forEach((b) => { b.hidden = !unread; });
  $$('[data-notifs]').forEach((b) => b.setAttribute('aria-label', unread ? `Notifications, ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'));
  const ul = $('#notifs-list');
  ul.innerHTML = '';
  if (!list.length) { const li = document.createElement('li'); li.className = 'notifs__empty'; li.textContent = 'Rien de neuf pour l’instant.'; ul.append(li); }
  list.forEach((n) => {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button';
    b.className = `notif${read.has(n.id) ? '' : ' is-new'}`; b.dataset.m = n.m;
    b.innerHTML = `<span class="notif__ic"><svg aria-hidden="true"><use href="#${n.ic}"/></svg></span><span class="notif__txt"><b></b><span></span></span>`;
    b.querySelector('b').textContent = n.t;
    b.querySelector('.notif__txt span').textContent = n.d;
    if (!read.has(n.id)) { const s = document.createElement('span'); s.className = 'sr'; s.textContent = ' (non lue)'; b.querySelector('b').append(s); }
    b.addEventListener('click', () => {
      markRead([n.id]);
      closeLayer($('#notifs'));
      paintNotifs();
      if (n.kit) openKit(n.kit);
      else if (n.vis) openPlan(n.vis);
      else if (n.view) go(n.view);
    });
    li.append(b); ul.append(li);
  });
  $('#notifs-all').hidden = !unread;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-notifs]')) return;
  sideOpen(false);
  paintNotifs();
  openLayer($('#notifs'));
});
$('#notifs-all').addEventListener('click', () => { markRead(notifList().map((n) => n.id)); paintNotifs(); $('#notifs .modal__x').focus(); });

function paintAll() { paintClub(); paintHome(); paintRiders(); paintSponsors(); paintLibrary(); paintPlan(); paintKinds(); paintPhotos(); paintLogos(); paintTeam(); paintNotifs(); if (!$('#v-calendrier').hidden) paintCal(); }
paintAll();
document.body.classList.remove('is-booting');
go(location.hash.slice(1) || 'accueil');
// Lien direct vers un kit (?kit=course), par ex. depuis l'éditeur ou une notification
{ const k = new URLSearchParams(location.search).get('kit'); if (k && KCK.get(k)) openKit(k); }
})();
