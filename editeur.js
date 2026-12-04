// KitClub — éditeur de visuel (modèles avec photos)
// Les visuels et les photos sont rangés en ligne (Supabase, voir cloud.js et photos.js).

(async () => {
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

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
}
// Carrousel : chaque diapo a son modèle, ses photos et ses textes ; format et style sont communs
if (!Array.isArray(v.slides) || !v.slides.length) {
  v.slides = [{ tpl: v.tpl, photos: v.photos || [], text: v.text || {}, paste: v.paste || '', selected: v.selected || [] }];
}
['tpl', 'photos', 'text', 'paste', 'selected'].forEach((k) => delete v[k]);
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
let slot = 0; // case photo sélectionnée

/* ---------- Aperçu ---------- */
const canvas = $('#canvas');
let timer;
function changed(soft) {
  dirty = true;
  if (v.id) $('#saved-state').textContent = 'Modifications non enregistrées';
  clearTimeout(timer);
  timer = setTimeout(draw, soft ? 60 : 120);
}
async function draw() {
  await PCT.render(canvas, view(), club());
  paintSlideThumb(ci);
  // Pas encore de photo : on invite à en ajouter une, directement sur l'aperçu
  $('#stage-add').hidden = (sl.photos || []).some(Boolean);
  const f = PCT.FORMATS[v.format];
  $('#meta').textContent = `${f.label} · ${f.w} × ${f.h} px`;
  paintPreflight();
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
    : { ok: false, t: v.slides.length > 1 ? `Pas encore de photo sur la diapo ${noPhoto.join(', ')}` : 'Pas encore de photo' });
  if (v.sponsors !== false) {
    const has = (data.sponsors || []).length || (data.partnerLogos || []).length;
    checks.push(has ? { ok: true, t: 'Partenaires affichés' } : { ok: false, t: 'Aucun partenaire enregistré', go: 'tableau-de-bord.html#kit', a: 'Ajouter' });
  }
  if (isFree()) checks.push({ ok: false, info: true, t: 'Filigrane KitClub (forfait Découverte)', go: 'tableau-de-bord.html#abonnement', a: 'Le retirer' });
  ul.innerHTML = '';
  checks.forEach((c) => {
    const li = el('li', c.ok ? 'is-ok' : c.info ? 'is-info' : 'is-miss');
    li.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${c.ok ? '<path d="m5 12.5 4.5 4.5L19 7.5"/>' : '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/>'}</svg>`;
    li.append(el('span', '', c.t));
    if (c.go) { const a = el('a', '', c.a); a.href = c.go; li.append(a); }
    ul.append(li);
  });
}

/* ---------- 1. Modèles ---------- */
const tplsEl = $('#tpls');
// Filtres : Tous, Résultats, Annonces, Vie du club, Remerciements
let cat = 'tous';
const inCat = (id) => cat === 'tous' || (PCT.CATS.find((c) => c.id === cat) || { tpls: [] }).tpls.includes(id);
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
}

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
    }
    input.id = `f-${f.key}`;
    input.value = sl.text[f.key] ?? '';
    input.addEventListener('input', () => { sl.text[f.key] = input.value; changed(); });
    const label = el('label', null, f.label); label.htmlFor = input.id;
    wrap.append(input, label);
    box.append(wrap);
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
  else if (!data.riders.length) note.innerHTML = 'Ajoute tes coureurs dans <a href="tableau-de-bord.html#effectif" class="more more--plain">l’effectif</a> pour qu’ils soient repérés.';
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
  b.innerHTML = `<span class="fmt__shape fmt__shape--${key}" aria-hidden="true"></span><b>${f.label}</b><small>${f.ratio}</small>`;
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
  add.setAttribute('aria-label', 'Ajouter une diapo');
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
function syncPanels() {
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
});

/* ---------- Enregistrer ---------- */
let saving = null;
async function persist() {
  if (blocked()) { showLimit(); return false; }
  if (saving) return saving; // un double clic n'enregistre pas deux fois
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
    $('#saved-state').textContent = 'Enregistrement impossible. Vérifie ta connexion et réessaie.';
    return false;
  }).finally(() => { saving = null; UX.busy(sb, false); });
  if (!(await saving)) return false;
  history.replaceState(null, '', `?id=${v.id}`);
  dirty = false;
  $('#saved-state').textContent = 'Enregistré';
  $('.ebar__kicker').textContent = 'Modifier le visuel';
  return true;
}
$('#save-btn').addEventListener('click', persist);

/* ---------- Télécharger ---------- */
const slug = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
async function downloadSlide(i, total) {
  const c = document.createElement('canvas');
  await PCT.render(c, view(i), club());
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (!blob) return;
  const tx = v.slides[i].text || {};
  const label = tx.course || tx.titre || tx.haut || '';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = ['kitclub', v.slides[i].tpl, slug(label), v.format, total > 1 ? `${i + 1}-sur-${total}` : ''].filter(Boolean).join('-') + '.png';
  document.body.append(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
$('#dl-btn').addEventListener('click', async () => {
  const btn = $('#dl-btn');
  if (btn.classList.contains('is-loading')) return;
  clearTimeout(timer);
  UX.busy(btn, true, 'Préparation…');
  try {
    await draw();
    v.downloadedAt = new Date().toISOString();
    if (!(await persist())) return;
    const n = v.slides.length;
    for (let i = 0; i < n; i++) {
      if (n > 1) btn.lastChild.textContent = `Image ${i + 1} sur ${n}…`;
      await downloadSlide(i, n);
      if (n > 1) await new Promise((r) => setTimeout(r, 400)); // laisse le navigateur enchaîner les fichiers
    }
  } finally { UX.busy(btn, false); }
  const n = v.slides.length;
  $('#saved-state').textContent = n > 1 ? `${n} images téléchargées` : 'Téléchargé et enregistré';
});

addEventListener('beforeunload', (e) => { if (dirty && v.id) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- Démarrage ---------- */
syncPanels();
paintTemplates();
paintSlides();
draw();
if (blocked()) showLimit();
})();
