/* Accueil d'après la maquette : principes à faire défiler, équipe en carrousel. Le reste vient de page.js. */
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, glisse = calme ? 'instant' : 'smooth';

// --- Principes : la barre suit le défilement, et le commande ---
const principes = document.querySelector('.principes'), piste = document.querySelector('.piste');
const course = () => principes.scrollWidth - principes.clientWidth;
function suivre() {
  const c = course(), p = c > 1 ? principes.scrollLeft / c : 0;
  piste.hidden = c <= 1; principes.tabIndex = c > 1 ? 0 : -1; // tout est visible : plus rien à faire défiler
  piste.value = p * 100; piste.style.setProperty('--p', p);
}
principes.addEventListener('scroll', suivre, { passive: true });
piste.addEventListener('input', () => { principes.scrollLeft = piste.value / 100 * course(); });
for (const [quand, oui] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) piste.addEventListener(quand, () => principes.classList.toggle('libre', oui)); // pas d'aimant pendant qu'on tire la barre
new ResizeObserver(suivre).observe(principes);

// --- Équipe : le portrait au centre est allumé, les flèches passent au suivant ---
const equipe = document.querySelector('.equipe'), membres = [...equipe.children], avant = document.querySelector('.avant'), apres = document.querySelector('.apres');
let actif = -1;
const place = (li) => li.offsetLeft + li.offsetWidth / 2 - equipe.clientWidth / 2;
function allumer(i) {
  if (i === actif) return;
  actif = i;
  membres.forEach((li, k) => { li.classList.toggle('actif', k === i); const d = li.querySelector('details'); if (d && k !== i) d.open = false; });
  avant.setAttribute('aria-disabled', i === 0); apres.setAttribute('aria-disabled', i === membres.length - 1);
}
const aller = (i, behavior = glisse) => { if (membres[i]) equipe.scrollTo({ left: place(membres[i]), behavior }); };
const proche = () => { let m = 0; membres.forEach((li, k) => { if (Math.abs(place(li) - equipe.scrollLeft) < Math.abs(place(membres[m]) - equipe.scrollLeft)) m = k; }); return m; };
avant.addEventListener('click', () => aller(actif - 1));
apres.addEventListener('click', () => aller(actif + 1));
equipe.addEventListener('scroll', () => allumer(proche()), { passive: true });
membres.forEach((li, i) => {
  li.addEventListener('click', () => { if (i !== actif) aller(i); });
  li.addEventListener('focusin', () => { if (i !== actif) aller(i, 'instant'); });
});
let largeur = 0;
new ResizeObserver(() => { if (equipe.clientWidth === largeur) return; largeur = equipe.clientWidth; const i = actif < 0 ? 2 : actif; aller(i, 'instant'); allumer(i); }).observe(equipe); // au départ, le troisième portrait, comme sur la maquette

// --- Un lien du menu amène au titre : l'en-tête ne revient pas se poser dessus ---
const tete = document.querySelector('.tete');
let saut = 0;
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash !== '#contenu') saut = performance.now(); });
addEventListener('scroll', () => { if (performance.now() - saut < 400 && scrollY > 120) requestAnimationFrame(() => tete.classList.add('range')); }, { passive: true });
