// KitClub — tableau de bord
// Les données du club sont rangées en ligne (Supabase, voir cloud.js).

(async () => {
const defaults = { club: '', name: '', email: '', c1: '#2f55d4', c2: '#0f1b3d', colorsSet: false, logo: '', sponsors: [], partnerLogos: [], riders: [], members: [], visuals: [], plan: 'decouverte', created: 0 };

/* ---------- Forfaits (définis dans config.js) ---------- */
const FREE_LIMIT = KITCLUB.freeLimit;
const isFree = () => !(KITCLUB.offres[data.plan] || KITCLUB.offres.decouverte).illimite;
const usedCount = () => Math.max(data.created || 0, (data.visuals || []).length);
// Anciens noms de catégories FFC : Junior, Cadet, Minime deviennent U19, U17, U15 (enregistré à la prochaine sauvegarde)
const OLD_CAT = { Junior: 'U19', Juniors: 'U19', Cadet: 'U17', Cadets: 'U17', Minime: 'U15', Minimes: 'U15' };
function fixCats(d) { (d.riders || []).forEach((r) => { if (OLD_CAT[r.cat]) r.cat = OLD_CAT[r.cat]; }); }
let data;
try { data = { ...defaults, ...(await KC.load()) }; fixCats(data); } catch (err) {
  const full = /complet/.test(err.message || '');
  if (err.message === 'sans club' || full) {
    // Bénévole retiré du club, invitation annulée ou club complet : message clair, pas de club vide créé
    const box = document.createElement('main'); box.className = 'verif is-ko';
    const t = document.createElement('h1'); t.textContent = full ? 'Le club qui t’invite est complet' : 'Ton compte n’est rattaché à aucun club';
    const p = document.createElement('p'); p.textContent = full
      ? 'Ton invitation est bien là, mais toutes les places du forfait de ce club sont prises. Demande à l’administrateur du club de libérer une place (ou de passer à un forfait avec plus d’utilisateurs), puis reconnecte-toi.'
      : `Aucune invitation n’attend l’adresse de ce compte : elle a peut-être été annulée, envoyée à une autre adresse, ou tu as été retiré du club. Demande à l’administrateur de ton club de t’inviter avec cette adresse, puis reconnecte-toi.`;
    const out = document.createElement('button'); out.type = 'button'; out.className = 'pill pill--line'; out.textContent = 'Se déconnecter';
    out.addEventListener('click', async () => { await KC.signOut(); location.replace('connexion.html'); });
    box.append(t, p, out);
    document.body.replaceChildren(box);
    document.body.className = 'auth-body';
    return;
  }
  if (err.message !== 'non connecté') {
    console.error(err);
    document.body.insertAdjacentHTML('afterbegin', '<p style="position:fixed;inset:auto 16px 16px;z-index:99;padding:14px 18px;border-radius:14px;background:#1d1d1f;color:#fff;font-size:14px">Impossible de charger ton club. Vérifie ta connexion internet puis recharge la page.</p>');
  }
  return;
}

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Lien « Pilotage » (les chiffres de KitClub) : visible uniquement pour le compte du patron
KC.sb?.rpc('is_site_owner').then(({ data: owner }) => { if (owner === true) $$('[data-pilot]').forEach((n) => { n.hidden = false; }); });

// Invitation d'un autre club reçue alors qu'on a déjà son propre club gratuit : proposer de le rejoindre
if (data.role === 'admin' && data.plan === 'decouverte') {
  KC.pendingInvite().then((inv) => {
    if (!inv) return;
    const bar = document.createElement('div'); bar.className = 'invite-bar'; bar.setAttribute('role', 'status');
    const p = document.createElement('p');
    p.innerHTML = '<b></b> t’invite à rejoindre son équipe sur KitClub.';
    p.querySelector('b').textContent = inv.club;
    const go = document.createElement('button'); go.type = 'button'; go.className = 'pill'; go.textContent = 'Rejoindre ce club';
    const msg = document.createElement('p'); msg.className = 'form-note';
    go.addEventListener('click', async () => {
      if (!confirm(`Rejoindre « ${inv.club} » ? Ton club actuel « ${data.club || 'Mon club'} » sera supprimé, avec ses visuels, son effectif et ses photos.`)) return;
      UX.busy(go, true, 'Un instant…');
      try { await KC.switchToInvite(inv.id); location.reload(); } catch (e) {
        UX.busy(go, false);
        msg.className = 'form-note is-error';
        msg.textContent = /bénévoles|payant|complet/.test(e.message || '') ? e.message : 'Impossible pour le moment. Vérifie ta connexion et réessaie.';
      }
    });
    bar.append(p, go, msg);
    $('main.main')?.prepend(bar);
  });
}

// Enregistre en ligne, regroupé : une frappe au clavier ne déclenche pas un envoi à chaque lettre
let saveT, retryT, unsaved = false, retryDelay = 5000;
function save(note) {
  unsaved = true;
  clearTimeout(saveT); clearTimeout(retryT);
  saveT = setTimeout(() => {
    saveT = null;
    KC.saveKit(data)
      .then(() => {
        unsaved = false; retryDelay = 5000;
        if (note) flash(note); paintRiders();
      })
      .catch((err) => {
        // Pas de réseau ou serveur indisponible : on garde les changements et on réessaie tout seul
        console.error(err);
        const offline = !navigator.onLine || err instanceof TypeError || /fetch|network|timeout/i.test(err?.message || '');
        if (!offline) { unsaved = false; flash('Enregistrement refusé. Recharge la page et réessaie.', true); return; }
        flash('Pas de connexion : tes changements sont gardés, nouvel essai dans un instant.', true, true);
        retryT = setTimeout(() => save(note), retryDelay);
        retryDelay = Math.min(retryDelay * 2, 60000);
      });
  }, 400);
  return true;
}
// Retour du réseau : on renvoie tout de suite
window.addEventListener('online', () => { if (unsaved) { retryDelay = 5000; save('Enregistré.'); } });
// Quitter la page avec des changements pas encore en ligne : le navigateur demande confirmation
window.addEventListener('beforeunload', (e) => { if (unsaved) { e.preventDefault(); e.returnValue = ''; } });
let flashT;
function flash(text, bad, stay) {
  const el = $('#saved');
  if (!el) return;
  el.textContent = text;
  el.style.color = bad ? '#e30000' : '';
  clearTimeout(flashT);
  if (!stay) flashT = setTimeout(() => { el.textContent = ''; }, 2400);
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
  menuOpen(false);
  if (name === 'kits') paintKits();
  if (name === 'photos' && photosList) renderDam();
  if (name === 'calendrier') paintCal();
  if (name === 'palmares') paintPalmares();
  if (name === 'kit') paintKitLive();
  if (name === 'nouveau') paintSuggest();
  if (name === 'orga' && window.Orga) Orga.open({ data, flash });
  if (name === 'compte') paintInvoices();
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
  $('#cs-name').textContent = clubName();
  const prev = $('#logo-preview');
  const csLogo = $('#cs-logo');
  [csLogo].forEach((el) => {
    el.style.backgroundImage = data.logo ? `url("${data.logo}")` : '';
    el.textContent = data.logo ? '' : initials(clubName());
    el.classList.toggle('has-img', !!data.logo);
  });
  prev.style.backgroundImage = data.logo ? `url("${data.logo}")` : '';
  prev.classList.toggle('has-img', !!data.logo);
  $('#logo-remove').hidden = !data.logo;
  $('#hello-name').textContent = data.name ? `, ${data.name}` : '';
  paintKitLive();
}

/* ---------- Réglages du club : où en est chaque partie (pastilles du menu) ---------- */
function paintKitLive() {
  const inf = data.info || {};
  const done = { id: !!data.logo, col: !!data.colorsSet, sp: (data.sponsors || []).length > 0 };
  if (data.hasInfo) done.net = !!(inf.instagram || inf.facebook || inf.website || inf.city);
  $('#kx-ok-id').classList.toggle('is-done', done.id); $('#kx-ok-col').classList.toggle('is-done', done.col); $('#kx-ok-sp').classList.toggle('is-done', done.sp);
  $('#kx-ok-net').classList.toggle('is-done', !!done.net);
  const total = Object.keys(done).length;
  const n = Object.values(done).filter(Boolean).length;
  const pct = Math.round((n / total) * 100);
  $('#kx-pct').textContent = pct;
  $('#kx-score-txt').textContent = n === total ? 'Tout est rempli : tes visuels sont complets.' : `${n} partie${n > 1 ? 's' : ''} sur ${total} remplie${n > 1 ? 's' : ''}.`;
  $('#kx-score').style.width = `${Math.max(4, pct)}%`;
}
// Menu : va à la partie choisie
document.querySelectorAll('.cset__link').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.cset__link').forEach((x) => x.classList.toggle('is-on', x === b));
  document.getElementById(b.dataset.cs).scrollIntoView({ behavior: 'smooth', block: 'start' });
}));

/* ---------- Accueil ---------- */
const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
$('#today').textContent = today.charAt(0).toUpperCase() + today.slice(1);

let setupDone = 0;
let lastUnread = 0;
$$('.topbell').forEach((b) => b.addEventListener('animationend', () => b.classList.remove('is-ring')));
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
  // Frise : la prochaine étape à faire ressort
  const nextLi = [...$$('#todo li')].find((li) => !li.classList.contains('is-done'));
  $$('#todo li').forEach((li) => li.classList.toggle('is-next', li === nextLi));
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
// Une couleur par catégorie, pour repérer les groupes d'un coup d'œil
const CAT_COLOR = { 'Élite': '#2443CB', 'Open 1': '#5b5bd6', 'Open 2': '#5b5bd6', 'Open 3': '#5b5bd6', Access: '#0e7490', U19: '#1f8a4c', U17: '#e8590c', U15: '#d6336c', U13: '#c2410c', U11: '#b45309', U9: '#b45309', U7: '#b45309', 'Féminine': '#a23fd1' };
function paintRiders() {
  const body = $('#riders-body');
  body.innerHTML = '';
  data.riders.forEach((r) => {
    const li = document.createElement('li');
    li.className = 'rl';
    li.style.setProperty('--k', CAT_COLOR[r.cat] || '#6e6e73');
    li.innerHTML = `<button type="button" class="rl__pic"><span class="rl__ini"></span><span class="rl__cam" aria-hidden="true"><svg><use href="#i-camera"/></svg></span></button>
      <div class="rl__txt"><b></b><span class="rl__sub"><span class="rl__cat"></span></span></div>
      <button class="icon-btn rl__edit" type="button"><svg aria-hidden="true"><use href="#i-pen"/></svg></button>
      <button class="icon-btn rl__del" type="button"><svg aria-hidden="true"><use href="#i-trash"/></svg></button>`;
    const pic = li.querySelector('.rl__pic');
    pic.setAttribute('aria-label', `${r.photo ? 'Changer la photo de' : 'Ajouter une photo à'} ${r.first} ${r.last}`);
    li.querySelector('.rl__ini').textContent = initials(`${r.first} ${r.last}`);
    if (r.photo) {
      KC.photoThumb(r.photo).then((url) => {
        if (!url) return;
        const img = document.createElement('img'); img.alt = ''; img.src = url;
        pic.prepend(img); li.classList.add('has-photo');
      }).catch(() => {});
    }
    pic.addEventListener('click', () => riderPhoto(r));
    li.querySelector('.rl__txt b').textContent = `${r.first} ${r.last.toUpperCase()}`;
    li.querySelector('.rl__cat').textContent = r.cat;
    // Retirer un coureur : réservé à l'administrateur (règle aussi vérifiée par la base)
    if (data.role !== 'admin') li.querySelector('.rl__del').remove();
    const ed = li.querySelector('.rl__edit');
    ed.setAttribute('aria-label', `Modifier ${r.first} ${r.last}`);
    ed.addEventListener('click', () => editRider(r));
    const del = li.querySelector('.rl__del') || document.createElement('button'); // bouton absent pour un bénévole
    del.setAttribute('aria-label', `Retirer ${r.first} ${r.last}`);
    del.addEventListener('click', () => {
      data.riders.splice(data.riders.indexOf(r), 1); save(); paintAll();
      UX.undo(`${r.first} ${r.last} retiré de l’effectif.`, {
        // Remis comme un nouveau coureur (l'ancien a été effacé en ligne), avec sa photo
        restore: () => { delete r.id; data.riders.push(r); data.riders.sort((a, b) => a.last.localeCompare(b.last, 'fr')); save(); paintAll(); },
      });
    });
    body.append(li);
  });
  const n = data.riders.length;
  $('#riders-n').textContent = n ? `${n} coureur${n > 1 ? 's' : ''}` : '';
  $('#riders-big').textContent = n;
  const cats = new Set(data.riders.map((r) => r.cat).filter(Boolean)).size;
  $('#riders-cats').textContent = n ? `${n > 1 ? 'coureurs' : 'coureur'} dans ${cats} catégorie${cats > 1 ? 's' : ''}. KitClub les repère dans les classements.` : 'Ajoute tes coureurs pour qu’ils soient repérés dans les classements.';
  $('#riders-empty').hidden = n > 0;
  body.hidden = !n;
  $('#riders-head').hidden = !n;
}

// Choisir le portrait d'un coureur : nouvelle photo (rangée aussi dans la médiathèque) ou photo existante
let rpRider = null;
// Coureur mineur : le club confirme une fois qu'il a l'accord des parents (souvent donné avec la licence)
// Mineur : U19 et moins, ou une catégorie libre qui le dit (UFOLEP, FSGT, anciens noms)
const isMinor = (cat) => {
  const c = String(cat || '').toLowerCase();
  const u = c.match(/\bu\s?(\d{1,2})\b/);
  if (u) return +u[1] <= 19;
  return /junior|cadet|minime|benjamin|pupille|poussin|pr[ée]-licenci|[ée]cole de v[ée]lo|moins de 1\d/.test(c);
};
const minorKey = (r) => `kc-minor-ok-${r.id || `${r.first}|${r.last}`}`;
let minorNext = null;
$('#minor-ok').addEventListener('click', () => {
  const go = minorNext; minorNext = null;
  closeLayer($('#minor'));
  if (go) go();
});
function riderPhoto(r) {
  if (!isMinor(r.cat) || r.minorOk || localStorage.getItem(minorKey(r))) { openRiderPhoto(r); return; }
  $('#minor-txt').textContent = `${r.first} est en catégorie ${r.cat}. En validant, tu confirmes que le club a l’accord de ses parents pour publier sa photo, son nom et ses résultats, par exemple via la licence ou la fiche d’inscription. Tu peux retirer la photo à tout moment.`;
  minorNext = async () => {
    localStorage.setItem(minorKey(r), new Date().toISOString());
    r.minorOk = new Date().toISOString();
    openRiderPhoto(r);
    // Gardé en ligne pour tout le club (si la base a la colonne) ; sinon l'accord reste noté sur cet appareil
    try { if (!r.id) await KC.saveKit(data); await KC.setRiderMinorOk(r.id); } catch (err) { console.warn('Accord parental non enregistré en ligne', err); }
  };
  openLayer($('#minor'), $('#minor-ok'));
}
async function openRiderPhoto(r) {
  rpRider = r;
  $('#rphoto-title').textContent = `Photo de ${r.first} ${r.last.toUpperCase()}`;
  $('#rphoto-del').hidden = !r.photo;
  $('#rphoto-busy').hidden = true;
  const grid = $('#rphoto-grid');
  grid.innerHTML = '';
  openLayer($('#rphoto'));
  if (!photosList) { try { photosList = await PCPhotos.list('photo'); } catch { photosList = []; } }
  $('#rphoto-lib-label').hidden = !photosList.length;
  photosList.slice(0, 60).forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rp-item';
    if (p.id === r.photo) b.classList.add('is-on');
    b.setAttribute('aria-label', 'Choisir cette photo');
    const img = document.createElement('img'); img.alt = ''; b.append(img);
    PCPhotos.thumb(p).then((u) => { img.src = u; }).catch(() => {});
    b.addEventListener('click', () => setRiderPhoto(p.id));
    grid.append(b);
  });
}
async function setRiderPhoto(id) {
  const r = rpRider;
  if (!r) return;
  try {
    if (!r.id) await KC.saveKit(data);
    await KC.setRiderPhoto(r.id, id);
    r.photo = id;
    closeLayer($('#rphoto'));
    paintRiders();
    UX.toast(id ? 'Photo enregistrée.' : 'Photo retirée.');
  } catch (err) {
    console.error(err);
    UX.toast('Enregistrement impossible. Vérifie ta connexion.', true);
  }
}
$('#rphoto-del').addEventListener('click', () => setRiderPhoto(null));
$('#rphoto-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  $('#rphoto-busy').hidden = false;
  try {
    const id = await PCPhotos.add(file, 'photo');
    photosList = null;
    await setRiderPhoto(id);
    paintPhotos();
  } catch (err) {
    UX.toast(err.message || 'L’envoi de la photo a échoué.', true);
  }
  $('#rphoto-busy').hidden = true;
});
$('#riders-first')?.addEventListener('click', () => $('#r-first').focus());
// Catégories : listes de la FFC, ou « Autre » pour une catégorie libre (UFOLEP, FSGT…)
const catSel = () => $('#r-cat');
function showOther(on, val = '') {
  $('#r-other-wrap').hidden = !on;
  $('#r-other').required = on;
  $('#r-other').value = val;
}
catSel().addEventListener('change', () => { const on = catSel().value === 'autre'; showOther(on); if (on) $('#r-other').focus(); });
function setCat(cat) {
  const known = [...catSel().options].some((o) => o.value === cat && cat !== 'autre');
  catSel().value = known ? cat : 'autre';
  showOther(!known, known ? '' : cat);
}
const readCat = () => (catSel().value === 'autre' ? $('#r-other').value.trim().slice(0, 30) : catSel().value);
// Modifier un coureur : le formulaire d'ajout se remplit avec ses informations
let editing = null;
function editRider(r) {
  const f = $('#rider-form');
  editing = r;
  f.first.value = r.first; f.last.value = r.last; setCat(r.cat);
  $('#rider-submit').textContent = 'Enregistrer';
  $('#rider-cancel').hidden = false;
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  f.first.focus();
}
function stopEdit() {
  const f = $('#rider-form');
  editing = null;
  f.first.value = ''; f.last.value = '';
  if (catSel().value === 'autre') setCat('Élite');
  $('#rider-submit').textContent = 'Ajouter le coureur';
  $('#rider-cancel').hidden = true;
}
$('#rider-cancel').addEventListener('click', stopEdit);
$('#rider-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const first = f.first.value.trim();
  const last = f.last.value.trim();
  const cat = readCat();
  if (!first || !last || !cat) return;
  if (editing && data.riders.includes(editing)) {
    Object.assign(editing, { first, last, cat });
    UX.toast(`${first} ${last} modifié.`);
  } else data.riders.push({ first, last, cat });
  data.riders.sort((a, b) => a.last.localeCompare(b.last, 'fr'));
  save();
  stopEdit();
  f.first.focus();
  paintAll();
});

