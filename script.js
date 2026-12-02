// KitClub — page d'accueil
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Apparition douce des blocs au défilement
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('section:not(.hero) .headline, section:not(.hero) .display, .lede, .stats, .try, .tile, .kinds, .compare, .plan, .plan-orga, .road li, .faq')
    .forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}

// 2. Texte qui s'allume mot par mot au défilement
const story = document.getElementById('story');
if (story) {
  story.innerHTML = story.innerHTML.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
  const words = story.querySelectorAll('.w');
  const light = () => {
    const r = story.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.45)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < n));
  };
  if (reduce) words.forEach((w) => w.classList.add('on'));
  else { addEventListener('scroll', light, { passive: true }); light(); }
}

// 3. Menu mobile
const nav = document.querySelector('.gnav');
const burger = document.getElementById('burger');
const closeMenu = () => { nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Ouvrir le menu'); };
burger.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
});
document.querySelectorAll('#menu a').forEach((a) => a.addEventListener('click', closeMenu));

// 4. Fine bordure sous l'en-tête dès qu'on fait défiler
const paintNav = () => nav.classList.toggle('is-scrolled', scrollY > 4);
addEventListener('scroll', paintNav, { passive: true });
paintNav();

// 5. Vitrine du haut de page : visuels d'un club fictif, dessinés par templates.js
if (typeof PCT !== 'undefined') {
  const KIT = {
    club: 'VC Exemple', c1: '#2f55d4', c2: '#0f1b3d', logo: '', watermark: false,
    sponsors: ['Boulangerie Martin', 'Garage du Centre', 'Mairie'], partnerLogos: [],
    riders: [{ first: 'Léo', last: 'Martin', cat: 'Élite' }, { first: 'Hugo', last: 'Petit', cat: 'Open 1' }, { first: 'Noé', last: 'Durand', cat: 'Junior' }, { first: 'Tom', last: 'Leroy', cat: 'Open 2' }],
  };
  const RANKING = '1  MARTIN Léo  VC Exemple\n2  BERNARD Tom  AC Voisin\n3  PETIT Hugo  VC Exemple\n4  ROUX Adam  UC Région\n5  DURAND Noé  VC Exemple';
  const DEMOS = {
    podium: { tpl: 'podium', text: { course: 'GP de la Ville · Élite' } },
    podium2: { tpl: 'victoire', text: { titre: 'Victoire !', coureur: 'Tom Leroy', course: 'Ronde de printemps · Open 2' } },
    resultats: { tpl: 'resultats', text: { titre: 'Nos résultats', course: 'GP de la Ville · Élite' } },
    engages: { tpl: 'engages', selected: ['Léo|Martin', 'Hugo|Petit', 'Noé|Durand', 'Tom|Leroy'] },
    annonce: { tpl: 'affiche', text: { haut: 'Prix du Club', texte: 'Les 9 et\n10 mai\n2027', bas: 'Départ 14h · Place de la Mairie' } },
    recrutement: { tpl: 'merci', text: { titre: 'Rejoins le club', sous: 'Saison 2027 · Toutes catégories' } },
    partenaires: { tpl: 'partenaires' },
    bilan: { tpl: 'chiffre', text: { haut: 'Cette saison', nombre: '31', bas: 'Podiums' } },
  };
  // Chaque visuel n'est dessiné qu'une fois par taille, puis recopié partout où il apparaît
  const cache = new Map();
  const drawn = (key, scale) => {
    const id = `${key}@${scale}`;
    if (!cache.has(id)) {
      const d = DEMOS[key] || DEMOS.podium;
      const c = document.createElement('canvas');
      cache.set(id, PCT.render(c, { format: 'post', photos: [], style: {}, paste: RANKING, selected: [], ...d, text: { ...PCT.defaults(d.tpl), ...(d.text || {}) } }, KIT, scale).then(() => c));
    }
    return cache.get(id);
  };
  const paint = (cv) => {
    drawn(cv.dataset.demo, cv.closest('.ig__grid, .lp__tpls') ? 0.2 : 0.45).then((src) => {
      cv.width = src.width; cv.height = src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
    }).catch(() => {});
  };
  // Haut de page : tout de suite ; plus bas : à l'approche du défilement
  const later = [];
  document.querySelectorAll('canvas[data-demo]').forEach((cv) => (cv.closest('.hero') ? paint(cv) : later.push(cv)));
  if ('IntersectionObserver' in window) {
    const lazy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { paint(e.target); lazy.unobserve(e.target); }
    }), { rootMargin: '600px 0px' });
    later.forEach((cv) => lazy.observe(cv));
  } else later.forEach(paint);
  // 6. Essai en direct : le visiteur colle un classement et voit son visuel se dessiner
  const tryForm = document.getElementById('try-form');
  if (tryForm) {
    const $ = (id) => document.getElementById(id);
    const clubIn = $('try-club'); const pasteIn = $('try-paste'); const found = $('try-found'); const canvas = $('try-canvas');
    const sample = (club) => `1  MARTIN Léo  ${club}\n2  BERNARD Tom  AC Voisin\n3  PETIT Hugo  ${club}\n4  ROUX Adam  UC Région\n5  DURAND Noé  ${club}\n6  LEROY Jules  VS Vallée`;
    const st = { club: clubIn.value, c1: '#2f55d4', c2: '#0f1b3d', tpl: 'podium', format: 'post', edited: false };
    pasteIn.value = sample(st.club);

    // Groupes de boutons à choix unique (couleurs, visuel, format)
    const radios = (id, pick) => {
      const box = $(id);
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        pick(b.dataset); draw();
      });
      // Flèches du clavier, comme un vrai groupe radio
      box.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
        const all = [...box.querySelectorAll('button')]; const i = all.indexOf(document.activeElement);
        const n = all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
        n.focus(); n.click(); e.preventDefault();
      });
    };
    radios('try-colors', (d) => { st.c1 = d.c1; st.c2 = d.c2; });
    radios('try-tpl', (d) => { st.tpl = d.tpl; });
    radios('try-format', (d) => { st.format = d.format; });

    clubIn.addEventListener('input', () => {
      const name = clubIn.value.trim() || 'Mon club';
      // Tant que le visiteur n'a pas touché au classement, l'exemple suit le nom du club
      if (!st.edited) pasteIn.value = sample(name);
      st.club = name; draw();
    });
    pasteIn.addEventListener('input', () => { st.edited = true; draw(); });

    let queued = false; let started = false;
    function draw() {
      if (!started || queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const club = { club: st.club, c1: st.c1, c2: st.c2, logo: '', watermark: false, sponsors: [], partnerLogos: [], riders: [] };
        const view = { tpl: st.tpl, format: st.format, photos: [], style: {}, paste: pasteIn.value, selected: [], text: { ...PCT.defaults(st.tpl), course: 'GP de la Ville · Élite' } };
        PCT.render(canvas, view, club, st.format === 'facebook' ? 0.6 : 0.5).catch(() => {});
        const mine = PCT.parseRanking(pasteIn.value, [], st.club).filter((e) => e.club);
        found.innerHTML = '';
        if (mine.length) {
          found.append(`${mine.length} coureur${mine.length > 1 ? 's' : ''} du club repéré${mine.length > 1 ? 's' : ''} : `);
          mine.slice(0, 4).forEach((e, i) => {
            const b = document.createElement('b'); b.textContent = `${e.first} ${e.last}`;
            found.append(i ? ', ' : '', b, ` (${PCT.ordinal(e.rank)})`);
          });
        } else {
          found.textContent = `Aucun coureur de « ${st.club} » repéré. Le nom du club doit apparaître dans le classement.`;
        }
        try { sessionStorage.setItem('kitclub-essai', JSON.stringify({ club: st.club, c1: st.c1, c2: st.c2, tpl: st.tpl, format: st.format, paste: pasteIn.value })); } catch { /* navigation privée */ }
      });
    }
    // Premier dessin à l'approche de la section, pour ne pas ralentir l'arrivée sur la page
    const go = () => { started = true; draw(); };
    if ('IntersectionObserver' in window) {
      const io2 = new IntersectionObserver((en) => { if (en[0].isIntersecting) { io2.disconnect(); go(); } }, { rootMargin: '400px 0px' });
      io2.observe(tryForm);
    } else go();
  }
}
