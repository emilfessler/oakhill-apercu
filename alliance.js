/* Équipe : deux personnes de profil, face à face. Les têtes sont modélisées ici, en volume, puis semées de points :
   la lumière ne prend que sur les contours, l'intérieur reste noir, et l'arrière se défait en poussière.
   L'objectif suit la souris et le défilement : le visage du premier plan bouge plus que celui du fond. */
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REGLAGES = {
  tete: 120000, fil: 5200, poussiere: 700,   // nombre de points (par tête, par ligne d'onde, en suspension)
  recul: 5,                                  // de l'objectif au visage de devant ; l'unité est la hauteur d'une tête
  souris: [1.25, 0.5],                       // déplacement de l'objectif, à droite et en hauteur
  defile: [0.35, 0.45],                      // le même, pendant que la section traverse l'écran
  montee: 2600,                              // durée de l'apparition
};
let graine = 7;
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => (alea() + alea() + alea() - 1.5) / 0.75;
const { hypot, exp, sin, cos, min, max, abs, PI } = Math;

// --- Deux personnes. Chaque courbe donne x (vers l'arrière) selon y (vers le bas) ; le visage regarde vers la gauche. ---
const GENS = [
  { face: [[148, 516], [150, 478], [164, 424], [196, 360], [240, 312], [292, 285], [338, 272], [366, 264], [388, 272], [412, 283], [442, 270], [474, 251], [502, 238], [519, 239], [531, 254], [540, 269], [560, 272], [580, 268], [597, 281], [611, 276], [628, 286], [650, 292], [676, 288], [694, 297], [706, 322], [711, 365], [716, 414], [735, 428], [765, 440], [795, 446], [822, 430], [845, 385], [872, 300]],
    dos: [[148, 516], [152, 570], [166, 624], [202, 676], [264, 717], [345, 736], [428, 727], [492, 699], [545, 673], [600, 661], [655, 669], [712, 700], [762, 758], [800, 832], [840, 905], [872, 960]], arriere: () => 1 },
  { face: [[150, 520], [152, 484], [166, 428], [200, 360], [246, 316], [300, 294], [345, 287], [372, 284], [404, 294], [436, 283], [466, 266], [489, 252], [505, 253], [518, 269], [529, 284], [548, 285], [568, 277], [588, 291], [604, 284], [620, 290], [640, 302], [664, 301], [684, 308], [699, 330], [706, 368], [712, 420], [735, 436], [775, 448], [812, 450], [840, 432], [858, 390], [880, 310]],
    dos: [[150, 520], [154, 580], [168, 636], [206, 690], [272, 728], [345, 741], [402, 738], [438, 752], [480, 778], [518, 770], [548, 722], [570, 662], [610, 634], [670, 636], [732, 664], [780, 722], [812, 800], [845, 870], [880, 930]], arriere: (y) => 1 - 0.5 * exp(-(((y - 492) / 62) ** 2)) }, // un chignon bas
];
const LARGEUR = [[148, 2], [152, 44], [166, 92], [200, 140], [255, 172], [330, 186], [420, 180], [520, 160], [600, 140], [665, 116], [700, 98], [716, 92], [765, 90], [800, 112], [835, 190], [880, 330]];
const RELIEF = [[290, 80], [366, 72], [412, 28], [470, 25], [510, 32], [540, 36], [590, 46], [640, 44], [690, 60], [715, 120]]; // demi-largeur des traits : front, nez, bouche, menton
function courbe(p) { // interpolation sans rebond
  const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { let i = 0; while (i < n - 2 && x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = min(1, max(0, (x - p[i][0]) / h)), u = 1 - t; return p[i][1] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + p[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u; };
}
const E = 563; // hauteur d'une tête, dans l'unité des courbes
function buste({ face, dos, arriere }) {
  const f = courbe(face), b = courbe(dos), w = courbe(LARGEUR), s = courbe(RELIEF), haut = face[0][0], bas = face.at(-1)[0];
  const joue = courbe([[290, f(290)], [366, 286], [412, 300], [470, 304], [540, 306], [600, 310], [660, 316], [712, f(712)]]);
  // Des rangées régulières le long du profil, serrées là où il tourne
  const pas = [0], N = 3000;
  for (let i = 1, fa = f(haut), ba = b(haut); i <= N; i++) { const y = haut + (bas - haut) * i / N, fy = f(y), by = b(y); pas.push(pas[i - 1] + hypot(fy - fa, (bas - haut) / N) + 0.4 * hypot(by - ba, (bas - haut) / N)); fa = fy; ba = by; }
  const nj = 300, ni = 128, S = new Float32Array((nj + 1) * (ni + 1) * 3), Y = new Float32Array(nj + 1);
  for (let j = 0, k = 0; j <= nj; j++) { const v = pas[N] * j / nj; while (k < N && pas[k] < v) k++; Y[j] = haut + (bas - haut) * k / N; }
  for (let j = 0, k = 0; j <= nj; j++) {
    const y = Y[j], fy = f(y), by = b(y), dedans = y > 290 && y < 712, base = dedans ? joue(y) : fy, cx = base + (by - base) * 0.46, W = w(y), sig = dedans ? s(y) : 1, ar = arriere(y);
    for (let i = 0; i <= ni; i++, k += 3) {
      const a = i / ni * 2 * PI, c = cos(a); let z = W * sin(a), x = c > 0 ? cx - c * (cx - base) : cx - c * (by - cx);
      if (c > 0 && dedans) { x += (fy - base) * exp(-((z / sig) ** 2)) * min(1, c * 2.5); x += 9 * exp(-(((abs(z) - 62) / 26) ** 2) - (((y - 410) / 20) ** 2)); } // les traits, puis le creux des yeux
      if (c < 0) z *= 1 + (ar - 1) * min(1, -c * 1.6);
      S.set([(x - 500) / E, (430 - y) / E, z / E], k);
    }
  }
  const F = new Uint16Array(nj * ni * 6), n = new Float32Array(S.length);
  for (let j = 0, k = 0; j < nj; j++) for (let i = 0; i < ni; i++, k += 6) { const a = j * (ni + 1) + i; F.set([a, a + ni + 1, a + 1, a + 1, a + ni + 1, a + ni + 2], k); }
  const aires = new Float32Array(F.length / 3); let total = 0;
  for (let q = 0; q < F.length; q += 3) {
    const [A, B, C] = [F[q] * 3, F[q + 1] * 3, F[q + 2] * 3], ux = S[B] - S[A], uy = S[B + 1] - S[A + 1], uz = S[B + 2] - S[A + 2], vx = S[C] - S[A], vy = S[C + 1] - S[A + 1], vz = S[C + 2] - S[A + 2];
    const X = uy * vz - uz * vy, Z1 = uz * vx - ux * vz, Z = ux * vy - uy * vx, mx = (S[A] + S[B]) / 2, my = (S[A + 1] + S[C + 1]) / 2, mz = abs(S[A + 2] + S[B + 2]) / 2;
    aires[q / 3] = total += hypot(X, Z1, Z) / 2 * (mx < -0.24 && mz < 0.10 && my < 0.16 && my > -0.52 ? 5 : 1); // plus de points sur les traits, qui portent le profil
    for (const o of [A, B, C]) { n[o] += X; n[o + 1] += Z1; n[o + 2] += Z; }
  }
  for (let j = 0; j <= nj; j++) { const a = j * (ni + 1) * 3, d = a + ni * 3; for (let o = 0; o < 3; o++) n[a + o] = n[d + o] = n[a + o] + n[d + o]; } // la couture
  let sens = 0; for (let k = 0; k < n.length; k += 3) { const l = hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; sens += n[k + 2] * S[k + 2]; }
  if (sens < 0) for (let k = 0; k < n.length; k++) n[k] = -n[k];
  return { S, F, n, aires, total };
}

const respirer = () => new Promise((r) => setTimeout(r));
const TAILLE = 10; // x, y, z, normale, hasard, clarté, départ, sorte (0 : visage, 1 : poussière, 2 : ligne d'onde)
const POSES = [ // place, taille, cap, sens du regard, clarté, départ
  { qui: 0, x: 0.56, y: 0, z: 0, e: 1, cap: 0.10, miroir: 1, clair: 1, avance: 0.16 },
  { qui: 1, x: -0.70, y: 0.02, z: -1.25, e: 1, cap: -0.08, miroir: -1, clair: 0.72, avance: 0.06 },
];
async function semer(part) {
  const pts = [], caches = [];
  for (const P of POSES) {
    const { S, F, n, aires, total } = buste(GENS[P.qui]), c = cos(P.cap), s = sin(P.cap);
    await respirer();
    const mettre = (x, y, z) => { x *= P.miroir * P.e; y *= P.e; z *= P.e; return [x * c + z * s + P.x, y + P.y, -x * s + z * c + P.z]; }, tourner = (x, y, z) => { x *= P.miroir; return [x * c + z * s, y, -x * s + z * c]; };
    const M = new Float32Array(S.length); for (let k = 0; k < S.length; k += 3) M.set(mettre(S[k], S[k + 1], S[k + 2]), k);
    caches.push({ sommets: M, faces: F });
    for (let i = REGLAGES.tete * part, t = performance.now(); i > 0; i--) {
      const v = alea() * total; let g = 0, d = aires.length - 1; while (g < d) { const m = (g + d) >> 1; if (aires[m] < v) g = m + 1; else d = m; }
      let u = alea(), w = alea(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const [A, B, C] = [F[g * 3] * 3, F[g * 3 + 1] * 3, F[g * 3 + 2] * 3], q = (T, o) => T[A + o] * (1 - u - w) + T[B + o] * u + T[C + o] * w;
      const nx = q(n, 0), ny = q(n, 1), nz = q(n, 2);
      if (abs(nz) > 0.62 && alea() > 0.10) continue; // de face, presque rien : l'intérieur reste noir
      let x = q(S, 0), y = q(S, 1), z = q(S, 2);
      const dos = max(0, min(1, (x + 0.02) / 0.34)), crane = max(0, min(1, (y + 0.12) / 0.3)), pied = max(0, min(1, (y + 0.80) / 0.26)); // l'arrière du crâne s'efface, le bas se fond
      const h = (y + 0.8) / 1.3, part1 = P.clair * pied * (1 - 0.90 * dos * crane) * (1 - 0.30 * dos) * (ny < -0.45 && y < -0.44 && y > -0.56 ? (abs(z) < 0.10 ? 0.8 : 0.12) * max(0, min(1, (-0.17 - x) / 0.14)) : 1);
      if (nx > 0.1 && alea() < 0.075 * (0.15 + dos) * pied) {
        const e = -Math.log(1 - alea() * 0.985) * 0.16; x += e; y += e * (alea() - 0.40) * 1.3; z += gauss() * e * 0.8;
        pts.push(...mettre(x, y, z), 0, 1, 0, alea(), P.clair * (0.3 + 0.7 * alea()), P.avance + 0.28 + 0.25 * alea(), 1);
        continue;
      }
      pts.push(...mettre(x + gauss() * (alea() < 0.12 ? 0.009 : 0.0016), y + gauss() * (alea() < 0.12 ? 0.009 : 0.0016), z), ...tourner(nx, ny, nz), alea(), part1, P.avance + 0.26 * h + 0.05 * alea(), 0);
      if (!(i & 1023) && performance.now() - t > 9) { await respirer(); t = performance.now(); }
    }
  }
  for (const [z, y0, clair, creux, phase] of [[0.75, -0.76, 0.95, 0.050, 0.4], [0.25, -0.70, 0.40, 0.060, 2.0], [-0.65, -0.62, 0.55, 0.055, 3.4], [-2.2, -0.55, 0.40, 0.060, 5.0], [-3.6, -0.48, 0.28, 0.070, 1.2]]) { // de fines lignes d'onde
    const l = 1.7 + (5 - z) * 0.32, m = REGLAGES.fil * part;
    for (let i = 0; i < m; i++) {
      const x = (i / m * 2 - 1) * l, y = y0 + creux * (sin(x * 2.3 + phase) + 0.5 * sin(x * 4.9 + phase * 1.7));
      pts.push(x, y + gauss() * 0.0016, z, 0, 1, 0, alea(), clair * (0.25 + 0.75 * (0.5 + 0.5 * sin(x * 1.9 + phase * 2)) ** 1.5), 0.02 + 0.40 * i / m, 2);
    }
  }
  for (let i = REGLAGES.poussiere * part; i > 0; i--) { const z = 1.2 - 5 * alea(); pts.push((alea() - 0.5) * 2 * (1.6 + (5 - z) * 0.25), -0.95 + 1.9 * alea(), z, 0, 1, 0, alea(), 0.15 + 0.6 * alea() ** 3, 0.2 + 0.5 * alea(), 1); }
  return { points: new Float32Array(pts), caches, n: pts.length / TAILLE };
}

const SOMMETS = `
attribute vec3 p, n; attribute vec4 d; // d : hasard, clarté, départ, sorte
uniform mat4 vue; uniform vec3 oeil; uniform vec2 cadrage; uniform float t, temps, taille;
varying float a;
void main() {
  float h = d.x, h2 = fract(h * 91.7), h3 = fract(h * 457.3), sorte = d.w;
  float k = clamp((t - d.z) / 0.45, 0.0, 1.0), r = pow(1.0 - k, 3.0);
  vec3 q = p;
  if (sorte < 0.5) q += r * vec3((h2 - 0.5) * 0.5, -0.25 * h, (h3 - 0.5) * 0.7);                 // les points montent des lignes et trouvent leur place
  else if (sorte < 1.5) q += vec3(0.022 * sin(temps * 0.25 + h * 40.0), 0.022 * sin(temps * 0.31 + h2 * 40.0) - 0.2 * r * h3, 0.0);
  else q.y += 0.012 * sin(p.x * 2.6 - temps * 0.40 + p.z) + 0.006 * sin(p.x * 5.7 + temps * 0.55);
  vec3 v = oeil - q; float loin = length(v); v /= loin;
  gl_Position = vue * vec4(q, 1.0); gl_Position.xy += cadrage * gl_Position.w;
  float lum = 1.0;
  if (sorte < 0.5) {
    float bord = 1.0 - abs(dot(n, v)), trait = smoothstep(0.90, 0.985, bord), halo = pow(bord, 5.0);
    lum = max(trait * (0.55 + 0.45 * h3), step(h2, 0.01 + 0.26 * halo) * (0.10 + 0.50 * halo));
    gl_Position.z -= 0.012 * gl_Position.w;                                                     // le contour passe devant le volume qui le porte
  } else if (sorte < 1.5) lum = 0.62 + 0.38 * sin(temps * 0.7 + h * 60.0);
  a = d.y * lum * smoothstep(0.0, 0.3, k);
  float gros = sorte < 0.5 ? 0.0032 + 0.0016 * h3 : sorte < 1.5 ? 0.0030 + 0.0050 * h3 * h3 * h3 : 0.0032;
  gl_PointSize = max(1.0, taille * gros / gl_Position.w);
  if (a < 0.012) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENTS = `precision mediump float; varying float a;
void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard; float f = min(a, 1.0) * (1.0 - smoothstep(0.10, 0.25, r) * 0.6); gl_FragColor = vec4(vec3(0.98) * f, f); }`;
const SOMMETS_CACHE = `attribute vec3 p; uniform mat4 vue; uniform vec2 cadrage; void main() { gl_Position = vue * vec4(p, 1.0); gl_Position.xy += cadrage * gl_Position.w; }`;

function programme(gl, s, f) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, s], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(type); gl.shaderSource(o, source); gl.compileShader(o); gl.attachShader(p, o); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'programme refusé');
  const u = {};
  return { p, u: (nom) => (u[nom] ??= gl.getUniformLocation(p, nom)), a: (nom) => gl.getAttribLocation(p, nom) };
}
function regard(o, c, f, ratio) { // matrice vue × perspective
  let z = [o[0] - c[0], o[1] - c[1], o[2] - c[2]], l = hypot(...z); z = z.map((v) => v / l);
  l = hypot(z[0], z[2]); const x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  const pt = (v) => -(v[0] * o[0] + v[1] * o[1] + v[2] * o[2]), N = 1, F = 60, A = (F + N) / (N - F), B = 2 * F * N / (N - F), fx = f / ratio, tz = pt(z);
  return new Float32Array([fx * x[0], f * y[0], A * z[0], -z[0], fx * x[1], f * y[1], A * z[1], -z[1], fx * x[2], f * y[2], A * z[2], -z[2], fx * pt(x), f * pt(y), A * tz + B, -tz]);
}

async function scene(boite) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('pas de WebGL');
  toile.setAttribute('aria-hidden', 'true');
  const petit = min(innerWidth, innerHeight) < 600, { points, caches, n } = await semer(petit ? 0.6 : 1);
  const P = programme(gl, SOMMETS, FRAGMENTS), S = programme(gl, SOMMETS_CACHE, 'precision mediump float; void main() { gl_FragColor = vec4(0.0); }');
  const tampon = (cible, v) => { const b = gl.createBuffer(); gl.bindBuffer(cible, b); gl.bufferData(cible, v, gl.STATIC_DRAW); return b; };
  const bP = tampon(gl.ARRAY_BUFFER, points), volumes = caches.map((v) => [tampon(gl.ARRAY_BUFFER, v.sommets), tampon(gl.ELEMENT_ARRAY_BUFFER, v.faces), v.faces.length]);
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let L = 1, H = 1, nette = min(devicePixelRatio || 1, petit ? 2 : 1.75), visible = false, id = 0, avant = 0, debut = 0, lentes = 0;
  const vise = [0, 0], pos = [0, 0];
  function tailler() { const b = boite.getBoundingClientRect(); L = max(1, b.width); H = max(1, b.height); toile.width = Math.round(L * nette); toile.height = Math.round(H * nette); }
  function dessiner(t, temps) {
    const b = boite.getBoundingClientRect(), ratio = L / H, colonne = getComputedStyle(boite).position === 'relative';
    const passe = calme ? 0 : max(-1, min(1, (b.top + b.height / 2 - innerHeight / 2) / ((innerHeight + b.height) / 2))); // 1 : la section arrive ; -1 : elle s'en va
    const haut = max(colonne ? 1.9 : 2.1, (colonne ? 2.25 : 2.3) / ratio), f = 2 * REGLAGES.recul / haut;
    const oeil = [0.1 + pos[0] * REGLAGES.souris[0] - passe * REGLAGES.defile[0], 0.12 - pos[1] * REGLAGES.souris[1] + passe * REGLAGES.defile[1], REGLAGES.recul];
    const vue = regard(oeil, [0, 0, -0.3], f, ratio), cx = colonne ? 0 : 0.02, cy = colonne ? 0.16 : 0.03;
    gl.viewport(0, 0, toile.width, toile.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
    gl.useProgram(S.p); gl.uniformMatrix4fv(S.u('vue'), false, vue); gl.uniform2f(S.u('cadrage'), cx, cy);
    for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i);
    const s = S.a('p'); gl.enableVertexAttribArray(s);
    if (t > 0.45) for (const [bS, bF, k] of volumes) { gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bF); gl.vertexAttribPointer(s, 3, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, k, gl.UNSIGNED_SHORT, 0); } // chaque tête cache ce qu'elle a derrière elle
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('vue'), false, vue); gl.uniform2f(P.u('cadrage'), cx, cy); gl.uniform3fv(P.u('oeil'), oeil);
    gl.uniform1f(P.u('t'), t); gl.uniform1f(P.u('temps'), temps); gl.uniform1f(P.u('taille'), f * toile.height / 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, bP);
    for (const [nom, k, o] of [['p', 3, 0], ['n', 3, 12], ['d', 4, 24]]) { const a = P.a(nom); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, TAILLE * 4, o); }
    gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, n);
  }
  function image(m) {
    id = 0;
    const ecart = min(100, m - avant || 16); avant = m;
    if (ecart > 30) { if (++lentes > 20 && nette > 1) { nette = 1; lentes = 0; tailler(); } } else lentes = max(0, lentes - 1); // si la machine peine, moins de pixels
    const k = 1 - exp(-ecart / 260); // l'objectif rejoint la souris avec un peu d'inertie
    for (const i of [0, 1]) pos[i] += (vise[i] - pos[i]) * k;
    dessiner(debut ? min(1.2, (m - debut) / REGLAGES.montee) : 0, m / 1000);
    if (visible) id = requestAnimationFrame(image);
  }
  tailler();
  if (calme) { boite.append(toile); dessiner(1.2, 0); new ResizeObserver(() => { tailler(); dessiner(1.2, 0); }).observe(boite); return toile; }
  boite.append(toile);
  new ResizeObserver(() => { tailler(); if (!id) dessiner(debut ? 1.2 : 0, 0); }).observe(boite);
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; if (visible && !id) { avant = performance.now(); id = requestAnimationFrame(image); } }).observe(boite);
  new IntersectionObserver((v, o) => { if (v.some((x) => x.isIntersecting)) { o.disconnect(); debut = performance.now(); } }, { threshold: 0.25 }).observe(boite);
  const section = boite.closest('section');
  section.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = section.getBoundingClientRect(); vise[0] = (e.clientX - b.left) / b.width * 2 - 1; vise[1] = (e.clientY - b.top) / b.height * 2 - 1; });
  section.addEventListener('pointerleave', () => { vise[0] = vise[1] = 0; });
  return toile;
}

const boite = document.querySelector('.alliance figure');
if (boite) {
  boite.classList.add('vive'); // la scène remplace l'image fixe, gardée en secours
  const secours = () => { boite.classList.remove('vive'); boite.querySelector('canvas')?.remove(); };
  new IntersectionObserver((v, o) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    scene(boite).then((toile) => toile.addEventListener('webglcontextlost', secours), (err) => { console.warn('Scène de l’équipe indisponible', err); secours(); });
  }, { rootMargin: '1200px 0px' }).observe(boite);
}