/* ---------- Kit du club ---------- */
// Réseaux et infos (visible une fois le SQL du 11 décembre lancé)
if (data.hasInfo) {
  data.info = data.info || {};
  $('#cs-net').hidden = false; $('#cs-net-link').hidden = false;
  const disc = $('#k-disc');
  const paintDisc = () => disc.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === data.info.discipline; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  disc.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    data.info.discipline = data.info.discipline === b.dataset.v ? '' : b.dataset.v;
    paintDisc(); save('Discipline enregistrée.'); paintKitLive();
  });
  paintDisc();
  // Nettoyage : @ retiré, liens complétés en https://, rien d'autre que des liens web
  const clean = {
    city: (v) => v.replace(/\s+/g, ' ').trim(),
    instagram: (v) => v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, '').replace(/\s+/g, ''),
    facebook: (v) => { v = v.trim(); if (/^(www\.)?(facebook|fb)\.com\//i.test(v)) v = `https://${v}`; return /^[a-z]+:/i.test(v) && !/^https?:\/\//i.test(v) ? '' : v; },
    website: (v) => { v = v.trim(); if (!v) return ''; if (!/^[a-z]+:/i.test(v)) v = `https://${v}`; return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v) ? v : ''; },
  };
  [['k-city', 'city', true], ['k-insta', 'instagram', true], ['k-fb', 'facebook', false], ['k-web', 'website', false]].forEach(([id, k, live]) => {
    const input = $('#' + id);
    input.value = data.info[k] || '';
    if (live) input.addEventListener('input', () => { data.info[k] = clean[k](input.value); save(); paintKitLive(); });
    input.addEventListener('change', () => {
      const v = clean[k](input.value);
      if (input.value.trim() && !v) { flash(k === 'website' ? 'Adresse du site non valide. Exemple : monclub.fr' : 'Lien non valide.', true); return; }
      input.value = v; data.info[k] = v; save('Enregistré.'); paintKitLive();
    });
  });
}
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
$('#k-swap').addEventListener('click', () => {
  [data.c1, data.c2] = [data.c2, data.c1];
  data.colorsSet = true;
  ['c1', 'c2'].forEach((k) => { $('#k-' + k).value = data[k]; $('#k-' + k + '-txt').textContent = data[k].toUpperCase(); });
  save('Couleurs inversées.');
  paintClub();
  paintHome();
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
drop.addEventListener('drop', (e) => { if (data.role === 'admin') readLogo(e.dataTransfer.files[0]); });

// Bénévole : nom, logo, couleurs et réseaux du club en lecture seule (la base le vérifie aussi).
// Les partenaires et l'effectif restent modifiables par tous.
if (data.role !== 'admin') {
  ['#cs-id', '#cs-col', '#cs-net'].forEach((sel) => {
    const box = $(sel);
    if (box) box.querySelectorAll('input, button, select, textarea').forEach((x) => { x.disabled = true; });
  });
  drop.setAttribute('aria-disabled', 'true'); drop.style.pointerEvents = 'none'; drop.style.opacity = '.55';
  const note = document.createElement('p'); note.className = 'form-note';
  note.textContent = 'Le nom, le logo, les couleurs et les réseaux du club sont réservés à l’administrateur. Tu peux ajouter les partenaires et les coureurs.';
  $('#v-kit .cset')?.before(note);
}
$('#logo-remove').addEventListener('click', () => {
  data.logo = ''; logoInput.value = ''; paintAll();
  KC.clearLogo().then(() => flash('Logo retiré.')).catch(() => flash('Impossible de retirer le logo.', true));
});

/* ---------- Palmarès : calculé à partir des classements collés dans les visuels ---------- */
// Chaque visuel Podium / Résultats garde le classement collé : on y relit les places des coureurs du club.
// Victoire = 1re place. Une même course utilisée dans plusieurs visuels ne compte qu'une fois.
const pmNorm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const seasonOf = (d) => (d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear());
let pmSeason = 0;
let pmOpen = false;
function palmares() {
  const defV = PCT.defaults('victoire');
  // Coureur du club correspondant à un nom du classement : nom ET prénom si possible
  // (deux frères Martin ne sont plus confondus), sinon le nom seul s'il est unique dans l'effectif
  const word = (w, name) => w && new RegExp(`(^|[^a-z])${pmNorm(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(pmNorm(name));
  const own = (name) => {
    const byLast = data.riders.filter((r) => r.last && word(r.last, name));
    return byLast.find((r) => word(r.first, name)) || (byLast.length === 1 ? byLast[0] : undefined);
  };
  const best = new Map();
  (data.visuals || []).forEach((vis) => {
    const date = new Date(vis.createdAt || vis.updatedAt || 0);
    if (!date.getTime()) return;
    const slides = Array.isArray(vis.slides) && vis.slides.length ? vis.slides : [PCT.migrate(vis)];
    slides.forEach((sl) => {
      const t = sl.text || {};
      const course = (t.course || '').trim();
      let rows = [];
      if ((sl.tpl === 'podium' || sl.tpl === 'resultats') && (sl.paste || '').trim()) {
        rows = PCT.parseRanking(sl.paste, data.riders, data.club).filter((e) => e.club && e.rank <= 50)
          .map((e) => ({ rank: e.rank, name: [e.first, e.last].filter(Boolean).join(' '), cat: e.cat }));
      } else if (sl.tpl === 'victoire' && (t.coureur || '').trim() && !(t.coureur === defV.coureur && course === defV.course)) {
        rows = [{ rank: 1, name: t.coureur.trim(), cat: '' }];
      }
      rows.forEach((r) => {
        const rider = own(r.name);
        const name = rider ? `${rider.first} ${PCT.cap(rider.last)}` : r.name;
        // Saison de la course si sa date est connue, sinon celle de la création du visuel
        const race = /^\d{4}-\d{2}-\d{2}$/.test(t.jour || '') ? new Date(`${t.jour}T12:00:00`) : null;
        const season = seasonOf(race || date);
        const key = `${season}|${pmNorm(course) || vis.id}|${pmNorm(name)}`;
        const cur = best.get(key);
        if (cur && cur.rank <= r.rank) return;
        best.set(key, { season, course: course || 'Course sans nom', courseKey: pmNorm(course) || vis.id, rank: r.rank, name, cat: (rider && rider.cat) || r.cat || '', date: race || date, id: vis.id });
      });
    });
  });
  return [...best.values()];
}
function paintPalmares() {
  const all = palmares();
  const seasons = [...new Set(all.map((e) => e.season))].sort((a, b) => b - a);
  if (!seasons.includes(pmSeason)) pmSeason = seasons[0] || PCT.season();
  const list = all.filter((e) => e.season === pmSeason);
  const empty = !all.length;
  $('#pm-body').hidden = empty;
  $('#pm-empty').hidden = !empty;
  const sw = $('#pm-season');
  sw.hidden = seasons.length < 2;
  sw.innerHTML = '';
  seasons.forEach((y) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `Saison ${y}`;
    b.setAttribute('aria-pressed', String(y === pmSeason));
    b.addEventListener('click', () => { pmSeason = y; pmOpen = false; paintPalmares(); });
    sw.append(b);
  });
  if (empty) return;

  // Chiffres de la saison (et ce qui s'est ajouté ce mois-ci)
  const now = new Date();
  const thisMonth = (e) => e.date.getMonth() === now.getMonth() && e.date.getFullYear() === now.getFullYear();
  const count = (f, arr = list) => arr.filter(f).length;
  const courses = new Set(list.map((e) => e.courseKey));
  const coursesMonth = new Set(list.filter(thisMonth).map((e) => e.courseKey));
  const stats = [
    { n: count((e) => e.rank === 1), m: count((e) => e.rank === 1, list.filter(thisMonth)), l: ['victoire', 'victoires'], ic: 'trophy', c: '#c98a00', b: '#fff4d6' },
    { n: count((e) => e.rank <= 3), m: count((e) => e.rank <= 3, list.filter(thisMonth)), l: ['podium', 'podiums'], ic: 'star', c: '#2443CB', b: '#e2edff' },
    { n: count((e) => e.rank <= 10), m: count((e) => e.rank <= 10, list.filter(thisMonth)), l: ['dans les 10 premiers', 'dans les 10 premiers'], ic: 'check', c: '#1f8a4c', b: '#dcf5e8' },
    { n: courses.size, m: coursesMonth.size, l: ['course', 'courses'], ic: 'flag', c: '#d6336c', b: '#ffe1ec' },
  ];
  const box = $('#pm-stats'); box.innerHTML = '';
  stats.forEach((st) => {
    const d = document.createElement('div'); d.className = 'pm-stat'; d.style.setProperty('--c', st.c); d.style.setProperty('--b', st.b);
    d.innerHTML = `<span class="pm-stat__ic" aria-hidden="true"><svg><use href="#i-${st.ic}"/></svg></span><b></b><span></span><small></small>`;
    d.querySelector('b').textContent = st.n;
    d.querySelector('span:not(.pm-stat__ic)').textContent = st.l[st.n > 1 ? 1 : 0];
    d.querySelector('small').textContent = st.m ? `+${st.m} ce mois-ci` : '';
    box.append(d);
  });

  // Classement interne : victoire 3 pts, 2e-3e 2 pts, 4e-10e 1 pt
  const by = new Map();
  list.forEach((e) => {
    const k = pmNorm(e.name);
    const r = by.get(k) || { name: e.name, cat: e.cat, v: 0, p: 0, t: 0, pts: 0, n: 0 };
    r.n++; if (!r.cat && e.cat) r.cat = e.cat;
    if (e.rank === 1) r.v++;
    if (e.rank <= 3) r.p++;
    if (e.rank <= 10) r.t++;
    r.pts += e.rank === 1 ? 3 : e.rank <= 3 ? 2 : e.rank <= 10 ? 1 : 0;
    by.set(k, r);
  });
  const riders = [...by.values()].sort((a, b) => b.pts - a.pts || b.v - a.v || b.p - a.p || b.n - a.n || a.name.localeCompare(b.name));
  const top = riders[0] ? Math.max(1, riders[0].pts) : 1;
  const ol = $('#pm-rank'); ol.innerHTML = '';
  const tints = [data.c1 || '#0071e3', '#2443CB', '#1f8a4c', '#a23fd1', '#e8590c', '#0e7490', '#d6336c', '#5b5bd6'];
  riders.slice(0, pmOpen ? riders.length : 5).forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="pm-pos${i < 3 ? ` pm-pos--${i + 1}` : ''}">${i + 1}</span><span class="pm-av" aria-hidden="true"></span><div class="pm-who"><b></b><small></small></div><div class="pm-nums"><span title="Victoires"><b>${r.v}</b> V</span><span title="Podiums"><b>${r.p}</b> P</span><span title="Top 10"><b>${r.t}</b> T10</span></div><div class="pm-pts"><span class="pm-bar"><i style="width:${Math.round((r.pts / top) * 100)}%"></i></span><b>${r.pts}</b> pts</div>`;
    const av = li.querySelector('.pm-av'); av.textContent = initials(r.name); av.style.setProperty('--a', tints[i % tints.length]);
    li.querySelector('.pm-who b').textContent = r.name;
    li.querySelector('.pm-who small').textContent = [r.cat, `${r.n} résultat${r.n > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
    ol.append(li);
  });
  const more = $('#pm-all');
  more.hidden = riders.length <= 5;
  more.textContent = pmOpen ? 'Voir moins' : `Voir les ${riders.length} coureurs`;
  more.onclick = () => { pmOpen = !pmOpen; paintPalmares(); };

  // Derniers résultats (un clic ouvre le visuel d'où vient le résultat)
  const ul = $('#pm-feed'); ul.innerHTML = '';
  const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  [...list].sort((a, b) => b.date.toDateString() !== a.date.toDateString() ? b.date - a.date : a.rank - b.rank).slice(0, 6).forEach((e) => {
    const li = document.createElement('li');
    const a = document.createElement('a'); a.href = `editeur.html?id=${encodeURIComponent(e.id)}`;
    a.innerHTML = `<span class="pm-medal${e.rank <= 3 ? ` pm-medal--${e.rank}` : ''}">${e.rank}<sup>${e.rank === 1 ? 'er' : 'e'}</sup></span><div><b></b><span></span></div><time></time>`;
    a.querySelector('div b').textContent = e.name;
    a.querySelector('div span').textContent = [e.course, e.cat && !e.course.includes('·') ? e.cat : ''].filter(Boolean).join(' · ');
    a.querySelector('time').textContent = fmt.format(e.date);
    li.append(a); ul.append(li);
  });
  $('#pm-src').textContent = `D’après ${courses.size} course${courses.size > 1 ? 's' : ''} relevée${courses.size > 1 ? 's' : ''} dans tes visuels. Supprimer un visuel retire ses résultats.`;

  // Visuels pré-remplis
  const v = stats[0].n; const p = stats[1].n; const t = stats[2].n;
  const bilan = { sur: `Saison ${pmSeason}`, titre: 'Le bilan', n1: String(v), l1: v > 1 ? 'Victoires' : 'Victoire', n2: String(p), l2: p > 1 ? 'Podiums' : 'Podium', n3: String(t), l3: 'Top 10' };
  const names = riders.slice(0, 3).map((r) => r.name);
  const trio = { sur: `Saison ${pmSeason}`, titre: 'Nos leaders', ...Object.fromEntries(names.map((n, i) => [`n${i + 1}`, n])) };
  const link = (id, txt) => `editeur.html?type=${id}&${new URLSearchParams(Object.entries(txt).map(([k, x]) => [`t_${k}`, x]))}`;
  $('#pm-go-bilan').href = link('bilan', bilan);
  $('#pm-go-trio').href = link('trio', trio);
  $('#pm-go-trio').hidden = names.length < 3;
  $('#pm-cv-trio').closest('figure').hidden = names.length < 3;
  if (!$('#v-palmares').hidden) {
    [['bilan', bilan, '#pm-cv-bilan'], ['trio', trio, '#pm-cv-trio']].forEach(([id, txt, sel]) => {
      const cv = $(sel); if (cv.closest('figure').hidden) return;
      const ex = PCT.sample(id, kitFor(), { text: txt });
      PCT.render(cv, ex.v, ex.club, thumbScale(150)).catch(() => {});
    });
  }
}

function paintSponsors() {
  const ul = $('#sponsors');
  ul.innerHTML = '';
  paintKitLive();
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
const SEATS = { decouverte: 1, pro: 10, admin: 1000 };
const seats = () => SEATS[data.plan] || 3;
const inviteMsg = (text, kind) => { const m = $('#invite-msg'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };
let teamCount = 1;
let memberCount = 1;
async function paintTeam() {
  let t;
  try { t = await KC.team(); } catch { return; }
  teamCount = t.members.length + t.invites.length;
  memberCount = t.members.length;
  $('#team-big').textContent = teamCount;
  $('#team-n').textContent = `/ ${seats() >= 1000 ? '∞' : seats()}`;
  $('#team-bar').style.width = `${Math.max(6, Math.min(100, seats() >= 1000 ? teamCount * 4 : teamCount / seats() * 100))}%`;
  $('#team-sub').textContent = data.plan === 'decouverte' ? 'Le forfait Découverte inclut 1 utilisateur. Le forfait Club en inclut 3.' : seats() >= 1000 ? 'Utilisateurs illimités.' : `Ton forfait inclut ${seats()} utilisateurs${data.plan === 'club' ? ' (10 avec Club Pro)' : ''}.`;
  const ul = $('#members');
  ul.innerHTML = '';
  const isAdmin = data.role === 'admin';
  $('#invite-form').closest('.tact').hidden = !isAdmin; // seul l'administrateur invite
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
    // L'administrateur peut transmettre son rôle (avant de partir, par exemple)
    if (isAdmin && !m.me) {
      const li = ul.lastElementChild;
      const up = document.createElement('button'); up.type = 'button'; up.className = 'link-btn link-btn--ink team__up';
      up.textContent = 'Nommer administrateur';
      up.addEventListener('click', async () => {
        if (!confirm(`${m.first_name || 'Ce bénévole'} deviendra administrateur du club (paiement, équipe, suppression). Toi, tu deviendras bénévole. Continuer ?`)) return;
        try { await KC.transferAdmin(m.user_id); location.reload(); }
        catch (err) { console.error(err); inviteMsg('Changement impossible. Réessaie.', 'error'); }
      });
      li.insertBefore(up, li.querySelector('.icon-btn'));
    }
  });
  t.invites.forEach((i) => {
    row('@', i.email, 'Invitation en attente', () => KC.cancelInvite(i.id), `Annuler l’invitation de ${i.email}`);
    if (isAdmin) { const li = ul.lastElementChild; li.insertBefore(shareInvite(i.email, true), li.querySelector('.icon-btn')); }
  });
  // Place libre : une tuile en pointillés qui mène au champ d'invitation
  if (isAdmin && teamCount < seats()) {
    const li = document.createElement('li'); li.className = 'members__add';
    const btn = document.createElement('button'); btn.type = 'button';
    btn.innerHTML = '<span class="avatar" aria-hidden="true"><svg><use href="#i-plus"/></svg></span><span>Ajouter un bénévole</span>';
    btn.addEventListener('click', () => { const i = $('#inv-email'); i.scrollIntoView({ behavior: 'smooth', block: 'center' }); i.focus({ preventScroll: true }); });
    li.append(btn); ul.append(li);
  }
}
// Envoyer l'invitation : un e-mail préparé depuis la boîte de l'administrateur, ou le lien à copier
function shareInvite(email, compact) {
  const link = KC.inviteLink(email);
  const wrap = document.createElement('span'); wrap.className = 'team__share';
  const mail = document.createElement('a'); mail.className = compact ? 'link-btn link-btn--ink' : 'pill pill--sm';
  mail.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Rejoins ${clubName()} sur KitClub`)}&body=${encodeURIComponent(`Bonjour,\n\nJe t’invite à rejoindre ${clubName()} sur KitClub pour créer nos visuels Instagram.\n\nCrée ton accès ici avec cette adresse e-mail (30 secondes, rien à payer) :\n${link}\n\nÀ bientôt,\n${data.name || ''}`)}`;
  mail.textContent = compact ? 'Renvoyer' : 'Envoyer l’invitation par e-mail';
  const copy = document.createElement('button'); copy.type = 'button'; copy.className = compact ? 'link-btn link-btn--ink' : 'pill pill--sm pill--line';
  copy.textContent = compact ? 'Copier le lien' : 'Copier le lien';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); UX.toast(`Lien copié. Précise au bénévole de créer son accès avec ${email}.`); }
    catch { prompt('Copie ce lien :', link); }
  });
  wrap.append(mail, copy);
  return wrap;
}
$('#invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#inv-email');
  const email = input.value.trim();
  if (data.role !== 'admin') { inviteMsg('Seul l’administrateur du club peut inviter des bénévoles.', 'error'); return; }
  if (teamCount >= seats()) {
    inviteMsg(data.plan === 'decouverte' ? 'Le forfait Découverte inclut 1 utilisateur. Passe au forfait Club pour inviter 2 bénévoles.' : `Ton forfait inclut ${seats()} utilisateurs : retire quelqu’un pour en inviter un autre${data.plan === 'club' ? ', ou passe au Club Pro (10 utilisateurs)' : ''}.`, 'error');
    return;
  }
  if (!UX.checkAll(e.target)) return;
  const btn = e.target.querySelector('[type="submit"]');
  UX.busy(btn, true, 'Invitation…');
  try {
    await KC.invite(email);
    input.value = '';
    input.closest('.field').classList.remove('is-valid'); // champ vidé : plus de coche verte
    inviteMsg(`Invitation prête pour ${email}. Envoie-lui le lien : il crée son accès et arrive directement dans ton club.`, 'ok');
    $('#invite-msg').append(document.createElement('br'), shareInvite(email, false));
    paintTeam();
  } catch (err) { inviteMsg(/déjà|places/.test(err.message) ? err.message : 'Invitation impossible. Réessaie.', 'error'); paintTeam(); }
  UX.busy(btn, false);
});
UX.live($('#inv-email'));

/* ---------- Télécharger les données du club (.zip) ---------- */
$('#export-data').addEventListener('click', async () => {
  const btn = $('#export-data');
  if (btn.disabled) return;
  btn.disabled = true;
  const label = btn.textContent;
  const step = (t) => { btn.textContent = t; };
  try {
    const files = [];
    const csv = (rows) => '\ufeff' + rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    files.push({ name: 'effectif.csv', data: csv([['Prénom', 'Nom', 'Catégorie'], ...data.riders.map((r) => [r.first, r.last, r.cat])]) });
    files.push({ name: 'club.json', data: JSON.stringify({ club: data.club, couleurs: [data.c1, data.c2], partenaires: data.sponsors, effectif: data.riders.map(({ first, last, cat }) => ({ first, last, cat })), visuels: data.visuals.map(({ by, ...v }) => v), exporte_le: new Date().toISOString() }, null, 2) }); // eslint-disable-line no-unused-vars
    // Chaque visuel redessiné en PNG, diapo par diapo
    const slug = (x) => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    for (const [k, vis] of data.visuals.entries()) {
      step(`Visuel ${k + 1} sur ${data.visuals.length}…`);
      const views = Array.isArray(vis.slides) && vis.slides.length ? vis.slides.map((_, i) => PCT.slide(vis, i)) : [PCT.migrate(vis)];
      for (const [i, view] of views.entries()) {
        const c = document.createElement('canvas');
        try { await PCT.render(c, view, kitFor()); } catch { continue; }
        const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
        const day = (vis.createdAt || '').slice(0, 10);
        if (blob) files.push({ name: `visuels/${day}-${slug(visTitle(vis)) || 'visuel'}-${k + 1}${views.length > 1 ? `-${i + 1}` : ''}.png`, data: blob });
      }
    }
    files.push(...await KC.exportPhotos((i, n) => step(`Photo ${i} sur ${n}…`)));
    step('Création du fichier…');
    // Le petit outil zip n'est chargé qu'au moment où on en a besoin
    if (typeof KCZip === 'undefined') {
      await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'zip.js?v=1'; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
    }
    const zip = await KCZip.build(files); // eslint-disable-line no-undef
    const a = document.createElement('a'); a.href = URL.createObjectURL(zip);
    a.download = `kitclub-${slug(data.club) || 'club'}-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    UX.toast('Données du club téléchargées.');
  } catch (err) {
    console.error(err);
    UX.toast('Téléchargement impossible. Vérifie ta connexion et réessaie.', true);
  }
  btn.textContent = label;
  btn.disabled = false;
});

