/* Prestations : une branche de chêne en points traverse le cadre. Elle pousse avec le défilement, du premier titre au dernier, et ses feuilles s'ouvrent une à une.
   La souris change à peine l'angle de vue et la lumière. Sans WebGL, les deux feuilles des coins reviennent. L'ancienne version, dans les coins, est dans visuels-coins.js */
import { rameau, hasard, borne } from './rameau.js';
const REGLAGES = {
  points: 22000,            // par unité de largeur du cadre, quand l'unité fait 436 px
  grain: 1.35,              // px, taille d'un point
  recul: 7,                 // de l'objectif, en unités
  souris: [0.05, 0.05],     // radians
  glisse: [0.022, 0.012],   // et décalage, en unités
  defile: 0.16,             // la branche dérive un peu plus lentement que la page
  traine: 0.42,             // flou latéral, aux deux bords : longueur de la traîne
  etirement: 11,            // et allongement de chaque point
  // Pixel sorting : des filets montent de l'arête du bois et des feuilles, du plus sombre au plus clair
  filets: 44,               // par unité de largeur
  filet: [0.12, 0.46],      // longueur, en unités
  repos: 0.55,              // part de la longueur à l'arrêt ; le reste vient avec le défilement
};
// Le cadre : combien de branche tient dans la largeur, et par où elle passe [hauteur à gauche, creux, hauteur à droite], en part de l'écran depuis le haut
// En diagonale, du bas à gauche vers le haut à droite. Sur un écran en hauteur, elle monte jusque sous le titre ; sur un écran large, elle passe derrière lui
const cadre = (L, H) => {
  if (L < 600) return { large: 1.9, passage: calme ? [0.91, 0.02, 0.76] : [0.95, 0.03, 0.58] };
  const large = Math.max(3.3, L / (H * 0.54));
  return { large, passage: calme ? [0.885, 0.03, 0.77] : L / H < 1 ? [0.95, 0.03, 0.54] : [0.97, 0.05, 0.24], derriere: !calme && L >= H };
};
const { min, max, hypot, sin, cos, round, floor } = Math, OCTETS = 16;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Un point : x, y, z puis la normale et la clarté sur quatre octets ; à part, d'où il pousse et quand
async function semer(n, img, large, chemin, plafond, derriere) {
  const total = n + round(REGLAGES.filets * large * 130), forme = new ArrayBuffer(total * OCTETS), p = new Float32Array(forme), o = new Int8Array(forme), racine = new Float32Array(total * 4), hasards = new Float32Array(total * 4), alea = hasard(5), gauss = () => (alea() + alea() + alea() - 1.5) / 0.75; let i = 0;
  await rameau(n, (x, y, z, a, b, c, clair, ...origine) => {
    const seul = alea() < 0.014, e = seul ? -Math.log(1 - alea() * 0.98) * 0.022 : alea() < 0.14 ? 0.0042 : 0.0008;
    [x, y, z].forEach((v, k) => { p[i * 4 + k] = v + gauss() * e; }); [a, b, c].forEach((v, k) => { o[i * OCTETS + 12 + k] = round(v * 127); });
    o[i * OCTETS + 15] = round(borne(clair) * 127); racine.set(origine, i * 4); hasards[i * 4] = alea(); hasards[i * 4 + 1] = seul ? 1 : 0; i++;
  }, img, large, chemin, derriere);
  // Les filets partent du point le plus haut de leur colonne, par paquets de longueurs inégales, et s'arrêtent avant le titre
  const PAS = 0.0045, C = Math.ceil((large + 0.6) / PAS), arete = new Int32Array(C).fill(-1), grains = i;
  for (let k = 0; k < grains; k++) { if (hasards[k * 4 + 1]) continue; const c = floor((p[k * 4] + large / 2 + 0.3) / PAS); if (c >= 0 && c < C && (arete[c] < 0 || p[k * 4 + 1] > p[arete[c] * 4 + 1])) arete[c] = k; }
  let reste = round(REGLAGES.filets * large);
  for (let tour = 0; tour < 4000 && reste > 0; tour++) {
    const centre = floor(alea() * C), paquet = 2 + floor(alea() * 6), elan = alea() ** 1.6;
    for (let j = 0; j < paquet && reste > 0; j++) {
      const c = centre + j * (1 + floor(alea() * 2)), k = c < C ? arete[c] : -1; if (k < 0) continue; arete[c] = -1;
      const l = min((REGLAGES.filet[0] + (REGLAGES.filet[1] - REGLAGES.filet[0]) * elan) * (0.45 + 0.55 * alea()), plafond - p[k * 4 + 1]); if (l < 0.05) continue;
      const m = min(130, round(l * 290)), h = alea(); reste--;
      for (let s = 0; s < m && i < total; s++, i++) { for (let a = 0; a < 4; a++) { p[i * 4 + a] = p[k * 4 + a]; racine[i * 4 + a] = racine[k * 4 + a]; } hasards.set([h, 0, (s + 0.6 * alea()) / m, l], i * 4); }
    }
  }
  return { forme, racine, hasards, n: i };
}

