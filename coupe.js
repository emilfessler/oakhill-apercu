/* L'accueil : une coupe de chêne semée de points blancs sur fond noir.
   L'image donne le dessin. À l'ouverture, les cernes poussent du cœur vers l'écorce pendant que l'objectif recule. */
const racine = document.documentElement, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REGLAGES = {
  semis: 0.42, limite: 90000,       // points par pixel tout à fait noir de l'image, nombre maximal
  grain: 1.35,                      // grosseur d'un point, en pixels de l'image
  crete: 0.012, bombe: 0.05, ecorce: 0.17, // relief des cernes, bombé de la coupe, épaisseur de l'écorce ; l'unité est la hauteur de l'image
  recul: 2.4,                       // de l'objectif à la coupe
  souris: [0.11, 0.08], bascule: 0.42, // angles, en radians : au curseur, et au défilement
  inertie: 340,                     // chacun des trois temps de retard sur le curseur, en millisecondes
  files: 260, etire: 0.075,         // le pixel sorting : nombre de filés, longueur la plus courante
  film: 4600, habille: 0.72, pres: 1.7, // durée de l'ouverture, moment où le site arrive, grossissement au départ
};
let graine = 23;
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { hypot, exp, sin, cos, min, max, pow, atan2, floor, round, PI } = Math;
const borne = (x) => min(1, max(0, x)), respirer = () => new Promise((r) => setTimeout(r));

// --- L'en-tête : clair sur le noir de l'accueil, puis sur papier dans le reste de la page ---
const tete = document.querySelector('.tete'), hero = document.querySelector('.hero');
const teinter = () => { const bas = hero.getBoundingClientRect().bottom; tete.classList.toggle('noire', bas > tete.offsetHeight / 2); tete.classList.toggle('posee', scrollY > 8); };
addEventListener('scroll', teinter, { passive: true }); addEventListener('resize', teinter); teinter();