/* ---------- Suppression du compte ---------- */
$('#delete-account').addEventListener('click', async () => {
  const msg = $('#delete-msg');
  const admin = data.role === 'admin';
  if (admin && data.paidByStripe && !isFree() && data.plan !== 'organisateur') {
    msg.className = 'form-note is-error';
    msg.textContent = 'Ton abonnement est encore actif. Résilie-le d’abord avec « Gérer mon abonnement ». Une fois l’abonnement terminé, tu pourras supprimer le compte.';
    return;
  }
  // Compté à neuf (la liste Équipe n'a peut-être pas encore été ouverte) : les photos du club
  // sont effacées avant le compte, il ne faut donc jamais lancer la suppression s'il reste des bénévoles
  if (admin) { try { memberCount = (await KC.team()).members.length; } catch { msg.className = 'form-note is-error'; msg.textContent = 'Vérifie ta connexion et réessaie.'; return; } }
  if (admin && memberCount > 1) {
    msg.className = 'form-note is-error';
    msg.textContent = 'D’autres bénévoles utilisent le club. Nomme l’un d’eux administrateur dans Équipe (ou retire-les), puis supprime ton compte : leur travail sera conservé.';
    return;
  }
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
    msg.textContent = /Nomme/.test(err.message || '') ? 'D’autres bénévoles utilisent le club. Nomme l’un d’eux administrateur dans Équipe, puis supprime ton compte.'
      : 'La suppression n’a pas abouti. Écris à contact@kitclub.fr, on s’en occupe sous 48 h.';
    UX.busy(btn, false);
  }
});

/* ---------- Mon compte ---------- */
// Bouton du portail Stripe (carte, prélèvement, factures, résiliation), ou à défaut une adresse de contact
function billingBlock(engaged) {
  const hint = document.createElement('p'); hint.className = 'cur__hint';
  const mail = () => { const a = document.createElement('a'); a.className = 'pill pill--line'; a.href = `mailto:contact@kitclub.fr?subject=${encodeURIComponent(`Mon abonnement KitClub (${clubName()})`)}`; a.textContent = 'Nous écrire'; return a; };
  if (data.role !== 'admin') { hint.textContent = 'Le paiement et les factures sont gérés par l’administrateur du club.'; return [hint]; }
  if (!data.hasBilling) { hint.textContent = 'Factures ou questions sur ton forfait : écris-nous, on répond sous 48 h.'; return [hint, mail()]; }
  hint.textContent = `Moyen de paiement, factures et résiliation, sur la page sécurisée de Stripe.${engaged ? ' Une résiliation demandée pendant l’engagement prend effet à sa date de fin.' : ''}`;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'pill pill--line cur__btn'; b.innerHTML = '<svg aria-hidden="true"><use href="#i-card"/></svg>Gérer mon abonnement';
  const note = document.createElement('p'); note.className = 'form-note'; note.setAttribute('role', 'status');
  b.addEventListener('click', async () => {
    UX.busy(b, true, 'Ouverture…');
    try { location.assign(await KC.billingPortal()); }
    catch (err) {
      console.error(err);
      note.className = 'form-note is-error';
      note.textContent = 'La page de paiement ne s’ouvre pas pour le moment. Réessaie, ou écris à contact@kitclub.fr.';
      UX.busy(b, false);
    }
  });
  return [hint, b, note];
}
function paintAccount() {
  $('#acc-billing').hidden = data.plan === 'admin';
  $('#acc-av').textContent = initials(data.name || clubName());
  $('#acc-id-name').textContent = data.name || clubName();
  $('#acc-id-role').textContent = `${data.role === 'admin' ? 'Administrateur' : 'Bénévole'} · ${clubName()}`;
  const f = $('#acc-form');
  if (!f.contains(document.activeElement)) { $('#acc-name').value = data.name || ''; $('#acc-email').value = data.email || ''; $('#acc-pass').value = ''; accDirty(); }
  const engaged = data.engagementEnd && Date.parse(data.engagementEnd) > Date.now();
  $('#acc-billing-sub').textContent = isFree() ? 'Forfait Découverte : rien à payer.' : '';
  $('#acc-billing-act').replaceChildren(...(isFree() && !data.hasBilling ? [] : billingBlock(engaged)));
}
// Mes factures : chargées à l'ouverture de Mon compte, une fois par visite
let invLoaded = false;
async function paintInvoices() {
  const box = $('#acc-inv');
  const list = $('#acc-inv-list');
  if (data.role !== 'admin' || !data.hasBilling) { box.hidden = true; return; }
  if (invLoaded) return;
  invLoaded = true;
  box.hidden = false;
  const note = (t) => { const li = document.createElement('li'); li.className = 'inv__empty'; li.textContent = t; list.replaceChildren(li); };
  note('Chargement des factures…');
  let rows;
  try { rows = await KC.billingInvoices(); }
  catch (err) { console.error(err); invLoaded = false; note('Les factures ne se chargent pas pour le moment. Réessaie dans un instant.'); return; }
  if (!rows.length) { note('Aucune facture pour l’instant.'); return; }
  const STATUS = { paid: ['Payée', 'ok'], refunded: ['Remboursée', 'back'], due: ['À payer', 'due'] };
  const link = (href, text) => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'inv__dl'; a.textContent = text; return a; };
  list.replaceChildren(...rows.map((r) => {
    const li = document.createElement('li');
    const who = document.createElement('div'); who.className = 'inv__who';
    const b = document.createElement('b'); b.textContent = new Date(r.at * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const sm = document.createElement('small'); sm.textContent = r.number ? `${r.label} · n° ${r.number}` : r.label;
    who.append(b, sm);
    const amt = document.createElement('span'); amt.className = 'inv__amt';
    amt.textContent = (r.cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
    const [st, cls] = STATUS[r.status] || STATUS.paid;
    const tag = document.createElement('span'); tag.className = `inv__st inv__st--${cls}`; tag.textContent = st;
    const dl = document.createElement('div'); dl.className = 'inv__links';
    if (r.pdf) dl.append(link(r.pdf, 'Facture'));
    if (r.receipt) dl.append(link(r.receipt, 'Reçu'));
    li.append(who, amt, tag, dl);
    return li;
  }));
}

// Le bouton Enregistrer ne s'active que si quelque chose a changé
const accChanges = () => ({
  name: $('#acc-name').value.trim() !== (data.name || '') ? $('#acc-name').value.trim() : null,
  email: $('#acc-email').value.trim().toLowerCase() !== (data.email || '').toLowerCase() ? $('#acc-email').value.trim().toLowerCase() : null,
  pass: $('#acc-pass').value || null,
});
function accDirty() {
  const c = accChanges();
  $('#acc-save').disabled = !(c.name || c.email || c.pass);
  // Mot de passe actuel demandé seulement pour l'e-mail ou le mot de passe
  const sensitive = !!(c.email || c.pass);
  $('#acc-cur-f').hidden = !sensitive;
  $('#acc-cur').required = sensitive;
  if (!sensitive) { $('#acc-cur').value = ''; $('#acc-cur-f').classList.remove('is-error'); }
}
['#acc-name', '#acc-email', '#acc-pass', '#acc-cur'].forEach((id) => { $(id).addEventListener('input', accDirty); UX.live($(id)); });
$('#acc-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!UX.checkAll(e.target)) return;
  const c = accChanges();
  if (!(c.name || c.email || c.pass)) return;
  if (c.pass && data.email && c.pass.toLowerCase().includes(data.email.split('@')[0].toLowerCase()) && data.email.split('@')[0].length >= 4) {
    $('#acc-pass').closest('.field').classList.add('is-error');
    UX.toast('Le mot de passe ne doit pas reprendre ton adresse e-mail.', true); return;
  }
  const btn = $('#acc-save');
  UX.busy(btn, true, 'Enregistrement…');
  const done = [];
  try {
    if ((c.email || c.pass) && !(await KC.checkPassword($('#acc-cur').value))) {
      UX.busy(btn, false);
      $('#acc-cur-f').classList.add('is-error');
      UX.toast('Mot de passe actuel incorrect.', true);
      return;
    }
    if (c.name) { await KC.setMyName(c.name); data.name = c.name; done.push('Prénom enregistré.'); paintMe(); paintTeam(); }
    if (c.pass) { await KC.changePassword(c.pass); $('#acc-pass').value = ''; done.push('Mot de passe changé.'); }
    if (c.email) { await KC.changeEmail(c.email); $('#acc-email').value = data.email || ''; done.push(`Lien de confirmation envoyé à ${c.email}. Regarde aussi ton ancienne adresse.`); }
    $('#acc-cur').value = '';
    done.forEach((t) => UX.toast(t));
  } catch (err) {
    console.error(err);
    const m = err.message || '';
    UX.toast(/already|registered|exists/i.test(m) ? 'Cette adresse e-mail est déjà utilisée.'
      : /rate|seconds/i.test(m) ? 'Trop de demandes d’un coup. Réessaie dans une minute.'
      : /different|same/i.test(m) ? 'C’est déjà ton mot de passe actuel.'
      : /least|short|weak/i.test(m) ? 'Mot de passe trop faible : 8 caractères minimum, avec des lettres et des chiffres.'
      : /reauth|recent/i.test(m) ? 'Pour ta sécurité, reconnecte-toi puis réessaie.'
      : 'Enregistrement impossible. Réessaie.', true);
  }
  UX.busy(btn, false);
  paintAccount();
  accDirty();
});

