// KitClub — éditeur de visuel (modèles avec photos)
// Les visuels et les photos sont rangés en ligne (Supabase, voir cloud.js et photos.js).

(async () => {
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let bellCount = 0; // nombre d'alertes affiché sur la cloche

let data;
try { data = await KC.load(); } catch (err) {
  if (err.message !== 'non connecté') { console.error(err); alert('Impossible de charger ton club. Vérifie ta connexion internet puis recharge la page.'); }
  return;
}
data = { club: '', c1: '#2f55d4', c2: '#0f1b3d', logo: '', sponsors: [], partnerLogos: [], riders: [], visuals: [], plan: 'decouverte', created: 0, ...data };
if (!Array.isArray(data.visuals)) data.visuals = [];

/* ---------- Forfait : 3 visuels offerts ---------- */
const FREE_LIMIT = KITCLUB.freeLimit;
const isFree = () => !(KITCLUB.offres[data.plan] || KITCLUB.offres.decouverte).illimite;
const usedCount = () => Math.max(data.created || 0, data.visuals.length);
const blocked = () => isFree() && !v.id && usedCount() >= FREE_LIMIT;

const club = () => ({
  club: data.club, c1: data.c1, c2: data.c2, logo: data.logo, sponsors: data.sponsors,
  partnerLogos: data.partnerLogos || [], riders: data.riders, watermark: isFree(),
});

var capReady = false; // la légende (plus bas) n'est prête qu'après le chargement
/* ---------- Le visuel en cours ---------- */
const STYLE = { overlay: 'auto', color: 'c2', force: 0.75, logoWhite: true, filtre: 'naturel', cadre: 'aucun', titreCouleur: 'blanc', logoPos: 'gauche' };
// Style mémorisé (sur cet appareil, par club) : appliqué aux nouveaux visuels
const STYLE_KEY = `kc-style-${data.clubId || 'club'}`;
// Style du club : enregistré en ligne (tout le club), sinon sur cet appareil
const savedStyle = () => { if (data.style) return data.style; try { return JSON.parse(localStorage.getItem(STYLE_KEY)) || null; } catch { return null; } };
const params = new URLSearchParams(location.search);
// ?copie=<id> : nouveau visuel qui reprend un visuel existant (même style, mêmes textes)
const copyOf = data.visuals.find((x) => x.id === params.get('copie'));
const existing = data.visuals.find((x) => x.id === params.get('id')) || (copyOf && JSON.parse(JSON.stringify(copyOf)));
let v;
if (existing) {
  v = { ...existing };
  if (!Array.isArray(v.slides) || !v.slides.length) v = PCT.migrate(v);
  v.style = { ...STYLE, ...(v.style || {}) };
  if (!PCT.FORMATS[v.format]) v.format = 'post';
  (v.slides || []).forEach((x) => { x.text = { ...PCT.defaults(x.tpl), ...(x.text || {}) }; if (!Array.isArray(x.selected)) x.selected = []; if (!Array.isArray(x.photos)) x.photos = []; });
} else {
  const asked = params.get('type') || 'victoire';
  const tpl = PCT.TPL[asked] ? asked : PCT.migrate({ kind: asked }).tpl;
  v = {
    tpl, format: asked === 'jourdecourse' ? 'story' : (PCT.FORMATS[params.get('format')] ? params.get('format') : 'post'),
    photos: [], text: PCT.defaults(tpl), style: { ...STYLE, ...(savedStyle() || {}) },
    paste: '', selected: [], sponsors: true,
  };
  // Textes déjà remplis (ex. depuis le Palmarès) : ?t_n1=12&t_sur=Saison 2027
  (PCT.TPL[tpl].fields || []).forEach((f) => { const x = params.get(`t_${f.key}`); if (x != null) v.text[f.key] = x.slice(0, 200); });
  // Classement déjà rempli (ex. podium depuis Mon épreuve)
  if (params.get('paste')) v.paste = params.get('paste').slice(0, 4000);
}
// Carrousel : chaque diapo a son modèle, ses photos et ses textes ; format et style sont communs
if (!Array.isArray(v.slides) || !v.slides.length) {
  v.slides = [{ tpl: v.tpl, photos: v.photos || [], text: v.text || {}, paste: v.paste || '', selected: v.selected || [] }];
}
['tpl', 'photos', 'text', 'paste', 'selected'].forEach((k) => delete v[k]);
// Depuis Mon épreuve : un visuel par départ (engagés ou résultats de toute l'épreuve)
if (!existing && params.get('orga') === '1') {
  try {
    const got = JSON.parse(sessionStorage.getItem('kc-orga-pub') || 'null');
    sessionStorage.removeItem('kc-orga-pub');
    if (got && got.tpl === v.slides[0].tpl && Array.isArray(got.slides) && got.slides.length) {
      v.slides = got.slides.slice(0, 20).map((x) => ({
        tpl: got.tpl, photos: [], selected: [], full: true,
        text: { ...PCT.defaults(got.tpl), ...Object.fromEntries(Object.entries(x.text || {}).map(([k, t]) => [k, String(t).slice(0, 200)])) },
        paste: String(x.paste || '').slice(0, 4000),
        ...(Array.isArray(x.list) ? { list: x.list.slice(0, 20).map((r) => ({ first: String(r.first || '').slice(0, 40), last: String(r.last || '').slice(0, 40), cat: String(r.cat || '').slice(0, 30) })) } : {}),
      }));
      // Trop d'images pour un seul visuel : on le dit au lieu de couper en silence
      const cut = Math.min(999, Math.max(0, Number(got.cut) || 0));
      if (cut) setTimeout(() => UX.toast(`20 images au maximum par visuel : les premières places de chaque départ sont là, mais ${cut} image${cut > 1 ? 's' : ''} de fin de liste n’${cut > 1 ? 'ont' : 'a'} pas pu entrer. La liste complète reste sur la page publique de la course.`), 800);
    }
  } catch { /* on garde le visuel vide */ }
}
// Visuel lancé depuis un kit de campagne : on garde le lien pour suivre l'avancement du kit
if (!existing && /^[a-z]{2,20}$/.test(params.get('campagne') || '')) {
  v.campaign = params.get('campagne');
  v.step = Math.max(0, Math.min(20, Number(params.get('etape')) || 0));
}
if (v.campaign) $('.ebar__back').href = `tableau-de-bord.html?kit=${encodeURIComponent(v.campaign)}#kits`;
let ci = 0; // diapo affichée
let sl = v.slides[0];
const view = (i = ci) => PCT.slide(v, i);
if (copyOf) { delete v.id; delete v.createdAt; delete v.updatedAt; }
let dirty = !existing || !!copyOf;
let touched = false; // l'utilisateur a vraiment modifié quelque chose sur cette page
let netFail = false; // dernier enregistrement raté à cause du réseau (et pas du forfait)
let slot = 0; // case photo sélectionnée

/* ---------- Aperçu ---------- */
const canvas = $('#canvas');
const hits = []; // zones cliquables de l'aperçu (voir « Modifier directement sur l'aperçu »)
let timer;
var histOn = false; // l'historique (Annuler) démarre une fois l'éditeur prêt
let autoT;
function changed(soft) {
  dirty = true; touched = true;
  if (capReady) paintCaption();
  if (v.id) {
    $('#saved-state').textContent = 'Enregistrement…';
    // Visuel déjà enregistré : on enregistre tout seul, 2 secondes après la dernière modification
    clearTimeout(autoT);
    autoT = setTimeout(() => { if (dirty) persist(); }, 2000);
  } else $('#saved-state').textContent = 'Pas encore enregistré';
  clearTimeout(timer);
  timer = setTimeout(draw, soft ? 60 : 120);
  if (histOn) snap();
}
async function draw() {
  await PCT.render(canvas, view(), club(), 1, hits);
  paintHover();
  paintSlideThumb(ci);
  // Pas encore de photo : on invite à en ajouter une, directement sur l'aperçu
  $('#stage-add').hidden = (sl.photos || []).some(Boolean);
  const f = PCT.FORMATS[v.format];
  $('#meta').textContent = `${f.label} · ${f.w} × ${f.h} px`;
  paintPreflight();
  if (tab === 'look') paintLooks();
  if (tab === 'calques') paintLayers();
  paintZoom();
}

/* ---------- Vérifications avant publication ---------- */
// Rien n'est bloquant : on montre ce qui sera visible sur l'image, avant de la télécharger.
function paintPreflight() {
  const ul = $('#preflight');
  if (!ul) return;
  const checks = [];
  checks.push(data.logo ? { ok: true, t: 'Logo du club' } : { ok: false, t: 'Pas de logo du club', go: 'tableau-de-bord.html#kit', a: 'Ajouter' });
  const noPhoto = v.slides.map((s, i) => ((s.photos || []).some(Boolean) ? 0 : i + 1)).filter(Boolean);
  checks.push(!noPhoto.length ? { ok: true, t: v.slides.length > 1 ? 'Une photo sur chaque diapo' : 'Photo ajoutée' }
    : { ok: false, t: v.slides.length > 1 ? `Pas encore de photo sur la diapo ${noPhoto.join(', ')}` : 'Pas encore de photo', step: 'photo', a: 'Ajouter' });
  if (v.sponsors !== false) {
    const has = (data.sponsors || []).length || (data.partnerLogos || []).length;
    checks.push(has ? { ok: true, t: 'Partenaires affichés' } : { ok: false, t: 'Aucun partenaire enregistré', go: 'tableau-de-bord.html#kit', a: 'Ajouter' });
  }
  if (isFree()) checks.push({ ok: false, info: true, t: 'Filigrane KitClub (forfait Découverte)', go: 'tableau-de-bord.html#abonnement', a: 'Le retirer' });
  ul.innerHTML = '';
  // Seulement ce qui manque : la cloche reste muette quand tout est prêt
  const miss = checks.filter((c) => !c.ok);
  miss.forEach((c) => {
    const li = el('li', c.info ? 'is-info' : 'is-miss');
    li.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>';
    li.append(el('span', '', c.t));
    if (c.go) { const a = el('a', '', c.a); a.href = c.go; li.append(a); }
    if (c.step) { const b = el('button', 'linkbtn', c.a); b.type = 'button'; b.addEventListener('click', () => { bellOpen(false); goStep($(`.wstep[data-step="${c.step}"]`)); }); li.append(b); }
    ul.append(li);
  });
  paintBell(miss.filter((c) => !c.info).length);
}

/* ---------- Cloche : les alertes, en haut à droite ---------- */
// Un rond rouge avec le nombre d'alertes ; la cloche bouge à chaque nouvelle alerte.
function paintBell(n) {
  const dot = $('#bell-n'); const btn = $('#bell-btn');
  dot.hidden = !n; dot.textContent = n > 9 ? '9+' : String(n);
  btn.setAttribute('aria-label', n ? `Alertes : ${n} à vérifier` : 'Alertes : rien à signaler');
  $('#bell-ok').hidden = !!$('#preflight').children.length;
  if (n > bellCount) { btn.classList.remove('is-ring'); void btn.offsetWidth; btn.classList.add('is-ring'); }
  bellCount = n;
}
function bellOpen(on) {
  $('#bell-pop').hidden = !on;
  $('#bell-btn').setAttribute('aria-expanded', String(on));
}
$('#bell-btn').addEventListener('click', () => bellOpen($('#bell-pop').hidden));
$('#bell-btn').addEventListener('animationend', (e) => e.currentTarget.classList.remove('is-ring'));
document.addEventListener('pointerdown', (e) => { if (!$('#bell-pop').hidden && !e.target.closest('#bell')) bellOpen(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#bell-pop').hidden) { bellOpen(false); $('#bell-btn').focus(); } });

/* ---------- 1. Modèles ---------- */
const tplsEl = $('#tpls');
const tplModal = $('#tpl-modal');
let tplDirty = true, tplLast = null;
// Filtres : Tous, Résultats, Annonces, Vie du club, Remerciements
let cat = 'tous';
let tq = '';
const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const inCat = (id) => (cat === 'tous' || (PCT.CATS.find((c) => c.id === cat) || { tpls: [] }).tpls.includes(id))
  && (!tq || norm(`${PCT.TPL[id].nom} ${PCT.TPL[id].desc}`).includes(tq));
$('#tpl-q').addEventListener('input', (e) => { tq = norm(e.target.value.trim()); $$('.tpl').forEach((x) => { x.hidden = !inCat(x.dataset.tpl); }); });
function paintCats() {
  const box = $('#tpl-cats');
  box.innerHTML = '';
  [{ id: 'tous', nom: 'Tous' }, ...PCT.CATS].forEach((c) => {
    const b = el('button', 'chip', c.nom); b.type = 'button';
    b.setAttribute('aria-pressed', String(c.id === cat));
    b.addEventListener('click', () => {
      cat = c.id;
      $$('#tpl-cats .chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('.tpl').forEach((x) => { x.hidden = !inCat(x.dataset.tpl); });
    });
    box.append(b);
  });
}
paintCats();
function paintTemplates() {
  // Peints seulement quand on les voit : fenêtre ouverte ou onglet Modèles
  if (tplModal.hidden && !document.querySelector('.wstep[data-step="modeles"]:not([hidden])')) { tplDirty = true; return; }
  tplDirty = false;
  tplsEl.innerHTML = '';
  PCT.LIST.forEach((id) => {
    const t = PCT.TPL[id];
    const b = el('button', 'tpl'); b.type = 'button';
    b.dataset.tpl = id; b.hidden = !inCat(id);
    b.setAttribute('role', 'radio');
    b.classList.toggle('is-on', id === sl.tpl);
    b.setAttribute('aria-checked', String(id === sl.tpl));
    const fig = el('span', 'tpl__fig');
    const cv = el('canvas');
    fig.append(cv);
    const name = el('b', null, t.nom);
    if ((PCT.NEW || []).includes(id)) { const d = el('em', 'tpl__new'); d.title = 'Nouveau'; d.setAttribute('aria-label', 'Nouveau'); name.append(d); }
    const desc = el('span', 'tpl__desc', t.desc);
    b.append(fig, name, desc);
    b.addEventListener('click', () => chooseTemplate(id));
    tplsEl.append(b);
    const ex = PCT.sample(id, club(), { ...view(), text: id === sl.tpl ? sl.text : PCT.defaults(id) });
    // Nette sur écran Retina : la miniature fait environ un tiers du panneau
    const sc = Math.min(0.45, Math.max(0.22, ((tplsEl.clientWidth || 480) / 3) * (window.devicePixelRatio || 1) / 1080));
    PCT.render(cv, ex.v, ex.club, sc).then(() => cv.classList.add('is-ready')).catch(() => {});
  });
}
function chooseTemplate(id) {
  if (id === sl.tpl) return;
  const keep = {};
  ['course', 'coureur'].forEach((k) => { if (sl.text[k]) keep[k] = sl.text[k]; });
  sl.tpl = id;
  const fields = PCT.TPL[id].fields.map((f) => f.key);
  sl.text = { ...PCT.defaults(id), ...Object.fromEntries(Object.entries(keep).filter(([k]) => fields.includes(k))) };
  slot = 0;
  $$('.tpl').forEach((b, i) => { const on = PCT.LIST[i] === id; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  syncPanels();
  changed(true);
  closeTpl();
}
// Fenêtre « Changer de modèle »
function openTpl() {
  tplLast = document.activeElement;
  // Nouveau visuel : on pose la question simplement ; ensuite c'est « changer de modèle »
  const first = !v.id && !touched;
  $('#tpl-title').textContent = first ? 'Tu veux publier quoi ?' : 'Changer de modèle';
  $('#tpl-modal .panel__sub').textContent = first ? 'Choisis le type de visuel. Tu pourras en changer ensuite, tes textes et tes photos sont gardés.' : 'Tes textes et tes photos sont gardés quand c’est possible.';
  placeTpls($('#tpl-modal .modal__box'));
  tplModal.hidden = false;
  if (tplDirty) paintTemplates();
  (tplsEl.querySelector('.tpl.is-on') || tplsEl.querySelector('.tpl'))?.focus();
}
function closeTpl() {
  if (tplModal.hidden) return;
  tplModal.hidden = true;
  placeTpls($('#tpl-dock'));
  if (tplLast) tplLast.focus();
}
// La grille des modèles vit dans l'onglet Modèles ; elle passe dans la fenêtre au premier choix
function placeTpls(box) { if (tplsEl.parentElement !== box) { box.append($('#tpl-cats'), tplsEl); tplDirty = true; } }
placeTpls($('#tpl-dock'));
const openModels = () => setTab('modeles');
$('#tpl-open').addEventListener('click', openModels);
tplModal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeTpl(); });
// Même modèle recliqué : on ferme simplement
tplsEl.addEventListener('click', (e) => { const b = e.target.closest('.tpl'); if (b && b.dataset.tpl === sl.tpl) closeTpl(); });

/* ---------- Réglages en 4 onglets : Contenu, Photo, Look, Format ---------- */
// Chaque onglet montre ses parties (celles sans réglage pour ce modèle sont cachées).
// « Suivant » guide la première fois ; on peut aussi cliquer sur n'importe quel onglet.
// Deux gestes : Remplir puis Publier. Le style est facultatif (on peut l'ouvrir quand on veut).
const TAB_NAME = { modeles: 'Modèles', photos: 'Photos', textes: 'Textes', look: 'Styles', calques: 'Calques', format: 'Publier' };
const NEXT = { modeles: 'textes', textes: 'photos', photos: 'format' };
const wsteps = [...$$('.wstep')];
const etabs = [...$$('.etab')];
let tab = null;
const hasTab = (t) => wsteps.some((x) => x.dataset.tab === t && x.querySelector('.ctrl__group:not([hidden])'));
const tabsOn = () => Object.keys(TAB_NAME).filter((t) => hasTab(t));
function paintWiz() {
  const act = tabsOn();
  if (!act.includes(tab)) tab = act.includes('textes') ? 'textes' : act[0];
  wsteps.forEach((x) => { x.hidden = !x.querySelector('.ctrl__group:not([hidden])') || x.dataset.tab !== tab; });
  if (tab === 'modeles' && tplDirty) paintTemplates();
  // Plusieurs parties dans un onglet (Contenu) : on garde leurs titres, sinon le titre de l'onglet suffit
  const shown = wsteps.filter((x) => !x.hidden && x.dataset.tab === tab);
  shown.forEach((x) => x.classList.toggle('wstep--solo', shown.length === 1));
  etabs.forEach((b) => {
    const on = b.dataset.etab === tab;
    b.hidden = !act.includes(b.dataset.etab);
    b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on));
  });
  const next = act.includes(NEXT[tab]) ? NEXT[tab] : null;
  $('#w-next').hidden = !next;
  if (next) $('#w-next').textContent = `Suivant : ${TAB_NAME[next].toLowerCase()} →`;
  $('.wnav').classList.toggle('wnav--end', !next);
  $('.wnav').hidden = !next;
  if (tab === 'look') paintLooks();
  if (tab === 'calques') paintLayers();
}
function setTab(t, focus = true) {
  tab = t;
  paintWiz();
  const panel = $('.ctrl');
  panel.scrollTop = 0;
  if (focus && matchMedia('(max-width: 1000px)').matches) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// Compatibilité : les vérifications et « Voir dans les réglages » ouvrent l'onglet de la partie
function goStep(x, focus = true) { if (!x) return; setTab(x.dataset.tab, focus); if (x.previousElementSibling && x.dataset.tab === 'textes') x.scrollIntoView({ block: 'start' }); }
etabs.forEach((b) => b.addEventListener('click', () => setTab(b.dataset.etab)));
$('#w-next').addEventListener('click', () => { const n = NEXT[tab]; if (n && tabsOn().includes(n)) setTab(n); });
$('#dl-main').addEventListener('click', () => $('#dl-btn').click());

/* ---------- Looks : 6 styles finis, aux couleurs du club ---------- */
// Chaque look règle d'un coup police, effet, filtre, couleur du titre et cadre. Les réglages avancés restent possibles.
const LOOKS = [
  ['classique', 'Classique', { font: null, overlay: 'auto', color: 'c2', force: 0.75, filtre: 'naturel', titreCouleur: 'blanc', cadre: 'aucun', italic: null }],
  ['impact', 'Impact', { font: 'anton', overlay: 'bas', color: 'c1', force: 0.85, filtre: 'intense', titreCouleur: 'blanc', cadre: 'aucun', italic: null }],
  ['affiche', 'Affiche', { font: 'bebas', overlay: 'teinte', color: 'c1', force: 0.7, filtre: 'nb', titreCouleur: 'blanc', cadre: 'bande', italic: false }],
  ['epure', 'Épuré', { font: 'archivo', overlay: 'haut', color: 'c2', force: 0.55, filtre: 'naturel', titreCouleur: 'blanc', cadre: 'lisere', italic: false }],
  ['nuit', 'Nuit', { font: 'oswald', overlay: 'bas', color: 'noir', force: 0.9, filtre: 'froid', titreCouleur: 'principale', cadre: 'aucun', italic: false }],
  ['vitesse', 'Vitesse', { font: 'teko', overlay: 'flou', color: 'c1', force: 0.7, filtre: 'intense', titreCouleur: 'blanc', cadre: 'coins', italic: null }],
];
const withLook = (st, o) => { const x = { ...st }; Object.entries(o).forEach(([k, val]) => { if (val === null) delete x[k]; else x[k] = val; }); return x; };
const lookOn = (o) => Object.entries(o).every(([k, val]) => (val === null ? v.style[k] === undefined || (k === 'font' && v.style[k] === 'barlow') || (k === 'italic' && v.style[k] !== false) : v.style[k] === val));
let looksT;
function paintLooks() {
  const box = $('#looks');
  if (!box) return;
  if (!box.children.length) {
    LOOKS.forEach(([id, nom, o]) => {
      const b = el('button', 'look'); b.type = 'button'; b.dataset.look = id; b.setAttribute('role', 'radio');
      const cv = el('canvas'); cv.setAttribute('aria-hidden', 'true');
      b.append(cv, el('span', 'look__n', nom));
      b.addEventListener('click', () => { v.style = withLook(v.style, o); paintStyle(); paintLooks(); changed(true); });
      box.append(b);
    });
  }
  box.querySelectorAll('.look').forEach((b) => { const on = lookOn(LOOKS.find((l) => l[0] === b.dataset.look)[2]); b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  // Les vignettes montrent le vrai visuel (textes, photo) dans chaque look
  clearTimeout(looksT);
  looksT = setTimeout(() => {
    box.querySelectorAll('.look').forEach((b) => {
      const o = LOOKS.find((l) => l[0] === b.dataset.look)[2];
      PCT.render(b.querySelector('canvas'), { ...view(), style: withLook(v.style, o) }, club(), 0.18).catch(() => {});
    });
  }, 150);
}
$$('.wstep__title').forEach((t) => { t.tabIndex = -1; });

/* ---------- 2. Photos ---------- */
const slotsEl = $('#slots');
async function paintSlots() {
  const n = PCT.TPL[sl.tpl].photos;
  $('#photos-hint').textContent = n > 1 ? `${n} photos pour ce modèle. Clique sur une case pour la recadrer.` : 'Une photo plein cadre. Sans photo, le fond prend les couleurs du club.';
  slotsEl.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const p = sl.photos[i];
    const box = el('div', `slot${i === slot ? ' is-on' : ''}${p ? ' has-photo' : ''}`);
    if (p) {
      const img = el('img'); img.alt = '';
      PCPhotos.url(p.id).then((u) => { if (u) img.src = u; else { sl.photos[i] = null; paintSlots(); } });
      const tools = el('div', 'slot__tools');
      const change = el('button', 'slot__btn', 'Changer'); change.type = 'button';
      change.addEventListener('click', (e) => { e.stopPropagation(); openLibrary(i); });
      const del = el('button', 'slot__btn slot__btn--x', '×'); del.type = 'button';
      del.setAttribute('aria-label', 'Retirer la photo');
      del.addEventListener('click', (e) => { e.stopPropagation(); sl.photos[i] = null; paintSlots(); changed(true); });
      tools.append(change, del);
      box.append(img, tools);
      box.addEventListener('click', () => { slot = i; paintSlots(); });
    } else {
      const add = el('button', 'slot__add'); add.type = 'button';
      add.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      add.append(el('span', null, n > 1 ? `Photo ${i + 1}` : 'Ajouter une photo'));
      add.addEventListener('click', () => openLibrary(i));
      box.append(add);
    }
    // Glisser-déposer une photo directement sur la case
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('is-over'); });
    box.addEventListener('dragleave', () => box.classList.remove('is-over'));
    box.addEventListener('drop', async (e) => {
      e.preventDefault(); box.classList.remove('is-over');
      const f = e.dataTransfer.files[0];
      if (f) { try { const id = await PCPhotos.add(f); setPhoto(i, id); } catch (err) { alert(err.message); } }
    });
    slotsEl.append(box);
  }
  paintCrop();
}
function setPhoto(i, id) {
  sl.photos[i] = { id, x: 0.5, y: 0.5, z: 1 };
  slot = i;
  paintSlots();
  changed(true);
  if (i === 0) paintTemplates();
}
function paintCrop() {
  const p = sl.photos[slot];
  $('#crop').hidden = !p;
  if (!p) return;
  $('#c-z').value = p.z ?? 1; $('#c-x').value = p.x ?? 0.5; $('#c-y').value = p.y ?? 0.5;
  $('#cut-btn').textContent = p.cut ? 'Refaire le détourage' : 'Détourer le coureur';
  $('#behind-wrap').hidden = !p.cut;
  $('#behind').checked = !!v.style.behind;
  $('#cut-msg').textContent = p.cut ? '' : 'Le titre passe derrière le coureur. Marche mieux avec un ou deux coureurs bien détachés du fond.';
}

/* ---------- Détourage du coureur ---------- */
$('#cut-btn').addEventListener('click', async () => {
  const p = sl.photos[slot];
  if (!p) return;
  const btn = $('#cut-btn'); const msg = $('#cut-msg');
  btn.disabled = true; btn.textContent = 'Détourage en cours…';
  msg.textContent = 'La première fois, l’outil se télécharge (environ 3 Mo).';
  try {
    p.cut = await PCCut.cut(p.id);
    v.style.behind = true;
    msg.textContent = '';
    changed(true);
  } catch (err) {
    msg.textContent = `Détourage impossible : ${err.message}`;
  }
  btn.disabled = false;
  paintCrop();
});
$('#behind').addEventListener('change', (e) => { v.style.behind = e.target.checked; changed(true); });
[['#c-z', 'z'], ['#c-x', 'x'], ['#c-y', 'y']].forEach(([sel, k]) => {
  $(sel).addEventListener('input', (e) => { const p = sl.photos[slot]; if (!p) return; p[k] = +e.target.value; changed(true); });
});

/* Ajouter une photo depuis l'aperçu (bouton, ou glisser-déposer sur l'aperçu) */
const firstEmpty = () => { const n = PCT.TPL[sl.tpl].photos; for (let i = 0; i < n; i++) if (!sl.photos[i]) return i; return 0; };
$('#stage-add').addEventListener('click', () => openLibrary(firstEmpty()));
const frame = $('#frame');
frame.addEventListener('dragover', (e) => { e.preventDefault(); frame.classList.add('is-over'); });
frame.addEventListener('dragleave', (e) => { if (!frame.contains(e.relatedTarget)) frame.classList.remove('is-over'); });
frame.addEventListener('drop', async (e) => {
  e.preventDefault(); frame.classList.remove('is-over');
  const f = e.dataTransfer.files[0];
  if (f) { try { const id = await PCPhotos.add(f); setPhoto(firstEmpty(), id); } catch (err) { alert(err.message); } }
});

/* Photothèque */
const lib = $('#library');
let libTarget = 0;
async function paintLibrary() {
  const grid = $('#lib-grid');
  grid.innerHTML = '';
  const list = await PCPhotos.list('photo');
  if (!list.length) {
    // État vide avec une action : ajouter tout de suite
    const empty = el('div', 'lib-empty');
    empty.append(el('p', null, 'Aucune photo pour l’instant. Ajoute tes photos de course : elles resteront dans ta photothèque.'));
    const add = el('label', 'pill pill--sm', 'Ajouter mes premières photos'); add.htmlFor = 'lib-file'; add.style.marginTop = '14px';
    empty.append(add); grid.append(empty); return;
  }
  list.forEach((p) => {
    const b = el('button', 'lib-item'); b.type = 'button';
    const img = el('img'); img.alt = p.name || '';
    img.loading = 'lazy';
    PCPhotos.thumb(p).then((u) => { if (u) img.src = u; });
    b.append(img);
    b.addEventListener('click', () => { setPhoto(libTarget, p.id); closeLibrary(); });
    grid.append(b);
  });
}
function openLibrary(i) {
  libTarget = i; lib.hidden = false; $('#lib-msg').textContent = ''; paintLibrary();
  PCPhotos.isPersistent().then((ok) => {
    if (!ok) { const m = $('#lib-msg'); m.className = 'form-note is-error'; m.textContent = 'Ton navigateur ne garde pas les photos quand le site est ouvert en fichier local : elles disparaîtront au rechargement. Ouvre-le avec Live Server dans VS Code.'; }
  });
}
function closeLibrary() { lib.hidden = true; }
lib.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeLibrary(); });
$('#lib-file').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  const msg = $('#lib-msg');
  msg.className = 'form-note'; msg.textContent = 'Ajout en cours…';
  let first = null;
  for (const f of files) {
    try { const id = await PCPhotos.add(f); if (!first) first = id; } catch (err) { msg.className = 'form-note is-error'; msg.textContent = err.message; }
  }
  e.target.value = '';
  if (first && !sl.photos[libTarget]) { setPhoto(libTarget, first); closeLibrary(); return; }
  msg.textContent = files.length > 1 ? 'Photos ajoutées.' : 'Photo ajoutée.';
  paintLibrary();
});

