// KitClub — pilotage.html : les chiffres du site, réservés au patron.
// Tout vient d'une seule fonction de la base (admin_stats), qui refuse
// les comptes absents de la table site_owners.
const $ = (s) => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (p) p.append(n); return n; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = (n) => Math.round(n).toLocaleString('fr-FR');
const EUR = (c) => { const d = Math.abs(c) < 10000 && c % 100 ? 2 : 0; return `${(c / 100).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })} €`; };
const PLAN = { club: 'Club', pro: 'Club Pro', organisateur: 'Organisateur', '?': 'Autre' };
const PLAN_C = { club: '#0071e3', organisateur: '#d9480f', pro: '#5f3dc4', '?': '#86868b' };
const SRC = { google: ['Google et moteurs', '#0071e3'], instagram: ['Instagram', '#d6336c'], facebook: ['Facebook', '#5f3dc4'], direct: ['Lien direct', '#0e7490'], mail: ['E-mails', '#c98a00'], autre: ['Autres sites', '#86868b'] };
const PAGES = { '/': 'Accueil', '/index.html': 'Accueil', '/apercu.html': 'Accueil (aperçu)', '/inscription.html': 'Création de compte', '/connexion.html': 'Connexion',
  '/visuel-podium-cyclisme.html': 'Guide · Visuel podium', '/affiche-course-cycliste.html': 'Guide · Affiche de course', '/resultats-course-velo-instagram.html': 'Guide · Résultats Instagram',
  '/communication-club-cycliste.html': 'Guide · Communication club', '/conditions.html': 'Conditions', '/confidentialite.html': 'Confidentialité', '/mentions-legales.html': 'Mentions légales', '/404.html': 'Page introuvable' };