/* ---------- Abonnement ---------- */
const OFFRES = KITCLUB.offres;
// Formule des forfaits Club et Club Pro : sans engagement, engagement 12 mois ou annuel
let billing = 'mois';
const eur = (n) => `${n.toLocaleString('fr-FR')}&nbsp;€`;
const payMsg = (text, kind) => { const m = $('#pay-msg'); m.className = `form-note${kind ? ` is-${kind}` : ''}`; m.textContent = text; };

// Ouvre le lien de paiement Stripe de l'offre (réglé dans config.js)
function pay(key, direct) {
  if (data.role !== 'admin') { payMsg('Seul l’administrateur du club peut choisir le forfait.'); return; }
  const linkKey = OFFRES[key].tarifs ? `${key}_${billing}` : key;
  const link = KITCLUB.stripe[linkKey];
  if (!link) {
    payMsg('Pour activer ce forfait, écris à contact@kitclub.fr ou appelle le 07 69 51 71 40.');
    console.warn(`KitClub : lien Stripe « ${linkKey} » manquant dans config.js`);
    return;
  }
  const url = new URL(link);
  if (data.email) url.searchParams.set('prefilled_email', data.email);
  url.searchParams.set('client_reference_id', data.clubId); // le webhook Stripe sait ainsi quel club activer
  if (direct) { location.href = url.toString(); return true; }
  // Récapitulatif avant de partir chez Stripe
  const o = OFFRES[key];
  let plan = o.nom, now, then;
  if (o.tarifs) {
    const t = o.tarifs;
    plan += ` · ${KITCLUB.formules[billing].nom}`;
    if (billing === 'mois') { now = `${eur(t.mois)}`; then = `${eur(t.mois)} chaque mois, résiliable à tout moment`; }
    else if (billing === 'engage') { now = `${eur(t.engage)}`; then = `${eur(t.engage)} chaque mois pendant 12 mois, soit ${eur(t.engage * 12)} au total`; }
    else { now = `${eur(t.an)}`; then = `Renouvelé dans un an, avec un e-mail de rappel avant. Résiliable avant l’échéance`; }
  } else { now = o.prix.replace(' ', '&nbsp;'); then = 'Rien, paiement unique sans abonnement'; }
  $('#paycf-plan').textContent = plan;
  $('#paycf-now').innerHTML = now;
  $('#paycf-then').innerHTML = then;
  $('#paycf-go').onclick = (e) => { UX.busy(e.currentTarget, true, 'Ouverture du paiement…'); location.href = url.toString(); };
  openLayer($('#paycf'));
  return false;
}

function offerCard(key) {
  const o = OFFRES[key];
  const card = document.createElement('article');
  card.className = `panel sub${key === 'club' ? ' sub--up' : ''}`;
  card.dataset.offre = key;
  const tag = key === 'club' ? '<p class="sub__badge">Recommandé</p>' : '';
  let price;
  if (o.tarifs) {
    const t = o.tarifs; const year = billing === 'an' ? t.an : t[billing] * 12;
    const save = Math.round((1 - year / (t.mois * 12)) * 100);
    price = `<p class="sub__price">${eur(t[billing])}<small> ${billing === 'an' ? '/an' : '/mois'}</small></p>
      <p class="sub__terms">${billing === 'mois' ? 'Sans engagement, résiliable à tout moment'
        : billing === 'engage' ? `Engagement 12 mois, soit ${eur(year)} au total (l’annuel revient à ${eur(t.an)})`
          : `Payé d’avance, soit ${eur(Math.round((t.an / 12) * 10) / 10)} par mois`}${save > 0 ? ` <b class="sub__save">−${save}&nbsp;%</b>` : ''}</p>`;
  } else price = `<p class="sub__price">${o.prix.replace(' ', '&nbsp;')}<small> ${o.detail.startsWith('par') ? '/' + o.detail.replace('par ', '') : ''}</small></p>
      <p class="sub__terms">Paiement unique, sans abonnement</p>`;
  card.innerHTML = `${tag}<h2>${o.nom}</h2><p class="sub__desc">${o.desc || ''}</p>${price}<button class="pill${key === 'club' ? '' : ' pill--line'}" type="button">Choisir ${o.nom}</button><ul>${o.liste.map((t) => `<li>${t}</li>`).join('')}</ul>`;
  card.querySelector('.pill').addEventListener('click', (e) => { pay(key); });
  return card;
}

function paintPlan() {
  const cur = OFFRES[data.plan] || OFFRES.decouverte;
  $('#side-plan').textContent = data.plan === 'admin' ? 'Administrateur' : `Forfait ${cur.nom}`;
  $('#cur-name').textContent = cur.nom;
  // prix du forfait actuel : la formule exacte n'est connue que de Stripe, on affiche « dès … »
  // Prix réellement payé quand la formule est connue (posée par le webhook), sinon « dès … »
  const f = data.paidByStripe && cur.tarifs && cur.tarifs[data.formula] ? data.formula : null;
  $('#cur-price').innerHTML = f ? `${eur(cur.tarifs[f])}/${f === 'an' ? 'an' : 'mois'}`
    : cur.tarifs ? `dès ${eur(cur.tarifs.engage)}/mois` : cur.prix === '0 €' ? 'Gratuit' : `${cur.prix.replace(' ', '&nbsp;')} ${cur.detail}`;
  $('#cur-name').textContent = f ? `${cur.nom} · ${KITCLUB.formules[f].nom}` : cur.nom;
  $('#cur-desc').textContent = cur.desc || '';
  const ul = $('#cur-list');
  ul.innerHTML = '';
  cur.liste.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
  // À droite : l'utilisation (forfait gratuit) ou la gestion de l'abonnement
  const side = $('#cur-side');
  if (isFree()) {
    const n = Math.min(usedCount(), FREE_LIMIT);
    side.innerHTML = `<p class="cur__usage"><b>${n} / ${FREE_LIMIT}</b> visuels offerts utilisés</p>
      <div class="cur__bar" role="progressbar" aria-valuemin="0" aria-valuemax="${FREE_LIMIT}" aria-valuenow="${n}"><i style="width:${(n / FREE_LIMIT) * 100}%"></i></div>
      <button type="button" class="pill" id="cur-up">Passer au forfait Club</button>`;
    side.querySelector('#cur-up').addEventListener('click', () => $('#offers-head').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } else if (data.plan === 'admin') {
    side.innerHTML = '<p class="cur__usage"><b>Tout est illimité</b></p><p class="cur__hint">Accès administrateur, sans facturation.</p>';
  } else {
    // Engagement 12 mois en cours, ou fin du forfait Organisateur (dates posées par le webhook Stripe)
    const day = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const engaged = data.engagementEnd && Date.parse(data.engagementEnd) > Date.now();
    const ending = data.cancelAt && Date.parse(data.cancelAt) > Date.now();
    const term = ending
      ? `<p class="cur__term cur__term--end"><b>Se termine le ${day(data.cancelAt)}</b>Résiliation enregistrée. Ton forfait reste actif jusque-là, puis repasse en Découverte.</p>`
      : engaged
      ? `<p class="cur__term"><b>Engagé jusqu’au ${day(data.engagementEnd)}</b>Ensuite, l’abonnement continue au même prix, résiliable à tout moment.</p>`
      : data.plan !== 'organisateur' && data.paidByStripe && data.planEnd && Date.parse(data.planEnd) > Date.now()
      ? `<p class="cur__term"><b>Prochain paiement le ${day(data.planEnd)}</b>Renouvellement automatique, résiliable à tout moment.</p>`
      : data.plan === 'organisateur' && data.planEnd
        ? `<p class="cur__term"><b>Actif jusqu’au ${day(data.planEnd)}</b>Prolongé jusqu’à 30 jours après la date de ta course si elle a lieu plus tard. Sans renouvellement automatique.</p>`
        : '';
    side.innerHTML = `${term || '<p class="cur__usage"><b>Visuels illimités</b></p>'}<div class="cur__manage"></div>`;
    side.querySelector('.cur__manage').append(...billingBlock(engaged));
  }
  const grid = $('#offers');
  grid.innerHTML = '';
  // Choix de la formule, commun aux forfaits Club et Club Pro
  const sw = $('#billing');
  sw.innerHTML = '';
  Object.entries(KITCLUB.formules).forEach(([k, f]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === billing));
    b.className = k === billing ? 'is-on' : '';
    b.textContent = f.nom;
    // Remise la plus forte des forfaits (elle diffère entre Club et Club Pro)
    if (k !== 'mois') { const sv = Math.max(...['club', 'pro'].map((o) => { const t = OFFRES[o].tarifs; return Math.round((1 - (k === 'an' ? t.an : t[k] * 12) / (t.mois * 12)) * 100); })); const sm = document.createElement('small'); sm.textContent = `jusqu’à −${sv} %`; b.append(' ', sm); }
    b.addEventListener('click', () => { billing = k; paintPlan(); });
    sw.append(b);
  });
  // Pas d'offres à acheter : compte administrateur KitClub, membre non administrateur du club,
  // ou club déjà abonné par Stripe (un 2e paiement créerait un 2e abonnement prélevé en plus du premier)
  const subscribed = data.paidByStripe && !!OFFRES[data.plan]?.tarifs && !(data.cancelAt && Date.parse(data.cancelAt) <= Date.now());
  const noOffers = data.plan === 'admin' || data.role !== 'admin' || subscribed;
  sw.hidden = noOffers;
  $('#offers-head').hidden = noOffers;
  if (subscribed && data.role === 'admin') {
    const p = document.createElement('p'); p.className = 'panel__sub offers__note';
    const other = data.plan === 'club' ? 'Club Pro' : 'Club';
    p.append(`Envie de passer au forfait ${other} ou de changer de formule ? Écris à `);
    const a = document.createElement('a'); a.className = 'more more--plain'; a.href = `mailto:contact@kitclub.fr?subject=${encodeURIComponent(`Changer de forfait (${clubName()})`)}`; a.textContent = 'contact@kitclub.fr';
    p.append(a, ' : on fait le changement sans double paiement, au prorata.');
    grid.append(p);
  }
  if (!noOffers) ['club', 'pro', 'organisateur'].filter((k) => k !== data.plan).forEach((k) => grid.append(offerCard(k)));
  const wanted = new URLSearchParams(location.search).get('offre');
  const card = wanted && grid.querySelector(`[data-offre="${wanted}"]`);
  if (card) card.classList.add('is-wanted');
  // Encadré « Tu as un code ? » caché aux clubs : il n'apparaît qu'avec l'adresse tableau-de-bord.html?code#abonnement
  $('#code-panel').hidden = !(isFree() && new URLSearchParams(location.search).has('code'));
}

// Arrivée depuis l'inscription (inscription.html) : on ouvre directement le paiement du forfait choisi
{
  const q = new URLSearchParams(location.search);
  if (q.has('payer') && OFFRES[q.get('offre')] && isFree() && q.get('offre') !== 'decouverte') {
    if (KITCLUB.formules[q.get('f')]) billing = q.get('f');
    history.replaceState(null, '', `${location.pathname}?offre=${q.get('offre')}#abonnement`);
    setTimeout(() => { paintPlan(); if (!pay(q.get('offre'), true)) $('#offers-head').scrollIntoView({ block: 'start' }); }, 300);
  }
}

// Forfait payant choisi à l'inscription mais pas encore payé (connexion plus tard, onglet fermé…) :
// on ouvre l'abonnement avec ce forfait mis en avant, une fois par session.
{
  const q = new URLSearchParams(location.search);
  const want = data.signupOffer;
  let asked = false; try { asked = sessionStorage.getItem('kc-offer-asked') === '1'; } catch { /* rien */ }
  if (!asked && !q.has('payer') && !q.has('paiement') && isFree() && data.role === 'admin' && want && want !== 'decouverte' && OFFRES[want]) {
    try { sessionStorage.setItem('kc-offer-asked', '1'); } catch { /* rien */ }
    if (KITCLUB.formules[data.signupF]) billing = data.signupF;
    history.replaceState(null, '', `${location.pathname}?offre=${want}#abonnement`);
    setTimeout(() => {
      go('abonnement'); paintPlan();
      payMsg(`Tu as choisi le forfait ${OFFRES[want].nom} à l’inscription. Finis le paiement pour l’activer : en attendant, ton club est sur le forfait Découverte.`);
    }, 300);
  }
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
    // Un bénévole ne supprime que ses propres visuels (règle aussi vérifiée par la base)
    const canDel = data.role === 'admin' || (vis.by && vis.by === data.userId);
    actions.append(open, copy, plan, ...(canDel ? [del] : []));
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
let kindOnly = null; // modèles du sujet choisi (null = tous)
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
  const inCat = (id) => (kindOnly ? kindOnly.includes(id) : kindCat === 'tous' || (PCT.CATS.find((c) => c.id === kindCat) || { tpls: [] }).tpls.includes(id));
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
/* ---------- Créer un visuel : « Qu'est-ce que tu veux annoncer ? » puis le modèle ---------- */
const SUBJECTS = [
  ['resultat', 'Un résultat', 'Victoire, podium, classement', ['victoire', 'podium', 'resultats', 'citation']],
  ['course', 'Une course à venir', 'Qui court ce week-end, programme', ['engages', 'programme', 'affiche']],
  ['partenaires', 'Les partenaires', 'Remerciement, présentation', ['partenaires', 'merci']],
  ['club', 'La vie du club', 'Bienvenue, recrutement, info', ['bienvenue', 'recrute', 'info', 'chiffre']],
  ['bilan', 'Un bilan', 'Saison, chiffres, leaders', ['bilan', 'trio', 'chiffre']],
  ['tous', 'Tous les modèles', `${PCT.LIST.length} modèles`, null],
];
function pickSubject(id) {
  const sub = SUBJECTS.find((x) => x[0] === id);
  kindOnly = sub[3];
  $('#kinds-title').textContent = sub[3] ? sub[1] : 'Tous les modèles';
  $('#kinds-sub').textContent = 'Choisis le modèle : il sort aux couleurs du club, tu changeras le look ensuite.';
  $('#kinds-box').hidden = false;
  $('#subj-box').hidden = true; $('#crs-box').hidden = true;
  kindCat = 'tous';
  const cats = $('#kinds-cats'); cats.hidden = !!kindOnly;
  cats.querySelectorAll('.chip').forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)));
  $('#kinds-app').querySelectorAll('button').forEach((x) => { x.hidden = !(kindOnly ? kindOnly.includes(x.dataset.openNew) : true); });
  $('#kinds-box').scrollIntoView({ block: 'start' });
}
$('#kinds-back').addEventListener('click', () => { kindOnly = null; $('#kinds-box').hidden = true; $('#subj-box').hidden = false; paintSuggest(); window.scrollTo({ top: 0 }); });
// Chaque sujet : une grande icône de couleur, le nom et ce qu'on y trouve
const SUBJ_IC = { resultat: ['i-trophy', '#e8590c'], course: ['i-flag', '#1f8a4c'], partenaires: ['i-heart', '#d6336c'], club: ['i-users', '#0e7490'], bilan: ['i-chart', '#5b5bd6'], tous: ['i-grid', '#2443CB'] };
{
  const ul = $('#subj');
  SUBJECTS.forEach(([id, nom, desc]) => {
    const [ic, col] = SUBJ_IC[id];
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'subj__card';
    b.style.setProperty('--sc', col);
    b.innerHTML = `<span class="subj__ic" aria-hidden="true"><svg><use href="#${ic}"/></svg></span><span class="subj__t"><b></b><span></span></span>`;
    b.querySelector('b').textContent = nom; b.querySelector('.subj__t span').textContent = desc;
    b.addEventListener('click', () => pickSubject(id));
    li.append(b); ul.append(li);
  });
}

