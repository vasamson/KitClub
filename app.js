// KitClub — tableau de bord
// Les données du club sont gardées dans ce navigateur en attendant les comptes en ligne (Supabase).

// Pas connecté : retour à la page de connexion
if (!localStorage.getItem('pelocomm-session')) location.replace('connexion.html');

const KEY = 'pelocomm';
const defaults = { club: '', name: '', email: '', c1: '#2f55d4', c2: '#0f1b3d', colorsSet: false, logo: '', sponsors: [], partnerLogos: [], riders: [], members: [], visuals: [], plan: 'decouverte', created: 0 };

/* ---------- Forfaits (définis dans config.js) ---------- */
const FREE_LIMIT = PELOCOMM.freeLimit;
const isFree = () => !(PELOCOMM.offres[data.plan] || PELOCOMM.offres.decouverte).illimite;
const usedCount = () => Math.max(data.created || 0, (data.visuals || []).length);
let data;
try { data = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { data = { ...defaults }; }

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

function save(note) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    if (note) flash(note);
    return true;
  } catch {
    flash("Impossible d'enregistrer : le logo est peut-être trop lourd.", true);
    return false;
  }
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
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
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
  $('#me-name').textContent = data.name || 'Toi';
  $('#me-avatar').textContent = initials(data.name || 'Toi');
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
    del.addEventListener('click', () => { data.riders.splice(i, 1); save(); paintAll(); });
    td3.append(del);
    tr.append(td1, td2, td3);
    body.append(tr);
  });
  $('#riders-empty').hidden = data.riders.length > 0;
  $('.table').hidden = data.riders.length === 0;
}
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
  if (file.size > 1024 * 1024) { flash('Le logo dépasse 1 Mo.', true); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const old = data.logo;
    data.logo = reader.result;
    if (!save('Logo enregistré.')) data.logo = old;
    paintAll();
  };
  reader.readAsDataURL(file);
}
logoInput.addEventListener('change', () => readLogo(logoInput.files[0]));
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
drop.addEventListener('drop', (e) => readLogo(e.dataTransfer.files[0]));
$('#logo-remove').addEventListener('click', () => { data.logo = ''; logoInput.value = ''; save('Logo retiré.'); paintAll(); });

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
    b.addEventListener('click', () => { data.sponsors.splice(i, 1); save('Partenaire retiré.'); paintAll(); });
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
$('#invite-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = $('#invite-msg');
  msg.className = 'form-note is-error';
  msg.textContent = 'Le forfait Découverte inclut 1 utilisateur. Passe au forfait Club pour inviter 2 bénévoles.';
});

/* ---------- Abonnement ---------- */
const OFFRES = PELOCOMM.offres;
let billing = 'mois'; // forfait Club : au mois ou à l'année
const payMsg = (text, kind) => { const m = $('#pay-msg'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };

// Ouvre le lien de paiement Stripe de l'offre (réglé dans config.js)
function pay(key) {
  const linkKey = key === 'club' ? `club_${billing}` : key;
  const link = PELOCOMM.stripe[linkKey];
  if (!link) {
    payMsg('Le paiement en ligne ouvre très bientôt. En attendant, écris-nous pour activer ton forfait.');
    console.warn(`KitClub : lien Stripe « ${linkKey} » manquant dans config.js`);
    return;
  }
  const url = new URL(link);
  if (data.email) url.searchParams.set('prefilled_email', data.email);
  location.href = url.toString();
}

function offerCard(key) {
  const o = OFFRES[key];
  const card = document.createElement('article');
  card.className = `panel sub${key === 'club' ? ' sub--up' : ''}`;
  card.dataset.offre = key;
  const tag = key === 'club' ? '<p class="sub__tag sub__tag--blue">Recommandé</p>' : '<p class="sub__tag">&nbsp;</p>';
  const price = key === 'club'
    ? `<div class="billing" role="radiogroup" aria-label="Facturation"><button type="button" data-b="mois" class="${billing === 'mois' ? 'is-on' : ''}">Mensuel</button><button type="button" data-b="an" class="${billing === 'an' ? 'is-on' : ''}">Annuel <small>2 mois offerts</small></button></div>
       <p class="sub__price">${billing === 'an' ? '650&nbsp;€<small> /an</small>' : '65&nbsp;€<small> /mois</small>'}</p>`
    : `<p class="sub__price">${o.prix.replace(' ', '&nbsp;')}<small> ${o.detail.startsWith('par') ? '/' + o.detail.replace('par ', '') : ''}</small></p>`;
  card.innerHTML = `${tag}<h2>${o.nom}</h2>${price}<ul>${o.liste.map((t) => `<li>${t}</li>`).join('')}</ul><button class="pill${key === 'club' ? '' : ' pill--line'}" type="button">Choisir ${o.nom}</button>`;
  card.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { billing = b.dataset.b; paintPlan(); }));
  card.querySelector('.pill').addEventListener('click', () => pay(key));
  return card;
}

