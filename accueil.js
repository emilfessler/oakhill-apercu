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
const equipe = document.querySelector('.equipe');
if (equipe) {
const membres = [...equipe.children], avant = document.querySelector('.avant'), apres = document.querySelector('.apres');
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
}

// --- Un lien du menu amène au titre : l'en-tête ne revient pas se poser dessus ---
const tete = document.querySelector('.tete');
let saut = 0;
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash !== '#contenu') saut = performance.now(); });
addEventListener('scroll', () => { if (performance.now() - saut < 400 && scrollY > 120) requestAnimationFrame(() => tete.classList.add('range')); }, { passive: true });

// --- Prestations : la ligne qu'on lit s'allume, celles d'en dessous se précisent en montant ---
const lignes = [...document.querySelectorAll('.lignes a')];
if (lignes.length) {
  let visee = null, lue = null, attendu = 0;
  const grand = !!lignes[0].closest('.defile'); // en très grand : on lit au milieu de l'écran, et le flou vient des deux côtés
  const eclairer = () => {
    attendu = 0;
    const r = lignes.map((a) => a.parentElement.getBoundingClientRect()), pas = (r.at(-1).top - r[0].top) / (r.length - 1), repere = innerHeight * (grand ? 0.5 : 0.42);
    if (r[0].top > innerHeight * 1.2 || r.at(-1).bottom < -200) return;
    const d = r.map((b) => ((b.top + b.bottom) / 2 - repere) / pas); // distance à la hauteur de lecture, en lignes
    const a = visee || lignes[d.reduce((m, x, i) => (Math.abs(x) < Math.abs(d[m]) ? i : m), 0)];
    if (a !== lue) { lue?.classList.remove('lue'); a.classList.add('lue'); lue = a; }
    if (!calme) lignes.forEach((l, i) => { const f = l === visee ? 0 : grand ? Math.min(0.03, Math.max(0, Math.round((Math.abs(d[i]) - 0.45) * 20) * 0.002)) : Math.min(0.04, Math.max(0, (d[i] - 0.7) * 0.017)); const v = f > 0.001 ? `blur(${f.toFixed(3)}em)` : ''; if (l.style.filter !== v) l.style.filter = v; });
  };
  const demander = () => { attendu ||= requestAnimationFrame(eclairer); };
  const viser = (a) => { visee = a; demander(); };
  for (const a of lignes) {
    a.addEventListener(grand ? 'pointermove' : 'pointerenter', (e) => { if (e.pointerType === 'mouse' && visee !== a && (!grand || e.movementX || e.movementY)) viser(a); }); // en grand, le pointeur est presque toujours sur un titre : seul un vrai geste compte
    a.addEventListener('pointerleave', () => viser(null));
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) viser(a); });
    a.addEventListener('blur', () => viser(null));
  }
  addEventListener('scroll', () => { if (grand && visee && !visee.matches(':focus-visible')) visee = null; demander(); }, { passive: true }); addEventListener('resize', demander); eclairer(); demander();
}

// --- Pied : le relief passe un peu moins vite que la page ---
const pied = document.querySelector('.texture'), relief = document.querySelector('.relief:not(.plantee) img');
if (relief && !calme) {
  const suivrePied = () => { const b = pied.getBoundingClientRect(); if (b.top < innerHeight) relief.style.transform = `translateY(${(Math.min(1, (innerHeight - b.top) / b.height) * b.height * 0.1).toFixed(1)}px)`; };
  addEventListener('scroll', suivrePied, { passive: true }); suivrePied();
}
