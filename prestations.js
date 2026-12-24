/* Prestations : la section tient l'écran pendant que les titres se relaient. Celui qu'on lit prend toute la largeur, les suivants se précisent en montant.
   Sans ce script, ou si l'on préfère moins d'animations, c'est une simple liste centrée. */
const REGLAGES = {
  ligne: 0.41,       // hauteur de lecture, en part de l'écran
  ecart: 0.14,       // air en plus autour du titre lu, en part du pas
  flou: 6.5,         // px, en bas de l'écran
  repos: 0.2,        // part du relais où le titre reste posé, au départ comme à l'arrivée
  inertie: 0.09,     // s
  germe: [[0.36, 0.50], [0.10, 0.12]], // la pousse déjà sortie quand son titre arrive, sur ordinateur et sur téléphone ; puis la même chose quand une seule branche fait toute la section
  derive: [72, -56], // px : les feuilles glissent pendant la traversée de la section
  souris: [[-20, -14], [14, 10]], bascule: [5, 4], // px et degrés : la feuille du haut est plus proche
};
const section = document.querySelector('.vitrine');
if (section && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const plateau = section.querySelector('.plateau'), intitule = section.querySelector('h2'), liste = section.querySelector('.titres');
  const lis = [...liste.children], liens = lis.map((li) => li.querySelector('a')), feuilles = [...section.querySelectorAll('.feuille')];
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (x) => x * x * (3 - 2 * x);
  let H = 0, L = 0, pas = 0, petit = 0, relais = 1, long = 0, bas = 0, grands = [], demis = [], corps = 0, attendu = 0, avant = 0, pos = null, pousse = 0, saute = true;
  const tout = section.dataset.pousse === 'tout', tige = section.dataset.pousse && !tout ? +section.dataset.pousse : -1; // la branche pousse du premier au dernier titre, ou sous un seul, qui s'attarde
  const main = [0, 0], suivi = [0, 0];

  const mesurer = () => {
    const c = getComputedStyle(liste), sonde = document.createElement('i');
    sonde.style.cssText = 'position:absolute;visibility:hidden;width:var(--pas);height:var(--repos);margin-left:var(--pousse,0px)'; liste.append(sonde);
    H = plateau.clientHeight; L = plateau.clientWidth; pas = sonde.offsetWidth; corps = parseFloat(c.fontSize); petit = sonde.offsetHeight / corps; long = tige < 0 ? 0 : parseFloat(getComputedStyle(sonde).marginLeft) || 0; sonde.remove();
    relais = (section.offsetHeight - H - long) / (lis.length - 1);
    const utile = L - 2 * parseFloat(getComputedStyle(intitule).left);
    grands = liens.map((a) => Math.min(1, utile / a.scrollWidth)); demis = liens.map((a) => a.offsetWidth / 2);
    bas = intitule.offsetLeft + intitule.offsetWidth + 24;
    saute = true; demander();
  };
  const dessiner = (t) => {
    attendu = 0;
    const haut = section.getBoundingClientRect().top;
    if (haut > innerHeight * 1.3 || haut + section.offsetHeight < -300) { avant = 0; saute = true; return; }
    section.classList.toggle('tenue', haut <= 0 && haut + section.offsetHeight >= H);
    // Où en est-on : chaque titre reste posé un moment, puis passe la place
    const lu = tige < 0 ? 0 : borne(-haut - tige * relais, 0, long), f = borne((-haut - lu) / relais, 0, lis.length - 1), i = Math.floor(f), but = i + doux(borne((f - i - REGLAGES.repos) / (1 - 2 * REGLAGES.repos)));
    const dt = avant ? Math.min(0.05, (t - avant) / 1000) : 0.016; avant = t;
    if (saute || pos === null) { pos = but; saute = false; } else { pos = but + (pos - but) * Math.exp(-dt / REGLAGES.inertie); if (Math.abs(pos - but) < 0.0006) pos = but; }
    const germe = REGLAGES.germe[tout ? 1 : 0][L < 600 ? 1 : 0], pleine = tout ? (haut > 0 ? germe * borne(1 - haut / (H * 0.7)) : germe + (1 - germe) * borne(-haut / relais / (lis.length - 1.15))) : tige < 0 ? 1 : germe + (1 - germe) * borne((-haut - (tige - 0.25) * relais) / (long + 0.3 * relais));
    pousse = pleine + (pousse - pleine) * Math.exp(-dt / REGLAGES.inertie); if (Math.abs(pousse - pleine) < 0.0005) pousse = pleine;
    let bouge = pos !== but || pousse !== pleine;
    const titre = [H * REGLAGES.ligne, 0, 0]; // la place du titre lu : hauteur, demi-largeur, demi-hauteur
    lis.forEach((li, k) => {
      const d = k - pos, e = Math.abs(d), pres = doux(borne(1 - e)), taille = petit + (grands[k] - petit) * pres;
      titre[1] += pres * grands[k] * demis[k]; titre[2] += pres * grands[k] * corps * 0.42;
      const y = H * REGLAGES.ligne + Math.sign(d) * pas * (e + REGLAGES.ecart * Math.min(1, e));
      li.style.transform = `translate(-50%, -50%) translateY(${y.toFixed(2)}px) scale(${taille.toFixed(4)})`;
      liens[k].style.setProperty('--lueur', `${(borne(pres * 1.25 - 0.25) * 100).toFixed(1)}%`);
      const flou = Math.round(borne((y / H - REGLAGES.ligne - 0.05) / 0.5) * REGLAGES.flou * 4) / 4, v = flou ? `blur(${(flou / taille).toFixed(2)}px)` : '';
      if (liens[k].style.filter !== v) liens[k].style.filter = v;
      const gene = L / 2 - demis[k] * taille < bas; // un titre qui passerait sur l'intitulé s'efface avant
      li.style.opacity = gene ? borne((y - H * 0.11) / (H * 0.08)).toFixed(3) : 1;
      li.style.visibility = y < -pas || y > H + pas ? 'hidden' : '';
    });
    // Feuilles : elles dérivent avec la page et répondent à la souris
    const q = borne((innerHeight - haut) / (section.offsetHeight + innerHeight)) - 0.5, k = Math.exp(-dt / 0.18);
    for (const n of [0, 1]) { suivi[n] = main[n] + (suivi[n] - main[n]) * k; if (Math.abs(suivi[n] - main[n]) > 0.002) bouge = true; else suivi[n] = main[n]; }
    feuilles.forEach((e, n) => {
      const [x, y] = REGLAGES.souris[n], [rx, ry] = e.classList.contains('points') ? [0, 0] : REGLAGES.bascule; // en points, la feuille s'incline elle-même (visuels.js)
      e.style.transform = `perspective(1200px) translate3d(${(suivi[0] * x).toFixed(2)}px, ${(suivi[1] * y - q * REGLAGES.derive[n]).toFixed(2)}px, 0) rotateX(${(-suivi[1] * rx).toFixed(2)}deg) rotateY(${(suivi[0] * ry).toFixed(2)}deg)`;
    });
    section.dispatchEvent(new CustomEvent('regard', { detail: { souris: suivi, q, pos, pousse, titre } }));
    if (bouge) demander(); else avant = 0;
  };
  const demander = () => { attendu ||= requestAnimationFrame(dessiner); };

  addEventListener('scroll', demander, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; main[0] = e.clientX / innerWidth * 2 - 1; main[1] = e.clientY / innerHeight * 2 - 1; demander(); }, { passive: true });
  // Au clavier, on amène la page au titre choisi
  liens.forEach((a, k) => a.addEventListener('focus', () => { if (a.matches(':focus-visible')) scrollTo({ top: section.getBoundingClientRect().top + scrollY + k * relais + (tige >= 0 && k >= tige ? long : 0), behavior: 'instant' }); }));
  new ResizeObserver(mesurer).observe(plateau); // taille de l'écran
  const mots = new ResizeObserver(mesurer); lis.forEach((li) => mots.observe(li)); mots.observe(intitule); // langue, police chargée
  mesurer();
}
