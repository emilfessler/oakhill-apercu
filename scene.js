/* La scène de l'accueil : l'heure de Genève et le chêne 3D, avec son film d'ouverture. */
const racine = document.documentElement, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- L'heure de Genève, heure d'hiver ou d'été ---
const heure = document.getElementById('heure');
const horloge = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const decalage = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', timeZoneName: 'shortOffset' });
function sonner() {
  const t = new Date(), ete = decalage.format(t).includes('+2');
  heure.textContent = `${horloge.format(t)}  (${ete ? 'CEST' : 'CET'})`;
  setTimeout(sonner, 1000 - (t.getMilliseconds() % 1000));
}
sonner();

// --- L'arbre ---
const cadre = document.getElementById('cadre'), toile = document.getElementById('scene');
try {
  const { creerArbre } = await import('./arbre.js'), variante = racine.dataset.matiere === 'scan' ? (await import('./scan.js')).scan : racine.dataset.matiere === 'vent' ? (await import('./vent.js')).vent : /^(grain|futur|chene)$/.test(racine.dataset.matiere) ? (await import('./grain.js'))[racine.dataset.matiere] : racine.dataset.variante === 'penombre' ? (await import('./penombre.js')).penombre : null;
  if (scrollY > 40) racine.classList.remove('ouverture'); // page rechargée plus bas : on ne ramène pas le lecteur en haut
  const film = racine.classList.contains('ouverture'), gestes = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  const sauter = () => { racine.classList.add('passe'); arbre.passer(); };
  const passer = (e) => { if (e.type === 'wheel' && Math.abs(e.deltaY) < 12) return; if (!e.metaKey && !e.ctrlKey && !e.altKey) sauter(); };
  const arbre = creerArbre(toile, { calme, cadre, variante, ouverture: film ? {
    habiller() { racine.classList.add('habille'); },
    fini() { racine.classList.remove('ouverture'); gestes.forEach((g) => removeEventListener(g, passer)); },
  } : null });
  clearTimeout(window.secours);
  if (film) {
    gestes.forEach((g) => addEventListener(g, passer, { passive: true }));
    document.querySelector('.passer').addEventListener('click', sauter);
    requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.add('prete'))); // la première image est rendue : le fondu peut partir
  }
  // Profondeur au défilement : la scène s'en va moins vite que la page, et l'objectif avance un peu dans le vallon.
  if (!calme) {
    let course = 1;
    const lieu = document.querySelector('.lieu');
    cadre.style.background = 'none'; // le fond de secours se découvrirait derrière le chêne quand la toile descend
    const poser = (p) => { toile.style.transform = p ? `translateY(${(p * course * 0.2).toFixed(1)}px)` : ''; lieu.style.opacity = p > 0.3 ? Math.max(0, 1 - (p - 0.3) * 5).toFixed(2) : ''; }; // la légende s'efface avant que l'herbe claire passe dessous
    const mesurer = () => { course = Math.max(1, cadre.getBoundingClientRect().bottom + scrollY); suivre(); };
    const suivre = () => { const p = Math.min(1, Math.max(0, scrollY / course)); arbre.defiler(p, poser); };
    addEventListener('scroll', suivre, { passive: true });
    new ResizeObserver(mesurer).observe(cadre); mesurer();
  }
  // L'arbre reste planté : un passage rapide du pointeur fait seulement frémir les feuilles et l'herbe.
  let x0 = 0, t0 = 0;
  cadre.addEventListener('pointermove', (e) => {
    const dx = e.clientX - x0, dt = Math.max(1, e.timeStamp - t0);
    if (e.pointerType === 'mouse' && dt < 80) arbre.souffler(Math.min(0.05, Math.abs(dx) / dt * 0.02));
    x0 = e.clientX; t0 = e.timeStamp;
  });
} catch (err) {
  // Pas de WebGL : on montre une image fixe du même arbre.
  console.warn('Scène 3D indisponible', err);
  racine.classList.remove('ouverture');
  const img = new Image();
  img.src = 'assets/' + (racine.dataset.matiere === 'scan' ? 'nuage' : /^(vent|grain|futur|chene)$/.test(racine.dataset.matiere) ? racine.dataset.matiere : racine.dataset.variante === 'penombre' ? 'penombre' : 'arbre') + '.webp'; img.alt = toile.getAttribute('aria-label');
  img.dataset.frLabel = toile.dataset.frLabel; img.dataset.enLabel = toile.dataset.enLabel;
  toile.replaceWith(img);
}
