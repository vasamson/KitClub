// KitClub — page publique d'une course (course.html?c=adresse)
// Lit l'épreuve publiée via la fonction public_race (sans les numéros de licence).

(() => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const slug = (new URLSearchParams(location.search).get('c') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
  const FED = { ffc: 'FFC', ufolep: 'UFOLEP', ffvelo: 'FFVélo', fsgt: 'FSGT' };
  let race = null;
  let tab = 'res';
  let start = '';
  let timer = null;

  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);
  const name = (e) => [e.first, (e.last || '').toUpperCase()].filter(Boolean).join(' ');
  const startsOf = () => (race.starts && race.starts.length ? race.starts : [{ id: 'tous', label: 'Toutes catégories' }]);
  const isToday = () => race.date === new Date().toISOString().slice(0, 10);

  async function load(first) {
    let r = null;
    try { r = slug.length >= 3 ? await KC.publicRace(slug) : null; } catch (err) { console.error(err); if (!first) return; }
    $('#cr').setAttribute('aria-busy', 'false');
    $('#cr-load').hidden = true;
    if (!r) { $('#cr-none').hidden = false; $('#cr-page').hidden = true; return; }
    race = r;
    paint(first);
    // Le jour de la course : la page se met à jour toute seule
    clearTimeout(timer);
    if (isToday()) timer = setTimeout(() => load(false), 60000);
  }

  function paint(first) {
    $('#cr-page').hidden = false;
    document.title = `${race.name} — résultats et engagés`;
    const c1 = hex(race.club.c1) || '#1d1d1f'; const c2 = hex(race.club.c2) || '#f2c200';
    document.documentElement.style.setProperty('--c1', c1); document.documentElement.style.setProperty('--c2', c2);
    $('#cr-club').textContent = race.club.name ? `${race.club.name} présente` : '';
    $('#cr-title').textContent = race.name;
    const meta = $('#cr-meta'); meta.innerHTML = '';
    [race.date && new Date(`${race.date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      race.place, race.circuit, FED[race.federation]].filter(Boolean).forEach((t) => meta.append(el('li', '', t)));

    const ul = $('#cr-starts'); ul.innerHTML = '';
    (race.starts || []).forEach((s) => {
      const li = el('li'); const box = el('div'); box.append(el('b', '', s.label), el('span', '', s.laps || ''));
      li.append(box, el('strong', '', s.time ? s.time.replace(':', ' h ') : '')); ul.append(li);
    });
    $('#cr-starts-sec').hidden = !(race.starts || []).length && !race.info;
    $('#cr-info').hidden = !race.info; $('#cr-info').textContent = race.info || '';

    const sp = race.club.sponsors || [];
    $('#cr-sp-sec').hidden = !sp.length;
    $('#cr-sp').replaceChildren(...sp.map((n) => el('li', '', n)));

    const hasRes = race.entries.some((e) => e.rank);
    if (first) {
      tab = hasRes ? 'res' : 'eng';
      const firstRanked = startsOf().find((s) => race.entries.some((e) => e.s === s.id && e.rank));
      start = (firstRanked || startsOf()[0]).id;
    }
    $('#cr-live').hidden = !(isToday() && hasRes);
    $('#cr-updated').textContent = race.updated ? `Mis à jour le ${new Date(race.updated).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : '';
    paintList();
  }

  function paintList() {
    document.querySelectorAll('.cr-tab').forEach((b) => { const on = b.dataset.crtab === tab; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
    const chips = $('#cr-chips'); chips.innerHTML = '';
    startsOf().forEach((s) => {
      const n = race.entries.filter((e) => e.s === s.id && (tab === 'eng' || e.rank)).length;
      const b = el('button', `cr-chip${s.id === start ? ' is-on' : ''}`); b.type = 'button';
      b.append(el('span', '', s.label), el('small', '', n)); b.setAttribute('aria-pressed', String(s.id === start));
      b.addEventListener('click', () => { start = s.id; paintList(); });
      chips.append(b);
    });
    chips.hidden = startsOf().length < 2;
    const rows = race.entries.filter((e) => e.s === start && (tab === 'eng' || e.rank))
      .sort(tab === 'res' ? (a, b) => a.rank - b.rank : (a, b) => (a.bib || 1e6) - (b.bib || 1e6) || (a.last || '').localeCompare(b.last || '', 'fr'));
    const ol = $('#cr-list'); ol.innerHTML = ''; ol.classList.toggle('is-eng', tab === 'eng');
    rows.forEach((e) => {
      const li = el('li');
      const pos = tab === 'res' ? e.rank : (e.bib || '');
      li.append(el('span', `cr-pos${tab === 'res' && e.rank <= 3 ? ` cr-pos--${e.rank}` : ''}`, pos));
      const box = el('div'); box.append(el('b', '', name(e)), el('span', '', e.team || ''));
      li.append(box); ol.append(li);
    });
    const empty = $('#cr-empty');
    empty.hidden = !!rows.length;
    empty.textContent = tab === 'res' ? 'Pas encore de résultats pour ce départ.' : 'La liste des engagés n’est pas encore publiée.';
  }

  document.querySelectorAll('.cr-tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.crtab; paintList(); }));
  load(true);
})();