/* ---------- 3. Textes ---------- */
// Champs qui désignent un coureur : nom du champ → case photo à remplir avec son portrait
const RIDER_FIELDS = { victoire: { coureur: 0 }, bienvenue: { coureur: 0 }, citation: { auteur: 0 }, trio: { n1: 0, n2: 1, n3: 2 } };
const riderName = (r) => `${r.first} ${PCT.cap(r.last)}`;
// Rangée « tes coureurs » sous un champ : un clic remplit le nom et pose sa photo de profil
function riderPick(key, inputs) {
  const map = RIDER_FIELDS[sl.tpl];
  if (!map || !(key in map) || !data.riders.length) return null;
  const row = el('div', 'rpick');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Choisir dans ton effectif');
  const paintOn = () => row.querySelectorAll('button').forEach((b) => {
    const on = (sl.text[key] || '').trim().toLowerCase() === b.dataset.name.toLowerCase();
    b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
  });
  data.riders.forEach((r) => {
    const b = el('button', 'rpick__r'); b.type = 'button'; b.dataset.name = riderName(r);
    const av = el('span', 'rpick__av', `${r.first[0] || ''}${r.last[0] || ''}`.toUpperCase());
    if (r.photo) KC.photoThumb(r.photo).then((u) => { if (!u) return; const img = el('img'); img.alt = ''; img.src = u; av.append(img); }).catch(() => {});
    b.append(av, el('span', null, r.first));
    b.title = `${r.first} ${r.last.toUpperCase()}`;
    b.addEventListener('click', () => {
      sl.text[key] = riderName(r);
      inputs().forEach((i) => { if (i) i.value = sl.text[key]; });
      const slotI = map[key];
      const cur = sl.photos[slotI];
      // Son portrait, sauf si une autre photo (pas un portrait de coureur) a déjà été choisie
      if (r.photo && (!cur || data.riders.some((x) => x.photo && x.photo === cur.id))) setPhoto(slotI, r.photo);
      else changed();
      paintOn();
    });
    row.append(b);
  });
  paintOn();
  return row;
}
function paintFields() {
  const box = $('#fields');
  box.innerHTML = '';
  PCT.TPL[sl.tpl].fields.forEach((f) => {
    const wrap = el('div', `field${f.type === 'select' ? ' field--select' : ''}${f.type === 'area' ? ' field--area' : ''}`);
    let input;
    if (f.type === 'select') {
      input = el('select');
      f.options.forEach(([val, lab]) => { const o = el('option', null, lab); o.value = val; input.append(o); });
    } else if (f.type === 'area') {
      input = el('textarea'); input.rows = 3;
    } else {
      input = el('input'); input.autocomplete = 'off';
      if (f.type === 'date') input.type = 'date';
    }
    input.id = `f-${f.key}`;
    input.value = sl.text[f.key] ?? '';
    input.addEventListener('input', () => { sl.text[f.key] = input.value; changed(); });
    const label = el('label', null, f.label); label.htmlFor = input.id;
    wrap.append(input, label);
    box.append(wrap);
    const pick = riderPick(f.key, () => [input, $('.qe__input')]);
    if (pick) { input.addEventListener('input', () => pick.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x.dataset.name.toLowerCase() === input.value.trim().toLowerCase()))); box.append(pick); }
  });
}

