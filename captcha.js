// Captcha anti-robots (Cloudflare Turnstile).
// Invisible pour presque tout le monde : une case « Je suis humain » n'apparaît
// que si Cloudflare a un doute. Le script de Cloudflare n'est chargé qu'au moment
// d'envoyer un formulaire (connexion, inscription, liste d'attente), pas avant.
//
// KCcaptcha() renvoie un jeton à usage unique, ou undefined tant que la clé n'est pas
// renseignée (le site marche alors comme avant, sans captcha).
// Le jeton est vérifié côté serveur : par Supabase (Authentication › Attack Protection)
// pour les comptes, par la fonction join-waitlist pour la liste d'attente.
(() => {
  // Clé PUBLIQUE du widget (Cloudflare › Turnstile › Site Key). Vide = captcha désactivé.
  const SITE_KEY = '0x4AAAAAAGu3skGAl0zNX88a';
  const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  let loading = null;

  const load = () => loading || (loading = new Promise((ok, ko) => {
    if (window.turnstile) { ok(); return; }
    const s = document.createElement('script');
    s.src = SRC; s.async = true;
    s.onload = () => ok();
    s.onerror = () => { loading = null; ko(new Error('captcha')); };
    document.head.append(s);
  }));

  // Emplacement de la case, en bas de l'écran (vide et invisible la plupart du temps)
  const holder = () => {
    let box = document.getElementById('kc-captcha');
    if (!box) {
      box = document.createElement('div');
      box.id = 'kc-captcha';
      box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999';
      document.body.append(box);
    }
    return box;
  };

  window.KCcaptchaKO = 'La vérification anti-robots n’a pas abouti. Recharge la page et réessaie.';
  window.KCcaptcha = async () => {
    if (!SITE_KEY) return undefined;
    await load();
    return new Promise((ok, ko) => {
      let id = null;
      const end = (fn, v) => { try { window.turnstile.remove(id); } catch { /* déjà retiré */ } fn(v); };
      id = window.turnstile.render(holder(), {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        language: 'fr',
        callback: (token) => setTimeout(() => end(ok, token), 0),
        'error-callback': (code) => { setTimeout(() => end(ko, new Error(`captcha ${code || ''}`.trim())), 0); return true; },
        'timeout-callback': () => setTimeout(() => end(ko, new Error('captcha timeout')), 0),
      });
    });
  };
})();
