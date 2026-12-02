// KitClub — moteur de visuels (modèles avec photos).
// Dessine sur un <canvas> : photo plein cadre, teinte aux couleurs du club,
// grande typo condensée en italique, logos.

const PCT = (() => {
  const TITLE = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const TEXT = '"Inter", -apple-system, Arial, sans-serif';

  const FORMATS = {
    post: { w: 1080, h: 1350, label: 'Post Instagram', ratio: '4:5' },
    story: { w: 1080, h: 1920, label: 'Story', ratio: '9:16' },
    facebook: { w: 1200, h: 630, label: 'Facebook', ratio: '1,91:1' },
  };

  /* ================= Outils ================= */
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cap = (s) => s.toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase());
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
    if (words.length >= 2) return { first: words.slice(1).join(' '), last: cap(words[0]) };
    return { first: '', last: cap(raw) };
  }
  function parseRanking(text, riders = [], clubName = '') {
    const club = norm(clubName);
    return (text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(\d{1,3})\s*(?:[.)°\-–]|er|e|ème)?\s+(.+)$/i);
      if (!m) return null;
      const parts = m[2].split(/\t+|\s{2,}|\s[-–|]\s|\s*\(/);
      const team = (parts[1] || '').replace(/\)\s*$/, '').trim();
      const l = norm(line);
      const rider = riders.find((r) => new RegExp(`\\b${esc(norm(r.last))}\\b`).test(l));
      const name = rider ? { first: rider.first, last: cap(rider.last) } : splitName(parts[0]);
      return { rank: +m[1], ...name, team, club: !!rider || (club.length > 2 && norm(team).includes(club)), cat: rider ? rider.cat : '' };
    }).filter(Boolean).sort((a, b) => a.rank - b.rank);
  }

  /* ================= Chargements ================= */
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
  const T = (ctx, size, weight = 900, italic = true) => { ctx.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${TITLE}`; };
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
    ctx.drawImage(img, x + (w - iw) * fx, y + (h - ih) * fy, iw, ih);
    ctx.restore();
  }
  // Fond sans photo : dégradé aux couleurs du club, lumière et lignes de vitesse
  function backdrop(ctx, x, y, w, h, c1, c2) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, darken(c2, 0.15)); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const r = ctx.createRadialGradient(x + w * 0.75, y + h * 0.2, 0, x + w * 0.75, y + h * 0.2, w * 0.8);
    r.addColorStop(0, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = w * 0.012;
    for (let i = -6; i < 14; i++) { ctx.beginPath(); ctx.moveTo(x + i * w * 0.12, y + h); ctx.lineTo(x + i * w * 0.12 + h * 0.5, y); ctx.stroke(); }
    ctx.restore();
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
  // Teinte et dégradés par-dessus la photo
  function overlay(ctx, x, y, w, h, mode, col, force, col2) {
    if (mode === 'aucun') return;
    if (mode === 'teinte' || mode === 'flou') {
      // Dégradé de la couleur 1 (en haut) vers la couleur choisie (en bas), en mode « produit »
      const tg = ctx.createLinearGradient(0, y, 0, y + h);
      tg.addColorStop(0, col2 || col); tg.addColorStop(1, col);
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.3 + 0.5 * force;
      ctx.fillStyle = tg; ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.35 * force;
      ctx.fillStyle = col2 || col; ctx.fillRect(x, y, w, h); ctx.restore();
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, rgba(col, 0.55 * force)); g.addColorStop(0.35, rgba(col, 0)); g.addColorStop(0.62, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.92 * force));
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      return;
    }
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (mode === 'haut') { g.addColorStop(0, rgba(col, 0.95 * force)); g.addColorStop(0.55, rgba(col, 0)); }
    else { g.addColorStop(0, rgba(col, 0.45 * force)); g.addColorStop(0.28, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.1 * force)); g.addColorStop(1, rgba(col, 0.97 * force)); }
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }

  // Lignes empilées qui remplissent toute la largeur (« LES 27 ET / 28 FÉVRIER / 2027 »)
  function stack(ctx, text, box, o = {}) {
    const lines = String(text || '').split('\n').map((l) => l.trim().toUpperCase()).filter(Boolean);
    if (!lines.length) return 0;
    const lh = o.lh || 0.9; const cap = o.max || box.h;
    let sizes = lines.map((l) => { T(ctx, 100, o.weight || 900); return Math.min((box.w / Math.max(1, ctx.measureText(l).width)) * 100, cap); });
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
      ctx.fillText(l, x, y - z * 0.1);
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

  // Logo du club en haut, en blanc s'il est détouré ; sinon le nom du club
  function logoTop(S, y, h, x = S.W / 2, align = 'center') {
    const { ctx } = S;
    if (S.logo) {
      let lh = h; let lw = (S.logo.width / S.logo.height) * lh;
      if (lw > S.W * 0.42) { lw = S.W * 0.42; lh = (S.logo.height / S.logo.width) * lw; }
      const t = document.createElement('canvas'); t.width = Math.ceil(lw); t.height = Math.ceil(lh);
      const tx = t.getContext('2d'); tx.drawImage(S.logo, 0, 0, lw, lh);
      if (S.style.logoWhite !== false && hasAlpha(S.logo)) { tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#fff'; tx.fillRect(0, 0, lw, lh); }
      const lx = align === 'left' ? x : x - lw / 2;
      shadow(ctx, S.s); ctx.drawImage(t, lx, y + (h - lh) / 2); shadow(ctx, S.s, false);
      return;
    }
    ctx.fillStyle = '#fff'; shadow(ctx, S.s);
    fitCaps(ctx, S.clubName, x, y + h * 0.82, h * 0.78, S.W * 0.6, align, 800);
    shadow(ctx, S.s, false);
  }
  function watermark(S) {
    if (!S.club.watermark) return;
    const { ctx, W, H, s } = S;
    X(ctx, 20 * s, 600); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.textAlign = 'right';
    ctx.fillText('Créé avec KitClub', W - 28 * s, H - 26 * s); ctx.textAlign = 'left';
  }
  function partnersLine(S, y) {
    const names = (S.club.sponsors || []).filter(Boolean);
    if (!names.length || S.v.sponsors === false) return;
    const { ctx, W, s } = S;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    fitCaps(ctx, names.join('  ·  '), W / 2, y, 30 * s, W - S.m * 2, 'center', 600);
  }

  /* ================= Mise en page commune ================= */
  async function prepare(canvas, v, club, scale = 1) {
    await fonts();
    const F = FORMATS[v.format] || FORMATS.post;
    const W = F.w; const H = F.h;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const land = W > H; const tall = H / W > 1.5;
    const s = land ? H / 900 : W / 1080;
    const style = { overlay: 'auto', color: 'c2', force: 0.75, logoWhite: true, ...(v.style || {}) };
    const c1 = club.c1 || '#2f55d4'; const c2 = club.c2 || '#0f1b3d';
    const col = style.color === 'c1' ? c1 : style.color === 'noir' ? '#08090c' : c2;
    const ids = (v.photos || []).map((p) => p && p.id);
    const cutIds = (v.photos || []).map((p) => (p && p.cut && style.behind ? p.cut : null));
    const [logo, ...imgs] = await Promise.all([loadSrc(club.logo), ...(v.photos || []).map((p) => (p && p.src ? loadSrc(p.src) : photo(p && p.id)))]);
    const cuts = await Promise.all(cutIds.map(photo));
    return {
      ctx, W, H, s, land, tall, v, club, style, c1, c2, col, logo, imgs, cuts, P: v.photos || [], ph: !!v.placeholder,
      m: (land ? 56 : 72) * s,
      top: tall ? H * 0.11 : 56 * s,
      bottom: tall ? H * 0.15 : 56 * s,
      clubName: club.club || 'Mon club',
      t: (k) => ((v.text || {})[k] ?? ''),
    };
  }
  // Fond : photo n° i (ou fond de couleur) + teinte
  function background(S, i = 0, defMode = 'bas', box) {
    const { ctx, W, H } = S;
    const b = box || { x: 0, y: 0, w: W, h: H };
    const img = S.imgs[i];
    const empty = !img && S.ph;
    if (img) cover(ctx, img, b.x, b.y, b.w, b.h, S.P[i]);
    else if (empty) placeholder(ctx, b.x, b.y, b.w, b.h);
    else backdrop(ctx, b.x, b.y, b.w, b.h, S.c1, S.c2);
    const mode = S.style.overlay === 'auto' ? defMode : S.style.overlay;
    if (mode === 'flou' && !empty) zoomBlur(ctx, W, H, W / 2, H * 0.55, 0.5);
    // Sur la zone grise : un simple voile sombre (pas de teinte) pour que le texte reste lisible
    if (empty) overlay(ctx, b.x, b.y, b.w, b.h, mode === 'haut' ? 'haut' : 'bas', '#14161c', 0.7);
    else overlay(ctx, b.x, b.y, b.w, b.h, mode, S.col, img ? S.style.force : S.style.force * 0.6, S.c1);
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

  // Victoire : photo, gros titre en bas, nom du coureur
  TPL.victoire = {
    nom: 'Victoire', desc: 'Une photo, un gros titre', photos: 1,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Victoire !' },
      { key: 'coureur', label: 'Coureur', def: 'Léo Martin' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      logoTop(S, S.top, 70 * s);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const yb = H - S.bottom - 40 * s;
      const nameH = 96 * s;
      stack(ctx, S.t('titre'), { x: m, y: H * 0.36, w: W - 2 * m, h: yb - 70 * s - nameH - H * 0.36 }, { anchor: 'bottom', max: 330 * s });
      shadow(ctx, s, false);
      front(S);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      fitCaps(ctx, S.t('course'), W / 2, yb, 40 * s, W - 2 * m, 'center', 600);
      stack(ctx, S.t('coureur'), { x: m, y: yb - 50 * s - nameH, w: W - 2 * m, h: nameH }, { anchor: 'bottom', weight: 800 });
      shadow(ctx, s, false);
      watermark(S);
    },
  };

  // Affiche / date : grosses lignes empilées au centre
  TPL.affiche = {
    nom: 'Affiche', desc: 'Date, annonce de course', photos: 1,
    fields: [
      { key: 'haut', label: 'Au-dessus', def: 'Prix du Club' },
      { key: 'texte', label: 'Texte principal (une ligne par ligne)', type: 'area', def: 'Les 9 et\n10 mai\n2027' },
      { key: 'bas', label: 'En dessous', def: 'Départ 14h · Place de la Mairie' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'teinte');
      logoTop(S, S.top, 70 * s);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const y0 = S.top + 150 * s; const y1 = H - S.bottom - 110 * s;
      fitCaps(ctx, S.t('haut'), W / 2, y0, 46 * s, W - 2 * m, 'center', 700);
      stack(ctx, S.t('texte'), { x: m, y: y0 + 30 * s, w: W - 2 * m, h: y1 - y0 - 60 * s }, { anchor: 'center' });
      shadow(ctx, s, false); front(S); ctx.fillStyle = '#fff'; shadow(ctx, s);
      fitCaps(ctx, S.t('bas'), W / 2, H - S.bottom - 40 * s, 40 * s, W - 2 * m, 'center', 600);
      shadow(ctx, s, false);
      watermark(S);
    },
  };

  // Merci : un mot géant
  TPL.merci = {
    nom: 'Merci', desc: 'Bénévoles, supporters…', photos: 1,
    fields: [
      { key: 'titre', label: 'Grand mot', def: 'Merci' },
      { key: 'sous', label: 'En dessous', def: 'À nos bénévoles' },
      { key: 'place', label: 'Position du texte', type: 'select', def: 'bas', options: [['bas', 'En bas'], ['haut', 'En haut']] },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      const low = S.t('place') !== 'haut';
      background(S, 0, low ? 'teinte' : 'haut');
      logoTop(S, low ? S.top : H - S.bottom - 70 * s, 70 * s);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const big = Math.min(H * 0.24, 360 * s);
      if (low) {
        const yb = H - S.bottom - 30 * s;
        T(ctx, 60 * s, 700); fitCaps(ctx, S.t('sous'), W / 2, yb, 64 * s, W - 2 * m, 'center', 700);
        stack(ctx, S.t('titre'), { x: m, y: yb - 80 * s - big, w: W - 2 * m, h: big }, { anchor: 'bottom' });
        shadow(ctx, s, false); front(S);
      } else {
        const h = stack(ctx, S.t('titre'), { x: m * 0.6, y: S.top - 10 * s, w: W - 1.2 * m, h: big }, { anchor: 'top' });
        shadow(ctx, s, false); front(S); ctx.fillStyle = '#fff'; shadow(ctx, s);
        fitCaps(ctx, S.t('sous'), m, S.top + h + 40 * s, 40 * s, W * 0.5, 'left', 700);
      }
      shadow(ctx, s, false);
      watermark(S);
    },
  };

  // Chiffre : un nombre géant sur fond « effet vitesse »
  TPL.chiffre = {
    nom: 'Chiffre', desc: 'Abonnés, victoires, kilomètres…', photos: 1,
    fields: [
      { key: 'haut', label: 'Au-dessus', def: 'Vous êtes déjà plus de' },
      { key: 'nombre', label: 'Le chiffre', def: '3000' },
      { key: 'bas', label: 'En dessous', def: 'À nous suivre' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'flou');
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const y0 = S.top + 50 * s;
      fitCaps(ctx, S.t('haut'), W / 2, y0, 50 * s, W - 2 * m, 'center', 600);
      const h = stack(ctx, S.t('nombre'), { x: m * 0.7, y: y0 + 10 * s, w: W - 1.4 * m, h: H * 0.24 }, { anchor: 'top' });
      shadow(ctx, s, false); front(S); ctx.fillStyle = '#fff'; shadow(ctx, s);
      fitCaps(ctx, S.t('bas'), W / 2, y0 + h + 60 * s, 50 * s, W - 2 * m, 'center', 600);
      shadow(ctx, s, false);
      logoTop(S, H - S.bottom - 70 * s, 64 * s);
      watermark(S);
    },
  };

  // Trio : trois portraits côte à côte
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
      const gap = 6 * s; const cw = (W - gap * 2) / 3;
      // Aperçu de modèle sans photo : voiles sombres au lieu de la couleur du club
      const tone = S.ph && !S.imgs.some(Boolean) ? '#14161c' : S.col;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        const x = i * (cw + gap);
        const img = S.imgs[i];
        if (img) cover(ctx, img, x, 0, cw, H, S.P[i]); else if (S.ph) placeholder(ctx, x, 0, cw, H); else backdrop(ctx, x, 0, cw, H, S.c1, S.c2);
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.3);
        g.addColorStop(0, rgba(tone, 0.85 * S.style.force)); g.addColorStop(1, rgba(tone, 0));
        ctx.fillStyle = g; ctx.fillRect(x, 0, cw, H * 0.3);
        const parts = (S.t(`n${i + 1}`) || '').trim().split(/\s+/);
        const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
        const last = parts[parts.length - 1] || '';
        ctx.fillStyle = '#fff'; shadow(ctx, s);
        T(ctx, 34 * s, 600); ctx.textAlign = 'center';
        ctx.fillText(first, x + cw / 2, S.top + 34 * s);
        fitCaps(ctx, last, x + cw / 2, S.top + 82 * s, 50 * s, cw - 24 * s, 'center', 800);
        shadow(ctx, s, false);
      }
      const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
      g.addColorStop(0, rgba(tone, 0)); g.addColorStop(0.6, rgba(tone, 0.75 * S.style.force + 0.2)); g.addColorStop(1, rgba(tone, 0.95));
      ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const yl = H - S.bottom - 90 * s;
      const th = Math.min(170 * s, H * 0.13);
      stack(ctx, S.t('titre'), { x: m, y: yl - th, w: W - 2 * m, h: th }, { anchor: 'bottom' });
      fitCaps(ctx, S.t('sur'), W / 2, yl - th - 16 * s, 40 * s, W - 2 * m, 'center', 600);
      shadow(ctx, s, false);
      logoTop(S, H - S.bottom - 62 * s, 56 * s);
      watermark(S);
    },
  };

  // Partenaires : photo en haut, logos sur une zone blanche arrondie
  TPL.partenaires = {
    nom: 'Partenaires', desc: 'Remercier les sponsors', photos: 1,
    fields: [
      { key: 'titre', label: 'Grand mot', def: 'Merci' },
      { key: 'sous', label: 'En dessous', def: 'À nos partenaires et collectivités !' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'haut');
      // zone blanche en arc
      const yc = H * 0.66;
      ctx.save(); ctx.beginPath();
      ctx.moveTo(0, yc + H * 0.06);
      ctx.quadraticCurveTo(W / 2, yc - H * 0.07, W, yc + H * 0.06);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 50 * s; ctx.fill(); ctx.restore();
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const h = stack(ctx, S.t('titre'), { x: m * 0.6, y: S.top - 10 * s, w: W - 1.2 * m, h: Math.min(H * 0.2, 300 * s) }, { anchor: 'top' });
      fitCaps(ctx, S.t('sous'), m, S.top + h + 44 * s, 40 * s, W * 0.55, 'left', 700);
      logoTop(S, S.top + h + 70 * s, 48 * s, m, 'left');
      shadow(ctx, s, false);
      // logos partenaires (ou noms)
      const area = { x: m, y: yc + H * 0.06, w: W - 2 * m, h: H - yc - H * 0.06 - S.bottom * 0.7 };
      const logos = S.partnerLogos.filter(Boolean);
      if (logos.length) {
        const n = logos.length; const cols = Math.min(n, n > 8 ? 5 : 4); const rows = Math.ceil(n / cols);
        const bw = area.w / cols; const bh = Math.min(area.h / rows, 140 * s);
        logos.forEach((img, i) => {
          const r = Math.min((bw * 0.72) / img.width, (bh * 0.62) / img.height);
          const iw = img.width * r; const ih = img.height * r;
          const cx = area.x + (i % cols) * bw + bw / 2; const cy = area.y + (area.h - rows * bh) / 2 + Math.floor(i / cols) * bh + bh / 2;
          ctx.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih);
        });
      } else {
        const names = (S.club.sponsors || []).filter(Boolean);
        ctx.fillStyle = S.c2;
        const list = names.length ? names : ['Tes partenaires ici'];
        const rowH = Math.min(70 * s, area.h / list.length);
        list.slice(0, 6).forEach((nme, i) => fitCaps(ctx, nme, W / 2, area.y + rowH * (i + 0.75), 48 * s, area.w, 'center', 800));
      }
      watermark(S);
    },
  };

  // Podium (avec le classement collé)
  TPL.podium = {
    nom: 'Podium', desc: 'À partir du classement', photos: 1, ranking: true,
    fields: [
      { key: 'titre', label: 'Titre (automatique si vide)', def: '' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'teinte');
      logoTop(S, S.top, 64 * s);
      const rk = parseRanking(S.v.paste, S.club.riders, S.club.club);
      const top3 = [2, 1, 3].map((r) => rk.find((e) => e.rank === r));
      let title = S.t('titre');
      if (!title) title = rk.some((e) => e.rank === 1 && e.club) ? 'Victoire !' : rk.some((e) => e.rank <= 3 && e.club) ? 'Sur le podium !' : 'Le podium';
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      fitCaps(ctx, S.t('course'), W / 2, S.top + 130 * s, 40 * s, W - 2 * m, 'center', 600);
      const th = Math.min(H * 0.16, 210 * s);
      stack(ctx, title, { x: m, y: S.top + 150 * s, w: W - 2 * m, h: th }, { anchor: 'top' });
      shadow(ctx, s, false);
      // marches
      const base = H - S.bottom - 30 * s; const gap = 16 * s; const cw = (W - 2 * m - 2 * gap) / 3;
      const h1 = Math.min(H * 0.3, base - (S.top + 150 * s + th + 150 * s));
      const hs = [h1 * 0.72, h1, h1 * 0.56];
      top3.forEach((e, i) => {
        const x = m + i * (cw + gap); const h = hs[i]; const y = base - h;
        const first = i === 1;
        ctx.fillStyle = first ? S.c1 : 'rgba(255,255,255,.16)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, cw, h, 18 * s) : ctx.rect(x, y, cw, h); ctx.fill();
        if (!first) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 * s; ctx.stroke(); }
        ctx.fillStyle = '#fff';
        T(ctx, Math.min(cw * 0.7, h * 0.7), 900); ctx.textAlign = 'center';
        ctx.fillText(String([2, 1, 3][i]), x + cw / 2, y + Math.min(cw * 0.7, h * 0.7) * 0.95);
        if (e) {
          ctx.globalAlpha = e.club ? 1 : 0.7; shadow(ctx, s);
          T(ctx, 32 * s, 600); ctx.fillText(e.first || '', x + cw / 2, y - 62 * s);
          fitCaps(ctx, e.last, x + cw / 2, y - 16 * s, 54 * s, cw - 8 * s, 'center', 800);
          shadow(ctx, s, false); ctx.globalAlpha = 1;
        }
        ctx.textAlign = 'left';
      });
      if (!rk.length) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.textAlign = 'center'; ctx.fillText('Colle le classement pour remplir le podium', W / 2, base - h1 - 60 * s); ctx.textAlign = 'left'; }
      watermark(S);
    },
  };

  // Résultats (tes coureurs dans le classement)
  TPL.resultats = {
    nom: 'Résultats', desc: 'Tes coureurs classés', photos: 1, ranking: true,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Nos résultats' },
      { key: 'course', label: 'Course', def: 'GP de la Ville · Élite' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      overlay(ctx, 0, 0, W, H, 'bas', S.col, S.style.force * 0.6);
      logoTop(S, S.top, 64 * s);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const th = Math.min(H * 0.13, 180 * s);
      fitCaps(ctx, S.t('course'), m, S.top + 130 * s, 40 * s, W - 2 * m, 'left', 600);
      stack(ctx, S.t('titre'), { x: m, y: S.top + 150 * s, w: W * 0.7, h: th }, { anchor: 'top', align: 'left' });
      let rows = parseRanking(S.v.paste, S.club.riders, S.club.club).filter((e) => e.club);
      if (!rows.length) rows = parseRanking(S.v.paste, S.club.riders, S.club.club).slice(0, 5);
      rows = rows.slice(0, 7);
      const y0 = S.top + 200 * s + th; const y1 = H - S.bottom - 20 * s;
      const rh = Math.min(150 * s, (y1 - y0) / Math.max(rows.length, 3));
      rows.forEach((e, i) => {
        const y = y1 - (rows.length - i) * rh;
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(m, y + rh * 0.08, W - 2 * m, rh * 0.84, 16 * s) : ctx.rect(m, y, W - 2 * m, rh * 0.84); ctx.fill();
        ctx.fillStyle = lum(S.c1) > 0.5 ? '#fff' : '#fff';
        T(ctx, rh * 0.62, 900); ctx.textBaseline = 'middle';
        ctx.fillText(ordinal(e.rank).toUpperCase(), m + 26 * s, y + rh / 2 + 2 * s);
        ctx.fillStyle = '#fff';
        fitCaps(ctx, `${e.first} ${e.last}`, m + rh * 1.7, y + rh / 2 + rh * 0.16, rh * 0.42, W - 2 * m - rh * 1.9, 'left', 800);
        ctx.textBaseline = 'alphabetic';
      });
      shadow(ctx, s, false);
      if (!rows.length) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.fillText('Colle le classement : tes coureurs seront repérés', m, y0 + 60 * s); }
      watermark(S);
    },
  };

  // Engagés du week-end
  TPL.engages = {
    nom: 'Engagés', desc: 'Qui court ce week-end', photos: 1,
    fields: [
      { key: 'titre', label: 'Titre', def: 'Ce week-end' },
      { key: 'course', label: 'Course', def: 'Prix du Club · Dimanche 9 mai' },
    ],
    draw(S) {
      const { ctx, W, H, s, m } = S;
      background(S, 0, 'bas');
      logoTop(S, S.top, 64 * s);
      ctx.fillStyle = '#fff'; shadow(ctx, s);
      const th = Math.min(H * 0.15, 200 * s);
      stack(ctx, S.t('titre'), { x: m, y: S.top + 110 * s, w: W - 2 * m, h: th }, { anchor: 'top' });
      fitCaps(ctx, S.t('course'), W / 2, S.top + 150 * s + th, 40 * s, W - 2 * m, 'center', 600);
      const chosen = (S.club.riders || []).filter((r) => (S.v.selected || []).includes(`${r.first}|${r.last}`));
      const y0 = S.top + 210 * s + th; const y1 = H - S.bottom - 20 * s;
      const cols = chosen.length > 6 ? 2 : 1; const per = Math.ceil(chosen.length / cols) || 1;
      const rh = Math.min(110 * s, (y1 - y0) / per); const cw = (W - 2 * m) / cols;
      chosen.forEach((r, i) => {
        const c = Math.floor(i / per); const row = i % per;
        const x = m + c * cw; const y = y0 + row * rh;
        fitCaps(ctx, `${r.first} ${r.last}`, cols === 1 ? W / 2 : x + 20 * s, y + rh * 0.62, rh * 0.56, cw - 40 * s, cols === 1 ? 'center' : 'left', 800);
      });
      shadow(ctx, s, false);
      if (!chosen.length) { ctx.fillStyle = 'rgba(255,255,255,.7)'; X(ctx, 30 * s, 600); ctx.textAlign = 'center'; ctx.fillText('Coche les coureurs engagés', W / 2, y0 + 60 * s); ctx.textAlign = 'left'; }
      partnersLine(S, H - S.bottom + 20 * s);
      watermark(S);
    },
  };

  const LIST = ['victoire', 'affiche', 'merci', 'chiffre', 'trio', 'partenaires', 'podium', 'resultats', 'engages'];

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

  // scale : 1 = taille réelle (téléchargement), moins pour les miniatures (plus léger et plus rapide)
  async function render(canvas, v0, club, scale = 1) {
    const v = migrate(v0);
    const S = await prepare(canvas, v, club, scale);
    S.partnerLogos = await Promise.all((club.partnerLogos || []).map(photo));
    S.ctx.clearRect(0, 0, S.W, S.H);
    (TPL[v.tpl] || TPL.victoire).draw(S);
    return canvas;
  }

  return { FORMATS, TPL, LIST, render, parseRanking, ordinal, defaults, migrate, slide, season };
})();
