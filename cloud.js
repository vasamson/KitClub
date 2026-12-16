// KitClub — liaison avec Supabase (comptes, données du club, fichiers).
// L'URL et la clé « publishable » sont faites pour être dans le site :
// elles ne donnent accès qu'à ce que les règles de sécurité de la base autorisent.

const KC = (() => {
  // Accès à « Mon épreuve » décidé par la base (forfait Organisateur, seul ou en plus d'un abonnement)
  const canOrganize = async (clubId) => (await sb.rpc('can_organize', { p_club: clubId })).data === true;

  const URL_ = 'https://wkjymrujrrhzxrfsrojm.supabase.co';
  const KEY = 'sb_publishable_LL6ohnE_GIzylc_JO8Z8WQ_7KUnzalF';
  const BUCKET = 'club-media';
  const sb = supabase.createClient(URL_, KEY);

  let user = null;
  let clubId = null;
  let riderIds = new Set(); // coureurs connus en base, pour repérer les suppressions
  let hasInfo = false;
  let savedClub = {}; // dernier état du club connu en base (pour n'envoyer que les changements)
  const savedRiders = new Map(); // dernier état de chaque coureur en base (pour les modifications)

  const fail = (error) => { if (error) throw error; };
  const base = () => location.href.replace(/[^/]*([?#].*)?$/, '');

  /* ---------- Session ---------- */
  async function session() {
    const { data } = await sb.auth.getSession();
    user = data.session ? data.session.user : null;
    // La session gardée par le navigateur peut viser un compte supprimé entre-temps :
    // on la fait confirmer par Supabase, sinon on l'oublie.
    if (user) {
      const { data: check, error } = await sb.auth.getUser();
      if (!check?.user) {
        const gone = error && (error.status === 401 || error.status === 403 || /not.*exist|not found|invalid/i.test(error.message || ''));
        if (gone) { await sb.auth.signOut({ scope: 'local' }); user = null; }
      } else user = check.user;
    }
    return user;
  }

  // Trouve le club de l'utilisateur. S'il n'en a pas encore :
  // il rejoint le club qui l'a invité, sinon on crée le sien.
  async function ensureClub() {
    const { data: rows, error } = await sb.from('club_members').select('club_id, role, first_name').eq('user_id', user.id).limit(1);
    fail(error);
    if (rows.length) return rows[0];
    const meta = user.user_metadata || {};
    const { data: invites } = await sb.from('club_invites').select('id').eq('email', (user.email || '').toLowerCase()).order('created_at', { ascending: false }).limit(1);
    if (invites && invites.length) {
      const { error: e2 } = await sb.rpc('accept_invite', { p_invite: invites[0].id, p_first_name: meta.name || null });
      fail(e2);
    } else if (meta.join || !meta.club) {
      // Bénévole sans club : invitation annulée, ou retiré du club par l'administrateur.
      // On ne lui crée PAS un club vide en silence : le tableau de bord lui explique la situation.
      throw new Error('sans club');
    } else {
      const { error: e3 } = await sb.rpc('create_club', { p_name: meta.club || 'Mon club', p_first_name: meta.name || null });
      fail(e3);
      // Couleurs du maillot choisies à l'inscription (inscription.html)
      const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);
      if (hex(meta.c1) && hex(meta.c2)) {
        const row = await ensureClub();
        await sb.from('clubs').update({ color1: meta.c1, color2: meta.c2, colors_set: true }).eq('id', row.club_id);
        return row;
      }
    }
    return ensureClub();
  }

  /* ---------- Fichiers ---------- */
  const blobCache = new Map();
  async function download(path) {
    if (!path) return '';
    if (!blobCache.has(path)) {
      blobCache.set(path, sb.storage.from(BUCKET).download(path).then(({ data, error }) => (error ? '' : URL.createObjectURL(data))));
    }
    return blobCache.get(path);
  }
  async function upload(name, blob) {
    const path = `${clubId}/${name}`;
    // Les noms de fichiers sont uniques : le navigateur peut les garder en cache un an (moins de bande passante)
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' });
    fail(error);
    return path;
  }
  async function removeFile(path) {
    if (path) await sb.storage.from(BUCKET).remove([path]);
  }

  /* ---------- Chargement de tout le club ---------- */
  let logoPath = null;
  async function load() {
    if (!(await session())) { location.replace('connexion.html'); throw new Error('non connecté'); }
    const me = await ensureClub();
    clubId = me.club_id;
    const [club, sub, riders, visuals] = await Promise.all([
      sb.from('clubs').select('*').eq('id', clubId).single(),
      sb.from('subscriptions').select('plan, source, stripe_customer_id, formula, cancel_at, engagement_end, current_period_end').eq('club_id', clubId).single(),
      sb.from('riders').select('id, first_name, last_name, category, photo_id').eq('club_id', clubId).order('last_name'),
      sb.from('visuals').select('id, content, created_at, updated_at, created_by').eq('club_id', clubId).order('updated_at', { ascending: false }),
    ]);
    [club, sub, riders, visuals].forEach((r) => fail(r.error));
    // Accord des parents (mineurs) : seulement si la base a la colonne (SQL du 14 décembre lancé)
    const okRes = await sb.from('riders').select('id, minor_ok_at').eq('club_id', clubId);
    const minorOk = new Map(okRes.error ? [] : okRes.data.filter((r) => r.minor_ok_at).map((r) => [r.id, r.minor_ok_at]));
    const c = club.data;
    logoPath = c.logo_path;
    riderIds = new Set(riders.data.map((r) => r.id));
    // Réseaux et infos : seulement si la base a ces colonnes (SQL du 11 décembre lancé)
    hasInfo = 'instagram' in c;
    savedClub = JSON.parse(JSON.stringify({ name: c.name, color1: c.color1, color2: c.color2, colors_set: c.colors_set, sponsors: c.sponsors || [], partner_logos: c.partner_logos || [],
      ...(hasInfo ? { discipline: c.discipline || null, city: c.city || null, instagram: c.instagram || null, facebook: c.facebook || null, website: c.website || null } : {}) }));
    savedRiders.clear();
    riders.data.forEach((r) => savedRiders.set(r.id, `${r.first_name}|${r.last_name}|${r.category}`));
    return {
      clubId,
      role: me.role,
      club: c.name,
      name: me.first_name || '',
      email: user.email,
      c1: c.color1,
      c2: c.color2,
      colorsSet: c.colors_set,
      logo: await download(c.logo_path),
      sponsors: c.sponsors || [],
      partnerLogos: c.partner_logos || [],
      hasInfo,
      info: { discipline: c.discipline || '', city: c.city || '', instagram: c.instagram || '', facebook: c.facebook || '', website: c.website || '' },
      riders: riders.data.map((r) => ({ id: r.id, first: r.first_name, last: r.last_name, cat: r.category, photo: r.photo_id || null, minorOk: minorOk.get(r.id) || null })),
      visuals: visuals.data.map((r) => ({ ...r.content, id: r.id, createdAt: r.created_at, updatedAt: r.updated_at, by: r.created_by || null })),
      userId: user.id,
      plan: sub.data.plan,
      paidByStripe: sub.data.source === 'stripe',
      // Forfait choisi à l'inscription (avant paiement) : reproposé tant que le club est en Découverte
      signupOffer: (user.user_metadata || {}).offre || null,
      signupF: (user.user_metadata || {}).f || null,
      hasBilling: !!sub.data.stripe_customer_id,
      engagementEnd: sub.data.engagement_end || null,
      planEnd: sub.data.current_period_end || null,
      formula: sub.data.formula || null,
      cancelAt: sub.data.cancel_at || null,
      created: c.visuals_created,
      style: c.style || null,
    };
  }

  /* ---------- Enregistrement du kit et de l'effectif ---------- */
  // Les enregistrements passent l'un après l'autre, pour ne jamais créer un coureur en double.
  let queue = Promise.resolve();
  function saveKit(d) {
    const run = async () => {
      // Seuls les champs modifiés sur cet appareil partent : deux bénévoles qui travaillent
      // en même temps n'écrasent plus les changements de l'autre
      const next = {
        name: (d.club || 'Mon club').slice(0, 120),
        color1: d.c1, color2: d.c2, colors_set: !!d.colorsSet,
        sponsors: d.sponsors, partner_logos: d.partnerLogos || [],
      };
      if (hasInfo && d.info) ['discipline', 'city', 'instagram', 'facebook', 'website'].forEach((k) => { next[k] = (d.info[k] || '').trim() || null; });
      const diff = {};
      Object.keys(next).forEach((k) => { if (JSON.stringify(next[k]) !== JSON.stringify(savedClub[k])) diff[k] = next[k]; });
      if (Object.keys(diff).length) {
        const { error } = await sb.from('clubs').update(diff).eq('id', clubId);
        fail(error);
        Object.assign(savedClub, JSON.parse(JSON.stringify(diff)));
      }
      const kept = new Set(d.riders.filter((r) => r.id).map((r) => r.id));
      const gone = [...riderIds].filter((id) => !kept.has(id));
      if (gone.length) { const { error: e } = await sb.from('riders').delete().in('id', gone); fail(e); }
      // Coureurs modifiés (nom, prénom ou catégorie)
      for (const r of d.riders.filter((x) => x.id && savedRiders.has(x.id))) {
        const now = `${r.first}|${r.last}|${r.cat}`;
        if (now === savedRiders.get(r.id)) continue;
        const { error: e } = await sb.from('riders').update({ first_name: r.first, last_name: r.last, category: r.cat }).eq('id', r.id);
        fail(e);
        savedRiders.set(r.id, now);
      }
      const fresh = d.riders.filter((r) => !r.id);
      if (fresh.length) {
        const { data, error: e } = await sb.from('riders')
          .insert(fresh.map((r) => ({ club_id: clubId, first_name: r.first, last_name: r.last, category: r.cat, photo_id: r.photo || null })))
          .select('id');
        fail(e);
        fresh.forEach((r, i) => { r.id = data[i].id; savedRiders.set(r.id, `${r.first}|${r.last}|${r.cat}`); });
      }
      riderIds = new Set(d.riders.map((r) => r.id));
    };
    queue = queue.then(run, run);
    return queue;
  }

  // Un SVG peut contenir du code caché : on le transforme en image PNG avant de l'envoyer
  function svgToPng(file, max = 1200) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        // Proportions lues dans le fichier (viewBox), sinon la taille donnée par le navigateur
        let w0 = img.naturalWidth || 1000; let h0 = img.naturalHeight || 1000;
        try {
          const vb = (await file.text()).match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
          if (vb && +vb[1] > 0 && +vb[2] > 0) { w0 = +vb[1]; h0 = +vb[2]; }
        } catch { /* taille par défaut */ }
        const k = max / Math.max(w0, h0);
        const c = document.createElement('canvas');
        c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res(b) : rej(new Error('Logo illisible'))), 'image/png');
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Logo SVG illisible. Essaie en PNG.')); };
      img.src = url;
    });
  }
  // Style mémorisé du club (palette, police, filtre…), partagé par tous ses membres
  async function saveStyle(st) {
    const { error } = await sb.from('clubs').update({ style: st }).eq('id', clubId);
    fail(error);
  }

  async function setLogo(file) {
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) file = await svgToPng(file);
    const old = logoPath;
    const ext = (file.type.split('/')[1] || 'png').replace('svg+xml', 'svg').replace('jpeg', 'jpg');
    const path = await upload(`logo-${Date.now().toString(36)}.${ext}`, file);
    const { error } = await sb.from('clubs').update({ logo_path: path }).eq('id', clubId);
    fail(error);
    logoPath = path;
    removeFile(old);
    return download(path);
  }
  async function clearLogo() {
    const old = logoPath;
    const { error } = await sb.from('clubs').update({ logo_path: null }).eq('id', clubId);
    fail(error);
    logoPath = null;
    removeFile(old);
  }

  /* ---------- Visuels ---------- */
  async function saveVisual(v) {
    const { id, createdAt, updatedAt, by, ...content } = v; // eslint-disable-line no-unused-vars
    const first = (v.slides && v.slides[0]) || {};
    const tx = first.text || {};
    const row = { template: first.tpl || 'victoire', format: v.format || 'post', title: tx.course || tx.titre || tx.haut || null, content };
    if (id) {
      const { data, error } = await sb.from('visuals').update(row).eq('id', id).select('id, created_at, updated_at').single();
      fail(error);
      return data;
    }
    const { data, error } = await sb.from('visuals').insert({ ...row, club_id: clubId }).select('id, created_at, updated_at').single();
    fail(error);
    return data;
  }
  async function deleteVisual(id) {
    const { error } = await sb.from('visuals').delete().eq('id', id);
    fail(error);
  }

  /* ---------- Équipe ---------- */
  async function team() {
    const [m, i] = await Promise.all([
      sb.from('club_members').select('user_id, role, first_name').eq('club_id', clubId).order('created_at'),
      sb.from('club_invites').select('id, email').eq('club_id', clubId).order('created_at'),
    ]);
    fail(m.error); fail(i.error);
    return { members: m.data.map((x) => ({ ...x, me: x.user_id === user.id })), invites: i.data };
  }
  async function invite(email) {
    const { error } = await sb.from('club_invites').insert({ club_id: clubId, email: email.trim().toLowerCase(), invited_by: user.id });
    if (error && error.code === '23505') throw new Error('Cette personne est déjà invitée.');
    if (error && error.code === '42501') throw new Error('Toutes les places de ton forfait sont prises.');
    fail(error);
  }
  async function cancelInvite(id) { fail((await sb.from('club_invites').delete().eq('id', id)).error); }
  // Transmettre le rôle d'administrateur à un bénévole (l'ancien admin devient bénévole)
  async function transferAdmin(uid) { fail((await sb.rpc('transfer_admin', { p_user: uid })).error); }
  // Lien à envoyer au bénévole invité : il crée son accès sans créer de club
  // (l'adresse n'est plus mise dans le lien : elle finirait dans l'historique et les messageries)
  const inviteLink = () => `${base()}rejoindre.html`;
  async function removeMember(uid) { fail((await sb.from('club_members').delete().eq('club_id', clubId).eq('user_id', uid)).error); }

  /* ---------- Codes club ---------- */
  async function redeem(code) {
    const { data, error } = await sb.rpc('redeem_code', { p_club: clubId, p_code: code });
    if (error) throw new Error(/inconnu|utilisé/i.test(error.message) ? 'Ce code ne fonctionne pas. Vérifie l’e-mail reçu.' : error.message);
    if (data === 'invalide') throw new Error('Ce code ne fonctionne pas. Vérifie l’e-mail reçu.');
    if (data === 'trop') throw new Error('Trop d’essais. Réessaie dans une heure.');
    return data;
  }

  /* ---------- Photothèque (utilisée par photos.js) ---------- */
  const thumbPath = (path) => path.replace(/\.(jpg|png)$/, '-t.jpg');
  async function addPhoto(blob, kind, w, h, thumb) {
    const id = crypto.randomUUID();
    const ext = blob.type === 'image/png' ? 'png' : 'jpg';
    const path = await upload(`${id}.${ext}`, blob);
    if (thumb) await upload(`${id}-t.jpg`, thumb).catch(() => {});
    const { error } = await sb.from('photos').insert({ id, club_id: clubId, kind, path, width: w, height: h });
    if (error) { removeFile(path); throw error; }
    return id;
  }
  async function listPhotos(kind) {
    const { data, error } = await sb.from('photos').select('id, kind, path, created_at').eq('club_id', clubId).eq('kind', kind).order('created_at', { ascending: false });
    fail(error);
    return data;
  }
  // Toutes les photos et tous les logos du club, en fichiers (pour le téléchargement des données)
  async function exportPhotos(onStep) {
    const { data, error } = await sb.from('photos').select('kind, path').eq('club_id', clubId).neq('kind', 'detourage');
    fail(error);
    const out = [];
    for (const [i, r] of data.entries()) {
      if (onStep) onStep(i + 1, data.length);
      const { data: blob } = await sb.storage.from(BUCKET).download(r.path);
      if (blob) out.push({ name: `${r.kind === 'logo' ? 'logos' : 'photos'}/${r.path.split('/').pop()}`, data: blob });
    }
    if (logoPath) { const { data: blob } = await sb.storage.from(BUCKET).download(logoPath); if (blob) out.push({ name: `logo-du-club.${logoPath.split('.').pop()}`, data: blob }); }
    return out;
  }
  async function photoUrl(id) {
    const { data } = await sb.from('photos').select('path').eq('id', id).maybeSingle();
    return data ? download(data.path) : '';
  }
  // Miniature pour les grilles de photos (environ 30 Ko au lieu de 400) ; la photo entière si elle n'existe pas
  async function thumbUrl(row) {
    return (await download(thumbPath(row.path))) || download(row.path);
  }
  // Portrait d'un coureur (miniature)
  async function photoThumb(id) {
    const { data } = await sb.from('photos').select('path').eq('id', id).maybeSingle();
    return data ? thumbUrl(data) : '';
  }
  // Le club confirme avoir l'accord des parents ; la date et l'auteur sont posés par le serveur
  async function setRiderMinorOk(riderId) {
    fail((await sb.from('riders').update({ minor_ok_at: new Date().toISOString() }).eq('id', riderId)).error);
  }
  async function setRiderPhoto(riderId, photoId) {
    fail((await sb.from('riders').update({ photo_id: photoId }).eq('id', riderId)).error);
  }
  async function removePhoto(id) {
    const { data } = await sb.from('photos').select('path').eq('id', id).maybeSingle();
    if (!data) return;
    fail((await sb.from('photos').delete().eq('id', id)).error);
    sb.storage.from(BUCKET).remove([data.path, thumbPath(data.path)]);
  }

  /* ---------- Suppression du compte (droit à l'effacement) ---------- */
  // Admin : on efface d'abord les fichiers du club, puis la base supprime le club et le compte.
  async function deleteAccount(isAdmin) {
    if (isAdmin) {
      for (;;) {
        const { data } = await sb.storage.from(BUCKET).list(clubId, { limit: 1000 });
        if (!data || !data.length) break;
        const { error } = await sb.storage.from(BUCKET).remove(data.map((f) => `${clubId}/${f.name}`));
        if (error) throw error;
      }
    }
    const { error } = await sb.rpc('delete_account');
    fail(error);
    await sb.auth.signOut();
  }

  /* ---------- Invitation reçue alors qu'on a déjà son propre club ---------- */
  async function pendingInvite() {
    const { data, error } = await sb.rpc('pending_invite');
    return error || !data || !data.length ? null : data[0];
  }
  // Quitte son club (seul et gratuit) pour rejoindre celui qui invite : fichiers effacés d'abord
  async function switchToInvite(id) {
    for (;;) {
      const { data } = await sb.storage.from(BUCKET).list(clubId, { limit: 1000 });
      if (!data || !data.length) break;
      const { error } = await sb.storage.from(BUCKET).remove(data.map((f) => `${clubId}/${f.name}`));
      if (error) throw error;
    }
    fail((await sb.rpc('switch_to_invite', { p_invite: id })).error);
  }

  /* ---------- Mon compte ---------- */
  // Portail Stripe : carte, prélèvement, factures, résiliation. Renvoie l'adresse du portail.
  async function billingPortal() {
    const { data, error } = await sb.functions.invoke('stripe-portal', { body: {} });
    if (error || !data?.url) {
      const code = error?.context?.status;
      throw new Error(code === 404 ? 'no_customer' : code === 403 ? 'forbidden' : 'portal');
    }
    return data.url;
  }
  // Factures et reçus du club (lecture seule, via la même fonction serveur)
  async function billingInvoices() {
    const { data, error } = await sb.functions.invoke('stripe-portal', { body: { action: 'invoices' } });
    if (error || !data || !Array.isArray(data.invoices)) throw new Error('invoices');
    return data.invoices;
  }
  async function setMyName(name) { fail((await sb.rpc('set_my_name', { p_first_name: name })).error); }
  // Nouvelle adresse : Supabase envoie un lien de confirmation, le changement se fait au clic
  // Le lien de confirmation ouvre une page simple (pas de « # » dans l'adresse de retour : il casserait le lien)
  async function changeEmail(email) { fail((await sb.auth.updateUser({ email }, { emailRedirectTo: base() + 'verifie.html?suite=email' })).error); }
  // Vérifie le mot de passe actuel avant un changement sensible (renvoie false s'il est faux)
  async function checkPassword(password) {
    const { data: { user } } = await sb.auth.getUser();
    if (!user?.email) return false;
    const captchaToken = await (window.KCcaptcha ? window.KCcaptcha() : undefined);
    const { error } = await sb.auth.signInWithPassword({ email: user.email, password, options: { captchaToken } });
    if (error && /rate|too many/i.test(error.message || '')) throw error;
    return !error;
  }
  // Nouveau mot de passe : les autres appareils connectés sont déconnectés
  async function changePassword(password) { fail((await sb.auth.updateUser({ password })).error); try { await sb.auth.signOut({ scope: 'others' }); } catch { /* rien */ } }

  /* ---------- Organisateur : épreuves et engagés ---------- */
  // null si la base n'a pas encore les tables (SQL Organisateur pas lancé)
  const missing = (e) => e && (e.code === '42P01' || /relation .* does not exist|Could not find the table/i.test(e.message || ''));
  const RACE_COLS = 'id, name, race_date, place, federation, circuit, info, starts, todo, slug, published, updated_at';
  const ENTRY_COLS = 'id, race_id, start_id, bib, first_name, last_name, team, licence, paid, rank, status';
  let raceCols = `${RACE_COLS}, show_entries`; // show_entries : SQL organisateur-2
  async function races() {
    let { data, error } = await sb.from('races').select(raceCols).eq('club_id', clubId).order('race_date', { ascending: false, nullsFirst: true });
    if (error && error.code === '42703' && raceCols !== RACE_COLS) {
      raceCols = RACE_COLS;
      ({ data, error } = await sb.from('races').select(raceCols).eq('club_id', clubId).order('race_date', { ascending: false, nullsFirst: true }));
    }
    if (missing(error)) return null;
    fail(error); data.forEach(snapRace); return data;
  }
  // Dernière version connue de chaque épreuve : on n'envoie que ce qui a changé,
  // pour que deux bénévoles qui travaillent en même temps ne s'écrasent pas.
  const raceSnap = new Map();
  const RACE_FIELDS = ['name', 'race_date', 'place', 'federation', 'circuit', 'info', 'starts', 'todo', 'slug', 'published', 'show_entries'];
  function snapRace(r) { if (r && r.id) raceSnap.set(r.id, JSON.parse(JSON.stringify(r))); return r; }
  async function saveRace(r) {
    const row = { name: r.name, race_date: r.race_date || null, place: r.place || null, federation: r.federation || null,
      circuit: r.circuit || null, info: r.info || null, starts: r.starts || [], todo: r.todo || [], slug: r.slug || null, published: !!r.published };
    if (raceCols !== RACE_COLS) row.show_entries = r.show_entries !== false;
    let patch = row;
    const prev = r.id && raceSnap.get(r.id);
    if (prev) {
      patch = {};
      RACE_FIELDS.forEach((k) => { if (k in row && JSON.stringify(row[k]) !== JSON.stringify(prev[k] ?? null)) patch[k] = row[k]; });
      if (!Object.keys(patch).length) return prev;
    }
    const q = r.id ? sb.from('races').update(patch).eq('id', r.id) : sb.from('races').insert({ ...row, club_id: clubId });
    const { data, error } = await q.select(raceCols).single();
    fail(error); return snapRace(data);
  }
  async function raceUnpublish(id) { fail((await sb.rpc('race_unpublish', { p_race: id })).error); }
  // Refusé par la sécurité (pas responsable du club) : rien n'est supprimé, sans erreur ; on le signale
  async function deleteRace(id) {
    const { data, error } = await sb.from('races').delete().eq('id', id).select('id');
    fail(error);
    if (!data || !data.length) { const e = new Error('Suppression refusée'); e.code = '42501'; throw e; }
  }
  async function entries(raceId) {
    const { data, error } = await sb.from('race_entries').select(ENTRY_COLS).eq('race_id', raceId).order('bib', { nullsFirst: false }).limit(2000);
    fail(error); return data;
  }
  // Ajout ou mise à jour en lot (dossards, places, import)
  // En cas d'échec en cours de route, err.saved contient les lignes déjà enregistrées
  async function saveEntries(raceId, rows) {
    const out = [];
    try { for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500).map((e) => ({ ...(e.id ? { id: e.id } : {}), race_id: raceId, club_id: clubId, start_id: e.start_id,
        bib: e.bib || null, first_name: e.first_name || '', last_name: e.last_name, team: e.team || '', licence: e.licence || '',
        paid: !!e.paid, rank: e.rank || null, status: e.status || '' }));
      const news = part.filter((e) => !e.id); const olds = part.filter((e) => e.id);
      if (olds.length) { const { data, error } = await sb.from('race_entries').upsert(olds).select(ENTRY_COLS); fail(error); out.push(...data); }
      if (news.length) { const { data, error } = await sb.from('race_entries').insert(news).select(ENTRY_COLS); fail(error); out.push(...data); }
    } } catch (err) { err.saved = out; throw err; }
    return out;
  }
  // Refusé par la sécurité (forfait terminé) : rien n'est supprimé, sans erreur ; on le signale
  async function deleteEntries(ids) {
    for (let i = 0; i < ids.length; i += 200) {
      const part = ids.slice(i, i + 200);
      const { data, error } = await sb.from('race_entries').delete().in('id', part).select('id');
      fail(error);
      if (!data || data.length < part.length) { const e = new Error('Suppression refusée'); e.code = '42501'; throw e; }
    }
  }
  async function publicRace(slug) {
    const { data, error } = await sb.rpc('public_race', { p_slug: slug });
    fail(error); return data;
  }

  /* ---------- Connexion / inscription ---------- */
  async function signOut() { await sb.auth.signOut(); }

  return {
    sb, base, session, canOrganize, load, saveKit, saveStyle, setLogo, clearLogo, saveVisual, deleteVisual,
    team, invite, cancelInvite, removeMember, transferAdmin, inviteLink, redeem, photoThumb, setRiderPhoto, setRiderMinorOk,
    addPhoto, listPhotos, exportPhotos, photoUrl, thumbUrl, removePhoto, signOut, deleteAccount, pendingInvite, switchToInvite,
    races, saveRace, deleteRace, raceUnpublish, entries, saveEntries, deleteEntries, publicRace,
    billingPortal, billingInvoices, setMyName, changeEmail, changePassword, checkPassword,
    get clubId() { return clubId; },
  };
})();
