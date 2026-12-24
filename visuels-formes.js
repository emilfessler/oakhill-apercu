/* Les six formes des prestations, semées de points. Chaque forme appelle poser(x, y, z, nx, ny, nz, clarté) autant de fois qu'on le lui demande.
   L'unité est la largeur de l'image de la feuille ; x va à droite, y en haut, z vers le lecteur. */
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

/* 1. La feuille de chêne, relevée depuis son image et pliée le long de sa nervure */
export async function feuille(combien, poser, img) {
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

/* 2. Le rocher : un affleurement, des blocs dressés côte à côte. Un repère qui ne bouge pas */
export async function rocher(combien, poser) {
  const alea = hasard(23), P = [[0.03, 0.07, -0.04, 0.19, 0.37, 0.19, 0.12], [-0.17, -0.03, 0.04, 0.16, 0.26, 0.17, 0.30], [0.22, -0.02, 0.03, 0.16, 0.28, 0.17, -0.26], [0.05, -0.15, 0.17, 0.19, 0.17, 0.14, -0.10], [-0.33, -0.20, 0.12, 0.13, 0.11, 0.12, 0.25], [0.37, -0.20, 0.10, 0.12, 0.11, 0.12, -0.30]], L = unite([-0.55, 0.60, 0.55]);
  const aires = []; let total = 0; for (const p of P) aires.push(total += p[3] * p[5] + p[4] * (p[3] + p[5]));
  const plans = P.map(() => { // chaque bloc est taillé par des plans de cassure
    const l = [[...unite([0.9 * (alea() - 0.5), 1, 0.7 * alea()]), 0.90], [0, -1, 0, 0.98]], d0 = alea() * T;
    for (let i = 0; i < 11; i++) { const a = d0 + i * 2.39996 + 0.7 * alea(), y = [0.62, -0.55, 0.08][i % 3] + 0.3 * (alea() - 0.5), s = sqrt(1 - y * y); l.push([s * cos(a), y, s * sin(a), (i % 3 === 2 ? 0.78 : 0.88) + 0.18 * alea()]); }
    return l;
  });
  const creux = (x, y, z, k) => { // fissures : le long de deux nappes de bruit, elles s'ouvrent et se referment
    const a = abs(bruit(x * 1.7 + k * 9, y * 2.6, z * 1.7)), b = abs(bruit(x * 3.1 + 40, y * 3.3 + k * 7, z * 3.1)), o = doux(-0.45, 0.10, bruit(x * 1.3, y * 1.3 + k, z * 1.3 + 8));
    return max(1 - a / 0.060, (1 - b / 0.055) * 0.9, 0) * o;
  };
  await repeter(combien, () => { for (let tour = 0; tour < 24; tour++) {
    const v = alea() * total, k = aires.findIndex((a) => a >= v), [cx, cy, cz, rx, ry, rz, t] = P[k], co = cos(t), si = sin(t); let fente = 0, arete = 0, face = 0; const m = k < 3 ? 1.3 : 0.9; // les grands blocs ont un détail plus fin
    const f = (a, h) => {
      const s = sqrt(max(0, 1 - h * h)), x = s * cos(a), y = h, z = s * sin(a); let r = 1.36, r2 = 1.5;
      plans[k].forEach(([nx, ny, nz, d], i) => { const c = x * nx + y * ny + z * nz; if (c < 0.05) return; if (d / c < r) { r2 = r; r = d / c; face = i; } else r2 = min(r2, d / c); });
      arete = max(0, 1 - (r2 - r) * m / 0.030); // l'arête entre deux faces
      const X = x * r * m, Y = y * r * m, Z = z * r * m, eclat = floor(2.6 * bruit(X * 3 + k * 3, Y * 4, Z * 3)) / 2.6, strate = sin(Y * 15 + 3 * bruit(X * 2, Y * 2 + k, Z * 2)); // éclats en marches, lits de sédiment
      fente = creux(X, Y, Z, k);
      const g = r * (1 + 0.030 * eclat + 0.010 * strate * doux(0.2, 0.7, s) + 0.016 * bruit(X * 8, Y * 8 + k, Z * 8) + 0.010 * bruit(X * 21, Y * 21, Z * 21 + k) - 0.055 * fente), xx = x * g * rx, yy = y * g * ry;
      return [cx + xx * co - yy * si, cy + xx * si + yy * co, cz + z * g * rz];
    };
    let a, h; do { a = alea() * T; h = alea() * 2 - 1; } while (alea() > hypot(sqrt(1 - h * h) * ry, h * rx) / rx); // autant de points partout, même sur un bloc plat
    const [p, n] = surface(f, a, h * 0.985, 0.012); f(a, h * 0.985);
    const gris = 0.90 + 0.30 * coin(face, k, 4) + 0.12 * bruit(p[0] * 9 + k * 5, p[1] * 9, p[2] * 9) + 0.26 * bruit(p[0] * 52, p[1] * 52, p[2] * 52), lit = 0.16 * doux(0.3, 0.9, sin(p[1] * 130 + 5 * bruit(p[0] * 7, p[1] * 7 + k, p[2] * 7)));
    let ombre = 1 - 0.50 * doux(-0.14, -0.30, p[1]), dedans = false; // plus sombre près du sol, et là où deux blocs se touchent
    P.forEach((o, j) => {
      if (j === k) return; const u = p[0] - o[0], w = p[1] - o[1], c = cos(o[6]), s = sin(o[6]), x = (u * c + w * s) / o[3], y = (w * c - u * s) / o[4], z = (p[2] - o[2]) / o[5]; let e = 0;
      for (const [nx, ny, nz, d] of plans[j]) e = max(e, (x * nx + y * ny + z * nz) / d);
      if (e < 0.86) dedans = true; ombre *= 1 - 0.75 * doux(1.38, 0.98, e);
    });
    if (dedans || n[2] * ((p[0] - cx) * n[0] + (p[1] - cy) * n[1] + (p[2] - cz) * n[2] < 0 ? -1 : 1) < -0.5) continue; // ni l'intérieur, ni le dos qu'on ne voit jamais
    const s = (p[0] - cx) * n[0] + (p[1] - cy) * n[1] + (p[2] - cz) * n[2] < 0 ? -1 : 1;
    const c = borne((gris - lit) * ombre * (1 - 0.90 * min(1, fente * 1.8)) * (1 - 0.70 * arete)), jour = max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) * s);
    if (tour < 18 && alea() < 0.78 * c * doux(0.20, 0.85, jour)) continue; // les faces au soleil restent presque blanches, les autres se remplissent
    return poser(...p, n[0] * s, n[1] * s, n[2] * s, c * (0.35 + 0.65 * doux(0, 0.7, jour)));
  } });
}

