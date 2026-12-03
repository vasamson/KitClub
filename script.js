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

// 5. Visuels de démonstration : des clubs fictifs, dessinés en direct par le moteur de l'appli (templates.js)
if (typeof PCT !== 'undefined') {
  const KIT = {
    club: 'VC Vilaine', c1: '#2f55d4', c2: '#0f1b3d', logo: 'assets/demo/logo-1.svg', watermark: false,
    sponsors: ['Boulangerie Martin', 'Garage du Centre', 'Mairie'], partnerLogos: [],
  };
  const CLUBS = {
    bleu: KIT,
    rouge: { ...KIT, club: 'UC Rance', logo: 'assets/demo/logo-2.svg', c1: '#e0322b', c2: '#3a0b0b' },
    vert: { ...KIT, club: 'AC Brocéliande', logo: 'assets/demo/logo-3.svg', c1: '#1f9d55', c2: '#06291a' },
    orange: { ...KIT, club: 'CC Émeraude', logo: 'assets/demo/logo-4.svg', c1: '#ff8a00', c2: '#7a2500' },
    violet: { ...KIT, club: 'VS Argoat', logo: 'assets/demo/logo-5.svg', c1: '#7b3fe4', c2: '#1b0f3a' },
  };
  CLUBS.jaune = CLUBS.orange;
  // Textes propres à chaque démo (le reste vient des valeurs par défaut du modèle)
  const TEXT = {
    victoire: { titre: 'Victoire !', coureur: 'Léo Martin', course: 'Boucles de la Vilaine · Élite' },
    podium: { titre: 'Le podium', course: 'Grand Prix de la Rance · Open 1' },
    resultats: { titre: 'Nos résultats', course: 'Prix de Brocéliande · Open 2' },
    affiche: { haut: 'Boucles de l’Émeraude', texte: 'Les 9 et\n10 mai\n2027', bas: 'Départ 13h30 · Place de l’Église' },
    engages: { course: 'Prix de l’Argoat · Dimanche 9 mai' },
    chiffre: { haut: 'Cette saison', nombre: '31', bas: 'Podiums' },
  };
  // Vitrine du haut : data-demo garde ses anciens noms
  const FAN = { 'fan-affiche': 'affiche', 'fan-resultats': 'resultats', 'fan-victoire': 'victoire', 'fan-bilan': 'podium', 'fan-merci': 'engages' };
  const paint = (cv) => {
    const tpl = cv.dataset.sample || FAN[cv.dataset.demo];
    if (!tpl) return;
    const kit = CLUBS[cv.dataset.club] || KIT;
    const { v, club } = PCT.sample(tpl, kit, { text: TEXT[tpl] || {} });
    PCT.render(document.createElement('canvas'), v, club, cv.dataset.sample ? 0.45 : 0.6).then((src) => {
      cv.width = src.width; cv.height = src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
      cv.classList.add('is-ready');
    }).catch(() => {});
  };
  const all = document.querySelectorAll('canvas[data-demo], canvas[data-sample]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); } }), { rootMargin: '400px' });
    all.forEach((cv) => io.observe(cv));
  } else all.forEach(paint);
}
