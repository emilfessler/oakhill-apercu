/* Mouvement de l'accueil. Chaque scène se joue une fois, à sa première apparition, et dit quelque chose du contenu.
   Tout part d'ici : sans ce script, ou si l'on préfère moins d'animations, la page est simplement déjà en place. */
import { chene } from './chene-points.js';

const SORTIE = 'cubic-bezier(0.23, 1, 0.32, 1)', TRAJET = 'cubic-bezier(0.77, 0, 0.175, 1)';
const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && Element.prototype.animate) {
  const plusBas = (e) => e.getBoundingClientRect().top > innerHeight; // ce qui est déjà à l'écran ne disparaît pas pour réapparaître
  const joue = (e, images, duration, delay = 0, easing = SORTIE, plus = {}) => e.animate(images, { duration, delay, easing, fill: 'backwards', ...plus });

  // Une scène : cachée tant qu'elle est sous l'écran, jouée quand elle entre. Passée d'un saut, elle est posée sans rejouer.
  const scenes = new Map();
  const guet = new IntersectionObserver((vues) => {
    for (const v of vues) {
      const passee = v.boundingClientRect.bottom < 0;
      if (!v.isIntersecting && !passee) continue;
      guet.unobserve(v.target);
      const s = scenes.get(v.target);
      s.caches.forEach((e) => e.classList.remove('attente'));
      if (!passee) s.jouer();
    }
  }, { rootMargin: '0px 0px -14% 0px' });
  const scene = (e, caches, jouer) => {
    if (!e || !plusBas(e)) return;
    caches.forEach((c) => c.classList.add('attente'));
    scenes.set(e, { caches, jouer });
    guet.observe(e);
  };

  // Titres : chaque ligne monte derrière son propre bord
  for (const h of $$('h2:not(.petit)')) {
    if (!plusBas(h)) continue;
    const lignes = [];
    for (const n of [...h.childNodes]) {
      if (n.nodeName === 'BR') { n.remove(); continue; }
      if (!n.textContent.trim()) continue;
      const bord = document.createElement('span'), ligne = document.createElement('span');
      bord.className = 'bord'; ligne.className = 'ligne';
      h.insertBefore(bord, n); bord.append(ligne); ligne.append(n);
      if (lignes.length) h.insertBefore(document.createTextNode(' '), bord); // un lecteur d'écran sépare toujours les mots
      lignes.push(ligne);
    }
    scene(h, lignes, () => lignes.forEach((l, i) => joue(l, { transform: ['translateY(115%)', 'none'] }, 800, i * 80)));
  }

  // Chiffres
  const chiffres = $$('.chiffres > div');
  scene($('.chiffres'), chiffres, () => chiffres.forEach((d, i) => joue(d, { opacity: [0, 1], transform: ['translateY(16px)', 'none'] }, 600, [0, 60, 110, 150][i])));

  // Pictogrammes : ils se dessinent au trait
  const dessiner = (carte, delay) => $$('.tuile path', carte).forEach((p, i) => {
    p.setAttribute('pathLength', 1);
    joue(p, [
      { opacity: 0, strokeDasharray: '1 2', strokeDashoffset: 1 },
      { opacity: 1, strokeDasharray: '1 2', strokeDashoffset: 0.94, offset: 0.06, easing: TRAJET }, // sans quoi un bout de trait rond se voit avant le départ
      { opacity: 1, strokeDasharray: '1 2', strokeDashoffset: 0 },
    ], 700, delay + i * 70, 'linear');
  });

  // Principes : les cartes arrivent du côté où elles défilent, la barre s'étire dans le même sens
  const principes = $('.principes'), cartes = $$('.principes > li'), piste = $('.piste');
  scene(principes, [...cartes, piste], () => {
    cartes.forEach((c, i) => { const t = [0, 70, 130, 180][i]; joue(c, { opacity: [0, 1], transform: ['translateX(56px)', 'none'] }, 750, t); dessiner(c, t + 180); });
    joue(piste, { clipPath: ['inset(0 100% 0 0)', 'inset(0)'] }, 900, 120);
  });

  // Équipe : les portraits s'écartent depuis celui du centre
  const equipe = $('.equipe'), membres = $$('.equipe > li');
  scene(equipe, membres, () => {
    const milieu = Math.max(0, membres.findIndex((m) => m.classList.contains('actif')));
    membres.forEach((m, i) => { const d = i - milieu; joue(m, { opacity: [0, 1], transform: [d ? `translateX(${-d * 48}px)` : 'scale(0.96)', 'none'] }, 850, Math.abs(d) * 60); });
  });

  // Intégration : le trait avance à vitesse constante, une semaine puis deux, et chaque étape s'éveille à son passage
  const liste = $('.etapes'), etapes = $$('.etapes > li');
  scene(liste, [liste], () => {
    const debout = getComputedStyle(etapes[0]).display === 'grid', depart = debout ? 'inset(0 -4px 100% -4px)' : 'inset(-4px 100% -4px 0)';
    let t = 150;
    etapes.forEach((li, i) => {
      const duree = i ? 440 : 220, dernier = i === etapes.length - 1;
      joue(li, { clipPath: [depart, 'inset(-4px)'] }, duree, t, 'linear', { pseudoElement: '::before' });
      joue($('.rang', li), { transform: ['scale(0.4)', 'none'], opacity: [0, 1] }, 260, t, SORTIE, { pseudoElement: '::after' });
      for (const [k, e] of [$('.rang', li), $('h3', li), $('p', li)].entries()) joue(e, { opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, 500, t + k * 50);
      if (dernier && !debout) joue(li, { opacity: [0, 1] }, 500, t, 'ease', { pseudoElement: '::after' });
      t += duree;
    });
  });

  // Grande image : le plan se pose
  const plan = $('.planche img');
  scene($('.planche'), [], () => joue(plan, { transform: ['scale(1.08)', 'none'] }, 1800));

  // Plateforme : les cartes, puis les trois flèches tournent jusqu'à leur signal
  const volets = $$('.volets > li');
  scene($('.volets'), volets, () => volets.forEach((c, i) => { const t = [0, 70, 130][i]; joue(c, { opacity: [0, 1], transform: ['translateY(20px)', 'none'] }, 700, t); dessiner(c, t + 160); }));
  const fleches = $$('.signaux svg');
  scene($('.signaux'), [], () => fleches.forEach((f, i) => { const a = [90, 0, -90][i]; if (a) joue(f, { transform: [`rotate(${a}deg)`, 'none'] }, 900, 120, TRAJET); })); // toutes partent du neutre

  // Garanties
  $$('.garanties > li').forEach((c) => scene(c, [], () => dessiner(c, 80)));

  chene($('.points'));
}
