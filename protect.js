// KitClub — protection des images et des visuels.
// Bloque le clic droit « Enregistrer l'image », le glisser-déposer vers le bureau
// et l'appui long sur téléphone. Le texte et les liens restent utilisables normalement.
// Empêche aussi un autre site d'afficher KitClub à l'intérieur du sien (« clickjacking »).
if (window.top !== window.self) { try { window.top.location.replace(window.location.href); } catch { document.documentElement.style.display = 'none'; } }
(() => {
  const PROTECTED = 'img, canvas, picture, svg, [style*="background-image"], .card, .kind__fig, .tpl__fig, .stage__frame';
  const guarded = (t) => t instanceof Element && t.closest(PROTECTED) && !t.closest('a[href], input, textarea, [contenteditable]');
  document.addEventListener('contextmenu', (e) => { if (guarded(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (guarded(e.target)) e.preventDefault(); });
  // Appui long (iOS / Android) et sélection des images
  const css = document.createElement('style');
  css.textContent = 'img,canvas,picture{-webkit-user-drag:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}';
  document.head.append(css);
})();
