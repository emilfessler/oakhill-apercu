const racine = document.documentElement, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
racine.classList.add('avec-js');

if (racine.dataset.variante === 'penombre') { // la scène n'est plus la même : sa description non plus
  const t = document.getElementById('scene');
  t.setAttribute('aria-label', 'A tall paper-folded oak in silhouette on a dark ridge, under a pale blue sky, with red, orange and gold light on the grassy slopes in front');
  t.dataset.frLabel = 'Un grand chêne en papier plié, en silhouette sur une crête sombre, sous un ciel bleu délavé ; une lumière rouge, orange et dorée éclaire l’herbe des versants au premier plan';
}

// --- Langues : l'anglais est dans la page, le français dans data-fr ---
const enFrancais = () => racine.lang === 'fr';
document.querySelectorAll('[data-fr]').forEach((e) => { e.dataset.en = e.textContent; });
document.querySelectorAll('[data-fr-label]').forEach((e) => { e.dataset.enLabel = e.getAttribute('aria-label'); });
function parler(langue) {
  racine.lang = langue;
  document.title = langue === 'fr' ? 'OakHill Asset Management SA — Genève, Suisse' : 'OakHill Asset Management SA — Geneva, Switzerland';
  document.querySelectorAll('[data-fr]').forEach((e) => { e.textContent = e.dataset[langue]; });
  document.querySelectorAll('[data-fr-label]').forEach((e) => { e.setAttribute(e.tagName === 'IMG' ? 'alt' : 'aria-label', e.dataset[langue + 'Label']); });
  document.querySelectorAll('[data-langue]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.langue === langue));
  try { localStorage.setItem('langue', langue); } catch {}
}
document.querySelectorAll('[data-langue]').forEach((b) => b.addEventListener('click', () => parler(b.dataset.langue)));
try { if (localStorage.getItem('langue') === 'fr') parler('fr'); } catch {}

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

// --- Mentions légales : un lien vers #legal les ouvre ---
const versMentions = () => { if (location.hash === '#legal') { const d = document.getElementById('legal'); d.open = true; d.scrollIntoView(); } };
addEventListener('hashchange', versMentions); versMentions();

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

// --- Formulaire ---
const dire = (en, fr) => (enFrancais() ? fr : en);
const form = document.querySelector('form[data-destinataire]'), etat = document.getElementById('etat');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const champs = [...form.querySelectorAll('input, textarea')];
  champs.forEach((c) => { const ko = !c.checkValidity(); c.setAttribute('aria-invalid', ko); if (ko) c.setAttribute('aria-describedby', 'etat'); else c.removeAttribute('aria-describedby'); });
  const faux = champs.find((c) => !c.checkValidity());
  if (faux) {
    etat.textContent = faux.type === 'email' && faux.value ? dire('This address looks incomplete. Example: name@example.com', 'Cette adresse semble incomplète. Exemple : nom@exemple.com') : dire('Fill in all three fields to send.', 'Remplissez les trois champs pour envoyer.');
    faux.focus(); return;
  }
  // Comme sur le site actuel : le message s'ouvre dans la messagerie du visiteur, rien n'est stocké ici.
  const { nom, email, message } = Object.fromEntries(new FormData(form));
  location.href = `mailto:${form.dataset.destinataire}?subject=${encodeURIComponent(dire('Message from ', 'Message de ') + nom)}&body=${encodeURIComponent(`${message}\n\n${nom}\n${email}`)}`;
  etat.textContent = dire('Your email app opens with the message ready. It leaves only when you send it there.', 'Votre messagerie s’ouvre avec le message prêt. Il ne part que lorsque vous l’envoyez depuis celle-ci.');
});

// --- L'arbre ---
const cadre = document.getElementById('cadre'), toile = document.getElementById('scene');
try {
  const { creerArbre } = await import('./arbre.js'), variante = racine.dataset.matiere === 'scan' ? (await import('./scan.js')).scan : racine.dataset.matiere === 'vent' ? (await import('./vent.js')).vent : /^(grain|futur)$/.test(racine.dataset.matiere) ? (await import('./grain.js'))[racine.dataset.matiere] : racine.dataset.variante === 'penombre' ? (await import('./penombre.js')).penombre : null;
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
  img.src = 'assets/' + (racine.dataset.matiere === 'scan' ? 'nuage' : /^(vent|grain|futur)$/.test(racine.dataset.matiere) ? racine.dataset.matiere : racine.dataset.variante === 'penombre' ? 'penombre' : 'arbre') + '.webp'; img.alt = toile.getAttribute('aria-label');
  img.dataset.frLabel = toile.dataset.frLabel; img.dataset.enLabel = toile.dataset.enLabel;
  toile.replaceWith(img);
}
