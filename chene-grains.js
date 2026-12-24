/* Version en grains (la matière de assets/nuit.webp) : une masse d'encre donne le volume, des grains clairs s'y posent selon la lumière.
   Le chêne de la colline, planté au milieu de la prairie du pied de page. Même arbre que dans le haut de l'accueil :
   ses branches, ses feuilles et la lumière que chacune reçoit sont calculées d'avance dans assets/chene-pied.bin. */
export const CHENE = {
  haut: 0.045, pied: 0.83, largeur: 0.92,    // dans la place libre au-dessus du texte : où arrive la cime, où est planté le pied ; part de la largeur
  recule: 0.50,                              // l'arbre s'incline un peu vers le fond : vu d'en haut, on distingue encore le tronc
  ombre: [-0.42, 0.50, 0.76], opacite: 0.72, // d'où vient l'ombre portée, et sa force
  feuilles: 24000, vent: 1,
  grains: [6, 2, 4], ecorce: 26000,             // grains par feuille (ordinateur, téléphone, tablette), et sur le fût
};
const HAUSSE = 2.2, COL = 0.85 + HAUSSE, TAU = Math.PI * 2, C = CHENE;
const borne = (x) => Math.min(1, Math.max(0, x)), doux = (x) => { x = borne(x); return x * x * (3 - 2 * x); };

// --- Le fût et ses racines : mêmes formules que le grand chêne
const fil = (y) => { const k = borne(y / 1.2); return [k * (0.05 * y + 0.10 * Math.sin(y * 1.9)), k * 0.09 * Math.sin(y * 1.5 + 0.8)]; };
const axe = (y) => { if (y >= COL) return fil(y - HAUSSE); const t = borne(y / COL), [x, z] = fil(0.85), c = Math.sin(t * Math.PI); return [x * t * t + 0.24 * c * Math.sin(t * 4.4 + 0.3), z * t * t - 0.12 * c]; };
const rayon = (y) => { const t = borne(y / (0.98 + HAUSSE)); return (0.335 + 0.24 * Math.pow(1 - t, 2.6) + 0.055 * doux((t - 0.72) / 0.28)) * (1 - 0.62 * doux((y - COL) / 1.3)); };
function fut() {
  const A = 72, R = 64, pts = [], idx = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const y = -0.35 + (COL + 1.55) * Math.pow(j / R, 1.25), a = i / A * TAU, tors = a + y * 0.16, [x, z] = axe(Math.max(0, y));
    const cotes = 0.12 * Math.sin(3 * tors + 0.8) + 0.07 * Math.sin(5 * tors + 2) + 0.045 * Math.sin(11 * tors + Math.sin(y * 2)) + 0.028 * Math.sin(23 * tors + 2 * Math.sin(y * 3.1));
    const racine = Math.pow(borne(1 - (y + 0.35) / 1.5), 3.4) * (0.20 + 1.30 * Math.pow(0.5 + 0.5 * Math.sin(6 * a + 1 + 0.8 * Math.sin(2 * a)), 2.2)); // l'empattement se partage en racines
    const r = rayon(Math.max(0, y)) * (1 + cotes) + racine;
    pts.push(Math.cos(a) * r + x, y, Math.sin(a) * r + z);
  }
  const n = new Float32Array(pts.length), L = A + 1;
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) {
    const a = j * L + i, b = a + 1, c = a + L, d = c + 1; idx.push(a, c, b, b, c, d);
    const [u, v] = [[0, 1, 2].map((k) => pts[c * 3 + k] - pts[a * 3 + k]), [0, 1, 2].map((k) => pts[b * 3 + k] - pts[a * 3 + k])], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const q of [a, b, c, d]) for (let k = 0; k < 3; k++) n[q * 3 + k] += m[k];
  }
  for (let j = 0; j <= R; j++) for (let k = 0; k < 3; k++) { const a = j * L * 3 + k, b = a + A * 3; n[a] = n[b] = n[a] + n[b]; }
  const s = new Float32Array(pts.length * 2);
  for (let i = 0; i < pts.length / 3; i++) for (let k = 0; k < 3; k++) { s[i * 6 + k] = pts[i * 3 + k]; s[i * 6 + 3 + k] = n[i * 3 + k]; }
  return { s, idx: new Uint16Array(idx) };
}