/* 3. La coupe de tronc : des cernes qui n'appartiennent qu'à lui */
export async function tronc(combien, poser) {
  const alea = hasard(37), R = (a) => 0.455 * (1 + 0.055 * bruit(cos(a) * 1.3 + 4, sin(a) * 1.3, 2) + 0.022 * bruit(cos(a) * 4, sin(a) * 4, 8)), E = 0.085, coeur = [0.035, -0.025];
  const cernes = []; for (let r = 0.03, k = 0; r < 1; k++) { cernes.push(r); r += 0.030 + 0.020 * coin(k, 5, 9) + 0.012 * sin(k * 0.9); }
  const fentes = [[0.9, 0.16, 1, 0.013], [3.75, 0.45, 1, 0.009], [5.2, 0.62, 1, 0.007]];
  await repeter(combien, () => {
    if (alea() < 0.07) { const a = alea() * T, r = R(a) - 0.004 + (0.007 + 0.030 * abs(bruit(a * 9, 0.9, 3))) * alea(); poser(r * cos(a), r * sin(a), E, 0, 0, 1, borne(0.42 + 0.4 * bruit(a * 30, r * 60, 2))); return; } // la tranche de l'écorce
    if (alea() < 0.27) { // l'écorce
      const a0 = alea() * T, h = alea() * 2 - 1, f = (a, v) => { const r = R(a) + 0.003 + 0.030 * abs(bruit(a * 9, v * 0.9, 3)) + 0.008 * bruit(a * 26, v * 3, 5); return [r * cos(a), r * sin(a), v * E]; }, [p, n] = surface(f, a0, h, 0.01), s = p[0] * n[0] + p[1] * n[1] < 0 ? -1 : 1;
      poser(...p, n[0] * s, n[1] * s, n[2] * s, borne(0.32 + 0.45 * bruit(a0 * 9, h * 0.9, 3)));
      return;
    }
    for (;;) {
      const a = alea() * T, q = sqrt(alea()), t = q + 0.020 * bruit(cos(a) * 2.2, sin(a) * 2.2, q * 3) * q; let proche = 1;
      for (const r of cernes) proche = min(proche, abs(t - r));
      const ligne = exp(-((proche / 0.0065) ** 2)), aubier = doux(0.86, 0.90, t);
      if (alea() > 0.40 + 0.60 * ligne) continue;
      let fendu = false; for (const [b, d, e, l] of fentes) { let w = abs(((a - b - 0.05 * bruit(q * 6, b, 1) + PI) % T + T) % T - PI) * q; if (q > d && q < e && w < l * (q - d) / (e - d) * 1.6) fendu = true; }
      if (fendu) continue;
      const r = R(a) * q, decale = (1 - q) ** 1.2;
      const rayon = 0.10 * bruit(a * 60, q * 2, 7);
      poser(r * cos(a) + coeur[0] * decale, r * sin(a) + coeur[1] * decale, E + 0.004 * bruit(r * cos(a) * 7, r * sin(a) * 7, 1), ...unite([0.22 * bruit(a * 30, q * 9, 4), 0.22 * bruit(a * 30, q * 9, 14), 1]), borne(0.92 + 0.08 * aubier - 0.80 * ligne * (0.7 + 0.3 * bruit(a * 5, t * 30, 2)) + rayon - 0.18 * (1 - doux(0, 0.10, t))));
      return;
    }
  });
}

