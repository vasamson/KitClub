// KitClub — petits détails d'interface partagés par les pages de l'application
// UX.busy : bouton qui montre qu'il travaille · UX.undo : toast « Annuler » à la place d'un « Êtes-vous sûr ? »
// UX.live : validation pendant la saisie · UX.cascade : liste qui apparaît en cascade
(() => {
  /* ---------- Bouton qui charge ---------- */
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      if (btn.classList.contains('is-loading')) return;
      btn.dataset.idle = btn.innerHTML;
      btn.classList.add('is-loading');
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      if (label) btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${label}`;
      else btn.insertAdjacentHTML('afterbegin', '<span class="spin" aria-hidden="true"></span>');
    } else {
      if (!btn.classList.contains('is-loading')) return;
      btn.innerHTML = btn.dataset.idle || btn.innerHTML;
      btn.classList.remove('is-loading');
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  }

  /* ---------- Toast « Annuler » ---------- */
  // L'action est faite tout de suite à l'écran ; l'effacement définitif part après quelques secondes,
  // sauf si on clique sur « Annuler ». En quittant la page, les effacements en attente partent aussitôt.
  let box;
  const pending = new Set();
  function host() {
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      document.body.append(box);
    }
    return box;
  }
  function undo(text, { commit, restore, delay = 5000 } = {}) {
    const t = document.createElement('div');
    t.className = 'toast';
    const p = document.createElement('span'); p.textContent = text;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Annuler';
    const bar = document.createElement('i'); bar.style.animationDuration = `${delay}ms`;
    t.append(p, b, bar);
    host().prepend(t);
    let done = false;
    const close = () => { t.classList.add('is-out'); setTimeout(() => t.remove(), 250); };
    const job = { run() { if (done) return; done = true; clearTimeout(timer); pending.delete(job); close(); if (commit) Promise.resolve().then(commit).catch((e) => console.error(e)); } };
    const timer = setTimeout(() => job.run(), delay);
    pending.add(job);
    b.addEventListener('click', () => { if (done) return; done = true; clearTimeout(timer); pending.delete(job); close(); if (restore) restore(); });
    return job;
  }
  addEventListener('pagehide', () => { [...pending].forEach((j) => j.run()); });

  // Message simple (sans bouton)
  function toast(text, bad) {
    const t = document.createElement('div');
    t.className = `toast${bad ? ' is-bad' : ''}`;
    t.textContent = text;
    host().prepend(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 250); }, 2600);
  }

  /* ---------- Validation pendant la saisie ---------- */
  // Le message apparaît quand on quitte le champ (pas dès la première lettre), puis se met à jour à chaque frappe.
  const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // Règle unique du mot de passe, partout sur le site (inscription, oubli, Mon compte).
  // Supabase applique la même côté serveur (Authentication › Policies du mot de passe).
  const WEAK = ['password', 'motdepasse', 'azerty', 'qwerty', '123456', 'kitclub', 'velo', 'cyclisme', 'club'];
  function passRule(v) {
    if (!v) return '';
    if (v.length < 8) return `8 caractères minimum (encore ${8 - v.length}).`;
    if (v.length > 72) return '72 caractères maximum.';
    if (!/[a-zA-ZÀ-ÿ]/.test(v) || !/\d/.test(v)) return 'Mets au moins une lettre et un chiffre.';
    const low = v.toLowerCase().replace(/[^a-z]/g, '');
    if (/^(.)\1+$/.test(v) || WEAK.some((w) => low === w || low.replace(/\d/g, '') === w)) return 'Trop facile à deviner : choisis un mot de passe plus personnel.';
    return '';
  }
  function rule(input) {
    const v = input.value.trim();
    if (input.required && !v) return input.dataset.empty || 'À remplir.';
    if (!v) return '';
    if (input.dataset.pass !== undefined) return passRule(input.value);
    if (input.type === 'email' && !MAIL.test(v)) return 'Adresse e-mail incomplète (ex. : prenom@club.fr).';
    const min = Number(input.getAttribute('minlength')) || 0;
    if (min && input.value.length < min) return `${min} caractères minimum (encore ${min - input.value.length}).`;
    return '';
  }
  function live(input) {
    if (!input || input.dataset.live) return;
    input.dataset.live = '1';
    const wrap = input.closest('.field, .jf') || input.parentNode;
    let msg = wrap.querySelector('.field__msg');
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'field__msg';
      msg.id = `${input.id || 'f' + Math.random().toString(36).slice(2)}-msg`;
      wrap.append(msg);
    }
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), msg.id].filter(Boolean).join(' '));
    let touched = false;
    const paint = () => {
      const err = rule(input);
      wrap.classList.toggle('is-error', Boolean(err));
      wrap.classList.toggle('is-valid', !err && Boolean(input.value.trim()));
      input.setAttribute('aria-invalid', String(Boolean(err)));
      msg.textContent = err;
    };
    input.addEventListener('blur', () => { if (input.value || touched) { touched = true; paint(); } });
    input.addEventListener('input', () => { if (touched) paint(); else if (!rule(input)) wrap.classList.toggle('is-valid', Boolean(input.value.trim())); });
    input._uxCheck = () => { touched = true; paint(); return !rule(input); };
  }
  // Vérifie tous les champs d'un formulaire d'un coup (à l'envoi) et place le curseur sur le premier en erreur
  function checkAll(form) {
    let first = null;
    form.querySelectorAll('input').forEach((i) => { if (i._uxCheck && !i._uxCheck() && !first) first = i; });
    if (first) first.focus();
    return !first;
  }

  /* ---------- Liste en cascade ---------- */
  function cascade(list) {
    if (!list || !list.children.length) return;
    [...list.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 12)));
    list.classList.remove('is-cascading');
    void list.offsetWidth; // relance l'animation
    list.classList.add('is-cascading');
    clearTimeout(list._uxT);
    list._uxT = setTimeout(() => list.classList.remove('is-cascading'), 1200);
  }

  window.UX = { busy, undo, toast, live, checkAll, cascade, passRule };
})();