/* ---------- Classement et engagés ---------- */
const paste = $('#paste');
paste.addEventListener('input', () => { sl.paste = paste.value; paintFound(); changed(); });
function paintFound() {
  const found = $('#found'); const note = $('#found-note');
  found.innerHTML = '';
  const ranking = PCT.parseRanking(sl.paste, data.riders, data.club);
  const mine = ranking.filter((e) => e.club);
  mine.forEach((e) => found.append(el('span', null, `${PCT.ordinal(e.rank)} · ${e.first} ${(e.last || '').toUpperCase()}`)));
  if (!sl.paste.trim()) note.textContent = '';
  else if (!ranking.length) note.textContent = 'Aucune ligne reconnue : chaque ligne doit commencer par la place (1, 2, 3…).';
  else if (!data.riders.length && !mine.length) note.innerHTML = 'Ajoute tes coureurs dans <a href="tableau-de-bord.html#effectif" class="more more--plain">l’effectif</a> pour qu’ils soient repérés.';
  else if (!mine.length) note.textContent = `${ranking.length} lignes lues, aucun coureur du club trouvé.`;
  else note.textContent = `${ranking.length} lignes lues · ${mine.length} coureur${mine.length > 1 ? 's' : ''} du club.`;
}
function paintPicks() {
  const ul = $('#picks');
  ul.innerHTML = '';
  if (!data.riders.length) {
    $('#riders-hint').innerHTML = 'Ton effectif est vide. Ajoute tes coureurs dans <a href="tableau-de-bord.html#effectif" class="more more--plain">l’effectif</a>.';
    return;
  }
  data.riders.forEach((r) => {
    const key = `${r.first}|${r.last}`;
    const li = el('li'); const label = el('label', 'check');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = sl.selected.includes(key);
    cb.addEventListener('change', () => { sl.selected = cb.checked ? [...sl.selected, key] : sl.selected.filter((k) => k !== key); changed(); });
    label.append(cb, el('span', null, `${r.first} ${r.last.toUpperCase()}`), el('small', null, r.cat));
    li.append(label); ul.append(li);
  });
}

