/* Équipe : une tête de profil, dont le relief suit une empreinte digitale. L'image de la maquette donne le dessin ; il est semé de points,
   posés sur un volume gonflé depuis la silhouette. L'objectif suit la souris et le défilement ; l'arrière de la tête part en poussière. */
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REGLAGES = {
  semis: 0.75, limite: 80000,        // points par pixel tout à fait clair de l'image, nombre maximal
  grain: 1.05,                      // grosseur d'un point, en pixels de l'image
  bombe: 0.20, crete: 0.016,        // épaisseur de la tête et des crêtes ; l'unité est la hauteur de l'image
  recul: 2.6,                       // de l'objectif à la tête
  souris: [0.13, 0.05], defile: [0.08, 0.06], // angles, en radians
  inertie: 340,                     // chacun des trois temps de retard sur le curseur, en millisecondes
  files: 420, etire: 0.13,           // le pixel sorting : nombre de filés, longueur la plus courante
  montee: 2600,                     // durée de l'apparition
};
let graine = 11;
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { hypot, exp, sin, cos, min, max, sqrt, pow } = Math;
const respirer = () => new Promise((r) => setTimeout(r));
const FOND = 0.086, OEIL = [402, 482];                 // le noir de la section ; le cœur de la spirale, dans l'image

// Le volume : la silhouette est gonflée comme une membrane, sans arête.
function volume(lum, l, h) {
  const c = 8, L = l / c, H = h / c, m = new Float32Array(L * H), flou = new Float32Array(L * H), u = new Float32Array(L * H), dedans = new Uint8Array(L * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) m[(y / c | 0) * L + (x / c | 0)] += lum[y * l + x] / (c * c);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < L && b < H) { s += min(0.5, m[b * L + a]); n++; } } flou[y * L + x] = s / n; }
  for (let i = 0; i < flou.length; i++) dedans[i] = flou[i] > 0.115 ? 1 : 0;
  let haut = 0;
  for (let tour = 0; tour < 260; tour++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < L - 1; x++) { const k = y * L + x; if (dedans[k]) u[k] += 1.85 * ((u[k - 1] + u[k + 1] + u[k - L] + u[k + L] + 1) / 4 - u[k]); }
  for (const v of u) haut = max(haut, v);
  for (let i = 0; i < u.length; i++) u[i] = sqrt(max(0, u[i]) / haut);
  return (x, y) => { x = min(L - 1.001, max(0, x / c - 0.5)); y = min(H - 1.001, max(0, y / c - 0.5)); const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * L + i; return (u[k] * (1 - a) + u[k + 1] * a) * (1 - b) + (u[k + L] * (1 - a) + u[k + L + 1] * a) * b; };
}