/* 4. Le gland : ce qui vaut avant qu'on le voie */
export async function gland(combien, poser) {
  const alea = hasard(41), noix = (a, v) => { const y = 0.10 - 0.56 * v, r = 0.232 * max(0, 1 - v ** 2.7) ** 0.52 * (1 + 0.05 * sin(v * 3)) + 0.018 * (1 - doux(0.94, 1, v)) * doux(0.9, 0.97, v); return [r * cos(a), y - 0.045 * doux(0.955, 1, v), r * sin(a)]; };
  const RANGS = 9, TOUR = 22, ecaille = (a, v) => { const j = v * RANGS, k = floor(j), u = a / T * TOUR + (k % 2) * 0.5, x = u - floor(u) - 0.5, y = j - k; return [borne(1 - 2 * abs(x) - 0.55 * abs(y - 0.45)), y]; };
  const cupule = (a, v) => { const [e, y] = ecaille(a, v), t = v ** 0.92 * PI / 2, r = 0.278 * cos(t) ** 0.62 + 0.026 * e * (1.25 - y) * (1 - v * 0.6); return [r * cos(a), 0.055 + 0.235 * sin(t) + 0.004 * e, r * sin(a)]; };
  const tige = (a, v) => { const r = 0.024 + 0.012 * (1 - v) ** 3 + 0.010 * doux(0.85, 1, v); return [r * cos(a) + 0.075 * v * v, 0.285 + 0.19 * v, r * sin(a)]; };
  await repeter(combien, () => {
    const d = alea(), a = alea() * T; let f, v, c;
    if (d < 0.50) { f = noix; do v = alea(); while (alea() > max(0.12, (1 - v ** 2.7) ** 0.52)); c = 0.90 - 0.24 * abs(bruit(cos(a) * 9, v * 1.1, sin(a) * 9)) - 0.10 * abs(bruit(cos(a) * 26, v * 1.6, sin(a) * 26)) - 0.55 * exp(-(((v - 0.085) / 0.035) ** 2)) - 0.45 * doux(0.95, 1, v); } // l'ombre sous la cupule, la pointe
    else if (d < 0.90) { f = cupule; do v = alea(); while (alea() > max(0.15, cos(v * PI / 2) ** 0.62)); const [e, y] = ecaille(a, v); c = 0.12 + 0.72 * e * (1.1 - 0.5 * y) + 0.10 * bruit(a * 20, v * 30, 2); }
    else if (d < 0.955) { const r = 0.225 + 0.055 * alea(); poser(r * cos(a), 0.052, r * sin(a), 0, -1, 0, 0.18); return; }
    else { f = tige; v = alea(); c = 0.45 + 0.25 * bruit(a * 3, v * 9, 6); }
    const [p, n] = surface(f, a, min(v, 0.992), 0.004), s = p[0] * n[0] + p[2] * n[2] + (f === cupule ? n[1] * 0.1 : f === noix ? (p[1] + 0.1) * n[1] : 0) < 0 ? -1 : 1;
    poser(...p, n[0] * s, n[1] * s, n[2] * s, borne(c));
  });
}

