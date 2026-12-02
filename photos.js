// KitClub — photothèque du club.
// Les photos sont compressées puis rangées dans IndexedDB (la base de données du navigateur),
// en attendant le stockage en ligne (Supabase Storage).

const PCPhotos = (() => {
  const DB = 'pelocomm-photos';
  const STORE = 'photos';
  const MAX = 2000; // côté le plus long, en pixels
  let dbp;

  // Si IndexedDB ne répond pas (certains navigateurs bloquent les fichiers ouverts en local),
  // les photos sont gardées en mémoire le temps de la session.
  const memory = new Map();
  let persistent = true;
  function db() {
    if (!dbp) {
      dbp = new Promise((res) => {
        const fail = () => { persistent = false; res(null); };
        const t = setTimeout(fail, 1500);
        try {
          const req = indexedDB.open(DB, 1);
          req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
          req.onsuccess = () => { clearTimeout(t); res(req.result); };
          req.onerror = () => { clearTimeout(t); fail(); };
        } catch { clearTimeout(t); fail(); }
      });
    }
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    if (!d) {
      // Version « mémoire » : mêmes opérations que l'objet IndexedDB
      const store = {
        put: (rec) => { memory.set(rec.id, rec); return { result: rec.id }; },
        get: (id) => ({ result: memory.get(id) }),
        getAll: () => ({ result: [...memory.values()] }),
        delete: (id) => { memory.delete(id); return { result: undefined }; },
      };
      const out = fn(store);
      return out && 'result' in out ? out.result : out;
    }
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      const out = fn(t.objectStore(STORE));
      t.oncomplete = () => res(out && 'result' in out ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }

  // Réduit la photo et la convertit en JPEG (ou PNG si elle a de la transparence, pour les logos)
  function compress(file, keepAlpha) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, MAX / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * r);
        c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res({ blob: b, w: c.width, h: c.height }) : rej(new Error('compression'))),
          keepAlpha ? 'image/png' : 'image/jpeg', 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image illisible')); };
      img.src = url;
    });
  }

  const cache = new Map();

  return {
    // false si les photos ne survivront pas au rechargement de la page
    async isPersistent() { await db(); return persistent; },
    // Ajoute une photo. kind = 'photo' (photos de course) ou 'logo' (logos partenaires)
    async add(file, kind = 'photo') {
      if (!/^image\//.test(file.type)) throw new Error('Ce fichier n’est pas une image.');
      const keepAlpha = kind === 'logo' || file.type === 'image/png' || file.type === 'image/svg+xml';
      const { blob, w, h } = await compress(file, keepAlpha);
      const id = `${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      await tx('readwrite', (s) => s.put({ id, kind, blob, w, h, name: file.name, at: Date.now() }));
      return id;
    },
    async list(kind = 'photo') {
      const all = await tx('readonly', (s) => s.getAll());
      return (all || []).filter((p) => p.kind === kind).sort((a, b) => b.at - a.at);
    },
    async remove(id) {
      cache.delete(id);
      await tx('readwrite', (s) => s.delete(id));
    },
    // Renvoie une <img> prête à dessiner (ou null si la photo n'existe plus)
    async image(id) {
      if (!id) return null;
      if (cache.has(id)) return cache.get(id);
      const p = (async () => {
        const rec = await tx('readonly', (s) => s.get(id));
        if (!rec) return null;
        return new Promise((res) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => res(null);
          img.src = URL.createObjectURL(rec.blob);
        });
      })();
      cache.set(id, p);
      return p;
    },
    async url(id) {
      const img = await this.image(id);
      return img ? img.src : '';
    },
  };
})();
