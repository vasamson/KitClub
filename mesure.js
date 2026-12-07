// KitClub — compteur de visites, sans cookie et sans adresse IP.
// On note seulement : la page vue, d'où vient le visiteur (Google, Instagram…)
// et s'il arrive de l'extérieur. Rien n'est enregistré dans le navigateur.
// Les chiffres sont lisibles uniquement dans pilotage.html (compte du patron).
(() => {
  if (!/^(www\.)?kitclub\.fr$/.test(location.hostname)) return; // pas en local
  if (navigator.webdriver || document.visibilityState === 'prerender') return; // robots, préchargement
  try { if (localStorage.getItem('kc-no-track') === '1') return; } catch { /* stockage bloqué */ }

  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const ref = host(document.referrer);
  const utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
  const pick = (s) => (
    /google|bing|qwant|duckduckgo|ecosia|yahoo|search/.test(s) ? 'google'
      : /instagram|^ig$/.test(s) ? 'instagram'
        : /facebook|^fb$|fb\.com|messenger/.test(s) ? 'facebook'
          : /mail|outlook|brevo|newsletter|sendinblue/.test(s) ? 'mail'
            : 'autre');
  let source;
  if (utm) source = pick(utm);
  else if (!ref) source = 'direct';
  else if (ref === location.hostname.replace(/^www\./, '')) source = 'interne';
  else source = pick(ref);

  const path = (location.pathname || '/').slice(0, 80);
  fetch('https://wkjymrujrrhzxrfsrojm.supabase.co/rest/v1/rpc/track_view', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      apikey: 'sb_publishable_LL6ohnE_GIzylc_JO8Z8WQ_7KUnzalF',
      Authorization: 'Bearer sb_publishable_LL6ohnE_GIzylc_JO8Z8WQ_7KUnzalF',
    },
    body: JSON.stringify({ p_path: path, p_source: source, p_entry: source !== 'interne' }),
  }).catch(() => { /* jamais bloquant */ });
})();
