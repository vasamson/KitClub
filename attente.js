// Page d'attente : inscription à la liste « préviens-moi au lancement ».
// L'inscription passe par la fonction join-waitlist (captcha) ou, sans captcha, par join_waitlist : elle ne révèle pas
// si une adresse est déjà inscrite (un doublon répond « ok » sans rien dire).
(() => {
  const API = 'https://wkjymrujrrhzxrfsrojm.supabase.co/rest/v1';
  const KEY = 'sb_publishable_LL6ohnE_GIzylc_JO8Z8WQ_7KUnzalF';
  const FN = 'https://wkjymrujrrhzxrfsrojm.supabase.co/functions/v1/join-waitlist';
  const form = document.getElementById('join');
  const email = document.getElementById('email');
  const club = document.getElementById('club');
  const trap = document.getElementById('website'); // pot de miel anti-robots (reste vide pour un humain)
  const btn = document.getElementById('join-btn');
  const msg = document.getElementById('join-msg');
  const hero = document.getElementById('hero');
  if (!form) return;
  const loadedAt = Date.now();

  // Compte à rebours jusqu'à l'ouverture (1er janvier 2027, heure de Paris)
  const cd = document.getElementById('countdown');
  if (cd) {
    const days = Math.ceil((new Date('2027-01-01T00:00:00+01:00') - Date.now()) / 86400000);
    cd.textContent = days > 1 ? ` · J-${days}` : days === 1 ? ' · demain' : '';
  }

  // Message : construit en texte (jamais de HTML venant de la saisie)
  const say = (text) => { msg.textContent = text || ''; msg.hidden = !text; };
  const sayMailto = () => {
    // Secours si l'inscription échoue : un lien « écris-nous » monté sans innerHTML
    msg.textContent = 'Oups, l’inscription n’est pas passée. ';
    const a = document.createElement('a');
    a.style.textDecoration = 'underline';
    const sujet = encodeURIComponent('Préviens-moi au lancement de KitClub');
    const corps = encodeURIComponent(`Bonjour, je veux être prévenu au lancement.\n\nAdresse : ${email.value.trim()}\nClub : ${club.value.trim()}`);
    a.href = `mailto:contact@kitclub.fr?subject=${sujet}&body=${corps}`;
    a.textContent = 'Écris-nous directement';
    msg.append(a, document.createTextNode(', on t’ajoute à la main.'));
    msg.hidden = false;
  };
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (localStorage.getItem('kc-attente') === '1') hero.classList.add('is-done');

  // Validation pendant la saisie : le message apparaît en quittant le champ, puis suit chaque frappe
  const box = email.closest('.jf');
  let touched = false;
  const paint = () => {
    const v = email.value.trim();
    const bad = !ok.test(v);
    box.classList.toggle('is-error', touched && bad);
    box.classList.toggle('is-valid', !bad);
    email.setAttribute('aria-invalid', String(touched && bad));
    if (touched) say(bad ? (v ? 'Adresse incomplète (ex. : prenom@club.fr).' : 'Écris ton adresse e-mail.') : '');
  };
  email.addEventListener('blur', () => { if (email.value) { touched = true; paint(); } });
  email.addEventListener('input', paint);

  // Le bouton montre qu'il travaille
  const idle = btn.innerHTML;
  const busy = (on) => { btn.disabled = on; btn.setAttribute('aria-busy', String(on)); btn.innerHTML = on ? '<span class="spin" aria-hidden="true"></span>Inscription…' : idle; };

  const done = () => { localStorage.setItem('kc-attente', '1'); hero.classList.add('is-done'); };

  // Inscrire une autre adresse (ordinateur partagé, autre membre du club) : on réaffiche le formulaire
  const again = document.getElementById('again');
  if (again) again.addEventListener('click', () => {
    localStorage.removeItem('kc-attente');
    hero.classList.remove('is-done');
    form.reset(); touched = false; paint(); say('');
    email.focus();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mail = email.value.trim().toLowerCase();
    if (!ok.test(mail)) { touched = true; paint(); email.focus(); return; }
    // Anti-robot : champ caché rempli, ou formulaire renvoyé en moins d'une seconde → on fait semblant d'accepter
    if ((trap && trap.value) || Date.now() - loadedAt < 1000) { done(); return; }
    say(''); busy(true);
    const clubVal = club.value.trim().slice(0, 120) || null;
    const post = (path, body) => fetch(API + path, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(body),
    });
    // Jeton anti-robots (undefined tant que le captcha n'est pas activé)
    let token;
    // En cas d'échec, le code entre parenthèses aide à comprendre (navigateur : code Cloudflare, serveur : « s »)
    try { token = await (window.KCcaptcha ? window.KCcaptcha() : undefined); } catch (err) { busy(false); say(`${window.KCcaptchaKO} (${String(err && err.message || '').replace('captcha', '').trim() || 'n'})`); return; }
    try {
      let r = { status: 404 };
      // 0) Avec le captcha : la fonction join-waitlist vérifie le jeton puis inscrit l'adresse
      if (token) {
        r = await fetch(FN, {
          method: 'POST',
          headers: { apikey: KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: mail, club: clubVal, token }),
        });
        if (r.status === 403) { const j = await r.json().catch(() => ({})); say(`${window.KCcaptchaKO} (s ${(j.codes || []).join(' ')})`.replace(' )', ')')); return; }
      }
      // 1) Sans captcha (ou fonction pas encore en ligne) : fonction SQL sans fuite d'énumération
      if (r.status === 404) r = await post('/rpc/join_waitlist', { p_email: mail, p_club: clubVal });
      // 2) Si la fonction n'est pas encore en place (404), on retombe sur l'insertion directe
      if (r.status === 404) {
        r = await post('/waitlist', { email: mail, club: clubVal });
        if (r.status === 409) r = { ok: true }; // déjà inscrit : c'est bon aussi
      }
      if (!r.ok) throw new Error(String(r.status));
      done();
    } catch {
      sayMailto();
    } finally { busy(false); }
  });
})();

// Visite guidée : un bouton ouvre son écran (le faux tableau de bord change à droite)
(() => {
  const btns = [...document.querySelectorAll('.tour__b')];
  if (!btns.length) return;
  const title = document.getElementById('scr-title');
  const navs = [...document.querySelectorAll('.scr__nav')];
  const show = (b, focus) => {
    btns.forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).classList.toggle('is-on', on); });
    title.textContent = b.dataset.nav;
    navs.forEach((n) => n.classList.toggle('is-on', n.dataset.n === b.dataset.nav));
    if (focus) b.focus();
  };
  btns.forEach((b, i) => {
    b.tabIndex = i ? -1 : 0;
    b.addEventListener('click', () => show(b));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      show(btns[(i + d + btns.length) % btns.length], true);
    });
  });
})();
