/* La branche de chêne qui traverse la vitrine, semée de points. L'unité est la hauteur d'un petit rameau ; x va à droite, y en haut, z vers le lecteur. */
const { min, max, abs, exp, hypot, sin, cos, sqrt, floor, round, PI } = Math, T = 2 * PI;
export const borne = (x, a = 0, b = 1) => min(b, max(a, x));
export function hasard(graine) { return () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const coin = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147443144); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
function bruit(x, y, z) { // de -1 à 1
  const i = floor(x), j = floor(y), k = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(coin(i, j, k), coin(i + 1, j, k), u), m(coin(i, j + 1, k), coin(i + 1, j + 1, k), u), v), m(m(coin(i, j, k + 1), coin(i + 1, j, k + 1), u), m(coin(i, j + 1, k + 1), coin(i + 1, j + 1, k + 1), u), v), w);
}
const unite = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const respirer = () => new Promise((r) => setTimeout(r));
async function repeter(n, faire) { let t = performance.now(); for (let i = 0; i < n; i++) { faire(i); if (!(i & 511) && performance.now() - t > 8) { await respirer(); t = performance.now(); } } }
function surface(f, u, v, e = 0.004) { // un point d'une surface paramétrée et sa normale
  const p = f(u, v), a = f(u + e, v), b = f(u, v + e);
  return [p, unite(croix([a[0] - p[0], a[1] - p[1], a[2] - p[2]], [b[0] - p[0], b[1] - p[1], b[2] - p[2]]))];
}

/* La feuille de chêne, relevée depuis son image et pliée le long de sa nervure */
async function feuille(combien, poser, img) {
  const alea = hasard(11), L = 336, H = round(L * img.naturalHeight / img.naturalWidth), N = L * H;
  const c = Object.assign(document.createElement('canvas'), { width: L, height: H }).getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0, L, H);
  const px = c.getImageData(0, 0, L, H).data, clair = new Float32Array(N), plein = new Uint8Array(N), bord = new Float32Array(N), z = new Float32Array(N);
  for (let i = 0; i < N; i++) { plein[i] = px[i * 4 + 3] > 150 ? 1 : 0; clair[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.6 + px[i * 4 + 2] * 0.1) / 255; bord[i] = plein[i] ? 1e3 : 0; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < L - 1; x++) { const i = y * L + x; bord[i] = min(bord[i], bord[i - 1] + 1, bord[i - L] + 1, bord[i - L - 1] + 1.41, bord[i - L + 1] + 1.41); }
  for (let y = H - 2; y > 0; y--) for (let x = L - 2; x > 0; x--) { const i = y * L + x; bord[i] = min(bord[i], bord[i + 1] + 1, bord[i + L] + 1, bord[i + L + 1] + 1.41, bord[i + L - 1] + 1.41); }
  const flou = (s, r) => { let a = s; for (const [pas, n, m] of [[1, L, H], [L, H, L]]) { const b = new Float32Array(N), saut = pas === 1 ? L : 1; for (let k = 0; k < m; k++) { let t = 0, q = 0; for (let j = -r; j < n + r; j++) { const e = j + r, o = j - r - 1; if (e < n) { const i = k * saut + e * pas; if (plein[i]) { t += a[i]; q++; } } if (o >= 0 && o < n) { const i = k * saut + o * pas; if (plein[i]) { t -= a[i]; q--; } } if (j >= 0 && j < n) b[k * saut + j * pas] = q ? t / q : 0; } } a = b; } return a; };
  const moyen = flou(clair, 7), trait = new Float32Array(N); // les nervures : ce qui se détache de la clarté autour
  for (let i = 0; i < N; i++) trait[i] = plein[i] && bord[i] > 3 ? clair[i] - moyen[i] : 0;
  const A = [0.175, 0.905], B = [0.705, 0.10], dx = B[0] - A[0], dy = (B[1] - A[1]) * H / L, l = hypot(dx, dy);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, ux = x / L - A[0], uy = (y / H - A[1]) * H / L, u = (ux * dx + uy * dy) / l / l, s = (ux * dy - uy * dx) / l;
    z[i] = 0.42 * abs(s) ** 1.35 - 0.26 * (u - 0.45) ** 2 + 0.030 * sin(u * 15 + s * 9) * min(1, abs(s) * 6) + 0.045 * exp(-bord[i] / 9) + trait[i] * 0.05;
  }
  const lisse = flou(z, 1), cumul = new Float32Array(N); let total = 0;
  for (let i = 0; i < N; i++) cumul[i] = total += plein[i] ? 0.62 + min(2.2, abs(trait[i]) * 26) + 1.5 * exp(-bord[i] / 2.2) : 0;
  await repeter(combien, () => {
    const v = alea() * total; let g = 0, d = N - 1; while (g < d) { const m = (g + d) >> 1; if (cumul[m] < v) g = m + 1; else d = m; }
    const X = g % L, Y = (g / L) | 0, a = plein[g - 1] && plein[g + 1] ? (lisse[g + 1] - lisse[g - 1]) * L / 2 : 0, b = plein[g - L] && plein[g + L] ? -(lisse[g + L] - lisse[g - L]) * L / 2 : 0;
    poser((X + alea()) / L - 0.5, (0.5 - (Y + alea()) / H) * H / L, z[g], ...unite([-a, -b, 1]), doux(0.38, 0.97, clair[g]));
  });
}