// Des colonnes serrées, puis rien : les filés vont par paquets, comme un tri de pixels.
const bruit = (x) => { const i = Math.floor(x), f = x - i, r = (n) => { const s = sin(n * 127.1 + 11.3) * 43758.5453; return s - Math.floor(s); }, k = f * f * (3 - 2 * f); return r(i) * (1 - k) + r(i + 1) * k; };
const TAILLE = 7; // x, y, z, hasard, clarté, départ, sorte (0 : tête, 1 : poussière)
async function semer(img, part) {
  const l = 768, h = 1024, c = Object.assign(document.createElement('canvas'), { width: l, height: h }), x2 = c.getContext('2d', { willReadFrequently: true });
  x2.drawImage(img, 0, 0, l, h); const px = x2.getImageData(0, 0, l, h).data, lum = new Float32Array(l * h), voulu = new Float32Array(l * h);
  await respirer();
  let somme = 0;
  for (let i = 0; i < lum.length; i++) { // la densité colorée de la maquette : seules les crêtes sortent vraiment du noir
    const s = lum[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; voulu[i] = max(0, (min(1, FOND / max(0.001, 1 - s)) - FOND) / (1 - FOND) - 0.012); somme += pow(voulu[i], 0.7);
  }
  await respirer();
  const profondeur = volume(lum, l, h); await respirer();
  const n = Math.round(min(REGLAGES.limite, somme * REGLAGES.semis) * part), T = new Float32Array(n * TAILLE), D = REGLAGES.recul; let k = 0, cumul = pow(voulu[0], 0.7), t = performance.now(), pas = 7919; while (n % pas === 0) pas += 2;
  for (let i = 0; i < n; i++) {
    const v = (i + alea()) / n * somme; while (cumul < v && k < lum.length - 1) cumul += pow(voulu[++k], 0.7);
    const X = k % l + alea(), Y = (k / l | 0) + alea(), p = profondeur(X, Y), libre = p < 0.02 ? 1 : 0, arriere = max(0, min(1, (X - 470) / 170));
    let z = libre ? (alea() - 0.5) * 0.5 : p * REGLAGES.bombe + lum[k] * REGLAGES.crete + (alea() - 0.5) * (0.004 + 0.05 * arriere * arriere);
    const s = (D - z) / D, o = (i * pas) % n * TAILLE; // de face, chaque point tombe exactement sur l'image ; rangés au hasard, on peut en retirer
    T[o] = (X - l / 2) / h * s; T[o + 1] = (h / 2 - Y) / h * s; T[o + 2] = z; T[o + 3] = alea();
    T[o + 4] = min(1, 0.10 + 0.95 * pow(voulu[k], 0.62)); T[o + 5] = min(0.62, hypot(X - OEIL[0], Y - OEIL[1]) / 900) + 0.06 * alea(); T[o + 6] = libre;
    if (!(i & 2047) && performance.now() - t > 8) { await respirer(); t = performance.now(); }
  }
  const m = Math.round(REGLAGES.files * (part < 1 ? 0.5 : 1)), F = new Float32Array(m * 2 * 9), pris = new Uint8Array(l); let f = 0;
  for (let essai = 0; f < m && essai < 4e5; essai++) { // chaque filé part d'une crête éclairée et monte
    const X = alea() * l, Y = alea() * h, q = (Y | 0) * l + (X | 0); if (voulu[q] < 0.22 || pris[X | 0] > 1 || (voulu[q - l * 5] ?? 0) > voulu[q] * 0.4) continue; // au bord haut d'une crête, et jamais plus de deux par colonne
    const paquet = max(0, min(1, (bruit(X / 19) * 0.55 + bruit(X / 5 + 50) * 0.45 - 0.44) / 0.30)); if (alea() > 0.03 + 0.97 * paquet) continue; pris[X | 0]++;
    const p = profondeur(X, Y), z = p * REGLAGES.bombe + lum[q] * REGLAGES.crete, s = (D - z) / D, couche = alea() > 0.93, long = REGLAGES.etire * (0.25 + 1.5 * alea() ** 2.2) * (couche ? 0.8 : 1);
    const clair = (0.13 + 0.34 * voulu[q]) * (0.35 + 0.65 * alea()) * (couche ? 0.6 : 1), depart = min(0.62, hypot(X - OEIL[0], Y - OEIL[1]) / 900) + 0.10, g = alea();
    for (const bout of [0, 1]) F.set([(X - l / 2) / h * s, (h / 2 - Y) / h * s, z, g, clair, depart, couche ? 1 : 0, bout, long], (f * 2 + bout) * 9);
    f++; if (!(essai & 8191) && performance.now() - t > 8) { await respirer(); t = performance.now(); }
  }
  return { T, n, F: F.subarray(0, f * 18), f };
}

const SOMMETS = `
attribute vec3 p; attribute vec4 d; // d : hasard, clarté, départ, sorte
uniform vec4 cadre; uniform vec2 angle, traine; uniform float t, temps, taille, recul, elan;
varying float a;
#ifdef FILE
attribute vec2 e; // e : bout, longueur
#endif
void main() {
  float h = d.x, h2 = fract(h * 91.7), h3 = fract(h * 457.3), k = clamp((t - d.z) / 0.38, 0.0, 1.0), r = pow(1.0 - k, 3.0);
  float fuite = clamp((p.x - 0.10) / 0.22, 0.0, 1.0);
  vec3 q = p + r * vec3(0.10 + 0.34 * h, (h2 - 0.5) * 0.22, (h3 - 0.5) * 0.6);                    // les points reviennent de la poussière, depuis le cœur de la spirale
  q += (d.w * 0.010 + fuite * 0.0035 * h2) * vec3(sin(temps * 0.30 + h * 40.0), sin(temps * 0.24 + h2 * 40.0), sin(temps * 0.21 + h3 * 40.0)); // seul l'arrière flotte
  vec2 g = mix(angle, traine, smoothstep(-0.30, 0.34, p.x));                                    // le visage part d'abord, la nuque suit
  float cy = cos(g.x), sy = sin(g.x), cx = cos(g.y), sx = sin(g.y);
  q.z -= 0.07; q = vec3(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy); q = vec3(q.x, q.y * cx - q.z * sx, q.z * cx + q.y * sx); q.z += 0.07;
  float w = (recul - q.z) / recul;
#ifdef FILE
  float coule = e.x * e.y * (0.80 + 0.20 * sin(temps * 0.45 + h * 40.0)) * (1.0 + 1.5 * elan) * smoothstep(0.3, 1.0, k); q.xy += d.w > 0.5 ? vec2(coule, 0.0) : vec2(0.0, coule);
#else
  q.y += elan * 0.07 * pow(h2, 7.0) * (1.0 - d.w);                                               // en mouvement, quelques points se laissent tirer aussi
#endif
  gl_Position = vec4((q.xy * cadre.zw + cadre.xy * w), 0.0, w);
  float onde = 0.90 + 0.10 * sin(length(p.xy - vec2(0.018, 0.029)) * 34.0 - temps * 0.8);          // une lueur suit les crêtes vers l'extérieur
  a = d.y * onde * smoothstep(0.0, 0.35, k) * mix(1.0, 0.65 + 0.35 * sin(temps * 0.6 + h * 60.0), d.w);
#ifdef FILE
  a = d.y * (1.0 - e.x) * (1.0 + 0.6 * elan) * smoothstep(0.3, 1.0, k);
#endif
  gl_PointSize = max(1.0, taille * (0.80 + 0.55 * h3 * h3) / w);
}`;
const FRAGMENTS = `precision mediump float; varying float a;
void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard; float f = a * (1.0 - smoothstep(0.10, 0.25, r) * 0.6); gl_FragColor = vec4(vec3(0.98) * f, f); }`;

const FIL = `precision mediump float; varying float a; void main() { gl_FragColor = vec4(vec3(0.98) * a, a); }`;

async function scene(boite, img) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('pas de WebGL');
  toile.setAttribute('aria-hidden', 'true');
  img.loading = 'eager'; await img.decode();
  const petit = min(innerWidth, innerHeight) < 600, { T, n, F, f } = await semer(img, petit ? 0.55 : 1);
  const programme = (tete, frag, donnees, large, attributs) => {
    const P = gl.createProgram(), b = gl.createBuffer();
    for (const [type, source] of [[gl.VERTEX_SHADER, tete + SOMMETS], [gl.FRAGMENT_SHADER, frag]]) { const o = gl.createShader(type); gl.shaderSource(o, source); gl.compileShader(o); gl.attachShader(P, o); }
    attributs.forEach(([nom], i) => gl.bindAttribLocation(P, i, nom)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(P).map((s) => gl.getShaderInfoLog(s)).join() || 'programme refusé');
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW);
    const u = Object.fromEntries(['cadre', 'angle', 'traine', 't', 'temps', 'taille', 'recul', 'elan'].map((x) => [x, gl.getUniformLocation(P, x)]));
    return { u, prendre() { gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i); attributs.forEach(([, k, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, large * 4, o); }); } };
  };
  const points = programme('', FRAGMENTS, T, TAILLE, [['p', 3, 0], ['d', 4, 12]]), files = programme('#define FILE\n', FIL, F, 9, [['p', 3, 0], ['d', 4, 12], ['e', 2, 28]]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let L = 1, H = 1, cadre = [0, 0, 1, 1], haut = 1, nette = min(devicePixelRatio || 1, 2), garde = 1, visible = false, id = 0, avant = 0, debut = 0, lentes = 0, elan = 0, sy = scrollY;
  const vise = [0, 0], elanc = [0, 0], tete = [0, 0], pos = [0, 0]; // le curseur, puis trois retards en chaîne : le départ et l'arrêt sont fondus
  function tailler() { // la feuille de style place l'image ; la scène se cale exactement dessus
    L = max(1, boite.clientWidth); H = max(1, boite.clientHeight); haut = img.offsetHeight; toile.width = Math.round(L * nette); toile.height = Math.round(H * nette);
    cadre = [(img.offsetLeft + img.offsetWidth / 2) / L * 2 - 1, 1 - (img.offsetTop + haut / 2) / H * 2, haut / L * 2, haut / H * 2];
  }
  function dessiner(t, temps) {
    const b = boite.getBoundingClientRect(), passe = calme ? 0 : max(-1, min(1, (b.top + b.height / 2 - innerHeight / 2) / ((innerHeight + b.height) / 2))); // 1 : la section arrive ; -1 : elle s'en va
    gl.viewport(0, 0, toile.width, toile.height); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { u, prendre } of [files, points]) {
      prendre(); gl.uniform4fv(u.cadre, cadre); for (const [nom, s] of [['angle', tete], ['traine', pos]]) gl.uniform2f(u[nom], -s[0] * REGLAGES.souris[0] + passe * REGLAGES.defile[0], -s[1] * REGLAGES.souris[1] + passe * REGLAGES.defile[1]);
      gl.uniform1f(u.t, t); gl.uniform1f(u.temps, temps); gl.uniform1f(u.recul, REGLAGES.recul); gl.uniform1f(u.elan, elan); gl.uniform1f(u.taille, REGLAGES.grain * haut / 1024 * nette * (petit ? 1.45 : 1));
      if (u === files.u) gl.drawArrays(gl.LINES, 0, f * 2); else gl.drawArrays(gl.POINTS, 0, Math.round(n * garde));
    }
  }
  function image(m) {
    id = 0; const ecart = min(100, m - avant || 16); avant = m;
    if (ecart > 30) { if (++lentes > 20 && garde > 0.5) { nette = max(1, nette * 0.75); garde *= 0.75; lentes = 0; tailler(); } } else lentes = max(0, lentes - 1); // si la machine peine, moins de pixels et de points
    const k = 1 - exp(-ecart / REGLAGES.inertie), x = tete[0], y = tete[1]; for (const i of [0, 1]) { elanc[i] += (vise[i] - elanc[i]) * k; tete[i] += (elanc[i] - tete[i]) * k; pos[i] += (tete[i] - pos[i]) * k; }
    const vif = min(1, Math.abs(scrollY - sy) / max(8, ecart) * 0.45 + min(0.2, hypot(tete[0] - x, tete[1] - y) / ecart * 160)); sy = scrollY; elan += (vif - elan) * (1 - exp(-ecart / (vif > elan ? 110 : 420))); // le mouvement étire les filés, qui se rétractent doucement
    dessiner(debut ? min(1.2, (m - debut) / REGLAGES.montee) : 0, m / 1000);
    if (visible) id = requestAnimationFrame(image);
  }
  boite.append(toile); tailler();
  new ResizeObserver(() => { tailler(); if (!id) dessiner(calme || debut ? 1.2 : 0, 0); }).observe(boite);
  if (calme) { dessiner(1.2, 0); return toile; }
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; if (visible && !id) { avant = performance.now(); id = requestAnimationFrame(image); } }).observe(boite);
  new IntersectionObserver((v, o) => { if (v.some((x) => x.isIntersecting)) { o.disconnect(); debut = performance.now(); } }, { threshold: 0.25 }).observe(boite);
  const section = boite.closest('section');
  section.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = section.getBoundingClientRect(); vise[0] = (e.clientX - b.left) / b.width * 2 - 1; vise[1] = (e.clientY - b.top) / b.height * 2 - 1; });
  section.addEventListener('pointerleave', () => { vise[0] = vise[1] = 0; });
  return toile;
}

const boite = document.querySelector('.empreinte figure');
if (boite) {
  boite.classList.add('vive'); // la scène remplace l'image, gardée en secours
  const secours = () => { boite.classList.remove('vive'); boite.querySelector('canvas')?.remove(); };
  new IntersectionObserver((v, o) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    scene(boite, boite.querySelector('img')).then((toile) => toile.addEventListener('webglcontextlost', secours), (err) => { console.warn('Scène de l’équipe indisponible', err); secours(); });
  }, { rootMargin: '1200px 0px' }).observe(boite);
}
