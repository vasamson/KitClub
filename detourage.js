// KitClub — détourage du coureur, directement dans le navigateur (aucune photo n'est envoyée).
// Outil : MediaPipe Image Segmenter de Google (licence Apache 2.0), modèle DeepLab v3
// qui reconnaît les personnes ET les vélos.
//
// Le modèle ne voit l'image qu'en 257 × 257 px : seul, ses bords sont flous et en escalier.
// On procède donc en trois temps :
//   1. un premier passage sur toute la photo repère où sont les coureurs ;
//   2. on repasse sur la zone des coureurs, découpée en tuiles qui se chevauchent,
//      pour gagner en précision (jusqu'à 9 fois plus de détails) ;
//   3. on cale le contour sur les vrais bords de la photo (filtre guidé),
//      puis on retire les petits morceaux isolés.

const PCCut = (() => {
  // Fichiers hébergés sur le site (vendor/mediapipe) : aucun service extérieur n'est contacté
  const BASE = new URL('vendor/mediapipe', location.href).href;
  const MODEL = `${BASE}/deeplab_v3.tflite`;
  const PERSON = 15; // classes du modèle : 15 = personne, 2 = vélo
  const BIKE = 2;
  const WORK = 1280; // taille de travail (plus grand côté, en px)
  let segP;

  // Chargé une seule fois (environ 3 Mo la première fois)
  function segmenter() {
    if (!segP) {
      segP = (async () => {
        const vision = await import(`${BASE}/vision_bundle.mjs`);
        const files = await vision.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
        return vision.ImageSegmenter.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
          runningMode: 'IMAGE',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });
      })().catch((e) => { segP = null; throw e; });
    }
    return segP;
  }

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const smooth = (a, lo, hi) => { const t = clamp01((a - lo) / (hi - lo)); return t * t * (3 - 2 * t); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // Probabilité « coureur ou vélo » pour une image (ou un morceau d'image), au format du modèle
  function probe(seg, src) {
    const res = seg.segment(src);
    const masks = res.confidenceMasks;
    if (!masks || !masks[PERSON]) { (masks || []).forEach((m) => m.close && m.close()); return null; }
    const mw = masks[PERSON].width; const mh = masks[PERSON].height;
    const person = masks[PERSON].getAsFloat32Array();
    const bike = masks[BIKE] ? masks[BIKE].getAsFloat32Array() : null;
    const p = new Float32Array(person.length);
    for (let i = 0; i < p.length; i++) p[i] = bike ? Math.max(person[i], bike[i]) : person[i];
    masks.forEach((m) => m.close && m.close());
    return { p, mw, mh };
  }

  // Agrandit un masque du modèle (mw × mh) vers un rectangle w × h, en interpolation bilinéaire
  function upscale(m, w, h) {
    const out = new Float32Array(w * h);
    const sx = m.mw / w; const sy = m.mh / h;
    for (let y = 0; y < h; y++) {
      const fy = Math.min(m.mh - 1, Math.max(0, (y + 0.5) * sy - 0.5));
      const y0 = Math.floor(fy); const y1 = Math.min(m.mh - 1, y0 + 1); const ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.min(m.mw - 1, Math.max(0, (x + 0.5) * sx - 0.5));
        const x0 = Math.floor(fx); const x1 = Math.min(m.mw - 1, x0 + 1); const tx = fx - x0;
        const a = m.p[y0 * m.mw + x0] * (1 - tx) + m.p[y0 * m.mw + x1] * tx;
        const b = m.p[y1 * m.mw + x0] * (1 - tx) + m.p[y1 * m.mw + x1] * tx;
        out[y * w + x] = a * (1 - ty) + b * ty;
      }
    }
    return out;
  }

  // Moyenne sur un carré de rayon r (image intégrale) : base du filtre guidé
  function boxMean(src, w, h, r) {
    const W1 = w + 1;
    const S = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) { row += src[y * w + x]; S[(y + 1) * W1 + x + 1] = S[y * W1 + x + 1] + row; }
    }
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const ya = Math.max(0, y - r); const yb = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const xa = Math.max(0, x - r); const xb = Math.min(w, x + r + 1);
        const sum = S[yb * W1 + xb] - S[ya * W1 + xb] - S[yb * W1 + xa] + S[ya * W1 + xa];
        out[y * w + x] = sum / ((yb - ya) * (xb - xa));
      }
    }
    return out;
  }

  // Filtre guidé (He et al.) : le masque épouse les bords de l'image guide
  function guided(I, p, w, h, r, eps) {
    const n = w * h;
    const Ip = new Float32Array(n); const II = new Float32Array(n);
    for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
    const mI = boxMean(I, w, h, r); const mp = boxMean(p, w, h, r);
    const mIp = boxMean(Ip, w, h, r); const mII = boxMean(II, w, h, r);
    const a = new Float32Array(n); const b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = mII[i] - mI[i] * mI[i];
      a[i] = (mIp[i] - mI[i] * mp[i]) / (v + eps);
      b[i] = mp[i] - a[i] * mI[i];
    }
    const ma = boxMean(a, w, h, r); const mb = boxMean(b, w, h, r);
    const q = new Float32Array(n);
    for (let i = 0; i < n; i++) q[i] = ma[i] * I[i] + mb[i];
    return q;
  }

  // Zones d'un seul tenant : on garde les principales (au moins 12 % de la plus grande)
  function keepMain(alpha, w, h, cut = 0.5) {
    const label = new Int32Array(alpha.length);
    const sizes = [0]; let n = 0; let best = 0;
    const stack = [];
    for (let i = 0; i < alpha.length; i++) {
      if (alpha[i] < cut || label[i]) continue;
      n++; let size = 0; stack.push(i); label[i] = n;
      while (stack.length) {
        const k = stack.pop(); size++;
        const x = k % w;
        if (x > 0 && !label[k - 1] && alpha[k - 1] >= cut) { label[k - 1] = n; stack.push(k - 1); }
        if (x < w - 1 && !label[k + 1] && alpha[k + 1] >= cut) { label[k + 1] = n; stack.push(k + 1); }
        if (k >= w && !label[k - w] && alpha[k - w] >= cut) { label[k - w] = n; stack.push(k - w); }
        if (k + w < alpha.length && !label[k + w] && alpha[k + w] >= cut) { label[k + w] = n; stack.push(k + w); }
      }
      sizes[n] = size; if (size > best) best = size;
    }
    if (best < alpha.length * 0.004) return null;
    const kept = new Uint8Array(n + 1);
    for (let k = 1; k <= n; k++) kept[k] = sizes[k] >= best * 0.12 ? 1 : 0;
    const keep = new Uint8Array(alpha.length);
    for (let i = 0; i < alpha.length; i++) keep[i] = kept[label[i]];
    return keep;
  }

  // Détoure une photo de la photothèque. Renvoie l'id de la version détourée (PNG transparent).
  async function cut(photoId) {
    const img = await PCPhotos.image(photoId);
    if (!img) throw new Error('Photo introuvable.');
    const seg = await segmenter();
    const W = img.naturalWidth || img.width; const H = img.naturalHeight || img.height;
    const k = Math.min(1, WORK / Math.max(W, H));
    const w = Math.round(W * k); const h = Math.round(H * k);
    const base = canvas(w, h);
    const bx = base.getContext('2d', { willReadFrequently: true });
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(img, 0, 0, w, h);

    // 1. Repérage sur toute la photo
    const m1 = probe(seg, base);
    if (!m1) throw new Error('Détourage impossible sur cette photo.');
    const coarse = upscale(m1, w, h);
    const keep1 = keepMain(coarse, w, h, 0.45);
    if (!keep1) throw new Error('Aucun coureur trouvé sur cette photo.');
    let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
    for (let i = 0; i < keep1.length; i++) {
      if (!keep1[i]) { coarse[i] *= 0.25; continue; }
      const x = i % w; const y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    // zone des coureurs, élargie pour ne pas couper une roue ou un bras
    const mx = Math.round((x1 - x0) * 0.12 + w * 0.02); const my = Math.round((y1 - y0) * 0.12 + h * 0.02);
    x0 = Math.max(0, x0 - mx); y0 = Math.max(0, y0 - my); x1 = Math.min(w, x1 + mx); y1 = Math.min(h, y1 + my);
    const zw = x1 - x0; const zh = y1 - y0;

    // 2. Passages rapprochés : tuiles carrées qui se chevauchent sur la zone des coureurs
    const side = Math.max(zw, zh);
    const n = side > 900 ? 3 : side > 520 ? 2 : 1;
    const t = Math.min(Math.max(zw, zh), Math.round(Math.max(zw, zh) / (n - (n - 1) * 0.3)));
    const acc = new Float32Array(w * h); const wsum = new Float32Array(w * h);
    const starts = (len) => { const c = Math.max(1, Math.ceil((len - t) / (t * 0.7)) + 1); return Array.from({ length: c }, (_, i) => (c === 1 ? Math.max(0, (len - t) / 2) : ((len - t) * i) / (c - 1))); };
    const tiles = [];
    starts(zw).forEach((sx) => starts(zh).forEach((sy) => tiles.push([Math.round(x0 + sx), Math.round(y0 + sy)])));
    for (const [tx, ty] of tiles) {
      const tw = Math.min(t, w - tx); const th = Math.min(t, h - ty);
      if (tw < 32 || th < 32) continue;
      const c = canvas(tw, th);
      c.getContext('2d').drawImage(base, tx, ty, tw, th, 0, 0, tw, th);
      const m = probe(seg, c);
      if (!m) continue;
      const up = upscale(m, tw, th);
      for (let y = 0; y < th; y++) {
        // poids en « tente » : le centre de chaque tuile compte plus que ses bords
        const wy = 0.05 + Math.min(y + 1, th - y) / (th / 2);
        for (let x = 0; x < tw; x++) {
          const wx = 0.05 + Math.min(x + 1, tw - x) / (tw / 2);
          const wgt = Math.min(wx, wy);
          const i = (ty + y) * w + tx + x;
          acc[i] += up[y * tw + x] * wgt; wsum[i] += wgt;
        }
      }
    }
    // mélange : les tuiles apportent le détail, le premier passage garde l'ensemble cohérent
    const prior = boxMean(coarse, w, h, Math.max(4, Math.round(Math.max(w, h) / 60)));
    const fine = new Float32Array(w * h);
    for (let i = 0; i < fine.length; i++) {
      const tile = wsum[i] ? acc[i] / wsum[i] : coarse[i];
      // loin de tout coureur repéré au premier passage, on ne garde rien
      fine[i] = prior[i] < 0.04 ? 0 : (wsum[i] ? tile * 0.8 + coarse[i] * 0.2 : coarse[i]);
    }

    // 3. Contour calé sur les bords de la photo
    const px = bx.getImageData(0, 0, w, h).data;
    const I = new Float32Array(w * h);
    for (let i = 0; i < I.length; i++) I[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
    const r = Math.max(3, Math.round(Math.max(w, h) / 220));
    const q = guided(I, fine, w, h, r, 0.0025);
    const alpha = new Float32Array(w * h);
    for (let i = 0; i < alpha.length; i++) alpha[i] = smooth(q[i], 0.38, 0.62);
    const keep = keepMain(alpha, w, h, 0.5);
    if (!keep) throw new Error('Aucun coureur trouvé sur cette photo.');
    // bord adouci d'un pixel autour des zones gardées
    const near = boxMean(Float32Array.from(keep), w, h, 2);

    const mc = canvas(w, h);
    const mxc = mc.getContext('2d');
    const md = mxc.createImageData(w, h);
    for (let i = 0; i < alpha.length; i++) md.data[i * 4 + 3] = Math.round(alpha[i] * Math.min(1, near[i] * 2) * 255);
    mxc.putImageData(md, 0, 0);

    // On applique le masque à la photo en pleine taille
    const out = canvas(W, H);
    const ox = out.getContext('2d');
    ox.drawImage(img, 0, 0, W, H);
    ox.globalCompositeOperation = 'destination-in';
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
    ox.drawImage(mc, 0, 0, W, H);
    const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
    return PCPhotos.add(new File([blob], 'detourage.png', { type: 'image/png' }), 'cut');
  }

  return { cut, preload: () => segmenter().then(() => true) };
})();
