// KitClub — espace Organisateur (page « Mon épreuve » du tableau de bord)
// Épreuves, départs, engagés, dossards, émargement, résultats par départ, page publique.
// Les données sont dans Supabase (tables races et race_entries, voir supabase/maj-2026-12-12-organisateur.sql).

window.Orga = (() => {
  const $ = (s) => document.querySelector(s);
  const ALLOWED = ['organisateur', 'admin', 'testeur'];
  const TODO = ['Autorisation de la préfecture', 'Arbitres confirmés', 'Secouristes réservés', 'Signaleurs au complet',
    'Dossards attribués', 'Feuilles d’émargement imprimées', 'Résultats envoyés à la fédération'];
  const PUBS = [
    ['affiche', 'Affiche de la course', 'Dès que la date est fixée'],
    ['programme', 'Programme et horaires', 'Une semaine avant'],
    ['engages', 'Les engagés', 'Deux jours avant'],
    ['podium', 'Podiums', 'Juste après l’arrivée'],
    ['resultats', 'Résultats par catégorie', 'Le soir de la course'],
    ['partenaires', 'Merci aux partenaires', 'Le lendemain'],
  ];

  let app = null;          // { data, flash }
  let races = null;        // liste des épreuves du club (null = base pas prête)
  let race = null;         // épreuve affichée
  let list = [];           // engagés de l'épreuve
  let tab = 'home';
  let filter = '';         // départ affiché dans Engagés ('' = tous)
  let rstart = '';         // départ affiché dans Résultats
  let ready = false;

  const flash = (t, bad) => app.flash(t, bad);
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cap = (s) => (s || '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
  const uid = () => Math.random().toString(36).slice(2, 8);
  const slugify = (s) => norm(s).replace(/\s+/g, '-').slice(0, 60).replace(/-+$/, '');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const starts = () => (race && race.starts.length ? race.starts : [{ id: 'tous', label: 'Toutes catégories' }]);
  const startOf = (id) => starts().find((s) => s.id === id) || starts()[0];
  const fullName = (e) => [e.first_name, (e.last_name || '').toUpperCase()].filter(Boolean).join(' ');
  const errMsg = (err) => (err && err.code === '23505' ? 'Ce dossard est déjà pris dans cette épreuve.' : err && err.code === '42501' ? 'Ton forfait ne permet pas de modifier cette épreuve.' : 'Enregistrement impossible. Vérifie ta connexion et réessaie.');
  const show = (id, on) => { $(id).hidden = !on; };

  /* ---------- Ouverture de la page ---------- */
  async function open(a) {
    app = a;
    if (!ready) { bind(); ready = true; }
    const allowed = ALLOWED.includes(app.data.plan);
    if (races === null) {
      try { races = await KC.races(); } catch (err) { console.error(err); flash('Impossible de charger tes épreuves.', true); return; }
    }
    if (races === null || !allowed) {
      show('#o-on', false); show('#o-first', false); show('#o-pick', false); show('#o-off', true);
      $('#o-off-txt').textContent = races === null && allowed
        ? 'L’espace Organisateur arrive très bientôt sur ton compte.'
        : 'Avec le forfait Organisateur : engagés rangés par départ, dossards en un clic, feuilles d’émargement, résultats par catégorie, page publique de la course et visuels prêts à publier.';
      $('#o-off-cta').hidden = races === null && allowed;
      return;
    }
    show('#o-off', false);
    if (!races.length) { firstForm(false); return; }
    if (!race) {
      const last = localStorage.getItem('kc-race');
      race = races.find((r) => r.id === last) || upcoming() || races[0];
    }
    await loadRace(race.id);
  }
  // L'épreuve à venir la plus proche
  function upcoming() {
    const today = new Date().toISOString().slice(0, 10);
    return races.filter((r) => r.race_date && r.race_date >= today).sort((x, y) => x.race_date.localeCompare(y.race_date))[0];
  }
  function firstForm(withCancel) {
    show('#o-on', false); show('#o-first', true); show('#o-pick', !!races.length);
    $('#o-first-title').textContent = races.length ? 'Nouvelle épreuve' : 'Crée ta première épreuve';
    $('#o-first-cancel').hidden = !withCancel;
    $('#o-title').textContent = 'Mon épreuve';
    $('#o-f-name').focus();
  }
  async function loadRace(id) {
    race = races.find((r) => r.id === id);
    localStorage.setItem('kc-race', id);
    try { list = await KC.entries(id); } catch (err) { console.error(err); list = []; flash('Impossible de charger les engagés.', true); }
    filter = ''; rstart = starts()[0].id;
    show('#o-first', false); show('#o-on', true); show('#o-pick', true);
    paintPick(); paintAll();
  }

  /* ---------- Affichage ---------- */
  function paintPick() {
    const sel = $('#o-race'); sel.innerHTML = '';
    races.forEach((r) => { const o = el('option', '', `${r.name}${r.race_date ? ` · ${new Date(`${r.race_date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`); o.value = r.id; sel.append(o); });
    sel.value = race.id;
  }
  function paintAll() {
    $('#o-title').textContent = race.name;
    $('#o-sub').textContent = [race.race_date && new Date(`${race.race_date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), race.place, race.starts.length && `${race.starts.length} départ${race.starts.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'Complète les infos de l’épreuve.';
    $('#o-n').textContent = list.length || '';
    paintHome(); paintInfos(); paintEntries(); paintResults(); paintPage();
  }
  function setTab(t) {
    tab = t;
    document.querySelectorAll('#o-on .tab').forEach((b) => { const on = b.dataset.otab === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
    document.querySelectorAll('#o-on .o-pane').forEach((p) => { p.hidden = p.dataset.pane !== t; });
  }

  function paintHome() {
    const d = race.race_date ? Math.round((new Date(`${race.race_date}T12:00`) - new Date(new Date().toDateString() + ' 12:00')) / 864e5) : null;
    $('#o-days').textContent = d === null ? '–' : d > 0 ? `J-${d}` : d === 0 ? 'Aujourd’hui' : 'Terminée';
    $('#o-when').textContent = race.race_date ? new Date(`${race.race_date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Date à choisir';
    $('#o-count').textContent = list.length;
    const cats = $('#o-cats'); cats.innerHTML = '';
    const max = Math.max(1, ...starts().map((s) => list.filter((e) => e.start_id === s.id).length));
    starts().forEach((s) => {
      const n = list.filter((e) => e.start_id === s.id).length;
      const li = el('li'); li.append(el('span', 'o-cats__l', s.label));
      const b = el('span', 'o-cats__b'); const i = el('i'); i.style.width = `${(n / max) * 100}%`; b.append(i);
      li.append(b, el('b', '', n)); cats.append(li);
    });
    const ranked = starts().filter((s) => list.some((e) => e.start_id === s.id && e.rank)).length;
    $('#o-resn').textContent = `${ranked}/${starts().length}`;
    $('#o-pubstate').textContent = race.published ? 'En ligne' : 'Hors ligne';
    $('#o-pubstate').classList.toggle('is-on', !!race.published);
    // Publications : un modèle par moment de la course
    const pubs = $('#o-pubs'); pubs.innerHTML = '';
    PUBS.forEach(([tpl, nom, quand]) => {
      const li = el('li'); const box = el('div'); box.append(el('b', '', nom), el('span', '', quand));
      const a = el('a', 'pill pill--sm pill--line', 'Créer'); a.href = `editeur.html?type=${tpl}`;
      li.append(box, a); pubs.append(li);
    });
    // À faire
    const ul = $('#o-todo'); ul.innerHTML = '';
    race.todo.forEach((t, i) => {
      const li = el('li'); const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!t.done;
      cb.addEventListener('change', () => { t.done = cb.checked; saveRace(); paintTodoN(); });
      lab.append(cb, el('span', '', t.t));
      const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer « ${t.t} »`); x.innerHTML = '<svg><use href="#i-x"/></svg>';
      x.addEventListener('click', () => { race.todo.splice(i, 1); saveRace(); paintHome(); });
      li.append(lab, x); ul.append(li);
    });
    paintTodoN();
  }
  const paintTodoN = () => { $('#o-todo-n').textContent = race.todo.length ? `${race.todo.filter((t) => t.done).length} sur ${race.todo.length}` : 'Rien pour l’instant.'; };

  function paintInfos() {
    $('#o-name').value = race.name || ''; $('#o-date').value = race.race_date || ''; $('#o-place').value = race.place || '';
    $('#o-fed').value = race.federation || ''; $('#o-circuit').value = race.circuit || ''; $('#o-info').value = race.info || '';
    paintStarts();
  }
  function paintStarts() {
    const ul = $('#o-starts'); ul.innerHTML = '';
    race.starts.forEach((s, i) => {
      const li = el('li');
      const f = (key, label, ph, w) => {
        const box = el('div', `field${w ? ` ${w}` : ''}`); const inp = el('input'); inp.value = s[key] || ''; inp.placeholder = ' '; inp.maxLength = 60;
        inp.id = `o-s-${key}-${s.id}`; if (key === 'time') inp.type = 'time';
        inp.addEventListener('input', () => { s[key] = inp.value.trim(); });
        const lab = el('label', '', label); lab.htmlFor = inp.id; box.append(inp, lab); return box;
      };
      const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer le départ ${s.label || i + 1}`); x.innerHTML = '<svg><use href="#i-x"/></svg>';
      x.addEventListener('click', () => {
        if (list.some((e) => e.start_id === s.id)) { flash('Ce départ a des engagés : déplace-les ou supprime-les d’abord.', true); return; }
        race.starts.splice(i, 1); paintStarts();
      });
      li.append(f('label', 'Catégories (ex. Open 3)', '', 'o-s-l'), f('time', 'Heure', ''), f('laps', 'Distance (ex. 12 tours)', ''), x);
      ul.append(li);
    });
    if (!race.starts.length) ul.append(el('li', 'o-none', 'Aucun départ : tous les engagés seront dans « Toutes catégories ».'));
  }

  function chips(box, cur, withAll, onPick) {
    box.innerHTML = '';
    const opts = (withAll ? [{ id: '', label: 'Tous' }] : []).concat(starts());
    opts.forEach((s) => {
      const n = s.id ? list.filter((e) => e.start_id === s.id).length : list.length;
      const b = el('button', `o-chip${s.id === cur ? ' is-on' : ''}`); b.type = 'button';
      b.append(el('span', '', s.label || 'Départ'), el('small', '', n));
      b.setAttribute('aria-pressed', String(s.id === cur));
      b.addEventListener('click', () => onPick(s.id));
      box.append(b);
    });
  }
  function paintEntries() {
    chips($('#o-filter'), filter, true, (id) => { filter = id; paintEntries(); });
    const sel = $('#o-paste-start'); sel.innerHTML = '';
    starts().forEach((s) => { const o = el('option', '', s.label); o.value = s.id; sel.append(o); });
    if (filter) sel.value = filter;
    const rows = list.filter((e) => !filter || e.start_id === filter)
      .sort((a, b) => (a.bib || 1e6) - (b.bib || 1e6) || a.last_name.localeCompare(b.last_name, 'fr'));
    const tb = $('#o-entries'); tb.innerHTML = '';
    rows.forEach((e) => {
      const tr = el('tr');
      const bib = el('input', 'o-bib'); bib.type = 'number'; bib.min = 1; bib.max = 9999; bib.value = e.bib || ''; bib.setAttribute('aria-label', `Dossard de ${fullName(e)}`);
      bib.addEventListener('change', async () => {
        const v = bib.value ? +bib.value : null; const old = e.bib; e.bib = v;
        try { await KC.saveEntries(race.id, [e]); flash('Dossard enregistré.'); } catch (err) { e.bib = old; bib.value = old || ''; flash(errMsg(err), true); }
      });
      const td1 = el('td'); td1.append(bib);
      const td2 = el('td'); td2.append(el('b', '', fullName(e))); if (!filter) td2.append(el('small', 'o-sub', startOf(e.start_id).label));
      const paid = el('input'); paid.type = 'checkbox'; paid.checked = e.paid; paid.setAttribute('aria-label', `Engagement payé par ${fullName(e)}`);
      paid.addEventListener('change', async () => { e.paid = paid.checked; try { await KC.saveEntries(race.id, [e]); } catch (err) { flash(errMsg(err), true); } });
      const tdp = el('td'); tdp.append(paid);
      const x = el('button', 'icon-btn icon-btn--soft'); x.type = 'button'; x.setAttribute('aria-label', `Retirer ${fullName(e)}`); x.innerHTML = '<svg><use href="#i-trash"/></svg>';
      x.addEventListener('click', async () => {
        try { await KC.deleteEntries([e.id]); list = list.filter((y) => y !== e); paintAll(); flash(`${fullName(e)} retiré.`); } catch (err) { flash(errMsg(err), true); }
      });
      const tdx = el('td', 'o-act'); tdx.append(x);
      tr.append(td1, td2, el('td', 'o-muted', e.team), el('td', 'o-muted', e.licence), tdp, tdx);
      tb.append(tr);
    });
    show('#o-entries-none', !rows.length);
    $('#o-bibs').disabled = !list.length; $('#o-sign').disabled = !list.length;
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
    $('#o-res-clear').hidden = !ranked.length;
  }

  function paintPage() {
    $('#o-pub').checked = !!race.published;
    $('#o-slug').value = race.slug || slugify(`${race.name} ${(race.race_date || '').slice(0, 4)}`);
    const url = `${KC.base()}course.html?c=${$('#o-slug').value}`;
    $('#o-url').textContent = url;
    $('#o-open').href = url;
    $('#o-open').hidden = !race.published || !race.slug;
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
  // Une ligne : « 201 BERNARD Lucas VC Lyon-Vaulx », ou colonnes séparées par tabulation / point-virgule (copie d'Excel, CSV)
  function parseLines(text) {
    const lines = (text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    let cols = null; // en-têtes repérés (CSV ou copie d'un tableau)
    for (const line of lines) {
      const sep = line.includes('\t') ? '\t' : (line.split(';').length > 2 ? ';' : (line.split(',').length > 3 ? ',' : null));
      if (sep) {
        const cells = line.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
        const n = cells.map(norm);
        if (!cols && n.some((c) => /^(nom|name)$/.test(c) || /prenom|dossard|licence/.test(c))) {
          cols = {
            bib: n.findIndex((c) => /dossard|bib|^n ?$|^no$|numero/.test(c)),
            last: n.findIndex((c) => /^nom$|^name$|nom de famille|last/.test(c)),
            first: n.findIndex((c) => /prenom|first/.test(c)),
            team: n.findIndex((c) => /club|equipe|team|structure/.test(c)),
            lic: n.findIndex((c) => /licence|license|uci id|^id$/.test(c)),
            cat: n.findIndex((c) => /categ|^cat$|depart|classe/.test(c)),
          };
          continue;
        }
        if (cols && cols.last >= 0) {
          const g = (k) => (cols[k] >= 0 ? cells[cols[k]] || '' : '');
          if (!g('last')) continue;
          out.push({ bib: parseInt(g('bib'), 10) || null, last_name: g('last'), first_name: g('first'), team: g('team'), licence: g('lic'), cat: g('cat') });
          continue;
        }
        // Colonnes sans en-tête : numéro, nom (prénom), club, licence en chiffres
        const bibCell = cells.find((c) => /^\d{1,4}$/.test(c));
        const licCell = cells.find((c) => /^\d{6,12}$/.test(c.replace(/\s/g, '')));
        const rest = cells.filter((c) => c !== bibCell && c !== licCell && c);
        if (!rest.length) continue;
        const nm = splitName(rest[0]);
        out.push({ bib: bibCell ? +bibCell : null, ...nm, team: rest.slice(1).join(' '), licence: licCell || '', cat: '' });
        continue;
      }
      // Texte libre
      if (/^(dossard|nom|n°|no\b|bib)/i.test(line) && /nom|name/i.test(line)) continue; // ligne d'en-tête
      const m = line.match(/^(\d{1,4})\s*[.)\-–:]?\s+(.+)$/);
      const bib = m ? +m[1] : null;
      let body = m ? m[2] : line;
      const lic = body.match(/\b(\d[\d ]{5,13}\d)\b/);
      const licence = lic ? lic[1].replace(/\s/g, '') : '';
      if (lic) body = body.replace(lic[0], ' ').replace(/\s+/g, ' ').trim();
      const parts = body.split(/\s+[-–|]\s+|\s{2,}|\s*\(\s*|\s*\)\s*/).filter(Boolean);
      let name = parts[0]; let team = parts.slice(1).join(' ');
      if (!team) { // « BERNARD Lucas VC Lyon-Vaulx » : le nom en capitales, puis le prénom, puis le club
        const w = body.split(/\s+/);
        let i = 0; while (i < w.length && /^[A-ZÀ-Þ'’-]{2,}$/.test(w[i])) i++;
        if (i > 0 && i < w.length) { const j = i + 1; name = w.slice(0, j).join(' '); team = w.slice(j).join(' '); }
      }
      out.push({ bib, ...splitName(name), team, licence, cat: '' });
    }
    return out.filter((e) => e.last_name);
  }
  // « BERNARD Lucas » ou « Lucas Bernard »
  function splitName(raw) {
    const w = (raw || '').trim().split(/\s+/).filter(Boolean);
    if (w.length < 2) return { first_name: '', last_name: cap(w[0] || '') };
    const up = w.filter((x) => /^[A-ZÀ-Þ'’-]{2,}$/.test(x));
    if (up.length && up.length < w.length) return { last_name: cap(up.join(' ')), first_name: cap(w.filter((x) => !up.includes(x)).join(' ')) };
    return { first_name: cap(w[0]), last_name: cap(w.slice(1).join(' ')) };
  }
  // Le départ correspondant à une catégorie lue dans le fichier
  function startForCat(cat, fallback) {
    const c = norm(cat); if (!c) return fallback;
    const s = starts().find((x) => norm(x.label) && (norm(x.label).includes(c) || c.includes(norm(x.label))));
    return s ? s.id : fallback;
  }
  async function addParsed(rows, startId) {
    if (!rows.length) { flash('Aucun coureur reconnu. Une ligne par coureur : dossard, nom, prénom, club.', true); return false; }
    const used = new Set(list.map((e) => e.bib).filter(Boolean));
    const seen = new Set(list.map((e) => `${norm(e.last_name)}|${norm(e.first_name)}`));
    let dup = 0;
    const news = [];
    rows.forEach((r) => {
      const k = `${norm(r.last_name)}|${norm(r.first_name)}`;
      if (seen.has(k)) { dup++; return; }
      seen.add(k);
      const bib = r.bib && !used.has(r.bib) ? r.bib : null; if (bib) used.add(bib);
      news.push({ start_id: startForCat(r.cat, startId), bib, first_name: r.first_name, last_name: r.last_name, team: r.team, licence: r.licence });
    });
    if (!news.length) { flash('Ces coureurs sont déjà dans la liste.', true); return false; }
    try {
      const saved = await KC.saveEntries(race.id, news);
      list.push(...saved); paintAll();
      flash(`${saved.length} engagé${saved.length > 1 ? 's' : ''} ajouté${saved.length > 1 ? 's' : ''}${dup ? `, ${dup} déjà dans la liste` : ''}.`);
      return true;
    } catch (err) { console.error(err); flash(errMsg(err), true); return false; }
  }

  /* ---------- Dossards et émargement ---------- */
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
        e.bib = next; used.add(next); next++;
      });
    });
    try { await KC.saveEntries(race.id, todo); paintAll(); flash(`${todo.length} dossards attribués.`); markTodo('Dossards attribués'); }
    catch (err) { console.error(err); flash(errMsg(err), true); }
  }
  function markTodo(t) { const x = race.todo.find((y) => y.t === t); if (x && !x.done) { x.done = true; saveRace(); paintHome(); } }

  function printSheets() {
    const box = document.getElementById('o-print') || document.body.appendChild(el('div', 'o-print'));
    box.id = 'o-print'; box.innerHTML = '';
    const chosen = filter ? [startOf(filter)] : starts();
    chosen.forEach((s) => {
      const rows = list.filter((e) => e.start_id === s.id).sort((a, b) => (a.bib || 1e6) - (b.bib || 1e6) || a.last_name.localeCompare(b.last_name, 'fr'));
      if (!rows.length) return;
      const sec = el('section', 'o-print__page');
      sec.append(el('h1', '', `${race.name} · ${s.label}`), el('p', '', ['Feuille d’émargement', race.race_date && new Date(`${race.race_date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), s.time && `départ ${s.time.replace(':', ' h ')}`, `${rows.length} engagés`].filter(Boolean).join(' · ')));
      const t = el('table'); const h = el('tr'); ['Dossard', 'Nom', 'Prénom', 'Équipe', 'Licence', 'Signature'].forEach((c) => h.append(el('th', '', c))); t.append(h);
      rows.forEach((e) => { const tr = el('tr'); [e.bib || '', (e.last_name || '').toUpperCase(), e.first_name, e.team, e.licence, ''].forEach((c) => tr.append(el('td', '', c))); t.append(tr); });
      sec.append(t); box.append(sec);
    });
    document.body.classList.add('is-printing');
    window.print();
    setTimeout(() => document.body.classList.remove('is-printing'), 500);
    markTodo('Feuilles d’émargement imprimées');
  }

  /* ---------- Résultats ---------- */
  async function rank() {
    const txt = $('#o-order').value.trim();
    const msg = $('#o-res-msg');
    if (!txt) { msg.textContent = 'Tape les dossards dans l’ordre d’arrivée, ou colle le classement.'; return; }
    const inStart = list.filter((e) => e.start_id === rstart);
    const changed = []; const unknown = []; const added = [];
    inStart.forEach((e) => { if (e.rank) { e.rank = null; changed.push(e); } });
    if (/^[\d\s,;.\-]+$/.test(txt)) {
      // Dossards dans l'ordre d'arrivée
      const bibs = txt.split(/[\s,;.\-]+/).filter(Boolean).map(Number);
      const seen = new Set();
      let pos = 0;
      bibs.forEach((b) => {
        if (seen.has(b)) return; seen.add(b);
        const e = inStart.find((x) => x.bib === b);
        if (!e) { unknown.push(b); return; }
        e.rank = ++pos; if (!changed.includes(e)) changed.push(e);
      });
    } else {
      // Classement collé (site de résultats, PDF, fédération)
      const rows = (window.PCT ? PCT.parseRanking(txt) : []).filter((r) => r.group === 0);
      rows.forEach((r) => {
        const e = inStart.find((x) => norm(x.last_name) === norm(r.last) && (!r.first || !x.first_name || norm(x.first_name) === norm(r.first)));
        if (e) { e.rank = r.rank; if (!changed.includes(e)) changed.push(e); }
        else added.push({ start_id: rstart, first_name: r.first || '', last_name: r.last || '?', team: r.team || '', rank: r.rank });
      });
      if (!rows.length) { msg.textContent = 'Classement non reconnu. Une ligne par coureur, en commençant par la place.'; return; }
    }
    try {
      if (changed.length) await KC.saveEntries(race.id, changed);
      if (added.length) list.push(...await KC.saveEntries(race.id, added));
      paintAll();
      const n = list.filter((e) => e.start_id === rstart && e.rank).length;
      msg.textContent = `${n} coureur${n > 1 ? 's' : ''} classé${n > 1 ? 's' : ''}.${unknown.length ? ` Dossards inconnus dans ce départ : ${unknown.join(', ')}.` : ''}${added.length ? ` ${added.length} coureur${added.length > 1 ? 's' : ''} non engagé${added.length > 1 ? 's' : ''} ajouté${added.length > 1 ? 's' : ''}.` : ''}`;
      msg.className = `form-note${unknown.length ? '' : ' is-ok'}`;
      if (race.published) flash('Classement en ligne sur la page de la course.');
    } catch (err) { console.error(err); flash(errMsg(err), true); }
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
      if (race.starts.length >= 20) return;
      race.starts.push({ id: uid(), label: '', time: '', laps: '' }); paintStarts();
      const ins = $('#o-starts').querySelectorAll('input'); if (ins.length >= 3) ins[ins.length - 3].focus();
    });
    $('#o-infos').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#o-name').value.trim();
      if (!name) { $('#o-name').focus(); flash('Écris le nom de l’épreuve.', true); return; }
      // Les engagés d'un départ sans nom restent rattachés : on lui donne un nom par défaut
      race.starts.forEach((s, i) => { if (!s.label) s.label = `Départ ${i + 1}`; });
      if (!race.starts.length && list.length) race.starts.push({ id: 'tous', label: 'Toutes catégories', time: '', laps: '' });
      Object.assign(race, { name, race_date: $('#o-date').value || null, place: $('#o-place').value.trim(), federation: $('#o-fed').value,
        circuit: $('#o-circuit').value.trim(), info: $('#o-info').value.trim() });
      if (await saveRace('Épreuve enregistrée.')) { paintPick(); paintAll(); }
    });
    $('#o-delete').addEventListener('click', async () => {
      if (!confirm(`Supprimer « ${race.name} » avec ses ${list.length} engagés et ses résultats ? C’est définitif.`)) return;
      try {
        await KC.deleteRace(race.id); races = races.filter((r) => r.id !== race.id); race = null; list = [];
        flash('Épreuve supprimée.');
        if (races.length) await loadRace((upcoming() || races[0]).id); else firstForm(false);
      } catch (err) { flash(errMsg(err), true); }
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
    $('#o-csv').addEventListener('change', async () => {
      const f = $('#o-csv').files[0]; $('#o-csv').value = '';
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { flash('Fichier trop lourd (2 Mo maximum).', true); return; }
      await addParsed(parseLines(await f.text()), filter || starts()[0].id);
    });
    $('#o-add-one').addEventListener('click', async () => {
      const name = prompt('Nom et prénom du coureur (ex. BERNARD Lucas) :'); if (!name || !name.trim()) return;
      const team = prompt('Club ou équipe (facultatif) :') || '';
      await addParsed([{ ...splitName(name.trim()), team: team.trim(), licence: '', cat: '' }], filter || starts()[0].id);
    });
    $('#o-bibs').addEventListener('click', assignBibs);
    $('#o-sign').addEventListener('click', printSheets);

    $('#o-order-go').addEventListener('click', rank);
    $('#o-res-clear').addEventListener('click', clearRank);

    $('#o-pub').addEventListener('change', async () => {
      race.published = $('#o-pub').checked;
      if (race.published && !race.slug) race.slug = $('#o-slug').value || slugify(race.name);
      if (await saveRace(race.published ? 'La page de la course est en ligne.' : 'La page de la course est hors ligne.')) { paintPage(); paintHome(); }
      else { race.published = !race.published; paintPage(); }
    });
    $('#o-slug').addEventListener('input', () => { const v = slugify($('#o-slug').value); $('#o-url').textContent = `${KC.base()}course.html?c=${v}`; });
    $('#o-slug-save').addEventListener('click', async () => {
      const v = slugify($('#o-slug').value);
      if (v.length < 3) { flash('L’adresse doit faire au moins 3 lettres.', true); return; }
      const old = race.slug; race.slug = v;
      if (await saveRace('Adresse enregistrée.')) paintPage(); else race.slug = old;
    });
    $('#o-copy').addEventListener('click', async () => {
      const url = `${KC.base()}course.html?c=${race.slug || slugify($('#o-slug').value)}`;
      try { await navigator.clipboard.writeText(url); flash(race.published ? 'Lien copié.' : 'Lien copié. Pense à mettre la page en ligne.'); } catch { flash(url); }
    });
  }

  return { open };
})();