// --- Du repère de l'arbre (x à droite, y en haut, z vers nous) à celui de la prairie (y au loin, z en haut)
// Un grain : il paraît ou non selon la lumière qu'il reçoit, et garde sa place dans la scène. `elan` : le défilement en fait filer quelques-uns vers le haut ou le bas.
export const GRAIN = `
uniform float grain, elan;
float tirer(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void semer(vec4 P, float part, vec3 h, float gros) {
  P.y += elan * pow(h.z, 7.0) * 0.27 * P.w;
  gl_Position = h.x < part ? P : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = grain * gros * mix(0.78, 1.30, h.y * h.y); clair = mix(0.42, 0.97, h.y);
}`;
export const POINT = `#version 300 es
precision highp float; in float clair; out vec4 o;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = 1.0 - smoothstep(0.62, 1.0, d); if (a < 0.02) discard; o = vec4(vec3(clair), a); }`;
export const ENCRE = `#version 300 es
precision highp float; out vec4 o; void main() { o = vec4(vec3(0.082), 1.0); }`;
const COMMUN = `#version 300 es
precision highp float;
uniform mat4 vp; uniform vec3 ou, L; uniform float ech, recule, t, vent;
vec3 pencher(vec3 v) { float c = cos(recule), s = sin(recule); vec2 F = mix(vec2(-1.0, 0.0), vec2(-c, s), smoothstep(0.2, 2.6, v.y)); return vec3(v.x, v.y * s + v.z * F.x, v.y * c + v.z * F.y); } // le pied reste à plat sur le sol
vec3 tourner(vec3 v) { float c = cos(recule), s = sin(recule); return vec3(v.x, v.y * s - v.z * c, v.y * c + v.z * s); }
vec3 bouger(vec3 p) { // un souffle traverse la couronne ; le pied ne bouge pas
  float h = max(0.0, p.y - 2.4), w = sin(t * 0.9 - p.x * 0.55 + p.z * 0.3) * 0.6 + sin(t * 1.7 - p.x * 0.9 + p.y * 0.4) * 0.4;
  return p + vec3(w * h * 0.010, -abs(w) * h * 0.002, w * h * 0.004) * vent;
}
vec3 placer(vec3 p) { return ou + ech * pencher(p); }
`;
const FEUILLES = COMMUN + `
layout(location = 0) in vec3 pied; layout(location = 1) in vec3 tige; layout(location = 2) in vec3 face; layout(location = 3) in vec4 r; // r : taille, ton, soleil, ciel
uniform vec3 oeil; uniform float grosse, tour; out float clair;
const vec2 B[12] = vec2[12](vec2(0.02, -0.12), vec2(0.03, 0.05), vec2(0.09, 0.13), vec2(0.055, 0.19), vec2(0.175, 0.30), vec2(0.085, 0.35), vec2(0.25, 0.49), vec2(0.11, 0.53), vec2(0.29, 0.69), vec2(0.13, 0.73), vec2(0.22, 0.87), vec2(0.0, 1.0));
void main() {
  vec2 b = B[gl_VertexID / 2]; float cote = float(gl_VertexID % 2) * 2.0 - 1.0;
  vec3 p = pied * 20.0 - 8.0, Y = normalize(tige), Z = normalize(face), X = normalize(cross(Y, Z));
  if (tour > 0.5) { p += (X * (r.y - 0.5) * 1.6 - Y * 0.7 + Z * (r.z - 0.5)) * 0.16; Y = normalize(Y * (r.x - 0.7) + X * (r.y > 0.4 ? 1.0 : -1.0)); Z = normalize(Z + 0.35 * X); X = normalize(cross(Y, Z)); Z = cross(X, Y); } // la feuille voisine, sur le même rameau
  float a = vent * (sin(t * 3.1 + p.x * 2.1 + p.y * 3.0 + r.y * 9.0) * 0.16 + sin(t * 5.3 + p.z * 4.0 + r.x * 20.0) * 0.07); // chaque feuille frémit autour de sa tige
  Y = normalize(Y + Z * a); Z = normalize(cross(X, Y));
  float s = r.x * 0.5 * grosse; vec3 creux = Z * (-b.x * 0.5 - 0.24 * b.y * b.y);
  p = bouger(p) + s * (X * b.x * cote + Y * b.y + creux);
  vec3 n = tourner(normalize(Z + X * cote * 0.45)), P = placer(p), V = normalize(oeil - P);
  float dessus = dot(n, V) < 0.0 ? -1.0 : 1.0, face1 = dot(n, L) * dessus;
  float jour = max(0.0, face1) + 0.45 * max(0.0, -face1);                       // la feuille laisse passer un peu de lumière
  float eclat = pow(max(0.0, dot(normalize(L + V), n * dessus)), 14.0);
  clair = 0.010 + 0.12 * r.w * r.w * (0.75 + 0.5 * n.z * dessus) + r.z * (1.12 * jour + 0.42 * eclat) * (0.62 + 0.55 * r.y);
  clair *= mix(0.72, 1.10, b.y);
  gl_Position = vp * vec4(P, 1.0);
}`;
const GR_FEUILLES = COMMUN + `
layout(location = 0) in vec3 pied; layout(location = 1) in vec3 tige; layout(location = 2) in vec3 face; layout(location = 3) in vec4 r; // r : taille, ton, soleil, ciel
uniform vec3 oeil; uniform float grosse, tour; out float clair;` + GRAIN + `
const vec2 B[12] = vec2[12](vec2(0.02, -0.12), vec2(0.03, 0.05), vec2(0.09, 0.13), vec2(0.055, 0.19), vec2(0.175, 0.30), vec2(0.085, 0.35), vec2(0.25, 0.49), vec2(0.11, 0.53), vec2(0.29, 0.69), vec2(0.13, 0.73), vec2(0.22, 0.87), vec2(0.0, 1.0));
void main() {
  float id = float(gl_VertexID) + tour * 32.0, qui = float(gl_InstanceID % 8192), h1 = tirer(vec2(qui, id)), h2 = tirer(vec2(id + 7.0, qui + 3.0));
  int k = int(h1 * 10.0); vec2 b = mix(B[k], B[k + 1], fract(h1 * 10.0)); float cote = h2 * 2.0 - 1.0;
  vec3 p = pied * 20.0 - 8.0, Y = normalize(tige), Z = normalize(face), X = normalize(cross(Y, Z));
  if (tour > 0.5) { p += (X * (r.y - 0.5) * 1.6 - Y * 0.7 + Z * (r.z - 0.5)) * 0.16; Y = normalize(Y * (r.x - 0.7) + X * (r.y > 0.4 ? 1.0 : -1.0)); Z = normalize(Z + 0.35 * X); X = normalize(cross(Y, Z)); Z = cross(X, Y); } // la feuille voisine, sur le même rameau
  float a = vent * (sin(t * 3.1 + p.x * 2.1 + p.y * 3.0 + r.y * 9.0) * 0.16 + sin(t * 5.3 + p.z * 4.0 + r.x * 20.0) * 0.07); // chaque feuille frémit autour de sa tige
  Y = normalize(Y + Z * a); Z = normalize(cross(X, Y));
  float s = r.x * 0.5 * grosse; vec3 creux = Z * (-b.x * 0.5 - 0.24 * b.y * b.y);
  p = bouger(p) + s * (X * b.x * cote + Y * b.y + creux);
  vec3 n = tourner(normalize(Z + X * cote * 0.45)), P = placer(p), V = normalize(oeil - P);
  float dessus = dot(n, V) < 0.0 ? -1.0 : 1.0, face1 = dot(n, L) * dessus;
  float jour = max(0.0, face1) + 0.45 * max(0.0, -face1);                       // la feuille laisse passer un peu de lumière
  float eclat = pow(max(0.0, dot(normalize(L + V), n * dessus)), 14.0);
  clair = 0.010 + 0.12 * r.w * r.w * (0.75 + 0.5 * n.z * dessus) + r.z * (1.12 * jour + 0.42 * eclat) * (0.62 + 0.55 * r.y);
  clair *= mix(0.72, 1.10, b.y);
  float v = clair * 2.5; semer(vp * vec4(P + V * 0.035, 1.0), 0.24 + 0.74 * v / (0.30 + v), vec3(tirer(vec2(qui + 11.0, id + 5.0)), tirer(vec2(id * 3.0, qui + 1.0)), tirer(vec2(qui, id + 91.0))), 1.0);
}`;
const BRANCHES = COMMUN + `
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in vec2 ray; layout(location = 3) in vec2 l;
uniform vec3 oeil; uniform float fin; out vec3 N, W; out vec2 lum; out float bord;
void main() {
  float k = float(gl_VertexID / 2), cote = float(gl_VertexID % 2) * 2.0 - 1.0;
  vec3 A = placer(bouger(a * 20.0 - 8.0)), Bb = placer(bouger(b * 20.0 - 8.0)), T = normalize(Bb - A);
  float r = max(mix(ray.x, ray.y, k) * ech, fin); vec3 p = mix(A - T * r * 0.35, Bb + T * r * 0.35, k), V = normalize(oeil - p), S = normalize(cross(T, V));
  bord = cote; N = S; W = normalize(cross(S, T)); lum = l;
  gl_Position = vp * vec4(p + S * cote * r, 1.0);
}`;
const TRONC = COMMUN + `
layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; uniform highp sampler2D relief; uniform vec2 coin, taille; out vec3 N, Q;
void main() { N = tourner(normalize(n)); Q = p; vec3 P = placer(p);
  P.z += (texture(relief, (P.xy - coin) / taille).w - ou.z) * (1.0 - smoothstep(0.1, 1.9, p.y)); // les racines épousent le terrain
  gl_Position = vp * vec4(P, 1.0); }`;
