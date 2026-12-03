// KitClub — détourage du coureur, directement dans le navigateur (aucune photo n'est envoyée).
// Outil : MediaPipe Image Segmenter de Google (licence Apache 2.0), modèle DeepLab v3
// qui reconnaît les personnes ET les vélos.

const PCCut = (() => {
  // Fichiers hébergés sur le site (vendor/mediapipe) : aucun service extérieur n'est contacté
  const BASE = new URL('vendor/mediapipe', location.href).href;
  const MODEL = `${BASE}/deeplab_v3.tflite`;
  const PERSON = 15; // classes du modèle : 15 = personne, 2 = vélo
  const BIKE = 2;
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

  const smooth = (a, lo, hi) => { const t = Math.min(1, Math.max(0, (a - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

  // Repère les zones d'un seul tenant et garde les principales (un peu élargies pour garder les bords)
  function largestBlob(alpha, w, h) {
    const label = new Int32Array(alpha.length);
    let bestSize = 0; let n = 0;
    const sizes = [0];
    const stack = [];
    for (let i = 0; i < alpha.length; i++) {
      if (alpha[i] < 0.5 || label[i]) continue;
      n++; let size = 0; stack.push(i); label[i] = n;
      while (stack.length) {
        const k = stack.pop(); size++;
        const x = k % w; const y = (k - x) / w;
        const nb = [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1];
        for (const j of nb) if (j >= 0 && !label[j] && alpha[j] >= 0.5) { label[j] = n; stack.push(j); }
      }
      sizes[n] = size;
      if (size > bestSize) bestSize = size;
    }
    if (bestSize < alpha.length * 0.01) return null;
    // On garde toutes les silhouettes d'au moins 15 % de la plus grande
    const kept = new Uint8Array(n + 1);
    for (let k = 1; k <= n; k++) kept[k] = sizes[k] >= bestSize * 0.15 ? 1 : 0;
    const keep = new Uint8Array(alpha.length);
    const R = Math.max(2, Math.round(w / 120));
    for (let i = 0; i < alpha.length; i++) {
      if (!kept[label[i]]) continue;
      const x = i % w; const y = (i - x) / w;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx; const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) keep[yy * w + xx] = 1;
      }
    }
    return keep;
  }

  // Détoure une photo de la photothèque. Renvoie l'id de la version détourée (PNG transparent).
  async function cut(photoId) {
    const img = await PCPhotos.image(photoId);
    if (!img) throw new Error('Photo introuvable.');
    const seg = await segmenter();
    const res = seg.segment(img);
    const masks = res.confidenceMasks;
    if (!masks || !masks[PERSON]) throw new Error('Détourage impossible sur cette photo.');
    const mw = masks[PERSON].width; const mh = masks[PERSON].height;
    const person = masks[PERSON].getAsFloat32Array();
    const bike = masks[BIKE] ? masks[BIKE].getAsFloat32Array() : new Float32Array(person.length);
    masks.forEach((m) => m.close && m.close());

    // Masque : opaque là où il y a un coureur ou un vélo, avec un bord adouci
    const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
    const mx = mc.getContext('2d');
    const md = mx.createImageData(mw, mh);
    const alpha = new Float32Array(person.length);
    for (let i = 0; i < person.length; i++) alpha[i] = smooth(Math.max(person[i], bike[i]), 0.4, 0.62);
    // On garde les silhouettes principales, pas les petits morceaux isolés
    const keep = largestBlob(alpha, mw, mh);
    if (!keep) throw new Error('Aucun coureur trouvé sur cette photo.');
    for (let i = 0; i < alpha.length; i++) md.data[i * 4 + 3] = keep[i] ? Math.round(alpha[i] * 255) : 0;
    mx.putImageData(md, 0, 0);

    // On applique le masque à la photo en pleine taille
    const W = img.naturalWidth; const H = img.naturalHeight;
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const ox = out.getContext('2d');
    ox.drawImage(img, 0, 0, W, H);
    ox.globalCompositeOperation = 'destination-in';
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
    ox.filter = `blur(${Math.max(0.6, W / 1600)}px)`;
    ox.drawImage(mc, 0, 0, W, H);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    return PCPhotos.add(new File([blob], 'detourage.png', { type: 'image/png' }), 'cut');
  }

  return { cut, preload: () => segmenter().then(() => true) };
})();