/* 5. Le lichen : une algue et un champignon, deux organismes qui n'en font qu'un */
export async function lichen(combien, poser) {
  const alea = hasard(59), lobes = [], coupes = []; let total = 0;
  const pousser = (p, a, w, long, z, rang) => { // un lobe s'élargit, puis se partage en deux
    const n = 5, q0 = p; let x = p[0], y = p[1], b = a;
    for (let i = 0; i < n; i++) {
      b += 0.22 * bruit(x * 9 + z * 40, y * 9, rang * 3); const X = x + cos(b) * long / n, Y = y + sin(b) * long / n, w0 = w * (0.80 + 0.32 * i / n), w1 = w * (0.80 + 0.32 * (i + 1) / n);
      lobes.push([x, y, X, Y, w0, w1, z, 0, total += long / n * (w0 + w1)]); x = X; y = Y;
    }
    const d = hypot(x, y), fin = rang >= 3 || d > 0.42 || (rang > 1 && alea() < 0.15);
    if (fin) { lobes.push([x, y, x + cos(b) * w * 1.15, y + sin(b) * w * 1.15, w * 1.12, 0, z, 1, total += w * w * 1.9]); return; } // le bout, arrondi
    const e = 0.40 + 0.20 * alea();
    for (const s of [-1, 1]) pousser([x, y], b + s * e * (0.8 + 0.4 * alea()), w * (0.76 + 0.14 * alea()), long * (0.66 + 0.2 * alea()), z + s * 0.007 - 0.004, rang + 1);
  };
  for (const [nb, r, w, long, z] of [[15, 0.14, 0.043, 0.130, 0], [13, 0.10, 0.041, 0.105, 0.028], [10, 0.05, 0.037, 0.080, 0.054], [7, 0.01, 0.030, 0.055, 0.078]]) // quatre couronnes : les jeunes lobes poussent par-dessus
    for (let k = 0; k < nb; k++) { const a = (k + 0.6 * alea()) / nb * T + z * 9; pousser([r * cos(a), r * sin(a)], a, w * (0.85 + 0.3 * alea()), long * (0.85 + 0.35 * alea()), z + 0.018 * alea(), z ? 2 : 1); }
  for (let k = 0; k < 60 && coupes.length < 10; k++) { const a = alea() * T, d = 0.25 * sqrt(alea()), r = 0.016 + 0.026 * alea() * (1 - d * 2), x = d * cos(a), y = d * sin(a); if (coupes.every((c) => hypot(c[0] - x, c[1] - y) > (c[2] + r) * 0.95)) coupes.push([x, y, r, 0.120 - 0.24 * d + 0.012 * alea(), 0.5 * (alea() - 0.5), 0.5 * (alea() - 0.5)]); }
  const aire = coupes.reduce((s, c) => s + c[2] * c[2], 0);
  const tirer = (poser) => {
    if (alea() < 0.13) { // les coupelles : un rebord clair, un disque sombre
      let v = alea() * aire, k = 0; while (k < coupes.length - 1 && (v -= coupes[k][2] ** 2) > 0) k++;
      const [x, y, r, z, ix, iy] = coupes[k], a = alea() * T, bord = alea() < 0.45, u = bord ? 0.80 + 0.26 * alea() : 0.80 * sqrt(alea()), g = 1 + 0.10 * bruit(cos(a) * 2 + k * 5, sin(a) * 2, 3), X = u * r * g * cos(a), Y = u * r * g * sin(a), p = (u - 0.93) / 0.13, h = bord ? 0.30 * r * sqrt(max(0, 1 - p * p)) + 0.10 * r : 0.18 * r * u * u - 0.10 * r;
      poser(x + X, y + Y, z + h + X * ix + Y * iy, ...unite([bord ? cos(a) * p * 1.3 - ix : -cos(a) * u * 0.4 - ix, bord ? sin(a) * p * 1.3 - iy : -sin(a) * u * 0.4 - iy, 1]), bord ? borne(0.95 - 0.35 * abs(p) + 0.1 * bruit(a * 6, k, 1)) : borne(0.20 + 0.14 * bruit(X * 120, Y * 120, k)));
      return;
    }
    const v = alea() * total; let g = 0, d = lobes.length - 1; while (g < d) { const m = (g + d) >> 1; if (lobes[m][8] < v) g = m + 1; else d = m; }
    const [x0, y0, x1, y1, w0, w1, z, bout] = lobes[g], l = hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l;
    let t, s, w; do { t = alea(); s = alea() * 2 - 1; w = bout ? w0 * sqrt(max(0, 1 - t * t)) : w0 + (w1 - w0) * t; } while (bout && alea() * w0 > w);
    const frange = 1 + 0.13 * bruit((x0 + ux * l * t) * 46 + s * 3, (y0 + uy * l * t) * 46, z * 60), e = s * w * frange, x = x0 + ux * l * t - uy * e, y = y0 + uy * l * t + ux * e;
    const bord = bout ? max(abs(s), 0) * 0 + hypot(t, s * sqrt(max(0, 1 - t * t))) : abs(s), pli = bruit(x * 34, y * 34, z * 30), pli2 = bruit(x * 34 + 0.35, y * 34, z * 30), pli3 = bruit(x * 34, y * 34 + 0.35, z * 30), rayon = hypot(x, y);
    const leve = 0.016 * bord ** 4, pente = 0.95 * bord ** 3; // les bords se relèvent un peu
    const vx = bout ? ux * t + -uy * s : -uy * s, vy = bout ? uy * t + ux * s : ux * s;
    const ligne = doux(0.66, 0.96, bord), poudre = doux(0.10, 0.45, bruit(x * 60, y * 60, 7)) * (1 - doux(0.15, 0.36, rayon));
    poser(x, y, z - 0.55 * rayon * rayon + leve + 0.006 * pli, ...unite([-vx * pente - (pli2 - pli) * 1.5, -vy * pente - (pli3 - pli) * 1.5, 1]), borne(1.02 + 0.14 * pli - 0.95 * ligne - 0.30 * poudre - 0.28 * doux(0.10, 0, rayon) + 0.16 * doux(0.25, 0.45, rayon)));
  };
  // On relève d'abord le dessus : seuls les points visibles sont gardés, et un lobe fait de l'ombre à celui qu'il recouvre
  const G = 260, haut = new Float32Array(G * G).fill(-9), ou = (x, y) => borne(round((y + 0.6) / 1.2 * (G - 1)), 0, G - 1) * G + borne(round((x + 0.6) / 1.2 * (G - 1)), 0, G - 1);
  await repeter(190000, () => tirer((x, y, z) => { const i = ou(x, y); if (z > haut[i]) haut[i] = z; }));
  await repeter(combien, () => {
    for (let k = 0, fait = false; k < 14 && !fait; k++) tirer((x, y, z, nx, ny, nz, c) => {
      if (k < 13 && z < haut[ou(x, y)] - 0.013) return;
      let ombre = 0; for (let j = 0; j < 12; j++) { const a = j / 12 * T, r = j & 1 ? 0.011 : 0.024; ombre += borne((haut[ou(x + r * cos(a), y + r * sin(a))] - z - 0.006) / 0.030); }
      c *= 1 - 0.95 * min(1, ombre / 5); if (k < 13 && alea() < 0.72 * c) return; // comme au stylo : beaucoup de points dans l'ombre, peu dans la lumière
      poser(x, y, z, nx, ny, nz, c); fait = true;
    });
  });
}