/* ---------- 4. Style ---------- */
const OVERLAYS = [['auto', 'Automatique'], ['bas', 'Dégradé bas'], ['haut', 'Dégradé haut'], ['teinte', 'Teinte couleur'], ['flou', 'Effet vitesse'], ['aucun', 'Aucun']];
function chips(boxSel, items, key, swatch) {
  const box = $(boxSel);
  box.innerHTML = '';
  items.forEach(([val, lab, color]) => {
    const b = el('button', `chip${v.style[key] === val ? ' is-on' : ''}`); b.type = 'button';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v.style[key] === val));
    if (swatch) { const dot = el('i'); dot.style.background = color; b.append(dot); }
    b.append(document.createTextNode(lab));
    b.addEventListener('click', () => { v.style[key] = val; chips(boxSel, items, key, swatch); changed(true); });
    box.append(b);
  });
}
// Palettes prêtes : [nom, couleur principale, couleur de fond] ; « Club » = couleurs du kit
const PALETTES = [
  ['Club', null, null], ['Nuit et or', '#f5b700', '#0b1020'], ['Rouge', '#e0322b', '#1a0606'], ['Bleu', '#2f80ff', '#0a1633'],
  ['Vert', '#1fbf6a', '#05200f'], ['Orange', '#ff7a00', '#1f0d00'], ['Violet', '#8b5cf6', '#160b2e'], ['Rose', '#ff3d8b', '#2a0716'],
  ['Jaune', '#ffd400', '#111111'], ['Turquoise', '#00c2e0', '#03222a'], ['Mono', '#ffffff', '#0a0a0a'], ['Inversé', 'c2', 'c1'],
];
const colOf = (k) => v.style[k] || data[k];
const palVal = ([, a, b]) => [a === 'c2' ? data.c2 : a === 'c1' ? data.c1 : a, b === 'c1' ? data.c1 : b === 'c2' ? data.c2 : b];
function paintPalettes() {
  const box = $('#palettes'); box.innerHTML = '';
  PALETTES.forEach((p) => {
    const [a, b] = palVal(p);
    const on = (v.style.c1 || null) === a && (v.style.c2 || null) === b;
    const btn = el('button', `pal${on ? ' is-on' : ''}`); btn.type = 'button';
    btn.setAttribute('role', 'radio'); btn.setAttribute('aria-checked', String(on)); btn.title = p[0];
    const sw = el('span', 'pal__sw'); sw.style.background = `linear-gradient(135deg, ${a || data.c1} 50%, ${b || data.c2} 50%)`;
    btn.append(sw, el('small', null, p[0]));
    btn.addEventListener('click', () => { v.style.c1 = a; v.style.c2 = b; if (!a) { delete v.style.c1; delete v.style.c2; } paintStyle(); changed(true); });
    box.append(btn);
  });
  $('#pick-c1').value = colOf('c1'); $('#pick-c2').value = colOf('c2');
}
['c1', 'c2'].forEach((k) => $(`#pick-${k}`).addEventListener('input', (e) => { v.style[k] = e.target.value; paintPalettes(); paintColors(); changed(true); }));
function paintFonts() {
  const box = $('#fonts'); box.innerHTML = '';
  const cur = PCT.FONTS[v.style.font] ? v.style.font : 'barlow';
  Object.entries(PCT.FONTS).forEach(([k, f]) => {
    const b = el('button', `chip chip--font${k === cur ? ' is-on' : ''}`, f.label); b.type = 'button';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === cur));
    b.style.fontFamily = `${f.fam}, sans-serif`; b.style.fontWeight = Math.max(...f.w.filter((w) => w <= 800));
    b.addEventListener('click', () => { if (k === 'barlow') delete v.style.font; else v.style.font = k; paintFonts(); changed(true); });
    box.append(b);
  });
  $('#italic').checked = v.style.italic !== false;
}
$('#italic').addEventListener('change', (e) => { if (e.target.checked) delete v.style.italic; else v.style.italic = false; changed(true); });
const paintColors = () => chips('#colors', [['c2', 'Fond', colOf('c2')], ['c1', 'Principale', colOf('c1')], ['noir', 'Noir', '#08090c']], 'color', true);
function paintStyle() {
  paintPalettes(); paintFonts(); paintColors();
  chips('#overlays', OVERLAYS, 'overlay');
  chips('#filtres', Object.entries(PCT.FILTERS).map(([k, f]) => [k, f.label]), 'filtre');
  chips('#cadres', Object.entries(PCT.FRAMES), 'cadre');
  $('#grain').checked = !!v.style.grain;
  chips('#tcols', Object.entries(PCT.TITLE_COLORS), 'titreCouleur');
  chips('#logopos', Object.entries(PCT.LOGO_POS), 'logoPos');
  $('#tsize').value = v.style.titreTaille || 1;
  $('#lsize').value = v.style.logoTaille || 1;
  $('#force').value = v.style.force;
  $('#logo-white').checked = v.style.logoWhite !== false;
  $('#sponsors').checked = v.sponsors !== false;
}
$('#tsize').addEventListener('input', (e) => { v.style.titreTaille = +e.target.value; changed(true); });
$('#lsize').addEventListener('input', (e) => { v.style.logoTaille = +e.target.value; changed(true); });
$('#grain').addEventListener('change', (e) => { v.style.grain = e.target.checked; changed(true); });
const styleNote = (t) => { const n = $('#style-note'); n.textContent = t; n.classList.add('is-ok'); setTimeout(() => n.classList.remove('is-ok'), 2500); };
async function storeStyle(st) {
  try {
    await KC.saveStyle(st); data.style = st; localStorage.removeItem(STYLE_KEY);
    return true;
  } catch (err) {
    console.warn('Style du club non enregistré en ligne :', err.message);
    if (st) localStorage.setItem(STYLE_KEY, JSON.stringify(st)); else localStorage.removeItem(STYLE_KEY);
    return false;
  }
}
$('#style-save').addEventListener('click', async () => {
  const { behind, ...keep } = v.style;
  const club = await storeStyle(keep);
  styleNote(club ? 'Style mémorisé pour tout le club : les prochains visuels partiront de ces réglages.' : 'Style mémorisé sur cet appareil.');
});
$('#style-reset').addEventListener('click', async () => {
  v.style = { ...STYLE, behind: v.style.behind };
  paintStyle(); changed(true);
  await storeStyle(null);
  styleNote('Style remis à zéro (couleurs et police du club).');
});
$('#force').addEventListener('input', (e) => { v.style.force = +e.target.value; changed(true); });
$('#logo-white').addEventListener('change', (e) => { v.style.logoWhite = e.target.checked; changed(true); });
$('#sponsors').addEventListener('change', (e) => { v.sponsors = e.target.checked; changed(true); });

