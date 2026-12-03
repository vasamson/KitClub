// KitClub — photothèque du club.
// Les photos sont compressées dans le navigateur, puis rangées en ligne (Supabase, voir cloud.js) :
// le club les retrouve sur tous ses appareils.

const PCPhotos = (() => {
  const MAX = 1600; // côté le plus long, en pixels (les visuels font 1080 px de large)
  const THUMB = 420; // miniature pour la photothèque
  const KINDS = { photo: 'photo', logo: 'logo', cut: 'detourage', detourage: 'detourage' };

  // Réduit la photo et la convertit en JPEG (ou PNG si elle a de la transparence, pour les logos)
  function compress(file, keepAlpha, max = MAX, quality = 0.84) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * r);
        c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res({ blob: b, w: c.width, h: c.height }) : rej(new Error('compression'))),
          keepAlpha ? 'image/png' : 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Image illisible.')); };
      img.src = url;
    });
  }

  const cache = new Map();

  return {
    async isPersistent() { return true; },
    // Ajoute une photo. kind = 'photo' (photos de course), 'logo' (logos partenaires) ou 'cut' (détourage)
    async add(file, kind = 'photo') {
      if (!/^image\//.test(file.type)) throw new Error('Ce fichier n’est pas une image.');
      // Photos de course toujours en JPEG (un PNG de photo pèserait 5 à 10 fois plus lourd)
      const keepAlpha = kind !== 'photo';
      const { blob, w, h } = await compress(file, keepAlpha);
      const thumb = kind === 'photo' ? (await compress(file, false, THUMB, 0.72).catch(() => null)) : null;
      try {
        return await KC.addPhoto(blob, KINDS[kind] || 'photo', w, h, thumb && thumb.blob);
      } catch {
        throw new Error('L’envoi de la photo a échoué. Vérifie ta connexion et réessaie.');
      }
    },
    // Miniature d'une photo de la liste, pour les grilles
    thumb(p) { return KC.thumbUrl(p); },
    // Liste des photos, les plus récentes d'abord : [{ id, path }]
    async list(kind = 'photo') {
      return KC.listPhotos(KINDS[kind] || 'photo');
    },
    async remove(id) {
      cache.delete(id);
      await KC.removePhoto(id);
    },
    // Renvoie une <img> prête à dessiner (ou null si la photo n'existe plus)
    async image(id) {
      if (!id) return null;
      if (!cache.has(id)) {
        cache.set(id, KC.photoUrl(id).then((src) => (src ? new Promise((res) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => res(null);
          img.src = src;
        }) : null)));
      }
      return cache.get(id);
    },
    async url(id) {
      const img = await this.image(id);
      return img ? img.src : '';
    },
  };
})();