/* 6. Les racines : le réseau qu'on ne voit pas. Pas de souche : elles arrivent de hors champ et s'étendent vers x positif */
export async function racines(combien, poser) {
  const alea = hasard(73), brins = [], PAS = 0.018, L = unite([-0.55, 0.60, 0.55]); let total = 0;
  const pousser = (p, cap, r, long, rang, vire) => { // chacune garde son cap et serpente autour : elles ne s'emmêlent pas
    const n = max(6, round(long / PAS)), depart = r, g = alea() * 90; let q = p, cote = alea() < 0.5 ? -1 : 1, libre = 0;
    for (let i = 0; i < n && abs(q[1]) < 0.52; i++) { // l'éventail reste dans sa bande : aucune pointe ne va toucher le titre
      const u = i / n, a = cap + vire * u + (rang ? 0.75 : 0.50) * bruit(i * PAS * (rang ? 7 : 4.2) + g, rang, 2) + 0.22 * bruit(i * PAS * 17, g, 5) - 1.3 * (doux(0.34, 0.50, q[1]) - doux(0.34, 0.50, -q[1])), dz = 0.35 * bruit(i * PAS * 5, 8, g) - q[2] * 0.5, k = 1 / hypot(1, dz);
      const s = [q[0] + cos(a) * k * PAS, q[1] + sin(a) * k * PAS, q[2] + dz * k * PAS], r2 = max(0.0030, depart * (1 - (i + 1) / n) ** 0.85);
      brins.push([q, s, r, r2, total += PAS * (max(r, 0.006) + 0.003) * (q[0] < -0.25 ? 0.5 : 1), g + i * PAS]);
      if (rang < 3 && i > (rang ? 3 : 7) && i < n - 4 && --libre < 0 && alea() < 0.30) { cote = -cote; libre = rang ? 5 : 7; pousser(s, a + cote * (0.55 + 0.35 * alea()), r2 * (0.50 + 0.20 * alea()), min(0.55, (long - i * PAS) * (0.50 + 0.35 * alea())), rang + 1, -cote * 0.45); }
      q = s; r = r2;
    }
  };
  for (const [y, cap, r, long] of [[0.38, 0.22, 0.036, 1.05], [0.20, 0.10, 0.050, 1.30], [0.02, 0.02, 0.040, 1.38], [-0.16, -0.08, 0.052, 1.28], [-0.33, -0.16, 0.036, 1.08]]) pousser([-0.44, y, 0.05 * (alea() - 0.5)], cap, r, long, 0, 0.12 * (alea() - 0.5));
  await repeter(combien, () => { for (let tour = 0; tour < 20; tour++) {
    const v = alea() * total; let g = 0, d = brins.length - 1; while (g < d) { const m = (g + d) >> 1; if (brins[m][4] < v) g = m + 1; else d = m; }
    const [p, q, r, s, , l] = brins[g], t = alea(), x = unite([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), y = unite(croix(x, [0, 0, 1])), z = croix(x, y), a = alea() * T, c = cos(a), e = sin(a), w = l + t * PAS;
    const cote = bruit(c * 3.2 + l * 0.6, e * 3.2, w * 7), fil = bruit(c * 8, e * 8, w * 16 + 5), noeud = bruit(w * 13, l, 3); // l'écorce : côtes en long, fils, renflements
    const rayon = (r + (s - r) * t) * (1 + 0.22 * cote + 0.09 * fil + 0.16 * noeud), n = [y[0] * c + z[0] * e, y[1] * c + z[1] * e, y[2] * c + z[2] * e];
    if (n[2] < -0.45) continue; // le dos ne se voit jamais
    const jour = max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), clair = borne(0.86 + 0.55 * cote + 0.35 * fil - 0.35 * doux(0, -0.35, cote));
    if (tour < 14 && rayon > 0.007 && alea() < 0.75 * clair * doux(0.25, 0.9, jour)) continue; // la lumière reste blanche, l'ombre se remplit
    const i = 0.7 * (bruit(c * 3.2 + l * 0.6 + 0.25, e * 3.2, w * 7) - cote);
    return poser(p[0] + (q[0] - p[0]) * t + n[0] * rayon, p[1] + (q[1] - p[1]) * t + n[1] * rayon, p[2] + (q[2] - p[2]) * t + n[2] * rayon, ...unite([n[0] - i * y[0], n[1] - i * y[1], n[2] - i * y[2]]), clair * (0.35 + 0.65 * doux(0, 0.7, jour)));
  } });
}