/* ---------- Formats ---------- */
const formatsEl = $('#formats');
Object.entries(PCT.FORMATS).forEach(([key, f]) => {
  const b = el('button', 'fmt'); b.type = 'button'; b.dataset.format = key; b.setAttribute('role', 'radio');
  b.innerHTML = `<span class="fmt__shape fmt__shape--${key}" aria-hidden="true"></span><b>${f.label}</b><small>${f.hint || f.ratio}</small>`; b.title = `${f.w} × ${f.h} px (${f.ratio})`;
  b.addEventListener('click', () => { v.format = key; paintFormats(); paintSlides(); changed(true); });
  formatsEl.append(b);
});
function paintFormats() {
  $$('.fmt').forEach((b) => { const on = b.dataset.format === v.format; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
}

/* ---------- Carrousel : les diapos ---------- */
const slidesEl = $('#slides');
function paintSlides() {
  slidesEl.innerHTML = '';
  v.slides.forEach((x, i) => {
    const b = el('button', `slide${i === ci ? ' is-on' : ''}`); b.type = 'button';
    b.setAttribute('aria-label', `Diapo ${i + 1}`);
    const cv = el('canvas'); cv.dataset.slide = i;
    const n = el('span', 'slide__n', String(i + 1));
    b.append(cv, n);
    b.addEventListener('click', () => goSlide(i));
    slidesEl.append(b);
    PCT.render(cv, { ...view(i), format: v.format }, club(), 0.15).catch(() => {});
  });
  const add = el('button', 'slide slide--add'); add.type = 'button';
  add.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Diapo</span>';
  add.setAttribute('aria-label', 'Ajouter une diapo'); add.title = 'Ajouter une diapo';
  add.addEventListener('click', addSlide);
  slidesEl.append(add);
  if (v.slides.length > 1) {
    const del = el('button', 'slide__del', 'Supprimer la diapo'); del.type = 'button';
    del.addEventListener('click', () => {
      const at = ci, gone = v.slides[ci];
      v.slides.splice(at, 1); goSlide(Math.max(0, at - 1)); changed(true);
      UX.undo(`Diapo ${at + 1} supprimée.`, { restore: () => { v.slides.splice(at, 0, gone); goSlide(at); changed(true); } });
    });
    slidesEl.append(del);
  }
}
function paintSlideThumb(i) {
  const cv = slidesEl.querySelector(`canvas[data-slide="${i}"]`);
  if (cv) PCT.render(cv, { ...view(i), format: v.format }, club(), 0.15).catch(() => {});
}
function goSlide(i) {
  ci = i; sl = v.slides[i]; slot = 0;
  $$('.tpl').forEach((b, k) => { const on = PCT.LIST[k] === sl.tpl; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  syncPanels(); paintSlides(); draw();
}
function addSlide() {
  // Nouvelle diapo : même modèle, mêmes réglages, photos et textes à refaire
  v.slides.push({ tpl: sl.tpl, photos: [], text: PCT.defaults(sl.tpl), paste: sl.paste, selected: [...sl.selected] });
  goSlide(v.slides.length - 1);
  changed(true);
}

/* ---------- Tout repeindre selon le modèle ---------- */
/* ---------- Légende et hashtags ---------- */
const CAP = {
  victoire: ['Bravo pour cette belle victoire !', '#victoire'],
  podium: ['Bravo à nos coureurs sur le podium !', '#podium'],
  resultats: ['Tous nos résultats du week-end.', '#resultats'],
  citation: ['', '#course'],
  bilan: ['Merci à tous pour cette saison.', '#bilan'],
  affiche: ['On vous attend nombreux au bord de la route !', '#course'],
  engages: ['Venez les encourager !', '#course'],
  programme: ['Le programme à ne pas manquer.', '#course'],
  info: ['', '#infoclub'],
  bienvenue: ['Bienvenue au club !', '#bienvenue'],
  recrute: ['Envie de nous rejoindre ? Écris-nous en message privé.', '#recrutement'],
  trio: ['', '#equipe'],
  chiffre: ['Merci de nous suivre !', '#merci'],
  merci: ['Merci à tous !', '#merci'],
  partenaires: ['Un grand merci à nos partenaires.', '#partenaires'],
};
let captionTouched = false;
function makeCaption(variant = 0) {
  const t = PCT.TPL[sl.tpl];
  const txt = sl.text || {};
  const parts = (t.fields || []).filter((f) => f.type !== 'date').map((f) => String(txt[f.key] || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const [head, ...rest] = parts;
  const [line, tag] = CAP[sl.tpl] || ['', ''];
  const clubTag = (data.club || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '');
  const tags = [clubTag && `#${clubTag}`, tag, '#cyclisme', variant % 2 ? '#velo' : '#clubcycliste', variant % 2 ? '#sportcycliste' : '#velo'].filter(Boolean);
  const body = [head && (rest.length ? `${head} · ${rest.slice(0, 2).join(' · ')}` : head), line].filter(Boolean).join('\n\n');
  return `${body}\n\n${[...new Set(tags)].join(' ')}`.trim();
}
let capVariant = 0;
function paintCaption() { if (!captionTouched) $('#caption').value = makeCaption(capVariant); }
$('#caption').addEventListener('input', () => { captionTouched = true; });
capReady = true;
$('#caption-reset').addEventListener('click', () => { captionTouched = false; capVariant += 1; paintCaption(); });
$('#caption-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#caption').value); UX.toast('Légende copiée.'); }
  catch { $('#caption').select(); UX.toast('Sélectionne le texte, puis copie-le.'); }
});

function syncPanels() {
  if (capReady) paintCaption();
  const t = PCT.TPL[sl.tpl];
  const n = v.slides.length;
  $('#dl-btn').lastChild.textContent = n > 1 ? ` Télécharger les ${n} images` : ' Télécharger';
  $('#ebar-name').textContent = t.nom;
  $('.ebar__kicker').textContent = v.id ? 'Modifier le visuel' : 'Nouveau visuel';
  document.title = `${t.nom} — Éditeur KitClub`;
  $('#g-ranking').hidden = !t.ranking;
  $('#g-engages').hidden = sl.tpl !== 'engages';
  paste.value = sl.paste || '';
  paintSlots(); paintFields(); paintFound(); paintPicks(); paintStyle(); paintFormats();
  paintWiz();
}

/* ---------- Limite du forfait gratuit ---------- */
const limitEl = $('#limit');
let lastFocus;
function showLimit() { lastFocus = document.activeElement; limitEl.hidden = false; limitEl.querySelector('.pill').focus(); }
function hideLimit() { limitEl.hidden = true; if (lastFocus) lastFocus.focus(); }
limitEl.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) hideLimit(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!limitEl.hidden) hideLimit();
  if (!lib.hidden) closeLibrary();
  closeTpl();
});