/* Le gland : une noix lisse et sa cupule en écailles, l'attache en haut. Rend le point, sa normale et sa clarté */
const noix = (a, v) => { const y = 0.10 - 0.56 * v, r = 0.232 * max(0, 1 - v ** 2.7) ** 0.52 * (1 + 0.05 * sin(v * 3)) + 0.018 * (1 - doux(0.94, 1, v)) * doux(0.9, 0.97, v); return [r * cos(a), y - 0.045 * doux(0.955, 1, v), r * sin(a)]; };
  const RANGS = 9, TOUR = 22, ecaille = (a, v) => { const j = v * RANGS, k = floor(j), u = a / T * TOUR + (k % 2) * 0.5, x = u - floor(u) - 0.5, y = j - k; return [borne(1 - 2 * abs(x) - 0.55 * abs(y - 0.45)), y]; };
  const cupule = (a, v) => { const [e, y] = ecaille(a, v), t = v ** 0.92 * PI / 2, r = 0.278 * cos(t) ** 0.62 + 0.026 * e * (1.25 - y) * (1 - v * 0.6); return [r * cos(a), 0.055 + 0.235 * sin(t) + 0.004 * e, r * sin(a)]; };
function gland(alea) {
  const d = alea(), a = alea() * T; let f, v, c;
  if (d < 0.52) { f = noix; do v = alea(); while (alea() > max(0.12, (1 - v ** 2.7) ** 0.52)); c = 0.94 - 0.24 * abs(bruit(cos(a) * 9, v * 1.1, sin(a) * 9)) - 0.10 * abs(bruit(cos(a) * 26, v * 1.6, sin(a) * 26)) - 0.60 * exp(-(((v - 0.085) / 0.045) ** 2)) - 0.45 * doux(0.95, 1, v); } // l'ombre sous la cupule, la pointe
  else { f = cupule; do v = alea(); while (alea() > max(0.15, cos(v * PI / 2) ** 0.62)); const [e, y] = ecaille(a, v); c = -0.06 + 0.62 * e * (1.1 - 0.5 * y) + 0.08 * bruit(a * 20, v * 30, 2); }
  const [p, n] = surface(f, a, min(v, 0.992), 0.004), s = p[0] * n[0] + p[2] * n[2] + (f === cupule ? n[1] * 0.1 : (p[1] + 0.1) * n[1]) < 0 ? -1 : 1;
  return [p, n.map((x) => x * s), borne(c), f === noix];
}

/* La branche : elle entre par la gauche, avance en zigzag et sort à droite. À chaque nœud un rameau, une feuille ou un bourgeon.
   large : la largeur du cadre ; chemin(v) : la hauteur de la branche, de 0 à 1 ; derriere : elle passe derrière le titre, donc sans feuille à cet endroit. Chaque point sait d'où il pousse et quand */
