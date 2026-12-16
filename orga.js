// KitClub — espace Organisateur (page « Mon épreuve » du tableau de bord)
// Épreuves, départs, engagés, dossards, émargement, résultats par départ, page publique.
// Les données sont dans Supabase (tables races et race_entries, voir supabase/maj-2026-12-12-organisateur*.sql).

window.Orga = (() => {
  const $ = (s) => document.querySelector(s);
  // Club et Club Pro incluent l'espace Organisateur ; le forfait Organisateur le donne pour une course
  const ALLOWED = ['organisateur', 'admin', 'testeur'];
  const TODO = ['Autorisation de la préfecture', 'Arbitres confirmés', 'Secouristes réservés', 'Signaleurs au complet',
    'Dossards attribués', 'Feuilles d’émargement imprimées', 'Résultats envoyés à la fédération'];
  const PUBS = [
    ['affiche', 'Affiche de la course', 'Dès que la date est fixée', 'flag'],
    ['programme', 'Programme et horaires', 'Une semaine avant', 'cal'],
    ['engages', 'Les engagés', 'Deux jours avant', 'users'],
    ['podium', 'Podiums', 'Juste après l’arrivée', 'podium'],
    ['resultats', 'Résultats par départ', 'Le soir de la course', 'list'],
    ['partenaires', 'Merci aux partenaires', 'Le lendemain', 'heart'],
  ];
  const STATUS = { '': 'Normal', dns: 'Non partant', dnf: 'Abandon', dsq: 'Disqualifié' };
  const SANS = '_sans'; // engagés dont le départ n'existe plus

  let app = null;          // { data, flash }
  let races = null;        // liste des épreuves du club (null = base pas prête)
  let race = null;         // épreuve affichée
  let list = [];           // engagés de l'épreuve
  let draft = [];          // départs en cours de modification (enregistrés avec « Enregistrer »)
  let tab = 'home';
  let filter = '';         // départ affiché dans Engagés ('' = tous)
  let rstart = '';         // départ affiché dans Résultats
  let editing = null;      // engagé en cours de modification
  let ro = false;          // forfait terminé : lecture seule
  let ready = false;

  const flash = (t, bad) => app.flash(t, bad);
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cap = (s) => (s || '').toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (m) => m.toUpperCase());
  // Remet en forme un nom tout en capitales ou tout en minuscules, garde le reste tel quel
  const fixCase = (s) => (s && (s === s.toUpperCase() || s === s.toLowerCase()) ? cap(s) : s || '');
  const uid = () => Math.random().toString(36).slice(2, 8);
  const slugify = (s) => norm(s).replace(/\s+/g, '-').slice(0, 60).replace(/-+$/, '');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const baseStarts = () => (race && race.starts.length ? race.starts : [{ id: 'tous', label: 'Toutes catégories' }]);
  const starts = () => (list.some((e) => e.start_id === SANS) ? baseStarts().concat({ id: SANS, label: 'Sans départ' }) : baseStarts());
  const startOf = (id) => starts().find((s) => s.id === id) || starts()[0];
  const fullName = (e) => [e.first_name, (e.last_name || '').toUpperCase()].filter(Boolean).join(' ');
  const errMsg = (err) => {
    const c = err && err.code;
    if (c === '23505') return 'Ce dossard est déjà pris dans cette épreuve.';
    if (c === '42501' || c === 'PGRST116') return 'Ton forfait ne permet plus de modifier cette épreuve.';
    if (c === '23514') return 'Une valeur n’est pas acceptée : dossard entre 1 et 9999, nom de 80 lettres au plus, club de 120 au plus.';
    if (c === 'P0001') return /épreuves/.test(err.message || '') ? 'Ton club a atteint 30 épreuves : supprime une ancienne épreuve.' : 'Cette épreuve a atteint 2 000 engagés.';
    return 'Enregistrement impossible. Vérifie ta connexion et réessaie.';
  };
  const show = (id, on) => { $(id).hidden = !on; };
  const dateFr = (d, o) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', o);

  /* ---------- Ouverture de la page ---------- */
  async function open(a) {
    app = a;
    if (!ready) { bind(); ready = true; }
    const allowed = ALLOWED.includes(app.data.plan) || await KC.canOrganize(app.data.clubId);
    if (races === null) {
      try { races = await KC.races(); } catch (err) { console.error(err); flash('Impossible de charger tes épreuves.', true); return; }
    }
    ro = !allowed;
    show('#o-ro', false);
    if (races === null || (!allowed && !races.length)) {
      show('#o-on', false); show('#o-first', false); show('#o-pick', false); show('#o-off', true);
      // Écran fermé : on explique comment obtenir le forfait, selon le compte
      const admin = app.data.role === 'admin';
      const abonne = app.data.plan === 'club' || app.data.plan === 'pro';
      const soon = races === null && allowed;
      const atouts = 'Engagés rangés par départ, dossards en un clic, feuilles d’émargement, résultats de chaque départ, page publique de la course et visuels prêts à publier.';
      $('#o-off-txt').textContent = soon ? 'L’espace Organisateur arrive très bientôt sur ton compte.'
        : `« Mon épreuve » s’ouvre avec le forfait Organisateur (179 € par course, paiement unique). ${atouts}${!admin ? ' Demande à l’administrateur du club de le prendre.'
          : abonne ? ' Il s’ajoute à ton abonnement, qui ne change pas.' : ''}`;
      // Le bouton mène droit au paiement Stripe ; client_reference_id dit au webhook quel club activer
      const cta = $('#o-off-cta');
      cta.hidden = soon || !admin;
      const link = KITCLUB.stripe.organisateur;
      if (link) {
        const url = new URL(link);
        if (app.data.email) url.searchParams.set('prefilled_email', app.data.email);
        url.searchParams.set('client_reference_id', app.data.clubId);
        cta.href = url.toString();
        cta.textContent = 'Acheter · 179 €';
      } else {
        cta.href = 'mailto:contact@kitclub.fr?subject=Forfait%20Organisateur';
        cta.textContent = 'Écrire à contact@kitclub.fr';
      }
      return;
    }
    show('#o-off', false);
    show('#o-ro', ro);
    $('#v-orga').classList.toggle('is-ro', ro);
    $('#o-new').hidden = ro; $('#o-delete-top').hidden = ro;
    if (!races.length) { firstForm(false); return; }
    if (!race) {
      const last = localStorage.getItem('kc-race');
      race = races.find((r) => r.id === last) || upcoming() || races[0];
    }
    await loadRace(race.id);
  }
  // L'épreuve à venir la plus proche
  function upcoming() {
    const today = ymd(new Date());
    return races.filter((r) => r.race_date && r.race_date >= today).sort((x, y) => x.race_date.localeCompare(y.race_date))[0];
  }
  function firstForm(withCancel) {
    show('#o-on', false); show('#o-first', true); show('#o-pick', !!races.length);
    $('#o-first-title').textContent = races.length ? 'Nouvelle épreuve' : 'Crée ta première épreuve';
    $('#o-first-cancel').hidden = !withCancel;
    $('#o-title').textContent = 'Mon épreuve';
    $('#o-f-name').focus();
  }
  // Un engagé dont le départ a été supprimé (ou créé avant les départs) va dans « Sans départ »
  function fixOrphans() {
    const ids = baseStarts().map((s) => s.id);
    list.forEach((e) => { if (!ids.includes(e.start_id)) e.start_id = SANS; });
  }
  async function loadRace(id) {
    race = races.find((r) => r.id === id);
    localStorage.setItem('kc-race', id);
    try { list = await KC.entries(id); } catch (err) { console.error(err); list = []; flash('Impossible de charger les engagés.', true); }
    fixOrphans();
    filter = list.some((e) => e.start_id === SANS) ? SANS : ''; rstart = starts()[0].id; editing = null;
    show('#o-first', false); show('#o-on', true); show('#o-pick', true);
    paintPick(); paintAll(); paintInfos();
  }

  /* ---------- Affichage ---------- */
  function paintPick() {
    const sel = $('#o-race'); sel.innerHTML = '';
    races.forEach((r) => { const o = el('option', '', `${r.name}${r.race_date ? ` · ${dateFr(r.race_date, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`); o.value = r.id; sel.append(o); });
    sel.value = race.id;
  }
  function paintAll() {
    $('#o-title').textContent = race.name;
    $('#o-sub').textContent = [race.race_date && dateFr(race.race_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), race.place, race.starts.length && `${race.starts.length} départ${race.starts.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'Complète les infos de l’épreuve.';
    $('#o-n').textContent = list.length || '';
    paintHome(); paintEntries(); paintResults(); paintPage();
  }
  function setTab(t) {
    tab = t;
    document.querySelectorAll('#o-on .tab').forEach((b) => { const on = b.dataset.otab === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
    document.querySelectorAll('#o-on .o-pane').forEach((p) => { p.hidden = p.dataset.pane !== t; });
  }

  // Liens vers l'éditeur, déjà remplis avec les infos de l'épreuve
  function pubLink(tpl) {
    const p = new URLSearchParams({ type: tpl });
    const t = (k, v) => { if (v) p.set(`t_${k}`, String(v).slice(0, 200)); };
    const first = race.starts.filter((s) => s.time).sort((a, b) => a.time.localeCompare(b.time))[0];
    const hour = first && `Départ ${first.time.replace(':', ' h ')}`;
    if (tpl === 'affiche') {
      t('haut', race.name);
      if (race.race_date) t('texte', `${dateFr(race.race_date, { weekday: 'long', day: 'numeric' })}\n${dateFr(race.race_date, { month: 'long', year: 'numeric' })}`.replace(/^./, (x) => x.toUpperCase()));
      t('bas', [hour, race.place].filter(Boolean).join(' · '));
    } else if (tpl === 'programme') {
      t('sur', race.name); t('titre', 'Les départs');
      const lines = race.starts.filter((s) => s.label).map((s) => [s.time && s.time.replace(':', ' h '), s.label, s.laps].filter(Boolean).join(' · '));
      t('liste', lines.join('\n'));
    } else if (tpl === 'engages' || tpl === 'podium' || tpl === 'resultats') {
      t('course', race.name);
      if (tpl !== 'engages') t('jour', race.race_date);
    }
    // Podium : les trois premiers du départ affiché dans Résultats
    if (tpl === 'podium') {
      const top = list.filter((e) => e.start_id === rstart && e.rank && e.rank <= 3).sort((a, b) => a.rank - b.rank);
      if (top.length) p.set('paste', top.map((e) => `${e.rank} ${(e.last_name || '').toUpperCase()} ${e.first_name} ${e.team}`.trim()).join('\n'));
    }
    // Engagés et résultats : toute la liste de l'épreuve, un visuel par départ (voir pubPayload)
    if ((tpl === 'engages' || tpl === 'resultats') && list.length) p.set('orga', '1');
    return `editeur.html?${p}`;
  }

  // Engagés ou résultats de chaque départ, prêts à devenir un carrousel dans l'éditeur.
  // Passés par sessionStorage (une liste de 200 coureurs ne tient pas dans une adresse).
  const PER = { engages: 20, resultats: 10 };
  function pubPayload(tpl) {
    const slides = [];
    const day = race.race_date ? dateFr(race.race_date, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    // Sans départ créé, tous les engagés sont dans « tous » : un seul titre générique
    const all = [...baseStarts().map((s) => (s.id === 'tous' ? { id: 'tous', label: '' } : s)), { id: SANS, label: '' }];
    const groups = all.map((st) => {
      const rows = list.filter((e) => e.start_id === st.id && (tpl === 'engages' ? e.status !== 'dns' : e.rank));
      rows.sort(tpl === 'engages'
        ? (a, b) => (a.bib || 1e6) - (b.bib || 1e6) || (a.last_name || '').localeCompare(b.last_name || '', 'fr')
        : (a, b) => a.rank - b.rank);
      return { st, rows, pages: Math.ceil(rows.length / PER[tpl]), take: 0 };
    }).filter((g) => g.rows.length);
    // 20 images au plus par visuel : chaque départ a d'abord sa 1re image, puis on complète tour à tour
    let room = 20;
    for (let more = true; more && room > 0;) {
      more = false;
      groups.forEach((g) => { if (room > 0 && g.take < g.pages) { g.take += 1; room -= 1; more = true; } });
    }
    pubPayload.cut = groups.reduce((n, g) => n + g.pages - g.take, 0);
    groups.forEach(({ st, rows, pages, take }) => {
      for (let pg = 0; pg < take; pg++) {
        const part = rows.slice(pg * PER[tpl], (pg + 1) * PER[tpl]);
        const more = pages > 1 ? ` (${pg + 1}/${pages})` : '';
        if (tpl === 'engages') {
          slides.push({ full: true, text: { titre: st.label || 'Les engagés', course: [race.name, day].filter(Boolean).join(' · ') + more },
            list: part.map((e) => ({ first: e.first_name || '', last: e.last_name || '', cat: e.bib ? `N° ${e.bib}` : (e.team || '') })) });
        } else {
          slides.push({ full: true, text: { titre: st.label || 'Résultats', course: race.name + more, jour: race.race_date || '' },
            paste: part.map((e) => `${e.rank} ${(e.last_name || '').toUpperCase()} ${e.first_name || ''} ${e.team || ''}`.trim()).join('\n') });
        }
      }
    });
    return slides;
  }
  // Juste avant d'ouvrir l'éditeur, on dépose la liste à reprendre
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a[href*="orga=1"]');
    if (!a || !race) return;
    const tpl = new URL(a.href, location.href).searchParams.get('type');
    try { const slides = pubPayload(tpl); sessionStorage.setItem('kc-orga-pub', JSON.stringify({ tpl, slides, cut: pubPayload.cut || 0 })); } catch { /* l'éditeur s'ouvrira vide */ }
  });

  function paintHome() {
    const d = race.race_date ? Math.round((new Date(`${race.race_date}T12:00`) - new Date(`${ymd(new Date())}T12:00`)) / 864e5) : null;
    $('#o-days').textContent = d === null ? '–' : d > 0 ? `J-${d}` : d === 0 ? 'Aujourd’hui' : 'Terminée';
    $('#o-when').textContent = race.race_date ? dateFr(race.race_date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Date à choisir';
    $('#o-count').textContent = list.length;
    const cats = $('#o-cats'); cats.innerHTML = '';
    const max = Math.max(1, ...starts().map((s) => list.filter((e) => e.start_id === s.id).length));
    starts().forEach((s) => {
      const n = list.filter((e) => e.start_id === s.id).length;
      const li = el('li'); li.append(el('span', 'o-cats__l', s.label));
      const b = el('span', 'o-cats__b'); const i = el('i'); i.style.width = `${(n / max) * 100}%`; b.append(i);
      li.append(b, el('b', '', n)); cats.append(li);
    });
    const ranked = baseStarts().filter((s) => list.some((e) => e.start_id === s.id && e.rank)).length;
    $('#o-resn').textContent = `${ranked}/${baseStarts().length}`;
    $('#o-pubstate').textContent = race.published ? 'En ligne' : 'Hors ligne';
    $('#o-pubstate').classList.toggle('is-on', !!race.published);
    // Publications : un modèle par moment de la course, déjà rempli
    const pubs = $('#o-pubs'); pubs.innerHTML = '';
    PUBS.forEach(([tpl, nom, quand, ic]) => {
      const li = el('li'); const box = el('div'); box.append(el('b', '', nom), el('span', '', quand));
      const t = el('span', 'tic tic--sm'); t.setAttribute('aria-hidden', 'true'); t.innerHTML = `<svg><use href="#i-${ic}"/></svg>`;
      const a = el('a', 'pill pill--sm pill--line', 'Créer'); a.href = pubLink(tpl);
      li.append(t, box, a); pubs.append(li);
    });
    $('#o-eng-vis').href = pubLink('engages');
    // À faire
    const ul = $('#o-todo'); ul.innerHTML = '';
    race.todo.forEach((t, i) => {
      const li = el('li'); const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!t.done; cb.disabled = ro;
      cb.addEventListener('change', () => { t.done = cb.checked; saveRace(); paintTodoN(); });
      lab.append(cb, el('span', '', t.t));
      const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer « ${t.t} »`); x.innerHTML = '<svg><use href="#i-x"/></svg>';
      x.hidden = ro;
      x.addEventListener('click', () => { race.todo.splice(i, 1); saveRace(); paintHome(); });
      li.append(lab, x); ul.append(li);
    });
    $('#o-todo-form').hidden = ro;
    paintTodoN();
  }
  const paintTodoN = () => { $('#o-todo-n').textContent = race.todo.length ? `${race.todo.filter((t) => t.done).length} sur ${race.todo.length}` : 'Rien pour l’instant.'; };

  // Les champs de l'épreuve ne sont remplis qu'à l'ouverture et après « Enregistrer » :
  // une saisie en cours n'est jamais écrasée ni envoyée par une autre action
  function paintInfos() {
    $('#o-name').value = race.name || ''; $('#o-date').value = race.race_date || ''; $('#o-place').value = race.place || '';
    $('#o-fed').value = race.federation || ''; $('#o-circuit').value = race.circuit || ''; $('#o-info').value = race.info || '';
    draft = race.starts.map((s) => ({ ...s }));
    paintStarts();
  }
  function paintStarts() {
    const ul = $('#o-starts'); ul.innerHTML = '';
    draft.forEach((s, i) => {
      const li = el('li');
      const f = (key, label, w) => {
        const box = el('div', `field${w ? ` ${w}` : ''}`); const inp = el('input'); inp.value = s[key] || ''; inp.placeholder = ' '; inp.maxLength = 60;
        inp.id = `o-s-${key}-${s.id}`; if (key === 'time') inp.type = 'time';
        inp.addEventListener('input', () => { s[key] = inp.value.trim(); });
        const lab = el('label', '', label); lab.htmlFor = inp.id; box.append(inp, lab); return box;
      };
      const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer le départ ${s.label || i + 1}`); x.innerHTML = '<svg><use href="#i-x"/></svg>';
      x.addEventListener('click', () => {
        const n = list.filter((e) => e.start_id === s.id).length;
        if (n && !confirm(`Ce départ a ${n} engagé${n > 1 ? 's' : ''}. Ils passeront dans « Sans départ », où tu pourras les ranger ailleurs. Continuer ?`)) return;
        draft.splice(i, 1); paintStarts();
      });
      li.append(f('label', 'Catégories (ex. Open 3)', 'o-s-l'), f('time', 'Heure'), f('laps', 'Distance (ex. 12 tours)'), x);
      ul.append(li);
    });
    if (!draft.length) ul.append(el('li', 'o-none', 'Aucun départ : tous les engagés seront dans « Toutes catégories ».'));
  }

  function chips(box, cur, withAll, onPick) {
    box.innerHTML = '';
    const opts = (withAll ? [{ id: '', label: 'Tous' }] : []).concat(starts());
    opts.forEach((s) => {
      const n = s.id ? list.filter((e) => e.start_id === s.id).length : list.length;
      const b = el('button', `o-chip${s.id === cur ? ' is-on' : ''}${s.id === SANS ? ' o-chip--warn' : ''}`); b.type = 'button';
      b.append(el('span', '', s.label || 'Départ'), el('small', '', n));
      b.setAttribute('aria-pressed', String(s.id === cur));
      b.addEventListener('click', () => onPick(s.id));
      box.append(b);
    });
  }
  const sortEntries = (a, b) => (a.bib || 1e6) - (b.bib || 1e6) || (a.last_name || '').localeCompare(b.last_name || '', 'fr');

  function paintEntries() {
    if (filter && !starts().some((s) => s.id === filter)) filter = '';
    chips($('#o-filter'), filter, true, (id) => { filter = id; editing = null; paintEntries(); });
    const sel = $('#o-paste-start'); sel.innerHTML = '';
    baseStarts().forEach((s) => { const o = el('option', '', s.label); o.value = s.id; sel.append(o); });
    if (filter && filter !== SANS) sel.value = filter;
    // « Sans départ » : ranger les engagés en un clic
    const orph = list.filter((e) => e.start_id === SANS);
    show('#o-move', filter === SANS && orph.length > 0 && !ro);
    if (filter === SANS) {
      $('#o-move-txt').textContent = `${orph.length} engagé${orph.length > 1 ? 's' : ''} sans départ. Ranger dans :`;
      const to = $('#o-move-to'); to.innerHTML = '';
      baseStarts().forEach((s) => { const o = el('option', '', s.label); o.value = s.id; to.append(o); });
    }
    const rows = list.filter((e) => !filter || e.start_id === filter).sort(sortEntries);
    const tb = $('#o-entries'); tb.innerHTML = '';
    rows.forEach((e) => tb.append(e === editing ? editRow(e) : entryRow(e)));
    show('#o-entries-none', !rows.length);
    $('#o-bibs').disabled = !list.length || ro; $('#o-sign').disabled = !list.length; $('#o-export').disabled = !list.length;
    document.querySelectorAll('#o-paste-open, #o-add-one, #o-csv').forEach((b) => { b.disabled = ro; });
  }
  function entryRow(e) {
    const tr = el('tr');
    const bib = el('input', 'o-bib'); bib.type = 'number'; bib.min = 1; bib.max = 9999; bib.value = e.bib || ''; bib.disabled = ro;
    bib.setAttribute('aria-label', `Dossard de ${fullName(e)}`);
    bib.addEventListener('change', async () => {
      const v = bib.value ? Math.round(+bib.value) : null;
      if (v !== null && !(v >= 1 && v <= 9999)) { bib.value = e.bib || ''; flash('Le dossard doit être entre 1 et 9999.', true); return; }
      const old = e.bib; e.bib = v;
      try { await KC.saveEntries(race.id, [e]); flash('Dossard enregistré.'); } catch (err) { e.bib = old; bib.value = old || ''; flash(errMsg(err), true); }
    });
    const td1 = el('td'); td1.append(bib);
    const td2 = el('td'); td2.append(el('b', '', fullName(e)));
    const sub = [!filter && startOf(e.start_id).label, e.status && STATUS[e.status]].filter(Boolean).join(' · ');
    if (sub) td2.append(el('small', `o-sub${e.status ? ' o-sub--st' : ''}`, sub));
    const paid = el('input'); paid.type = 'checkbox'; paid.checked = e.paid; paid.disabled = ro; paid.setAttribute('aria-label', `Engagement payé par ${fullName(e)}`);
    paid.addEventListener('change', async () => { e.paid = paid.checked; try { await KC.saveEntries(race.id, [e]); } catch (err) { e.paid = !paid.checked; paid.checked = e.paid; flash(errMsg(err), true); } });
    const tdp = el('td'); tdp.append(paid);
    const ed = el('button', 'icon-btn icon-btn--soft'); ed.type = 'button'; ed.setAttribute('aria-label', `Modifier ${fullName(e)}`); ed.innerHTML = '<svg><use href="#i-pen"/></svg>';
    ed.hidden = ro;
    ed.addEventListener('click', () => { editing = e; paintEntries(); const f = $('#o-entries .o-edit input'); if (f) f.focus(); });
    const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer ${fullName(e)}`); x.innerHTML = '<svg><use href="#i-trash"/></svg>';
    x.addEventListener('click', async () => {
      if (!confirm(`Retirer ${fullName(e)} de la liste ?`)) return;
      try { await KC.deleteEntries([e.id]); list = list.filter((y) => y !== e); paintAll(); flash(`${fullName(e)} retiré.`); } catch (err) { flash(errMsg(err), true); }
    });
    const tdx = el('td', 'o-act'); tdx.append(ed, x);
    tr.append(td1, td2, el('td', 'o-muted', e.team), el('td', 'o-muted', e.licence), tdp, tdx);
    return tr;
  }
  // Modifier un engagé : nom, club, licence, départ, statut
  function editRow(e) {
    const tr = el('tr', 'o-editrow'); const td = el('td'); td.colSpan = 6;
    const form = el('form', 'o-edit'); form.noValidate = true;
    const field = (label, value, max, cls) => {
      const box = el('div', `field${cls ? ` ${cls}` : ''}`); const inp = el('input'); inp.value = value || ''; inp.maxLength = max; inp.placeholder = ' ';
      inp.id = `o-e-${uid()}`; const lab = el('label', '', label); lab.htmlFor = inp.id; box.append(inp, lab); return [box, inp];
    };
    const select = (label, opts, value) => {
      const box = el('div', 'field field--select'); const s = el('select'); s.id = `o-e-${uid()}`;
      opts.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); }); s.value = value;
      const lab = el('label', '', label); lab.htmlFor = s.id; box.append(s, lab); return [box, s];
    };
    const [b1, first] = field('Prénom', e.first_name, 60);
    const [b2, last] = field('Nom', e.last_name, 80);
    const [b3, team] = field('Club ou équipe', e.team, 120, 'o-span2');
    const [b4, lic] = field('Licence', e.licence, 30);
    const [b5, st] = select('Départ', baseStarts().map((s) => [s.id, s.label]), e.start_id === SANS ? baseStarts()[0].id : e.start_id);
    const [b6, status] = select('Statut', Object.entries(STATUS), e.status || '');
    const btns = el('div', 'o-edit__btns');
    const ok = el('button', 'pill pill--sm', 'Enregistrer'); ok.type = 'submit';
    const no = el('button', 'link-btn', 'Annuler'); no.type = 'button';
    no.addEventListener('click', () => { editing = null; paintEntries(); });
    btns.append(ok, no);
    form.append(b1, b2, b3, b4, b5, b6, btns);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!last.value.trim()) { last.focus(); flash('Le nom ne peut pas être vide.', true); return; }
      const next = { ...e, first_name: first.value.trim(), last_name: last.value.trim(), team: team.value.trim(), licence: lic.value.trim(), start_id: st.value, status: status.value };
      if (next.start_id !== e.start_id) next.rank = null; // changement de départ : la place ne vaut plus
      if (next.status && next.status !== '') next.rank = null;
      try { const [saved] = await KC.saveEntries(race.id, [next]); Object.assign(e, saved || next); editing = null; paintAll(); flash('Coureur modifié.'); }
      catch (err) { console.error(err); flash(errMsg(err), true); }
    });
    td.append(form); tr.append(td); return tr;
  }

  function paintResults() {
    if (!starts().some((s) => s.id === rstart)) rstart = starts()[0].id;
    chips($('#o-rfilter'), rstart, false, (id) => { rstart = id; $('#o-order').value = ''; $('#o-res-msg').textContent = ''; paintResults(); });
    const s = startOf(rstart);
    const ranked = list.filter((e) => e.start_id === s.id && e.rank).sort((a, b) => a.rank - b.rank);
    $('#o-res-title').textContent = `Classement · ${s.label}`;
    $('#o-res-n').textContent = ranked.length ? `${ranked.length} classé${ranked.length > 1 ? 's' : ''}` : 'Pas encore de classement.';
    const ol = $('#o-rank'); ol.innerHTML = '';
    ranked.forEach((e) => {
      const li = el('li'); li.append(el('span', `o-pos${e.rank <= 3 ? ` o-pos--${e.rank}` : ''}`, e.rank));
      const box = el('div'); box.append(el('b', '', fullName(e)), el('span', '', [e.team, e.bib && `dossard ${e.bib}`].filter(Boolean).join(' · ')));
      li.append(box); ol.append(li);
    });
    // Abandons, non-partants, disqualifiés (statut modifiable dans Engagés)
    const out = list.filter((e) => e.start_id === s.id && e.status).sort(sortEntries);
    show('#o-out', out.length > 0);
    $('#o-out-list').replaceChildren(...out.map((e) => { const li = el('li'); li.append(el('b', '', fullName(e)), el('span', '', STATUS[e.status])); return li; }));
    $('#o-res-clear').hidden = !ranked.length || ro;
    $('#o-order-go').disabled = ro; $('#o-order').disabled = ro; $('#o-res-csv').disabled = ro;
    $('#o-res-export').disabled = !ranked.length && !out.length;
    $('#o-res-vis').href = pubLink('resultats');
    paintHomePodium();
  }
  // Le lien « Podiums » suit le départ choisi dans Résultats
  function paintHomePodium() {
    const a = [...document.querySelectorAll('#o-pubs a.pill')][3]; if (a) a.href = pubLink('podium');
  }

  function paintPage() {
    $('#o-pub').checked = !!race.published;
    if (document.activeElement !== $('#o-slug')) $('#o-slug').value = race.slug || slugify(`${race.name} ${(race.race_date || '').slice(0, 4)}`);
    const url = `${KC.base()}course.html?c=${slugify($('#o-slug').value)}`;
    $('#o-url').textContent = url;
    $('#o-open').href = `${KC.base()}course.html?c=${race.slug || ''}`;
    $('#o-open').hidden = !race.published || !race.slug;
    $('#o-show-box').hidden = race.show_entries === undefined; // colonne absente tant que le SQL n'est pas lancé
    $('#o-show').checked = race.show_entries !== false;
    $('#o-show').disabled = ro; $('#o-slug').disabled = ro; $('#o-slug-save').hidden = ro;
    $('#o-pub').disabled = ro && !race.published;
  }

  /* ---------- Enregistrement ---------- */
  let saveT;
  function saveRace(note) {
    clearTimeout(saveT);
    return new Promise((res) => {
      saveT = setTimeout(async () => {
        try { const r = await KC.saveRace(race); Object.assign(race, r); if (note) flash(note); res(true); }
        catch (err) { console.error(err); flash(err.code === '23505' ? 'Cette adresse de page est déjà prise. Choisis-en une autre.' : errMsg(err), true); res(false); }
      }, note ? 0 : 500);
    });
  }

  /* ---------- Import des engagés ---------- */
  // Découpe une ligne CSV en tenant compte des guillemets (« "VC Lyon, section route" »)
  function splitCSV(line, sep) {
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !cur.trim()) q = true;
      else if (ch === sep) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  const sepOf = (line) => (line.includes('\t') ? '\t' : splitCSV(line, ';').length > 2 ? ';' : splitCSV(line, ',').length > 2 ? ',' : null);
  const CAPS = /^[A-ZÀ-Þ'’-]{2,}$/;
  // Une ligne : « 201 BERNARD Lucas VC Lyon-Vaulx », ou colonnes séparées par tabulation, point-virgule ou virgule (Excel, CSV)
  function parseLines(text) {
    const lines = (text || '').replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    let cols = null; // en-têtes repérés (CSV ou copie d'un tableau)
    let fileSep = null;
    for (const line of lines) {
      const sep = (cols && fileSep && line.includes(fileSep) ? fileSep : null) || sepOf(line);
      if (sep) {
        const cells = splitCSV(line, sep);
        const n = cells.map(norm);
        // Une ligne d'en-têtes n'a aucune case en chiffres : « 1;Jean Dupont;VC Les Coureurs » reste un coureur
        if (!cols && !cells.some((c) => /^\d+$/.test(c.trim())) && n.some((c) => /^(nom|name)$/.test(c) || /prenom|dossard|licence|coureur/.test(c))) {
          const lic = n.findIndex((c) => /licence|license|uci|^id$/.test(c));
          const idx = (re) => n.findIndex((c, i) => i !== lic && re.test(c));
          cols = {
            lic,
            bib: idx(/dossard|^bib$|^n$|^no$|^num$|^numero$/),
            last: idx(/^nom$|^name$|nom de famille|^last/),
            full: idx(/nom prenom|prenom nom|coureur|athlete|participant/),
            first: idx(/^prenom$|first/),
            team: idx(/club|equipe|team|structure/),
            cat: idx(/categ|^cat$|depart|classe/),
          };
          fileSep = sep;
          continue;
        }
        if (cols && (cols.last >= 0 || cols.full >= 0)) {
          const g = (k) => (cols[k] >= 0 ? cells[cols[k]] || '' : '');
          const nm = cols.last >= 0 ? { last_name: fixCase(g('last')), first_name: fixCase(g('first')) } : splitName(g('full'));
          if (!nm.last_name) continue;
          out.push({ bib: g('bib'), ...nm, team: g('team'), licence: g('lic'), cat: g('cat') });
          continue;
        }
        // Colonnes sans en-tête : numéro, nom, prénom, club, catégorie, licence en chiffres
        const bibCell = cells.find((c) => /^\d{1,4}$/.test(c));
        const licCell = cells.find((c) => /^\d{6,12}$/.test(c.replace(/\s/g, '')));
        const rest = cells.filter((c) => c !== bibCell && c !== licCell && c);
        if (!rest.length) continue;
        // « Bernard, Lucas, VC Lyon, Open 1 » : nom et prénom chacun dans sa colonne
        const twoCols = rest.length >= 3 && !/\s/.test(rest[0]) && !/\s/.test(rest[1]);
        const nm = twoCols ? { last_name: fixCase(rest[0]), first_name: fixCase(rest[1]) } : splitName(rest[0]);
        const more = rest.slice(twoCols ? 2 : 1);
        out.push({ bib: bibCell, ...nm, team: more[0] || '', licence: licCell || '', cat: more[1] || '' });
        continue;
      }
      // Texte libre
      if (/^(dossard|nom|n°|no\b|bib)/i.test(line) && /nom|name/i.test(line)) continue; // ligne d'en-tête
      const m = line.match(/^(\d{1,4})\s*[.)\-–:]?\s+(.+)$/);
      const bib = m ? m[1] : null;
      let body = m ? m[2] : line;
      const lic = body.match(/\b(\d[\d ]{5,13}\d)\b/);
      const licence = lic ? lic[1].replace(/\s/g, '') : '';
      if (lic) body = body.replace(lic[0], ' ').replace(/\s+/g, ' ').trim();
      const parts = body.split(/\s+[-–|]\s+|\s{2,}|\s*\(\s*|\s*\)\s*|\s*,\s*/).filter(Boolean);
      let name = parts[0]; let team = parts.slice(1).join(' ');
      if (!team) {
        const w = body.split(/\s+/);
        let i = 0; while (i < w.length && CAPS.test(w[i])) i++;
        if (i > 0 && i < w.length) { // « BERNARD Lucas VC Lyon-Vaulx » : nom en capitales, prénom, club
          name = w.slice(0, i + 1).join(' '); team = w.slice(i + 1).join(' ');
        } else if (i === 0 && w.length > 2 && /^\p{Lu}\p{Ll}/u.test(w[0]) && CAPS.test(w[1])) { // « Lucas BERNARD VC LYON »
          name = w.slice(0, 2).join(' '); team = w.slice(2).join(' ');
        }
      }
      out.push({ bib, ...splitName(name), team, licence, cat: '' });
    }
    // Bornes : une ligne fautive ne doit pas faire échouer tout l'import
    return out.filter((e) => e.last_name).map((e) => {
      const b = parseInt(e.bib, 10);
      return { bib: b >= 1 && b <= 9999 ? b : null, last_name: e.last_name.slice(0, 80), first_name: (e.first_name || '').slice(0, 60),
        team: (e.team || '').slice(0, 120), licence: (e.licence || '').replace(/\s/g, '').slice(0, 30), cat: e.cat || '' };
    });
  }
  // « BERNARD Lucas » ou « Lucas Bernard »
  function splitName(raw) {
    const w = (raw || '').trim().split(/\s+/).filter(Boolean);
    if (w.length < 2) return { first_name: '', last_name: cap(w[0] || '') };
    const up = w.filter((x) => CAPS.test(x));
    if (up.length && up.length < w.length) return { last_name: cap(up.join(' ')), first_name: cap(w.filter((x) => !up.includes(x)).join(' ')) };
    return { first_name: cap(w[0]), last_name: cap(w.slice(1).join(' ')) };
  }
  // Le départ correspondant à une catégorie lue dans le fichier
  // Mêmes catégories sous deux noms : U19 = juniors, U17 = cadets, U15 = minimes…
  const CAT_ALIAS = [['u19', 'junior'], ['u17', 'cadet'], ['u15', 'minime'], ['u13', 'benjamin'], ['u11', 'pupille'], ['u9', 'poussin']];
  const catWords = (c) => { const out = [c]; CAT_ALIAS.forEach((p) => { if (p.some((w) => c.includes(w))) out.push(...p); }); return out; };
  function startForCat(cat, fallback) {
    const c = norm(cat); if (!c) return fallback;
    const words = catWords(c);
    const s = baseStarts().find((x) => { const l = norm(x.label); return l && (l.includes(c) || c.includes(l) || words.some((w) => w.length > 2 && l.includes(w))); });
    return s ? s.id : fallback;
  }
  // Même coureur : même licence, ou même nom dans le même départ (deux homonymes peuvent courir dans deux catégories)
  const keyOf = (e) => (e.licence ? `L${e.licence}` : `${norm(e.last_name)}|${norm(e.first_name)}|${e.start_id}`);
  async function addParsed(rows, startId) {
    if (!rows.length) { flash('Aucun coureur reconnu. Une ligne par coureur : dossard, nom, prénom, club.', true); return false; }
    const used = new Set(list.map((e) => e.bib).filter(Boolean));
    const seen = new Set(list.map(keyOf));
    let dup = 0; let lost = 0;
    const news = [];
    rows.forEach((r) => {
      const e = { start_id: startForCat(r.cat, startId), first_name: r.first_name, last_name: r.last_name, team: r.team, licence: r.licence };
      const k = keyOf(e);
      if (seen.has(k)) { dup++; return; }
      seen.add(k);
      e.bib = r.bib && !used.has(r.bib) ? r.bib : null;
      if (r.bib && !e.bib) lost++;
      if (e.bib) used.add(e.bib);
      news.push(e);
    });
    if (!news.length) { flash('Ces coureurs sont déjà dans la liste.', true); return false; }
    try {
      const saved = await KC.saveEntries(race.id, news);
      list.push(...saved); paintAll();
      flash(`${saved.length} engagé${saved.length > 1 ? 's' : ''} ajouté${saved.length > 1 ? 's' : ''}${dup ? `, ${dup} déjà dans la liste` : ''}${lost ? `. ${lost} dossard${lost > 1 ? 's' : ''} déjà pris, laissé${lost > 1 ? 's' : ''} vide${lost > 1 ? 's' : ''}` : ''}.`);
      return true;
    } catch (err) {
      console.error(err);
      // Une partie a pu être enregistrée avant l'erreur : on l'affiche pour ne pas la réimporter en double
      if (err.saved && err.saved.length) { list.push(...err.saved); paintAll(); flash(`${err.saved.length} engagés ajoutés, puis erreur : ${errMsg(err)}`, true); return false; }
      flash(errMsg(err), true); return false;
    }
  }

  /* ---------- Dossards, émargement, export ---------- */
  async function assignBibs() {
    const todo = list.filter((e) => !e.bib);
    if (!todo.length) { flash('Tous les engagés ont déjà un dossard.'); return; }
    if (!confirm(`Attribuer un dossard aux ${todo.length} engagés qui n’en ont pas ? Chaque départ a sa centaine (101, 201…).`)) return;
    const used = new Set(list.map((e) => e.bib).filter(Boolean));
    let next = 1;
    starts().forEach((s, i) => {
      next = Math.max(next, (i + 1) * 100 + 1);
      todo.filter((e) => e.start_id === s.id).sort((a, b) => a.last_name.localeCompare(b.last_name, 'fr')).forEach((e) => {
        while (used.has(next)) next++;
        if (next > 9999) return;
        e.bib = next; used.add(next); next++;
      });
    });
    try { await KC.saveEntries(race.id, todo.filter((e) => e.bib)); paintAll(); flash(`${todo.length} dossards attribués.`); markTodo('Dossards attribués'); }
    catch (err) { console.error(err); todo.forEach((e) => { e.bib = null; }); paintAll(); flash(errMsg(err), true); }
  }
  function markTodo(t) { if (ro) return; const x = race.todo.find((y) => y.t === t); if (x && !x.done) { x.done = true; saveRace(); paintHome(); } }

  function printSheets() {
    const box = document.getElementById('o-print') || document.body.appendChild(el('div', 'o-print'));
    box.id = 'o-print'; box.innerHTML = '';
    const chosen = filter ? [startOf(filter)] : starts();
    chosen.forEach((s) => {
      const rows = list.filter((e) => e.start_id === s.id).sort(sortEntries);
      if (!rows.length) return;
      const sec = el('section', 'o-print__page');
      sec.append(el('h1', '', `${race.name} · ${s.label}`), el('p', '', ['Feuille d’émargement', race.race_date && dateFr(race.race_date, { day: 'numeric', month: 'long', year: 'numeric' }), s.time && `départ ${s.time.replace(':', ' h ')}`, `${rows.length} engagés`].filter(Boolean).join(' · ')));
      const t = el('table'); const h = el('tr'); ['Dossard', 'Nom', 'Prénom', 'Équipe', 'Licence', 'Signature'].forEach((c) => h.append(el('th', '', c))); t.append(h);
      rows.forEach((e) => { const tr = el('tr'); [e.bib || '', (e.last_name || '').toUpperCase(), e.first_name, e.team, e.licence, ''].forEach((c) => tr.append(el('td', '', c))); t.append(tr); });
      // Lignes vides pour les engagements sur place
      for (let i = 0; i < 8; i++) { const tr = el('tr', 'o-print__blank'); for (let j = 0; j < 6; j++) tr.append(el('td')); t.append(tr); }
      sec.append(t); box.append(sec);
    });
    document.body.classList.add('is-printing');
    // Sur téléphone, window.print() ne bloque pas : on attend la fin de l'impression
    const done = () => { document.body.classList.remove('is-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    markTodo('Feuilles d’émargement imprimées');
  }

  // CSV pour Excel (point-virgule, BOM pour les accents)
  function downloadCSV(name, head, rows) {
    const esc = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = `﻿${[head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')}`;
    const a = el('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = `${slugify(name) || 'export'}.csv`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function exportEntries() {
    const chosen = filter ? [startOf(filter)] : starts();
    const rows = [];
    chosen.forEach((s) => list.filter((e) => e.start_id === s.id).sort(sortEntries).forEach((e) => {
      rows.push([s.label, e.bib || '', (e.last_name || '').toUpperCase(), e.first_name, e.team, e.licence, e.paid ? 'oui' : 'non', e.rank || '', STATUS[e.status] && e.status ? STATUS[e.status] : '']);
    }));
    downloadCSV(`${race.name} engages`, ['Départ', 'Dossard', 'Nom', 'Prénom', 'Équipe', 'Licence', 'Payé', 'Place', 'Statut'], rows);
  }
  function exportResults() {
    const s = startOf(rstart);
    const ranked = list.filter((e) => e.start_id === s.id && e.rank).sort((a, b) => a.rank - b.rank);
    const out = list.filter((e) => e.start_id === s.id && !e.rank && e.status).sort(sortEntries);
    const rows = ranked.map((e) => [e.rank, e.bib || '', (e.last_name || '').toUpperCase(), e.first_name, e.team, e.licence])
      .concat(out.map((e) => [STATUS[e.status], e.bib || '', (e.last_name || '').toUpperCase(), e.first_name, e.team, e.licence]));
    downloadCSV(`${race.name} resultats ${s.label}`, ['Place', 'Dossard', 'Nom', 'Prénom', 'Équipe', 'Licence'], rows);
  }

  /* ---------- Résultats ---------- */
  async function rank() {
    const txt = $('#o-order').value.trim();
    const msg = $('#o-res-msg');
    msg.className = 'form-note';
    if (!txt) { msg.textContent = 'Tape les dossards dans l’ordre d’arrivée, ou colle le classement.'; return; }
    const inStart = list.filter((e) => e.start_id === rstart);
    const plan = new Map(); // engagé -> place
    const unknown = []; const added = [];
    if (/^[\d\s,;.\-]+$/.test(txt)) {
      // Dossards dans l'ordre d'arrivée
      const bibs = txt.split(/[\s,;.\-]+/).filter(Boolean).map(Number);
      const seen = new Set();
      let pos = 0;
      bibs.forEach((b) => {
        if (seen.has(b)) return; seen.add(b);
        const e = inStart.find((x) => x.bib === b);
        if (!e) { unknown.push(b); return; }
        plan.set(e, ++pos);
      });
      if (!plan.size) { msg.textContent = `Aucun de ces dossards n’est dans le départ « ${startOf(rstart).label} ». Vérifie le départ choisi au-dessus.`; return; }
    } else {
      // Classement collé (site de résultats, PDF, fédération)
      const rows = (typeof PCT !== 'undefined' ? PCT.parseRanking(txt) : []).filter((r) => !r.group);
      if (!rows.length) { msg.textContent = 'Classement non reconnu. Une ligne par coureur, en commençant par la place.'; return; }
      rows.forEach((r) => {
        if (!(r.rank >= 1 && r.rank <= 999)) return;
        const e = inStart.find((x) => !plan.has(x) && norm(x.last_name) === norm(r.last) && (!r.first || !x.first_name || norm(x.first_name) === norm(r.first)));
        if (e) plan.set(e, r.rank);
        else if (r.last) added.push({ start_id: rstart === SANS ? baseStarts()[0].id : rstart, first_name: fixCase(r.first || '').slice(0, 60), last_name: fixCase(r.last).slice(0, 80), team: (r.team || '').slice(0, 120), rank: r.rank });
      });
    }
    const had = inStart.filter((e) => e.rank);
    if (had.length && !confirm(`Remplacer le classement actuel de ce départ (${had.length} classés) ?`)) return;
    // Seulement maintenant : on efface l'ancien classement et on pose le nouveau
    const before = new Map(inStart.map((e) => [e, e.rank]));
    const changed = [];
    inStart.forEach((e) => { const r = plan.get(e) || null; if (e.rank !== r) { e.rank = r; changed.push(e); } });
    try {
      if (changed.length) await KC.saveEntries(race.id, changed);
      if (added.length) list.push(...await KC.saveEntries(race.id, added));
      paintAll();
      const n = list.filter((e) => e.start_id === rstart && e.rank).length;
      msg.textContent = `${n} coureur${n > 1 ? 's' : ''} classé${n > 1 ? 's' : ''}.${unknown.length ? ` Dossards inconnus dans ce départ : ${unknown.join(', ')}.` : ''}${added.length ? ` ${added.length} coureur${added.length > 1 ? 's' : ''} non engagé${added.length > 1 ? 's' : ''} ajouté${added.length > 1 ? 's' : ''}.` : ''}`;
      msg.className = `form-note${unknown.length ? '' : ' is-ok'}`;
      if (race.published) flash('Classement en ligne sur la page de la course.');
    } catch (err) {
      console.error(err);
      before.forEach((r, e) => { e.rank = r; }); paintAll();
      flash(errMsg(err), true);
    }
  }
  async function clearRank() {
    if (!confirm('Effacer le classement de ce départ ?')) return;
    const ch = list.filter((e) => e.start_id === rstart && e.rank); ch.forEach((e) => { e.rank = null; });
    try { await KC.saveEntries(race.id, ch); paintAll(); $('#o-res-msg').textContent = ''; } catch (err) { flash(errMsg(err), true); }
  }

  /* ---------- Écouteurs ---------- */
  function bind() {
    document.querySelectorAll('#o-on .tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.otab)));
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-ogo]'); if (b) setTab(b.dataset.ogo); });
    $('#o-race').addEventListener('change', () => loadRace($('#o-race').value));
    $('#o-new').addEventListener('click', () => firstForm(true));
    $('#o-first-cancel').addEventListener('click', () => { show('#o-first', false); show('#o-on', !!race); if (race) $('#o-title').textContent = race.name; });

    $('#o-first').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#o-f-name').value.trim();
      if (!name) { $('#o-f-name').focus(); flash('Écris le nom de l’épreuve.', true); return; }
      try {
        const r = await KC.saveRace({ name, race_date: $('#o-f-date').value || null, starts: [], todo: TODO.map((t) => ({ t, done: false })) });
        races.unshift(r); race = r; $('#o-f-name').value = ''; $('#o-f-date').value = '';
        await loadRace(r.id); setTab('infos'); flash('Épreuve créée. Ajoute maintenant les départs.');
      } catch (err) { console.error(err); flash(errMsg(err), true); }
    });

    $('#o-start-add').addEventListener('click', () => {
      if (draft.length >= 20) return;
      draft.push({ id: uid(), label: '', time: '', laps: '' }); paintStarts();
      const ins = $('#o-starts').querySelectorAll('input'); if (ins.length >= 3) ins[ins.length - 3].focus();
    });
    $('#o-infos').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (ro) { flash(errMsg({ code: '42501' }), true); return; }
      const name = $('#o-name').value.trim();
      if (!name) { $('#o-name').focus(); flash('Écris le nom de l’épreuve.', true); return; }
      draft.forEach((s, i) => { if (!s.label) s.label = `Départ ${i + 1}`; });
      const old = { ...race, starts: race.starts };
      // Premiers départs créés : les engagés de « Toutes catégories » vont dans le premier départ
      const firstStarts = !race.starts.length && draft.length;
      Object.assign(race, { name, race_date: $('#o-date').value || null, place: $('#o-place').value.trim(), federation: $('#o-fed').value,
        circuit: $('#o-circuit').value.trim(), info: $('#o-info').value.trim(), starts: draft.map((s) => ({ ...s })) });
      if (!(await saveRace('Épreuve enregistrée.'))) { Object.assign(race, old); return; }
      const loose = list.filter((e) => e.start_id === 'tous');
      if (firstStarts && loose.length) {
        loose.forEach((e) => { e.start_id = race.starts[0].id; });
        try { await KC.saveEntries(race.id, loose); flash(`Épreuve enregistrée. Les ${loose.length} engagés sont rangés dans « ${race.starts[0].label} » : change le départ de ceux qui n’y sont pas.`); }
        catch (err) { console.error(err); flash(errMsg(err), true); }
      }
      fixOrphans(); paintPick(); paintAll(); paintInfos();
    });
    $('#o-delete-top').addEventListener('click', () => $('#o-delete').click());
    // Suppression : fenêtre de confirmation, puis 6 secondes pour annuler avant l'effacement réel
    const delcf = $('#o-delcf');
    let delBack = null;
    const delOpen = (on) => {
      delcf.hidden = !on;
      document.documentElement.classList.toggle('has-layer', on);
      if (on) { delBack = document.activeElement; delcf.querySelector('.pill--line').focus(); }
      else if (delBack && document.contains(delBack)) delBack.focus();
    };
    delcf.querySelectorAll('[data-delcf-close]').forEach((b) => b.addEventListener('click', () => delOpen(false)));
    delcf.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); delOpen(false); }
      if (e.key === 'Tab') { // le focus reste dans la fenêtre
        const f = [...delcf.querySelectorAll('button')]; const i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    $('#o-delete').addEventListener('click', () => {
      const n = list.length; const res = list.filter((e) => e.rank).length;
      $('#o-delcf-title').textContent = `Supprimer « ${race.name} » ?`;
      $('#o-delcf-txt').textContent = n
        ? `${n > 1 ? `Ses ${n} engagés` : 'Son engagé'}${res ? ' et ses résultats' : ''} ${n > 1 || res ? 'seront effacés' : 'sera effacé'} avec elle. Tu auras quelques secondes pour annuler.`
        : 'Elle sera effacée avec ses départs et sa page publique. Tu auras quelques secondes pour annuler.';
      delOpen(true);
    });
    $('#o-delcf-go').addEventListener('click', async () => {
      delOpen(false);
      const gone = race; const at = races.indexOf(gone);
      races = races.filter((r) => r.id !== gone.id); race = null; list = [];
      if (races.length) await loadRace((upcoming() || races[0]).id); else firstForm(false);
      const back = async (msg) => {
        if (races.some((r) => r.id === gone.id)) return;
        races.splice(Math.max(0, at), 0, gone);
        await loadRace(gone.id);
        if (msg) flash(msg, true);
      };
      UX.undo(`« ${gone.name} » supprimée.`, {
        delay: 6000,
        restore: () => back(),
        commit: async () => {
          try { await KC.deleteRace(gone.id); }
          catch (err) { await back(err.code === '42501' && app.data.role !== 'admin' ? 'Seul le responsable du club peut supprimer une épreuve.' : errMsg(err)); }
        },
      });
    });

    $('#o-todo-form').addEventListener('submit', (e) => {
      e.preventDefault(); const v = $('#o-todo-in').value.trim(); if (!v || race.todo.length >= 40) return;
      race.todo.push({ t: v.slice(0, 80), done: false }); $('#o-todo-in').value = ''; saveRace(); paintHome();
    });

    $('#o-paste-open').addEventListener('click', () => { show('#o-paste', true); $('#o-paste-txt').focus(); });
    $('#o-paste-cancel').addEventListener('click', () => { show('#o-paste', false); $('#o-paste-txt').value = ''; });
    $('#o-paste-go').addEventListener('click', async () => {
      const ok = await addParsed(parseLines($('#o-paste-txt').value), $('#o-paste-start').value);
      if (ok) { $('#o-paste-txt').value = ''; show('#o-paste', false); }
    });
    const defStart = () => (filter && filter !== SANS ? filter : baseStarts()[0].id);
    $('#o-csv').addEventListener('change', async () => {
      const f = $('#o-csv').files[0]; $('#o-csv').value = '';
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { flash('Fichier trop lourd (2 Mo maximum).', true); return; }
      await addParsed(parseLines(await f.text()), defStart());
    });
    $('#o-add-one').addEventListener('click', async () => {
      const name = prompt('Nom et prénom du coureur (ex. BERNARD Lucas) :'); if (!name || !name.trim()) return;
      const team = prompt('Club ou équipe (facultatif) :') || '';
      const nm = splitName(name.trim());
      await addParsed([{ ...nm, last_name: nm.last_name.slice(0, 80), first_name: nm.first_name.slice(0, 60), team: team.trim().slice(0, 120), licence: '', cat: '', bib: null }], defStart());
    });
    $('#o-move-go').addEventListener('click', async () => {
      const to = $('#o-move-to').value; const rows = list.filter((e) => e.start_id === SANS);
      rows.forEach((e) => { e.start_id = to; e.rank = null; });
      try { await KC.saveEntries(race.id, rows); filter = to; paintAll(); flash(`${rows.length} engagé${rows.length > 1 ? 's' : ''} rangé${rows.length > 1 ? 's' : ''} dans « ${startOf(to).label} ».`); }
      catch (err) { rows.forEach((e) => { e.start_id = SANS; }); paintAll(); flash(errMsg(err), true); }
    });
    $('#o-bibs').addEventListener('click', assignBibs);
    $('#o-sign').addEventListener('click', printSheets);
    $('#o-export').addEventListener('click', exportEntries);
    $('#o-res-export').addEventListener('click', exportResults);

    $('#o-order-go').addEventListener('click', rank);
    // Classement en fichier CSV (Excel, logiciel de chrono) : colonnes remises en tabulations, puis même lecture qu'un collage
    $('#o-res-csv').addEventListener('change', async () => {
      const f = $('#o-res-csv').files[0]; $('#o-res-csv').value = '';
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { $('#o-res-msg').textContent = 'Fichier trop lourd (2 Mo maximum).'; return; }
      const lines = (await f.text()).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
      const sep = lines.length ? sepOf(lines[Math.min(1, lines.length - 1)]) : null;
      let out = sep ? lines.map((l) => splitCSV(l, sep)) : null;
      if (out) {
        // En-têtes reconnus (Place, Nom, Prénom, Club) : une ligne « place NOM Prénom club » par coureur
        const h = out[0].map(norm); const at = (re) => h.findIndex((x) => re.test(x));
        const c = { pl: at(/^(place|pl|rang|clt|class|pos)/), nom: at(/^nom/), pre: at(/^prenom/), eq: at(/(club|equipe|team)/) };
        out = c.pl >= 0 && c.nom >= 0
          ? out.slice(1).map((r) => [r[c.pl], (c.pre >= 0 && c.pre !== c.nom ? `${(r[c.nom] || '').toUpperCase()} ${r[c.pre] || ''}` : r[c.nom] || '').trim(), c.eq >= 0 ? r[c.eq] || '' : ''].join('\t'))
          : out.map((r) => r.join('\t'));
      }
      $('#o-order').value = (out || lines).join('\n');
      rank();
    });
    $('#o-res-clear').addEventListener('click', clearRank);

    $('#o-pub').addEventListener('change', async () => {
      const on = $('#o-pub').checked;
      // Forfait terminé : on peut seulement mettre la page hors ligne
      if (ro) {
        if (on) { $('#o-pub').checked = false; return; }
        try { await KC.raceUnpublish(race.id); race.published = false; paintPage(); paintHome(); flash('La page de la course est hors ligne.'); }
        catch (err) { $('#o-pub').checked = true; flash(errMsg(err), true); }
        return;
      }
      const slug = race.slug || slugify($('#o-slug').value);
      if (on && slug.length < 3) { $('#o-pub').checked = false; $('#o-slug').focus(); flash('Choisis d’abord l’adresse de la page (3 lettres au moins).', true); return; }
      const old = { published: race.published, slug: race.slug };
      race.published = on; if (on && !race.slug) race.slug = slug;
      if (await saveRace(on ? 'La page de la course est en ligne.' : 'La page de la course est hors ligne.')) { paintPage(); paintHome(); }
      else { Object.assign(race, old); paintPage(); }
    });
    $('#o-show').addEventListener('change', async () => {
      race.show_entries = $('#o-show').checked;
      if (!(await saveRace(race.show_entries ? 'La liste des engagés est visible sur la page.' : 'La page ne montre plus que les résultats.'))) { race.show_entries = !race.show_entries; paintPage(); }
    });
    $('#o-slug').addEventListener('input', () => { $('#o-url').textContent = `${KC.base()}course.html?c=${slugify($('#o-slug').value)}`; });
    $('#o-slug-save').addEventListener('click', async () => {
      const v = slugify($('#o-slug').value);
      if (v.length < 3) { flash('L’adresse doit faire au moins 3 lettres.', true); return; }
      const old = race.slug; race.slug = v;
      if (await saveRace('Adresse enregistrée.')) { $('#o-slug').value = v; paintPage(); } else race.slug = old;
    });
    $('#o-copy').addEventListener('click', async () => {
      if (!race.slug) { flash('Enregistre d’abord l’adresse de la page.', true); $('#o-slug').focus(); return; }
      const url = `${KC.base()}course.html?c=${race.slug}`;
      // Sur téléphone : feuille de partage, avec le nom de la course dans le message
      // (WhatsApp et Facebook ne lisent pas le nom dans la page elle-même).
      const text = `${race.name}${race.race_date ? `, ${new Date(`${race.race_date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''} : horaires, engagés et résultats`;
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ title: race.name, text, url }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(`${text}\n${url}`); flash(race.published ? 'Lien copié, avec le nom de la course.' : 'Lien copié. Pense à mettre la page en ligne.'); } catch { flash(url); }
    });
  }

  return { open, _test: { parseLines, splitName } };
})();