/* ---------- Enregistrer ---------- */
let saving = null;
async function persist() {
  if (blocked()) { showLimit(); return false; }
  if (saving) return saving; // un double clic n'enregistre pas deux fois
  netFail = false;
  $('#saved-state').textContent = '';
  const sb = $('#save-btn'); const dlBusy = $('#dl-btn').classList.contains('is-loading');
  if (!dlBusy) UX.busy(sb, true, 'Enregistrement…');
  saving = KC.saveVisual(v).then((row) => {
    const isNew = !v.id;
    v.id = row.id; v.createdAt = row.created_at; v.updatedAt = row.updated_at;
    if (isNew) { data.created = usedCount() + 1; data.visuals.unshift(v); }
    return true;
  }).catch((err) => {
    console.error(err);
    if (/visuels offerts/.test(err.message || '')) { data.created = FREE_LIMIT; showLimit(); $('#saved-state').textContent = ''; return false; }
    netFail = true;
    $('#saved-state').textContent = 'Enregistrement impossible. Vérifie ta connexion et réessaie.';
    return false;
  }).finally(() => { saving = null; UX.busy(sb, false); });
  if (!(await saving)) return false;
  history.replaceState(null, '', `?id=${v.id}`);
  dirty = false;
  $('#saved-state').textContent = 'Modifications enregistrées automatiquement';
  $('.ebar__kicker').textContent = 'Modifier le visuel';
  return true;
}
$('#save-btn').addEventListener('click', persist);
$('#save-btn-2').addEventListener('click', persist);
$('#dl-btn-2').addEventListener('click', () => $('#dl-btn').click());

