/* Commun à toutes les pages : langue, menu, en-tête. */
const racine = document.documentElement;

// --- Langues : l'anglais est dans la page, le français dans data-fr ---
document.querySelectorAll('[data-fr]').forEach((e) => { e.dataset.en = e.textContent; });
document.querySelectorAll('[data-fr-label]').forEach((e) => { e.dataset.enLabel = e.getAttribute('aria-label'); });
function parler(langue) {
  racine.lang = langue;
  document.querySelectorAll('[data-fr]').forEach((e) => { e.textContent = e.dataset[langue]; });
  document.querySelectorAll('[data-fr-label]').forEach((e) => { e.setAttribute(e.tagName === 'IMG' ? 'alt' : 'aria-label', e.dataset[langue + 'Label']); });
  document.querySelectorAll('[data-langue]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.langue === langue));
  try { localStorage.setItem('langue', langue); } catch {}
}
document.querySelectorAll('[data-langue]').forEach((b) => b.addEventListener('click', () => parler(b.dataset.langue)));
try { if (localStorage.getItem('langue') === 'fr') parler('fr'); } catch {}

racine.classList.remove('traduit');

// --- Menu sur petit écran ---
const bascule = document.querySelector('.bascule'), menu = document.getElementById('menu');
const ouvrir = (oui, clavier = false) => { menu.classList.toggle('net', clavier); menu.classList.toggle('ouvert', oui); bascule.setAttribute('aria-expanded', oui); };
bascule.addEventListener('click', (e) => ouvrir(!menu.classList.contains('ouvert'), e.detail === 0)); // detail = 0 : clavier
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('ouvert')) { ouvrir(false, true); bascule.focus(); } });
menu.addEventListener('click', (e) => { if (e.target.closest('a')) ouvrir(false); });

// --- L'en-tête se range quand on descend, revient quand on remonte ---
const tete = document.querySelector('.tete');
let y0 = scrollY;
addEventListener('scroll', () => {
  const y = Math.max(0, scrollY);
  if (y < 120) tete.classList.remove('range');
  else if (Math.abs(y - y0) > 6) tete.classList.toggle('range', y > y0 && !menu.classList.contains('ouvert'));
  y0 = y;
}, { passive: true });

// --- Un lien vers une prestation l'ouvre en arrivant ---
const viser = () => {
  const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (!(d instanceof HTMLDetailsElement)) return;
  d.parentElement.querySelectorAll('details').forEach((x) => { x.open = x === d; });
  d.scrollIntoView();
};
addEventListener('hashchange', viser); viser();
