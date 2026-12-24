/* Prestations : un visuel en points par titre, dans les deux coins. Au défilement, les mêmes points quittent une forme et composent la suivante.
   La souris change l'angle de vue et la lumière. Sans WebGL, ou si l'on préfère moins d'animations, la feuille reste seule. */
import { feuille, rocher, tronc, gland, lichen, racines, hasard, borne } from './visuels-formes.js';
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REGLAGES = {
  points: 92000,            // par visuel ; la feuille, sans dos, en montre un peu plus de la moitié
  grain: 0.0031,            // taille d'un point, en part de la largeur du visuel
  marge: 2.2,               // la toile dépasse : les points isolés ne sont pas coupés
  recul: 2.6,               // de l'objectif, en largeurs de visuel
  souris: [0.30, 0.24],     // radians
  defile: [0.55, -0.35],    // radians, sur toute la traversée de la section
  envol: 0.12,              // distance prise par les points entre deux formes
  traine: 0.62,             // flou latéral : longueur de la traîne, vers le bord de l'écran
  etirement: 11,            // et allongement de chaque point
  montee: 1900,             // ms
};
const d = Math.PI / 180;
// net : la part de la forme qui reste nette en plus, avant la traîne
// Pour chaque forme, dans l'ordre des titres : la pose en haut à droite, puis en bas à gauche [cap, inclinaisons, échelle, décalage]
const FORMES = [
  { semer: feuille, plate: 1, poses: [[150 * d, -0.30, 0.22, 1, 0, 0], [0, -0.26, -0.24, 1, 0, 0]] },
  { semer: rocher, plate: 0, net: 0.06, poses: [[0, 0.16, -0.36, 0.86, 0.00, -0.02], [0, 0.18, 0.36, 1.00, 0.00, 0.06]] },
  { semer: tronc, plate: 0, poses: [[70 * d, -0.42, 0.46, 0.90, 0.02, 0.09], [0, -0.66, -0.30, 1.02, 0, 0]] },
  { semer: gland, plate: 0, poses: [[-58 * d, 0.24, 0.20, 0.92, -0.13, -0.09], [146 * d, -0.26, -0.10, 1.0, 0.10, 0.12]] },
  { semer: lichen, plate: 0, poses: [[20 * d, -0.36, 0.40, 1, 0, 0.02], [-10 * d, -0.52, -0.30, 1.04, 0, 0]] },
  { semer: racines, plate: 0, net: 0.10, poses: [[181 * d, 0.08, -0.12, 0.94, 0.02, 0.10], [12 * d, -0.10, 0.12, 1.05, 0.00, -0.02]] },
];
const { min, max, exp, hypot, sin, cos, round, floor } = Math, OCTETS = 16;

// Une forme : x, y, z puis la normale et la clarté sur quatre octets. Le rang est commun aux six formes : un point ne traverse pas tout le visuel pour rejoindre la suivante
async function semis(forme, n, ordre, isoles, img) {
  const brut = new Float32Array(n * 7); let k = 0;
  await forme.semer(n, (...v) => { brut.set(v, k); k += 7; }, img);
  const cle = new Float64Array(n);
  for (let i = 0; i < n; i++) cle[i] = (floor(borne((brut[i * 7 + 1] + 0.6) / 1.2) * 40) * 4096 + floor(borne((brut[i * 7] + 0.6) / 1.2) * 4095)) * 131072 + i;
  cle.sort();
  const sortie = new ArrayBuffer(n * OCTETS), p = new Float32Array(sortie), o = new Int8Array(sortie), alea = hasard(5), gauss = () => (alea() + alea() + alea() - 1.5) / 0.75;
  for (let i = 0; i < n; i++) {
    const b = (cle[ordre[i]] % 131072) * 7, e = isoles[i] ? -Math.log(1 - alea() * 0.98) * 0.024 : alea() < 0.14 ? 0.0042 : 0.0008;
    for (let a = 0; a < 3; a++) { p[i * 4 + a] = brut[b + a] + gauss() * e; o[i * OCTETS + 12 + a] = round(brut[b + 3 + a] * 127); }
    o[i * OCTETS + 15] = round(borne(brut[b + 6]) * 127);
  }
  return sortie;
}