const IC = {
  euro: '<path d="M18 7a7 7 0 1 0 0 10M4 10h10M4 14h10"/>', card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.2 2.5 3.5 5.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', back: '<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>',
};
const ico = (k, c) => `<span class="pl-ic" style="--m:${c}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></span>`;
const ago = (t) => {
  const m = Math.round((Date.now() - Date.parse(t)) / 60000);
  if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24); return d === 1 ? 'hier' : `il y a ${d} jours`;
};
const day = (d, opt = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', opt);
const pct = (a, b) => (b ? Math.round((a - b) / b * 100) : null);

/* ---------- Bulle d'aide au survol ---------- */
const tip = document.createElement('div'); tip.className = 'pl-tip'; document.body.append(tip);
const showTip = (e, h) => { tip.innerHTML = h; tip.style.opacity = 1; tip.style.left = `${Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)}px`; tip.style.top = `${e.clientY - 10}px`; };
const hideTip = () => { tip.style.opacity = 0; };

/* ---------- Graphiques ---------- */
function niceMax(v) { if (v <= 0) return 4; const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function line(host, { labels, values, color, fmt, h = 320 }) {
  host.innerHTML = '';
  const w = host.clientWidth || 600; const pl = 48; const pb = 24; const pt = 10;
  const max = niceMax(Math.max(...values) * 1.1); const last = values.length - 1;
  const s = svgEl('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': 'Graphique' }, host);
  const X = (i) => pl + (last ? i * (w - pl - 8) / last : (w - pl) / 2); const Y = (v) => pt + (h - pt - pb) * (1 - v / max);
  for (let k = 0; k <= 4; k++) {
    const v = max * k / 4;
    svgEl('line', { x1: pl, x2: w, y1: Y(v), y2: Y(v), stroke: '#eef0f4' }, s);
    svgEl('text', { x: pl - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s).textContent = fmt(v, true);
  }
  const every = Math.ceil(labels.length / Math.max(2, Math.min(7, Math.floor((w - pl) / 80))));
  labels.forEach((l, i) => { if ((i % every === 0 && last - i >= every / 2) || i === last) svgEl('text', { x: X(i), y: h - 6, 'text-anchor': i === last ? 'end' : i === 0 ? 'start' : 'middle' }, s).textContent = l; });
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join('');
  const g = svgEl('linearGradient', { id: 'plg', x1: 0, x2: 0, y1: 0, y2: 1 }, svgEl('defs', {}, s));
  svgEl('stop', { offset: 0, 'stop-color': color, 'stop-opacity': 0.16 }, g); svgEl('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 }, g);
  svgEl('path', { d: `${d}L${X(last)},${Y(0)}L${X(0)},${Y(0)}Z`, fill: 'url(#plg)' }, s);
  svgEl('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, s);
  svgEl('circle', { cx: X(last), cy: Y(values[last]), r: 4.5, fill: color, stroke: '#fff', 'stroke-width': 2 }, s);
  const cl = svgEl('line', { y1: pt, y2: h - pb, stroke: '#c7c9d1', 'stroke-dasharray': '3 3', opacity: 0 }, s);
  const dot = svgEl('circle', { r: 5, fill: color, stroke: '#fff', 'stroke-width': 2, opacity: 0 }, s);
  const hit = svgEl('rect', { x: pl, y: 0, width: w - pl, height: h, fill: 'transparent' }, s);
  hit.addEventListener('mousemove', (e) => {
    const r = s.getBoundingClientRect(); const i = Math.max(0, Math.min(last, Math.round((e.clientX - r.left - pl) / ((w - pl - 8) / (last || 1)))));
    for (const [n, a] of [[cl, { x1: X(i), x2: X(i), opacity: 1 }], [dot, { cx: X(i), cy: Y(values[i]), opacity: 1 }]]) for (const k in a) n.setAttribute(k, a[k]);
    showTip(e, `<b>${esc(labels[i])}</b><br>${fmt(values[i])}`);
  });
  hit.addEventListener('mouseleave', () => { cl.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); hideTip(); });
}
function spark(host, values, color) {
  host.innerHTML = '';
  const w = host.clientWidth || 200; const h = 34; const max = Math.max(...values); const min = Math.min(...values); const last = values.length - 1;
  const s = svgEl('svg', { width: w, height: h, 'aria-hidden': 'true' }, host);
  const X = (i) => 2 + (last ? i * (w - 6) / last : 0); const Y = (v) => 3 + (h - 6) * (1 - (v - min) / ((max - min) || 1));
  svgEl('path', { d: values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(''), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, s);
  svgEl('circle', { cx: X(last), cy: Y(values[last]), r: 3.5, fill: color }, s);
}

/* ---------- État ---------- */
let days = Number(localStorage.getItem('kc-pl-days')) || 30;
let metric = 0;
let data = null;
let me = null;
let st = null; // chiffres Stripe en direct (fonction stripe-stats)
const goal = () => Number(localStorage.getItem('kc-pl-goal')) || 150000; // en centimes

function gate(title, text, link) {
  $('#pl-gate').hidden = false; $('#pl-body').hidden = true;
  $('#gate-t').textContent = title; $('#gate-p').textContent = text;
  $('#gate-a').hidden = !link;
  document.body.classList.remove('is-loading');
}

async function load() {
  document.body.classList.add('is-loading');
  const { data: r, error } = await KC.sb.rpc('admin_stats', { p_days: days });
  if (error) {
    if (error.code === '42501') return gate('Accès réservé', 'Cette page est réservée au patron de KitClub.', false);
    if (error.code === 'PGRST202' || error.code === '42883') return gate('Base pas encore prête', 'Lance la partie « Pilotage » de supabase/schema.sql dans Supabase, puis recharge la page.', false);
    return gate('Chiffres indisponibles', 'Connexion à la base impossible pour le moment. Réessaie dans un instant.', false);
  }
  data = r;
  $('#pl-gate').hidden = true; $('#pl-body').hidden = false;
  document.body.classList.remove('is-loading');
  paint();
}

/* ---------- Les quatre chiffres clés et la courbe ---------- */
const METRICS = [
  { t: 'Revenu mensuel récurrent', ic: 'euro', c: '#1f8a4c', key: 'mrr', src: 'Stripe', sub: 'Ce que rapportent les abonnements actifs chaque mois (un annuel compte pour 1/12)', fmt: (v, ax) => (ax ? N(v / 100) : EUR(v)) },
  { t: 'Encaissé', ic: 'card', c: '#0071e3', key: 'cash', src: 'Stripe', sub: 'Argent reçu chaque jour, net des frais Stripe', fmt: (v, ax) => (ax ? N(v / 100) : EUR(v)) },
  { t: 'Clubs payants', ic: 'users', c: '#a23fd1', key: 'paying', src: 'Supabase', sub: 'Clubs avec un forfait payant actif', fmt: (v) => N(v) },
  { t: 'Visites', ic: 'eye', c: '#0e7490', key: 'visits', src: 'Compteur KitClub', sub: 'Arrivées sur le site depuis l’extérieur, sans cookie', fmt: (v) => N(v) },
];
const per = () => (days === 7 ? '7 derniers jours' : days === 30 ? '30 derniers jours' : '12 derniers mois');

function paintKpis() {
  const k = data.kpi;
  const mrrD = k.mrr_prev == null ? null : k.mrr - k.mrr_prev;
  const vals = [
    [EUR(k.mrr), mrrD == null ? ['—', ''] : [`${mrrD >= 0 ? '+' : '−'}${EUR(Math.abs(mrrD))}`, mrrD > 0 ? 'up' : mrrD < 0 ? 'down' : ''], `sur ${per()}`],
    [EUR(k.cash), delta(pct(k.cash, k.cash_prev)), 'vs la période d’avant'],
    [N(k.paying), [`+${k.paying_new}`, k.paying_new ? 'up' : ''], `${per()} · ${k.cancels} résiliation${k.cancels > 1 ? 's' : ''}`],
    [N(k.visits), delta(pct(k.visits, k.visits_prev)), 'vs la période d’avant'],
  ];
  const box = $('#kpis'); box.innerHTML = '';
  METRICS.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pl-panel pl-kpi'; b.style.setProperty('--m', m.c); b.setAttribute('aria-pressed', i === metric);
    b.innerHTML = `<small>${ico(m.ic, m.c)}${m.t}</small><b>${vals[i][0]}</b><span><span class="pl-delta ${vals[i][1][1]}">${vals[i][1][0]}</span> <span class="vs">${vals[i][2]}</span></span><div class="sp"></div>`;
    b.addEventListener('click', () => { metric = i; paintKpis(); paintChart(); });
    box.append(b);
    spark(b.querySelector('.sp'), data.series.map((s) => s[m.key]), m.c);
  });
}
function delta(p) { return p == null ? ['—', ''] : [`${p >= 0 ? '+' : '−'}${Math.abs(p)} %`, p > 0 ? 'up' : p < 0 ? 'down' : '']; }

function paintChart() {
  const m = METRICS[metric]; const k = data.kpi; const ser = data.series;
  $('#c-title').textContent = m.t; $('#c-sub').textContent = m.sub; $('#c-src').textContent = m.src;
  const cmp = {
    mrr: [[EUR(k.mrr), 'aujourd’hui'], [k.paying ? EUR(Math.round(k.mrr / Math.max(1, k.paying))) : '—', 'par club payant'], [EUR(k.mrr * 12), 'sur un an']],
    cash: [[EUR(k.cash), per()], [EUR(k.fees), 'de frais Stripe'], [EUR(k.today_cash), 'aujourd’hui']],
    paying: [[N(k.paying), 'clubs payants'], [N(k.free), 'en Découverte'], [N(k.cancels), `résiliation${k.cancels > 1 ? 's' : ''}`]],
    visits: [[N(k.visits), 'visites'], [N(k.views), 'pages vues'], [k.visits ? `${(data.funnel.accounts / k.visits * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : '—', 'créent un compte']],
  }[m.key];
  $('#c-cmp').innerHTML = cmp.map(([a, b]) => `<span><b>${esc(a)}</b>${esc(b)}</span>`).join('');
  // Sur 12 mois : un point par semaine, pour une courbe lisible
  let labels = ser.map((s) => day(s.day)); let values = ser.map((s) => s[m.key]);
  if (days > 60) {
    const L = []; const V = [];
    for (let i = 0; i < ser.length; i += 7) {
      const chunk = ser.slice(i, i + 7);
      L.push(day(chunk[chunk.length - 1].day));
      V.push(m.key === 'cash' || m.key === 'visits' ? chunk.reduce((a, s) => a + s[m.key], 0) : chunk[chunk.length - 1][m.key]);
    }
    labels = L; values = V;
  }
  line($('#pl-chart'), { labels, values, color: m.c, fmt: m.fmt, h: innerWidth > 1180 ? 430 : 280 });
}

/* ---------- En-tête et objectif ---------- */
function paintHero() {
  const k = data.kpi; const now = new Date();
  $('#h-date').textContent = `${now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  const name = me?.user_metadata?.name ? `, ${me.user_metadata.name}` : '';
  $('#h-title').innerHTML = k.today_cash > 0 ? `Bonjour${esc(name)}, <em>+${EUR(k.today_cash)}</em> aujourd’hui.` : `Bonjour${esc(name)}.`;
  const chips = [[k.today_clubs, 'nouveau club', 'nouveaux clubs', '#a23fd1'], [k.today_visuals, 'visuel créé', 'visuels créés', '#d6336c'], [k.today_visits, 'visite', 'visites', '#0e7490']];
  if (k.failed_open) chips.push([k.failed_open, 'paiement refusé', 'paiements refusés', '#d92d20']);
  $('#h-chips').innerHTML = chips.map(([n, one, many, c]) => `<span class="pl-chip" style="--m:${c}"><i></i><b>${N(n)}</b> ${n > 1 ? many : one}</span>`).join('') + '<span class="pl-chip" style="--m:#86868b"><i></i>aujourd’hui</span>';
  const g = goal(); const p = Math.min(1, k.mrr / g); const C = 169.6;
  $('#goal').innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="#eef0f4" stroke-width="7"/><circle cx="32" cy="32" r="27" fill="none" stroke="#1f8a4c" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 32 32)"/><text x="32" y="36.5" text-anchor="middle" style="font:700 14px var(--font);fill:#1d1d1f">${Math.round(p * 100)} %</text></svg>
    <span><small style="color:var(--pgrey)">Objectif de revenu mensuel</small><b>${EUR(k.mrr)} / ${EUR(g)}</b><small style="color:var(--pgrey)">${k.mrr >= g ? 'Atteint, bravo !' : `Encore ${Math.ceil((g - k.mrr) / 4900)} club${Math.ceil((g - k.mrr) / 4900) > 1 ? 's' : ''} au forfait Club`}</small></span>`;
  document.querySelectorAll('[data-per]').forEach((n) => { n.textContent = per(); });
}
$('#goal').addEventListener('click', () => {
  const v = prompt('Objectif de revenu mensuel, en euros :', String(goal() / 100));
  const n = Math.round(Number(String(v || '').replace(/\s|€/g, '').replace(',', '.')) * 100);
  if (n > 0) { localStorage.setItem('kc-pl-goal', String(n)); paintHero(); }
});

/* ---------- À faire, état du site ---------- */
function paintTodo() {
  const t = data.todo; const items = [];
  if (st?.disputes > 0) items.push(['flag', '#d92d20', `${st.disputes} litige${st.disputes > 1 ? 's' : ''} ouvert${st.disputes > 1 ? 's' : ''}`, 'Réponds dans Stripe avant la date limite, sinon le paiement est perdu.', 'https://dashboard.stripe.com/disputes', 'Voir']);
  t.failed.forEach((f) => items.push(['x', '#d92d20', `Paiement refusé · ${f.name || 'club inconnu'}`, `${EUR(f.cents)} · ${ago(f.at)}. Stripe réessaie tout seul.`, 'https://dashboard.stripe.com/payments?status[0]=failed', 'Voir']));
  t.engagements.forEach((e) => items.push(['flag', '#0071e3', `Fin d’engagement · ${e.name}`, `le ${new Date(e.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`, null, '']));
  t.to_convert.forEach((c) => items.push(['user', '#a23fd1', `${c.name} a fini ses visuels offerts`, `${c.n} visuels en Découverte, inscrit ${ago(c.at)}`, null, '']));
  $('#todo').innerHTML = items.length
    ? items.slice(0, 6).map(([i, c, a, b, href, act]) => `<li>${ico(i, c)}<div>${esc(a)}<small>${esc(b)}</small></div>${href ? `<a href="${href}" target="_blank" rel="noopener">${act}</a>` : '<span></span>'}</li>`).join('')
    : '<li class="pl-empty" style="display:block">Rien à faire, tout roule.</li>';
}
function paintHealth() {
  const h = data.health; const mo = (b) => `${N(b / 1048576)} Mo`;
  const bar = (used, max) => { const p = Math.min(100, used / max * 100); return `<div class="pl-bar ${p > 90 ? 'bad' : p > 70 ? 'warn' : ''}"><i style="width:${Math.max(1, p)}%"></i></div>`; };
  let opt = false; try { opt = localStorage.getItem('kc-no-track') === '1'; } catch { /* rien */ }
  $('#health').innerHTML = `
    <div><p>Base de données<span>${mo(h.db_bytes)} sur 500 Mo</span></p>${bar(h.db_bytes, 500 * 1048576)}</div>
    <div><p>Photos des clubs<span>${(h.storage_bytes / 1073741824).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Go sur 1 Go</span></p>${bar(h.storage_bytes, 1073741824)}</div>
    <div class="pl-meta"><span>${N(h.users)} comptes · ${N(h.waitlist)} sur la liste d’attente</span><span>Dernier événement Stripe : ${h.last_stripe ? ago(h.last_stripe) : 'aucun pour l’instant'}</span></div>
    <label class="pl-check"><input type="checkbox" id="no-track" ${opt ? 'checked' : ''}> Ne pas compter mes propres visites sur cet appareil</label>`;
  $('#no-track').addEventListener('change', (e) => { try { localStorage.setItem('kc-no-track', e.target.checked ? '1' : '0'); } catch { /* rien */ } });
}

/* ---------- Fil en direct ---------- */
function paintFeed() {
  const row = (f) => {
    const who = esc(f.who || '');
    switch (f.kind) {
      case 'club': return ['user', '#a23fd1', 'Nouveau club', who, '', ''];
      case 'payment': return ['euro', '#1f8a4c', 'Paiement reçu', [who, PLAN[f.plan]].filter(Boolean).join(' · '), `+${EUR(f.cents)}`, 'up'];
      case 'failed': return ['x', '#d92d20', 'Paiement refusé', who || 'Club inconnu', EUR(f.cents), 'down'];
      case 'cancel': return ['x', '#d92d20', 'Résiliation', [who, PLAN[f.plan]].filter(Boolean).join(' · '), f.cents ? `−${EUR(-f.cents)}/mois` : '', 'down'];
      case 'refund': return ['back', '#d92d20', 'Remboursement', who, `−${EUR(-f.cents)}`, 'down'];
      case 'visuals': return ['img', '#d6336c', `${f.n} visuel${f.n > 1 ? 's' : ''} créé${f.n > 1 ? 's' : ''}`, who, '', ''];
      case 'waitlist': return ['mail', '#c98a00', `${f.n} inscrit${f.n > 1 ? 's' : ''} sur la liste d’attente`, '', '', ''];
      default: return ['flag', '#86868b', f.kind, who, '', ''];
    }
  };
  $('#feed').innerHTML = data.feed.length
    ? data.feed.map((f) => { const [i, c, t, s, v, cl] = row(f); return `<li>${ico(i, c)}<div><b>${esc(t)}</b><small>${s ? `${s} · ` : ''}${ago(f.at)}</small></div><em class="${cl}">${esc(v)}</em></li>`; }).join('')
    : '<li class="pl-empty">Rien pour l’instant.</li>';
}

/* ---------- Entonnoir ---------- */
function paintFunnel() {
  const f = data.funnel; const top = Math.sqrt(Math.max(1, f.visits)); // échelle racine : les petites étapes restent visibles
  const steps = [['Visites', f.visits], ['Comptes créés', f.accounts], ['E-mail confirmé', f.confirmed], ['1er visuel créé', f.first_visual], ['Clubs payants', f.paying]];
  const drops = ['ne créent pas de compte', 'ne confirment pas l’e-mail', 'ne font aucun visuel', 'restent en Découverte'];
  $('#f-sub').textContent = `Inscrits sur ${per()} · où ça bloque`;
  $('#funnel').innerHTML = steps.map(([l, n], i) => {
    const bar = `<div class="pl-step"><span>${l}</span><div class="pl-bar"><i style="width:${Math.sqrt(n) / top * 100}%"></i></div><b>${N(n)}</b></div>`;
    if (i === steps.length - 1) return bar;
    const next = steps[i + 1][1]; const lost = n ? Math.round((n - next) / n * 1000) / 10 : 0;
    return `${bar}<p class="pl-drop">${n ? `<b>−${lost.toLocaleString('fr-FR')} %</b> ${drops[i]}` : '—'}</p>`;
  }).join('');
}

/* ---------- Listes ---------- */
function blist(sel, rows) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  $(sel).innerHTML = rows.length
    ? rows.map((r) => `<div style="--m:${r.c}"><i></i><span>${esc(r.l)}</span><b>${N(r.n)}</b><div class="pl-bar"><i style="width:${r.n / max * 100}%"></i></div></div>`).join('')
    : '<p class="pl-empty">Pas encore de données.</p>';
}
function paintLists() {
  blist('#sources', data.sources.map((s) => ({ l: (SRC[s.source] || [s.source])[0], c: (SRC[s.source] || [0, '#86868b'])[1], n: s.n })));
  blist('#pages', data.pages.map((p) => ({ l: PAGES[p.path] || p.path, c: '#0e7490', n: p.n })));
  blist('#tpls', data.templates.map((t) => ({ l: t.template.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()), c: '#d6336c', n: t.n })));
  const plans = data.by_plan; const tot = plans.reduce((a, p) => a + p.cents, 0);
  $('#split').innerHTML = plans.map((p) => `<i style="flex:${Math.max(0, p.cents)};background:${PLAN_C[p.plan] || '#86868b'}" title="${esc(PLAN[p.plan] || p.plan)}"></i>`).join('');
  $('#plans').innerHTML = `<tr><th>Forfait</th><th class="n">Ventes</th><th class="n">Encaissé</th><th class="n">Part</th></tr>${
    plans.length ? plans.map((p) => `<tr><td><span style="color:${PLAN_C[p.plan] || '#86868b'}">■</span> ${esc(PLAN[p.plan] || p.plan)}</td><td class="n">${N(p.n)}</td><td class="n">${EUR(p.cents)}</td><td class="n">${tot ? Math.round(p.cents / tot * 100) : 0} %</td></tr>`).join('')
      : '<tr><td colspan="4" class="pl-sub">Aucun paiement sur la période. Les paiements apparaîtront ici dès que Stripe sera branché.</td></tr>'}`;
}

/* ---------- Stripe en direct (fonction serveur stripe-stats, lecture seule) ---------- */
async function loadStripe() {
  const { data: r, error } = await KC.sb.functions.invoke('stripe-stats', { body: {} });
  if (error) {
    const code = error.context?.status;
    st = { error: code === 404 ? 'La fonction stripe-stats n’est pas encore déployée dans Supabase.' : code === 403 ? 'Accès réservé au patron.' : 'Stripe ne répond pas pour le moment.' };
  } else st = r;
  paintStripe();
  if (data) paintTodo();
}
function paintStripe() {
  const box = $('#stripe');
  if (!st) return;
  if (st.error) { box.innerHTML = `<p class="pl-empty">${esc(st.error)}</p>`; return; }
  const dt = (s) => new Date(s * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const b = st.balance; const np = st.next_payout; const lp = st.last_payout; const sb = st.subs; const c = st.charges_30d;
  const tile = (label, value, sub, bad) => `<div${bad ? ' class="is-bad"' : ''}><small>${label}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  box.innerHTML = `<div class="pl-stripe__grid">
      ${tile('Disponible', b ? EUR(b.available) : '—', 'prêt à être viré')}
      ${tile('En attente', b ? EUR(b.pending) : '—', 'arrive sous quelques jours')}
      ${tile('Prochain virement', np ? EUR(np.amount) : '—', np ? `le ${dt(np.arrival)}${np.status === 'in_transit' ? ' · en route' : ''}` : lp ? `dernier : ${EUR(lp.amount)} le ${dt(lp.arrival)}` : 'chaque lundi')}
      ${tile('Abonnements actifs', sb ? N(sb.active) : '—', sb ? (sb.ending ? `dont ${sb.ending} s’arrête${sb.ending > 1 ? 'nt' : ''} en fin de période` : data ? `${N(data.kpi.paying)} club${data.kpi.paying > 1 ? 's' : ''} payant${data.kpi.paying > 1 ? 's' : ''} côté KitClub` : '') : '')}
      ${tile('Paiements en retard', sb && sb.past_due != null ? N(sb.past_due) : '—', 'Stripe relance tout seul', sb?.past_due > 0)}
      ${tile('Litiges ouverts', st.disputes != null ? N(st.disputes) : '—', st.disputes ? 'à traiter dans Stripe' : 'aucune contestation', st.disputes > 0)}
    </div>
    ${c ? `<p class="pl-sub">30 derniers jours : ${N(c.n)} paiement${c.n > 1 ? 's' : ''}, ${EUR(c.gross)} brut${c.refunded ? `, ${EUR(c.refunded)} remboursé${c.refunded > 100 ? 's' : ''}` : ''}${c.failed ? `, ${N(c.failed)} refusé${c.failed > 1 ? 's' : ''}` : ''}.</p>` : ''}
    <div class="pl-stripe__foot"><span class="pl-stripe__mode${st.live ? '' : ' is-test'}"><i></i>${st.live ? 'Production' : 'Mode test'} · ${ago(st.at)}</span><a href="https://dashboard.stripe.com/${st.live ? '' : 'test/'}dashboard" target="_blank" rel="noopener">Ouvrir Stripe ›</a></div>`;
}

function paint() { paintHero(); paintKpis(); paintChart(); paintTodo(); paintHealth(); paintFeed(); paintFunnel(); paintLists(); }

/* ---------- Période, rafraîchissement, navigation ---------- */
document.querySelectorAll('[data-days]').forEach((b) => {
  b.setAttribute('aria-pressed', Number(b.dataset.days) === days);
  b.addEventListener('click', () => {
    days = Number(b.dataset.days); localStorage.setItem('kc-pl-days', String(days));
    document.querySelectorAll('[data-days]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    load();
  });
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (data) { paintKpis(); paintChart(); } }, 150); });
setInterval(() => { if (data && document.visibilityState === 'visible') load(); }, 60000);
setInterval(() => { if (data && document.visibilityState === 'visible') loadStripe(); }, 300000);
const links = [...document.querySelectorAll('.pl-rail a[href^="#"]')];
links.forEach((a) => a.addEventListener('click', () => { links.forEach((x) => x.classList.toggle('on', x === a)); }));

(async () => {
  try { localStorage.setItem('kc-no-track', localStorage.getItem('kc-no-track') ?? '1'); } catch { /* rien */ } // le patron n'est pas compté par défaut
  me = await KC.session();
  if (!me) return gate('Connecte-toi', 'Cette page est réservée au patron de KitClub.', true);
  load();
  loadStripe();
})();