function paintPlan() {
  const cur = OFFRES[data.plan] || OFFRES.decouverte;
  $('#side-plan').textContent = data.plan === 'testeur' ? 'Club testeur' : data.plan === 'admin' ? 'Administrateur' : `Forfait ${cur.nom}`;
  $('#cur-name').textContent = cur.nom;
  $('#cur-price').innerHTML = `${cur.prix.replace(' ', '&nbsp;')}<small> ${cur.detail}</small>`;
  const ul = $('#cur-list');
  ul.innerHTML = '';
  cur.liste.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
  const grid = $('#offers');
  grid.innerHTML = '';
  ['club', 'pro', 'organisateur'].filter((k) => data.plan !== 'admin' && k !== data.plan && !(k === 'club' && data.plan === 'testeur'))
    .forEach((k) => grid.append(offerCard(k)));
  const wanted = new URLSearchParams(location.search).get('offre');
  const card = wanted && grid.querySelector(`[data-offre="${wanted}"]`);
  if (card) card.classList.add('is-wanted');
  $('#code-panel').hidden = !isFree();
}

// Retour de Stripe : tableau-de-bord.html?paiement=club_mois
// (à sécuriser avec une vérification côté serveur quand Supabase sera branché)
const paid = new URLSearchParams(location.search).get('paiement');
if (paid && PELOCOMM.paiements[paid]) {
  data.plan = PELOCOMM.paiements[paid];
  save();
  history.replaceState(null, '', location.pathname + '#abonnement');
  setTimeout(() => payMsg(`Paiement reçu, merci ! Ton forfait ${OFFRES[data.plan].nom} est actif.`, 'ok'));
}

$('#code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('#code');
  const msg = $('#code-msg');
  const code = input.value.trim().toUpperCase();
  if ((PELOCOMM.adminCodes || []).includes(code)) {
    data.plan = 'admin';
    save();
    paintAll();
    payMsg('Accès administrateur activé : tout est illimité.', 'ok');
  } else if (PELOCOMM.testerCodes.includes(code)) {
    data.plan = 'testeur';
    save();
    paintAll();
    payMsg('Bienvenue parmi les clubs testeurs ! Tes visuels sont illimités.', 'ok');
  } else {
    msg.className = 'form-note is-error';
    msg.textContent = 'Ce code ne fonctionne pas. Vérifie l’e-mail reçu.';
  }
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
  PCT.render(cv, mv, kitFor(), 0.3).catch(() => {});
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
  lib.innerHTML = '';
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
      if (!confirm('Supprimer ce visuel ?')) return;
      data.visuals.splice(i, 1);
      save();
      paintAll();
    });
    actions.append(open, del);
    card.append(actions);
    lib.append(card);
  });
  $('#lib-empty').hidden = list.length > 0;

  const home = $('#lib-home');
  home.innerHTML = '';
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
$('#logout').addEventListener('click', () => { localStorage.removeItem('pelocomm-session'); });

/* ---------- Démarrage ---------- */
/* ---------- Créer un visuel : les modèles, avec leur aperçu ---------- */
function paintKinds() {
  const box = $('#kinds-app');
  box.innerHTML = '';
  PCT.LIST.forEach((id) => {
    const t = PCT.TPL[id];
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.openNew = id;
    const cv = document.createElement('canvas');
    const name = document.createElement('b'); name.textContent = t.nom;
    const desc = document.createElement('span'); desc.textContent = t.desc;
    b.append(cv, name, desc);
    box.append(b);
    PCT.render(cv, { tpl: id, format: 'post', placeholder: true, photos: [], text: PCT.defaults(id), style: {}, paste: '1  MARTIN Léo  Club\n2  BERNARD Tom  AC\n3  PETIT Hugo  Club', selected: [] }, kitFor(), 0.3).catch(() => {});
  });
}

/* ---------- Photothèque ---------- */
async function paintPhotos() {
  const grid = $('#photos-grid');
  const list = await PCPhotos.list('photo');
  grid.innerHTML = '';
  list.forEach((p) => {
    const fig = document.createElement('figure'); fig.className = 'photo';
    const img = document.createElement('img'); img.alt = p.name || ''; img.src = URL.createObjectURL(p.blob);
    const del = document.createElement('button'); del.type = 'button'; del.className = 'photo__del';
    del.setAttribute('aria-label', 'Supprimer la photo'); del.innerHTML = '<svg><use href="#i-trash"/></svg>';
    del.addEventListener('click', async () => {
      if (!confirm('Supprimer cette photo ? Les visuels qui l’utilisent la perdront.')) return;
      await PCPhotos.remove(p.id); paintPhotos();
    });
    fig.append(img, del); grid.append(fig);
  });
  $('#photos-empty').hidden = list.length > 0;
}
$('#ph-file').addEventListener('change', async (e) => {
  const msg = $('#ph-msg'); msg.className = 'form-note'; msg.textContent = 'Ajout en cours…';
  for (const f of e.target.files) { try { await PCPhotos.add(f); } catch (err) { msg.className = 'form-note is-error'; msg.textContent = err.message; } }
  e.target.value = '';
  if (!msg.classList.contains('is-error')) msg.textContent = (await PCPhotos.isPersistent()) ? 'Photos ajoutées.' : 'Photos ajoutées pour cette session : ouvre le site avec Live Server pour qu’elles soient gardées.';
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
    del.addEventListener('click', () => { data.partnerLogos = data.partnerLogos.filter((x) => x !== id); PCPhotos.remove(id); save('Logo retiré.'); paintLogos(); });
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

function paintAll() { paintClub(); paintHome(); paintRiders(); paintSponsors(); paintLibrary(); paintPlan(); paintKinds(); paintPhotos(); paintLogos(); }
paintAll();
go(location.hash.slice(1) || 'accueil');
