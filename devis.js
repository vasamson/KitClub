// KitClub : devis imprimable, préparé sur l'appareil (rien n'est envoyé ni enregistré)
(() => {
  const $ = (s) => document.querySelector(s);
  const O = KITCLUB.offres;
  const eur = (n) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
  const day = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  // Un choix par forfait et par formule
  const CHOIX = [];
  ['club', 'pro'].forEach((k) => {
    const t = O[k].tarifs;
    CHOIX.push(
      { id: `${k}_an`, label: `${O[k].nom} · Annuel (${eur(t.an)} par an)`, lines: [[`Forfait ${O[k].nom}, formule annuelle`, '12 mois, payé d’avance', 1, t.an]],
        note: 'Paiement en une fois, par carte bancaire ou par virement.' },
      { id: `${k}_engage`, label: `${O[k].nom} · Engagement 12 mois (${eur(t.engage)} par mois)`, lines: [[`Forfait ${O[k].nom}, engagement 12 mois`, 'Abonnement mensuel, 12 mois au minimum', 12, t.engage]],
        note: 'Prélèvement mensuel par carte bancaire. Après 12 mois, l’abonnement continue au mois, au même prix, résiliable à tout moment.' },
      { id: `${k}_mois`, label: `${O[k].nom} · Sans engagement (${eur(t.mois)} par mois)`, lines: [[`Forfait ${O[k].nom}, sans engagement`, 'Abonnement mensuel, résiliable à tout moment', 12, t.mois]],
        note: 'Prélèvement mensuel par carte bancaire. Total donné à titre indicatif sur 12 mois : le club peut résilier à tout moment.' },
    );
  });
  CHOIX.push({ id: 'organisateur', label: `Organisateur (${O.organisateur.prix} par course)`, race: true, lines: [['Forfait Organisateur', 'Engagés, dossards, résultats, page de la course et visuels de l’épreuve. Actif jusqu’à 30 jours après la course, et au moins 90 jours après le paiement.', 1, 179]],
    note: 'Paiement unique, sans abonnement, par carte bancaire ou par virement.' });

  const sel = $('#dv-plan');
  CHOIX.forEach((c) => sel.append(new Option(c.label, c.id)));
  const q = new URLSearchParams(location.search);
  const want = `${q.get('offre') || ''}${q.get('f') ? `_${q.get('f')}` : ''}`;
  if (CHOIX.some((c) => c.id === want)) sel.value = want;
  else if (q.get('offre') === 'organisateur') sel.value = 'organisateur';
  else sel.value = 'club_an';

  // Numéro et dates du devis
  const now = new Date();
  const valid = new Date(now); valid.setDate(valid.getDate() + 30);
  const pad = (n) => String(n).padStart(2, '0');
  $('#dv-num').textContent = `D-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  $('#dv-date').textContent = day(now);
  $('#dv-valid').textContent = day(valid);

  function paint() {
    const c = CHOIX.find((x) => x.id === sel.value) || CHOIX[0];
    $('#dv-race-box').hidden = !c.race;
    const club = $('#dv-club').value.trim() || 'Nom du club';
    const addr = $('#dv-addr').value.trim();
    $('#dv-client').textContent = addr ? `${club}\n${addr}` : club;

    const body = $('#dv-lines'); body.innerHTML = '';
    let total = 0;
    c.lines.forEach(([title, sub, qty, unit]) => {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      const b = document.createElement('b'); b.textContent = title;
      const sm = document.createElement('small');
      const race = c.race && $('#dv-race').value.trim();
      sm.textContent = race ? `${race}. ${sub}` : sub;
      td.append(b, sm);
      const cell = (t) => { const x = document.createElement('td'); x.className = 'num'; x.textContent = t; return x; };
      tr.append(td, cell(qty === 12 ? '12 mois' : String(qty)), cell(eur(unit)), cell(eur(unit * qty)));
      body.append(tr); total += unit * qty;
    });
    $('#dv-total').textContent = eur(total);

    const notes = $('#dv-notes'); notes.innerHTML = '';
    [c.note,
      c.race ? 'Remboursable tant qu’aucun visuel de la course n’a été créé.' : 'Première souscription : satisfait ou remboursé pendant 14 jours, sans justification.',
      'Une facture au nom du club est envoyée par e-mail après chaque paiement.',
    ].forEach((t) => { const p = document.createElement('p'); p.textContent = t; notes.append(p); });
  }

  ['#dv-club', '#dv-addr', '#dv-race'].forEach((s) => $(s).addEventListener('input', paint));
  sel.addEventListener('change', paint);
  $('#dv-print').addEventListener('click', () => window.print());
  paint();
})();