/* ---------- Télécharger ---------- */
const slug = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
// Fabrique l'image d'une diapo, dans le format du visuel ou un autre (post, story, Facebook)
async function slideFile(i, total, format = v.format) {
  const c = document.createElement('canvas');
  await PCT.render(c, { ...view(i), format }, club());
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (!blob) return null;
  const tx = v.slides[i].text || {};
  const label = tx.course || tx.titre || tx.haut || '';
  const name = ['kitclub', v.slides[i].tpl, slug(label), format, total > 1 ? `${i + 1}-sur-${total}` : ''].filter(Boolean).join('-') + '.png';
  return new File([blob], name, { type: 'image/png' });
}
async function downloadSlide(i, total, format = v.format) {
  const file = await slideFile(i, total, format);
  if (!file) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
// Plusieurs images d'un coup : un seul fichier .zip au lieu de dizaines de téléchargements
async function saveZip(files, name) {
  if (typeof KCZip === 'undefined') {
    await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'zip.js?v=1'; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
  }
  const zip = await KCZip.build(files); // eslint-disable-line no-undef
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zip); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const zipName = (extra) => ['kitclub', v.slides[0].tpl, slug((v.slides[0].text || {}).course || (v.slides[0].text || {}).titre || ''), extra].filter(Boolean).join('-') + '.zip';
// Sur ordinateur, dès 2 images on passe par un zip : sinon le navigateur bloque les suivantes. Sur téléphone, une à une (galerie)
const useZip = (n) => n > 1 && !matchMedia('(pointer: coarse)').matches;

$('#dl-btn').addEventListener('click', async () => {
  const btn = $('#dl-btn');
  let offline = false;
  if (btn.classList.contains('is-loading')) return;
  clearTimeout(timer);
  UX.busy(btn, true, 'Préparation…');
  try {
    await draw();
    v.downloadedAt = new Date().toISOString();
    // Forfait payant et réseau en panne (bord de route, 4G faible) : on télécharge quand même,
    // l'image est fabriquée sur l'appareil. Le forfait gratuit, lui, doit enregistrer (visuels comptés).
    const saved = await persist();
    if (!saved && !(netFail && !isFree())) return;
    if (!saved) offline = true;
    const n = v.slides.length;
    if (useZip(n)) {
      const files = [];
      for (let i = 0; i < n; i++) {
        btn.lastChild.textContent = `Image ${i + 1} sur ${n}…`;
        const file = await slideFile(i, n);
        if (file) files.push({ name: file.name, data: file });
      }
      await saveZip(files, zipName(v.format));
    } else {
      for (let i = 0; i < n; i++) {
        if (n > 1) btn.lastChild.textContent = `Image ${i + 1} sur ${n}…`;
        await downloadSlide(i, n);
        if (n > 1) await new Promise((r) => setTimeout(r, 400)); // laisse le navigateur enchaîner les fichiers
      }
    }
  } finally { UX.busy(btn, false); }
  const n = v.slides.length;
  $('#saved-state').textContent = offline ? 'Téléchargé, mais pas encore enregistré : réessaie « Enregistrer » quand le réseau revient.'
    : n > 1 ? `${n} images téléchargées${useZip(n) ? ' dans un fichier .zip' : ''}` : 'Téléchargé et enregistré';
});

// Tous les formats d'un coup (post, carré, story, Facebook), pour chaque diapo
$('#dl-all').addEventListener('click', async () => {
  const btn = $('#dl-all');
  if (btn.classList.contains('is-loading')) return;
  UX.busy(btn, true, 'Préparation…');
  try {
    const saved = await persist();
    if (!saved && !(netFail && !isFree())) return;
    const n = v.slides.length;
    const fmts = Object.keys(PCT.FORMATS);
    let k = 0;
    const total = fmts.length * n;
    if (useZip(total)) {
      // Un dossier par format dans le zip : post, carre, story, facebook
      const files = [];
      for (const f of fmts) {
        for (let i = 0; i < n; i++) {
          k += 1; btn.lastChild.textContent = `Image ${k} sur ${total}…`;
          const file = await slideFile(i, n, f);
          if (file) files.push({ name: `${f}/${file.name}`, data: file });
        }
      }
      await saveZip(files, zipName('tous-formats'));
    } else {
      for (const f of fmts) {
        for (let i = 0; i < n; i++) {
          k += 1; btn.lastChild.textContent = `Image ${k} sur ${total}…`;
          await downloadSlide(i, n, f);
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }
    $('#saved-state').textContent = `${total} images téléchargées${useZip(total) ? ' dans un fichier .zip' : ''} (post, carré, story et Facebook)`;
  } finally { UX.busy(btn, false); }
});

// Partager directement (téléphone) : Instagram, WhatsApp… reçoivent toutes les images d'un coup
{
  const shareBtn = $('#share-btn');
  let canFiles = false;
  try { canFiles = !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { /* non */ }
  shareBtn.hidden = !canFiles;
  shareBtn.addEventListener('click', async () => {
    if (shareBtn.classList.contains('is-loading')) return;
    UX.busy(shareBtn, true, 'Préparation…');
    try {
      const saved = await persist();
      if (!saved && !(netFail && !isFree())) return;
      const n = v.slides.length;
      const files = (await Promise.all(v.slides.map((_, i) => slideFile(i, n)))).filter(Boolean);
      await navigator.share({ files, title: 'Visuel KitClub' });
    } catch (err) {
      if (err && err.name !== 'AbortError') { console.error(err); UX.toast('Partage impossible : utilise « Télécharger ».', true); }
    } finally { UX.busy(shareBtn, false); }
  });
}

// Travail non enregistré (visuel déjà enregistré modifié, ou nouveau visuel commencé) : on prévient avant de quitter
addEventListener('beforeunload', (e) => { if (dirty && (v.id || touched)) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- Modifier directement sur l'aperçu ----------
   Le moteur note où chaque élément est dessiné (hits) : survol = contour, clic = petit panneau
   d'édition, glisser une photo = la recadrer. Les réglages de gauche restent synchronisés. */
const hitBox = $('#hit-box');
const qe = $('#qe');
let qeT = null; // élément en cours d'édition : { kind, i }
let drag = null;
const NAMES = { '@logo': 'Logo du club', '@partners': 'Partenaires', '@ranking': 'Classement', '@engages': 'Engagés' };
const fieldOf = (k) => PCT.TPL[sl.tpl].fields.find((f) => f.key === k);
const nameOf = (h) => (h.kind === '@photo' ? (PCT.TPL[sl.tpl].photos > 1 ? `Photo ${h.i + 1}` : 'Photo')
  : NAMES[h.kind] || (fieldOf(h.kind) || {}).label || 'Texte');
const sameHit = (a, b) => a && b && a.kind === b.kind && (a.i ?? 0) === (b.i ?? 0);
// Position dans le visuel (en pixels du visuel) d'un point de l'écran
function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * (hits.W || 1), y: ((e.clientY - r.top) / r.height) * (hits.H || 1), k: (hits.W || 1) / r.width };
}
function hitAt(p) {
  const pad = 14 * p.k; // marge : les petits textes restent faciles à viser
  const inside = (h, m) => p.x >= h.x - m && p.x <= h.x + h.w + m && p.y >= h.y - m && p.y <= h.y + h.h + m;
  for (let j = hits.length - 1; j >= 0; j--) if (hits[j].kind !== '@photo' && inside(hits[j], pad)) return hits[j];
  for (let j = hits.length - 1; j >= 0; j--) if (hits[j].kind === '@photo' && inside(hits[j], 0)) return hits[j];
  return null;
}
// Rectangle à l'écran (relatif au cadre de l'aperçu, ou à la fenêtre)
function screenRect(h, fixed) {
  const r = canvas.getBoundingClientRect(); const f = frame.getBoundingClientRect();
  const k = r.width / (hits.W || 1);
  const pad = h.kind === '@photo' ? 0 : 8;
  const x = r.left + h.x * k - pad; const y = r.top + h.y * k - pad;
  const w = h.w * k + pad * 2; const hh = h.h * k + pad * 2;
  // le contour reste dans l'image
  const x0 = Math.max(r.left, x); const y0 = Math.max(r.top, y);
  const x1 = Math.min(r.right, x + w); const y1 = Math.min(r.bottom, y + hh);
  return fixed ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: x0 - f.left + frame.scrollLeft, y: y0 - f.top + frame.scrollTop, w: x1 - x0, h: y1 - y0 };
}
function showBox(h, on) {
  if (!h) { hitBox.hidden = true; return; }
  const b = screenRect(h);
  Object.assign(hitBox.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  hitBox.firstChild.textContent = nameOf(h);
  hitBox.classList.toggle('is-on', !!on);
  hitBox.classList.toggle('is-photo', h.kind === '@photo');
  hitBox.hidden = false;
}
function paintHover() {
  const cur = qeT && hits.find((h) => sameHit(h, qeT));
  if (qeT && !cur) { closeQe(); return; }
  if (cur) { showBox(cur, true); placeQe(cur); } else hitBox.hidden = true;
}

canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const p = toDesign(e);
    const dx = p.x - drag.x; const dy = p.y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6 * p.k) return;
    drag.moved = true; canvas.classList.add('is-dragging');
    const ph = sl.photos[drag.h.i];
    if (!ph) return;
    if (drag.h.ow > 0) ph.x = Math.min(1, Math.max(0, drag.px - dx / drag.h.ow));
    if (drag.h.oh > 0) ph.y = Math.min(1, Math.max(0, drag.py - dy / drag.h.oh));
    if (slot === drag.h.i) { $('#c-x').value = ph.x; $('#c-y').value = ph.y; }
    changed(true);
    return;
  }
  if (qeT) return;
  const h = hitAt(toDesign(e));
  canvas.style.cursor = !h ? '' : h.kind === '@photo' && !h.empty ? 'grab' : 'pointer';
  showBox(h);
});
canvas.addEventListener('pointerleave', () => { if (!qeT && !drag) hitBox.hidden = true; });
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const p = toDesign(e); const h = hitAt(p);
  if (!h) { closeQe(); return; }
  e.preventDefault(); // garde le focus dans le panneau qui s'ouvre
  if (h.kind === '@photo' && !h.empty && sl.photos[h.i]) {
    const ph = sl.photos[h.i];
    drag = { h, x: p.x, y: p.y, px: ph.x ?? 0.5, py: ph.y ?? 0.5, moved: false };
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  openQe(h);
});
const endDrag = (e) => {
  if (!drag) return;
  const d = drag; drag = null; canvas.classList.remove('is-dragging');
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  if (!d.moved) openQe(d.h);
  else if (slot !== d.h.i) { slot = d.h.i; paintSlots(); }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* Le petit panneau d'édition */
const qeBody = $('#qe-body');
function qeRow(cls) { const d = el('div', `qe__row${cls ? ` ${cls}` : ''}`); qeBody.append(d); return d; }
function qeRange(lab, min, max, step, val, on) {
  const l = el('label', 'range qe__range'); l.append(el('span', null, lab));
  const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val;
  r.addEventListener('input', () => on(+r.value));
  l.append(r); qeBody.append(l); return r;
}
function qeSwitch(lab, val, on) {
  const l = el('label', 'switch'); const c = el('input'); c.type = 'checkbox'; c.checked = val;
  const ui = el('span', 'switch__ui'); ui.setAttribute('aria-hidden', 'true');
  c.addEventListener('change', () => on(c.checked));
  l.append(c, ui, el('span', null, lab)); qeBody.append(l); return c;
}
function qeBtn(row, lab, on, line = true) {
  const b = el('button', `pill pill--sm${line ? ' pill--line' : ''}`, lab); b.type = 'button';
  b.addEventListener('click', on); row.append(b); return b;
}
// « Voir dans les réglages » : fait défiler le panneau de gauche jusqu'au bon réglage
function reveal(target) {
  closeQe();
  if (!target) return;
  const st = target.closest('.wstep');
  if (st && st.hidden) goStep(st, false);
  const fold = target.closest('details'); if (fold) fold.open = true;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('is-flash'); void target.offsetWidth; target.classList.add('is-flash');
  const f = target.matches('input, textarea, select') ? target : target.querySelector('input, textarea, select, button');
  if (f) setTimeout(() => f.focus({ preventScroll: true }), 350);
}
function openQe(h) {
  qeT = { kind: h.kind, i: h.i };
  qeBody.innerHTML = '';
  $('#qe-title').textContent = nameOf(h);
  let side = null; let focus = null;
  if (h.kind === '@photo') {
    const i = h.i; const ph = sl.photos[i];
    slot = i; paintSlots();
    side = $('#slots');
    if (!ph) {
      qeBody.append(el('p', 'qe__hint', 'Ajoute une photo de course : elle prend toute la place, aux couleurs du club.'));
      focus = qeBtn(qeRow(), 'Ajouter une photo', () => { closeQe(); openLibrary(i); }, false);
    } else {
      qeBody.append(el('p', 'qe__hint', 'Glisse la photo dans l’aperçu pour la recadrer.'));
      qeRange('Zoom', 1, 2.5, 0.01, ph.z ?? 1, (z) => { ph.z = z; if (slot === i) $('#c-z').value = z; changed(true); });
      const row = qeRow();
      focus = qeBtn(row, 'Changer', () => { closeQe(); openLibrary(i); });
      qeBtn(row, ph.cut ? 'Refaire le détourage' : 'Détourer le coureur', () => { closeQe(); slot = i; paintSlots(); $('#cut-btn').click(); });
      qeBtn(row, 'Retirer', () => { sl.photos[i] = null; closeQe(); paintSlots(); changed(true); });
      if (ph.cut) qeSwitch('Texte derrière le coureur', !!v.style.behind, (on) => { v.style.behind = on; $('#behind').checked = on; changed(true); });
    }
  } else if (h.kind === '@logo') {
    side = $('#logopos');
    const row = qeRow('qe__chips');
    const paintPos = () => {
      row.innerHTML = '';
      Object.entries(PCT.LOGO_POS).forEach(([k, lab]) => {
        const on = (v.style.logoPos || 'gauche') === k;
        const b = el('button', `chip${on ? ' is-on' : ''}`, lab); b.type = 'button';
        b.setAttribute('aria-pressed', String(on));
        b.addEventListener('click', () => { v.style.logoPos = k; paintPos(); paintStyle(); changed(true); });
        row.append(b);
      });
    };
    paintPos();
    focus = row.querySelector('.is-on');
    qeRange('Taille', 0.5, 1.6, 0.05, v.style.logoTaille || 1, (z) => { v.style.logoTaille = z; $('#lsize').value = z; changed(true); });
    if (data.logo) qeSwitch('Logo en blanc', v.style.logoWhite !== false, (on) => { v.style.logoWhite = on; $('#logo-white').checked = on; changed(true); });
    else { const a = el('a', 'more more--plain', 'Ajouter le logo du club'); a.href = 'tableau-de-bord.html#kit'; qeRow().append(a); }
  } else if (h.kind === '@partners') {
    side = $('#sponsors').closest('.switch');
    focus = qeSwitch('Afficher les partenaires', v.sponsors !== false, (on) => { v.sponsors = on; $('#sponsors').checked = on; changed(true); });
    const a = el('a', 'more more--plain', 'Gérer les partenaires du club'); a.href = 'tableau-de-bord.html#kit'; qeRow().append(a);
  } else if (h.kind === '@ranking') {
    side = $('#g-ranking');
    qeBody.append(el('p', 'qe__hint', 'Colle le classement : une ligne par coureur, en commençant par la place.'));
    const t = el('textarea', 'qe__input'); t.rows = 6; t.value = sl.paste || ''; t.setAttribute('aria-label', 'Classement');
    t.addEventListener('input', () => { sl.paste = t.value; paste.value = t.value; paintFound(); changed(); });
    qeBody.append(t); focus = t;
  } else if (h.kind === '@engages') {
    side = $('#g-engages');
    qeBody.append(el('p', 'qe__hint', 'Coche les coureurs qui courent dans la liste des engagés.'));
    focus = qeBtn(qeRow(), 'Choisir les engagés', () => reveal(side), false);
  } else {
    const f = fieldOf(h.kind);
    if (!f) { closeQe(); return; }
    side = $(`#f-${f.key}`);
    let input;
    if (f.type === 'select') {
      input = el('select', 'qe__input');
      f.options.forEach(([val, lab]) => { const o = el('option', null, lab); o.value = val; input.append(o); });
    } else if (f.type === 'area' || String(sl.text[f.key] || '').includes('\n')) { input = el('textarea', 'qe__input'); input.rows = 3; } else { input = el('input', 'qe__input'); input.autocomplete = 'off'; }
    input.value = sl.text[f.key] ?? '';
    input.setAttribute('aria-label', f.label);
    input.addEventListener('input', () => { sl.text[f.key] = input.value; if (side) side.value = input.value; changed(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.tagName === 'INPUT') { e.preventDefault(); closeQe(); } });
    qeBody.append(input); focus = input;
    const qPick = riderPick(f.key, () => [input, side]);
    if (qPick) qeBody.append(qPick);
    // Le grand titre : sa taille et sa couleur se règlent ici aussi
    if (['titre', 'texte', 'nombre'].includes(f.key)) {
      qeRange('Taille', 0.55, 1, 0.05, v.style.titreTaille || 1, (z) => { v.style.titreTaille = z; $('#tsize').value = z; changed(true); });
      const row = qeRow('qe__chips');
      const paintCol = () => {
        row.innerHTML = '';
        Object.entries(PCT.TITLE_COLORS).forEach(([k, lab]) => {
          const on = (v.style.titreCouleur || 'blanc') === k;
          const b = el('button', `chip${on ? ' is-on' : ''}`, lab); b.type = 'button';
          b.setAttribute('aria-pressed', String(on));
          b.addEventListener('click', () => { v.style.titreCouleur = k; paintCol(); paintStyle(); changed(true); });
          row.append(b);
        });
      };
      paintCol();
      const fs = el('select', 'qe__input'); fs.setAttribute('aria-label', 'Police du titre');
      Object.entries(PCT.FONTS).forEach(([k, ft]) => { const o = el('option', null, ft.label); o.value = k; fs.append(o); });
      fs.value = PCT.FONTS[v.style.font] ? v.style.font : 'barlow';
      fs.addEventListener('change', () => { if (fs.value === 'barlow') delete v.style.font; else v.style.font = fs.value; paintFonts(); changed(true); });
      const lab = el('p', 'qe__lab', 'Police'); qeBody.append(lab, fs);
      qeSwitch('Italique', v.style.italic !== false, (on) => { if (on) delete v.style.italic; else v.style.italic = false; $('#italic').checked = on; changed(true); });
    }
  }
  const more = $('#qe-more');
  more.hidden = !side;
  more.onclick = () => reveal(side);
  qe.hidden = false;
  showBox(h, true);
  if (tab === 'calques') paintLayers();
  placeQe(h);
  if (focus) focus.focus({ preventScroll: true });
  if (focus && focus.select && focus.tagName === 'INPUT') focus.select();
}
function placeQe(h) {
  if (qe.hidden) return;
  const b = screenRect(h, true);
  const w = qe.offsetWidth; const ht = qe.offsetHeight; const g = 10;
  let x = b.x + b.w / 2 - w / 2;
  x = Math.max(12, Math.min(innerWidth - w - 12, x));
  // sous l'élément, sinon au-dessus, sinon par-dessus (grande photo)
  let y = b.y + b.h + g;
  if (y + ht > innerHeight - 12) y = b.y - ht - g;
  if (y < 12) y = Math.min(innerHeight - ht - 12, Math.max(12, b.y + 16));
  qe.style.left = `${x}px`; qe.style.top = `${y}px`;
}
function closeQe() {
  if (!qeT && qe.hidden) return;
  qeT = null; qe.hidden = true; hitBox.hidden = true;
  if (tab === 'calques') paintLayers();
}
$('#qe-x').addEventListener('click', closeQe);
document.addEventListener('pointerdown', (e) => {
  if (qe.hidden || qe.contains(e.target) || e.target === canvas) return;
  if (e.target.closest('.modal, .layers, .zbar')) return;
  closeQe();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !qe.hidden) { const t = qeT; closeQe(); if (t) canvas.focus({ preventScroll: true }); } });