const GR_BRANCHES = COMMUN + `
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in vec2 ray; layout(location = 3) in vec2 l;
uniform vec3 oeil; uniform float fin; out float clair;` + GRAIN + `
void main() {
  float id = float(gl_VertexID), qui = float(gl_InstanceID % 8192), k = tirer(vec2(qui, id)), cote = tirer(vec2(id + 7.0, qui + 3.0)) * 2.0 - 1.0;
  vec3 A = placer(bouger(a * 20.0 - 8.0)), Bb = placer(bouger(b * 20.0 - 8.0)), T = normalize(Bb - A);
  float r = mix(ray.x, ray.y, k) * ech; vec3 p = mix(A, Bb, k), V = normalize(oeil - p), S = normalize(cross(T, V)), W = normalize(cross(S, T));
  vec3 n = S * cote + W * sqrt(max(0.0, 1.0 - cote * cote)); float v = 0.30 + 0.35 * l.y + 0.8 * l.x * max(0.0, dot(n, L));
  semer(vp * vec4(p + S * cote * r + V * (r + 0.03), 1.0), v * clamp(r / fin * 0.35, 0.15, 1.0), vec3(tirer(vec2(qui + 11.0, id + 5.0)), tirer(vec2(id * 3.0, qui + 1.0)), 0.0), 0.9);
}`;
const GR_TRONC = COMMUN + `
layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; uniform highp sampler2D relief; uniform vec2 coin, taille; uniform vec3 oeil; out float clair;` + GRAIN + `
float br(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(tirer(i), tirer(i + vec2(1, 0)), f.x), mix(tirer(i + vec2(0, 1)), tirer(i + 1.0), f.x), f.y); }
void main() {
  vec3 N = tourner(normalize(n)), P = placer(p), V = normalize(oeil - P);
  P.z += (texture(relief, (P.xy - coin) / taille).w - ou.z) * (1.0 - smoothstep(0.1, 1.9, p.y));
  float a = atan(p.z, p.x) + p.y * 0.16, fente = smoothstep(0.30, 0.60, br(vec2(a * 11.0 + 80.0, p.y * 2.4 + 9.0)) * 0.45 + br(vec2(a * 27.0 + 200.0, p.y * 6.0 + 9.0)) * 0.55); // l'écorce, fendue en long
  float jour = max(0.0, dot(N, normalize(L + vec3(-0.5, -0.9, -0.1))));
  float v = (0.66 + 0.9 * jour) * mix(0.42, 1.0, fente) * smoothstep(-0.05, 0.4, p.y), id = float(gl_VertexID % 65536), vague = float(gl_VertexID / 65536);
  semer(vp * vec4(P + V * 0.03, 1.0), dot(N, V) < 0.0 ? 0.0 : min(0.94, v), vec3(tirer(vec2(id, 3.0 + vague)), tirer(vec2(5.0, id)), 0.0), 1.0);
}`;
const OMBRE = COMMUN + `
layout(location = 0) in vec3 pied; layout(location = 3) in vec4 r; uniform vec4 cadre; uniform vec3 U, S;
void main() { vec2 c = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2)) * 2.0 - 1.0; vec3 P = ech * pencher(pied * 20.0 - 8.0);
  gl_Position = vec4((vec2(dot(P, S), dot(P, U)) + c * r.x * 0.5 * ech * 0.62 - cadre.xy) / cadre.zw, 0.0, 1.0); }`;