// --- Le semis ---
const N = 1024, COEUR = [496, 648], CX = COEUR[0] / N - 0.5, CY = 0.5 - COEUR[1] / N;
// L'âge d'un point : 0 au cœur, 1 à l'écorce, quelle que soit la forme de la coupe à cet endroit
function silhouette(encre) {
  const A = 360, R = new Float32Array(A);
  for (let a = 0; a < A; a++) {
    const c = cos(a / A * 2 * PI), s = sin(a / A * 2 * PI);
    for (let r = 620; r > 60; r -= 2) { const x = round(COEUR[0] + c * r), y = round(COEUR[1] + s * r); if (x < 5 || y < 5 || x > N - 6 || y > N - 6) continue; let m = 0; for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) m += encre[(y + j) * N + x + i]; if (m / 25 > 0.62) { R[a] = r; break; } }
  }
  const large = R.map((_, a) => { let m = 0; for (let k = -5; k <= 5; k++) m = max(m, R[(a + k + A) % A]); return m; }); // par-dessus la fente
  const doux = large.map((_, a) => { let m = 0; for (let k = -4; k <= 4; k++) m += large[(a + k + A) % A]; return m / 9; });
  const rayon = (angle) => { const a = ((angle / (2 * PI)) % 1 + 1) % 1 * A, i = floor(a), f = a - i; return doux[i % A] * (1 - f) + doux[(i + 1) % A] * f; };
  return Object.assign((x, y) => hypot(x - COEUR[0], y - COEUR[1]) / rayon(atan2(y - COEUR[1], x - COEUR[0])), { rayon });
}
const bruit = (x) => { const i = floor(x), f = x - i, r = (n) => { const s = sin(n * 127.1 + 11.3) * 43758.5453; return s - floor(s); }, k = f * f * (3 - 2 * f); return r(i) * (1 - k) + r(i + 1) * k; };
const TAILLE = 7; // x, y, z, hasard, clarté, âge, poussière
async function semer(img, part) {
  const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x2 = c.getContext('2d', { willReadFrequently: true });
  x2.drawImage(img, 0, 0, N, N); const px = x2.getImageData(0, 0, N, N).data, encre = new Float32Array(N * N), voulu = new Float32Array(N * N);
  await respirer();
  let somme = 0;
  for (let i = 0; i < encre.length; i++) { const e = encre[i] = 1 - (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; somme += voulu[i] = pow(borne((e - 0.30) / 0.60), 1.5); } // les gris entre deux cernes s'effacent : le trait reste net
  await respirer();
  const age = silhouette(encre), D = REGLAGES.recul; await respirer();
  for (let y = 0; y < N; y++) for (let x = 560; x < N; x++) { const i = y * N + x, e = encre[i]; if (e > 0.10 && e < 0.97 && voulu[i] < 0.6 && age(x, y) > 1.035) { somme += 0.55 - voulu[i]; voulu[i] = 0.55; } } // la poussière est pâle dans l'image : on la garde
  await respirer();
  const n = round(min(REGLAGES.limite, somme * REGLAGES.semis) * part), T = new Float32Array(n * TAILLE); let k = 0, cumul = voulu[0], t = performance.now(), pas = 7919; while (n % pas === 0) pas += 2;
  const relief = (u, e) => REGLAGES.bombe * (1 - min(1, u * u)) + REGLAGES.crete * e;
  for (let i = 0; i < n; i++) {
    const v = (i + alea()) / n * somme; while (cumul < v && k < voulu.length - 1) cumul += voulu[++k];
    const X = k % N + alea(), Y = floor(k / N) + alea(), u = age(X, Y), libre = u > 1.035 ? 1 : 0, bord = borne((u - 0.93) / 0.05);
    const z = libre ? (alea() - 0.5) * 0.36 : relief(u, voulu[k]) + (alea() - 0.5) * 0.006 - bord * (alea() < 0.6 ? alea() * REGLAGES.ecorce : 0); // l'écorce fait le tour du tronc, vers l'arrière
    const s = (D - z) / D, o = (i * pas) % n * TAILLE; // de face, chaque point tombe exactement sur l'image ; rangés au hasard, on peut en retirer
    T[o] = (X / N - 0.5) * s; T[o + 1] = (0.5 - Y / N) * s; T[o + 2] = z; T[o + 3] = alea();
    T[o + 4] = (libre ? 0.70 : 0.60 + 0.40 * voulu[k]) * (0.66 + 0.34 * alea()); T[o + 5] = u; T[o + 6] = libre;
    if (!(i & 2047) && performance.now() - t > 8) { await respirer(); t = performance.now(); }
  }
  const m = round(REGLAGES.files * (part < 1 ? 0.5 : 1)), G = new Float32Array(m * 2 * 9), pris = new Uint8Array(N); let f = 0;
  for (let essai = 0; f < m && essai < 4e5; essai++) { // chaque filé part du bord haut d'un cerne et monte ; ils vont par paquets, comme un tri de pixels
    const X = alea() * N, Y = alea() * N, q = floor(Y) * N + floor(X); if (voulu[q] < 0.5 || pris[floor(X)] > 1 || (voulu[q - N * 5] ?? 0) > voulu[q] * 0.5) continue;
    const paquet = borne((bruit(X / 21) * 0.55 + bruit(X / 5 + 50) * 0.45 - 0.44) / 0.30); if (alea() > 0.03 + 0.97 * paquet) continue; pris[floor(X)]++;
    const u = age(X, Y); if (u > 1.03 || alea() > u * u * 1.1) continue; // surtout depuis les cernes du dehors
    const z = relief(u, voulu[q]), s = (D - z) / D, long = min(REGLAGES.etire * (0.25 + 1.6 * alea() ** 2.2), max(0.012, (Y - 40) / N)), clair = (0.22 + 0.36 * voulu[q]) * (0.35 + 0.65 * alea()), g = alea();
    for (const bout of [0, 1]) G.set([(X / N - 0.5) * s, (0.5 - Y / N) * s, z, g, clair, u, 0, bout, long], (f * 2 + bout) * 9);
    f++; if (!(essai & 8191) && performance.now() - t > 8) { await respirer(); t = performance.now(); }
  }
  return { T, n, G: G.subarray(0, f * 18), f };
}

const SOMMETS = `
attribute vec3 p; attribute vec4 d; // d : hasard, clarté, âge, poussière
uniform vec4 cadre; uniform vec2 angle, traine, coeur; uniform float t, temps, taille, recul, elan, ouvre;
varying float a;
#ifdef FILE
attribute vec2 e; // e : bout, longueur
#endif
void main() {
  float h = d.x, h2 = fract(h * 91.7), h3 = fract(h * 457.3), age = min(d.z, 1.3);
  float k = clamp((t - age * 0.74 - 0.07 * h) / 0.24, 0.0, 1.0), r = pow(1.0 - k, 3.0);
  vec3 q = p; q.xy = coeur + (p.xy - coeur) * (1.0 - r * mix(0.16, 0.30, d.w));                  // chaque cerne se dilate jusqu'à sa place
  q += r * vec3((h - 0.5) * 0.03, (h2 - 0.5) * 0.03, (h3 - 0.5) * 0.24);
  q += d.w * 0.007 * vec3(sin(temps * 0.30 + h * 40.0), sin(temps * 0.24 + h2 * 40.0), sin(temps * 0.21 + h3 * 40.0)); // seule la poussière flotte
  q.z += ouvre * (0.5 - age) * 0.34;                                                             // au défilement, les cernes s'étagent en profondeur
  vec2 g = mix(angle, traine, smoothstep(0.1, 1.0, age));                                        // le cœur part d'abord, l'écorce suit
  float cy = cos(g.x), sy = sin(g.x), cx = cos(g.y), sx = sin(g.y);
  q = vec3(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy); q = vec3(q.x, q.y * cx - q.z * sx, q.z * cx + q.y * sx);
  float w = (recul - q.z) / recul;
#ifdef FILE
  q.y += e.x * e.y * (0.82 + 0.18 * sin(temps * 0.45 + h * 40.0)) * (1.0 + 1.6 * elan) * smoothstep(0.3, 1.0, k);
#endif
  gl_Position = vec4(q.xy * cadre.zw + cadre.xy * w, 0.0, w);
  float onde = 0.86 + 0.14 * sin(age * 11.0 - temps * 0.55);                                     // une lueur lente passe de cerne en cerne
  a = d.y * onde * smoothstep(0.0, 0.4, k);
#ifdef FILE
  a *= (1.0 - e.x) * (1.0 + 0.6 * elan);
#endif
  gl_PointSize = max(1.0, taille * (0.75 + 0.60 * h3 * h3) / w);
}`;
const ROND = 'precision mediump float; varying float a; void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard; float f = a * (1.0 - smoothstep(0.10, 0.25, r) * 0.6); gl_FragColor = vec4(vec3(0.98) * f, f); }';
const FIL = 'precision mediump float; varying float a; void main() { gl_FragColor = vec4(vec3(0.98) * a, a); }';

async function scene(boite, img) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!gl) throw new Error('pas de WebGL');
  toile.setAttribute('aria-hidden', 'true');
  await img.decode();
  const petit = min(innerWidth, innerHeight) < 600, { T, n, G, f } = await semer(img, petit ? 0.5 : 1);
  const programme = (avant, frag, donnees, large, attributs) => {
    const P = gl.createProgram(), b = gl.createBuffer();
    for (const [type, source] of [[gl.VERTEX_SHADER, avant + SOMMETS], [gl.FRAGMENT_SHADER, frag]]) { const o = gl.createShader(type); gl.shaderSource(o, source); gl.compileShader(o); gl.attachShader(P, o); }
    attributs.forEach(([nom], i) => gl.bindAttribLocation(P, i, nom)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(P).map((s) => gl.getShaderInfoLog(s)).join() || 'programme refusé');
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW);
    const u = Object.fromEntries(['cadre', 'angle', 'traine', 'coeur', 't', 'temps', 'taille', 'recul', 'elan', 'ouvre'].map((x) => [x, gl.getUniformLocation(P, x)]));
    return { u, prendre() { gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i); attributs.forEach(([, k, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, large * 4, o); }); } };
  };
  const points = programme('', ROND, T, TAILLE, [['p', 3, 0], ['d', 4, 12]]), files = programme('#define FILE\n', FIL, G, 9, [['p', 3, 0], ['d', 4, 12], ['e', 2, 28]]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  if (scrollY > 40) racine.classList.remove('ouverture'); // page rechargée plus bas : on ne ramène pas le lecteur en haut
  const film = racine.classList.contains('ouverture');
  let L = 1, H = 1, haut = 1, place = [0, 0, 1, 1], nette = min(devicePixelRatio || 1, 2), garde = 1, visible = false, id = 0, avant = 0, lentes = 0, elan = 0, sy = scrollY, part = film ? 0 : 1, vitesse = 1 / REGLAGES.film;
  const vise = [0, 0], elanc = [0, 0], tetes = [0, 0], pos = [0, 0]; // le curseur, puis trois retards en chaîne : le départ et l'arrêt sont fondus
  function tailler() { // la feuille de style place l'image ; la scène se cale exactement dessus
    L = max(1, boite.clientWidth); H = max(1, boite.clientHeight); haut = img.offsetHeight; toile.width = round(L * nette); toile.height = round(H * nette);
    place = [(img.offsetLeft + haut / 2) / L * 2 - 1, 1 - (img.offsetTop + haut / 2) / H * 2, haut / L * 2, haut / H * 2];
  }
  const doux = (x) => { x = borne(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  function dessiner(temps) {
    const p = calme ? 0 : borne(scrollY / H), z = doux(part), g = 1 + (REGLAGES.pres - 1) * (1 - z), vers = (i, c, depart) => { const fin = place[i] + c * place[i + 2]; return depart + (fin - depart) * z - c * place[i + 2] * g; }; // le film part du cœur, au milieu de l'écran
    const cadre = [vers(0, CX, 0), vers(1, CY, 0) - p * 0.26, place[2] * g, place[3] * g];
    gl.viewport(0, 0, toile.width, toile.height); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { u, prendre } of [files, points]) {
      prendre(); gl.uniform4fv(u.cadre, cadre); for (const [nom, s] of [['angle', tetes], ['traine', pos]]) gl.uniform2f(u[nom], s[0] * REGLAGES.souris[0], s[1] * REGLAGES.souris[1] - p * REGLAGES.bascule);
      gl.uniform2f(u.coeur, CX, CY); gl.uniform1f(u.t, film ? part * 1.42 : 1.5); gl.uniform1f(u.temps, temps); gl.uniform1f(u.recul, REGLAGES.recul); gl.uniform1f(u.elan, elan); gl.uniform1f(u.ouvre, p);
      gl.uniform1f(u.taille, REGLAGES.grain * haut / N * nette * (petit ? 1.35 : 1) * (1 + (g - 1) * 0.35));
      if (u === files.u) gl.drawArrays(gl.LINES, 0, f * 2); else gl.drawArrays(gl.POINTS, 0, round(n * garde));
    }
  }
  const habiller = () => racine.classList.add('habille'), gestes = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  const sauter = () => { if (part >= 1) return; racine.classList.add('passe'); vitesse = max(vitesse, (1 - part) / 700); habiller(); };
  const passer = (e) => { if (e.type === 'wheel' && Math.abs(e.deltaY) < 12) return; if (!e.metaKey && !e.ctrlKey && !e.altKey) sauter(); };
  function image(m) {
    id = 0; const ecart = min(100, m - avant || 16); avant = m;
    if (ecart > 30) { if (++lentes > 20 && garde > 0.5) { nette = max(1, nette * 0.75); garde *= 0.75; lentes = 0; tailler(); } } else lentes = max(0, lentes - 1); // si la machine peine, moins de pixels et de points
    if (part < 1) {
      part = min(1, part + min(40, ecart) * vitesse); if (part >= REGLAGES.habille) habiller();
      if (part === 1) { racine.classList.remove('ouverture'); gestes.forEach((g) => removeEventListener(g, passer)); }
    }
    const k = 1 - exp(-ecart / REGLAGES.inertie), x = tetes[0], y = tetes[1]; for (const i of [0, 1]) { elanc[i] += (vise[i] - elanc[i]) * k; tetes[i] += (elanc[i] - tetes[i]) * k; pos[i] += (tetes[i] - pos[i]) * k; }
    const vif = min(1, Math.abs(scrollY - sy) / max(8, ecart) * 0.45 + min(0.2, hypot(tetes[0] - x, tetes[1] - y) / ecart * 160)); sy = scrollY; elan += (vif - elan) * (1 - exp(-ecart / (vif > elan ? 110 : 420))); // le mouvement étire les filés, qui se rétractent doucement
    dessiner(m / 1000);
    if (visible) id = requestAnimationFrame(image);
  }
  boite.append(toile); tailler(); dessiner(0);
  new ResizeObserver(() => { tailler(); if (!id) dessiner(avant / 1000); }).observe(boite);
  clearTimeout(window.secours);
  requestAnimationFrame(() => requestAnimationFrame(() => { toile.classList.add('la'); racine.classList.toggle('prete', film); })); // la première image est rendue : le fondu peut partir
  if (calme) return toile;
  if (film) { gestes.forEach((g) => addEventListener(g, passer, { passive: true })); document.querySelector('.passer').addEventListener('click', sauter); }
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; if (visible && !id) { avant = performance.now(); id = requestAnimationFrame(image); } }).observe(boite);
  hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; vise[0] = e.clientX / innerWidth * 2 - 1; vise[1] = e.clientY / innerHeight * 2 - 1; });
  document.documentElement.addEventListener('pointerleave', () => { vise[0] = vise[1] = 0; });
  return toile;
}

const boite = document.getElementById('coupe');
const secours = () => { boite.classList.remove('vive'); boite.querySelector('canvas')?.remove(); racine.classList.remove('ouverture'); };
boite.classList.add('vive'); // la scène remplace l'image, gardée en secours
scene(boite, boite.querySelector('img')).then((toile) => toile.addEventListener('webglcontextlost', secours), (err) => { console.warn('Coupe en points indisponible', err); secours(); });