addEventListener('resize', () => paintHover());
document.addEventListener('scroll', () => paintHover(), true);

/* ---------- Calques : la liste des éléments du visuel ---------- */
function paintLayers() {
  const ul = $('#layers'); if (!ul) return;
  ul.innerHTML = '';
  const seen = new Set();
  [...hits].reverse().forEach((h) => {
    const key = `${h.kind}|${h.i ?? 0}`;
    if (seen.has(key)) return; seen.add(key);
    const li = el('li');
    const b = el('button', `layer${sameHit(h, qeT) ? ' is-on' : ''}`); b.type = 'button';
    const ic = h.kind === '@photo' ? 'pho' : h.kind === '@logo' ? 'logo' : h.kind === '@partners' ? 'part' : (h.kind === '@ranking' || h.kind === '@engages') ? 'list' : 'txt';
    b.dataset.ic = ic;
    b.append(el('i'), el('span', null, nameOf(h)));
    const val = fieldOf(h.kind) && sl.text[h.kind];
    if (val) b.append(el('small', null, String(val).split('\n')[0].slice(0, 28)));
    b.addEventListener('mouseenter', () => { if (!qeT) showBox(h); });
    b.addEventListener('mouseleave', () => { if (!qeT) hitBox.hidden = true; });
    b.addEventListener('click', () => openQe(h));
    li.append(b); ul.append(li);
  });
  if (!ul.children.length) ul.append(el('li', 'ctrl__hint', 'Les éléments apparaissent ici une fois le visuel dessiné.'));
}

/* ---------- Annuler / Rétablir ---------- */
// On garde jusqu'à 60 états du visuel (le détourage, lourd, est remis à partir de la photo)
const hist = []; let hi = -1; let snapT; let restoring = false;
const cutOf = new Map();
const freeze = () => JSON.stringify({ slides: v.slides, format: v.format, style: v.style, sponsors: v.sponsors }, (k, val) => {
  if (k === 'cut' && val && typeof val === 'object') return true;
  return val;
});
function snapNow() {
  v.slides.forEach((x) => (x.photos || []).forEach((p) => { if (p && p.cut) cutOf.set(p.id, p.cut); }));
  const st = freeze();
  if (hist[hi] === st) return;
  hist.splice(hi + 1); hist.push(st); if (hist.length > 60) hist.shift();
  hi = hist.length - 1; paintHist();
}
function snap() { if (restoring) return; clearTimeout(snapT); snapT = setTimeout(snapNow, 400); }
function paintHist() { $('#undo').disabled = hi <= 0; $('#redo').disabled = hi >= hist.length - 1; }
function restore(i) {
  clearTimeout(snapT);
  if (i < 0 || i >= hist.length) return;
  hi = i; restoring = true;
  const o = JSON.parse(hist[hi]);
  o.slides.forEach((x) => (x.photos || []).forEach((p) => { if (p && p.cut === true) p.cut = cutOf.get(p.id) || undefined; }));
  Object.assign(v, o);
  ci = Math.min(ci, v.slides.length - 1); sl = v.slides[ci];
  closeQe(); syncPanels(); paintSlides(); changed(true);
  restoring = false; paintHist();
}
$('#undo').addEventListener('click', () => restore(hi - 1));
$('#redo').addEventListener('click', () => restore(hi + 1));
addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  e.preventDefault();
  restore(e.shiftKey ? hi + 1 : hi - 1);
});

/* ---------- Zoom et plein écran ---------- */
let zoom = null; // null = ajusté à l'écran
function paintZoom() {
  const w = canvas.getBoundingClientRect().width;
  if (canvas.width && w) $('#z-val').textContent = `${Math.round((w / (hits.W || canvas.width)) * 100)} %`;
}
function setZoom(z) {
  zoom = z;
  if (z == null) { canvas.style.width = ''; canvas.style.maxWidth = ''; canvas.style.maxHeight = ''; } else {
    const W = hits.W || 1080;
    canvas.style.maxWidth = 'none'; canvas.style.maxHeight = 'none'; canvas.style.width = `${Math.round(W * z)}px`;
  }
  $('#frame').classList.toggle('is-zoomed', z != null);
  paintZoom(); paintHover();
}
const curZoom = () => canvas.getBoundingClientRect().width / (hits.W || 1080);
$('#z-in').addEventListener('click', () => setZoom(Math.min(2, Math.round((curZoom() + 0.1) * 10) / 10)));
$('#z-out').addEventListener('click', () => setZoom(Math.max(0.1, Math.round((curZoom() - 0.1) * 10) / 10)));
$('#z-fit').addEventListener('click', () => setZoom(null));
const fullView = () => { if (canvas.requestFullscreen) canvas.requestFullscreen().catch(() => {}); };
$('#z-full').addEventListener('click', fullView);
addEventListener('resize', paintZoom);
// L'aperçu change de taille (fenêtre, panneaux, zoom) : le cadre de sélection suit
if (window.ResizeObserver) new ResizeObserver(() => { paintZoom(); paintHover(); }).observe(canvas);
// « Enregistré » : coche verte ; sinon un simple rond gris
{ const st = $('#saved-state'); const ok = () => st.classList.toggle('is-ok', /enregistrées|^Enregistré|téléchargées/.test(st.textContent)); new MutationObserver(ok).observe(st, { childList: true, characterData: true, subtree: true }); ok(); }

/* ---------- Partager (en haut) et compte ---------- */
{
  const top = $('#share-top'); const sh = $('#share-btn');
  top.hidden = sh.hidden;
  top.addEventListener('click', () => sh.click());
  const who = (data.name || data.club || 'KitClub').trim();
  const ini = who.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  $('#me').textContent = ini || 'K';
  $('#me').title = who;
}

/* ---------- Démarrage ---------- */
syncPanels();
/* ---------- Publication : date prévue et « déjà publié » (les mêmes réglages que dans le calendrier) ---------- */
{
  const d = $('#pub-date'); const done = $('#pub-done'); const st = $('#pub-state');
  const paintPub = () => {
    d.value = v.planned || ''; done.checked = !!v.published;
    st.textContent = v.published ? 'Marqué comme publié. Tu le retrouves dans le calendrier.'
      : v.planned ? 'Il est dans le calendrier. La veille et le jour J, un rappel s’affiche dans tes notifications KitClub.'
        : 'Choisis une date pour le retrouver dans le calendrier du club.';
  };
  const applyPub = async () => {
    if (d.value) v.planned = d.value; else delete v.planned;
    if (done.checked) { if (!v.published) v.publishedAt = new Date().toISOString(); v.published = true; } else { delete v.published; delete v.publishedAt; }
    paintPub();
    if (!v.id) { dirty = true; st.textContent = 'Enregistre le visuel pour l’ajouter au calendrier.'; return; }
    if (await persist()) UX.toast(v.published ? 'Marqué comme publié.' : v.planned ? 'Ajouté au calendrier.' : 'Retiré du calendrier.');
  };
  d.addEventListener('change', applyPub);
  done.addEventListener('change', applyPub);
  paintPub();
}

paintSlides();
draw().then(() => { snapNow(); histOn = true; });
$('#saved-state').textContent = v.id ? 'Modifications enregistrées automatiquement' : 'Pas encore enregistré';
if (blocked()) showLimit();
else if (!existing && !params.get('type')) openTpl();

// Club pas encore nommé : le dire avant que « Mon club » parte sur les réseaux
if (!data.club || /^mon club$/i.test(data.club.trim())) {
  const note = document.createElement('p');
  note.className = 'stage__note';
  note.textContent = 'Tes visuels affichent « Mon club ». ';
  const a = document.createElement('a'); a.href = 'tableau-de-bord.html#kit'; a.textContent = 'Ajoute le nom et le logo du club';
  note.append(a);
  document.querySelector('.stage')?.prepend(note);
}
})();
