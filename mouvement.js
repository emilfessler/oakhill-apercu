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

  // Textes : mot après mot, un bloc monte du bas de la ligne en cachant le mot, puis se retire et le découvre
  const GLISSE = 'cubic-bezier(0.6, 0, 0.4, 0.9)'; // fin franche : le bloc ne traîne pas en trait fin après le mot
  const centre = (r) => [r.left, (r.top + r.bottom) / 2];
  let libre = 0; // un texte attend que le précédent soit écrit
  const ecrire = (e) => {
    const mots = [], avant = [], remis = [], textes = [], noeuds = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), plage = document.createRange();
    while (noeuds.nextNode()) if (noeuds.currentNode.data.trim()) textes.push(noeuds.currentNode);
    const coupes = textes.map((t) => { // les espaces restent du texte et la coupe suit les traits d'union
      let k = 0;
      return t.data.split(/(\s+)|(?<=[-–—])(?=\S)/).filter(Boolean).map((b) => {
        plage.setStart(t, k); plage.setEnd(t, k += b.length);
        if (b.trim()) avant.push(centre(plage.getBoundingClientRect()));
        return b;
      });
    });
    textes.forEach((t, n) => {
      const bouts = coupes[n].map((b) => {
        if (!b.trim()) return document.createTextNode(b);
        const mot = document.createElement('span'), monte = document.createElement('span'), lettres = document.createElement('span');
        mot.className = 'mot'; monte.className = 'monte'; lettres.textContent = b; monte.append(lettres); mot.append(monte); mots.push(mot);
        return mot;
      });
      t.replaceWith(...bouts); remis.push([t, bouts]);
    });
    // Découpé, un mot perd son crénage avec l'espace qui le précède : on le remet exactement où il était
    const ecarts = () => mots.map((m, i) => { const [x, y] = centre(m.getBoundingClientRect()); return [x - avant[i][0], y - avant[i][1]]; });
    ecarts().forEach(([x], i, d) => { const s = x - (i && Math.abs(avant[i][1] - avant[i - 1][1]) < 2 ? d[i - 1][0] : 0); if (Math.abs(s) > 0.05 && Math.abs(s) < 12) mots[i].style.marginLeft = `${-s}px`; });
    if (ecarts().some(([x, y]) => Math.abs(x) > 1.5 || Math.abs(y) > 1.5)) mots.forEach((m) => { m.style.marginLeft = ''; m.classList.add('fixe'); }); // une ligne aurait changé : on garde le bloc, sans la montée

    const pas = Math.min(110, 1900 / mots.length), retrait = Math.max(110, pas * 1.4), couvre = Math.min(110, pas); // un long paragraphe va plus vite qu'un titre
    const la = performance.now(), delay = Math.min(900, Math.max(0, libre - la)); // au plus 0,9 s d'attente, même en défilant vite
    libre = la + delay + mots.length * pas;
    const jeux = mots.flatMap((m, i) => {
      const t = delay + i * pas, monte = m.firstChild;
      return [
        joue(monte, [{ transform: 'translateY(1.3em)', opacity: 0 }, { opacity: 1, offset: 0.01 }, { transform: 'none', opacity: 1 }], 450, t),
        joue(monte, { clipPath: ['inset(0)', 'inset(0 0 0 100%)'] }, retrait, t + couvre, GLISSE, { pseudoElement: '::after' }),
        joue(monte.firstChild, { clipPath: ['inset(-0.4em 100% -0.4em 0)', 'inset(-0.4em -0.1em -0.4em 0)'] }, retrait, t + couvre, GLISSE), // rien ne se lit à travers le bloc
      ];
    });
    Promise.allSettled(jeux.map((a) => a.finished)).then(() => { for (const [t, b] of remis) if (b[0].isConnected) { b[0].before(t); b.forEach((x) => x.remove()); } }); // le texte redevient un simple texte
  };
  const grands = $$('h2, .phrase, .chapo, .grande, .titre > p').filter((e) => !e.closest('.membres, .notice')), dejaLa = grands.filter((e) => !plusBas(e));
  for (const e of grands) scene(e, [e], () => ecrire(e));

  // Haut de page : après le film sur l'accueil, dès l'arrivée sur les autres pages
  const racine = document.documentElement;
  if (racine.classList.contains('ouverture')) new MutationObserver((_, o) => {
    if (racine.classList.contains('habille')) { ecrire($('.intro h1')); if ($('.intro p')) ecrire($('.intro p')); dejaLa.forEach(ecrire); } // sur un téléphone ou un grand écran, la phrase suivante est déjà visible
    if (racine.classList.contains('habille') || !racine.classList.contains('ouverture')) o.disconnect();
  }).observe(racine, { attributeFilter: ['class'] });
  else if (racine.classList.contains('attend')) Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 600))]).then(() => {
    if (!racine.classList.contains('attend')) return; // trop tard : le texte est déjà là
    racine.classList.remove('attend');
    $$('.page > :first-child :is(h1, .chapo)').forEach(ecrire);
  });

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

  // Signes : chacun se compose une fois, selon ce qu'il dit
  const composer = (carte, i, t) => {
    const s = $('.signe', carte); if (!s) return;
    const glisser = (e, x, d) => joue(e, { transform: [`translateX(${x}px)`, 'none'] }, 900, t + d, TRAJET);
    if (i === 0) $$('circle', s).forEach((c) => { c.style.transformOrigin = '162.5px 162.5px'; joue(c, { transform: ['scale(0.72)', 'none'] }, 1000, t, TRAJET); }); // le capital remplit son cadre
    if (i === 1) $$('circle', s).forEach((c, k) => { joue(c, { opacity: [0, 1] }, 300, t + (k % 4 + Math.floor(k / 4)) * 45); if (c.matches('.m')) joue(c, { fill: ['#fafafa', '#fafafa', '#c4edce'] }, 900, t + 300, 'ease'); }); // un point se distingue
    if (i === 2) $$('.barre, .barre.v', s).forEach((b, k) => { b.style.transformOrigin = '0 0'; joue(b, { transform: ['scaleX(0)', 'none'] }, 800, t + [0, 60, 100, 150, 190][k], TRAJET); }); // chaque mandat a sa mesure
    if (i === 3) { $$('.l', s).forEach((c) => glisser(c, -56, 0)); $$('.d', s).forEach((c) => glisser(c, 56, 0)); } // les deux cercles se rejoignent
  };

  // Principes : les cartes arrivent du côté où elles défilent, la barre s'étire dans le même sens
  const principes = $('.principes'), cartes = $$('.principes > li'), piste = $('.piste');
  scene(principes, [...cartes, piste], () => {
    cartes.forEach((c, i) => { const t = [0, 70, 130, 180][i]; joue(c, { opacity: [0, 1], transform: ['translateX(56px)', 'none'] }, 750, t); dessiner(c, t + 180); composer(c, i, t + 120); });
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