const SOMMETS = `
attribute vec3 p; attribute vec4 n, c; attribute vec4 d; // n : normale et clarté ; c : d'où le point pousse, et quand ; d : hasard, point isolé, place dans un filet et longueur du filet
uniform mat3 R; uniform vec3 o, lumiere; uniform vec2 zoom, bord, fin; uniform vec4 titre; uniform float taille, recul, masque, traine, etirement, nuit, pousse, elan; varying vec4 teinte; varying float etire;
void main() {
  float h = d.x, h2 = fract(h * 91.7), h3 = fract(h * 457.3);
  // Le bois avance et s'épaissit ; la feuille (c.w au-delà de 2) sort de son pétiole
  float f = step(1.5, c.w), v = pousse - c.w + 2.0 * f, g = clamp(v / mix(0.30, 0.125, f), 0.0, 1.0); g = g * g * (3.0 - 2.0 * g);
  float ne = mix(smoothstep(0.0, 0.006, v), smoothstep(0.03, 0.16, g), f);
  vec3 q = R * mix(c.xyz, p, mix(0.34 + 0.66 * g, g, f)) + o, m = normalize(R * n.xyz + vec3(0.0, 0.0, 0.001));
  // Flou latéral : la branche file vers les bords de l'écran. Ce sont les points qui glissent et s'allongent, rien n'est posé dessus
  float cote = sign(q.x), s = smoothstep(cote < 0.0 ? bord.x : fin.x, cote < 0.0 ? bord.y : fin.y, abs(q.x) + 0.05 * (h2 - 0.5)), loin = pow(fract(h * 6131.7), 2.0);
  if (masque < 0.5) q.x += cote * traine * s * loin;
  float file = step(0.001, d.w), haut = d.z; q.y += d.w * haut * elan * smoothstep(0.25, 0.85, g); // le filet monte une fois le bois ou la feuille en place
  float w = recul - q.z;
  gl_Position = vec4(q.xy * zoom * recul, (w - recul) * 0.5 * w, w);
  float face = dot(m, normalize(vec3(0.0, 0.0, recul) - q)), vu = smoothstep(-0.10, 0.06, face); // l'arrière des volumes ne traverse pas
  float jour = max(0.0, dot(m, lumiere)), reflet = pow(jour, 14.0);
  float t = 0.06 + 0.66 * n.w * (0.16 + 0.92 * jour * jour) + 0.28 * reflet * n.w;
  t *= mix(0.30, 0.86, smoothstep(0.0, 0.62, face));                                          // les contours se marquent
  t = mix(t, 0.10 + 0.16 * h3, step(0.91, h2));                                               // quelques points sombres : la matière du relevé
  if (d.y > 0.5) t = 0.25 + 0.35 * h2;
  t = mix(t, 0.10 + 0.52 * haut, file);                                                       // trié : du sombre au clair
  if (gl_Position.y / w < nuit) t = 0.22 + 1.05 * t;                                          // au-dessus d'une section noire, les points passent en clair
  float a = vu * (d.y > 0.5 ? 0.75 : 1.0) * ne;
  a = mix(a, ne * smoothstep(0.25, 0.85, g) * (0.25 + 0.65 * h) * pow(1.0 - haut, 0.7), file);
  // Derrière le titre lu, le relevé se raréfie et pâlit : le titre reste net, la branche se devine
  vec2 ecart = max(abs(gl_Position.xy / w - titre.xy) - titre.zw, 0.0) / vec2(0.10, 0.16); float pres = titre.z > 0.0 ? 1.0 - smoothstep(0.0, 1.0, length(ecart)) : 0.0;
  a *= 1.0 - smoothstep(-0.12, 0.12, pres * 0.80 - fract(h * 233.1)); t = mix(t, 0.62, 0.75 * pres);
  teinte = vec4(vec3(t), 1.0) * a;
  gl_PointSize = max(1.0, taille * mix(0.75 + 0.6 * h3 * h3, 0.72, file) * recul / w);
  etire = 1.0 + (etirement - 1.0) * s; gl_PointSize *= etire; teinte *= pow(etire, -0.60) * (1.0 - 0.75 * s * loin); gl_Position.z -= 0.03 * s * w;
  if (masque > 0.5) { // premier passage, invisible : chaque point posé cache ce qu'il a derrière lui
    gl_PointSize = taille * 4.4 * recul / w; gl_Position.z += (0.011 + 0.03 * s) * w; etire = 1.0;
    if (d.y > 0.5 || ne < 0.6 || file > 0.5) a = 0.0;
  }
  if (a < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENTS = `precision mediump float; varying vec4 teinte; varying float etire; void main() { vec2 c = gl_PointCoord - 0.5; c.y *= etire; if (dot(c, c) > 0.25) discard; gl_FragColor = teinte * (etire > 1.5 ? 1.0 - 4.0 * c.x * c.x : 1.0); }`;

function preparer(boite) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('pas de WebGL');
  const P = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(P, s); }
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P) || 'programme refusé');
  gl.useProgram(P); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = Object.fromEntries(['R', 'o', 'lumiere', 'zoom', 'bord', 'fin', 'taille', 'recul', 'masque', 'traine', 'etirement', 'nuit', 'pousse', 'elan', 'titre'].map((x) => [x, gl.getUniformLocation(P, x)]));
  const tampons = ['forme', 'racine', 'hasards'].map(() => gl.createBuffer()), lier = (nom, k, type, norme, pas, o) => { const a = gl.getAttribLocation(P, nom); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, type, norme, pas, o); };
  const section = boite.closest('section'); let n = 0, large = 1, l = 0, h = 0, taille = 1;
  boite.append(toile);
  return {
    toile,
    remplir(s, combien) {
      [s.forme, s.racine, s.hasards].forEach((v, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, tampons[i]); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); if (!i) { lier('p', 3, gl.FLOAT, false, OCTETS, 0); lier('n', 4, gl.BYTE, true, OCTETS, 12); } else if (i === 1) lier('c', 4, gl.FLOAT, false, 16, 0); else lier('d', 4, gl.FLOAT, false, 16, 0); });
      n = s.n; large = combien;
    },
    tailler() { const dpr = min(devicePixelRatio || 1, 2); l = round(boite.offsetWidth * dpr); h = round(boite.offsetHeight * dpr); if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; } taille = max(1.6, REGLAGES.grain * dpr); },
    dessiner(souris, q, pousse, elan, titre) {
      if (!n || !l) return;
      const rx = -souris[1] * REGLAGES.souris[1] + 0.05, ry = souris[0] * REGLAGES.souris[0], cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), u = l / large;
      const j = [-0.55 + 0.45 * souris[0], 0.60 - 0.35 * souris[1], 0.62], e = hypot(...j), c = toile.getBoundingClientRect(), s = section.getBoundingClientRect();
      gl.uniformMatrix3fv(U.R, false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]); gl.uniform3f(U.o, souris[0] * REGLAGES.glisse[0], -souris[1] * REGLAGES.glisse[1] + (calme ? 0 : q * REGLAGES.defile), 0);
      gl.uniform3f(U.lumiere, j[0] / e, j[1] / e, j[2] / e); gl.uniform2f(U.zoom, 2 * u / l, 2 * u / h); gl.uniform2f(U.bord, large / 2 - 0.34, large / 2 + 0.14); gl.uniform2f(U.fin, large / 2 - 0.16, large / 2 + 0.34); // plus discret à droite, où il y a des feuilles
     
      gl.uniform1f(U.taille, taille); gl.uniform1f(U.recul, REGLAGES.recul); gl.uniform1f(U.traine, REGLAGES.traine); gl.uniform1f(U.etirement, REGLAGES.etirement); gl.uniform1f(U.pousse, pousse); gl.uniform1f(U.elan, REGLAGES.repos + (1 - REGLAGES.repos) * elan); gl.uniform1f(U.nuit, 1 - 2 * (s.bottom - c.top) / c.height);
      const hy = boite.offsetHeight; gl.uniform4f(U.titre, 0, titre ? 1 - 2 * (titre[0] - boite.offsetTop) / hy : 0, titre ? 2 * titre[1] / boite.offsetWidth : 0, titre ? 2 * titre[2] / hy : 0);
      gl.viewport(0, 0, l, h); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.colorMask(false, false, false, false); gl.uniform1f(U.masque, 1); gl.drawArrays(gl.POINTS, 0, n);
      gl.colorMask(true, true, true, true); gl.depthMask(false); gl.uniform1f(U.masque, 0); gl.drawArrays(gl.POINTS, 0, n);
    },
  };
}

const section = document.querySelector('.vitrine'), plateau = section?.querySelector('.plateau');
if (plateau) {
  const boite = Object.assign(document.createElement('div'), { className: 'rameau' }); boite.setAttribute('aria-hidden', 'true'); plateau.prepend(boite); // les feuilles des coins s'effacent (accueil.css)
  const secours = (err) => { if (err) console.warn('Branche en points indisponible', err); boite.remove(); };
  new IntersectionObserver((v, o) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    const img = new Image(); img.src = plateau.querySelector('.feuille img').src;
    (async () => {
      const scene = preparer(boite); scene.toile.addEventListener('webglcontextlost', () => secours());
      await img.decode();
      let souris = [0, 0], q = 0, pousse = calme ? 1 : 0, id = 0, fait = '', enCours = false, elan = 0, avant = 0, ici = 0, titre = null;
      const dessiner = () => { // les filets s'allongent avec la vitesse du défilement, puis se posent doucement
        id = 0; const m = performance.now(), dt = min(50, m - avant) / 1000;
        if (dt > 0.004) { // une seule mesure par image, même si l'on dessine deux fois
          const vite = calme ? 0 : min(1, Math.abs(q - ici) / dt * 4); ici = q; avant = m; elan += (vite - elan) * (1 - Math.exp(-dt / (vite > elan ? 0.16 : 0.55)));
        }
        scene.dessiner(souris, q, pousse, elan, titre); if (elan > 0.004 || q !== ici) demander(); else elan = 0;
      }, demander = () => { id ||= requestAnimationFrame(dessiner); };
      const adapter = async () => { // le cadre change de proportions : la branche se redessine pour aller toujours d'un bord à l'autre
        scene.tailler(); demander();
        const L = plateau.clientWidth, H = calme ? innerHeight : plateau.clientHeight, { large, passage: [a, creux, b], derriere } = cadre(L, H), cle = `${large.toFixed(1)} ${(H / L).toFixed(1)}`;
        if (cle === fait || enCours) return;
        enCours = true; fait = cle;
        const u = L / large, milieu = boite.offsetTop + boite.offsetHeight / 2, bas = calme ? boite.offsetTop + boite.offsetHeight * 0.95 - H : 0, y = (v) => { const e = calme ? v * v * (3 - 2 * v) : v; return (milieu - bas - H * (a + (b - a) * e + creux * sin(v * Math.PI))) / u; };
        try { scene.remplir(await semer(round(REGLAGES.points * large * min(1.7, (u / 436) ** 1.9)), img, large, y, derriere ? 9 : (milieu - bas - H * 0.515) / u, derriere), large); } finally { enCours = false; }
        dessiner(); section.dataset.visuels = 'prets'; adapter();
      };
      section.addEventListener('regard', (e) => { ({ souris, q, pousse, titre } = e.detail); if (id) cancelAnimationFrame(id); dessiner(); });
      let attente = 0; new ResizeObserver(() => { scene.tailler(); demander(); clearTimeout(attente); attente = setTimeout(() => adapter().catch(secours), 200); }).observe(boite);
      await adapter();
    })().catch(secours);
  }, { rootMargin: '900px 0px' }).observe(section);
}
