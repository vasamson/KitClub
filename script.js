// KitClub — page d'accueil
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Apparition douce des blocs au défilement
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('section:not(.hero) .headline, section:not(.hero) .display, .lede, .stats, .tile, .compare, .plan, .plan-orga, .faq')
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
// Image de secours : si le dessin échoue (moteur absent, canvas bloqué), on met le même visuel en JPG
const FAN_JPG = { programme: 'programme-club-cycliste', citation: 'citation-coureur-cycliste', bienvenue: 'bienvenue-club-cycliste', bilan: 'bilan-saison-club', abonnes: 'abonnes-club-cycliste' };
const fanFallback = (cv) => {
  const f = FAN_JPG[cv.dataset.demo];
  if (!f || !cv.isConnected) return;
  const img = new Image();
  img.className = cv.className; img.alt = ''; img.decoding = 'async';
  img.width = 810; img.height = 1013;
  img.src = `assets/exemples/${f}.jpg`;
  cv.replaceWith(img);
};
if (typeof PCT === 'undefined' || !document.createElement('canvas').getContext) document.querySelectorAll('canvas[data-demo]').forEach(fanFallback);
else {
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
  // Les 5 visuels de la vitrine : modèle, club, photo (et cadrage), textes
  const ph = (f, x) => [{ src: `assets/demo/${f}.jpg`, x }];
  const FAN = {
    programme: { tpl: 'programme', club: 'bleu', photos: ph('race', 0.5) },
    citation: { tpl: 'citation', club: 'violet', photos: ph('action', 0.45) },
    bienvenue: { tpl: 'bienvenue', club: 'vert', photos: ph('sprint', 0.72) },
    bilan: { tpl: 'bilan', club: 'orange', photos: ph('peloton', 0.5) },
    abonnes: { tpl: 'chiffre', club: 'rouge', photos: ph('groupe', 0.5) },
  };
  const paint = (cv) => {
    const d = FAN[cv.dataset.demo];
    if (!d) return;
    let v, club;
    try { ({ v, club } = PCT.sample(d.tpl, CLUBS[d.club], { photos: d.photos, text: d.text || {} })); } catch { fanFallback(cv); return; }
    PCT.render(document.createElement('canvas'), v, club, 0.6).then((src) => {
      cv.width = src.width; cv.height = src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
    }).catch(() => fanFallback(cv));
  };
  const all = document.querySelectorAll('canvas[data-demo]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); } }), { rootMargin: '400px' });
    all.forEach((cv) => io.observe(cv));
  } else all.forEach(paint);
}

// Tarifs : choix de la formule (sans engagement, engagement 12 mois, annuel)
const formula = document.querySelector('.formula');
if (formula) {
  const nb = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).replace(/\s/g, '\u00a0');
  const paintFormula = (f) => {
    formula.querySelectorAll('[data-f]').forEach((b) => { const on = b.dataset.f === f; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
    document.querySelectorAll('.plan__pricing').forEach((box) => {
      const t = JSON.parse(box.dataset.prix);
      const year = f === 'an' ? t.an : t[f] * 12;
      const save = Math.round((1 - year / (t.mois * 12)) * 100);
      box.querySelector('.plan__price').textContent = `${nb(t[f])}\u00a0€`;
      box.querySelector('.plan__per').textContent = f === 'mois' ? 'par mois, sans engagement' : f === 'engage' ? 'par mois, engagement 12\u00a0mois' : 'par an, payé d’avance';
      const alt = box.querySelector('.plan__alt');
      // Engagement 12 mois : on affiche le total, et on dit honnêtement que l'annuel revient moins cher
      alt.textContent = f === 'mois' ? 'Résiliable à tout moment' : f === 'engage' ? `soit ${nb(year)}\u00a0€ sur 12\u00a0mois (l’annuel revient à ${nb(t.an)}\u00a0€) ` : `soit ${nb(Math.round((t.an / 12) * 100) / 100)}\u00a0€ par mois `;
      if (save > 0) { const b = document.createElement('b'); b.className = 'plan__save'; b.textContent = `−${save}\u00a0%`; alt.append(b); }
    });
  };
  const choose = (b) => {
    paintFormula(b.dataset.f);
    formula.querySelectorAll('[data-f]').forEach((x) => { x.tabIndex = x === b ? 0 : -1; });
    // L'inscription s'ouvre avec la formule choisie ici
    document.querySelectorAll('a[href^="inscription.html?offre=club"], a[href^="inscription.html?offre=pro"]').forEach((l) => {
      l.href = `inscription.html?offre=${l.getAttribute('href').match(/offre=(\w+)/)[1]}&f=${b.dataset.f}`;
    });
  };
  const btns = [...formula.querySelectorAll('[data-f]')];
  btns.forEach((b, i) => {
    b.addEventListener('click', () => choose(b));
    // Clavier : flèches gauche/droite comme un vrai groupe de boutons radio
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = btns[(i + d + btns.length) % btns.length];
      choose(n); n.focus();
    });
  });
}

// Découvrir : quatre onglets. Un lien vers #comment, #fonctions, #ressources ou #comparer ouvre le bon onglet.
(() => {
  const tabs = [...document.querySelectorAll('.seg [role="tab"]')];
  if (!tabs.length) return;
  const show = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    tab.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      show(tabs[(i + d + tabs.length) % tabs.length], true);
    });
  });
  const open = (id) => {
    const tab = tabs.find((t) => t.getAttribute('aria-controls') === id);
    if (!tab) return false;
    show(tab);
    document.getElementById('decouvrir').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && open(a.getAttribute('href').slice(1))) e.preventDefault();
  });
  if (location.hash) open(location.hash.slice(1));
})();