// « À faire maintenant » : des visuels déjà remplis, d'après le palmarès, les partenaires et le jour de la semaine
const MOIS_N = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function suggestions() {
  const out = [];
  const now = new Date();
  const days = (d) => (now - d) / 864e5;
  const vis = data.visuals || [];
  const tplsOf = (x) => (Array.isArray(x.slides) && x.slides.length ? x.slides : [PCT.migrate(x)]).map((sl) => ({ tpl: sl.tpl, text: sl.text || {} }));
  const made = (tpls, maxDays) => vis.some((x) => days(new Date(x.createdAt || x.updatedAt || 0)) <= maxDays && tplsOf(x).some((s) => tpls.includes(s.tpl)));
  let list = [];
  try { list = palmares(); } catch { list = []; }
  // 1. Une victoire récente sans visuel « Victoire »
  const win = list.filter((e) => e.rank === 1 && days(e.date) <= 21).sort((a, b) => b.date - a.date)
    .find((e) => !vis.some((x) => tplsOf(x).some((s) => s.tpl === 'victoire' && pmNorm(s.text.course) === e.courseKey)));
  if (win) {
    out.push({ why: `Palmarès · ${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(win.date)}`, c: '#c98a00',
      t: `Victoire de ${win.name}`, d: `${win.course}. Le nom et la course sont déjà remplis, il ne manque que la photo.`,
      tpl: 'victoire', text: { coureur: win.name, course: win.course } });
  }
  // 2. Le week-end approche : qui court ?
  const wd = now.getDay();
  if ([4, 5, 6].includes(wd) && data.riders.length && !made(['engages'], 3)) {
    out.push({ why: wd === 6 ? 'Demain' : 'Ce week-end', c: '#1f8a4c', t: 'Qui court ce week-end ?',
      d: `Coche tes coureurs engagés parmi les ${data.riders.length} de l’effectif.`, tpl: 'engages', text: {} });
  }
  // 3. Les partenaires n'ont pas été remerciés depuis un mois
  if ((data.sponsors || []).length && !made(['partenaires', 'merci'], 30)) {
    const n = data.sponsors.length;
    out.push({ why: 'Partenaires · pas de post depuis 30 jours', c: '#d6336c', t: n > 1 ? `Remercie tes ${n} partenaires` : 'Remercie ton partenaire',
      d: 'Leurs noms et leurs logos sont déjà placés.', tpl: 'partenaires', text: {} });
  }
  // 4. Le bilan du mois (s'il y a des résultats ce mois-ci)
  const month = list.filter((e) => e.date.getMonth() === now.getMonth() && e.date.getFullYear() === now.getFullYear());
  if (month.length && !made(['bilan'], 20)) {
    const v = month.filter((e) => e.rank === 1).length; const p = month.filter((e) => e.rank <= 3).length; const t = month.filter((e) => e.rank <= 10).length;
    out.push({ why: `Bilan de ${MOIS_N[now.getMonth()]}`, c: '#5b5bd6', t: `${v} victoire${v > 1 ? 's' : ''}, ${p} podium${p > 1 ? 's' : ''} ce mois-ci`,
      d: 'Les chiffres sont calculés depuis ton palmarès.', tpl: 'bilan',
      text: { sur: `${MOIS_N[now.getMonth()].replace(/^./, (x) => x.toUpperCase())} ${now.getFullYear()}`, titre: 'Le bilan du mois', n1: String(v), l1: v > 1 ? 'Victoires' : 'Victoire', n2: String(p), l2: p > 1 ? 'Podiums' : 'Podium', n3: String(t), l3: 'Top 10' } });
  }
  // 5. Rentrée : recrutement
  if (out.length < 3 && [7, 8].includes(now.getMonth()) && !made(['recrute'], 30)) {
    out.push({ why: 'Rentrée', c: '#0e7490', t: 'Le club recrute', d: 'Le bon moment pour attirer de nouveaux licenciés.', tpl: 'recrute', text: {} });
  }
  return out.slice(0, 3);
}
function paintSuggest() {
  const items = suggestions();
  const box = $('#crs-box');
  box.hidden = !items.length || !$('#kinds-box').hidden;
  const ul = $('#crs'); ul.innerHTML = '';
  const kit = kitFor();
  items.forEach((it) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `editeur.html?type=${it.tpl}${Object.keys(it.text).length ? `&${new URLSearchParams(Object.entries(it.text).map(([k, x]) => [`t_${k}`, x]))}` : ''}`;
    a.innerHTML = '<span class="crs__fig"><canvas></canvas></span><span class="crs__t"><span class="crs__why"><i></i></span><b></b><span class="crs__d"></span></span><span class="pill pill--sm">Créer</span>';
    a.querySelector('.crs__why i').style.background = it.c;
    a.querySelector('.crs__why').append(it.why);
    a.querySelector('b').textContent = it.t;
    a.querySelector('.crs__d').textContent = it.d;
    li.append(a); ul.append(li);
    const ex = PCT.sample(it.tpl, kit, { text: it.text });
    const cv = a.querySelector('canvas');
    PCT.render(cv, ex.v, ex.club, thumbScale(120)).then(() => cv.classList.add('is-ready')).catch(() => {});
  });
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

/* ---------- Médiathèque : import de photos (voir « Organisation ») ---------- */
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
        // Le fichier n'est effacé que par l'administrateur ; pour un bénévole, le logo quitte seulement les visuels
        commit: () => (data.role === 'admin' ? PCPhotos.remove(id) : null),
        restore: () => { data.partnerLogos = before; save(); paintLogos(); },
      });
    });
    item.append(img, del); box.append(item);
  }
  paintKitLive();
}
$('#logo-files').addEventListener('change', async (e) => {
  for (const f of e.target.files) {
    try { const id = await PCPhotos.add(f, 'logo'); data.partnerLogos = [...(data.partnerLogos || []), id]; } catch (err) { flash(err.message, true); }
  }
  e.target.value = '';
  save('Logos ajoutés.');
  paintLogos();
  renderDam();
});

