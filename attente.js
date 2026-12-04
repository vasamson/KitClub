// Page d'attente : inscription à la liste « prévenez-moi au lancement » (table Supabase waitlist, insertion seule)
(() => {
  const URL_ = 'https://wkjymrujrrhzxrfsrojm.supabase.co/rest/v1/waitlist';
  const KEY = 'sb_publishable_LL6ohnE_GIzylc_JO8Z8WQ_7KUnzalF';
  const form = document.getElementById('join');
  const email = document.getElementById('email');
  const club = document.getElementById('club');
  const btn = document.getElementById('join-btn');
  const msg = document.getElementById('join-msg');
  const hero = document.getElementById('hero');
  if (!form) return;

  // Compte à rebours jusqu'à l'ouverture (1er janvier 2027, heure de Paris)
  const cd = document.getElementById('countdown');
  if (cd) {
    const days = Math.ceil((new Date('2027-01-01T00:00:00+01:00') - Date.now()) / 86400000);
    cd.textContent = days > 1 ? ` · J-${days}` : days === 1 ? ' · demain' : '';
  }

  const say = (html) => { msg.innerHTML = html; msg.hidden = !html; };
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

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mail = email.value.trim().toLowerCase();
    if (!ok.test(mail)) { touched = true; paint(); email.focus(); return; }
    say(''); busy(true);
    try {
      const r = await fetch(URL_, {
        method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ email: mail, club: club.value.trim().slice(0, 120) || null }),
      });
      // 409 : adresse déjà inscrite, c'est bon aussi
      if (!r.ok && r.status !== 409) throw new Error(String(r.status));
      localStorage.setItem('kc-attente', '1');
      hero.classList.add('is-done');
    } catch {
      const sujet = encodeURIComponent('Préviens-moi au lancement de KitClub');
      const corps = encodeURIComponent(`Bonjour, je veux être prévenu au lancement.\n\nAdresse : ${mail}\nClub : ${club.value.trim()}`);
      say(`Oups, l’inscription n’est pas passée. <a href="mailto:contact@kitclub.fr?subject=${sujet}&amp;body=${corps}" style="text-decoration:underline">Écris-nous directement</a>, on t’ajoute à la main.`);
    } finally { busy(false); }
  });
})();