const SOMMETS = `
attribute vec3 pA, pB; attribute vec4 nA, nB; attribute vec3 d; // n : normale et clarté ; d : hasard, point isolé, rang
uniform mat3 RA, RB; uniform vec3 oA, oB, lumiere; uniform float t, passage, taille, zoom, recul, envol, masque, sens, net, traine, etirement; uniform vec2 nuit, plate; uniform float pinceau; varying vec4 teinte; varying float etire;
void main() {
  float h = d.x, h2 = fract(h * 91.7), h3 = fract(h * 457.3);
  float m = clamp(passage * 1.55 - 0.55 * h2, 0.0, 1.0); m = m * m * (3.0 - 2.0 * m);        // les points ne partent pas tous ensemble
  float vol = 4.0 * m * (1.0 - m);
  vec3 q = mix(RA * pA + oA, RB * pB + oB, m), n = normalize(mix(normalize(RA * nA.xyz), normalize(RB * nB.xyz), m) + vec3(0.0, 0.0, 0.001));
  vec3 brume = vec3(h - 0.5, h3 - 0.5, fract(h * 1931.1) - 0.5);
  q += vol * envol * brume * (0.4 + 1.6 * h3);
  float k = clamp((t - 0.05 - 0.42 * clamp(0.5 + (pA.x + pA.y) * 0.62, 0.0, 1.0) - 0.10 * h) / 0.42, 0.0, 1.0), r = pow(1.0 - k, 3.0);
  q += r * vec3((h2 - 0.5) * 0.34, (h3 - 0.5) * 0.34, (h - 0.35) * 0.9);                       // première apparition
  // Flou latéral : net du côté des titres, la forme file vers le bord de l'écran. Ce sont les points qui glissent et s'allongent, rien n'est posé dessus
  float f = smoothstep(-0.16, 0.40, q.x * sens - net + 0.05 * (h2 - 0.5)); f = max(f * (1.0 - 0.4 * vol), 0.75 * vol);
  float loin = pow(fract(h * 6131.7), 2.0);
  if (masque < 0.5) q.x += sens * traine * f * loin;
  float w = recul - q.z;
  gl_Position = vec4(q.xy * zoom * recul, (w - recul) * 0.5 * w, w);
  float face = dot(n, normalize(vec3(0.0, 0.0, recul) - q)), mince = mix(plate.x, plate.y, m);
  float vu = max(max(smoothstep(-0.10, 0.06, face), mince), min(1.0, vol * 1.5));              // l'arrière des volumes ne traverse pas
  float jour = max(0.0, dot(n, lumiere)), reflet = pow(jour, 14.0), c = mix(nA.w, nB.w, m);
  float g = 0.06 + 0.66 * c * (0.16 + 0.92 * jour * jour) + 0.28 * reflet * c;
  g *= mix(mix(0.30, 0.86, smoothstep(0.0, 0.62, face)), 1.0, mince);                           // les contours se marquent
  g = mix(g, 0.10 + 0.16 * h3, step(0.91, h2));                                                // quelques points sombres : la matière du relevé
  if (d.y > 0.5) g = 0.25 + 0.35 * h2;
  if (gl_Position.y / w * nuit.x > nuit.y * nuit.x) g = 0.22 + 1.05 * g;                       // au-dessus des sections noires, les points passent en clair
  float a = smoothstep(0.0, 0.35, k) * vu * (d.y > 0.5 ? 0.75 : 1.0);
  a *= smoothstep(0.0, 0.03, mix(1.0, 0.58, mince) + 0.03 - d.z / pinceau) * (1.0 - 0.95 * vol * step(h, 0.55));  // la feuille n'a pas de dos ; en vol, le nuage s'allège
  g = mix(g, 0.22 + 0.45 * h3, 0.6 * vol);
  teinte = vec4(vec3(g), 1.0) * a;
  gl_PointSize = max(1.0, taille * (0.75 + 0.6 * h3 * h3) * recul / w);
  etire = 1.0 + (etirement - 1.0) * f; gl_PointSize *= etire; teinte *= pow(etire, -0.60) * (1.0 - 0.75 * f * loin); gl_Position.z -= 0.03 * f * w;
  if (masque > 0.5) { // premier passage, invisible : chaque point posé cache ce qu'il a derrière lui
    gl_PointSize = taille * 3.4 * recul / w; gl_Position.z += (0.011 + 0.03 * f) * w; etire = 1.0;
    if (vol > 0.04 || k < 1.0 || d.y > 0.5) a = 0.0;
  }
  if (a < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENTS = `precision mediump float; varying vec4 teinte; varying float etire; void main() { vec2 c = gl_PointCoord - 0.5; c.y *= etire; if (dot(c, c) > 0.25) discard; gl_FragColor = teinte * (etire > 1.5 ? 1.0 - 4.0 * c.x * c.x : 1.0); }`;

function preparer(boite, semences, n0) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('pas de WebGL');
  const P = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(P, s); }
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P) || 'programme refusé');
  gl.useProgram(P);
  const tampon = (v) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); return b; };
  const lier = (nom, k, type, norme, pas, o) => { const a = gl.getAttribLocation(P, nom); if (a < 0) return; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, type, norme, pas, o); };
  tampon(semences); lier('d', 3, gl.FLOAT, false, 12, 0); const pinceau = gl.getUniformLocation(P, 'pinceau');
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = Object.fromEntries(['RA', 'RB', 'oA', 'oB', 'lumiere', 't', 'passage', 'taille', 'zoom', 'recul', 'envol', 'nuit', 'plate', 'masque', 'sens', 'net', 'traine', 'etirement'].map((x) => [x, gl.getUniformLocation(P, x)]));
  const haute = boite.classList.contains('haute'), section = boite.closest('section'), tampons = [];
  let cote = 0, taille = 1, n = 0, lies = '';
  const placer = (i, souris, q, R, o) => {
    let [cap, px, py, e, x, y] = FORMES[i].poses[haute ? 0 : 1]; if (haute && i && innerWidth < 600) { e *= 0.82; x += [0, -0.10, 0.05, 0.05, 0.05, 0.10][i]; y -= i === 5 ? 0.24 : 0.13; } // téléphone : la forme reste sous l'intitulé
    const rx = px + souris[1] * REGLAGES.souris[1] + q * REGLAGES.defile[1], ry = py + souris[0] * REGLAGES.souris[0] + q * REGLAGES.defile[0];
    const a = cos(cap) * e, b = sin(cap) * e, cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry); // le cap, puis l'inclinaison
    gl.uniformMatrix3fv(R, false, [cy * a + sy * sx * b, cx * b, -sy * a + cy * sx * b, -cy * b + sy * sx * a, cx * a, sy * b + cy * sx * a, sy * cx * e, -sx * e, cy * cx * e]); gl.uniform3f(o, x, y, 0);
  };
  toile.setAttribute('aria-hidden', 'true'); toile.style.width = `${REGLAGES.marge * 100}%`; boite.append(toile); boite.classList.add('points');
  return {
    boite, toile, visible: false, debut: 0,
    ajouter(v) { tampons.push(tampon(v)); lies = ''; },
    tailler() {
      const dpr = min(devicePixelRatio || 1, 2), l = boite.offsetWidth * dpr; cote = round(l * REGLAGES.marge); if (toile.width !== cote) toile.width = toile.height = cote;
      taille = max(1.6, l * REGLAGES.grain * (l < 260 * dpr ? 1.5 : 1)); n = min(n0, round(0.93 * (l / taille) ** 2)); gl.uniform1f(pinceau, n / n0); // même densité à toutes les tailles
    },
    dessiner(t, souris, q, pos) {
      const dernier = tampons.length - 1; if (dernier < 0) return;
      const i = min(dernier, floor(pos)), j = min(dernier, i + 1), l = [-0.55 + 0.45 * souris[0], 0.60 - 0.35 * souris[1], 0.62], e = hypot(...l);
      if (lies !== `${i},${j}`) { for (const [k, x] of [[i, 'A'], [j, 'B']]) { gl.bindBuffer(gl.ARRAY_BUFFER, tampons[k]); lier('p' + x, 3, gl.FLOAT, false, OCTETS, 0); lier('n' + x, 4, gl.BYTE, true, OCTETS, 12); } lies = `${i},${j}`; }
      gl.viewport(0, 0, cote, cote); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      placer(i, souris, q, U.RA, U.oA); placer(j, souris, q, U.RB, U.oB);
      gl.uniform2f(U.plate, FORMES[i].plate, FORMES[j].plate); gl.uniform1f(U.passage, i === j ? 0 : pos - i); gl.uniform1f(U.envol, REGLAGES.envol);
      gl.uniform3f(U.lumiere, l[0] / e, l[1] / e, l[2] / e); gl.uniform1f(U.t, t); gl.uniform1f(U.recul, REGLAGES.recul); gl.uniform1f(U.zoom, 2 / REGLAGES.marge); gl.uniform1f(U.taille, taille);
      const c = toile.getBoundingClientRect(), s = section.getBoundingClientRect(); gl.uniform2f(U.nuit, haute ? 1 : -1, 1 - 2 * ((haute ? s.top : s.bottom) - c.top) / c.height);
      gl.uniform1f(U.sens, haute ? 1 : -1); { const m = i === j ? 0 : borne(pos - i), a = FORMES[i].net || 0; gl.uniform1f(U.net, a + ((FORMES[j].net || 0) - a) * m); } gl.uniform1f(U.traine, REGLAGES.traine); gl.uniform1f(U.etirement, REGLAGES.etirement);
      gl.depthMask(true); gl.colorMask(false, false, false, false); gl.uniform1f(U.masque, 1); gl.drawArrays(gl.POINTS, 0, n);
      gl.colorMask(true, true, true, true); gl.depthMask(false); gl.uniform1f(U.masque, 0); gl.drawArrays(gl.POINTS, 0, n);
    },
  };
}

const section = document.querySelector('.vitrine'), boites = section ? [...section.querySelectorAll('.feuille')] : [];
if (boites.length) new IntersectionObserver((v, o) => {
  if (!v.some((x) => x.isIntersecting)) return;
  o.disconnect();
  const scenes = [], secours = (err) => { if (err) console.warn('Visuels en points indisponibles', err); boites.forEach((b) => { b.classList.remove('points'); b.querySelector('canvas')?.remove(); }); scenes.length = 0; }; // l'image de la feuille reste en secours
  const img = new Image(); img.src = boites[0].querySelector('img').src;
  (async () => {
    await img.decode();
    const n = round(REGLAGES.points * (min(innerWidth, innerHeight) < 600 ? 0.6 : 1)), alea = hasard(3), ordre = new Uint32Array(n), semences = new Float32Array(n * 3), isoles = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const j = floor(alea() * (i + 1)); ordre[i] = ordre[j]; ordre[j] = i; }
    for (let i = 0; i < n; i++) { semences[i * 3] = alea(); semences[i * 3 + 1] = isoles[i] = alea() < 0.02 ? 1 : 0; semences[i * 3 + 2] = i / n; }
    let souris = [0, 0], q = 0, pos = 0, id = 0;
    const dessiner = (m) => {
      id = 0; let encore = false;
      for (const s of scenes) { if (!s.visible) continue; const t = calme ? 1 : s.debut ? min(1, (m - s.debut) / REGLAGES.montee) : 0; if (s.debut && t < 1) encore = true; s.dessiner(t, souris, q, pos); }
      if (encore) demander();
    };
    const demander = () => { id ||= requestAnimationFrame(dessiner); };
    const premiere = await semis(FORMES[0], n, ordre, isoles, img);
    for (const b of boites) { const s = preparer(b, semences, n); s.toile.addEventListener('webglcontextlost', () => secours()); s.ajouter(premiere); s.tailler(); scenes.push(s); }
    new ResizeObserver(() => { scenes.forEach((s) => s.tailler()); demander(); }).observe(boites[0]);
    const vues = new IntersectionObserver((w) => { for (const x of w) { const s = scenes.find((y) => y.boite === x.target); if (!s) continue; s.visible = x.isIntersecting; if (x.intersectionRatio > 0.18) s.debut ||= performance.now(); } demander(); }, { threshold: [0, 0.2] });
    boites.forEach((b) => vues.observe(b));
    section.addEventListener('regard', (e) => { ({ souris, q, pos } = e.detail); if (id) cancelAnimationFrame(id); dessiner(performance.now()); });
    if (!calme) for (const f of FORMES.slice(1)) { const g = await semis(f, n, ordre, isoles); scenes.forEach((s) => s.ajouter(g)); demander(); }
    section.dataset.visuels = 'prets';
  })().catch(secours);
}, { rootMargin: '900px 0px' }).observe(section);