/* =========================================================
   Organisation : accueil, kits de campagne, calendrier, statuts,
   médiathèque, lanceur « Créer », notifications, aide, compte
   ========================================================= */
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const todayKey = () => dayKey(new Date());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (k, opts = { day: 'numeric', month: 'short' }) => fromKey(k).toLocaleDateString('fr-FR', opts);
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const capFirst = (x) => x.replace(/^./, (c) => c.toUpperCase());
const visTitle = (vis) => { const mv = PCT.migrate(vis); const tx = mv.text || {}; return tx.course || tx.titre || tx.haut || PCT.TPL[mv.tpl].nom; };
const visKind = (vis) => PCT.TPL[PCT.migrate(vis).tpl].nom;
const kitOf = (vis) => vis.campaign && KCK.get(vis.campaign);
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (id, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (cls) s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${id}`); s.append(u); return s; };
const norm = (x) => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const matchAll = (hay, q) => norm(q).split(/\s+/).filter(Boolean).every((w) => norm(hay).includes(w));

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

function repaintOrga() {
  paintLibrary(); paintMoment(); paintNotifs(); paintModules();
  if (!$('#v-calendrier').hidden) paintCal();
}
async function saveStatus(vis, msg) {
  try {
    const row = await KC.saveVisual(vis);
    vis.updatedAt = row.updated_at;
    UX.toast(msg);
  } catch (err) {
    console.error(err);
    UX.toast('Enregistrement impossible. Vérifie ta connexion.', true);
  }
  repaintOrga();
}

/* ---------- Fenêtres : Échap, focus gardé dedans puis rendu au bouton d'origine ---------- */
const layers = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
function openLayer(el, first) {
  if (!el.hidden) return;
  menuOpen(false);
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
  if (back && document.contains(back) && back.offsetParent !== null) back.focus();
}
function closeLayers() { [...layers].reverse().forEach((l) => closeLayer(l.el)); }
document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-close]');
  if (x) closeLayer(x.closest('.modal, .drawer'));
});
document.addEventListener('keydown', (e) => {
  const top = layers[layers.length - 1];
  if (e.key === 'Escape') {
    if (top) { e.preventDefault(); closeLayer(top.el); }
    else if (!$('#me-menu').hidden) { menuOpen(false); $('#me-btn').focus(); }
    else if ($('#side').classList.contains('is-open')) sideOpen(false);
    return;
  }
  if (e.key !== 'Tab' || !top) return;
  const f = [...top.el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});

/* ---------- Menu mobile : la barre d'icônes devient un panneau ---------- */
function sideOpen(on) {
  const side = $('#side');
  if (!side) return;
  side.classList.toggle('is-open', on);
  $('.side-back').hidden = !on;
  $$('[data-side-open]').forEach((b) => b.setAttribute('aria-expanded', String(on)));
  if (on) side.querySelector('a, button:not(.side__close)')?.focus();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-side-open]')) sideOpen(true);
  else if (e.target.closest('[data-side-close]')) sideOpen(false);
});

/* ---------- En-têtes de page : grande icône du module en filigrane (comme les cartes de l'accueil) ---------- */
document.querySelectorAll('.vhead--hero').forEach((h) => {
  const svg = h.querySelector('.vhead__ic svg');
  if (!svg) return;
  const deco = document.createElement('span'); deco.className = 'vhead__deco'; deco.setAttribute('aria-hidden', 'true');
  deco.append(svg.cloneNode(true));
  h.prepend(deco);
});

/* ---------- Compte : menu sous l'avatar ---------- */
function menuOpen(on) {
  const m = $('#me-menu');
  if (!m) return;
  // Sur ordinateur, le menu est accroché à la page (et non à la barre latérale) :
  // aucun navigateur ne peut alors le couper ni le passer sous le contenu.
  const floating = on && $('#me-btn').offsetParent !== null;
  if (floating && m.parentNode !== document.body) document.body.append(m);
  if (!floating && m.parentNode === document.body) $('.rail__me').append(m);
  m.classList.toggle('menu--float', floating);
  // Sur mobile (pas d'avatar), les liens du compte sont toujours visibles dans le menu latéral
  const mobile = $('#me-btn').offsetParent === null;
  m.hidden = mobile ? false : !on;
  $('#me-btn').setAttribute('aria-expanded', String(on));
  if (floating) { placeMenu(); m.querySelector('a')?.focus(); }
}
// Le menu est en position fixe : la barre latérale défile et couperait tout ce qui dépasse.
// À droite de l'avatar s'il y a la place (ordinateur), sinon au-dessus (menu mobile).
function placeMenu() {
  const m = $('#me-menu'); const r = $('#me-btn').getBoundingClientRect();
  const w = Math.min(260, innerWidth - 24);
  m.style.width = `${w}px`;
  if (r.right + 18 + w <= innerWidth - 12) {
    m.style.left = `${r.right + 18}px`;
    m.style.bottom = `${Math.max(12, innerHeight - r.bottom)}px`;
  } else {
    m.style.left = `${Math.max(12, Math.min(r.left, innerWidth - w - 12))}px`;
    m.style.bottom = `${innerHeight - r.top + 10}px`;
  }
}
addEventListener('resize', () => {
  const m = $('#me-menu');
  if (m.classList.contains('menu--float') && !m.hidden && $('#me-btn').offsetParent !== null) placeMenu();
  else menuOpen(false);
});
menuOpen(false);
$('#me-btn').addEventListener('click', (e) => { e.stopPropagation(); menuOpen($('#me-menu').hidden); });
document.addEventListener('click', (e) => { if (!e.target.closest('.rail__me, #me-menu') && $('#me-menu').classList.contains('menu--float')) menuOpen(false); });
$('#me-menu').addEventListener('click', (e) => { if (e.target.closest('a')) menuOpen(false); });
function paintMe() {
  const who = data.name || clubName();
  $('#me-initials').textContent = initials(who);
  $('#me-name').textContent = data.name ? `${data.name} · ${clubName()}` : clubName();
}

/* ---------- Aide ---------- */
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-help]')) { sideOpen(false); openLayer($('#help')); return; }
  const g = e.target.closest('[data-help-go]');
  if (g) { e.preventDefault(); closeLayers(); damFolder = g.dataset.helpGo; go('photos'); }
});

/* ---------- Lanceur « Créer » ---------- */
// Une option indisponible reste visible, avec sa raison (plutôt que de disparaître)
function paintCreate() {
  const box = $('#create-list');
  box.innerHTML = '';
  const full = isFree() && usedCount() >= FREE_LIMIT;
  const opts = [
    { m: 'tpl', ic: 'i-new', t: 'Un visuel', d: 'Podium, résultats, affiche… à partir d’un modèle.', run: () => go('nouveau'), off: full && 'Tes 3 visuels offerts sont utilisés.' },
    { m: 'kits', ic: 'i-layers', t: 'Une série de posts', d: 'Plusieurs visuels pensés ensemble, au bon moment.', run: () => go('kits') },
    { m: 'cal', ic: 'i-cal', t: 'Prévoir une publication', d: 'Placer un visuel dans le calendrier.', run: () => { calMode = 'liste'; go('calendrier'); } },
    { m: 'pho', ic: 'i-media', t: 'Des photos', d: 'Les ranger dans les photos du club.', run: () => { damFolder = 'photos'; go('photos'); $('#ph-file').click(); } },
    { m: 'club', ic: 'i-users', t: 'Un coureur', d: 'L’ajouter à l’effectif.', run: () => { go('effectif'); $('#r-first').focus(); } },
  ];
  opts.forEach((o) => {
    const b = mk('button', 'launch__item');
    b.type = 'button'; b.dataset.m = o.m;
    const ic = mk('span', 'launch__ic'); ic.append(icon(o.ic));
    const tx = mk('span', 'launch__txt'); tx.append(mk('b', '', o.t), mk('span', '', o.off || o.d));
    b.append(ic, tx, icon('i-chev', 'launch__go'));
    if (o.off) {
      b.disabled = true; b.classList.add('is-off');
      const up = mk('a', 'launch__up', 'Voir les forfaits');
      up.href = '#abonnement'; up.dataset.view = 'abonnement';
      const wrap = mk('div', 'launch__row'); wrap.append(b, up);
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

/* ---------- Kits : outils communs ---------- */
const FMT_NOM = { post: 'post', carre: 'carré', story: 'story', facebook: 'Facebook' };
const plural = (n, w) => `${n} ${n > 1 ? ({ story: 'stories', Facebook: 'Facebook' }[w] || w + 's') : w}`;
const fmtSummary = (k) => {
  const c = {};
  k.livrables.forEach((l) => { c[l.format] = (c[l.format] || 0) + 1; });
  return Object.entries(c).map(([f, n]) => plural(n, FMT_NOM[f])).join(' · ');
};
const missing = (k) => k.besoins.filter((b) => !KCK.BESOINS[b].ok(data));
const isNow = (k) => k.mois.includes(new Date().getMonth());
// Dernier visuel fait pour une étape d'un kit (dans les 3 dernières semaines)
const stepDone = (k, i) => {
  const lim = Date.now() - 21 * 864e5;
  return (data.visuals || []).find((x) => x.campaign === k.id && Number(x.step) === i && new Date(x.createdAt).getTime() > lim);
};
// Filtres partagés par le hub et la page Kits
function kitMatch(k, { q = '', fmt = '', per = '', cat = '' } = {}) {
  if (q && !matchAll([k.nom, k.accroche, k.periode, ...k.livrables.map((l) => `${l.titre} ${PCT.TPL[l.tpl].nom}`)].join(' '), q)) return false;
  if (fmt && !k.livrables.some((l) => l.format === fmt)) return false;
  if (per === 'now' && !(isNow(k) || !k.mois.length)) return false;
  if (cat) { const c = PCT.CATS.find((x) => x.id === cat); if (c && !k.livrables.some((l) => c.tpls.includes(l.tpl))) return false; }
  return true;
}
const kitsSorted = () => [...KCK.KITS].sort((a, b) => Number(isNow(b)) - Number(isNow(a)));
const renderSample = (cv, tpl, format, scale) => {
  const ex = PCT.sample(tpl, kitFor());
  ex.v.format = format;
  return PCT.render(cv, ex.v, ex.club, scale).then(() => cv.classList.add('is-ready')).catch(() => {});
};
// Couverture d'un kit : halo pastel de la couleur du kit, icône et icône en filigrane
const KIT_IC = { course: 'i-flag', saison: 'i-rocket', organisation: 'i-megaphone', recrutement: 'i-users', bilan: 'i-trophy', merci: 'i-heart' };
function kitCover(k) {
  const c = mk('span', 'kcov');
  c.style.setProperty('--k', k.couleur);
  const ic = `<svg><use href="#${KIT_IC[k.id] || 'i-layers'}"/></svg>`;
  c.innerHTML = `<span class="kcov__ic">${ic}</span><span class="kcov__deco" aria-hidden="true">${ic}</span>`;
  const n = mk('span', 'kcov__n');
  n.append(mk('b', '', String(k.livrables.length)), document.createTextNode(k.livrables.length > 1 ? 'visuels prêts à faire' : 'visuel prêt à faire'));
  c.append(n);
  return c;
}
// Formats d'un kit en pastilles (2 posts · 1 Facebook · 1 story)
function kitFormats(k) {
  const box = mk('span', 'kfmts');
  const c = {};
  k.livrables.forEach((l) => { c[l.format] = (c[l.format] || 0) + 1; });
  Object.entries(c).forEach(([f, n]) => { const s = mk('span', 'kfmt'); s.append(mk('i', `kfmt__${f}`), document.createTextNode(plural(n, FMT_NOM[f]))); box.append(s); });
  return box;
}
function badge(text, cls = '') { return mk('span', `pastille ${cls}`, text); }
function kitCard(k) {
  const card = mk('button', 'opcard');
  card.type = 'button';
  card.style.setProperty('--k', k.couleur);
  const cover = mk('span', 'opcard__cover'); cover.append(kitCover(k));
  const body = mk('span', 'opcard__body');
  const top = mk('span', 'opcard__badges');
  top.append(isNow(k) ? badge('Recommandé ce mois-ci', 'pastille--blue') : badge(k.mois.length ? k.periode : 'Toute l’année'));
  const done = k.livrables.filter((_, j) => stepDone(k, j)).length;
  if (done) top.append(badge(`${done}/${k.livrables.length} faits`, 'pastille--green'));
  const miss = missing(k).length;
  body.append(top, mk('b', 'opcard__title', k.nom), mk('span', 'opcard__desc', k.accroche), kitFormats(k));
  if (miss) body.append(mk('span', 'opcard__warn', `${miss} élément${miss > 1 ? 's' : ''} à compléter`));
  card.append(cover, body);
  card.setAttribute('aria-label', `${k.nom}. ${k.periode}. ${plural(k.livrables.length, 'visuel')}. Voir le kit`);
  card.addEventListener('click', () => openKit(k.id));
  return card;
}
// Couverture d'un modèle : même style que les kits (halo, icône, icône en filigrane)
const TPL_IC = {
  victoire: ['i-star', '#e8590c'], podium: ['i-podium', '#2443CB'], resultats: ['i-list', '#5b5bd6'], citation: ['i-quote', '#a23fd1'],
  bilan: ['i-trophy', '#5b5bd6'], affiche: ['i-megaphone', '#e8590c'], engages: ['i-flag', '#2443CB'], programme: ['i-cal', '#1f8a4c'],
  info: ['i-alert', '#c2410c'], bienvenue: ['i-sparkle', '#1f8a4c'], recrute: ['i-rocket', '#a23fd1'], trio: ['i-users', '#0e7490'],
  chiffre: ['i-hash', '#2443CB'], merci: ['i-heart', '#d6336c'], partenaires: ['i-team', '#d6336c'],
};
function tplCover(id) {
  const [ic, col] = TPL_IC[id] || ['i-layers', '#2443CB'];
  const c = mk('span', 'kcov');
  c.style.setProperty('--k', col);
  const svg = `<svg><use href="#${ic}"/></svg>`;
  c.innerHTML = `<span class="kcov__ic">${svg}</span><span class="kcov__deco" aria-hidden="true">${svg}</span>`;
  const cat = (PCT.CATS || []).find((x) => x.tpls.includes(id));
  const n = mk('span', 'kcov__n kcov__n--cat');
  n.textContent = cat ? cat.nom : 'Modèle';
  c.append(n);
  return c;
}
function tplCard(id, fmt) {
  const t = PCT.TPL[id];
  const a = mk('a', 'opcard opcard--tpl');
  a.href = `editeur.html?type=${id}${fmt ? `&format=${fmt}` : ''}`;
  const cover = mk('span', 'opcard__cover');
  cover.append(tplCover(id));
  const body = mk('span', 'opcard__body');
  const top = mk('span', 'opcard__badges');
  top.append((PCT.NEW || []).includes(id) ? badge('Nouveau', 'pastille--blue') : badge('Modèle'));
  const fm = mk('span', 'kfmts');
  [['post', 'Post'], ['story', 'Story'], ['facebook', 'Facebook']].forEach(([f, n]) => { const x = mk('span', 'kfmt'); x.append(mk('i', `kfmt__${f}`), document.createTextNode(n)); fm.append(x); });
  body.append(top, mk('b', 'opcard__title', t.nom), mk('span', 'opcard__desc', t.desc), fm);
  a.append(cover, body);
  return a;
}

/* ---------- Accueil : modules, recommandés, recherche globale ---------- */
let photoCount = null;
function paintModules() {
  const box = $('#modules');
  if (!box) return;
  const planned = (data.visuals || []).filter((x) => x.planned && !x.published && x.planned >= todayKey()).length;
  const mods = [
    { m: 'kits', view: 'kits', t: 'Kits de campagne', n: plural(KCK.KITS.length, 'kit'), ic: 'i-layers' },
    { m: 'tpl', view: 'nouveau', t: 'Modèles', n: plural(PCT.LIST.length, 'modèle'), ic: 'i-new' },
    { m: 'cal', view: 'calendrier', t: 'Calendrier', n: planned ? `${planned} publication${planned > 1 ? 's' : ''} prévue${planned > 1 ? 's' : ''}` : 'Rien de prévu', ic: 'i-cal' },
    { m: 'pho', view: 'photos', t: 'Photos et logos', n: photoCount == null ? 'Photos et logos' : plural(photoCount, 'photo'), ic: 'i-media' },
  ];
  box.innerHTML = '';
  mods.forEach((o) => {
    const a = mk('a', 'module');
    a.href = `#${o.view}`; a.dataset.view = o.view; a.dataset.m = o.m;
    a.append(mk('b', '', o.t), mk('span', '', o.n), icon(o.ic, 'module__ic'));
    box.append(a);
  });
}
const hubF = { fmt: '', cat: '', per: '' };
let recoKey = '';
function paintReco() {
  const box = $('#reco');
  const key = JSON.stringify([hubF, data.club, data.c1, data.c2, data.logo, (data.visuals || []).length]);
  if (key === recoKey && box.children.length) return;
  recoKey = key;
  box.innerHTML = '';
  kitsSorted().filter((k) => kitMatch(k, hubF)).forEach((k) => box.append(kitCard(k)));
  const c = hubF.cat && PCT.CATS.find((x) => x.id === hubF.cat);
  const tpls = [...PCT.LIST].sort((a, b) => Number((PCT.NEW || []).includes(b)) - Number((PCT.NEW || []).includes(a)))
    .filter((id) => !c || c.tpls.includes(id));
  if (hubF.per !== 'now') tpls.forEach((id) => box.append(tplCard(id, hubF.fmt)));
  $('#reco-none').hidden = box.children.length > 0;
  box.scrollLeft = 0;
}
(() => {
  const sel = $('#hub-cat');
  PCT.CATS.forEach((c) => { const o = mk('option', '', c.nom); o.value = c.id; sel.append(o); });
  [['#hub-fmt', 'fmt'], ['#hub-cat', 'cat'], ['#hub-per', 'per']].forEach(([s, k]) => $(s).addEventListener('change', (e) => { hubF[k] = e.target.value === 'all' ? '' : e.target.value; paintReco(); }));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-hub-reset]')) return;
    Object.keys(hubF).forEach((k) => { hubF[k] = ''; });
    ['#hub-fmt', '#hub-cat', '#hub-per'].forEach((s) => { $(s).value = ''; });
    paintReco();
  });
  const scroll = (dir) => { const r = $('#reco'); r.scrollBy({ left: dir * r.clientWidth * 0.9, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  $('#reco-prev').addEventListener('click', () => scroll(-1));
  $('#reco-next').addEventListener('click', () => scroll(1));
})();

// Recherche globale : kits, modèles, visuels et pages, depuis l'accueil
const PAGES = [
  { t: 'Effectif', d: 'Les coureurs du club', view: 'effectif' }, { t: 'Logo et couleurs', d: 'Logo, couleurs, partenaires', view: 'kit' },
  { t: 'Calendrier', d: 'Les publications prévues', view: 'calendrier' }, { t: 'Photos et logos', d: 'Photos, logos et guides', view: 'photos' },
  { t: 'Équipe', d: 'Les bénévoles du club', view: 'equipe' }, { t: 'Abonnement', d: 'Forfait et paiement', view: 'abonnement' },
];
let hubHits = [];
let hubAt = -1;
function hubSearch(q) {
  const ul = $('#hub-results');
  const input = $('#hub-q');
  hubHits = [];
  if (q.trim().length >= 2) {
    KCK.KITS.forEach((k) => { if (kitMatch(k, { q })) hubHits.push({ type: 'Kit', t: k.nom, d: k.periode, run: () => openKit(k.id) }); });
    PCT.LIST.forEach((id) => { const t = PCT.TPL[id]; if (matchAll(`${t.nom} ${t.desc}`, q)) hubHits.push({ type: 'Modèle', t: t.nom, d: t.desc, run: () => { location.href = `editeur.html?type=${id}`; } }); });
    (data.visuals || []).forEach((v) => { if (matchAll(`${visTitle(v)} ${visKind(v)} ${kitOf(v)?.nom || ''}`, q)) hubHits.push({ type: 'Visuel', t: visTitle(v), d: `${visKind(v)} · ${statusOf(v).nom}`, run: () => { location.href = `editeur.html?id=${encodeURIComponent(v.id)}`; } }); });
    PAGES.forEach((p) => { if (matchAll(`${p.t} ${p.d}`, q)) hubHits.push({ type: 'Page', t: p.t, d: p.d, run: () => go(p.view) }); });
  }
  hubHits = hubHits.slice(0, 8);
  hubAt = -1;
  ul.innerHTML = '';
  hubHits.forEach((h, i) => {
    const li = mk('li', 'hit');
    li.id = `hit-${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
    const tx = mk('span', 'hit__txt'); tx.append(mk('b', '', h.t), mk('small', '', h.d));
    li.append(mk('span', `hit__type hit__type--${norm(h.type)}`, h.type), tx);
    li.addEventListener('mousedown', (e) => { e.preventDefault(); h.run(); hubClose(); });
    ul.append(li);
  });
  if (q.trim().length >= 2 && !hubHits.length) { const li = mk('li', 'hit hit--none', `Aucun résultat pour « ${q.trim()} ».`); ul.append(li); }
  const open = q.trim().length >= 2;
  ul.hidden = !open;
  input.setAttribute('aria-expanded', String(open));
  input.removeAttribute('aria-activedescendant');
}
function hubClose() { $('#hub-results').hidden = true; $('#hub-q').setAttribute('aria-expanded', 'false'); }
$('#hub-q').addEventListener('input', (e) => hubSearch(e.target.value));
$('#hub-q').addEventListener('blur', () => setTimeout(hubClose, 120));
$('#hub-q').addEventListener('keydown', (e) => {
  if (!hubHits.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    hubAt = (hubAt + (e.key === 'ArrowDown' ? 1 : -1) + hubHits.length) % hubHits.length;
    $$('#hub-results .hit').forEach((li, i) => li.setAttribute('aria-selected', String(i === hubAt)));
    e.target.setAttribute('aria-activedescendant', `hit-${hubAt}`);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    (hubHits[Math.max(0, hubAt)]).run(); hubClose();
  } else if (e.key === 'Escape') { e.stopPropagation(); hubClose(); }
});

/* ---------- Page Kits de campagne ---------- */
const kitsF = { q: '', fmt: '', per: '' };
let kitsKey = '';
function paintKits() {
  const grid = $('#kits-grid');
  const key = JSON.stringify([kitsF, data.club, data.c1, data.c2, data.logo, data.riders.length, data.sponsors.length, (data.visuals || []).length]);
  if (key === kitsKey && grid.children.length) return;
  kitsKey = key;
  grid.innerHTML = '';
  const list = kitsSorted().filter((k) => kitMatch(k, kitsF));
  list.forEach((k) => grid.append(kitCard(k)));
  const active = Object.values(kitsF).some(Boolean);
  $('#kits-count').textContent = `${plural(list.length, 'kit')}${active ? ` sur ${KCK.KITS.length}` : ''}`;
  $('#kits-reset').hidden = !active;
  $('#kits-none').hidden = list.length > 0;
  UX.cascade(grid);
}
let kqT;
$('#kits-q').addEventListener('input', (e) => { clearTimeout(kqT); kqT = setTimeout(() => { kitsF.q = e.target.value.trim(); paintKits(); }, 150); });
$('#kits-fmt').addEventListener('change', (e) => { kitsF.fmt = e.target.value; paintKits(); });
$('#kits-per').addEventListener('change', (e) => { kitsF.per = e.target.value === 'all' ? '' : e.target.value; paintKits(); });
['#kits-reset', '#kits-reset2'].forEach((s) => $(s).addEventListener('click', () => {
  Object.keys(kitsF).forEach((k) => { kitsF[k] = ''; });
  $('#kits-q').value = ''; $('#kits-fmt').value = ''; $('#kits-per').value = '';
  paintKits();
}));

/* ---------- Aperçu d'un kit ---------- */
let kv = { id: '', step: 0, fmt: '', tab: 'preview' };
function openKit(id, step = 0) {
  kv = { id, step, fmt: '', tab: 'preview' };
  paintKit();
  openLayer($('#kitview'), $('#kv-go'));
}
function paintKit() {
  const k = KCK.get(kv.id);
  const box = $('#kitview .op');
  box.style.setProperty('--k', k.couleur);
  const cover = $('#kv-cover');
  cover.innerHTML = '';
  cover.append(kitCover(k));
  $('#kv-title').textContent = k.nom;
  $('#kv-period').textContent = k.mois.length ? `${k.periode}${isNow(k) ? ' · c’est le moment' : ''}` : 'Toute l’année';
  $('#kv-desc').textContent = k.accroche;
  const tags = $('#kv-tags');
  tags.innerHTML = '';
  [...new Set(k.livrables.map((l) => PCT.TPL[l.tpl].nom))].forEach((t) => tags.append(mk('li', '', t)));
  // Prérequis, visibles avant de commencer, jamais bloquants
  const needs = $('#kv-needs');
  needs.innerHTML = '';
  k.besoins.forEach((b) => {
    const n = KCK.BESOINS[b];
    const ok = n.ok(data);
    const li = mk('li', ok ? 'is-ok' : 'is-miss');
    li.append(icon(ok ? 'i-check' : 'i-alert'), mk('span', '', ok ? n.nom : `${n.nom} : à ajouter`));
    if (!ok) { const a = mk('a', '', 'Compléter'); a.href = `#${n.vue}`; a.dataset.view = n.vue; li.append(a); }
    needs.append(li);
  });
  // Filtre des visuels par format
  const fmts = [...new Set(k.livrables.map((l) => l.format))];
  const sel = $('#kv-fmt');
  sel.innerHTML = '';
  [['', 'Tous les formats'], ...fmts.map((f) => [f, PCT.FORMATS[f].label])].forEach(([v, t]) => { const o = mk('option', '', t); o.value = v; sel.append(o); });
  sel.value = kv.fmt;
  sel.closest('.dd').hidden = fmts.length < 2;
  // Liste des visuels du kit, avec miniature
  const ol = $('#kv-steps');
  ol.innerHTML = '';
  k.livrables.forEach((l, i) => {
    if (kv.fmt && l.format !== kv.fmt) return;
    const li = mk('li');
    const b = mk('button', `step${i === kv.step ? ' is-on' : ''}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === kv.step));
    const th = mk('span', `step__th step__th--${l.format}`); const cv = mk('canvas'); th.append(cv);
    renderSample(cv, l.tpl, l.format, 0.07);
    const t = mk('span', 'step__t');
    t.append(mk('b', '', `${i + 1}. ${l.titre}`), mk('small', '', `${PCT.FORMATS[l.format].label} · ${l.quand}`));
    b.append(th, t);
    const d = stepDone(k, i);
    if (d) b.append(mk('span', 'pastille pastille--green', `Fait le ${fmtDay(dayKey(d.createdAt))}`));
    b.addEventListener('click', () => { kv.step = i; paintKit(); });
    li.append(b); ol.append(li);
  });
  // Onglets
  $$('[data-kv-tab]').forEach((t) => { const on = t.dataset.kvTab === kv.tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
  $('#kv-panel-preview').hidden = kv.tab !== 'preview';
  $('#kv-panel-tips').hidden = kv.tab !== 'tips';
  $('#kv-tips-n').textContent = `(${k.conseils.length})`;
  const tips = $('#kv-tips');
  tips.innerHTML = '';
  k.conseils.forEach((c) => { const li = mk('li'); li.append(icon('i-sparkle'), mk('span', '', c)); tips.append(li); });
  // Aperçu façon publication : avatar du club, visuel, légende prête à copier
  const l = k.livrables[kv.step];
  const av = $('#kv-av');
  av.textContent = data.logo ? '' : initials(clubName());
  av.style.backgroundImage = data.logo ? `url("${data.logo}")` : '';
  av.classList.toggle('has-img', !!data.logo);
  $('#kv-club').textContent = clubName();
  $('#kv-when').textContent = `${PCT.FORMATS[l.format].label} · à publier : ${l.quand.toLowerCase()}`;
  const media = $('#kitview .post__media');
  media.dataset.format = l.format;
  const cv = $('#kv-canvas');
  cv.classList.remove('is-ready');
  renderSample(cv, l.tpl, l.format, 0.5);
  $('#kv-caption').textContent = (l.legende || '').replaceAll('{club}', clubName());
  const F = PCT.FORMATS[l.format];
  $('#kv-meta').textContent = `${PCT.TPL[l.tpl].nom} · ${F.label} ${F.ratio} · ${F.w} × ${F.h} px`;
  const goBtn = $('#kv-go');
  goBtn.href = `editeur.html?type=${l.tpl}&format=${l.format}&campagne=${k.id}&etape=${kv.step}`;
  goBtn.textContent = stepDone(k, kv.step) ? 'Refaire ce visuel' : 'Créer ce visuel';
  const idx = KCK.KITS.indexOf(k);
  $('#kv-prev').disabled = idx === 0;
  $('#kv-next').disabled = idx === KCK.KITS.length - 1;
}
$('#kv-fmt').addEventListener('change', (e) => {
  kv.fmt = e.target.value;
  const k = KCK.get(kv.id);
  if (kv.fmt && k.livrables[kv.step].format !== kv.fmt) kv.step = k.livrables.findIndex((l) => l.format === kv.fmt);
  paintKit();
});
$$('[data-kv-tab]').forEach((t) => t.addEventListener('click', () => { kv.tab = t.dataset.kvTab; paintKit(); t.focus(); }));
const kvMove = (d) => { const i = KCK.KITS.findIndex((k) => k.id === kv.id) + d; if (i >= 0 && i < KCK.KITS.length) { kv = { ...kv, id: KCK.KITS[i].id, step: 0, fmt: '' }; paintKit(); } };
$('#kv-prev').addEventListener('click', () => kvMove(-1));
$('#kv-next').addEventListener('click', () => kvMove(1));
$('#kv-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#kv-caption').textContent); UX.toast('Légende copiée.'); }
  catch { UX.toast('Copie impossible : sélectionne le texte à la main.', true); }
});

/* ---------- Accueil : à publier cette semaine ---------- */
function paintMoment() {
  const box = $('#moment');
  if (!box) return;
  const t = todayKey();
  const week = (data.visuals || []).filter((x) => x.planned && !x.published && x.planned <= addDays(t, 7))
    .sort((a, b) => a.planned.localeCompare(b.planned)).slice(0, 4);
  box.innerHTML = '';
  box.append(mk('h2', 'week__h', 'À publier cette semaine'));
  const ul = mk('ul', 'week');
  if (!week.length) {
    const li = mk('li', 'week__none', 'Rien de prévu. Donne une date à un visuel pour qu’il apparaisse ici.');
    ul.append(li);
  }
  week.forEach((vis) => {
    const st = statusOf(vis);
    const li = mk('li');
    const b = mk('button'); b.type = 'button';
    // Pastille de date : jour de la semaine et numéro, aux couleurs du statut
    const d = new Date(`${vis.planned}T12:00:00`);
    const cal = mk('span', `week__cal week__cal--${st.id}`);
    cal.append(mk('small', '', d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')), mk('b', '', String(d.getDate())));
    const title = visTitle(vis); const kind = visKind(vis);
    const when = vis.planned === t ? 'Aujourd’hui' : vis.planned < t ? 'En retard' : '';
    const txt = mk('span', 'week__txt');
    txt.append(mk('b', '', title), mk('small', when ? `st-txt--${st.id}` : '', [when, kind !== title ? kind : ''].filter(Boolean).join(' · ') || 'Visuel à publier'));
    b.append(cal, txt);
    b.addEventListener('click', () => openPlan(vis));
    li.append(b); ul.append(li);
  });
  const more = mk('a', 'week__more', 'Ouvrir le calendrier'); more.href = '#calendrier'; more.dataset.view = 'calendrier';
  box.append(ul, more);
  box.hidden = false;
}

/* ---------- Prévoir une publication ---------- */
let planVis = null;
function openPlan(vis, day) {
  planVis = vis;
  $('#plan-pick').hidden = !day;
  $('#plan-sub').textContent = `${visKind(vis)} · ${visTitle(vis)}`;
  $('#plan-date').value = day || vis.planned || '';
  $('#plan-done').checked = !!vis.published;
  $('#plan-clear').hidden = !vis.planned && !vis.published;
  $('#plan-open').href = `editeur.html?id=${encodeURIComponent(vis.id)}`;
  openLayer($('#plan'), $('#plan-date'));
}
// Clic sur un jour du calendrier : choisir le visuel à prévoir ce jour-là (ou en créer un)
function planDay(day) {
  const todo = (data.visuals || []).filter((x) => !x.published);
  if (!todo.length) { location.hash = '#nouveau'; UX.toast('Crée d’abord un visuel, puis choisis sa date.'); return; }
  const sel = $('#plan-vis');
  sel.innerHTML = '';
  todo.forEach((x, i) => { const o = mk('option', '', `${visKind(x)} · ${visTitle(x)}`); o.value = i; sel.append(o); });
  sel.onchange = () => openPlan(todo[sel.value], $('#plan-date').value || day);
  openPlan(todo[0], day);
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
  repaintOrga();
  UX.undo('Retiré du calendrier.', {
    commit: () => KC.saveVisual(vis).catch(() => UX.toast('Enregistrement impossible. Réessaie.', true)),
    restore: () => { Object.assign(vis, before); repaintOrga(); },
  });
});

/* ---------- Calendrier : mois, semaine ou liste ---------- */
let calMode = 'mois';
let calY = new Date().getFullYear();
let calM = new Date().getMonth();
let calW = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d); })();
const MOIS = (y, m) => capFirst(new Date(y, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
function calItem(vis, long) {
  const st = statusOf(vis);
  const b = mk('button', `ev ev--${st.id}${long ? ' ev--long' : ''}`);
  b.type = 'button';
  if (long) b.append(mk('b', '', visTitle(vis)), mk('small', '', `${visKind(vis)} · ${st.nom}`));
  else b.textContent = visTitle(vis);
  b.title = `${visKind(vis)} · ${st.nom}`;
  b.setAttribute('aria-label', `${visTitle(vis)}, ${visKind(vis)}, ${st.nom}`);
  b.addEventListener('click', () => openPlan(vis));
  return b;
}
function paintCal() {
  $$('[data-cal-mode]').forEach((b) => { const on = b.dataset.calMode === calMode; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
  $('#cal-month').hidden = calMode === 'liste';
  $('#cal-list').hidden = calMode !== 'liste';
  $('#cal-today').textContent = calMode === 'semaine' ? 'Cette semaine' : 'Aujourd’hui';
  $('#cal-prev').setAttribute('aria-label', calMode === 'semaine' ? 'Semaine précédente' : 'Mois précédent');
  $('#cal-next').setAttribute('aria-label', calMode === 'semaine' ? 'Semaine suivante' : 'Mois suivant');
  // Temps forts : les kits conseillés pour le mois affiché
  const mbox = $('#cal-moment');
  mbox.innerHTML = '';
  const shownM = calMode === 'mois' ? calM : calMode === 'semaine' ? fromKey(calW).getMonth() : new Date().getMonth();
  const ks = KCK.duMois(shownM);
  if (ks.length) {
    mbox.append(mk('p', 'cal-moment__h', `Temps forts de ${new Date(2000, shownM, 1).toLocaleDateString('fr-FR', { month: 'long' })}`));
    ks.forEach((k) => {
      const b = mk('button', 'kchip'); b.type = 'button';
      b.style.setProperty('--k', k.couleur);
      b.append(mk('i'), mk('b', '', k.nom), mk('span', '', fmtSummary(k)));
      b.addEventListener('click', () => openKit(k.id));
      mbox.append(b);
    });
  }
  const list = (data.visuals || []);
  const byDay = {};
  list.forEach((vis) => { const d = calDay(vis); if (d) (byDay[d] = byDay[d] || []).push(vis); });
  const t = todayKey();
  const grid = $('#cal-grid');
  // Calendrier vide : expliquer comment le remplir (cliquer sur un jour ne crée rien)
  $('#cal-vide').hidden = calMode === 'liste' || Object.keys(byDay).length > 0;
  if (calMode === 'mois') {
    grid.className = 'cal__grid';
    $('#cal-title').textContent = MOIS(calY, calM);
    grid.innerHTML = '';
    ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].forEach((d) => grid.append(mk('span', 'cal__dow', d)));
    const first = new Date(calY, calM, 1);
    const shift = (first.getDay() + 6) % 7; // semaine qui commence le lundi
    const days = new Date(calY, calM + 1, 0).getDate();
    const cells = Math.ceil((shift + days) / 7) * 7;
    for (let c = 0; c < cells; c++) {
      const date = new Date(calY, calM, c - shift + 1);
      const k = dayKey(date);
      const cell = mk('div', 'cal__day');
      if (date.getMonth() !== calM) cell.classList.add('is-out');
      if (k === t) cell.classList.add('is-today');
      const n = mk('button', 'cal__n', date.getDate()); n.type = 'button'; // au clavier aussi
      n.addEventListener('click', () => planDay(k));
      n.setAttribute('aria-label', `Prévoir un visuel le ${fmtDay(k, { day: 'numeric', month: 'long' })}${k === t ? ', aujourd’hui' : ''}`);
      cell.append(n);
      cell.addEventListener('click', (e) => { if (!e.target.closest('button')) planDay(k); });
      const evs = byDay[k] || [];
      evs.slice(0, 3).forEach((vis) => cell.append(calItem(vis)));
      if (evs.length > 3) {
        const more = mk('button', 'ev ev--more', `+ ${evs.length - 3} autres`); more.type = 'button';
        more.addEventListener('click', () => { calW = addDays(k, -((date.getDay() + 6) % 7)); calMode = 'semaine'; paintCal(); });
        cell.append(more);
      }
      grid.append(cell);
    }
  } else if (calMode === 'semaine') {
    grid.className = 'cal__grid cal__grid--week';
    const end = addDays(calW, 6);
    $('#cal-title').textContent = `Du ${fmtDay(calW)} au ${fmtDay(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
    grid.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const k = addDays(calW, i);
      const col = mk('div', `cal__col${k === t ? ' is-today' : ''}`);
      const h = mk('p', 'cal__colh');
      h.append(mk('span', '', fromKey(k).toLocaleDateString('fr-FR', { weekday: 'short' })), mk('b', 'cal__n', fromKey(k).getDate()));
      col.append(h);
      const evs = byDay[k] || [];
      evs.forEach((vis) => col.append(calItem(vis, true)));
      const add = mk('button', 'cal__free', '+ Prévoir'); add.type = 'button';
      add.addEventListener('click', () => planDay(k));
      col.append(add);
      grid.append(col);
    }
  } else {
    const box = $('#cal-list');
    box.innerHTML = '';
    const section = (titre, items, empty, withPlan) => {
      const sec = mk('section', 'panel clist');
      const h = mk('h2', '', titre); h.append(mk('span', 'muted-n', items.length));
      sec.append(h);
      const ul = mk('ul');
      if (!items.length) ul.append(mk('li', 'clist__empty', empty));
      items.forEach((vis) => {
        const st = statusOf(vis);
        const li = mk('li');
        const d = mk('span', 'clist__d', calDay(vis) ? capFirst(fmtDay(calDay(vis), { weekday: 'short', day: 'numeric', month: 'short' })) : '—');
        const tt = mk('span', 'clist__t');
        tt.append(mk('b', '', visTitle(vis)), mk('small', '', [visKind(vis), kitOf(vis)?.nom].filter(Boolean).join(' · ')));
        const act = mk('button', 'btn-line btn-line--sm', withPlan ? 'Prévoir' : 'Modifier'); act.type = 'button';
        act.setAttribute('aria-label', `${act.textContent} « ${visTitle(vis)} »`);
        act.addEventListener('click', () => openPlan(vis));
        li.append(d, tt, mk('span', `st-badge st-badge--${st.id}`, st.nom), act);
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
$('#cal-prev').addEventListener('click', () => { if (calMode === 'semaine') calW = addDays(calW, -7); else { calM--; if (calM < 0) { calM = 11; calY--; } } paintCal(); });
$('#cal-next').addEventListener('click', () => { if (calMode === 'semaine') calW = addDays(calW, 7); else { calM++; if (calM > 11) { calM = 0; calY++; } } paintCal(); });
$('#cal-today').addEventListener('click', () => {
  const d = new Date(); calY = d.getFullYear(); calM = d.getMonth();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); calW = dayKey(d);
  paintCal();
});
$$('[data-cal-mode]').forEach((b) => b.addEventListener('click', () => { calMode = b.dataset.calMode; paintCal(); }));

/* ---------- Mes visuels : onglets de statut, filtres gardés dans l'adresse, export ---------- */
const STATUTS = [
  { id: 'tous', nom: 'Tous', ok: () => true },
  { id: 'brouillons', nom: 'Brouillons', ok: (s) => s === 'draft' },
  { id: 'telecharges', nom: 'Téléchargés', ok: (s) => s === 'ready' },
  { id: 'prevus', nom: 'Prévus', ok: (s) => s === 'plan' || s === 'late' },
  { id: 'publies', nom: 'Publiés', ok: (s) => s === 'pub' },
];
const qs = new URLSearchParams(location.search);
const visF = {
  q: qs.get('q') || '',
  s: STATUTS.some((x) => x.id === qs.get('statut')) ? qs.get('statut') : 'tous',
  fmt: ['post', 'carre', 'story', 'facebook'].includes(qs.get('format')) ? qs.get('format') : '',
  per: ['30', '90', '365'].includes(qs.get('periode')) ? qs.get('periode') : '',
};
$('#vis-q').value = visF.q; $('#vis-fmt').value = visF.fmt; $('#vis-per').value = visF.per;
function keepFilters() {
  const u = new URL(location.href);
  [['q', visF.q], ['statut', visF.s === 'tous' ? '' : visF.s], ['format', visF.fmt], ['periode', visF.per]]
    .forEach(([k, v]) => { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); });
  history.replaceState(null, '', u);
}
const visBase = (vis) => {
  if (visF.q && !matchAll([visTitle(vis), visKind(vis), kitOf(vis)?.nom].join(' '), visF.q)) return false;
  if (visF.fmt && (vis.format || 'post') !== visF.fmt) return false;
  if (visF.per && new Date(vis.updatedAt || vis.createdAt).getTime() < Date.now() - Number(visF.per) * 864e5) return false;
  return true;
};
let shownVis = [];
function applyFilters() {
  const cards = [...$('#lib').children].filter((c) => c._vis);
  const counts = Object.fromEntries(STATUTS.map((x) => [x.id, 0]));
  shownVis = [];
  cards.forEach((c) => {
    const vis = c._vis;
    const st = statusOf(vis).id;
    const base = visBase(vis);
    STATUTS.forEach((x) => { if (base && x.ok(st)) counts[x.id]++; });
    const on = base && STATUTS.find((x) => x.id === visF.s).ok(st);
    c.hidden = !on;
    if (on) shownVis.push(vis);
  });
  const box = $('#vis-status');
  box.innerHTML = '';
  STATUTS.forEach((x) => {
    const b = mk('button', `tab${x.id === visF.s ? ' is-on' : ''}`, x.nom);
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(x.id === visF.s));
    b.append(mk('small', '', ` ${counts[x.id]}`));
    b.addEventListener('click', () => { visF.s = x.id; keepFilters(); applyFilters(); });
    box.append(b);
  });
  const active = Boolean(visF.q || visF.fmt || visF.per);
  $('#vis-count').textContent = cards.length ? plural(shownVis.length, 'visuel') : '';
  $('#vis-reset').hidden = !active;
  $('#vis-export').disabled = !shownVis.length;
  $('#lib-none').hidden = !(cards.length && !shownVis.length);
  $('#vis-status').hidden = !cards.length;
}
let qT;
$('#vis-q').addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => { visF.q = e.target.value.trim(); keepFilters(); applyFilters(); }, 150); });
$('#vis-fmt').addEventListener('change', (e) => { visF.fmt = e.target.value; keepFilters(); applyFilters(); });
$('#vis-per').addEventListener('change', (e) => { visF.per = e.target.value; keepFilters(); applyFilters(); });
document.addEventListener('click', (e) => {
  if (!e.target.closest('#vis-reset, [data-vis-reset]')) return;
  Object.assign(visF, { q: '', s: 'tous', fmt: '', per: '' });
  $('#vis-q').value = ''; $('#vis-fmt').value = ''; $('#vis-per').value = '';
  keepFilters(); applyFilters();
});
// Export de la liste affichée (tableur) : titre, modèle, format, statut, dates
$('#vis-export').addEventListener('click', () => {
  const cell = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const rows = [['Titre', 'Modèle', 'Format', 'Statut', 'Date prévue', 'Créé le', 'Kit']];
  shownVis.forEach((v) => rows.push([visTitle(v), visKind(v), PCT.FORMATS[v.format || 'post'].label, statusOf(v).nom, v.planned || '', dayKey(v.createdAt || Date.now()), kitOf(v)?.nom || '']));
  const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = mk('a'); a.href = URL.createObjectURL(blob); a.download = `kitclub-visuels-${todayKey()}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  UX.toast(`${plural(shownVis.length, 'visuel')} exporté${shownVis.length > 1 ? 's' : ''}.`);
});

/* ---------- Médiathèque : dossiers, sélection, guides partagés ---------- */
const RESSOURCES = [
  { t: 'Communication d’un club cycliste', d: 'Quoi publier toute la saison : calendrier, idées de posts, partenaires, droit à l’image.', href: 'communication-club-cycliste.html' },
  { t: 'Publier les résultats sur Instagram', d: 'Où trouver le classement, repérer les coureurs du club, créer le visuel.', href: 'resultats-course-velo-instagram.html' },
  { t: 'Le visuel podium', d: 'Les trois premiers mis en page automatiquement, aux couleurs du club.', href: 'visuel-podium-cyclisme.html' },
  { t: 'L’affiche de ta course', d: 'Affiche, engagés et résultats par catégorie quand le club organise.', href: 'affiche-course-cycliste.html' },
  { t: 'Où trouver tes résultats', d: 'Les sites où copier les classements, en un coup d’œil.', href: 'apercu.html#ressources' },
];
// Accueil : les guides en grand, le premier mis en avant
{
  const IC = ['i-megaphone', 'i-list', 'i-podium', 'i-flag', 'i-search'];
  const COL = ['#e8590c', '#2443CB', '#d6336c', '#1f8a4c', '#5b5bd6'];
  const box = $('#guides');
  if (box) RESSOURCES.forEach((r, i) => {
    const a = mk('a', `guide${i === 0 ? ' guide--main' : ''}`);
    a.href = r.href; a.target = '_blank'; a.rel = 'noopener';
    a.style.setProperty('--gc', COL[i % COL.length]);
    a.innerHTML = `<span class="guide__ic" aria-hidden="true"><svg><use href="#${IC[i % IC.length]}"/></svg></span><span class="guide__t"><b></b><span></span></span><span class="guide__go">Lire le guide</span>`;
    a.querySelector('b').textContent = r.t; a.querySelector('.guide__t span').textContent = r.d;
    // Le guide principal : la grande icône penchée à droite, comme la bannière de « Créer un visuel »
    if (i === 0) a.insertAdjacentHTML('beforeend', `<span class="guide__art" aria-hidden="true"><svg><use href="#${IC[0]}"/></svg></span>`);
    box.append(a);
  });
}
const DAM_NOM = { photos: 'Photos de course', logos: 'Logos des partenaires', ressources: 'Guides KitClub' };
let damFolder = 'photos';
let photosList = null;
const damSel = new Set();
async function paintPhotos() {
  try { photosList = await PCPhotos.list('photo'); } catch { photosList = []; }
  photoCount = photosList.length;
  paintModules();
  renderDam();
}
function damItems() {
  if (damFolder === 'photos') {
    const per = Number($('#dam-per').value || 0);
    return (photosList || []).filter((p) => !per || !p.created_at || new Date(p.created_at).getTime() > Date.now() - per * 864e5)
      .map((p) => ({ id: p.id, date: p.created_at, src: () => PCPhotos.thumb(p), remove: () => PCPhotos.remove(p.id) }));
  }
  return (data.partnerLogos || []).map((id) => ({ id, logo: true, src: () => PCPhotos.url(id), remove: () => PCPhotos.remove(id) }));
}
function renderDam() {
  $$('.dam__node').forEach((n) => { const on = n.dataset.dam === damFolder; n.classList.toggle('is-on', on); if (on) n.setAttribute('aria-current', 'true'); else n.removeAttribute('aria-current'); });
  $('#dam-n-photos').textContent = photosList ? photosList.length : '';
  $('#dam-n-logos').textContent = (data.partnerLogos || []).length;
  $('#dam-where').textContent = DAM_NOM[damFolder];
  const res = damFolder === 'ressources';
  ['#dam-selwrap', '#dam-del', '#dam-import'].forEach((s) => { $(s).hidden = res; });
  // Supprimer des photos : réservé à l'administrateur (règle aussi vérifiée par la base)
  if (data.role !== 'admin') ['#dam-selwrap', '#dam-del'].forEach((s) => { $(s).hidden = true; });
  $('#dam-perwrap').hidden = damFolder !== 'photos';
  $('#dam-import-txt').textContent = damFolder === 'logos' ? 'Importer des logos' : 'Importer des photos';
  $('#res-grid').hidden = !res;
  const grid = $('#photos-grid');
  damSel.clear();
  if (res) {
    grid.hidden = true; $('#photos-empty').hidden = true;
    const rg = $('#res-grid');
    rg.innerHTML = '';
    RESSOURCES.forEach((r) => {
      const a = mk('a', 'res');
      a.href = r.href; a.target = '_blank'; a.rel = 'noopener';
      const ic = mk('span', 'res__ic'); ic.append(icon('i-book'));
      const tag = mk('span', 'pastille'); tag.append(icon('i-lock'), document.createTextNode(' KitClub · lecture seule'));
      a.append(ic, mk('b', '', r.t), mk('span', 'res__d', r.d), tag);
      rg.append(a);
    });
    damSelPaint();
    return;
  }
  grid.hidden = false;
  grid.removeAttribute('aria-busy');
  grid.innerHTML = '';
  const items = photosList ? damItems() : [];
  items.forEach((it) => {
    const fig = mk('figure', `asset${it.logo ? ' asset--logo' : ''}`);
    fig.dataset.id = it.id;
    const pick = mk('label', 'asset__pick');
    const cb = mk('input'); cb.type = 'checkbox';
    cb.setAttribute('aria-label', it.logo ? 'Sélectionner ce logo' : 'Sélectionner cette photo');
    cb.addEventListener('change', () => { if (cb.checked) damSel.add(it.id); else damSel.delete(it.id); fig.classList.toggle('is-sel', cb.checked); damSelPaint(); });
    pick.append(cb);
    const th = mk('span', 'asset__th');
    const img = mk('img'); img.alt = ''; img.loading = 'lazy';
    it.src().then((u) => { if (u) img.src = u; });
    th.append(img);
    const cap = mk('figcaption', '', it.logo ? 'Logo partenaire' : it.date ? `Ajoutée le ${fmtDay(dayKey(it.date))}` : 'Photo');
    // Case de sélection (pour supprimer) : administrateur seulement
    fig.append(...(data.role === 'admin' ? [pick] : []), th, cap);
    grid.append(fig);
  });
  const empty = !items.length && photosList;
  $('#photos-empty').hidden = !empty;
  $('#photos-empty-txt').textContent = damFolder === 'logos'
    ? 'Aucun logo de partenaire. Ajoute-les ici : ils apparaissent dans le modèle « Partenaires ».'
    : $('#dam-per').value ? 'Aucune photo sur cette période.' : 'Aucune photo pour l’instant. Ajoute tes photos de course et les portraits de tes coureurs : tu les retrouveras dans l’éditeur.';
  $('#dam-first').textContent = damFolder === 'logos' ? 'Importer mes premiers logos' : 'Importer mes premières photos';
  $('#dam-first').hidden = damFolder === 'photos' && !!$('#dam-per').value;
  damSelPaint();
  UX.cascade(grid);
}
function damSelPaint() {
  const n = damSel.size;
  const total = $$('#photos-grid .asset:not([hidden])').length;
  const del = $('#dam-del');
  del.disabled = !n;
  del.lastChild.textContent = `Supprimer (${n})`;
  const all = $('#dam-all');
  all.checked = n > 0 && n === total;
  all.indeterminate = n > 0 && n < total;
  all.disabled = !total;
}
$('#dam-all').addEventListener('change', (e) => {
  $$('#photos-grid .asset:not([hidden]) input').forEach((cb) => { if (cb.checked !== e.target.checked) { cb.checked = e.target.checked; cb.dispatchEvent(new Event('change')); } });
});
$('#dam-del').addEventListener('click', () => {
  const ids = [...damSel];
  const items = damItems().filter((it) => ids.includes(it.id));
  const figs = ids.map((id) => $(`#photos-grid .asset[data-id="${CSS.escape(String(id))}"]`)).filter(Boolean);
  figs.forEach((f) => { f.hidden = true; });
  damSel.clear(); damSelPaint();
  const logos = damFolder === 'logos';
  const before = [...(data.partnerLogos || [])];
  if (logos) { data.partnerLogos = data.partnerLogos.filter((x) => !ids.includes(x)); save(); paintLogos(); }
  UX.undo(`${ids.length} ${logos ? 'logo' : 'photo'}${ids.length > 1 ? 's' : ''} supprimé${logos ? '' : 'e'}${ids.length > 1 ? 's' : ''}.`, {
    commit: async () => { for (const it of items) { try { await it.remove(); } catch (err) { console.error(err); } } paintPhotos(); },
    restore: () => { figs.forEach((f) => { f.hidden = false; f.classList.remove('is-sel'); f.querySelector('input').checked = false; }); if (logos) { data.partnerLogos = before; save(); paintLogos(); renderDam(); } },
  });
});
$$('.dam__node').forEach((n) => n.addEventListener('click', () => { damFolder = n.dataset.dam; renderDam(); }));
$('#dam-per').addEventListener('change', renderDam);
// « Importer » : photos dans la médiathèque, ou logos des partenaires selon le dossier ouvert
$('#dam-import').addEventListener('click', (e) => { if (damFolder === 'logos') { e.preventDefault(); $('#logo-files').click(); } });
$('#dam-first').addEventListener('click', () => { if (damFolder === 'logos') $('#logo-files').click(); else $('#ph-file').click(); });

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
  if (setupDone < 5) out.push({ id: `kit-club-${setupDone}`, ic: 'i-palette', m: 'tpl', t: `Ton club est configuré à ${setupDone}/5`, d: 'Logo, couleurs, partenaires, coureurs : chaque visuel sort ensuite tout seul à tes couleurs.', view: 'accueil' });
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
  // La cloche du haut sonne quand une nouvelle notification arrive
  if (unread > lastUnread) $$('.topbell').forEach((b) => { b.classList.remove('is-ring'); void b.offsetWidth; b.classList.add('is-ring'); });
  lastUnread = unread;
  $$('[data-notifs]').forEach((b) => b.setAttribute('aria-label', unread ? `Notifications, ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'));
  const ul = $('#notifs-list');
  ul.innerHTML = '';
  if (!list.length) ul.append(mk('li', 'notifs__empty', 'Rien de neuf pour l’instant.'));
  list.forEach((n) => {
    const li = mk('li');
    const b = mk('button', `notif${read.has(n.id) ? '' : ' is-new'}`); b.type = 'button'; b.dataset.m = n.m;
    const ic = mk('span', 'notif__ic'); ic.append(icon(n.ic));
    const tx = mk('span', 'notif__txt');
    const tb = mk('b', '', n.t);
    if (!read.has(n.id)) tb.append(mk('span', 'sr', ' (non lue)'));
    tx.append(tb, mk('span', '', n.d));
    b.append(ic, tx);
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

function paintAll() { paintClub(); paintHome(); paintRiders(); paintSponsors(); paintLibrary(); paintPlan(); paintKinds(); paintPhotos(); paintLogos(); paintTeam(); paintNotifs(); paintMe(); paintAccount(); paintModules(); paintReco(); if (!$('#v-palmares').hidden) paintPalmares(); if (!$('#v-calendrier').hidden) paintCal(); }
paintAll();
document.body.classList.remove('is-booting');
go(location.hash.slice(1) || 'accueil');
// Lien direct vers un kit (?kit=course), par ex. depuis l'éditeur ou une notification
{ const k = new URLSearchParams(location.search).get('kit'); if (k && KCK.get(k)) openKit(k); }
})();
