// KitClub — moteur de visuels (modèles avec photos).
// Dessine sur un <canvas> : photo plein cadre, teinte aux couleurs du club,
// grande typo condensée en italique, logos.

const PCT = (() => {
  // Polices de titre au choix (fonts/titres.css) ; w : graisses disponibles
  const FONTS = {
    barlow: { label: 'Classique', fam: '"Barlow Condensed"', w: [500, 600, 700, 800, 900] },
    anton: { label: 'Impact', fam: '"Anton"', w: [400] },
    bebas: { label: 'Affiche', fam: '"Bebas Neue"', w: [400] },
    oswald: { label: 'Moderne', fam: '"Oswald"', w: [500, 700] },
    teko: { label: 'Sport', fam: '"Teko"', w: [500, 700] },
    shoulders: { label: 'Stade', fam: '"Big Shoulders Display"', w: [700, 900] },
    archivo: { label: 'Large', fam: '"Archivo"', w: [600, 700, 800, 900] },
    playfair: { label: 'Élégant', fam: '"Playfair Display"', w: [700, 900] },
  };
  // Filtres photo (filtre CSS appliqué en dessinant la photo)
  const FILTERS = {
    naturel: { label: 'Naturel', f: '' },
    intense: { label: 'Intense', f: 'contrast(1.22) saturate(1.3)' },
    nb: { label: 'Noir et blanc', f: 'grayscale(1) contrast(1.18) brightness(1.03)' },
    chaud: { label: 'Chaud', f: 'sepia(.28) saturate(1.3) contrast(1.06)' },
    froid: { label: 'Froid', f: 'saturate(.8) contrast(1.12) brightness(1.04) hue-rotate(-8deg)' },
    vintage: { label: 'Vintage', f: 'sepia(.5) contrast(.92) saturate(.8) brightness(1.06)' },
  };
  const LOGO_POS = { gauche: 'À gauche', centre: 'Au centre', droite: 'À droite', aucun: 'Masqué' };
  const TITLE_COLORS = { blanc: 'Blanc', principale: 'Couleur principale', contour: 'Contour' };
  const FRAMES = { aucun: 'Aucun', lisere: 'Liseré', bande: 'Bande', coins: 'Coins' };
  let FILT = ''; // filtre photo du visuel en cours de dessin
  // Zones cliquables de l'aperçu (éditeur) : où chaque élément a été dessiné
  let HIT = null; // tableau rempli pendant le dessin, ou null
  let HK = null; // élément forcé (logo, partenaires…) pour le texte dessiné
  let GRP = null; // texte complet quand il est dessiné lettre par lettre
  let LASTK = null; // dernier champ lu par le modèle
  let IMGS = []; // photos du visuel en cours (pour retrouver leur numéro)
  const hit = (kind, x, y, w, h, extra) => { if (HIT) HIT.push({ kind, x, y, w, h, ...extra }); };
  let TSZ = 1; // taille des titres (1 = automatique)
  let TCOL = ''; // couleur des titres : '' = blanc, une couleur, ou 'contour'
  let FT = FONTS.barlow; // police de titre du visuel en cours de dessin
  let ITAL = true;
  const TEXT = '"Inter", -apple-system, Arial, sans-serif';

  const FORMATS = {
    post: { w: 1080, h: 1350, label: 'Post Instagram', ratio: '4:5', hint: 'Fil Instagram' },
    carre: { w: 1080, h: 1080, label: 'Carré', ratio: '1:1', hint: 'Fil carré' },
    story: { w: 1080, h: 1920, label: 'Story', ratio: '9:16', hint: 'Plein écran' },
    facebook: { w: 1200, h: 630, label: 'Facebook', ratio: '1,91:1', hint: 'Page, groupe' },
  };

  /* ================= Outils ================= */
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Majuscule à chaque partie d'un nom : « LE GALL » → « Le Gall », « DUPONT-MOREAU » → « Dupont-Moreau »,
  // « D'ARGENT » → « D'Argent » ; les particules « de », « du », « des » restent en minuscules au milieu
  const cap = (s) => (s || '').toLowerCase()
    .replace(/(^|[\s\-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    .replace(/(\s)(De|Du|Des)(?=\s)/g, (m, a, b) => a + b.toLowerCase());
  // Premiers mots fréquents des prénoms composés écrits sans trait d'union (JEAN MARC, MARIE CLAIRE…)
  const FIRST_PREFIX = /^(JEAN|MARIE|ANNE|PIERRE|PAUL|LOUIS|CHARLES|MARC|LUC|JEANNE|ROSE)$/;
  const ordinal = (n) => (n === 1 ? '1er' : `${n}e`);
  const season = () => { const d = new Date(); return d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear(); };
  function rgb(hex) {
    const h = (hex || '#000').replace('#', '');
    const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
  }
  const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  function lum(hex) {
    const [r, g, b] = rgb(hex).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function darken(hex, k) { const [r, g, b] = rgb(hex).map((c) => Math.round(c * (1 - k))); return `rgb(${r},${g},${b})`; }
  function mixHex(a, b, k) { const A = rgb(a); const B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v * (1 - k) + B[i] * k)).join(',')})`; }
  const shade = (hex, k, a = 1) => { const [r, g, b] = rgb(hex).map((c) => Math.round(c * (1 - k))); return `rgba(${r},${g},${b},${a})`; };
  // Couleur d'accent lisible sur fond sombre (éclaircie si le c1 est très foncé)
  const lift = (hex) => (lum(hex) < 0.07 ? mixHex(hex, '#ffffff', 0.45) : hex);
  const dateLong = (iso, day) => {
    if (!iso) return '';
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(+d) ? '' : d.toLocaleDateString('fr-FR', day ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
  };

  /* ================= Classement collé ================= */
  function splitName(raw) {
    const words = raw.trim().split(/\s+/);
    const up = (w) => /[A-ZÀ-Ý]/.test(w) && w === w.toUpperCase() && w.replace(/[^A-Za-zÀ-ÿ]/g, '').length > 1;
    const last = words.filter(up); const first = words.filter((w) => !up(w));
    if (last.length && first.length) return { first: first.join(' '), last: cap(last.join(' ')) };
    // Tout en majuscules (PDF de la fédération) : « NOM PRÉNOM », le prénom est le dernier mot
    if (last.length >= 2 && last.length === words.length) {
      // « LE GALL JEAN MARC » : le prénom composé prend les deux derniers mots
      const two = words.length >= 3 && FIRST_PREFIX.test(words[words.length - 2].replace(/[^A-ZÀ-Ý]/g, ''));
      const k = two ? 2 : 1;
      return { first: cap(words.slice(-k).join(' ')), last: cap(words.slice(0, -k).join(' ')) };
    }
    // Sans majuscules pour repérer le nom : on suppose « Prénom Nom », comme dans la presse
    if (words.length >= 2) return { first: words[0], last: cap(words.slice(1).join(' ')) };
    return { first: '', last: cap(raw) };
  }
  // Lit un classement collé depuis DirectVelo, la FFC (PDF), la presse (Le Télégramme, Ouest-France…) ou un tableau
  const RANK = /^(\d{1,3})\s*(?:[.)°\-–]|er\b|e\b|ème\b)?\s+(.+)$/i;
  const isTime = (t) => /^(\d+\s*h.*|\d+[:'’"].*|m\.?t\.?|s\.?t\.?|à|a|mt|ab|abd|dnf|np|nc)$/i.test(t.trim());
  const isUpper = (t) => /^[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'’\-]+$/.test(t);
  const isCapWord = (t) => /^[A-ZÀ-ÖØ-Þ][a-zß-öø-ÿ'’\-]+$/.test(t);
  // Mots qui ouvrent souvent le nom d'un club (VC Rennes, UC Nantes, Team…)
  const TEAM_START = /^(VC|UC|AC|CC|EC|AS|US|ES|SC|CS|OC|UV|VS|AVC|ASPTT|TEAM|GUIDON|ETOILE|ÉTOILE|UNION|ENTENTE|AMICALE|STADE|CLUB)$/;
  function splitEntry(rest, clubName = '') {
    rest = rest.replace(/^\d{1,6}[\s\t]+(?=\D)/, '').trim(); // n° de dossard ou de licence
    let name = rest; let team = '';
    if (rest.includes('(')) {
      name = rest.slice(0, rest.indexOf('('));
      team = (rest.slice(rest.indexOf('(') + 1).match(/^[^)]*/) || [''])[0];
    } else {
      const parts = rest.split(/\t+|\s{2,}|\s[-–|]\s/).map((x) => x.trim()).filter(Boolean);
      if (parts.length > 1) {
        name = parts[0];
        team = parts.slice(1).find((x) => !isTime(x) && !/^\d+$/.test(x)) || '';
      } else {
        // Tout sur une ligne, séparé par des espaces simples : NOM Prénom Équipe 2:52:00
        const tk = rest.split(/\s+/);
        let k = 0;
        if (isUpper(tk[0])) {
          while (k < tk.length && isUpper(tk[k])) k++;
          if (k >= 3 && !(k < tk.length && isCapWord(tk[k]))) {
            // Ligne tout en majuscules : « NOM PRÉNOM CLUB TEMPS ». Le club commence au nom du club connu,
            // ou à un mot comme VC, UC, TEAM… ; sinon on garde deux mots pour le coureur.
            const run = tk.slice(0, k); const club = norm(clubName);
            let j = club.length > 2 ? run.findIndex((t, i) => i >= 2 && norm(run.slice(i).join(' ')).startsWith(club)) : -1;
            if (j < 0) j = run.findIndex((t, i) => i >= 2 && i <= 3 && TEAM_START.test(t));
            k = j > 0 ? j : 2;
          } else while (k < tk.length && isCapWord(tk[k])) k++;
        }
        else if (isCapWord(tk[0])) { k = 1; while (k < tk.length && isCapWord(tk[k]) && !isUpper(tk[k])) k++; if (k < tk.length && isUpper(tk[k])) k++; }
        else k = Math.min(2, tk.length);
        name = tk.slice(0, k).join(' ');
        const rt = []; for (const t of tk.slice(k)) { if (isTime(t)) break; rt.push(t); }
        team = rt.join(' ');
      }
    }
    return { name: name.replace(/[,;.]+$/, '').trim(), team: team.replace(/^\d{5,}\s+/, '').replace(/[,;.)\s]+$/, '').trim() };
  }
  function parseRanking(text, riders = [], clubName = '') {
    const club = norm(clubName);
    const lines = (text || '').split(/\r?\n/)
      // Presse : « 1. Léo Martin (VC) ; 2. Tom Bernard (AC) ; … » sur une seule ligne
      .flatMap((l) => l.split(/\s*[;•]\s*(?=\d{1,3}\s*(?:[.)°]|er\b|e\b|ème\b))/i))
      .map((l) => l.trim()).filter(Boolean);
    // Plusieurs catégories collées l'une après l'autre : chaque fois que la place repart en arrière,
    // c'est un nouveau classement. La ligne de titre juste avant (« Juniors ») donne la catégorie.
    const out = []; let group = 0; let prev = 0; let label = ''; const labels = [];
    for (const line of lines) {
      const m = line.match(RANK);
      if (!m) { if (line.length <= 40 && /[a-zà-ÿ]/i.test(line)) label = line; continue; }
      const rank = +m[1];
      if (out.length && rank <= prev) group++;
      if (labels[group] === undefined) labels[group] = label;
      prev = rank;
      const { name: raw, team } = splitEntry(m[2], clubName);
      const rider = riders.find((r) => r.last && new RegExp(`\\b${esc(norm(r.last))}\\b`).test(norm(raw)));
      const name = rider ? { first: rider.first, last: cap(rider.last) } : splitName(raw);
      const mine = !!rider || (club.length > 2 && (norm(team).includes(club) || norm(m[2]).includes(club)));
      out.push({ rank, ...name, team, club: mine, cat: rider ? rider.cat : '', group });
    }
    if (group > 0) {
      // Catégorie de chaque classement (tout en majuscules : remis en minuscules)
      out.forEach((e) => { const l = (labels[e.group] || '').replace(/[:\-–]+$/, '').trim(); if (l) e.cat = l === l.toUpperCase() ? cap(l) : l; });
    }
    return out.sort((a, b) => a.group - b.group || a.rank - b.rank);
  }
  // Podium : le classement où le club fait son meilleur résultat (sinon le premier collé)
  function podiumOf(rk) {
    const best = rk.filter((e) => e.club && e.rank <= 3).sort((a, b) => a.rank - b.rank)[0];
    const g = (best || rk[0] || {}).group;
    return rk.filter((e) => e.group === g);
  }

  /* ================= Chargements ================= */
  const fontCache = {};
  const loadTitle = (k) => (k === 'barlow' || !FONTS[k] || !document.fonts ? Promise.resolve() : fontCache[k] || (fontCache[k] = Promise.all(
    FONTS[k].w.flatMap((w) => [`${w} 80px ${FONTS[k].fam}`, `italic ${w} 80px ${FONTS[k].fam}`]).map((f) => document.fonts.load(f))).catch(() => {})));
  let fontsP;
  const fonts = () => fontsP || (fontsP = document.fonts
    ? Promise.all(['italic 900', 'italic 800', 'italic 700', 'italic 600', '600', '700'].map((w) => document.fonts.load(`${w} 80px "Barlow Condensed"`))
      .concat(['500', '600', '700'].map((w) => document.fonts.load(`${w} 40px "Inter"`)))).catch(() => {})
    : Promise.resolve());
  const srcCache = {};
  const loadSrc = (src) => (!src ? Promise.resolve(null) : srcCache[src] || (srcCache[src] = new Promise((res) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
  })));
  const photo = (id) => (id && typeof PCPhotos !== 'undefined' ? PCPhotos.image(id) : Promise.resolve(null));

  // Un logo est-il détouré (fond transparent) ? Si oui, on peut le passer en blanc.
  const alphaCache = new WeakMap();
  function hasAlpha(img) {
    if (alphaCache.has(img)) return alphaCache.get(img);
    let out = false;
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { out = true; break; }
    } catch { out = false; }
    alphaCache.set(img, out);
    return out;
  }

  /* ================= Dessin ================= */
  const T = (ctx, size, weight = 900, italic = true) => {
    const w = FT.w.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));
    ctx.font = `${italic && ITAL ? 'italic ' : ''}${w} ${Math.round(size)}px ${FT.fam}, "Arial Narrow", sans-serif`;
  };
  const X = (ctx, size, weight = 600) => { ctx.font = `${weight} ${Math.round(size)}px ${TEXT}`; };
  function shadow(ctx, s, on = true) {
    ctx.shadowColor = on ? 'rgba(0,0,0,.35)' : 'transparent';
    ctx.shadowBlur = on ? 36 * s : 0;
    ctx.shadowOffsetY = on ? 6 * s : 0;
  }

  // Photo en mode « couverture » : remplit la zone, recadrée selon x, y (0 à 1) et le zoom
  function cover(ctx, img, x, y, w, h, p = {}) {
    const z = p.z || 1; const fx = p.x ?? 0.5; const fy = p.y ?? 0.5;
    const r = Math.max(w / img.width, h / img.height) * z;
    const iw = img.width * r; const ih = img.height * r;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (FILT) ctx.filter = FILT;
    ctx.drawImage(img, x + (w - iw) * fx, y + (h - ih) * fy, iw, ih);
    ctx.restore();
    const pi = HIT ? IMGS.indexOf(img) : -1;
    if (pi >= 0) hit('@photo', x, y, w, h, { i: pi, ow: iw - w, oh: ih - h });
  }
  // Grain fin (tuile de bruit répétée) : donne de la matière aux aplats de couleur
  let grainPat;
  function grain(ctx, x, y, w, h, a = 0.05) {
    if (!grainPat) {
      const c = document.createElement('canvas'); c.width = c.height = 192;
      const g = c.getContext('2d'); const d = g.createImageData(192, 192);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 10 + Math.random() * 40; }
      g.putImageData(d, 0, 0); grainPat = g.createPattern(c, 'repeat');
    }
    if (!grainPat) return;
    ctx.save(); ctx.globalAlpha = a / 0.05 * 0.35; ctx.fillStyle = grainPat; ctx.fillRect(x, y, w, h); ctx.restore();
  }
  // Fond sans photo : dégradé profond aux couleurs du club, lumière douce, grain fin
  function backdrop(ctx, x, y, w, h, c1, c2) {
    const g = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    g.addColorStop(0, mixHex(c1, c2, 0.15)); g.addColorStop(0.55, mixHex(c1, c2, 0.62)); g.addColorStop(1, darken(c2, 0.35));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const r = ctx.createRadialGradient(x + w * 0.8, y + h * 0.18, 0, x + w * 0.8, y + h * 0.18, Math.max(w, h) * 0.75);
    r.addColorStop(0, 'rgba(255,255,255,.22)'); r.addColorStop(0.5, 'rgba(255,255,255,.05)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r; ctx.fillRect(x, y, w, h);
    const r2 = ctx.createRadialGradient(x + w * 0.1, y + h * 0.95, 0, x + w * 0.1, y + h * 0.95, Math.max(w, h) * 0.6);
    r2.addColorStop(0, rgba(c1, 0.35)); r2.addColorStop(1, rgba(c1, 0));
    ctx.fillStyle = r2; ctx.fillRect(x, y, w, h);
    // Écharpe de maillot : deux bandes diagonales aux couleurs du club, qui traversent le haut
    const D = Math.max(w, h);
    ctx.translate(x + w * 0.62, y + h * 0.3); ctx.rotate(-0.42);
    const band = (off, bw, a) => {
      const g2 = ctx.createLinearGradient(0, off - bw / 2, 0, off + bw / 2);
      g2.addColorStop(0, rgba(lift(c1), 0)); g2.addColorStop(0.18, rgba(lift(c1), a)); g2.addColorStop(0.82, rgba(lift(c1), a * 0.75)); g2.addColorStop(1, rgba(lift(c1), 0));
      ctx.fillStyle = g2; ctx.fillRect(-D, off - bw / 2, D * 2, bw);
    };
    band(0, D * 0.2, 0.55); band(D * 0.17, D * 0.05, 0.35); band(-D * 0.15, D * 0.025, 0.28);
    // Lignes de vitesse fines, parallèles à l'écharpe
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 26; i++) {
      const yy = (rnd() - 0.5) * D * 1.4; const len = D * (0.15 + rnd() * 0.5); const xx = (rnd() - 0.5) * D * 1.6;
      const lg = ctx.createLinearGradient(xx, 0, xx + len, 0);
      const al = 0.04 + rnd() * 0.1;
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${al})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg; ctx.fillRect(xx, yy, len, Math.max(1, D * (0.0015 + rnd() * 0.003)));
    }
    ctx.restore();
    // Le bas reste profond pour le texte
    const b = ctx.createLinearGradient(0, y + h * 0.45, 0, y + h);
    b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = b; ctx.fillRect(x, y, w, h);
    grain(ctx, x, y, w, h, 0.05);
  }

  // Aperçu de modèle (miniatures) : zone photo grise avec une icône d'image,
  // pour montrer qu'une photo viendra ici. Jamais utilisé pour le visuel téléchargé.
  function placeholder(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#8d929b'); g.addColorStop(1, '#5f646d');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const z = Math.min(w, h) * 0.2;
    const cx = x + w / 2; const cy = y + h * 0.34;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.fillStyle = 'rgba(255,255,255,.38)';
    ctx.lineWidth = z * 0.07; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const bw = z * 1.3; const bh = z; const bx = cx - bw / 2; const by = cy - bh / 2; const r = z * 0.14;
    ctx.beginPath();
    ctx.moveTo(bx + r, by); ctx.arcTo(bx + bw, by, bx + bw, by + bh, r); ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
    ctx.arcTo(bx, by + bh, bx, by, r); ctx.arcTo(bx, by, bx + bw, by, r); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx + bw * 0.7, by + bh * 0.32, z * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx + bw * 0.12, by + bh * 0.82); ctx.lineTo(bx + bw * 0.4, by + bh * 0.48);
    ctx.lineTo(bx + bw * 0.6, by + bh * 0.68); ctx.lineTo(bx + bw * 0.72, by + bh * 0.56); ctx.lineTo(bx + bw * 0.88, by + bh * 0.82); ctx.stroke();
    ctx.restore();
  }
  // Copie exacte (en pixels réels) de ce qui est déjà dessiné
  function snapshot(ctx) {
    const c = document.createElement('canvas');
    c.width = ctx.canvas.width; c.height = ctx.canvas.height;
    c.getContext('2d').drawImage(ctx.canvas, 0, 0);
    return c;
  }
  // Toile vide à la même taille réelle, avec la même échelle que le dessin principal
  function layer(ctx) {
    const c = document.createElement('canvas');
    c.width = ctx.canvas.width; c.height = ctx.canvas.height;
    const x = c.getContext('2d');
    x.setTransform(ctx.getTransform());
    return { c, x };
  }
  // Flou de vitesse (zoom radial) autour d'un point
  function zoomBlur(ctx, W, H, cx, cy, amount) {
    const snap = snapshot(ctx);
    for (let i = 1; i <= 14; i++) {
      const k = 1 + (i / 14) * amount;
      ctx.globalAlpha = 0.13;
      ctx.drawImage(snap, cx - cx * k, cy - cy * k, W * k, H * k);
    }
    ctx.globalAlpha = 1;
    // Le centre reste net
    const { c: sharp, x: sx } = layer(ctx);
    sx.drawImage(snap, 0, 0, W, H);
    sx.globalCompositeOperation = 'destination-in';
    const r = sx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.42);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.85)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    sx.fillStyle = r; sx.fillRect(0, 0, W, H);
    ctx.drawImage(sharp, 0, 0, W, H);
  }
  // Dégradé qui monte du bas (ou part de la gauche en paysage) : photo vive en haut, texte lisible en bas
  function ramp(ctx, x, y, w, h, stops, horizontal) {
    const g = horizontal ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
    stops.forEach(([t, c]) => g.addColorStop(t, c));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  // Voile par-dessus la photo : sombre là où il y a du texte, la photo reste naturelle ailleurs
  function overlay(ctx, x, y, w, h, mode, col, force, col2, land) {
    if (mode === 'aucun') return;
    const a = Math.min(1, Math.max(0, force) * 1.3);
    if (a <= 0) return;
    const deep = (k, al) => shade(col, k, al);
    if (mode === 'haut') {
      ramp(ctx, x, y, w, h, [[0, deep(0.25, 0.96 * a)], [0.2, deep(0.25, 0.82 * a)], [0.38, deep(0.2, 0.4 * a)], [0.58, deep(0.2, 0)], [1, deep(0.2, 0)]]);
      ramp(ctx, x, y + h * 0.7, w, h * 0.3, [[0, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${0.35 * a})`]]);
      return;
    }
    const tint = mode === 'teinte' || mode === 'flou';
    if (tint) { // léger voile de couleur sur toute l'image
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.5 * a;
      ctx.fillStyle = col2 || col; ctx.fillRect(x, y, w, h); ctx.restore();
    }
    // vignette douce en haut (logo lisible)
    ramp(ctx, x, y, w, h * 0.3, [[0, `rgba(0,0,0,${0.42 * a})`], [0.6, `rgba(0,0,0,${0.12 * a})`], [1, 'rgba(0,0,0,0)']]);
    if (land) {
      ramp(ctx, x, y, w, h, [[0, deep(0.3, 0.97 * a)], [0.3, deep(0.25, 0.9 * a)], [0.52, deep(0.2, 0.55 * a)], [0.78, deep(0.2, 0.12 * a)], [1, deep(0.2, 0)]], true);
      ramp(ctx, x, y + h * 0.6, w, h * 0.4, [[0, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${0.4 * a})`]]);
      return;
    }
    const s0 = tint ? 0.3 : 0.36;
    ramp(ctx, x, y, w, h, [
      [0, deep(0.2, 0)], [s0, deep(0.2, 0)], [s0 + 0.1, deep(0.25, 0.4 * a)], [0.62, deep(0.3, 0.78 * a)], [0.8, deep(0.38, 0.93 * a)], [1, deep(0.45, 0.98 * a)],
    ]);
    if (tint && col2 && col2 !== col) ramp(ctx, x, y + h * 0.35, w, h * 0.65, [[0, rgba(col2, 0)], [0.7, rgba(col2, 0.16 * a)], [1, rgba(col2, 0.3 * a)]]);
  }

  // Lignes empilées qui remplissent toute la largeur (« LES 27 ET / 28 FÉVRIER / 2027 »)
  function stack(ctx, text, box, o = {}) {
    const lines = String(text || '').split('\n').map((l) => l.trim().toUpperCase()).filter(Boolean);
    if (!lines.length) return 0;
    const lh = o.lh || 0.9; const cap = o.max || box.h;
    let sizes = lines.map((l) => { T(ctx, 100, o.weight || 900); return Math.min((box.w / Math.max(1, ctx.measureText(l).width)) * 100, cap); });
    if (o.uniform) sizes = sizes.map(() => Math.min(...sizes));
    let total = sizes.reduce((a, z) => a + z * lh, 0);
    const k = total > box.h ? box.h / total : 1;
    sizes = sizes.map((z) => z * k); total *= k;
    let y = o.anchor === 'bottom' ? box.y + box.h - total : o.anchor === 'center' ? box.y + (box.h - total) / 2 : box.y;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    lines.forEach((l, i) => {
      const z = sizes[i]; T(ctx, z, o.weight || 900);
      y += z * lh;
      const w = ctx.measureText(l).width;
      const x = o.align === 'left' ? box.x : o.align === 'right' ? box.x + box.w - w : box.x + (box.w - w) / 2;
      if (o.title && TCOL === 'contour') {
        ctx.save(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(2, z * 0.035); ctx.lineJoin = 'round';
        ctx.strokeText(l, x, y - z * 0.1); ctx.restore();
      } else {
        if (o.title && TCOL) { ctx.save(); ctx.fillStyle = TCOL; }
        ctx.fillText(l, x, y - z * 0.1);
        if (o.title && TCOL) ctx.restore();
      }
    });
    return total;
  }
  // Petite ligne en capitales, condensée
  function caps(ctx, text, x, y, size, align = 'center', weight = 700) {
    if (!text) return;
    T(ctx, size, weight); ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(text).toUpperCase(), x, y);
    ctx.textAlign = 'left';
  }
  function fitCaps(ctx, text, x, y, size, maxW, align = 'center', weight = 700) {
    if (!text) return;
    let z = size; T(ctx, z, weight);
    while (ctx.measureText(String(text).toUpperCase()).width > maxW && z > 10) { z -= 1; T(ctx, z, weight); }
    caps(ctx, text, x, y, z, align, weight);
  }

  // Coupe un titre en 1 à 3 lignes de même taille, en gardant la plus grande taille possible
  function autoWrap(ctx, text, box, o = {}) {
    const t = String(text || '').trim();
    if (!t || t.includes('\n')) return t;
    const words = t.split(/\s+/).reduce((a, w) => { if (a.length && /^[!?:;»]+$/.test(w)) a[a.length - 1] += ` ${w}`; else a.push(w); return a; }, []); if (words.length < 2) return t;
    T(ctx, 100, o.weight || 900);
    const wd = (a, b) => ctx.measureText(words.slice(a, b).join(' ').toUpperCase()).width;
    const opts = [[words.join(' ')]];
    for (let i = 1; i < words.length; i++) {
      opts.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
      for (let j = i + 1; j < words.length; j++) opts.push([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
    }
    let best = opts[0]; let bs = -1;
    opts.forEach((ls) => {
      let w = 0; let ix = 0;
      ls.forEach((l) => { const n = l.split(' ').length; w = Math.max(w, wd(ix, ix + n)); ix += n; });
      let size = Math.min((box.w / w) * 100, o.max || box.h);
      const total = size * (o.lh || 0.9) * ls.length; if (total > box.h) size *= box.h / total;
      if (size > bs * 1.1) { bs = size; best = ls; }
    });
    return best.join('\n');
  }
  // Titres : taille réglable (TSZ) et rendu (blanc, couleur principale ou contour) choisis dans l'éditeur
  const stackAuto = (ctx, text, box, o = {}) => {
    const k = TSZ; const b = k < 1 ? { ...box, w: box.w * k } : box;
    const oo = { uniform: true, ...o, max: (o.max || box.h) * k, title: true };
    return stack(ctx, autoWrap(ctx, text, b, oo), b, oo);
  };

  // Texte en capitales espacées (petites étiquettes) ; renvoie la largeur
  function spaced(ctx, text, x, y, sp, align = 'left') {
    const ch = [...text]; const ws = ch.map((c) => ctx.measureText(c).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, ch.length - 1);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    ctx.textAlign = 'left';
    if (x != null && y != null) { GRP = text; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; }); GRP = null; }
    return total;
  }
  function label(S, text, x, y, size, o = {}) {
    if (!text) return 0;
    const { ctx } = S; const t = String(text).toUpperCase(); const wt = o.weight || 600;
    let z = size; const max = o.max || S.W; const spk = o.sp ?? 0.16;
    for (; z > 10; z -= 1) { T(ctx, z, wt, false); if (spaced(ctx, t, null, null, z * spk) <= max) break; }
    T(ctx, z, wt, false);
    if (o.color) ctx.fillStyle = o.color;
    return spaced(ctx, t, x, y, z * spk, o.align || 'left');
  }
  // Pastille aux couleurs du club ; (x, y) = coin haut-gauche ; renvoie la hauteur
  function pill(S, text, x, y, size, max, align = 'left') {
    if (!text) return 0;
    const { ctx } = S; const t = String(text).toUpperCase();
    let z = size; let w; const spk = 0.14;
    for (; z > 12; z -= 1) { T(ctx, z, 700, false); w = spaced(ctx, t, null, null, z * spk) + z * 1.5; if (w <= max) break; }
    const h = z * 1.9; const px = align === 'center' ? x - w / 2 : x;
    ctx.save(); shadow(ctx, S.s, false);
    ctx.fillStyle = S.c1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, y, w, h, h / 2) : ctx.rect(px, y, w, h); ctx.fill();
    ctx.fillStyle = lum(S.c1) > 0.33 ? '#0b0d12' : '#fff';
    T(ctx, z, 700, false); spaced(ctx, t, px + z * 0.75, y + h / 2 + z * 0.34, z * spk);
    ctx.restore();
    return h;
  }
  function bar(S, x, y, w = 120, h = 8) {
    const { ctx, s } = S;
    ctx.save(); shadow(ctx, s, false); ctx.fillStyle = lift(S.c1);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w * s, h * s, (h * s) / 2) : ctx.rect(x, y, w * s, h * s); ctx.fill(); ctx.restore();
  }
  // Ligne d'infos « A · B » avec des losanges aux couleurs du club
  function infoLine(S, text, x, y, size, max, align = 'left') {
    const segs = String(text || '').split(/\s*[·•|]\s*/).map((t) => t.trim().toUpperCase()).filter(Boolean);
    if (!segs.length) return;
    const { ctx } = S; let z = size; let total; let ws; const gap = () => z * 1.3;
    for (; z > 10; z -= 1) {
      T(ctx, z, 600, false);
      ws = segs.map((t) => spaced(ctx, t, null, null, z * 0.1));
      total = ws.reduce((a, b) => a + b, 0) + gap() * 2 * (segs.length - 1);
      if (total <= max) break;
    }
    let cx = align === 'center' ? x - total / 2 : x;
    segs.forEach((t, i) => {
      ctx.fillStyle = 'rgba(255,255,255,.95)'; T(ctx, z, 600, false); spaced(ctx, t, cx, y, z * 0.1); cx += ws[i];
      if (i < segs.length - 1) {
        cx += gap(); ctx.fillStyle = lift(S.c1); const d = z * 0.2; const cy = y - z * 0.33;
        ctx.beginPath(); ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.fill();
        cx += gap();
      }
    });
    ctx.textAlign = 'left';
  }
  // Fine ligne claire
  function rule(S, x, y, w, a = 0.28) { const { ctx, s } = S; ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x, y, w, Math.max(1, 2 * s)); }

  // Logo du club en haut, en blanc s'il est détouré ; sinon le nom du club
  function logoTop(S, y, h, x = S.W / 2, align = 'center') {
    const { ctx } = S;
    const pos = S.style.logoPos || 'gauche';
    if (pos === 'aucun') return;
    h *= Math.min(1.6, Math.max(0.5, +S.style.logoTaille || 1));
    // Logo du haut (calé à gauche dans les modèles) : déplaçable au centre ou à droite
    const main = align === 'left' && x === S.m;
    if (main && pos === 'centre') { x = S.W / 2; align = 'center'; }
    if (main && pos === 'droite') { x = S.W - S.m; align = 'right'; }
    if (S.logo) {
      let lh = h; let lw = (S.logo.width / S.logo.height) * lh;
      if (lw > S.W * 0.42) { lw = S.W * 0.42; lh = (S.logo.height / S.logo.width) * lw; }
      const t = document.createElement('canvas'); t.width = Math.ceil(lw); t.height = Math.ceil(lh);
      const tx = t.getContext('2d'); tx.drawImage(S.logo, 0, 0, lw, lh);
      if (S.style.logoWhite !== false && hasAlpha(S.logo)) { tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#fff'; tx.fillRect(0, 0, lw, lh); }
      const lx = align === 'left' ? x : align === 'right' ? x - lw : x - lw / 2;
      shadow(ctx, S.s); ctx.drawImage(t, lx, y + (h - lh) / 2); shadow(ctx, S.s, false);
      hit('@logo', lx, y + (h - lh) / 2, lw, lh);
      return;
    }
    ctx.fillStyle = '#fff'; shadow(ctx, S.s);
    HK = '@logo'; fitCaps(ctx, S.clubName, x, y + h * 0.82, h * 0.78, S.W * 0.6, align, 800); HK = null;
    shadow(ctx, S.s, false);
  }
  function watermark(S) {
    if (!S.club.watermark) return;
    const { ctx, W, H, s } = S;
    const o = S.style.cadre && S.style.cadre !== 'aucun' ? 30 * s : 0; // décalé pour ne pas toucher le cadre
    X(ctx, 20 * s, 600); ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.textAlign = 'right';
    HK = '@none'; ctx.fillText('Créé avec KitClub', W - 28 * s - o, H - 26 * s - o); HK = null; ctx.textAlign = 'left';
  }
  // Partenaires : une ligne fine, centrée par défaut (ou calée à gauche)
  function partnersLine(S, y, align = 'center', x = S.W / 2, maxW) {
    const names = (S.club.sponsors || []).filter(Boolean);
    if (!names.length || S.v.sponsors === false) return false;
    const { ctx, s } = S;
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    HK = '@partners'; label(S, names.join('   ·   '), x, y, 26 * s, { max: maxW || S.W - S.m * 2, align, weight: 600, sp: 0.12 }); HK = null;
    return true;
  }

  /* ================= Mise en page commune ================= */
  async function prepare(canvas, v, club, scale = 1) {
    await Promise.all([fonts(), loadTitle((v.style || {}).font)]);
    const F = FORMATS[v.format] || FORMATS.post;
    const W = F.w; const H = F.h;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const land = W > H; const tall = H / W > 1.5;
    const s = land ? H / 900 : W / 1080;
    const style = { overlay: 'auto', color: 'c2', force: 0.75, logoWhite: true, ...(v.style || {}) };
    // Couleurs du visuel : celles du club, ou la palette choisie dans l'éditeur
    const hex = (x) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : null);
    const c1 = hex(style.c1) || club.c1 || '#2f55d4'; const c2 = hex(style.c2) || club.c2 || '#0f1b3d';
    const col = style.color === 'c1' ? c1 : style.color === 'noir' ? '#08090c' : c2;
    const cutIds = (v.photos || []).map((p) => (p && p.cut && style.behind ? p.cut : null));
    const [logo, ...imgs] = await Promise.all([loadSrc(club.logo), ...(v.photos || []).map((p) => (p && p.src ? loadSrc(p.src) : photo(p && p.id)))]);
    const cuts = await Promise.all(cutIds.map(photo));
    return {
      ctx, W, H, s, land, tall, v, club, style, c1, c2, col, logo, imgs, cuts, P: v.photos || [], ph: !!v.placeholder,
      m: 72 * s,
      top: tall ? H * 0.11 : 56 * s,
      ty: tall ? H * 0.09 : 72 * s, // haut de la zone utile (logo)
      by: H - (tall ? H * 0.12 : 72 * s), // bas de la zone utile
      bw: land ? Math.min(W * 0.6, W - 144 * s) : W - 144 * s, // largeur du bloc de texte
      lg: 108 * s, // hauteur du logo
      bottom: tall ? H * 0.15 : 56 * s,
      clubName: club.club || 'Mon club',
      t: (k) => { LASTK = k; return (v.text || {})[k] ?? ''; },
    };
  }
  // Fond : photo n° i (ou fond de couleur) + teinte
  function background(S, i = 0, defMode = 'bas', box) {
    const { ctx, W, H } = S;
    const b = box || { x: 0, y: 0, w: W, h: H };
    const img = S.imgs[i];
    const empty = !img && S.ph;
    if (img) cover(ctx, img, b.x, b.y, b.w, b.h, S.P[i]);
    else {
      hit('@photo', b.x, b.y, b.w, b.h, { i, empty: true });
      if (empty) placeholder(ctx, b.x, b.y, b.w, b.h);
      else backdrop(ctx, b.x, b.y, b.w, b.h, S.c1, S.c2);
    }
    const mode = S.style.overlay === 'auto' ? defMode : S.style.overlay;
    if (mode === 'flou' && !empty) zoomBlur(ctx, W, H, W / 2, H * 0.55, 0.5);
    // Sur la zone grise : un simple voile sombre (pas de teinte) pour que le texte reste lisible
    if (empty) overlay(ctx, b.x, b.y, b.w, b.h, mode === 'haut' ? 'haut' : 'bas', '#14161c', 0.7);
    else overlay(ctx, b.x, b.y, b.w, b.h, mode, S.col, img ? S.style.force : S.style.force * 0.6, S.c1, S.land && b.w === W);
    // Copie du fond teinté : le coureur détouré y sera découpé pour garder exactement la même teinte
    if (S.cuts && S.cuts[i]) S.snap = snapshot(ctx);
  }

  // Coureur détouré redessiné par-dessus le texte (effet « texte derrière le coureur »)
  function front(S, i = 0, box) {
    const cut = S.cuts && S.cuts[i];
    if (!cut) return;
    const b = box || { x: 0, y: 0, w: S.W, h: S.H };
    const { ctx } = S;
    if (!S.snap) { ctx.save(); shadow(ctx, S.s, false); cover(ctx, cut, b.x, b.y, b.w, b.h, S.P[i]); ctx.restore(); return; }
    const { c: t, x: tx } = layer(ctx);
    cover(tx, cut, b.x, b.y, b.w, b.h, S.P[i]);
    tx.globalCompositeOperation = 'source-in';
    tx.drawImage(S.snap, 0, 0, S.W, S.H);
    ctx.save(); shadow(ctx, S.s, false); ctx.drawImage(t, 0, 0, S.W, S.H); ctx.restore();
  }

  /* ================= Les modèles ================= */
  const TPL = {};

  // Victoire : photo, gros titre, nom du coureur, course
  TPL.victoire = {
    nom: 'Victoire', desc: 'Une photo, un gros titre', photos: 1,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Victoire !' },
      { key: 'coureur', label: 'Coureur', def: 'Léo Martin' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
      { key: 'jour', label: 'Date de la course (vide = aujourd’hui au palmarès)', def: '', type: 'date' },
    ],
    draw(S) {
      const { ctx, H, s, m, bw } = S;
      background(S, 0, 'bas');
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      ctx.fillStyle = 'rgba(255,255,255,.82)'; shadow(ctx, s);
      if (S.t('course')) { label(S, S.t('course'), m, y, 34 * s, { max: bw, weight: 600 }); y -= 34 * s + 34 * s; }
      ctx.fillStyle = '#fff';
      if (S.t('coureur')) { fitCaps(ctx, S.t('coureur'), m, y, 78 * s, bw, 'left', 800); y -= 78 * s + 34 * s; }
      shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 40 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const top = S.land ? S.ty + S.lg + 20 * s : H * 0.3;
      stackAuto(ctx, S.t('titre'), { x: m, y: top, w: bw, h: Math.max(80 * s, y - top) }, { anchor: 'bottom', align: 'left', max: 330 * s });
      shadow(ctx, s, false);
      front(S);
      watermark(S);
    },
  };

  // Affiche / date : nom de la course, date en grand, ligne d'infos
  TPL.affiche = {
    nom: 'Affiche', desc: 'Date, annonce de course', photos: 1,
    fields: [
      { key: 'haut', label: 'Au-dessus', def: 'Prix du Club' },
      { key: 'texte', label: 'Texte principal (une ligne par ligne)', type: 'area', def: 'Les 9 et\n10 mai\n2027' },
      { key: 'bas', label: 'En dessous', def: 'Départ 14h · Place de la Mairie' },
    ],
    draw(S) {
      const { ctx, H, s, m, bw } = S;
      background(S, 0, 'teinte');
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      shadow(ctx, s);
      if (S.t('bas')) { infoLine(S, S.t('bas'), m, y, 36 * s, bw); y -= 36 * s + 30 * s; rule(S, m, y, bw); y -= 44 * s; }
      ctx.fillStyle = '#fff';
      const top = S.land ? S.ty + S.lg + 40 * s : H * 0.3;
      const ph = S.t('haut') ? 56 * s * 1.9 + 34 * s : 0;
      const box = { x: m, y: top + ph, w: bw, h: Math.max(80 * s, y - top - ph) };
      const hh = stack(ctx, autoWrap(ctx, S.t('texte'), box, { max: 250 * s }), box, { anchor: 'bottom', align: 'left', uniform: true, max: 250 * s, lh: 0.92 });
      shadow(ctx, s, false);
      if (S.t('haut')) pill(S, S.t('haut'), m, y - hh - 34 * s - 56 * s * 1.9, 30 * s, bw);
      front(S);
      watermark(S);
    },
  };

  // Merci : un mot géant, une ligne dessous, les partenaires
  TPL.merci = {
    nom: 'Merci', desc: 'Bénévoles, supporters…', photos: 1,
    fields: [
      { key: 'titre', label: 'Grand mot', def: 'Merci' },
      { key: 'sous', label: 'En dessous', def: 'À nos bénévoles' },
      { key: 'place', label: 'Position du texte', type: 'select', def: 'bas', options: [['bas', 'En bas'], ['haut', 'En haut']] },
    ],
    draw(S) {
      const { ctx, W, H, s, m, bw } = S;
      const low = S.t('place') !== 'haut';
      background(S, 0, low ? 'teinte' : 'haut');
      const hasP = (S.club.sponsors || []).some(Boolean) && S.v.sponsors !== false;
      if (low) {
        logoTop(S, S.ty, S.lg, m, 'left');
        let y = S.by;
        const pw = S.club.watermark ? bw - 220 * s : bw;
        if (hasP) { partnersLine(S, y, 'left', m, pw); y -= 24 * s + 26 * s; rule(S, m, y, bw); y -= 46 * s; }
        ctx.fillStyle = '#fff'; shadow(ctx, s);
        if (S.t('sous')) { fitCaps(ctx, S.t('sous'), m, y, 54 * s, bw, 'left', 700); y -= 54 * s + 34 * s; }
        shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 40 * s;
        ctx.fillStyle = '#fff'; shadow(ctx, s);
        const top = S.land ? S.ty + S.lg + 20 * s : H * 0.28;
        stackAuto(ctx, S.t('titre'), { x: m, y: top, w: bw, h: Math.max(80 * s, y - top) }, { anchor: 'bottom', align: 'left', max: 380 * s });
        shadow(ctx, s, false); front(S);
      } else {
        ctx.fillStyle = '#fff'; shadow(ctx, s);
        const big = Math.min(H * 0.26, 340 * s);
        const h = stackAuto(ctx, S.t('titre'), { x: m, y: S.ty, w: S.land ? bw : W - 2 * m, h: big }, { anchor: 'top', align: 'left', max: 380 * s });
        shadow(ctx, s, false); front(S);
        let y = S.ty + h + 40 * s;
        bar(S, m, y, 120); y += 8 * s + 62 * s;
        ctx.fillStyle = '#fff'; shadow(ctx, s);
        if (S.t('sous')) fitCaps(ctx, S.t('sous'), m, y, 54 * s, bw, 'left', 700);
        shadow(ctx, s, false);
        logoTop(S, S.by - S.lg, S.lg, m, 'left');
      }
      watermark(S);
    },
  };

  // Chiffre : un nombre géant, une étiquette, le logo
  TPL.chiffre = {
    nom: 'Chiffre', desc: 'Abonnés, victoires, kilomètres…', photos: 1,
    fields: [
      { key: 'haut', label: 'Au-dessus', def: 'Vous êtes déjà plus de' },
      { key: 'nombre', label: 'Le chiffre', def: '3000' },
      { key: 'bas', label: 'En dessous', def: 'À nous suivre' },
    ],
    draw(S) {
      const { ctx, H, s, m, bw } = S;
      background(S, 0, 'bas');
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      if (S.t('bas')) { fitCaps(ctx, S.t('bas'), m, y, 76 * s, bw, 'left', 800); y -= 76 * s + 30 * s; }
      shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 34 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const top = S.land ? S.ty + S.lg + 10 * s : H * 0.3;
      const ph = S.t('haut') ? 30 * s * 1.9 + 24 * s : 0;
      const box = { x: m, y: top + ph, w: bw, h: Math.max(80 * s, y - top - ph) };
      const hh = stack(ctx, S.t('nombre'), box, { anchor: 'bottom', align: 'left', max: 560 * s, lh: 0.86 });
      shadow(ctx, s, false);
      if (S.t('haut')) pill(S, S.t('haut'), m, y - hh - 24 * s - 30 * s * 1.9, 30 * s, bw);
      front(S);
      watermark(S);
    },
  };

  // Trio : trois portraits côte à côte, noms en bas, titre à gauche
  TPL.trio = {
    nom: 'Trio', desc: 'Trois portraits, un titre', photos: 3,
    fields: [
      { key: 'n1', label: 'Portrait 1', def: 'Léo Martin' },
      { key: 'n2', label: 'Portrait 2', def: 'Hugo Petit' },
      { key: 'n3', label: 'Portrait 3', def: 'Noé Durand' },
      { key: 'sur', label: 'Au-dessus du titre', def: 'Saison 2027' },
      { key: 'titre', label: 'Titre', def: 'Nos leaders' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      const gap = 4 * s; const cw = (W - gap * 2) / 3;
      const noPhoto = S.ph && !S.imgs.some(Boolean);
      ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        const x = i * (cw + gap); const img = S.imgs[i];
        if (!img) hit('@photo', x, 0, cw, H, { i, empty: true });
        if (img) cover(ctx, img, x, 0, cw, H, S.P[i]); else if (S.ph) placeholder(ctx, x, 0, cw, H); else backdrop(ctx, x, 0, cw, H, S.c1, S.c2);
      }
      const mode = S.style.overlay === 'auto' ? 'bas' : S.style.overlay;
      if (mode === 'flou' && !noPhoto) zoomBlur(ctx, W, H, W / 2, H * 0.55, 0.5);
      if (noPhoto) overlay(ctx, 0, 0, W, H, mode === 'haut' ? 'haut' : 'bas', '#14161c', 0.7);
      else overlay(ctx, 0, 0, W, H, mode, S.col, S.imgs.some(Boolean) ? S.style.force : S.style.force * 0.6, S.c1, false);
      // fins séparateurs
      ctx.fillStyle = 'rgba(8,10,16,.55)'; for (let i = 1; i < 3; i++) ctx.fillRect(i * cw + (i - 1) * gap - 0.5, 0, gap + 1, H);
      logoTop(S, S.ty, S.lg, m, 'left');
      // noms, en bas de chaque portrait
      const nh = 120 * s; const by = S.by;
      for (let i = 0; i < 3; i++) {
        const x = i * (cw + gap) + (i === 0 ? m : 28 * s); const mw = cw - (i === 0 ? m : 28 * s) - 16 * s;
        const parts = (S.t(`n${i + 1}`) || '').trim().split(/\s+/).filter(Boolean);
        const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
        const last = parts.length > 1 ? parts[parts.length - 1] : (parts[0] || '');
        shadow(ctx, s); ctx.fillStyle = '#fff';
        fitCaps(ctx, last, x, by, 58 * s, mw, 'left', 800);
        if (first) { ctx.fillStyle = 'rgba(255,255,255,.82)'; fitCaps(ctx, first, x, by - 58 * s - 10 * s, 32 * s, mw, 'left', 500); }
        shadow(ctx, s, false);
      }
      let y = by - nh - 24 * s;
      rule(S, m, y, W - 2 * m); y -= 46 * s;
      const top = S.land ? S.ty + S.lg + 20 * s : H * 0.3;
      const ph = S.t('sur') ? 30 * s * 1.9 + 24 * s : 0;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const box = { x: m, y: top + ph, w: W - 2 * m, h: Math.max(60 * s, y - top - ph) };
      const hh = stackAuto(ctx, S.t('titre'), box, { anchor: 'bottom', align: 'left', max: 230 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), m, y - hh - 24 * s - 30 * s * 1.9, 30 * s, W - 2 * m);
      watermark(S);
    },
  };

  // Partenaires : photo, grand mot à gauche, logos sur des tuiles blanches arrondies
  TPL.partenaires = {
    nom: 'Partenaires', desc: 'Remercier les sponsors', photos: 1,
    fields: [
      { key: 'titre', label: 'Grand mot', def: 'Merci' },
      { key: 'sous', label: 'En dessous', def: 'À nos partenaires et collectivités !' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      const k = Math.min(1, S.style.force * 1.3);
      if (S.land) { ctx.fillStyle = shade(S.col, 0.3, 0.3 * k); ctx.fillRect(0, 0, W, H); }
      else ramp(ctx, 0, H * 0.3, W, H * 0.7, [[0, shade(S.col, 0.3, 0)], [0.5, shade(S.col, 0.35, 0.35 * k)], [1, shade(S.col, 0.45, 0.5 * k)]]);
      logoTop(S, S.ty, S.lg, m, 'left');
      const logos = S.partnerLogos.filter(Boolean).slice(0, 15);
      const names = (S.club.sponsors || []).filter(Boolean).slice(0, 12);
      const useLogos = logos.length > 0;
      const items = useLogos ? logos : (names.length ? names : ['Tes partenaires ici']);
      const n = items.length;
      const L = S.land
        ? { tx: m, tw: W * 0.38 - m, rx: W * 0.42, rw: W - W * 0.42 - m, ry0: S.ty, ry1: S.by }
        : { tx: m, tw: W - 2 * m, rx: m, rw: W - 2 * m, ry0: S.by - H * 0.4, ry1: S.by };
      const gap = 16 * s;
      let cols;
      if (useLogos) cols = S.land ? (n <= 2 ? n : n <= 4 ? 2 : n <= 9 ? 3 : 4) : (n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4);
      else cols = (S.land ? n > 5 : n > 1) ? 2 : 1;
      const rows = Math.ceil(n / cols);
      const tw = (L.rw - gap * (cols - 1)) / cols;
      const th = Math.max(20 * s, Math.min(useLogos ? Math.min(tw * 0.62, 190 * s) : 96 * s, (L.ry1 - L.ry0 - gap * (rows - 1)) / rows));
      const y0 = L.ry1 - (rows * th + (rows - 1) * gap);
      hit('@partners', L.rx, y0, L.rw, L.ry1 - y0);
      HK = '@partners';
      items.forEach((it, i) => {
        const row = Math.floor(i / cols); const inRow = row === rows - 1 ? n - row * cols : cols;
        const x = L.rx + (L.rw - (inRow * tw + (inRow - 1) * gap)) / 2 + (i - row * cols) * (tw + gap);
        const y = y0 + row * (th + gap); const r = Math.min(18 * s, th / 2);
        ctx.save();
        if (useLogos) { ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 24 * s; ctx.shadowOffsetY = 6 * s; ctx.fillStyle = '#fff'; } else ctx.fillStyle = 'rgba(8,10,16,.62)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, tw, th, r) : ctx.rect(x, y, tw, th); ctx.fill(); ctx.restore();
        if (useLogos) {
          const p = Math.min(18 * s, th * 0.16);
          const q = Math.min((tw - 2 * p) / it.width, (th - 2 * p) / it.height);
          ctx.drawImage(it, x + (tw - it.width * q) / 2, y + (th - it.height * q) / 2, it.width * q, it.height * q);
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.stroke();
          ctx.fillStyle = '#fff'; fitCaps(ctx, it, x + 28 * s, y + th / 2 + th * 0.2, th * 0.5, tw - 56 * s, 'left', 800);
        }
      });
      HK = null;
      // texte : titre, barre, phrase
      let y = S.land ? S.by : y0 - 44 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      if (S.t('sous')) { fitCaps(ctx, S.t('sous'), L.tx, y, 50 * s, L.tw, 'left', 700); y -= 50 * s + 34 * s; }
      shadow(ctx, s, false); bar(S, L.tx, y - 8 * s, 120); y -= 8 * s + 40 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const top = S.land ? S.ty + S.lg + 20 * s : S.ty + S.lg + 20 * s;
      stackAuto(ctx, S.t('titre'), { x: L.tx, y: top, w: L.tw, h: Math.max(80 * s, y - top) }, { anchor: 'bottom', align: 'left', max: 330 * s });
      shadow(ctx, s, false);
      watermark(S);
    },
  };

  // Podium (avec le classement collé)
  TPL.podium = {
    nom: 'Podium', desc: 'À partir du classement', photos: 1, ranking: true,
    fields: [
      { key: 'titre', label: 'Titre (automatique si vide)', def: '' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
      { key: 'jour', label: 'Date de la course (vide = aujourd’hui au palmarès)', def: '', type: 'date' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'teinte');
      if (S.land) { ctx.fillStyle = shade(S.col, 0.4, 0.4 * Math.min(1, S.style.force * 1.3)); ctx.fillRect(0, 0, W, H); }
      logoTop(S, S.ty, S.lg, m, 'left');
      const rk = podiumOf(parseRanking(S.v.paste, S.club.riders, S.club.club));
      const top3 = [2, 1, 3].map((r) => rk.find((e) => e.rank === r));
      let title = S.t('titre');
      if (!title) title = rk.some((e) => e.rank === 1 && e.club) ? 'Victoire !' : rk.some((e) => e.rank <= 3 && e.club) ? 'Sur le podium !' : 'Le podium';
      // zone des marches : en bas (portrait) ou à droite (paysage)
      const area = S.land ? { x: W * 0.44, w: W - W * 0.44 - m } : { x: m, w: W - 2 * m };
      const base = S.by; const gap = 14 * s; const cw = (area.w - 2 * gap) / 3;
      const tw = S.land ? W * 0.36 - m : W - 2 * m;
      const h1 = S.land ? H * 0.46 : Math.min(H * 0.2, 290 * s);
      const pillH = S.t('course') ? 28 * s * 1.9 + 28 * s : 0;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const th = S.land ? H * 0.3 : Math.min(H * 0.12, 170 * s);
      const tBottom = S.land ? S.by : base - h1 - 150 * s;
      const tTop = S.land ? S.ty + S.lg + 40 * s : tBottom - th;
      const hh = stackAuto(ctx, title, { x: m, y: S.land ? tTop + pillH : tTop, w: tw, h: th }, { anchor: S.land ? 'top' : 'bottom', align: 'left', max: 190 * s });
      shadow(ctx, s, false);
      if (S.t('course')) pill(S, S.t('course'), m, S.land ? tTop : tBottom - hh - pillH + 6 * s, 28 * s, tw);
      const hs = [h1 * 0.72, h1, h1 * 0.56];
      top3.forEach((e, i) => {
        const x = area.x + i * (cw + gap); const h = hs[i]; const y = base - h;
        const first = i === 1; const r = 16 * s;
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        if (first) { g.addColorStop(0, S.c1); g.addColorStop(1, shade(S.c1, 0.4, 0.95)); } else { g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, cw, h, [r, r, 0, 0]) : ctx.rect(x, y, cw, h); ctx.fill();
        ctx.fillStyle = first ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.35)'; ctx.fillRect(x + r * 0.5, y, cw - r, Math.max(2, 3 * s));
        const ns = Math.min(cw * 0.62, h * 0.62);
        ctx.fillStyle = first && lum(S.c1) > 0.33 ? '#0b0d12' : '#fff'; ctx.globalAlpha = first ? 1 : 0.85;
        T(ctx, ns, 900); ctx.textAlign = 'center'; ctx.fillText(String([2, 1, 3][i]), x + cw / 2, y + ns * 1.02 + 14 * s); ctx.globalAlpha = 1;
        if (e) {
          ctx.fillStyle = '#fff'; ctx.globalAlpha = e.club ? 1 : 0.72; shadow(ctx, s);
          T(ctx, 30 * s, 600, false); ctx.textAlign = 'center'; ctx.fillText((e.first || '').toUpperCase(), x + cw / 2, y - 60 * s);
          fitCaps(ctx, e.last, x + cw / 2, y - 16 * s, 54 * s, cw - 4 * s, 'center', 800);
          shadow(ctx, s, false); ctx.globalAlpha = 1;
        }
        ctx.textAlign = 'left';
      });
      if (!rk.length && HIT) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.textAlign = 'center'; ctx.fillText('Colle le classement pour remplir le podium', area.x + area.w / 2, base - h1 - 90 * s); ctx.textAlign = 'left'; }
      watermark(S);
    },
  };

  // Résultats (tes coureurs dans le classement)
  TPL.resultats = {
    nom: 'Résultats', desc: 'Tes coureurs classés', photos: 1, ranking: true,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Nos résultats' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
      { key: 'jour', label: 'Date de la course (vide = aujourd’hui au palmarès)', def: '', type: 'date' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      // voile plus profond : les lignes de classement doivent rester lisibles
      if (S.land) { ctx.fillStyle = shade(S.col, 0.3, 0.3 * Math.min(1, S.style.force * 1.3)); ctx.fillRect(0, 0, W, H); }
      else ramp(ctx, 0, H * 0.28, W, H * 0.72, [[0, shade(S.col, 0.3, 0)], [0.5, shade(S.col, 0.35, 0.4 * Math.min(1, S.style.force * 1.3))], [1, shade(S.col, 0.45, 0.5 * Math.min(1, S.style.force * 1.3))]]);
      logoTop(S, S.ty, S.lg, m, 'left');
      // Depuis Mon épreuve (full) : tout le classement du départ, 10 lignes au plus.
      // Sinon : les coureurs du club d'abord, 7 lignes au plus.
      let rows = S.v.full ? parseRanking(S.v.paste, S.club.riders, S.club.club) : parseRanking(S.v.paste, S.club.riders, S.club.club).filter((e) => e.club);
      if (!rows.length) rows = parseRanking(S.v.paste, S.club.riders, S.club.club).slice(0, 5);
      rows = rows.slice(0, S.v.full ? 10 : 7);
      const L = S.land
        ? { tx: m, tw: W * 0.4 - m, rx: W * 0.44, rw: W - W * 0.44 - m, ry0: S.ty, ry1: S.by }
        : { tx: m, tw: W - 2 * m, rx: m, rw: W - 2 * m, ry0: 0, ry1: S.by };
      const n = Math.max(rows.length, 3);
      // Lignes moins hautes quand la liste est longue, pour laisser la place au titre
      const rh = S.land ? Math.min(104 * s, (L.ry1 - L.ry0) / n) : Math.min(112 * s, 1500 * s / n, S.v.full ? (S.by - S.ty - S.lg - 330 * s) / n : Infinity);
      const gapR = 12 * s; const listH = rows.length * rh;
      const y0 = L.ry1 - listH;
      // titre
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const titleBottom = S.land ? S.by : y0 - 44 * s;
      const th = S.land ? H * 0.3 : Math.min(H * 0.12, 170 * s);
      const pillH = S.t('course') ? 28 * s * 1.9 + 28 * s : 0;
      const ttop = S.land ? S.ty + S.lg + 40 * s : Math.max(S.ty + S.lg + 20 * s, titleBottom - th - pillH);
      const hh = stackAuto(ctx, S.t('titre'), { x: L.tx, y: ttop + pillH, w: L.tw, h: S.land ? th : titleBottom - ttop - pillH }, { anchor: S.land ? 'top' : 'bottom', align: 'left', max: 170 * s });
      shadow(ctx, s, false);
      if (S.t('course')) pill(S, S.t('course'), L.tx, S.land ? ttop : titleBottom - hh - pillH + 0, 28 * s, L.tw);
      rows.forEach((e, i) => {
        const y = y0 + i * rh; const h = rh - gapR; const x = L.rx; const w = L.rw;
        const r = Math.min(16 * s, h / 2);
        ctx.fillStyle = e.club ? 'rgba(8,10,16,.62)' : 'rgba(8,10,16,.5)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.stroke();
        // pastille de rang
        const bs = h - 20 * s; const bx = x + 10 * s; const by = y + 10 * s;
        const top = e.rank <= 3;
        ctx.fillStyle = top ? S.c1 : 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bs, bs, r * 0.7) : ctx.rect(bx, by, bs, bs); ctx.fill();
        ctx.fillStyle = top && lum(S.c1) > 0.33 ? '#0b0d12' : '#fff';
        const rs = bs * 0.74; T(ctx, rs, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(String(e.rank), bx + bs / 2, by + bs / 2 + rs * 0.33); ctx.textAlign = 'left';
        // nom et catégorie
        const nx = bx + bs + 26 * s;
        const right = (e.cat || (e.team && !e.club ? e.team : '')) || '';
        let rw = 0;
        if (right) { ctx.fillStyle = 'rgba(255,255,255,.7)'; rw = label(S, right, x + w - 26 * s, y + h / 2 + h * 0.1, h * 0.26, { max: w * 0.3, align: 'right', weight: 600, sp: 0.12 }); }
        ctx.fillStyle = '#fff';
        const nameW = x + w - nx - 26 * s - (rw ? rw + 24 * s : 0);
        const fs = h * 0.56; let z = fs; const first = (e.first || '').toUpperCase(); const last = (e.last || '').toUpperCase();
        for (; z > 10; z -= 1) { T(ctx, z, 500); const a1 = ctx.measureText(first ? `${first} ` : '').width; T(ctx, z, 800); if (a1 + ctx.measureText(last).width <= nameW) break; }
        T(ctx, z, 500); const fw = ctx.measureText(first ? `${first} ` : '').width;
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(first ? `${first} ` : '', nx, y + h / 2 + z * 0.34);
        T(ctx, z, 800); ctx.fillStyle = '#fff'; ctx.fillText(last, nx + fw, y + h / 2 + z * 0.34);
      });
      if (!rows.length && HIT) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.fillText('Colle le classement : tes coureurs seront repérés', L.rx, y0 + 60 * s); }
      watermark(S);
    },
  };

  // Engagés du week-end : titre à gauche, liste de coureurs en lignes translucides
  TPL.engages = {
    nom: 'Engagés', desc: 'Qui court ce week-end', photos: 1,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Ce week-end' },
      { key: 'course', label: 'Course', def: 'Prix du Club · Dimanche 9 mai' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      const k = Math.min(1, S.style.force * 1.3);
      if (S.land) { ctx.fillStyle = shade(S.col, 0.3, 0.3 * k); ctx.fillRect(0, 0, W, H); }
      else ramp(ctx, 0, H * 0.28, W, H * 0.72, [[0, shade(S.col, 0.3, 0)], [0.5, shade(S.col, 0.35, 0.4 * k)], [1, shade(S.col, 0.45, 0.5 * k)]]);
      logoTop(S, S.ty, S.lg, m, 'left');
      // Depuis Mon épreuve : la liste des engagés du départ (20 au plus, sur deux colonnes)
      const chosen = Array.isArray(S.v.list) && S.v.list.length ? S.v.list.slice(0, 20)
        : (S.club.riders || []).filter((r) => (S.v.selected || []).includes(`${r.first}|${r.last}`)).slice(0, 14);
      const n = chosen.length;
      const L = S.land
        ? { tx: m, tw: W * 0.36 - m, rx: W * 0.4, rw: W - W * 0.4 - m, ry0: S.ty, ry1: S.by }
        : { tx: m, tw: W - 2 * m, rx: m, rw: W - 2 * m, ry0: S.ty + S.lg + H * 0.3, ry1: S.by };
      const avail = L.ry1 - L.ry0; const gapR = 12 * s;
      const cols = n > 1 && avail / n < 78 * s ? 2 : 1;
      const per = Math.max(1, Math.ceil(n / cols));
      const rh = Math.min(104 * s, avail / Math.max(per, 3));
      const listH = per * rh - gapR; const y0 = L.ry1 - listH;
      const cgap = 16 * s; const cw = (L.rw - cgap * (cols - 1)) / cols;
      // titre
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const titleBottom = S.land ? S.by : y0 - 44 * s;
      const th = S.land ? H * 0.3 : Math.min(H * 0.12, 170 * s);
      const pillH = S.t('course') ? 28 * s * 1.9 + 28 * s : 0;
      const ttop = S.land ? S.ty + S.lg + 40 * s : Math.max(S.ty + S.lg + 20 * s, titleBottom - th - pillH);
      const hh = stackAuto(ctx, S.t('titre'), { x: L.tx, y: ttop + pillH, w: L.tw, h: S.land ? th : titleBottom - ttop - pillH }, { anchor: S.land ? 'top' : 'bottom', align: 'left', max: 170 * s });
      shadow(ctx, s, false);
      if (S.t('course')) pill(S, S.t('course'), L.tx, S.land ? ttop : titleBottom - hh - pillH, 28 * s, L.tw);
      chosen.forEach((r, i) => {
        const c = Math.floor(i / per); const row = i % per;
        const x = L.rx + c * (cw + cgap); const y = y0 + row * rh; const h = rh - gapR;
        const rr = Math.min(16 * s, h / 2);
        ctx.fillStyle = 'rgba(8,10,16,.62)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, cw, h, rr) : ctx.rect(x, y, cw, h); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.stroke();
        // fine barre d'accent à gauche
        ctx.fillStyle = lift(S.c1);
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 14 * s, y + h * 0.22, 6 * s, h * 0.56, 3 * s) : ctx.rect(x + 14 * s, y + h * 0.22, 6 * s, h * 0.56); ctx.fill();
        const nx = x + 40 * s;
        let rw = 0; const cat = cols === 1 ? (r.cat || '') : '';
        if (cat) { ctx.fillStyle = 'rgba(255,255,255,.7)'; rw = label(S, cat, x + cw - 26 * s, y + h / 2 + h * 0.1, h * 0.26, { max: cw * 0.3, align: 'right', weight: 600, sp: 0.12 }); }
        const nameW = x + cw - nx - 22 * s - (rw ? rw + 24 * s : 0);
        const first = (r.first || '').toUpperCase(); const last = (r.last || '').toUpperCase();
        let z = h * 0.56;
        for (; z > 10; z -= 1) { T(ctx, z, 500); const a1 = ctx.measureText(first ? `${first} ` : '').width; T(ctx, z, 800); if (a1 + ctx.measureText(last).width <= nameW) break; }
        T(ctx, z, 500); const fw = ctx.measureText(first ? `${first} ` : '').width;
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(first ? `${first} ` : '', nx, y + h / 2 + z * 0.34);
        T(ctx, z, 800); ctx.fillStyle = '#fff'; ctx.fillText(last, nx + fw, y + h / 2 + z * 0.34);
      });
      if (!n && HIT) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.textAlign = 'left'; ctx.fillText('Coche les coureurs engagés', L.rx, L.ry1 - 20 * s); }
      watermark(S);
    },
  };

  // Texte courant sur plusieurs lignes, à la plus grande taille qui tient dans la boîte ; renvoie la hauteur
  function para(ctx, text, box, o = {}) {
    const font = o.font || ((z) => X(ctx, z, o.weight || 600));
    const up = (t) => (o.upper ? t.toUpperCase() : t);
    const lh = o.lh || 1.22;
    const blocks = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
    if (!blocks.length) return 0;
    const layout = (z) => {
      font(z); const out = [];
      blocks.forEach((b) => {
        let line = '';
        b.split(/\s+/).forEach((w) => {
          const t = line ? `${line} ${w}` : w;
          if (line && ctx.measureText(up(t)).width > box.w) { out.push(line); line = w; } else line = t;
        });
        if (line) out.push(line);
      });
      return out;
    };
    let z = o.max || 60; let lines = layout(z);
    while (z > 12 && (lines.length * z * lh > box.h || lines.some((l) => ctx.measureText(up(l)).width > box.w))) { z -= 1; lines = layout(z); }
    const total = lines.length * z * lh;
    let y = o.anchor === 'bottom' ? box.y + box.h - total : o.anchor === 'center' ? box.y + (box.h - total) / 2 : box.y;
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
    const x = o.align === 'center' ? box.x + box.w / 2 : box.x;
    lines.forEach((l) => { y += z * lh; font(z); ctx.fillText(up(l), x, y - z * (lh - 1) - z * 0.12); });
    ctx.textAlign = 'left';
    return total;
  }
  // Voile plus profond sur le bas (listes, textes longs)
  function deepen(S, from = 0.28) {
    const { ctx, W, H } = S; const k = Math.min(1, S.style.force * 1.3);
    if (S.land) { ctx.fillStyle = shade(S.col, 0.3, 0.3 * k); ctx.fillRect(0, 0, W, H); }
    else ramp(ctx, 0, H * from, W, H * (1 - from), [[0, shade(S.col, 0.3, 0)], [0.5, shade(S.col, 0.35, 0.4 * k)], [1, shade(S.col, 0.45, 0.55 * k)]]);
  }
  function tile(S, x, y, w, h, accent) {
    const { ctx, s } = S; const r = Math.min(16 * s, h / 2);
    ctx.fillStyle = 'rgba(8,10,16,.62)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.stroke();
    if (accent) { ctx.fillStyle = lift(S.c1); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 14 * s, y + h * 0.22, 6 * s, h * 0.56, 3 * s) : ctx.rect(x + 14 * s, y + h * 0.22, 6 * s, h * 0.56); ctx.fill(); }
  }

  // Bienvenue : une nouvelle recrue
  TPL.bienvenue = {
    nom: 'Bienvenue', desc: 'Une nouvelle recrue', photos: 1,
    fields: [
      { key: 'sur', label: 'Au-dessus du titre', def: 'Nouvelle recrue' },
      { key: 'titre', label: 'Titre', def: 'Bienvenue' },
      { key: 'coureur', label: 'Coureur', def: 'Hugo Petit' },
      { key: 'info', label: 'En dessous', def: 'U19 · Arrive de l’AC Voisin' },
    ],
    draw(S) {
      const { ctx, H, s, m, bw } = S;
      background(S, 0, 'bas');
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      shadow(ctx, s);
      if (S.t('info')) { infoLine(S, S.t('info'), m, y, 34 * s, bw); y -= 34 * s + 34 * s; }
      ctx.fillStyle = '#fff';
      if (S.t('coureur')) { fitCaps(ctx, S.t('coureur'), m, y, 96 * s, bw, 'left', 800); y -= 96 * s + 34 * s; }
      shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 40 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const top = S.land ? S.ty + S.lg + 20 * s : H * 0.3;
      const ph = S.t('sur') ? 30 * s * 1.9 + 24 * s : 0;
      const hh = stackAuto(ctx, S.t('titre'), { x: m, y: top + ph, w: bw, h: Math.max(80 * s, y - top - ph) }, { anchor: 'bottom', align: 'left', max: 300 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), m, y - hh - 24 * s - 30 * s * 1.9, 30 * s, bw);
      front(S);
      watermark(S);
    },
  };

  // Citation : les mots d'un coureur après la course
  TPL.citation = {
    nom: 'Citation', desc: 'Les mots d’un coureur', photos: 1,
    fields: [
      { key: 'texte', label: 'Citation', type: 'area', def: 'Une course parfaite. L’équipe a été énorme du début à la fin, cette victoire est pour eux.' },
      { key: 'auteur', label: 'Qui parle', def: 'Léo Martin' },
      { key: 'role', label: 'En dessous', def: 'Vainqueur du GP de la Ville' },
    ],
    draw(S) {
      const { ctx, W, H, s, m, bw } = S;
      background(S, 0, 'bas');
      deepen(S, 0.2);
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      ctx.fillStyle = 'rgba(255,255,255,.78)'; shadow(ctx, s);
      if (S.t('role')) { label(S, S.t('role'), m, y, 30 * s, { max: bw, weight: 600 }); y -= 30 * s + 26 * s; }
      ctx.fillStyle = '#fff';
      if (S.t('auteur')) { fitCaps(ctx, S.t('auteur'), m, y, 64 * s, bw, 'left', 800); y -= 64 * s + 30 * s; }
      shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 44 * s;
      const top = S.land ? S.ty + S.lg + 120 * s : H * 0.34;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const qh = para(ctx, S.t('texte'), { x: m, y: top, w: bw, h: Math.max(80 * s, y - top) }, { anchor: 'bottom', max: 78 * s, lh: 1.08, upper: true, font: (z) => T(ctx, z, 800) });
      shadow(ctx, s, false);
      // grand guillemet aux couleurs du club
      const gz = Math.min(300 * s, W * 0.28);
      ctx.fillStyle = lift(S.c1); ctx.font = `700 ${Math.round(gz)}px Georgia, 'Times New Roman', serif`;
      ctx.fillText('“', m - gz * 0.04, y - qh + gz * 0.3 - 12 * s);
      watermark(S);
    },
  };

  // Bilan : trois chiffres de la saison
  TPL.bilan = {
    nom: 'Bilan', desc: 'Trois chiffres de la saison', photos: 1,
    fields: [
      { key: 'sur', label: 'Au-dessus du titre', def: 'Saison 2026' },
      { key: 'titre', label: 'Titre', def: 'Le bilan' },
      { key: 'n1', label: 'Chiffre 1', def: '12' }, { key: 'l1', label: 'Légende 1', def: 'Victoires' },
      { key: 'n2', label: 'Chiffre 2', def: '31' }, { key: 'l2', label: 'Légende 2', def: 'Podiums' },
      { key: 'n3', label: 'Chiffre 3', def: '64' }, { key: 'l3', label: 'Légende 3', def: 'Top 10' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      deepen(S);
      logoTop(S, S.ty, S.lg, m, 'left');
      const items = [1, 2, 3].map((i) => [S.t(`n${i}`), S.t(`l${i}`)]).filter(([n]) => n);
      const L = S.land
        ? { tx: m, tw: W * 0.4 - m, rx: W * 0.46, rw: W - W * 0.46 - m, ry0: S.ty, ry1: S.by }
        : { tx: m, tw: W - 2 * m, rx: m, rw: W - 2 * m, ry0: H * 0.5, ry1: S.by };
      const gap = 14 * s; const n = Math.max(items.length, 1);
      const rh = Math.min(S.land ? 200 * s : 150 * s, (L.ry1 - L.ry0 - gap * (n - 1)) / n);
      const y0 = L.ry1 - (items.length * rh + (items.length - 1) * gap);
      items.forEach(([num, lab], i) => {
        const y = y0 + i * (rh + gap);
        tile(S, L.rx, y, L.rw, rh, false);
        const nw = L.rw * 0.42;
        ctx.fillStyle = lift(S.c1);
        stack(ctx, num, { x: L.rx + 30 * s, y: y + rh * 0.14, w: nw - 40 * s, h: rh * 0.74 }, { anchor: 'center', align: 'left', max: rh * 0.8, lh: 1 });
        ctx.fillStyle = '#fff';
        fitCaps(ctx, lab, L.rx + nw + 10 * s, y + rh / 2 + rh * 0.13, rh * 0.36, L.rw - nw - 40 * s, 'left', 800);
      });
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const tb = S.land ? S.by : y0 - 44 * s;
      const ph = S.t('sur') ? 30 * s * 1.9 + 24 * s : 0;
      const top = S.land ? S.ty + S.lg + 40 * s : S.ty + S.lg + 30 * s;
      const tH = Math.max(80 * s, S.land ? H * 0.4 : Math.min(220 * s, tb - top - ph));
      const hh = stackAuto(ctx, S.t('titre'), { x: L.tx, y: S.land ? top + ph : tb - tH, w: L.tw, h: tH }, { anchor: S.land ? 'top' : 'bottom', align: 'left', max: 220 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), L.tx, S.land ? top : tb - hh - 24 * s - 30 * s * 1.9, 30 * s, L.tw);
      watermark(S);
    },
  };

  // Programme : les prochaines courses, une par ligne
  TPL.programme = {
    nom: 'Programme', desc: 'Les prochaines courses', photos: 1,
    fields: [
      { key: 'sur', label: 'Au-dessus du titre', def: 'Mars 2027' },
      { key: 'titre', label: 'Titre', def: 'Au programme' },
      { key: 'liste', label: 'Courses (une par ligne : date · course)', type: 'area', def: 'Sam. 14 · GP de Plélan\nDim. 15 · Boucles de la Rance\nDim. 22 · Prix de Dinan\nDim. 29 · Ronde de l’Argoat' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      deepen(S);
      logoTop(S, S.ty, S.lg, m, 'left');
      const rows = S.t('liste').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8).map((l) => {
        const p = l.split(/\s*[·•|–-]\s+|\s+[·•|–-]\s*/);
        return p.length > 1 ? [p[0], p.slice(1).join(' · ')] : ['', l];
      });
      const L = S.land
        ? { tx: m, tw: W * 0.36 - m, rx: W * 0.4, rw: W - W * 0.4 - m, ry0: S.ty, ry1: S.by }
        : { tx: m, tw: W - 2 * m, rx: m, rw: W - 2 * m, ry0: S.ty + S.lg + H * 0.28, ry1: S.by };
      const gap = 12 * s; const n = Math.max(rows.length, 3);
      const rh = Math.min(110 * s, (L.ry1 - L.ry0) / n);
      const y0 = L.ry1 - rows.length * rh + gap;
      const hasDate = rows.some(([d]) => d);
      T(ctx, 100, 800); const dw0 = Math.max(0, ...rows.map(([d]) => ctx.measureText(d.toUpperCase()).width));
      rows.forEach(([d, name], i) => {
        const y = y0 + i * rh; const h = rh - gap;
        tile(S, L.rx, y, L.rw, h, !hasDate);
        let nx = L.rx + 40 * s;
        if (hasDate) {
          const dz = Math.min(h * 0.46, ((L.rw * 0.34) / Math.max(1, dw0)) * 100);
          const dw = (dw0 * dz) / 100 + 36 * s; const r = Math.min(12 * s, h / 2);
          ctx.fillStyle = S.c1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(L.rx + 10 * s, y + 10 * s, dw, h - 20 * s, r) : ctx.rect(L.rx + 10 * s, y + 10 * s, dw, h - 20 * s); ctx.fill();
          ctx.fillStyle = lum(S.c1) > 0.33 ? '#0b0d12' : '#fff';
          if (d) caps(ctx, d, L.rx + 10 * s + dw / 2, y + h / 2 + dz * 0.34, dz, 'center', 800);
          nx = L.rx + 10 * s + dw + 24 * s;
        }
        ctx.fillStyle = '#fff';
        fitCaps(ctx, name, nx, y + h / 2 + h * 0.18, h * 0.5, L.rx + L.rw - nx - 24 * s, 'left', 800);
      });
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const tb = S.land ? S.by : y0 - 44 * s;
      const th = S.land ? H * 0.3 : Math.min(H * 0.12, 170 * s);
      const pillH = S.t('sur') ? 28 * s * 1.9 + 28 * s : 0;
      const ttop = S.land ? S.ty + S.lg + 40 * s : Math.max(S.ty + S.lg + 20 * s, tb - th - pillH);
      const hh = stackAuto(ctx, S.t('titre'), { x: L.tx, y: ttop + pillH, w: L.tw, h: S.land ? th : tb - ttop - pillH }, { anchor: S.land ? 'top' : 'bottom', align: 'left', max: 170 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), L.tx, S.land ? ttop : tb - hh - pillH, 28 * s, L.tw);
      if (!rows.length && HIT) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.fillText('Écris les courses, une par ligne', L.rx, L.ry1 - 20 * s); }
      watermark(S);
    },
  };

  // Info : un message du club (sortie, réunion, changement d'horaire…)
  TPL.info = {
    nom: 'Info club', desc: 'Sortie, réunion, horaire…', photos: 1,
    fields: [
      { key: 'sur', label: 'Étiquette', def: 'Info club' },
      { key: 'titre', label: 'Titre', def: 'Sortie reportée' },
      { key: 'texte', label: 'Message', type: 'area', def: 'À cause de la météo, la sortie de dimanche est décalée à samedi 9h. Départ du local, comme d’habitude.' },
    ],
    draw(S) {
      const { ctx, H, s, m, bw } = S;
      background(S, 0, 'bas');
      deepen(S, 0.24);
      logoTop(S, S.ty, S.lg, m, 'left');
      let y = S.by;
      const top = S.land ? S.ty + S.lg + 30 * s : H * 0.3;
      ctx.fillStyle = 'rgba(255,255,255,.9)'; shadow(ctx, s);
      const th = para(ctx, S.t('texte'), { x: m, y: y - (S.land ? H * 0.28 : H * 0.2), w: bw, h: S.land ? H * 0.28 : H * 0.2 }, { anchor: 'bottom', max: 44 * s, lh: 1.3, weight: 500 });
      y -= th + 36 * s;
      shadow(ctx, s, false); bar(S, m, y - 8 * s, 120); y -= 8 * s + 40 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const ph = S.t('sur') ? 30 * s * 1.9 + 24 * s : 0;
      const hh = stackAuto(ctx, S.t('titre'), { x: m, y: top + ph, w: bw, h: Math.max(80 * s, y - top - ph) }, { anchor: 'bottom', align: 'left', max: 240 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), m, y - hh - 24 * s - 30 * s * 1.9, 30 * s, bw);
      watermark(S);
    },
  };

  // Le club recrute : titre, points forts, contact
  TPL.recrute = {
    nom: 'Recrutement', desc: 'Le club recrute', photos: 1,
    fields: [
      { key: 'sur', label: 'Au-dessus du titre', def: 'Saison 2027' },
      { key: 'titre', label: 'Titre', def: 'Rejoins le club' },
      { key: 'points', label: 'Points forts (un par ligne)', type: 'area', def: 'Toutes catégories, dès 6 ans\nEntraînements mardi et jeudi\nSorties club le dimanche' },
      { key: 'contact', label: 'Contact', def: 'Écris-nous en message privé' },
    ],
    draw(S) {
      const { ctx, W, H, s, m, bw } = S;
      background(S, 0, 'bas');
      deepen(S);
      logoTop(S, S.ty, S.lg, m, 'left');
      const pts = S.t('points').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 5);
      let y = S.by;
      ctx.fillStyle = 'rgba(255,255,255,.82)'; shadow(ctx, s);
      if (S.t('contact')) { label(S, S.t('contact'), m, y, 30 * s, { max: bw, weight: 600 }); y -= 30 * s + 36 * s; }
      shadow(ctx, s, false);
      const rh = Math.min(96 * s, (H * 0.36) / Math.max(pts.length, 3)); const gap = 12 * s;
      const y0 = y - pts.length * rh + gap;
      pts.forEach((p, i) => {
        const ty = y0 + i * rh; const h = rh - gap;
        tile(S, m, ty, bw, h, false);
        // coche aux couleurs du club
        const cz = h * 0.5; const cx = m + 22 * s; const cy = ty + (h - cz) / 2;
        ctx.fillStyle = S.c1; ctx.beginPath(); ctx.arc(cx + cz / 2, cy + cz / 2, cz / 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = lum(S.c1) > 0.33 ? '#0b0d12' : '#fff'; ctx.lineWidth = cz * 0.12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(cx + cz * 0.28, cy + cz * 0.52); ctx.lineTo(cx + cz * 0.44, cy + cz * 0.68); ctx.lineTo(cx + cz * 0.74, cy + cz * 0.36); ctx.stroke();
        ctx.fillStyle = '#fff';
        fitCaps(ctx, p, cx + cz + 22 * s, ty + h / 2 + h * 0.17, h * 0.46, bw - cz - 70 * s, 'left', 700);
      });
      y = (pts.length ? y0 : y) - 44 * s;
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const top = S.land ? S.ty + S.lg + 20 * s : H * 0.24;
      const ph = S.t('sur') ? 30 * s * 1.9 + 24 * s : 0;
      const hh = stackAuto(ctx, S.t('titre'), { x: m, y: top + ph, w: S.land ? W * 0.6 : bw, h: Math.max(80 * s, y - top - ph) }, { anchor: 'bottom', align: 'left', max: 240 * s });
      shadow(ctx, s, false);
      if (S.t('sur')) pill(S, S.t('sur'), m, y - hh - 24 * s - 30 * s * 1.9, 30 * s, bw);
      watermark(S);
    },
  };

  // Ordre d'affichage, et filtres pour trouver le bon modèle
  const LIST = ['victoire', 'podium', 'resultats', 'citation', 'bilan', 'affiche', 'engages', 'programme', 'info', 'bienvenue', 'recrute', 'trio', 'chiffre', 'merci', 'partenaires'];
  const NEW = ['citation', 'bilan', 'programme', 'info', 'bienvenue', 'recrute'];
  const CATS = [
    { id: 'resultats', nom: 'Résultats', tpls: ['victoire', 'podium', 'resultats', 'citation', 'bilan'] },
    { id: 'annonces', nom: 'Annonces', tpls: ['affiche', 'engages', 'programme', 'info'] },
    { id: 'club', nom: 'Vie du club', tpls: ['bienvenue', 'recrute', 'trio', 'chiffre', 'bilan'] },
    { id: 'merci', nom: 'Merci', tpls: ['merci', 'partenaires'] },
  ];

  // Anciens visuels (avant les modèles photo) → modèle équivalent
  // Contenu d'une diapo d'un carrousel (les réglages communs + ceux de la diapo)
  function slide(v, i = 0) {
    const { slides, ...base } = v;
    const sl = Array.isArray(slides) && slides[i] ? slides[i] : null;
    return sl ? { ...base, ...sl } : base;
  }
  function migrate(v) {
    if (Array.isArray(v.slides) && v.slides.length) v = slide(v, 0);
    if (v.tpl && TPL[v.tpl]) return v;
    const map = { podium: 'podium', resultats: 'resultats', engages: 'engages', annonce: 'affiche', jourdecourse: 'affiche', recrutement: 'merci', partenaires: 'partenaires', bilan: 'chiffre' };
    const tpl = map[v.kind] || 'victoire';
    const text = {};
    if (tpl === 'affiche') { text.haut = v.race || ''; text.texte = [dateLong(v.date, true), v.time ? `${v.time.replace(':', 'h')}` : ''].filter(Boolean).join('\n'); text.bas = v.place || ''; }
    if (tpl === 'podium' || tpl === 'resultats') { text.course = [v.race, v.cat].filter(Boolean).join(' · '); text.titre = v.title || (tpl === 'resultats' ? 'Nos résultats' : ''); }
    if (tpl === 'merci') { text.titre = v.title || 'Rejoins le club'; text.sous = v.subtitle || ''; }
    return { ...v, tpl, text: { ...defaults(tpl), ...text }, photos: v.photos || [] };
  }
  function defaults(tpl) {
    const o = {};
    (TPL[tpl] || TPL.victoire).fields.forEach((f) => { o[f.key] = f.def; });
    return o;
  }

  // Aperçu d'un modèle (choix du modèle) : rempli comme un vrai post, aux couleurs du club,
  // avec des photos de course et des noms d'exemple. Les photos et le classement du club passent devant.
  const DEMO = {
    victoire: [['sprint', 0.7]], affiche: [['race', 0.45]], merci: [['groupe', 0.5]], chiffre: [['action', 0.35]],
    trio: [['sprint', 0.72], ['groupe', 0.3], ['race', 0.62]], partenaires: [['peloton', 0.45]],
    podium: [['action', 0.6]], resultats: [['peloton', 0.4]], engages: [['groupe', 0.5]],
    bienvenue: [['sprint', 0.72]], citation: [['action', 0.4]], bilan: [['peloton', 0.5]], programme: [['race', 0.5]],
    info: [['groupe', 0.45]], recrute: [['race', 0.4]],
  };
  const DEMO_RIDERS = [
    { first: 'Léo', last: 'Martin', cat: 'Élite' }, { first: 'Hugo', last: 'Petit', cat: 'Open 1' },
    { first: 'Noé', last: 'Durand', cat: 'U19' }, { first: 'Tom', last: 'Leroy', cat: 'Open 2' },
    { first: 'Jules', last: 'Moreau', cat: 'Open 2' },
  ];
  function sample(id, club, v = {}) {
    const own = (club.riders || []).filter((r) => r.first && r.last);
    const riders = own.length >= 3 ? own : DEMO_RIDERS;
    const name = club.club || 'Mon club';
    const line = (rank, r, team) => `${rank}  ${r.last.toUpperCase()} ${r.first}  ${team}`;
    const paste = [
      line(1, riders[0], name), '2  BERNARD Tom  AC Voisin', line(3, riders[1], name), '4  ROUX Adam  UC Région',
      line(5, riders[2], name), riders[3] ? line(6, riders[3], name) : '', '7  BLANC Paul  EC Ouest',
    ].filter(Boolean).join('\n');
    const hasPhoto = (v.photos || []).some((p) => p && (p.id || p.src));
    const photos = hasPhoto ? v.photos : (DEMO[id] || DEMO.victoire).map(([f, x]) => ({ src: `assets/demo/${f}.jpg`, x }));
    return {
      v: {
        ...v, tpl: id, format: 'post', photos,
        text: { ...defaults(id), ...(v.text || {}) },
        paste: (v.paste || '').trim() ? v.paste : paste,
        selected: (v.selected || []).length ? v.selected : riders.slice(0, 5).map((r) => `${r.first}|${r.last}`),
        style: { overlay: 'auto', color: 'c2', force: 0.65, logoWhite: true, ...(v.style || {}) },
      },
      club: { ...club, riders, watermark: false },
    };
  }

  // Finitions communes à tous les modèles : grain argentique et cadre aux couleurs choisies
  function finish(S) {
    const { ctx, W, H, s, style } = S;
    if (style.grain) grain(ctx, 0, 0, W, H, 0.045);
    const col = lift(S.c1);
    ctx.save(); shadow(ctx, s, false);
    if (style.cadre === 'lisere') {
      const i = 26 * s; ctx.strokeStyle = col; ctx.lineWidth = 4 * s; ctx.strokeRect(i, i, W - i * 2, H - i * 2);
    } else if (style.cadre === 'bande') {
      const b = 18 * s; ctx.fillStyle = col;
      ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H);
    } else if (style.cadre === 'coins') {
      const i = 26 * s; const l = 70 * s; ctx.strokeStyle = col; ctx.lineWidth = 6 * s; ctx.lineCap = 'square';
      [[i, i, 1, 1], [W - i, i, -1, 1], [i, H - i, 1, -1], [W - i, H - i, -1, -1]].forEach(([x, y, dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(x, y + l * dy); ctx.lineTo(x, y); ctx.lineTo(x + l * dx, y); ctx.stroke();
      });
    }
    ctx.restore();
  }

  // Suivi du texte dessiné : chaque ligne est rattachée au champ qu'elle affiche
  function track(S, scale) {
    const { ctx, v } = S;
    const tpl = TPL[v.tpl] || TPL.victoire;
    const N = (t) => String(t || '').toUpperCase().replace(/\s+/g, ' ').trim();
    const keys = tpl.fields.filter((f) => f.type !== 'select').map((f) => f.key);
    const vals = Object.fromEntries(keys.map((k) => [k, N((v.text || {})[k])]));
    const list = tpl.ranking || v.tpl === 'engages';
    const listKey = tpl.ranking ? '@ranking' : '@engages';
    const listTxt = N(`${v.paste || ''} ${(S.club.riders || []).map((r) => `${r.first} ${r.last}`).join(' ')}`);
    const keyOf = (txt) => {
      if (HK) return HK === '@none' ? null : HK;
      const d = N(txt);
      if (!d) return null;
      const own = keys.filter((k) => vals[k] && (vals[k] === d || (d.length >= 2 && vals[k].includes(d))));
      if (own.length) return own.includes(LASTK) ? LASTK : own[0];
      if (list && listTxt.includes(d)) return listKey;
      if (LASTK && keys.includes(LASTK) && !vals[LASTK]) return LASTK; // texte automatique (champ vide)
      return list ? listKey : null;
    };
    const wrap = (orig) => function (txt, x, y, ...rest) {
      orig.call(this, txt, x, y, ...rest);
      const k = keyOf(GRP ?? txt);
      if (!k) return;
      const mt = this.measureText(txt); const m = this.getTransform();
      const pts = [[x - mt.actualBoundingBoxLeft, y - mt.actualBoundingBoxAscent], [x + mt.actualBoundingBoxRight, y + mt.actualBoundingBoxDescent]];
      const xs = []; const ys = [];
      [[pts[0][0], pts[0][1]], [pts[1][0], pts[0][1]], [pts[0][0], pts[1][1]], [pts[1][0], pts[1][1]]].forEach(([px, py]) => {
        xs.push((m.a * px + m.c * py + m.e) / scale); ys.push((m.b * px + m.d * py + m.f) / scale);
      });
      const b = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      const last = HIT[HIT.length - 1];
      if (last && last.kind === k && !last.closed) {
        const x1 = Math.max(last.x + last.w, b.x + b.w); const y1 = Math.max(last.y + last.h, b.y + b.h);
        last.x = Math.min(last.x, b.x); last.y = Math.min(last.y, b.y); last.w = x1 - last.x; last.h = y1 - last.y;
      } else hit(k, b.x, b.y, b.w, b.h);
    };
    ctx.fillText = wrap(CanvasRenderingContext2D.prototype.fillText);
    ctx.strokeText = wrap(CanvasRenderingContext2D.prototype.strokeText);
  }

  // scale : 1 = taille réelle (téléchargement), moins pour les miniatures (plus léger et plus rapide)
  // hits : tableau à remplir avec les zones cliquables (aperçu de l'éditeur)
  async function render(canvas, v0, club, scale = 1, hits = null) {
    const v = migrate(v0);
    const S = await prepare(canvas, v, club, scale);
    S.partnerLogos = await Promise.all((club.partnerLogos || []).map(photo));
    S.ctx.clearRect(0, 0, S.W, S.H);
    FT = FONTS[S.style.font] || FONTS.barlow; ITAL = S.style.italic !== false;
    FILT = (FILTERS[S.style.filtre] || FILTERS.naturel).f;
    TSZ = Math.min(1.15, Math.max(0.55, +S.style.titreTaille || 1));
    TCOL = S.style.titreCouleur === 'principale' ? lift(S.c1) : S.style.titreCouleur === 'contour' ? 'contour' : '';
    if (hits) { hits.length = 0; HIT = hits; IMGS = S.imgs; track(S, scale); }
    try { (TPL[v.tpl] || TPL.victoire).draw(S); finish(S); } finally {
      FT = FONTS.barlow; ITAL = true; FILT = ''; TSZ = 1; TCOL = '';
      if (hits) { delete S.ctx.fillText; delete S.ctx.strokeText; hits.W = S.W; hits.H = S.H; }
      HIT = null; HK = null; GRP = null; LASTK = null; IMGS = [];
    }
    return canvas;
  }

  return { FORMATS, FONTS, FILTERS, FRAMES, LOGO_POS, TITLE_COLORS, TPL, LIST, CATS, NEW, render, sample, parseRanking, ordinal, defaults, migrate, slide, season, cap };
})();