const OMBRE_T = COMMUN + `
layout(location = 0) in vec3 p; uniform vec4 cadre; uniform vec3 U, S;
void main() { vec3 P = ech * pencher(p); gl_Position = vec4((vec2(dot(P, S), dot(P, U)) - cadre.xy) / cadre.zw, 0.0, 1.0); }`;
const FO = `#version 300 es
precision highp float; uniform float dense; out vec4 o; void main() { o = vec4(dense); }`; // chaque feuille n'arrête qu'une part du jour : l'ombre s'éclaircit vers les bords

const norme = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, prod = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export async function planter(gl, faire, relever, Lum, tactile) {
  const rep = await fetch(new URL('assets/chene-pied.bin', import.meta.url)); if (!rep.ok) throw new Error('chêne introuvable');
  const mem = await rep.arrayBuffer(), tete = new DataView(mem), nf = tete.getUint32(0, true), ns = tete.getUint32(4, true);
  const souffler = () => new Promise(requestAnimationFrame), P = { feuilles: [FEUILLES, ENCRE], branches: [BRANCHES, ENCRE], tronc: [TRONC, ENCRE], gf: [GR_FEUILLES, POINT], gb: [GR_BRANCHES, POINT], gt: [GR_TRONC, POINT], ombre: [OMBRE, FO], ombreT: [OMBRE_T, FO] };
  for (const n in P) { P[n] = faire(...P[n]); await souffler(); } // un programme par image : rien ne saccade pendant qu'on arrive
  for (const n in P) P[n] = await relever(P[n]);
  const tampon = (type, d) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, d, gl.STATIC_DRAW); return b; };
  const lire = (i, n, type, norm, pas, ou, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, pas, ou); gl.vertexAttribDivisor(i, div); };
  const vf = gl.createVertexArray(); gl.bindVertexArray(vf); tampon(gl.ARRAY_BUFFER, new Uint8Array(mem, 8, nf * 16));
  lire(0, 3, gl.UNSIGNED_SHORT, true, 16, 0, 1); lire(1, 3, gl.BYTE, true, 16, 6, 1); lire(2, 3, gl.BYTE, true, 16, 9, 1); lire(3, 4, gl.UNSIGNED_BYTE, true, 16, 12, 1);
  const vb = gl.createVertexArray(); gl.bindVertexArray(vb); tampon(gl.ARRAY_BUFFER, new Uint8Array(mem, 8 + nf * 16, ns * 20));
  lire(0, 3, gl.UNSIGNED_SHORT, true, 20, 0, 1); lire(1, 3, gl.UNSIGNED_SHORT, true, 20, 6, 1); lire(2, 2, gl.UNSIGNED_SHORT, true, 20, 12, 1); lire(3, 2, gl.UNSIGNED_BYTE, true, 20, 16, 1);
  await souffler();
  const f = fut(), vt = gl.createVertexArray(); gl.bindVertexArray(vt); tampon(gl.ARRAY_BUFFER, f.s); lire(0, 3, gl.FLOAT, false, 24, 0, 0); lire(1, 3, gl.FLOAT, false, 24, 12, 0); tampon(gl.ELEMENT_ARRAY_BUFFER, f.idx);
  await souffler();
  const ne = tactile ? Math.round(C.ecorce / 3) : C.ecorce, pe = new Float32Array(ne * 6), nt = f.idx.length / 3, aires = new Float32Array(nt); // des grains tirés au sort sur l'écorce, autant par surface
  for (let i = 0, s = 0; i < nt; i++) { const [a, b, c] = [0, 1, 2].map((k) => f.idx[i * 3 + k] * 6), u = [0, 1, 2].map((k) => f.s[b + k] - f.s[a + k]), v = [0, 1, 2].map((k) => f.s[c + k] - f.s[a + k]); aires[i] = s += Math.hypot(...prod(u, v)); }
  for (let i = 0; i < ne; i++) {
    if (i % 15000 === 14999) await souffler();
    const but = Math.random() * aires[nt - 1]; let lo = 0, hi = nt - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (aires[m] < but) lo = m + 1; else hi = m; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [a, b, c] = [0, 1, 2].map((k) => f.idx[lo * 3 + k] * 6); for (let k = 0; k < 6; k++) pe[i * 6 + k] = f.s[a + k] * (1 - u - v) + f.s[b + k] * u + f.s[c + k] * v;
  }
  const ve = gl.createVertexArray(); gl.bindVertexArray(ve); tampon(gl.ARRAY_BUFFER, pe); lire(0, 3, gl.FLOAT, false, 24, 0, 0); lire(1, 3, gl.FLOAT, false, 24, 12, 0);
  gl.bindVertexArray(null);

  // L'ombre portée : la silhouette vue depuis la lumière, dessinée une fois ; les brins la lisent, adoucie.
  const D = norme(C.ombre), S = norme(prod(D, [0, 0, 1])), U = prod(S, D), T = 512, tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, T, T);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const n = Math.min(nf, tactile ? 12000 : C.feuilles), grosse = Math.min(1.1, 0.78 * Math.sqrt(24000 / n)); // moins de feuilles, mais un peu plus grandes
  const etat = { ou: [0, 0, 0], ech: 0.5, tex, S, U, cadre: [0, 0, 1, 1] };

  const communs = (u, vp, t, vent) => { gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform3f(u.ou, ...etat.ou); gl.uniform1f(u.ech, etat.ech); gl.uniform1f(u.recule, C.recule); gl.uniform1f(u.t, t); gl.uniform1f(u.vent, vent); gl.uniform3f(u.L, ...Lum); };
  etat.placer = (ou, ech) => {
    etat.ou = ou; etat.ech = ech; etat.cadre = [0, 3.6 * ech, 9.6 * ech, 9.6 * ech];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, T, T); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [p, vao, dessiner] of [[P.ombre, vf, () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)], [P.ombreT, vt, () => gl.drawElements(gl.TRIANGLES, f.idx.length, gl.UNSIGNED_SHORT, 0)]]) {
      gl.useProgram(p.p); gl.uniform1f(p.u.dense, vao === vf ? Math.min(0.3, 0.13 * 24000 / n) : 1); gl.uniform1f(p.u.ech, ech); gl.uniform1f(p.u.recule, C.recule); gl.uniform4f(p.u.cadre, ...etat.cadre); gl.uniform3f(p.u.U, ...U); gl.uniform3f(p.u.S, ...S);
      gl.bindVertexArray(vao); dessiner();
    }
    gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const sol = (u, v) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, v.relief); gl.uniform2f(u.coin, ...v.coin); gl.uniform2f(u.taille, ...v.taille); };
  etat.masse = (v) => { // l'encre : elle cache ce qui est derrière
    gl.useProgram(P.tronc.p); communs(P.tronc.u, v.vp, v.t, v.vent); sol(P.tronc.u, v); gl.bindVertexArray(vt); gl.drawElements(gl.TRIANGLES, f.idx.length, gl.UNSIGNED_SHORT, 0);
    gl.useProgram(P.branches.p); communs(P.branches.u, v.vp, v.t, v.vent); gl.uniform3f(P.branches.u.oeil, ...v.oeil); gl.uniform1f(P.branches.u.fin, 0); gl.bindVertexArray(vb); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ns);
    gl.useProgram(P.feuilles.p); communs(P.feuilles.u, v.vp, v.t, v.vent); gl.uniform3f(P.feuilles.u.oeil, ...v.oeil); gl.uniform1f(P.feuilles.u.grosse, grosse); gl.bindVertexArray(vf);
    for (const k of [0, 1]) { gl.uniform1f(P.feuilles.u.tour, k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 24, n); }
  };
  etat.grains = (v, part) => {
    const poser = (p) => { gl.useProgram(p.p); communs(p.u, v.vp, v.t, v.vent); gl.uniform3f(p.u.oeil, ...v.oeil); gl.uniform1f(p.u.grain, v.grain); gl.uniform1f(p.u.elan, v.elan); };
    poser(P.gt); sol(P.gt.u, v); gl.bindVertexArray(ve); gl.drawArrays(gl.POINTS, 0, ne);
    poser(P.gb); gl.uniform1f(P.gb.u.fin, v.pixel); gl.bindVertexArray(vb); gl.drawArraysInstanced(gl.POINTS, 0, 12, ns);
    poser(P.gf); gl.uniform1f(P.gf.u.grosse, grosse); gl.bindVertexArray(vf);
    for (const k of [0, 1]) { gl.uniform1f(P.gf.u.tour, k); gl.drawArraysInstanced(gl.POINTS, 0, Math.round(C.grains[tactile ? (innerWidth > 700 ? 2 : 1) : 0] * (0.5 + 0.5 * part)), n); }
  };
  return etat;
}