export async function rameau(combien, poser, img, large, chemin, derriere) {
  const alea = hasard(41), LOT = 26000, lot = new Float32Array(LOT * 7), bois = [], feuilles = [], glands = []; let k = 0, total = 0, aire = 0;
  const k0 = img.naturalHeight / img.naturalWidth, A = [0.185 - 0.5, (0.5 - 0.895) * k0], B = [0.725 - 0.5, (0.5 - 0.055) * k0], l = hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l;
  await feuille(LOT, (x, y, z, a, b, c, clair) => { // le relevé, remis dans l'axe de sa nervure : u en long, s en travers
    const X = x - A[0], Y = y - A[1]; lot.set([(X * ux + Y * uy) / l, (Y * ux - X * uy) / l, z / l, a * ux + b * uy, b * ux - a * uy, c, clair], k); k += 7;
  }, img);
  const debut = -large / 2 - 0.16, bout = large / 2 + 0.16, quand = (d) => 0.80 * borne(d / (bout - debut)); // le moment où le bois arrive là ; toute la pousse va de 0 à 1
  const segment = (p, q, r, s, g, t, t2 = t) => bois.push([p, q, r, s, total += hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * (max(r, 0.007) + 0.004), g, t, t2]);
  // Une feuille sur deux est abîmée : un bord mangé, un trou, un bout manquant [u, travers, rayon]
  const morsures = () => { const m = []; if (alea() < 0.5) return m; for (let k = 1 + floor(alea() * 3); k > 0; k--) { const c = alea() < 0.5 ? -1 : 1; m.push(alea() < 0.25 ? [0.98, 0.10 * c, 0.10 + 0.08 * alea()] : alea() < 0.35 ? [0.35 + 0.4 * alea(), 0.10 * c, 0.025 + 0.02 * alea()] : [0.30 + 0.55 * alea(), (0.24 + 0.08 * alea()) * c, 0.06 + 0.07 * alea()]); } return m; };
  const poserFeuille = (p, cap, long, dz, tour, pli, ne) => { // un pétiole court, puis le limbe
    const e = [cos(cap) * sqrt(1 - dz * dz), sin(cap) * sqrt(1 - dz * dz), dz], t = 0.10 * long + 0.012, q = [p[0] + e[0] * t, p[1] + e[1] * t, p[2] + e[2] * t + 0.008];
    segment(p, q, 0.0060, 0.0042, alea() * 90, ne, ne + 0.02);
    const y = unite(croix([0, 0, 1], e)), z = croix(e, y), c = cos(tour), s = sin(tour);
    feuilles.push({ q, e, y: y.map((v, i) => v * c + z[i] * s), z: z.map((v, i) => v * c - y[i] * s), long, pli, large: 0.56 + 0.34 * alea(), biais: 0.34 * (alea() - 0.5), mange: morsures(), onde: alea() * 9, clair: 1.06 + 0.16 * alea(), ne: ne + 0.015, aire: aire += long * long });
  };
  const bourgeon = (p, cap, r, ne) => { const q = [p[0] + cos(cap) * r * 2, p[1] + sin(cap) * r * 2, p[2] + 0.004]; segment(p, q, r * 0.8, r, 7, ne); segment(q, [q[0] + cos(cap) * r * 2.2, q[1] + sin(cap) * r * 2.2, q[2]], r, r * 0.15, 8, ne, ne + 0.02); };
  const bouquet = (p, cap, n, long, ne) => { // au bout d'un rameau, les feuilles se serrent en étoile
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; poserFeuille([p[0], p[1], p[2] + 0.012 * (i % 2)], cap + u * 1.0 + 0.55 * (alea() - 0.5), long * (0.68 + 0.55 * alea()), 0.06 + 0.30 * (alea() - 0.4), 0.30 * u + 0.9 * (alea() - 0.5), 0.2 + 0.9 * alea(), ne + 0.010 * i); }
    for (const a of [-0.5, 0.1, 0.6]) bourgeon(p, cap + a, 0.0085, ne);
  };
  // Un trait de bois qui hésite : le cap dérive à chaque pas. Rend l'arrivée et le cap
  const trait = (p, cap, long, r, r1, d, gr, tordu = 0.5) => {
    const n = max(3, round(long / 0.03)); let q = p, a = cap;
    for (let j = 1; j <= n; j++) { a += tordu * bruit(gr * 3.7 + j * 0.8, gr, 7) * 0.55; const w = long / n, s = [q[0] + cos(a) * w, q[1] + sin(a) * w, q[2] + 0.010 * bruit(j * 0.6, gr, 5)], e = (v) => (r + (r1 - r) * v) * (1 + 0.16 * bruit(v * 5, gr * 2.1, 1)); segment(q, s, e((j - 1) / n), e(j / n), gr + j * 0.1, quand(d + w * (j - 1)), quand(d + w * j)); q = s; }
    return [q, a];
  };
  const seule = (p, cap, long, ne) => poserFeuille(p, cap, long, 0.05 + 0.36 * (alea() - 0.4), 1.3 * (alea() - 0.5), 0.2 + 1.0 * alea(), ne);
  const rameauCourt = (p, cap, r, long, nb, d, gr) => { const [q, a] = trait(p, cap, long, r, r * 0.72, d, gr); bouquet(q, a, nb, 0.27, quand(d + long)); };
  const rameauLong = (p, cap, r, long, d, gr) => {
    const [q, a] = trait(p, cap, long * 0.45, r, r * 0.82, d, gr); seule(q, a + 1.15, 0.25, quand(d + long * 0.45));
    const [o, b] = trait(q, a - 0.42, long * 0.55, r * 0.78, r * 0.55, d + long * 0.45, gr + 1); bouquet(o, b, 3, 0.28, quand(d + long));
  };
  const moignon = (p, cap, r, long, d, gr) => { // cassé net : le bout reste large, avec deux échardes
    const [q, a] = trait(p, cap, long, r, r * 0.80, d, gr, 0.25); for (const [c, l] of [[-0.35, 0.030], [0.28, 0.019]]) trait([q[0] - sin(a) * r * c * -1.4, q[1] + cos(a) * r * c * -1.4, q[2]], a + c * 0.6, l, r * 0.34, r * 0.05, d + long, gr + 2 + c, 0.1);
  };
  const brindille = (p, cap, long, d, gr) => { const [q, a] = trait(p, cap, long * 0.55, 0.0085, 0.0065, d, gr, 0.9), [o, b] = trait(q, a + (gr % 2 ? 0.6 : -0.6), long * 0.45, 0.0062, 0.0042, d + long * 0.55, gr + 1, 0.9); bourgeon(q, a - (gr % 2 ? 0.7 : -0.7), 0.0065, quand(d + long * 0.55)); bourgeon(o, b, 0.0065, quand(d + long)); };
  // Deux glands au bout d'un long pédoncule, comme sur le chêne pédonculé
  const deuxGlands = (p, ne) => {
    const bout1 = [p[0] + 0.012, p[1] - 0.055, 0.03]; segment(p, bout1, 0.0085, 0.0070, 3, ne, ne + 0.02);
    for (const [cap, tige, taille, tour] of [[-2.30, 0.060, 0.225, 0.25], [-0.86, 0.075, 0.240, -0.30]]) {
      const e = [cos(cap), sin(cap), 0.10], q = bout1.map((v, i) => v + e[i] * tige); segment(bout1, q, 0.0070, 0.0085, 5 + cap, ne + 0.02, ne + 0.04);
      const Y = unite(e.map((v) => -v)), X = unite(croix(Y, [sin(tour), 0, cos(tour)])); glands.push({ q, X, Y, Z: croix(X, Y), taille, ne: ne + 0.045 });
    }
  };
  // La maîtresse branche, nœud par nœud : [écart, hauteur, renflement, ce qui y pousse...]. Rien ne s'y répète
  // m : moignon, r : rameau court, R : rameau long, f : feuille, t : brindille nue, g : les glands ; puis l'angle depuis la branche (positif vers le haut) et la longueur
  const COURTE = [[0.27, -0.030, 0.35, ['m', 1.25, 0.07]], [0.15, 0.010, 0.1, ['r', -1.0, 0.12, 2]], [0.37, 0.060, 0, ['f', 1.15, 0.30], ['t', -0.8, 0.10]], [0.36, -0.045, 0.3, ['g']], [0.17, 0.035, 0, ['f', 0.65, 0.19]], [0.15, 0.045, 0.15, ['f', -1.05, 0.25]], [0.31, -0.020, 0.2, ['R', 0.95, 0.26]], [0.30, 0.035, 0]];
  const LONGUE = [[0.37, -0.050, 0.22, ['m', 1.15, 0.10]], [0.13, 0.005, 0.1, ['r', -1.45, 0.13, 2]], [0.35, 0.075, 0, ['f', 1.20, 0.33]], [0.12, 0.030, 0.2, ['f', -1.25, 0.17], ['t', 0.7, 0.13]], [0.35, -0.070, 0.40, ['t', 1.5, 0.17]], [0.21, 0.015, 0, ['r', -1.15, 0.10, 1]], [0.16, 0.060, 0.1, ['f', 0.55, 0.20], ['f', 1.45, 0.29]], [0.47, -0.015, 0.25, ['g']], [0.19, 0.060, 0, derriere ? ['t', 1.1, 0.09] : ['f', 1.35, 0.32]], [0.11, 0.045, 0.1, ['f', -0.8, 0.26]], [0.40, -0.050, 0.5, ['m', -1.2, 0.06], ['t', 0.9, 0.11]], [0.19, 0.000, 0.1, ['R', derriere ? 0.30 : 0.75, 0.25]], [0.29, 0.050, 0, ['f', -1.1, 0.21]], [0.32, 0.010, 0]];
  const RALLONGE = [[0.36, -0.035, 0.3, ['r', -0.85, 0.17, 2]], [0.20, 0.050, 0, ['f', 0.95, 0.24]], [0.30, 0.000, 0.2, ['f', -1.3, 0.30], ['t', 1.1, 0.12]]];
  const trajet = large < 2.6 ? COURTE : [...LONGUE], entier = bout - debut, somme = () => trajet.reduce((v, x) => v + x[0], 0);
  while (somme() + 0.5 < entier) trajet.splice(10, 0, ...RALLONGE);
  const etire = entier / somme(), noeuds = []; { let d = 0; for (const [e, , g] of trajet) { d += e * etire; noeuds.push([d, g]); } }
  const rayon = (d) => { const v = d / entier; let r = (0.048 + (0.012 - 0.048) * v ** 0.8) * (1 + (0.15 * bruit(d * 3.3, 2, 8) + 0.09 * bruit(d * 9, 5, 3)) * borne((d - 0.25) / 0.3)); for (const [c, g] of noeuds) r *= 1 + g * exp(-(((d - c) / 0.042) ** 2)); return r; };
  let p = [debut, chemin(0), 0], d = 0;
  trajet.forEach(([e, dy, , ...pousses], i) => {
    const long = e * etire, fin = [p[0] + long, chemin(borne((d + long) / entier)) + dy, 0.05 * bruit(i * 1.3, 4, 1)], p0 = p, n = max(4, round(long / 0.030)), coude = 0.28 + 0.44 * alea(), sag = long * (0.03 + 0.11 * alea()) * (alea() < 0.5 ? -1 : 1); let q = p;
    for (let j = 1; j <= n; j++) { const v = j / n, f = min(v, 1 - v), w = [p0[0] + (fin[0] - p0[0]) * v + 0.012 * bruit(d * 9 + v * 4, 8, i) * min(1, f * 6), p0[1] + (fin[1] - p0[1]) * v + sag * min(v / coude, (1 - v) / (1 - coude)) + 0.013 * bruit(i * 5 + v * long * 17, 3, 9) * min(1, f * 5), p0[2] + (fin[2] - p0[2]) * v]; segment(q, w, rayon(d + long * (j - 1) / n), rayon(d + long * v), i * 0.5 + v * 0.5, quand(d + long * (j - 1) / n), quand(d + long * v)); q = w; }
    d += long; p = fin; const a = Math.atan2(fin[1] - p0[1], fin[0] - p0[0]) * 0.5, r = rayon(d) * 0.85, ne = quand(d);
    pousses.forEach(([quoi, angle, l, nb], m) => { const gr = i * 3 + m + 2, cap = a + angle; if (quoi === 'f') seule(p, cap, l, ne); else if (quoi === 'r') rameauCourt(p, cap, r * 0.52, l, nb, d, gr); else if (quoi === 'R') rameauLong(p, cap, r * 0.66, l, d, gr); else if (quoi === 'm') moignon(p, cap, r * 0.55, l, d, gr); else if (quoi === 't') brindille(p, cap, l, d, gr); else deuxGlands(p, ne); });
  });
  const part = 0.075 * 3.3 / large; // les deux glands, un peu mieux servis que le reste
  const tirer = () => {
    if (alea() < part) {
      const o = glands[alea() < 0.46 ? 0 : 1], [p, n, c, lisse] = gland(alea), m = [0, 1, 2].map((i) => o.X[i] * n[0] + o.Y[i] * n[1] + o.Z[i] * n[2]);
      if (m[2] < -0.15) return null;
      return [...[0, 1, 2].map((i) => o.q[i] + o.taille * (o.X[i] * p[0] + o.Y[i] * (p[1] - 0.285) + o.Z[i] * p[2])), ...m, lisse ? c * (0.15 + 0.85 * doux(0.12, 0.62, m[2])) : c, ...o.q, 2 + o.ne + 0.05 * borne(0.3 - p[1])]; // il gonfle depuis son attache, la cupule d'abord ; le contour de la noix se marque
    }
    if (alea() < 0.36) { // le bois : côtes en long, lenticelles claires
      const v = alea() * total; let g = 0, d = bois.length - 1; while (g < d) { const m = (g + d) >> 1; if (bois[m][4] < v) g = m + 1; else d = m; }
      const [p, q, r, s, , w, t0, t1] = bois[g], t = alea(), x = unite([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), y = unite(croix(x, [0, 0, 1])), z = croix(x, y), a = alea() * T, c = cos(a), e = sin(a), b = w + t * 0.08, axe = [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t);
      const cote = bruit(c * 3 + w, e * 3, b * 6), fil = bruit(c * 9, e * 9, b * 30), grain = doux(0.42, 0.60, bruit(c * 6 + 30, e * 6, b * 55)), R = (r + (s - r) * t) * (1 + 0.20 * cote + 0.09 * fil + 0.12 * grain), n = [0, 1, 2].map((i) => y[i] * c + z[i] * e);
      if (n[2] < -0.4) return null;
      return [axe[0] + n[0] * R, axe[1] + n[1] * R, axe[2] + n[2] * R, ...n, borne(0.44 + 0.45 * cote + 0.25 * fil + 0.45 * grain), ...axe, t0 + (t1 - t0) * t]; // le bois part de son axe
    }
    const v = alea() * aire, f = feuilles.find((o) => o.aire >= v) || feuilles[0], i = floor(alea() * LOT) * 7, u = lot[i], s0 = lot[i + 1], s = s0 * f.large + f.biais * u * u, h = lot[i + 2] * 0.9 + 0.022 * sin(u * 9 + f.onde) * abs(s) * 4;
    for (const [mu, ms, mr] of f.mange) if (hypot(u - mu, s0 - ms) < mr * (1 + 0.35 * bruit(u * 26, s0 * 26, f.onde))) return null;
    const w = f.pli * u, a = sin(w) / f.pli, b = (cos(w) - 1) / f.pli, c = cos(w), e = sin(w), x = a + h * e, z = b + h * c; // la feuille retombe en arc
    const nx = lot[i + 3], ny = lot[i + 4] / f.large, nz = lot[i + 5], N = [nx * c + nz * e, ny, nz * c - nx * e], m = [0, 1, 2].map((j) => f.e[j] * N[0] + f.y[j] * N[1] + f.z[j] * N[2]), envers = m[2] < 0 ? -1 : 1, mm = unite(m);
    return [...[0, 1, 2].map((j) => f.q[j] + f.long * (f.e[j] * x + f.y[j] * s + f.z[j] * z)), mm[0] * envers, mm[1] * envers, mm[2] * envers, borne(lot[i + 6] * f.clair * (envers < 0 ? 0.62 : 1)), ...f.q, 2 + f.ne + 0.020 * borne(u) + 0.08 * min(0.35, abs(s))]; // la feuille sort du pétiole, étroite, puis s'élargit ; 2 : c'est une feuille
  };
  const GX = round(220 * (large + 0.8)), GY = 1100, haut = new Float32Array(GX * GY).fill(-9), ou = (x, y) => borne(round((y + 2.5) * 220), 0, GY - 1) * GX + borne(round((x + large / 2 + 0.4) * 220), 0, GX - 1);
  await repeter(round(90000 * large), () => { const p = tirer(); if (p) { const i = ou(p[0], p[1]); if (p[2] > haut[i]) haut[i] = p[2]; } }); // le dessus, pour l'ombre qu'une feuille porte sur l'autre
  let dernier = null; // des points éparpillés : un sur trois redouble son voisin au lieu de remplir
  await repeter(combien, () => { if (dernier && alea() < 0.36) return poser(...dernier); for (let tour = 0; tour < 14; tour++) {
    const p = tirer(); if (!p) continue;
    let ombre = 0; for (let j = 0; j < 12; j++) { const a = j / 12 * T, r = j & 1 ? 0.012 : 0.028; ombre += borne((haut[ou(p[0] + r * cos(a), p[1] + r * sin(a))] - p[2] - 0.010) / 0.035); }
    const c = p[6] * (1 - 0.85 * min(1, ombre / 6)); if (tour < 13 && alea() < 0.86 * c) continue; // la lumière reste blanche, l'ombre se remplit
    p[6] = c; dernier = p; return poser(...p);
  } });
}
