// KitClub — page d'accueil
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Apparition douce des blocs au défilement
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('section:not(.hero) .headline, section:not(.hero) .display, .lede, .stats, .tile, .kinds, .compare, .plan, .plan-orga, .faq')
    .forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}

// 2. Texte qui s'allume mot par mot au défilement
const story = document.getElementById('story');
if (story) {
  story.innerHTML = story.innerHTML.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
  const words = story.querySelectorAll('.w');
  // La phrase « Avec KitClub… » s'allume en bleu
  let hl = false;
  words.forEach((w) => { if (w.textContent.startsWith('Avec')) hl = true; if (hl) w.classList.add('hl'); });
  const light = () => {
    const r = story.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.45)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < n));
  };
  if (reduce) words.forEach((w) => w.classList.add('on'));
  else { addEventListener('scroll', light, { passive: true }); light(); }
}

// 2 bis. Les chiffres clés comptent jusqu'à leur valeur quand ils apparaissent
const counters = document.querySelectorAll('[data-count]');
if (counters.length && 'IntersectionObserver' in window && !reduce) {
  const count = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    count.unobserve(e.target);
    const el = e.target; const end = +el.dataset.count; const t0 = performance.now();
    if (!end) return;
    const step = (t) => { const p = Math.min(1, (t - t0) / 900); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  }), { threshold: 0.6 });
  counters.forEach((c) => count.observe(c));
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
    club: 'Club', c1: '#2f55d4', c2: '#0f1b3d', logo: 'assets/demo/logo-1.svg', watermark: false,
    sponsors: ['Boulangerie Martin', 'Garage du Centre', 'Mairie'], partnerLogos: [],
    riders: [{ first: 'Léo', last: 'Martin', cat: 'Élite' }, { first: 'Hugo', last: 'Petit', cat: 'Open 1' }, { first: 'Noé', last: 'Durand', cat: 'Junior' }, { first: 'Tom', last: 'Leroy', cat: 'Open 2' }],
  };
  const CLUBS = {
    bleu: KIT,
    rouge: { ...KIT, logo: 'assets/demo/logo-2.svg', c1: '#e0322b', c2: '#3a0b0b' },
    vert: { ...KIT, logo: 'assets/demo/logo-3.svg', c1: '#1f9d55', c2: '#06291a' },
    jaune: { ...KIT, logo: 'assets/demo/logo-4.svg', c1: '#ff8a00', c2: '#7a2500' },
    violet: { ...KIT, logo: 'assets/demo/logo-5.svg', c1: '#7b3fe4', c2: '#1b0f3a' },
  };
  const rankingOf = (club) => `1  MARTIN Léo  ${club}\n2  BERNARD Tom  AC Voisin\n3  PETIT Hugo  ${club}\n4  ROUX Adam  UC Région\n5  DURAND Noé  ${club}`;
  const ph = (f, o = {}) => [{ src: `assets/demo/${f}.jpg`, ...o }];
  const st = (o = {}) => ({ force: 0.6, ...o });
  const DEMOS = {
    podium: { tpl: 'podium', photos: ph('peloton2'), style: st(), text: { course: 'Boucles de la Vilaine · Élite' } },
    podium2: { tpl: 'victoire', photos: ph('portrait', { y: 0.3 }), style: st({ color: 'c1' }), text: { titre: 'Victoire !', coureur: 'Tom Leroy', course: 'Grand Prix de Saint-Méen · Open 2' } },
    resultats: { tpl: 'resultats', photos: ph('peloton'), style: st({ force: 0.7 }), text: { titre: 'Nos résultats', course: 'Grand Prix de Saint-Méen · Élite' } },
    engages: { tpl: 'engages', photos: ph('groupe'), style: st(), selected: ['Léo|Martin', 'Hugo|Petit', 'Noé|Durand', 'Tom|Leroy'] },
    annonce: { tpl: 'affiche', photos: ph('virage', { x: 0.4 }), style: st({ color: 'noir' }), text: { haut: 'Boucles de la Vilaine', texte: 'Les 9 et\n10 mai\n2027', bas: 'Départ 13h30 · Place de l\'Église' } },
    recrutement: { tpl: 'merci', photos: ph('groupe'), style: st({ color: 'noir' }), text: { titre: 'Rejoins le club', sous: 'Saison 2027 · Toutes catégories' } },
    story: { tpl: 'affiche', format: 'story', photos: ph('virage', { x: 0.4 }), style: st(), text: { haut: 'Boucles de la Vilaine', texte: 'C\'est\naujourd\'hui', bas: 'Départ 13h30 · Place de l\'Église' } },
    partenaires: { tpl: 'partenaires', photos: ph('race'), style: st() },
    saison: { tpl: 'chiffre', photos: ph('action'), style: st(), text: { haut: 'Cette saison', nombre: '12', bas: 'Victoires' } },
    'fan-affiche': { tpl: 'affiche', photos: ph('race', { x: 0.45 }), style: st(), text: { haut: 'Boucles de la Vilaine', texte: 'Les 9 et\n10 mai\n2027', bas: 'Départ 13h30 · Place de l\'Église' } },
    'fan-resultats': { tpl: 'resultats', photos: ph('peloton', { x: 0.4 }), style: st({ force: 0.7 }), text: { titre: 'Nos résultats', course: 'Grand Prix de Saint-Méen · Élite' } },
    'fan-victoire': { tpl: 'victoire', photos: ph('sprint', { x: 0.7 }), style: st({ color: 'c1' }), text: { titre: 'Victoire !', coureur: 'Léo Martin', course: 'Boucles de la Vilaine · Élite' } },
    'fan-bilan': { tpl: 'chiffre', photos: ph('action', { x: 0.35 }), style: st({ color: 'c1' }), text: { haut: 'Cette saison', nombre: '31', bas: 'Podiums' } },
    'fan-merci': { tpl: 'merci', photos: ph('groupe', { x: 0.5 }), style: st({ force: 0.5 }), text: { titre: 'Rejoins le club', sous: 'Saison 2027 · Toutes catégories' } },
    bilan: { tpl: 'chiffre', photos: ph('action'), style: st({ color: 'c1' }), text: { haut: 'Cette saison', nombre: '31', bas: 'Podiums' } },
  };
  // Chaque visuel n'est dessiné qu'une fois par taille, puis recopié partout où il apparaît
  const cache = new Map();
  const drawn = (key, scale, ck = 'bleu') => {
    const id = `${key}@${ck}@${scale}`;
    if (!cache.has(id)) {
      const d = DEMOS[key] || DEMOS.podium;
      const c = document.createElement('canvas');
      cache.set(id, PCT.render(c, { format: 'post', photos: [], paste: rankingOf((CLUBS[ck] || KIT).club), selected: [], ...d, style: { ...(d.style || {}) }, text: { ...PCT.defaults(d.tpl), ...(d.text || {}) } }, CLUBS[ck] || KIT, scale).then(() => c));
    }
    return cache.get(id);
  };
  const paint = (cv) => {
    drawn(cv.dataset.demo, cv.closest('.fan') ? 0.6 : 0.45, cv.dataset.club).then((src) => {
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
}
