// Chêne en papier plié, noir et blanc, sous la lumière colorée du soleil levant. Tout est généré : aucune image, aucun modèle à charger.
import * as THREE from './vendor/three/three.module.min.js';

const SEED = 7;
const TAU = Math.PI * 2;

export const REGLAGES = {
  papier: { grain: 1.8 },
  ramure: { attracteurs: 5000, pas: 0.15, portee: 2.6, prise: 0.27 },
  dome: { x: 5.1, z: 4.7, sommet: 7.35 },
  tronc: { lamelles: 84, hausse: 2.2 },
  pellicule: { force: 0.028, taille: 0.6 }, // force et grosseur du grain photo
  vent: { montee: 3.5, retombee: 0.75, force: 0.75 },
};

function alea(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mix = (a, b, t) => a + (b - a) * t;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (x) => { x = borne(x); return x * x * (3 - 2 * x); };

// --- Lumière ---------------------------------------------------------------
// Le paysage est noir et blanc, sous un ciel bleu délavé. La lumière du soleil levant est en couleur, là où elle touche le papier :
// rouge où elle s'éteint, orange, puis dorée où elle frappe fort et haut, une pointe de lilas au bord extrême.
THREE.ShaderChunk.lights_pars_begin = `
  vec3 orangeDuLevant(vec3 versVue) {
    float z = cameraPosition.z - dot(viewMatrix[2].xyz, versVue);
    return vec3(1.0, 0.20, 0.008) * smoothstep(-19.0, -9.0, z) * (1.0 - smoothstep(26.0, 31.0, z)); // les lointains restent gris, et l'herbe que la caméra traverse pendant l'ouverture aussi
  }
  vec3 chromieDuLevant(vec3 versVue, float force) { // force : lumière reçue, 0 à 1 et plus
    float x = cameraPosition.x - dot(viewMatrix[0].xyz, versVue), y = cameraPosition.y - dot(viewMatrix[1].xyz, versVue);
    float t = 0.02 + (y - 3.0) * 0.088 - min(x, 6.5) * 0.045 + smoothstep(5.5, 9.0, x) * 0.64 + max(x - 9.0, 0.0) * 0.02 + (min(force, 1.2) - 0.55) * 0.45;
    vec3 c = mix(vec3(1.0, 0.062, 0.038), vec3(1.0, 0.180, 0.022), smoothstep(0.02, 0.40, t));
    c = mix(c, vec3(1.0, 0.500, 0.125), smoothstep(0.48, 0.92, t));
    float bord = smoothstep(4.5, 6.0, -x + max(y - 5.0, 0.0) * 0.45) * smoothstep(-11.0, -8.5, x); // le bord gauche du chêne
    return mix(c, vec3(0.86, 0.400, 0.640), 0.80 * bord);
  }
` + THREE.ShaderChunk.lights_pars_begin;
{
  const avant = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(avant)) console.warn('Lumière colorée : le shader de Three.js a changé.');
  // La lumière 0 est le soleil (la seule qui porte des ombres) ; les autres restent neutres.
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(avant, avant + `
    #if UNROLLED_LOOP_INDEX == 0
      directLight.color *= orangeDuLevant(vViewPosition);
      #ifdef ECORCE // l'écorce presque noire garde un reflet du soleil
        { float gris = max(material.diffuseColor.g, 0.02); directLight.color *= (0.17 + 0.83 * gris) / gris; }
      #endif
      #ifdef PAPIER_FIN // une feuille est mince : la lumière la traverse, elle s'allume entière
        directLight.direction = normalize(mix(directLight.direction, geometryNormal, 0.36));
        { float gris = max(material.diffuseColor.g, 0.02); directLight.color *= (0.36 + 0.64 * gris) / gris; }
      #endif
    #endif
  `);
  // Là où l'orange frappe, il remplace le gris au lieu de s'y délaver.
  THREE.ShaderChunk.lights_fragment_end += `
    { vec3 d = reflectedLight.directDiffuse;
      float q = max(d.r - d.b, 0.0), o = smoothstep(0.03, 0.15, q); // trop faible, l'orange vire au brun : on le coupe
      vec3 neutre = vec3(d.b), soleil = chromieDuLevant(vViewPosition, q) * min(q * 1.35, 1.15);
      reflectedLight.directDiffuse = neutre * (1.0 - 0.92 * o) + soleil * o;
      reflectedLight.directSpecular = vec3(reflectedLight.directSpecular.b);
      reflectedLight.indirectDiffuse *= 1.0 - 0.92 * o; }
  `;
}

const uniformes = { uVent: { value: 0 }, uTemps: { value: 0 }, uEntree: { value: 1 } };

// --- Papier ---------------------------------------------------------------
function grainPapier() {
  const n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'), im = g.createImageData(n, n), r = alea(91);
  for (let i = 0; i < n * n; i++) {
    const v = 128 + (r() - 0.5) * 90;
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  g.lineWidth = 0.6;
  for (let i = 0; i < 420; i++) { // fibres
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.28)';
    const x = r() * n, y = r() * n, a = r() * TAU, l = 5 + r() * 16;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.8, 0.8);
  return t;
}

// Assemble des triangles à facettes nettes : du papier plié, jamais lissé.
function facettes(tris, couleurs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flat().flatMap((v) => [v[0], v[1]]), 2));
  if (couleurs) g.setAttribute('color', new THREE.Float32BufferAttribute(couleurs.flatMap((c) => Array(9).fill(c)), 3));
  g.computeVertexNormals();
  return g;
}

// --- Relief : une seule grande feuille pliée ----------------------------------
// Au pied de l'arbre, la butte est parfaitement ronde : les racines s'y posent toutes à la même hauteur.
let zCam = 32; // distance de l'objectif, fixée à la création
const cloche = (x, z, cx, cz, lx, lz) => Math.exp(-(((x - cx) / lx) ** 2) - ((z - cz) / lz) ** 2);
function sol(x, z) {
  const d = Math.hypot(x, z), loin = doux((d - 4.6) / 4);
  const butte = -0.8 * (1 - Math.exp(-((d / 7) ** 2)));
  if (!loin) return butte;
  return butte + loin * (
    4.6 * cloche(x, z, -20.5, -3, 9, 14)           // versant de gauche
    + 9.4 * cloche(x, z, 20.5, -4, 8.6, 14)        // versant de droite, plus raide
    + 1.15 * cloche(x, z, -2, zCam - 7, 26, 7.5)         // talus du premier plan
    + (6.0 + 0.8 * Math.sin(z * 0.23 + 1) + 1.45 * doux((z - 34) / 14)) * doux((z + 32) / 10) * Math.exp(-(((x + 41) / 4.5) ** 2)) // crête hors champ : c'est elle qui découpe l'ombre du soir
    + 0.17 * Math.sin(x * 0.55 + z * 0.21) + 0.13 * Math.sin(z * 0.71 - x * 0.33) + 0.06 * Math.sin(x * 1.3 + z * 0.9));
}

function relief3D() {
  const r = alea(SEED * 5), pas = 0.85, x0 = -48, x1 = 48, z0 = -36, z1 = 74, nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas), P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (i + (r() - 0.5) * 0.7) * pas, z = z0 + (j + (r() - 0.5) * 0.7) * pas, d = Math.hypot(x, z);
    P.push([x, sol(x, z) + (r() - 0.5) * mix(0.03, 0.26, doux((d - 3) / 8)), z]);
  }
  const tris = [], tons = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1];
    if (r() > 0.5) tris.push([a, c, b], [b, c, d]); else tris.push([a, c, d], [a, d, b]);
    const ombre = a[2] > zCam - 16 ? 0.42 : 0.68; // sous l'herbe haute, le papier est dans l'ombre
    tons.push((0.40 + r() * 0.12) * ombre, (0.40 + r() * 0.12) * ombre);
  }
  const m = new THREE.Mesh(facettes(tris, tons), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.material.shadowSide = THREE.DoubleSide;
  m.castShadow = m.receiveShadow = true;
  return m;
}

// --- Lointains : cinq plans de collines pliées, de plus en plus pâles, la brume au creux ---
// z de la crête, profondeur du versant, hauteur, longueur d'onde, ton (0 noir, 1 blanc), contraste des plis
const PLANS = [
  { z: -44, p: 15, h: 4.2, l: 8.6, ton: 0.37, c: 0.26, ph: 5.6 },
  { z: -64, p: 20, h: 7.4, l: 11.5, ton: 0.49, c: 0.21, ph: 2.5 },
  { z: -90, p: 25, h: 11.4, l: 16, ton: 0.60, c: 0.15, ph: 0.3 },
  { z: -126, p: 32, h: 16.5, l: 22, ton: 0.69, c: 0.10, ph: 3.6 },
  { z: -172, p: 40, h: 23, l: 31, ton: 0.765, c: 0.055, ph: 1.2 },
];
// Végétation des collines : bosquets, haies, arbres isolés et herbes hautes. Chaque feuille est un petit losange plié.
// `arbres` : nombre par colline ; `haut` : leur taille ; `herbes` : brins par colline.
// Le chêne reste seul au centre : rien ne pousse dans son axe (`DEGAGE`), et tout reste petit et pâle sur les côtés.
const VEGETATION = [
  { arbres: 5, haut: 1.5, feuilles: 380, herbes: 11000 },
  { arbres: 18, haut: 2.0, feuilles: 300, herbes: 10000 },
  { arbres: 26, haut: 2.5, feuilles: 200, herbes: 11000 },
  { arbres: 30, haut: 2.7, feuilles: 120, herbes: 9000 },
  { arbres: 32, haut: 3.0, feuilles: 80, herbes: 6000 },
];
const DEGAGE = [0.215, 0.30], PALEUR = 0.6; // de l'axe du tronc vers les bords : vide, puis de plus en plus planté ; contraste des arbres
const BOSQUETS = [-0.41, -0.34, -0.275, 0.27, 0.32]; // où ils se serrent, vus de l'objectif (0 = derrière le tronc)
function vegetation(o, k, hauteur, teinter, jour, petit) {
  const r = alea(SEED * 211 + k), V = VEGETATION[k], q = petit ? 0.5 : 1, dist = 30 - o.z;
  const pos = [], col = [];
  const tri = (a, b, c, t) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 9; i++) col.push(t); };
  const alentour = () => r() + r() + r() - 1.5;

  const voile = (t, y) => teinter(t, y, 0.55); // les arbres percent la brume mieux que le sol
  const arbre = (x, f, h, elance) => {
    const y0 = hauteur(x, f) - 0.05, z0 = o.z + f * o.p, C = o.c * PALEUR, sombre = o.ton - C * 0.62 - 0.012 + (r() - 0.5) * C * 0.35;
    const large = h * (elance ? 0.17 + r() * 0.05 : 0.40 + r() * 0.16), pied = h * (elance ? 0.06 : 0.05 + r() * 0.10), penche = (r() - 0.4) * h * 0.10;
    // Tronc et charpentières : on les voit dans les trouées
    const bois = voile(sombre - C * 0.35, y0), w = h * 0.026;
    tri([x - w, y0 - 0.2, z0], [x + w, y0 - 0.2, z0], [x + penche * 0.6, y0 + h * 0.72, z0], bois);
    if (!elance) for (const c of [-1, 1]) tri([x - w * 0.5, y0 + pied * 0.9, z0], [x + w * 0.5, y0 + pied * 0.8, z0], [x + c * large * (0.5 + r() * 0.3), y0 + h * (0.5 + r() * 0.2), z0], bois);
    // Couronne : plusieurs masses inégales, couvertes de feuilles une à une
    const lobes = Array.from({ length: elance ? 4 : 6 + Math.floor(r() * 4) }, (_, i, ) => {
      const a = r() * TAU, u = r(), e = elance ? 0.1 : Math.sqrt(1 - u * 0.75) * 0.62;
      return { x: Math.cos(a) * large * e + penche * u, y: pied + (h - pied) * (elance ? 0.16 + i * 0.22 : 0.17 + u * 0.57), z: Math.sin(a) * large * e, r: large * (elance ? 1 - i * 0.16 : 0.44 + r() * 0.24), v: elance ? 1.5 : 0.80 };
    });
    const nb = Math.round(V.feuilles * q * (elance ? 0.5 : 1) * (0.5 + 0.5 * h / V.haut)), t0 = h * 0.052 * Math.sqrt(300 / Math.max(60, V.feuilles * q));
    for (let i = 0; i < nb; i++) {
      const l = lobes[Math.floor(r() * lobes.length)], a = r() * TAU, u = r() * 1.7 - 0.7, s = Math.sqrt(1 - u * u), R = l.r * (0.72 + 0.36 * Math.sqrt(r()));
      const nx = Math.cos(a) * s, nz = Math.sin(a) * s, px = x + l.x + nx * R, py = y0 + l.y + u * R * l.v, pz = z0 + l.z + nz * R;
      const lum = (nx + alentour() * 0.45) * jour.x + (u + alentour() * 0.35) * jour.y + nz * jour.z, bas = doux((py - y0 - pied) / (h * 0.6));
      const t = sombre + (lum * 0.62 + bas * 0.42 - 0.22) * C * 1.25;
      const b = r() * TAU, c = t0 * (0.7 + r() * 0.7), dx = Math.cos(b) * c, dy = Math.sin(b) * c, m = 0.36 + r() * 0.16, zz = alentour() * c;
      const A = [px - dx, py - dy, pz], B = [px + dx, py + dy, pz + zz];
      tri(A, B, [px - dy * m, py + dx * m, pz + zz * 0.5], voile(t + C * 0.10, y0));
      tri(A, B, [px + dy * m, py - dx * m, pz + zz * 0.5], voile(t - C * 0.12, y0)); // l'autre moitié du pli
    }
  };

  const bord = dist * 0.60, ecart = (x) => doux((Math.abs(x) / dist - DEGAGE[0]) / (DEGAGE[1] - DEGAGE[0]));
  const plante = (x, f, h, e) => { const c = ecart(x); if (Math.abs(x) < bord && f >= 0 && f < 0.8 && c > 0.02 && r() < 0.25 + c) arbre(x, f, h * mix(0.6, 1, c), e); };
  let reste = Math.round(V.arbres * (petit ? 0.7 : 1));
  const hautAlea = () => V.haut * (0.50 + 0.62 * Math.pow(r(), 0.8));
  // Bosquets serrés, le plus souvent sur la crête ou juste dessous
  const centres = BOSQUETS.filter(() => r() < 0.8).map((c) => ({ x: (c + (r() - 0.5) * 0.06) * dist, f: r() < 0.6 ? 0.01 + r() * 0.05 : 0.10 + r() * 0.30, n: 3 + Math.floor(r() * 4), l: V.haut * (0.7 + r() * 0.9) }));
  for (const c of centres) for (let i = 0; i < c.n && reste > 0; i++, reste--) plante(c.x + alentour() * c.l * 1.5, Math.max(0, c.f + alentour() * 0.035), hautAlea(), false);
  // Sous-bois : des buissons bas au pied des bosquets, et semés sur les pentes
  for (const c of centres) for (let i = 0; i < c.n; i++) plante(c.x + alentour() * c.l * 2.0, Math.max(0, c.f + 0.01 + alentour() * 0.04), V.haut * (0.16 + r() * 0.20), false);
  for (let i = 0; i < 12 * q; i++) plante((r() - 0.5) * 2 * bord, 0.02 + Math.pow(r(), 1.3) * 0.5, V.haut * (0.13 + r() * 0.22), false);
  // Haies : elles descendent les pentes en suivant le relief
  for (let i = 0; i < 2 && reste > 0; i++) {
    let x = (r() - 0.5) * bord * 1.8, f = r() * 0.06; const sens = (r() < 0.5 ? -1 : 1) * V.haut * (0.42 + r() * 0.3), n = 7 + Math.floor(r() * 7);
    for (let j = 0; j < n && reste > 0; j++) { if (r() > 0.14) { plante(x, f, V.haut * (0.22 + 0.26 * r() + (r() > 0.82 ? 0.4 : 0)), false); if (j % 2) reste--; } x += sens * (0.7 + r() * 0.6); f += 0.012 + r() * 0.030; }
  }
  // Arbres isolés et quelques peupliers
  while (reste-- > 0) { const e = r() < 0.12; plante((r() - 0.5) * 2 * bord, Math.pow(r(), 1.6) * 0.55, hautAlea() * (e ? 1.15 : 0.85), e); }
  // Herbes hautes et broussailles : elles cassent le lisse des pentes et la ligne de crête
  const touffe = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.55 + z * 0.9 + 2 * Math.sin(x * 0.21 + k));
  for (let i = 0; i < V.herbes * q; i++) {
    const x = (r() - 0.5) * 2 * bord, f = Math.pow(r(), 1.35) * 0.85, z = o.z + f * o.p, n = touffe(x, z);
    if (r() > 0.25 + 0.75 * n) continue;
    const y = hauteur(x, f), h = o.h * 0.018 + (0.10 + 0.34 * r() * n) * 0.62, w = h * (0.13 + r() * 0.16), t = o.ton + (r() - 0.64) * o.c * mix(0.45, 0.95, ecart(x));
    tri([x - w, y - 0.06, z], [x + w, y - 0.06, z], [x + h * (0.10 + r() * 0.45), y + h, z], teinter(t, y));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  return g;
}

function vallons(petit) {
  const g = new THREE.Group(), BRUME = 0.825, jour = new THREE.Vector3(-0.80, 0.52, 0.30).normalize();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  PLANS.forEach((o, k) => {
    const r = alea(SEED * 101 + k), larg = (60 - o.z) * 0.95, nx = 190, nz = 15, P = [];
    // Grandes ondulations lentes, dissymétriques : une pente longue, une pente courte.
    const crete = (x) => { const t = x / o.l + o.ph, w = t + 0.45 * Math.sin(t); return o.h * (0.16 + 0.50 * (0.5 + 0.5 * Math.sin(w)) + 0.30 * (0.5 + 0.5 * Math.sin(t * 0.47 + 1.3 + k * 1.9)) + 0.045 * Math.sin(t * 2.7 + 2)); };
    const hauteur = (x, f) => {
      const eperon = Math.sin((x / o.l) * 1.9 + o.ph * 2 + f * 1.9) * 0.62 + Math.sin((x / o.l) * 3.7 - f * 2.6 + k) * 0.30; // croupes et vallons du versant
      return mix(crete(x + f * o.l * 0.7), -2.4, Math.pow(f, 1.25)) + eperon * o.h * 0.23 * Math.sin(f * Math.PI);
    };
    const teinter = (t, y, brume = 0.70) => Math.pow(mix(borne(t, 0.05, 1), BRUME, (1 - doux((y + 1.2) / (o.h * 0.66))) * brume), 2.2); // la brume dort au fond
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const v = j / nz, x = (((i + (j ? (r() - 0.5) * 0.7 : 0)) / nx) * 2 - 1) * larg, f = borne(v + (j && j < nz ? (r() - 0.5) * 0.05 : 0));
      P.push([x, hauteur(x, f), o.z + f * o.p]);
    }
    const tris = [], tons = [];
    const poser = (a, b, c) => {
      A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); N.crossVectors(A, B).normalize();
      const y = (a[1] + b[1] + c[1]) / 3;
      const t = o.ton + (N.dot(jour) - 0.50) * o.c * 1.7 + (r() - 0.5) * o.c * 0.16;
      tris.push([a, b, c]); tons.push(teinter(t, y));
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1];
      if (r() > 0.5) { poser(a, c, b); poser(b, c, d); } else { poser(a, c, d); poser(a, d, b); }
    }
    const m = new THREE.Mesh(facettes(tris, tons), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    const v = new THREE.Mesh(vegetation(o, k, hauteur, teinter, jour, petit), m.material);
    v.frustumCulled = false;
    g.add(m, v);
  });
  return g;
}

// --- Ramure : elle pousse vers la lumière (colonisation de l'espace) -----------
// Des points sont semés dans le volume de la couronne ; les branches avancent vers eux et se divisent.
// Le tronc n'est pas droit : il penche et se tord un peu.
const fil = (y) => { const k = borne(y / 1.2); return [k * (0.05 * y + 0.10 * Math.sin(y * 1.9)), k * 0.09 * Math.sin(y * 1.5 + 0.8)]; };

// La couronne est construite près du sol, puis portée à sa hauteur par le tronc : `hausse` règle la longueur du fût.
const HAUSSE = REGLAGES.tronc.hausse, COL = 0.85 + HAUSSE;
const axeTronc = (y) => {
  if (y >= COL) return fil(y - HAUSSE);
  const t = borne(y / COL), [x, z] = fil(0.85), c = Math.sin(t * Math.PI);
  return [x * t * t + 0.24 * c * Math.sin(t * 4.4 + 0.3), z * t * t - 0.12 * c];
};
// Rayon du fût : large au pied, resserré aux deux tiers, évasé sous les charpentières.
const rayonTronc = (y) => { const t = borne(y / (0.98 + HAUSSE)); return 0.335 + 0.24 * Math.pow(1 - t, 2.6) + 0.055 * doux((t - 0.72) / 0.28); };

// Dôme de la couronne : plein et rond, plus bas à gauche qu'à droite, au bord irrégulier.
const bord = (a) => 1.68 + 0.40 * Math.cos(a - 0.2) + 0.17 * Math.sin(3 * a + 1) + 0.13 * Math.sin(7 * a);
const ampleur = (a) => 1 + 0.05 * Math.sin(a + 2.6) + 0.05 * Math.sin(3 * a + 0.4) + 0.03 * Math.sin(5 * a);
// 1 à la surface du dôme, 0 au centre
const profondeur = (p) => {
  const a = Math.atan2(p.z, p.x), y0 = bord(a) + 0.35, k = ampleur(a), D = REGLAGES.dome;
  return Math.hypot(p.x / (D.x * k), p.z / (D.z * k), (p.y - HAUSSE - y0) / (D.sommet - y0));
};

function squelette() {
  const r = alea(SEED * 7 + 3), { attracteurs, pas, portee, prise } = REGLAGES.ramure;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), n = [], D0 = V(0, 1, 0);
  const ajouter = (p, parent) => { n.push({ p, parent, enfants: [], r: 0, basse: parent >= 0 && n[parent].basse }); if (parent >= 0) n[parent].enfants.push(n.length - 1); return n.length - 1; };
  const hasard = (k) => V((r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k);

  // Volume : large, bas, irrégulier, avec des vides entre les masses.
  const masses = [], N = 140, D = REGLAGES.dome;
  for (let k = 0; k < N; k++) {
    const u = mix(-0.09, 0.985, (k + 0.5) / N), a = k * 2.39996 + (r() - 0.5) * 0.35, q = Math.sqrt(1 - u * u);
    if (r() < 0.07) continue; // petites trouées
    const y0 = bord(a) + 0.35, e = ampleur(a) * (0.80 + r() * 0.13), t = 0.52 + r() * 0.34;
    masses.push({ c: V(Math.cos(a) * q * D.x * e, y0 + u * (D.sommet - y0) * (0.84 + r() * 0.09), Math.sin(a) * q * D.z * e), t: V(1.15 * t, 0.72 * t, 1.15 * t) });
  }
  // Le bout de la longue branche basse, à droite
  for (const [x, y, z, t] of [[3.0, 1.35, 0.4, 0.34], [3.9, 1.25, 1.0, 0.50], [4.7, 1.45, 0.4, 0.46], [5.3, 1.75, 1.0, 0.40]]) masses.push({ c: V(x, y, z), t: V(t * 1.25, t * 0.85, t * 1.2) });

  // Tronc puis charpentières tortueuses
  const surFil = (y) => { const [x, z] = fil(y); return V(x, y, z); };
  let axe = ajouter(surFil(0.85), -1);
  const fut = [axe];
  for (let k = 1; k < 8; k++) fut.push(axe = ajouter(surFil(0.85 + k * 0.15), axe));
  const charpentes = [];
  const pousser = (i, d, pas2, nb, cible, noise) => {
    charpentes.push(n.length);
    for (let s = 0; s < nb; s++) { d.add(hasard(noise)); d.y += (cible(s) - d.y) * 0.3; d.normalize(); i = ajouter(n[i].p.clone().addScaledVector(d, pas2), i); }
  };
  // La branche basse : elle part à droite, plonge, serpente et se relève
  pousser(fut[1], V(0.95, 0.35, 0.22), 0.19, 24, (s) => (s < 4 ? 0.28 : s < 9 ? -0.32 : s < 14 ? 0.05 : s < 19 ? -0.10 : 0.35), 0.30);
  for (let i = charpentes[0] + 5; i < n.length; i++) n[i].basse = true;
  // Les autres charpentières rayonnent, des plus basses aux plus dressées
  const el0 = [0.30, 0.75, 0.22, 0.95, 0.42, 0.68, 0.26, 0.88, 0.50, 1.05];
  for (let k = 0; k < el0.length; k++) {
    const a = 0.75 + (k / el0.length) * (TAU - 0.5) + (r() - 0.5) * 0.3, el = el0[k];
    const m = Math.sin(el);
    pousser(fut[2 + (k * 3) % 6], V(Math.cos(a) * Math.cos(el), m + 0.25, Math.sin(a) * Math.cos(el)).normalize(), 0.18, 15, (s) => (s < 9 ? m : m * 0.72), 0.36);
  }
  for (const sens of [1, -1]) pousser(axe, V(0.4 * sens, 1, 0.3 * sens), 0.18, 15, () => 0.88, 0.40);

  const poids = masses.map((m) => Math.pow(m.t.x * m.t.y * m.t.z, 2 / 3)), somme = poids.reduce((a, b) => a + b);
  let vivants = [];
  masses.forEach((m, k) => {
    for (let i = 0; i < (attracteurs * poids[k]) / somme; i++) {
      const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), R = 0.45 + 0.55 * Math.sqrt(r());
      const p = V(q * Math.cos(a) * R * m.t.x + m.c.x, u * R * m.t.y + m.c.y, q * Math.sin(a) * R * m.t.z + m.c.z);
      vivants.push({ p, i: 0, d: Infinity, basse: k >= masses.length - 4 });
    }
  });
  for (let i = 0; i < 420; i++) { // quelques appels à l'intérieur : la charpente se ramifie avant la surface
    const a = r() * TAU, u = 0.1 + r() * 0.85, q = Math.sqrt(1 - u * u), e = 0.38 + r() * 0.32, y0 = bord(a) + 0.35;
    vivants.push({ p: V(Math.cos(a) * q * D.x * e, y0 + u * (D.sommet - y0) * e, Math.sin(a) * q * D.z * e), i: 0, d: Infinity });
  }
  const approcher = (de) => { for (const a of vivants) for (let i = de; i < n.length; i++) { if (!!a.basse !== !!n[i].basse) continue; const d = a.p.distanceToSquared(n[i].p); if (d < a.d) { a.d = d; a.i = i; } } };
  approcher(0);
  const vers = V(0, 0, 0);
  for (let tour = 0; tour < 90 && vivants.length; tour++) {
    const appel = new Map(), de = n.length;
    for (const a of vivants) if (a.d < portee * portee) {
      vers.subVectors(a.p, n[a.i].p).normalize();
      if (appel.has(a.i)) appel.get(a.i).add(vers); else appel.set(a.i, vers.clone());
    }
    for (const [i, d] of appel) {
      if (n[i].enfants.length > 2) continue;
      if (n[i].parent >= 0) d.normalize().addScaledVector(vers.subVectors(n[i].p, n[n[i].parent].p).normalize(), 0.55);
      const p = n[i].p.clone().addScaledVector(d.normalize().add(hasard(0.55)).normalize(), pas);
      if (n[i].enfants.every((e) => n[e].p.distanceToSquared(p) > 0.004)) ajouter(p, i);
    }
    if (n.length === de) break;
    approcher(de);
    vivants = vivants.filter((a) => a.d > prise * prise);
  }

  for (let i = n.length - 1; i >= 0; i--) { // section : somme des rameaux portés
    let q = 0; for (const e of n[i].enfants) q += Math.pow(n[e].r, 2.02);
    n[i].r = q ? Math.pow(q, 1 / 2.02) : 0.0065;
  }
  for (let k = 0, i = charpentes[0]; i < charpentes[1]; i++, k++) n[i].r = Math.max(n[i].r, mix(0.115, 0.022, k / 24));
  const suite = (i) => n[i].enfants.reduce((m, e) => (m < 0 || n[e].r > n[m].r ? e : m), -1);
  const chaines = [], pile = [0];
  while (pile.length) {
    const debut = pile.pop(), c = n[debut].parent >= 0 ? [n[debut].parent, debut] : [debut];
    for (let i = debut; ;) { const m = suite(i); if (m < 0) break; for (const e of n[i].enfants) if (e !== m) pile.push(e); c.push(m); i = m; }
    if (c.length > 1 && n[c[c.length - 1]].p.y > 0.7 && (n[c[c.length - 1]].p.y > 2 || Math.hypot(n[c[c.length - 1]].p.x, n[c[c.length - 1]].p.z) > 2)) chaines.push(c); // on élague les rameaux nus du tronc
  }
  const voies = charpentes.map((i) => { const v = [i]; for (let m = suite(i); m >= 0 && v.length < 30; m = suite(m)) v.push(m); return v; }).filter((v) => v.length > 9);
  for (const o of n) o.p.y += HAUSSE;
  for (const m of masses) m.c.y += HAUSSE;
  return { n, chaines, voies, masses };
}

// --- Tronc, racines et branches : des lamelles continues ---------------------
function lamelles(grain, sq) {
  const r = alea(SEED * 13 + 1), N = REGLAGES.tronc.lamelles;
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const T = new THREE.Vector3(), B = new THREE.Vector3(), Nn = new THREE.Vector3(), ref = new THREE.Vector3(), P = new THREE.Vector3();
  const cyl = (rad, a, y) => new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);

  const surSol = (d, a, h) => { const v = cyl(d, a, 0); v.y = sol(v.x, v.z) + h; return v; };

  const ruban = (pts, largeur, face, tranche, haut, S = 116, epais = () => 0.034) => {
    const courbe = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), anneaux = [];
    for (let i = 0; i <= S; i++) {
      const s = i / S;
      courbe.getPointAt(s, P); courbe.getTangentAt(s, T);
      ref.set(P.x, 0, P.z).normalize();
      ref.y = mix(1.4, -1.5, doux((s - 0.25) / 0.5)) * haut;
      Nn.copy(ref).addScaledVector(T, -ref.dot(T));
      if (Nn.lengthSq() < 1e-4) Nn.set(T.z, 0.01, -T.x);
      Nn.normalize();
      B.crossVectors(T, Nn).normalize();
      const w = largeur(s) * 0.5, ep = epais(s);
      const c = [[-w, ep], [w, ep], [w, 0], [-w, 0]].map(([b, n]) => P.clone().addScaledVector(B, b).addScaledVector(Nn, n));
      anneaux.push({ c, B: B.clone(), N: Nn.clone(), l: s * courbe.getLength() });
    }
    [[0, 1, 'N', 1, face], [1, 2, 'B', 1, tranche], [2, 3, 'N', -1, face], [3, 0, 'B', -1, tranche]].forEach(([a, b, axe, sg, ton]) => {
      const base = pos.length / 3;
      anneaux.forEach((o) => {
        for (const q of [a, b]) {
          const v = o.c[q], m = o[axe];
          pos.push(v.x, v.y, v.z); nor.push(m.x * sg, m.y * sg, m.z * sg);
          uv.push(q === a ? 0 : 0.15, o.l); col.push(ton, ton, ton);
        }
      });
      for (let i = 0; i < S; i++) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    });
  };

  const azimut = sq.voies.map((v) => { const q = sq.n[v[7]].p; return Math.atan2(q.z, q.x); });
  const ecartA = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  // Neuf racines maîtresses : les lamelles s'y rassemblent, les autres plongent au pied.
  const racines = Array.from({ length: 9 }, (_, k) => ({ a: (k / 9) * TAU + (r() - 0.5) * 0.45, l: 1.5 + r() * 1.9, o: (r() - 0.5) * 0.6 }));
  const cannele = (a, y) => 1 + (0.12 * Math.sin(3 * a + 0.8 + y * 0.9) + 0.07 * Math.sin(5 * a + 2 - y * 1.1) + 0.07 * Math.sin(a - 1 + y * 2.3)) * (1 - 0.35 * borne(y / COL));
  const fut = (rad, a, y) => { const v = cyl(rad * cannele(a, y), a, y), [x, z] = axeTronc(y); v.x += x; v.z += z; return v; };
  for (let j = 0; j < N; j++) {
    const a = (j / N) * TAU + (r() - 0.5) * 0.09, couche = j % 3, e = couche * 0.05;
    const rc = racines.reduce((m, q) => (ecartA(a, q.a) < ecartA(a, m.a) ? q : m)), longue = r() < 0.66, tors = 0.38 + (r() - 0.5) * 0.4;
    const R = longue ? rc.l * (0.62 + r() * 0.38) : 0.8 + r() * 0.35;
    const vers = (k) => { const d = Math.atan2(Math.sin(rc.a - a), Math.cos(rc.a - a)); return longue ? a + d * k + (r() - 0.5) * 0.05 : a; };
    // Chaque lamelle monte de la racine jusque dans une charpentière.
    const f = a + tors * 0.9, k = r() > 0.9 ? sq.voies.length - 1 : azimut.reduce((m, b, q) => (ecartA(f, b) < ecartA(f, azimut[m]) ? q : m), 0);
    const voie = sq.voies[k], long = 10 + Math.floor(r() * 16), rad = cyl(1, f, 0).add(new THREE.Vector3(0, (r() - 0.5) * 1.6, 0));
    const suite = [];
    for (let q = 3; q < Math.min(long, voie.length - 1); q += 3) {
      const o = sq.n[voie[q]].p, t = sq.n[voie[q + 1]].p.clone().sub(o).normalize(), u = rad.clone().addScaledVector(t, -rad.dot(t)).normalize();
      suite.push(o.clone().addScaledVector(u, sq.n[voie[q]].r * 0.95 + 0.012 + e * 0.22));
    }
    const pts = [
      surSol(R, vers(0.95) + rc.o, -0.14),
      surSol(R * 0.88, vers(0.92) + rc.o * 0.7, 0.09),
      surSol(R * 0.68, vers(0.85) + rc.o * 0.15, 0.13 + e * 0.6),
      surSol(Math.max(0.64, R * 0.42), vers(0.62) - rc.o * 0.2, 0.15 + e),
      fut(rayonTronc(0.3) + 0.03 + e, a + 0.02, 0.32 + r() * 0.1),
      ...[0.2, 0.32, 0.45, 0.58, 0.72, 0.86, 1].map((t) => fut(rayonTronc(t * (0.98 + HAUSSE)) + e + (r() - 0.5) * 0.02, a + tors * 1.1 * t + (r() - 0.5) * 0.05, t * (0.98 + HAUSSE))),
      ...suite,
    ];
    const lb = 0.075 + r() * 0.085, u = r();
    const face = u > 0.93 ? 0.42 : u > 0.72 ? 0.17 : u > 0.4 ? 0.055 : 0.022;
    ruban(pts, (s) => lb * (0.05 + 0.95 * doux(s / 0.16)) * mix(1.5, 1, doux((s - 0.15) / 0.25)) * mix(1, 0.03, doux((s - 0.62) / 0.38)), face, face > 0.5 ? 0.9 : 0.36, 1);
  }
  // Branches et rameaux
  for (const c of sq.chaines) {
    const pts = c.map((i) => sq.n[i].p), ray = (s) => { const x = s * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x)); return Math.min(mix(sq.n[c[i]].r, sq.n[c[i + 1]].r, x - i), sq.n[c[1]].r * 1.05); };
    const gros = sq.n[c[1]].r, u = r();
    ruban(pts, (s) => ray(s) * 2.3, gros > 0.03 ? (u > 0.6 ? 0.13 : 0.035) : 0.02, gros > 0.02 ? 0.3 : 0.1, 1, Math.max(2, Math.round(c.length * 1.3)), (s) => ray(s) * 1.5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, bumpMap: grain, bumpScale: 1.6 }));
  m.material.defines.ECORCE = '';
  m.castShadow = m.receiveShadow = true;
  const coeur = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.5 + HAUSSE, 20, 20), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }));
  { const q = coeur.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i) + 0.45 + HAUSSE / 2, [x, z] = axeTronc(y), k = rayonTronc(y) * 0.74; q.setXYZ(i, q.getX(i) * k + x, y, q.getZ(i) * k + z); } }
  coeur.castShadow = true;
  const g = new THREE.Group();
  g.add(m, coeur);
  return g;
}

// --- Prairie : des brins fins, un pli dans la longueur, couchés par le vent ------
function brin(courbure, fin) {
  const rangs = (fin ? [0, 0.38, 0.72, 1] : [0, 0.52, 1]).map((t) => [t, 0.5 * (1 - t * t * 0.6) * (t < 1 ? 1 : 0), courbure * t * t]);
  const pos = [], nor = [], col = [];
  const sommet = (sg, k) => { const [y, w, x] = rangs[k]; return sg ? [x + sg * w, y, -Math.abs(w) * 0.6] : [x, y, 0]; };
  const teinte = (k, sg) => mix(0.16, 1, Math.pow(rangs[k][0], 0.8)) * (sg > 0 ? 0.62 : 1); // pied sombre, pointe claire, un pan à l'ombre
  const tri = (sg, l) => l.forEach(([q, k]) => { pos.push(...sommet(q, k)); const n = [sg * 0.42, 0.75, 0.5], h = Math.hypot(...n); nor.push(...n.map((v) => v / h)); col.push(...Array(3).fill(teinte(k, sg))); });
  for (const sg of [-1, 1]) { const f = rangs.length - 1; for (let k = 0; k < f; k++) { tri(sg, [[sg, k], [0, k], [0, k + 1]]); if (k < f - 1) tri(sg, [[sg, k], [0, k + 1], [sg, k + 1]]); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.userData.courbure = courbure;
  return g;
}

const nappe = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.9 + z * 0.5 + 1) + 0.25 * Math.sin(z * 1.3 - x * 0.6 + Math.sin(x * 0.4) * 2);

// `lieu` propose un point [x, z] ou rien ; `taille` donne [largeur, hauteur] du brin.
function prairie(total, lieu, taille, fin, graine, terrain = sol) {
  const g = new THREE.Group(), r = alea(SEED * 31 + graine);
  const lots = [0.20, 0.38, 0.62].map((c) => ({ geo: brin(c, fin), m: [], t: [], a: [] }));
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  for (let i = 0; i < total;) {
    const q = lieu(r);
    if (!q) continue;
    const [x, z] = q, n = nappe(x, z), [w, h] = taille(r, n, x, z), l = lots[Math.floor(r() * 3)];
    o.position.set(x, terrain(x, z) - 0.08, z);
    o.rotation.set((r() - 0.5) * 0.5, (r() - 0.5) * 1.9, -0.06 - r() * 0.36); // le vent vient de la gauche
    o.scale.set(w, h, w * 0.9);
    o.updateMatrix();
    l.m.push(...o.matrix.elements);
    const u = r(), ton = borne(0.20 + n * 0.34 + (u > 0.9 ? 0.42 : u < 0.2 ? -0.18 : (u - 0.5) * 0.3), 0.05, 0.95);
    l.t.push(ton, ton, ton); l.a.push(r() * TAU, h, x);
    i++;
  }
  for (const l of lots) {
    const nb = l.m.length / 16, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    l.geo.setAttribute('aBrin', new THREE.InstancedBufferAttribute(new Float32Array(l.a), 3));
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniformes);
      sh.vertexShader = 'attribute vec3 aBrin; uniform float uVent, uTemps;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float largeurBrin = length(instanceMatrix[0].xyz);
          float pli = position.y * position.y;
          // penche dans le repère du brin, en unités de hauteur
          transformed.x = (position.x - COURBE * pli) + (COURBE * pli + uVent * pli * (0.35 + 0.35 * sin(uTemps * 3.2 - aBrin.z * 0.8 + aBrin.x * 0.25))) * aBrin.y / largeurBrin;`.replaceAll('COURBE', l.geo.userData.courbure.toFixed(3)));
    };
    mat.customProgramCacheKey = () => 'brin' + l.geo.userData.courbure + fin;
    const m = new THREE.InstancedMesh(l.geo, mat, nb);
    m.instanceMatrix.array.set(l.m);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.t), 3);
    m.receiveShadow = true; m.frustumCulled = false;
    m.userData.plein = nb;
    g.add(m);
  }
  return g;
}

// Trois semis : autour de l'arbre, sur les versants, et tout près de l'objectif.
function prairies(petit, zLoin = zCam) {
  const k = petit ? 0.36 : 1, lg = petit ? 1.5 : 1;
  const proche = prairie(Math.round(56000 * k), (r) => {
    const x = (r() - 0.5) * (petit ? 18 : 30), z = -9 + r() * 22, d = Math.hypot(x, z);
    return r() < mix(0.45, 1, doux((d - 0.9) / 3.0)) * mix(1, 0.12, doux((d - 8) / 7)) && [x, z];
  }, (r, n, x, z) => { const e = mix(0.55, 1, doux((Math.hypot(x, z) - 1) / 4)); return [(0.013 + r() * 0.012) * lg * mix(0.8, 1, e), (0.17 + 0.18 * n + Math.pow(r(), 2.2) * 0.30) * e]; }, true, 0);
  const versants = prairie(Math.round((zLoin > zCam + 5 ? 88000 : 64000) * k), (r) => {
    const x = (r() - 0.5) * (petit ? 32 : 74), z = -15 + r() * 48, d = Math.hypot(x, z);
    return r() < doux((d - 6) / 7) && Math.abs(x) < (zLoin - z) * (petit ? 0.5 : 0.66) && [x, z];
  }, (r, n) => [(0.023 + r() * 0.021) * lg, 0.20 + 0.24 * n + Math.pow(r(), 2) * 0.32], false, 1);
  const devant = prairie(petit ? 9000 : 22000, (r) => {
    const D = 2.2 + Math.pow(r(), 0.72) * 16, x = (r() - 0.5) * (D * 0.95 + 1.6);
    return [x, zCam - D];
  }, (r, n, x, z) => [0.016 + r() * 0.018, (0.28 + 0.24 * n + Math.pow(r(), 2.6) * 0.62) * mix(0.62, 1, doux((zCam - z - 2) / 5))], true, 2);
  devant.traverse((o) => o.layers.set(1));
  return { nets: [proche, versants], devant };
}

// --- Profondeur de champ : l'herbe toute proche est rendue à part puis floutée -----
function premierPlan(rendu) {
  const options = { type: THREE.HalfFloatType, depthBuffer: true }, A = new THREE.WebGLRenderTarget(2, 2, options), B = new THREE.WebGLRenderTarget(2, 2, { ...options, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  plan.frustumCulled = false; scene.add(plan);
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const flou = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    fragmentShader: `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main() { // plus l'herbe est basse dans l'image, plus elle est près, plus elle est floue
        float f = mix(1.0, 0.16, smoothstep(0.0, 0.30, vUv.y)); vec4 c = vec4(0.0); float s = 0.0;
        for (int i = -7; i <= 7; i++) { float x = float(i) / 7.0, w = exp(-x * x * 2.6); c += texture2D(t, vUv + dir * x * f) * w; s += w; }
        gl_FragColor = c / s;
      }` });
  const pose = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, force: { value: 1 } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true,
    fragmentShader: `uniform sampler2D t; uniform float force; varying vec2 vUv;
      void main() { vec4 c = texture2D(t, vUv); float a = clamp(c.a, 0.0, 1.0);
        gl_FragColor = vec4(c.rgb / max(c.a, 0.0001), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a) * force;
      }` });
  const passe = (mat, cible) => { plan.material = mat; rendu.setRenderTarget(cible); rendu.render(scene, cam); };
  return {
    taille(l, h) { A.setSize(l, h); B.setSize(l, h); },
    rendre(monde, camera, force, ratio) {
      if (force <= 0) return;
      rendu.shadowMap.autoUpdate = false;
      rendu.setClearAlpha(0);
      camera.layers.set(1); rendu.setRenderTarget(A); rendu.clear(); rendu.render(monde, camera); camera.layers.set(0);
      rendu.setClearAlpha(1);
      for (const q0 of [0.030, 0.016]) {
        const q = q0 * Math.min(1, 0.32 + 0.5 / ratio);
        flou.uniforms.t.value = A.texture; flou.uniforms.dir.value.set(q * ratio, 0); passe(flou, B);
        flou.uniforms.t.value = B.texture; flou.uniforms.dir.value.set(0, q); passe(flou, A);
      }
      pose.uniforms.t.value = A.texture; pose.uniforms.force.value = force;
      const auto = rendu.autoClear; rendu.autoClear = false; passe(pose, null); rendu.autoClear = auto;
      rendu.shadowMap.autoUpdate = true;
    },
  };
}

// --- Grain de pellicule : neutre, posé sur toute l'image, ciel compris ----------------
function pellicule(rendu) {
  const n = 512, r = alea(4242), brut = new Float32Array(n * n), px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) brut[i] = r() + r() + r() + r() - 2; // presque gaussien
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { // les grains d'argent s'agglomèrent un peu
    const v = (a, b) => brut[((y + b + n) % n) * n + ((x + a + n) % n)], i = (y * n + x) * 4;
    const q = v(0, 0) * 1.0 + (v(1, 0) + v(-1, 0) + v(0, 1) + v(0, -1)) * 0.07;
    px[i] = px[i + 1] = px[i + 2] = borne(128 + q * 88, 0, 255); px[i + 3] = 255;
  }
  const t = new THREE.DataTexture(px, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const uni = { t: { value: t }, pas: { value: 1 }, force: { value: REGLAGES.pellicule.force }, expo: { value: 1 }, decal: { value: new THREE.Vector2() } };
  const tete = 'uniform sampler2D t; uniform float pas, force, expo; uniform vec2 decal; void main() { float g = (texture2D(t, gl_FragCoord.xy / (512.0 * pas) + decal).r - 0.502) * 2.0;';
  const commun = { uniforms: uni, depthTest: false, depthWrite: false, transparent: true, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }' };
  // 1. éclaircit et assombrit autour du ton (résultat = 2 × grain × image) ; 2. un léger voile dans les noirs, comme au tirage
  const tirage = new THREE.ShaderMaterial({ ...commun, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: tete + ' gl_FragColor = vec4(vec3(clamp(0.5 + g * force, 0.0, 1.0) * expo), 1.0); }' });
  const voile = new THREE.ShaderMaterial({ ...commun, blending: THREE.CustomBlending, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: tete + ' float a = max(0.0, 0.30 + g) * force * 0.62; gl_FragColor = vec4(vec3(a * 0.9), a); }' });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tirage), plan2 = new THREE.Mesh(plan.geometry, voile), h = alea(77);
  plan2.renderOrder = 1; plan.frustumCulled = plan2.frustumCulled = false; scene.add(plan, plan2);
  let vue = -1;
  return (temps, expo = 1) => {
    uni.expo.value = expo;
    const q = Math.floor(temps / 70); // une nouvelle vue 14 fois par seconde, seulement quand l'image bouge
    if (q !== vue) { vue = q; uni.decal.value.set(Math.floor(h() * n) / n, Math.floor(h() * n) / n); }
    uni.pas.value = Math.max(1, rendu.getPixelRatio() * REGLAGES.pellicule.taille);
    const auto = rendu.autoClear; rendu.autoClear = false; rendu.render(scene, cam); rendu.autoClear = auto;
  };
}

// --- Feuillage : des milliers de petites feuilles, en bouquets au bout des rameaux -
// Demi-contour d'une feuille de chêne : pétiole en bas, lobes arrondis, pointe en haut (longueur 1).
const LOBES = [
  [0.012, 0], [0.018, 0.06], [0.075, 0.105], [0.082, 0.15], [0.05, 0.185],
  [0.115, 0.225], [0.172, 0.285], [0.158, 0.335], [0.078, 0.345],
  [0.165, 0.395], [0.245, 0.475], [0.232, 0.53], [0.105, 0.522],
  [0.205, 0.585], [0.29, 0.675], [0.268, 0.735], [0.12, 0.7],
  [0.185, 0.775], [0.225, 0.855], [0.188, 0.9], [0.09, 0.865],
  [0.105, 0.935], [0.066, 0.985], [0, 1],
];
const NERVURES = [[0.17, 0.155, 0.31], [0.32, 0.222, 0.50], [0.48, 0.262, 0.70], [0.66, 0.196, 0.875]];
const relief = (x, y) => -Math.abs(x) * 0.55 - 0.26 * y * y;

function modeleFeuille(points) {
  const pts = new THREE.SplineCurve(LOBES.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(points);
  const demi = [...pts, new THREE.Vector2(0, 0.66), new THREE.Vector2(0, 0.33)];
  const tris = THREE.ShapeUtils.triangulateShape(demi, []), faces = [], trait = [];
  const v = (p, sg) => [p.x * sg, p.y, relief(p.x, p.y)];
  for (const sg of [1, -1]) {
    for (const [a, b, c] of tris) faces.push(sg > 0 ? [v(demi[a], sg), v(demi[b], sg), v(demi[c], sg)] : [v(demi[a], sg), v(demi[c], sg), v(demi[b], sg)]);
    for (const [y0, x1, y1] of NERVURES) trait.push([[0, y0 - 0.016, relief(0, y0) + 0.012], [x1 * sg, y1, relief(x1, y1) + 0.012], [0, y0 + 0.016, relief(0, y0) + 0.012]]);
  }
  for (let i = 0; i < 3; i++) { // nervure centrale et pétiole
    const y0 = -0.16 + i * 0.36, y1 = y0 + 0.36, w = (y) => 0.02 * (1 - Math.max(0, y) * 0.85), z = (y) => relief(0, Math.max(0, y)) + 0.014;
    const a = [-w(y0), y0, z(y0)], b = [w(y0), y0, z(y0)], c = [w(y1), y1, z(y1)], d = [-w(y1), y1, z(y1)];
    trait.push([a, b, c], [a, c, d]);
  }
  return { faces: facettes(faces), trait: facettes(trait) };
}

// Le vent et l'éclosion se calculent sur la carte graphique, feuille par feuille.
function animee(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformes);
    const tete = `attribute vec3 aFeuille; uniform float uVent, uTemps, uEntree;
      float eclos() { float e = clamp((uEntree - aFeuille.z * 0.5) / 0.5, 0.0, 1.0); return 1.0 - pow(1.0 - e, 3.0); }
      vec3 plier(vec3 p) {
        float a = uVent * aFeuille.y * (sin(uTemps * 4.6 + aFeuille.x * 0.6) * 0.42 + sin(uTemps * 10.0 + aFeuille.x * 3.0) * 0.2) - (1.0 - eclos()) * 1.2;
        float c = cos(a), s = sin(a);
        return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
      }
      `;
    sh.vertexShader = tete + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = plier(transformed) * mix(0.35, 1.0, eclos());')
      .replace('#include <defaultnormal_vertex>', 'objectNormal = plier(objectNormal);\n#include <defaultnormal_vertex>');
  };
  return mat;
}

function feuillage(grain, sq, dense) {
  const r = alea(SEED), g = new THREE.Group(), F = [];
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), H = new THREE.Vector3(), Q = new THREE.Quaternion();
  const poser = (p, dir, dehors, taille, ton, ordre) => {
    Y.copy(dir).normalize();
    Z.set(dehors.x * 0.75, 0.75 + dehors.y * 0.5, dehors.z * 0.75).add(H.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.9));
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    X.crossVectors(Y, Z).normalize();
    F.push({ m: new THREE.Matrix4().compose(p, Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)), H.setScalar(taille)), ton, a: [r() * TAU, 0.5 + r(), ordre] });
  };
  const C = new THREE.Vector3(), dehors = new THREE.Vector3(), tige = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3();
  const bouquet = (i, nb) => {
    const o = sq.n[i], pr = sq.n[o.parent];
    tige.subVectors(o.p, pr.p).normalize();
    // masse la plus proche : elle donne le côté lumière et le côté ombre
    let m = sq.masses[0], md = Infinity;
    for (const q of sq.masses) { const e = ((o.p.x - q.c.x) / q.t.x) ** 2 + ((o.p.y - q.c.y) / q.t.y) ** 2 + ((o.p.z - q.c.z) / q.t.z) ** 2; if (e < md) { md = e; m = q; } }
    dehors.set((o.p.x - m.c.x) / m.t.x, (o.p.y - m.c.y) / m.t.y, (o.p.z - m.c.z) / m.t.z);
    C.set(o.p.x, o.p.y - HAUSSE - 2, o.p.z).multiplyScalar(0.18);
    const jour = borne(0.55 + dehors.y * 0.40 + (o.p.y - HAUSSE - 3.6) * 0.05 + (profondeur(o.p) - 0.9) * 0.9), clair = jour + (r() - 0.5) * 0.24;
    dehors.add(C).normalize();
    const a0 = r() * TAU;
    for (let k = 0; k < nb; k++) {
      const a = a0 + k * 2.4;
      X.set(tige.z, 0.02, -tige.x).normalize(); Z.crossVectors(tige, X).normalize();
      d.copy(tige).multiplyScalar(0.35 + r() * 0.5).addScaledVector(X, Math.cos(a)).addScaledVector(Z, Math.sin(a)).addScaledVector(dehors, 0.5);
      d.y -= 0.22;
      p.copy(o.p).addScaledVector(tige, -r() * 0.07);
      const q = clair + (r() - 0.5) * 0.2, ton = q > 0.70 ? 0.95 : q > 0.56 ? 0.68 : q > 0.43 ? 0.33 : q > 0.28 ? 0.12 : 0.03;
      poser(p, d, dehors, (0.165 + r() * 0.10) * (dense ? 1 : 1.42), ton, borne((o.p.y - HAUSSE - 0.8) / 6) * 0.8 + r() * 0.2);
    }
  };
  const envies = [];
  sq.n.forEach((o, i) => {
    if (o.parent < 0 || (profondeur(o.p) < 0.66 && !(o.basse && o.p.x > 2.6))) return;
    const nb = !o.enfants.length ? 9 : o.r < 0.0125 ? 6 : o.r < 0.02 ? 3 : 0;
    if (nb) envies.push([i, nb]);
  });
  const ratio = (dense ? 30000 : 10500) / envies.reduce((a, e) => a + e[1], 0);
  for (const [i, nb] of envies) { const v = nb * ratio, k = Math.floor(v) + (r() < v % 1 ? 1 : 0); if (k) bouquet(i, k); }
  // Quelques feuilles tombées sur la colline
  for (let i = 0; i < (dense ? 90 : 50); i++) {
    const a = r() * TAU, q = 1.0 + r() * 3.4, x = Math.cos(a) * q, z = Math.sin(a) * q, u = r();
    d.set(r() - 0.5, 0.06, r() - 0.5);
    poser(p.set(x, sol(x, z) + 0.12, z), d, C.set(0, 1, 0), 0.26 + r() * 0.12, u > 0.55 ? 0.03 : u > 0.25 ? 0.3 : 0.9, 0);
    F[F.length - 1].a[1] = 0;
  }

  const modele = modeleFeuille(dense ? 23 : 20), c = new THREE.Color(), nb = F.length;
  const infos = new THREE.InstancedBufferAttribute(new Float32Array(F.flatMap((f) => f.a)), 3);
  modele.faces.setAttribute('aFeuille', infos); modele.trait.setAttribute('aFeuille', infos);
  const papier = () => { const m = animee(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })); m.defines.PAPIER_FIN = ''; return m; };
  const corps = new THREE.InstancedMesh(modele.faces, papier(), nb), trait = new THREE.InstancedMesh(modele.trait, papier(), nb);
  corps.customDepthMaterial = animee(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
  F.forEach((f, i) => {
    const t = f.ton * (0.86 + 0.14 * Math.sin(f.a[0])), e = t > 0.5 ? t * 0.34 : t > 0.2 ? 0.04 : t + 0.3;
    corps.setMatrixAt(i, f.m); corps.setColorAt(i, c.setRGB(t, t, t)); trait.setColorAt(i, c.setRGB(e, e, e));
  });
  trait.instanceMatrix = corps.instanceMatrix;
  corps.castShadow = corps.receiveShadow = trait.receiveShadow = true;
  corps.frustumCulled = trait.frustumCulled = false;
  g.add(corps, trait);
  g.userData.nombre = nb;
  return g;
}

// --- Scène ------------------------------------------------------------------
// Une seule prise de vue, au ras de l'herbe. L'arbre tient toujours en entier : on recule si le cadre est étroit.
const VUE = { ouverture: 26, cam: 1.12, haut: 13.6, large: 12.6, pied: 0.25, soleil: 5.5 }; // pied : place du collet, en part de la hauteur
const tanDemi = Math.tan((VUE.ouverture / 2) * Math.PI / 180);
const champ = (l, h) => Math.max(VUE.haut, VUE.large / (l / h)); // hauteur vue au niveau de l'arbre
const recul = (l, h) => champ(l, h) / (2 * tanDemi);


// `cadre` : l'élément où vivent le ciel et la prairie. Au-dessus de lui, seul l'arbre dépasse, sur fond transparent.
// --- Oiseaux : une volée en papier plié, au fond, pendant l'ouverture -----------
// Repère de l'oiseau : x vers l'avant, y vers le haut, z vers l'aile droite. Envergure d'environ 2,7.
// Ils volent loin, entre les dernières collines : petits, pâles, puis la brume les efface avant que le site arrive.
const VOLEE = { nombre: 17, depart: 700, etale: 1100, efface: [3300, 4600], taille: 1.05, ton: 0.52, relief: 0.36 }; // temps en millisecondes
function oiseaux() {
  const r = alea(SEED * 13), n = VOLEE.nombre, etroit = innerWidth / innerHeight < 0.95, kx = etroit ? 0.36 : 1, ky = etroit ? 1.3 : 1; // écran étroit : l'envol monte plus droit
  const corps = [];
  for (const c of [1, -1]) corps.push(
    [[0.36, 0.06, 0], [0.04, 0, 0.11 * c], [0, 0.12, 0]], [[0, 0.12, 0], [0.04, 0, 0.11 * c], [-0.46, 0.04, 0]],
    [[0.36, 0.06, 0], [0.24, -0.12, 0], [0.04, 0, 0.11 * c]], [[0.04, 0, 0.11 * c], [0.24, -0.12, 0], [-0.46, 0.04, 0]],
    [[0.36, 0.06, 0], [0.80, 0.17, 0], [0.24, -0.12, 0.012 * c]],            // cou, un seul pli
    [[0.80, 0.17, 0], [1.02, 0.09, 0], [0.70, 0.08, 0.02 * c]],              // bec rabattu
    [[-0.34, 0.05, 0], [-0.98, 0.02, 0.20 * c], [-0.90, 0.10, 0]]);          // queue en éventail
  // Aile : deux panneaux articulés, chacun cassé par un pli. [x, soulèvement du pli, distance à l'articulation]
  const bras = [[[0.31, 0, 0], [0.40, 0, 0.56], [0.06, 0.05, 0.56]], [[0.31, 0, 0], [0.06, 0.05, 0.56], [-0.05, 0.05, 0]], [[-0.05, 0.05, 0], [0.06, 0.05, 0.56], [-0.27, 0, 0.52]], [[-0.05, 0.05, 0], [-0.27, 0, 0.52], [-0.34, 0, 0]]];
  const main = [[[0.40, 0, 0], [-0.16, 0, 0.80], [0.06, 0.05, 0]], [[0.06, 0.05, 0], [-0.16, 0, 0.80], [-0.27, 0, -0.04]]];
  const faces = corps.length + 2 * (bras.length + main.length), pos = new Float32Array(n * faces * 9), ton = new Float32Array(n * faces * 9);
  const g = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aTon = new THREE.BufferAttribute(ton, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aPos); g.setAttribute('color', aTon);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, transparent: true }));
  m.frustumCulled = false; m.visible = false;
  const vol = Array.from({ length: n }, (_, i) => ({
    t0: VOLEE.depart + (i / n) * VOLEE.etale + r() * 130, x: etroit ? -5 - r() * 10 : -20 - r() * 17, z: -98 - r() * 20, taille: VOLEE.taille * (0.82 + r() * 0.36),
    vx: (2.6 + r() * 1.8) * kx, ax: (1.5 + r() * 0.7) * kx, vy: (8.0 + r() * 3.6) * ky, dz: (r() - 0.5) * 3, phase: r() * 6.28, bat: 2.9 + r() * 0.8,
  }));
  const av = new THREE.Vector3(), ha = new THREE.Vector3(), co = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), jour = new THREE.Vector3(-0.80, 0.52, 0.30).normalize();
  m.userData.voler = (ms) => {
    m.visible = ms > VOLEE.depart;
    if (!m.visible) return;
    m.material.opacity = 1 - doux(phase(ms, VOLEE.efface));
    let k = 0;
    const eclaire = () => { // ton du pli qui vient d'être posé, selon sa pente face au jour
      A.set(pos[k - 6] - pos[k - 9], pos[k - 5] - pos[k - 8], pos[k - 4] - pos[k - 7]); B.set(pos[k - 3] - pos[k - 9], pos[k - 2] - pos[k - 8], pos[k - 1] - pos[k - 7]);
      const t = Math.pow(VOLEE.ton + (Math.abs(A.cross(B).normalize().dot(jour)) - 0.45) * VOLEE.relief, 2.2);
      for (let q = k - 9; q < k; q++) ton[q] = t;
    };
    for (const o of vol) {
      const s = Math.max(0, (ms - o.t0) / 1000), e = ms > o.t0 ? o.taille : 0;
      const px = o.x - o.vx * s - o.ax * s * s, py = 2.5 + o.vy * s - 0.22 * s * s + 0.09 * Math.sin(s * o.bat * 6.28 + o.phase), pz = o.z + o.dz * s;
      av.set(-o.vx - 2 * o.ax * s, (o.vy - 0.44 * s) * 0.62, o.dz).normalize();
      co.crossVectors(av, haut).normalize(); ha.crossVectors(co, av);
      const w = s * o.bat * 6.28 + o.phase, ampleur = mix(1.0, 0.62, doux(s / 1.8)); // de grands coups au départ, puis plus amples et plus calmes
      const a = 0.16 + ampleur * Math.sin(w), b = a + 0.60 * ampleur * Math.sin(w - 1.15), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const poser = (x, y, z) => {
        pos[k++] = px + e * (av.x * x + ha.x * y + co.x * z); pos[k++] = py + e * (av.y * x + ha.y * y + co.y * z); pos[k++] = pz + e * (av.z * x + ha.z * y + co.z * z);
      };
      for (const f of corps) { for (const p of f) poser(p[0], p[1], p[2]); eclaire(); }
      for (const c of [1, -1]) {
        for (const f of bras) { for (const [x, y, d] of f) poser(x, 0.04 + d * sa + y * ca, c * (0.07 + d * ca - y * sa)); eclaire(); }
        for (const f of main) { for (const [x, y, d] of f) poser(x, 0.04 + 0.56 * sa + d * sb + y * cb, c * (0.07 + 0.56 * ca + d * cb - y * sb)); eclaire(); }
      }
    }
    aPos.needsUpdate = aTon.needsUpdate = true;
  };
  return m;
}

// Ouverture : plan large au ras de l'herbe, le soleil se lève, la caméra avance vers l'arbre, puis l'image se range dans son cadre.
const PLAN_LARGE = { d: 50, vise: 3.7, dx: 0.13, dy: 0.20, dp: 1.35 };
// L'avancée et le recadrage ne font qu'un geste : le cadre se resserre pendant que la caméra ralentit, et tout se pose ensemble.
const TEMPS = { nuit: [0, 2600], soleil: [400, 5000], approche: [0, 7400], cadre: [3700, 7400], habiller: 6000, siPasse: [9, 3.2] }; // en millisecondes ; siPasse : accélération avant, puis pendant le resserrement
const phase = (t, [a, b]) => borne((t - a) / (b - a));
const lent = (x) => x * x * x * (x * (6 * x - 15) + 10); // départ et arrivée sans à-coup

// Ce dont une variante a besoin pour construire un autre décor autour du même chêne (voir penombre.js).
export const outils = { THREE, SEED, alea, mix, borne, doux, facettes, prairie, uniformes };

// `variante` : une autre mise en scène, ou rien.
// `ouverture` : { habiller, fini }, appelées quand le site peut apparaître, puis quand la toile a repris sa place.
export function creerArbre(canvas, { calme = false, cadre = null, ouverture = null, variante = null } = {}) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  rendu.setClearColor(0xdae5eb, 1); // bleu délavé ; le ciel fait partie de la photo : le grain s'y pose aussi
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFShadowMap;
  const petit = Math.min(innerWidth, innerHeight) < 600;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(VUE.ouverture, 1, 0.5, 330), grain = grainPapier();
  const arbre = new THREE.Group(), sq = squelette(), couronne = feuillage(grain, sq, !petit);
  const place = canvas.parentElement.getBoundingClientRect(), V = variante && variante({ petit, largeur: Math.max(1, place.width), hauteur: Math.max(1, place.height) });
  zCam = recul(Math.max(1, place.width), Math.max(1, place.height));
  const herbes = V ? V.herbes : prairies(petit, ouverture ? PLAN_LARGE.d : zCam), avantPlan = premierPlan(rendu), grainer = pellicule(rendu);
  arbre.add(lamelles(grain, sq), couronne);
  if (V) V.placer(arbre); else scene.fog = new THREE.Fog(0xd9d9d9, 27, 74);
  const decor = new THREE.Group();
  decor.add(...(V ? V.decor : [vallons(petit), relief3D()]), ...herbes.nets, herbes.devant);
  const volee = ouverture && !V ? oiseaux() : null;
  if (volee) decor.add(volee);
  scene.add(decor);
  scene.add(arbre);

  const ciel = new THREE.HemisphereLight(V ? V.clartes.haut : 0xffffff, V ? V.clartes.bas : 0x4a4a4a, V ? V.clartes.ciel : 0.55);
  ciel.layers.enable(1); scene.add(ciel);
  const jour = new THREE.DirectionalLight(0xffffff, V ? V.clartes.jour : 0.8); // clarté neutre du ciel : elle modèle le noir et blanc
  jour.position.set(3, 10, 7); jour.layers.enable(1); scene.add(jour);
  const SOLEIL = V ? V.SOLEIL : 7, soleil = new THREE.DirectionalLight(0xffffff, SOLEIL);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(petit ? 3072 : 6144, petit ? 1024 : 2048);
  Object.assign(soleil.shadow.camera, { left: -34, right: 34, top: 11, bottom: -9, near: 1, far: 130 });
  soleil.shadow.radius = 1.6; soleil.shadow.bias = -0.0012; soleil.shadow.normalBias = 0.07;
  if (V) { soleil.shadow.mapSize.setScalar(V.ombre.mapSize); Object.assign(soleil.shadow.camera, V.ombre.camera); }
  const eclairer = (degres) => { // soleil levant, derrière à gauche : il n'accroche que les bords
    if (V) { V.lever(soleil, borne(degres / VUE.soleil)); return; }
    soleil.target.position.set(0, 2.5, 14);
    soleil.position.set(-0.91, Math.tan(degres * Math.PI / 180), -0.41).multiplyScalar(62).add(soleil.target.position);
  };
  soleil.layers.enable(1);
  scene.add(soleil, soleil.target);

  let L = 1, H = 1, hCadre = 1, rafale = 0, cible = 0, id = 0, avant = 0, visible = true;
  let entree = calme || ouverture ? 1 : 0;
  let defile = 0, defileVise = 0, suivi = null, ombresPosees = false; // défilement de la page, de 0 à 1, suivi avec un peu d'inertie
  let film = ouverture && { t: 0, vitesse: 1, allure: 1, habille: false }, toileL = 0, toileH = 0;
  const t0 = performance.now();

  const champVu = V ? V.champ : champ;
  function cadrer(e = 1, h = champ(L, H), f = null) { // e : 0 = plan large, 1 = cadrage final ; f : fenêtre de rendu, au pixel entier
    const G = PLAN_LARGE, r = h / (2 * tanDemi), ecran = film ? toileL / toileH : L / H, portrait = ecran < 0.95; // d'après l'écran, pas d'après l'image qui se resserre : sinon le plan saute en route
    const d0 = G.d * (portrait ? G.dp : Math.max(1, 1.5 / ecran)), d = e < 1 ? d0 * Math.pow(r / d0, e) : r; // grossissement régulier
    camera.position.set(0, VUE.cam, d);
    camera.lookAt(0, mix(G.vise, h * (0.5 - VUE.pied), e), 0);
    camera.aspect = L / H;
    if (f) camera.setViewOffset(L, H, f.dx - (portrait ? 0 : G.dx * L * (1 - e)), f.dy - (portrait ? G.dy * H * (1 - e) : 0), f.l, f.h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scene.fog.near = d * 1.02; scene.fog.far = d + 62;
    herbes.devant.position.z = d - zCam;
  }
  eclairer(VUE.soleil);

  // Si la machine peine, on allège une fois ou deux plutôt que de saccader.
  let lentes = 0, niveau = 0;
  function alleger() {
    niveau++; lentes = 0;
    rendu.setPixelRatio(niveau > 1 ? 0.8 : 1);
    rendu.setSize(film ? toileL : L, film ? toileH : H, false);
    for (const g of [...herbes.nets, herbes.devant]) g.children.forEach((m) => { m.count = Math.round(m.userData.plein * (niveau > 1 ? 0.35 : 0.6)); });
  }

  // Rythme de l'ouverture. Si on la passe, elle accélère et ralentit en douceur au lieu de changer d'allure d'un coup.
  function allure(ecart) {
    const vise = film.passe ? TEMPS.siPasse[film.t < TEMPS.cadre[0] ? 0 : 1] : film.vitesse;
    film.allure = film.passe ? mix(vise, film.allure, Math.exp(-Math.min(100, Math.max(0, ecart)) / 120)) : vise;
    return film.allure;
  }
  function image(t) {
    const ecart = t - avant;
    if (id && niveau < 2 && ecart > 34 && ecart < 200) { if (++lentes > 12) alleger(); } else if (ecart <= 34) lentes = Math.max(0, lentes - 1);
    id = 0;
    const dt = Math.min(0.033, Math.max(0.001, (t - avant) / 1000 || 0.016)); // l'heure de l'image peut précéder la demande : jamais de temps négatif
    avant = t;
    let actif = false;
    if (entree < 1) { entree = borne((t - t0) / 1300); actif = true; }
    cible *= Math.exp(-REGLAGES.vent.retombee * dt);
    rafale += (cible - rafale) * Math.min(1, dt * REGLAGES.vent.montee);
    if (cible > 0.004 || rafale > 0.004) actif = true; else rafale = cible = 0;
    uniformes.uVent.value = rafale * REGLAGES.vent.force; uniformes.uTemps.value = (t % 1e6) / 1000; uniformes.uEntree.value = entree;
    if (!film && defile !== defileVise) {
      defile = Math.abs(defileVise - defile) < 0.0004 ? defileVise : mix(defileVise, defile, Math.exp(-dt / 0.09));
      if (suivi) suivi(defile);
      if (defile !== defileVise) actif = true;
    }
    rendu.shadowMap.autoUpdate = !ombresPosees || !!film || rafale > 0 || entree < 1; // seule la caméra bouge : les ombres restent où elles sont
    ombresPosees = !film;
    let x = 0, y = 0, approche = 1, expo = 1, vu = 0, zoom = 1; // vu : hauteur de scène montrée
    if (film) {
      actif = true;
      film.t += Math.min(100, Math.max(0, ecart)) * allure(ecart);
      if (canvas.clientWidth !== toileL || canvas.clientHeight !== toileH) taille();
      if (!film.habille && film.t >= TEMPS.habiller) { film.habille = true; ouverture.habiller(); }
      if (film.t >= TEMPS.cadre[1]) { // la toile reprend sa place dans la page, sans image manquante
        if (volee) { decor.remove(volee); volee.geometry.dispose(); volee.material.dispose(); }
        film = null; soleil.intensity = SOLEIL; eclairer(VUE.soleil);
        ouverture.fini(); taille();
      } else {
        const k = lent(phase(film.t, TEMPS.cadre)), leve = phase(film.t, TEMPS.soleil);
        const a = canvas.parentElement.getBoundingClientRect(), hc = cadre ? cadre.getBoundingClientRect().height : a.height;
        x = a.left * k; L = mix(toileL, a.width, k); H = mix(toileH, a.height, k);
        y = toileH - mix(0, a.top, k) - H; hCadre = mix(toileH, hc, k);
        vu = mix(champVu(toileL, toileH), champVu(a.width, a.height), k); zoom = (H / vu) / (a.height / champVu(a.width, a.height)); // d'un cadrage à l'autre sans changer de sens en route, même sur téléphone
        approche = lent(phase(film.t, TEMPS.approche)); expo = mix(0.5, 1, doux(phase(film.t, TEMPS.nuit)));
        if (volee) volee.userData.voler(film.t);
        rendu.setClearAlpha(0); rendu.clear(); rendu.setClearAlpha(1); // autour de l'image qui se resserre : la page
        soleil.intensity = SOLEIL * doux(leve); eclairer(mix(1.2, VUE.soleil, doux(leve)));
      }
    }
    vu = vu || champVu(L, H);
    if (V) { // une seule passe : le ciel s'arrête de lui-même au bord du cadre
      const px = rendu.getPixelRatio(), x0 = Math.floor(x * px) / px, y0 = Math.floor(y * px) / px, l = Math.ceil((x + L) * px) / px - x0, h = Math.ceil((y + H) * px) / px - y0;
      V.cadrer(camera, approche, L, H, hCadre / H, vu, defile);
      camera.setViewOffset(L, H, x0 - x, y + H - y0 - h, l, h); // la fraction de pixel que la fenêtre de rendu ne sait pas suivre
      V.border((y + hCadre - y0) / h, h * px);
      rendu.setViewport(x0, y0, l, h); rendu.setScissorTest(true); rendu.setScissor(x0, y0, l, h);
      if (V.peindre) V.peindre(rendu, scene, camera, soleil); // la variante rend elle-même son image
      else { rendu.setClearAlpha(0); rendu.render(scene, camera); avantPlan.rendre(scene, camera, 1, H / L); }
      rendu.setScissorTest(false);
      grainer(calme ? 0 : t, expo);
      if (actif && visible) id = requestAnimationFrame(image);
      return;
    }
    if (film) { // le bord du cadre tombe sur un pixel entier : sinon un trait vide apparaît entre les deux passes
      const px = rendu.getPixelRatio(), x0 = Math.floor(x * px) / px, y0 = Math.floor(y * px) / px, l = Math.ceil((x + L) * px) / px - x0, h = Math.ceil((y + H) * px) / px - y0;
      cadrer(approche, vu, { dx: x0 - x, dy: y + H - y0 - h, l, h }); // la fraction de pixel que la fenêtre de rendu ne sait pas suivre
      hCadre = Math.round((y + hCadre) * px) / px - y0; x = x0; y = y0; L = l; H = h;
    } else cadrer(approche);
    rendu.setViewport(x, y, L, H);
    rendu.setScissorTest(true);
    rendu.setScissor(x, y, L, hCadre);
    rendu.render(scene, camera);
    avantPlan.rendre(scene, camera, 1, H / L);
    if (H - hCadre > 0.5) { // au-dessus du cadre : l'arbre seul
      rendu.setScissor(x, y + hCadre, L, H - hCadre);
      rendu.setClearAlpha(0); decor.visible = false; rendu.shadowMap.autoUpdate = false;
      rendu.render(scene, camera);
      rendu.setClearAlpha(1); decor.visible = true; rendu.shadowMap.autoUpdate = true;
    }
    rendu.setScissorTest(false);
    grainer(calme ? 0 : t, expo);
    if (actif && visible) id = requestAnimationFrame(image);
  }
  const demander = () => { if (!id && visible) { avant = performance.now(); id = requestAnimationFrame(image); } };

  function taille() {
    if (film) { toileL = Math.max(1, canvas.clientWidth); toileH = Math.max(1, canvas.clientHeight); }
    const b = film ? { width: toileL, height: toileH } : canvas.parentElement.getBoundingClientRect();
    L = Math.max(1, b.width); H = Math.max(1, b.height);
    hCadre = cadre ? Math.min(H, Math.round(cadre.getBoundingClientRect().height)) : H;
    rendu.setPixelRatio(niveau ? (niveau > 1 ? 0.8 : 1) : Math.min(devicePixelRatio || 1, petit ? 1.75 : 2));
    rendu.setSize(L, H, false);
    avantPlan.taille(Math.round(L * 0.75), Math.round(H * 0.75));
    ombresPosees = false; demander();
  }
  new ResizeObserver(taille).observe(canvas.parentElement);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) demander(); }).observe(canvas);
  taille();
  if (!calme) setTimeout(() => { cible = 0.8; demander(); }, 900);
  if (film) setTimeout(() => { cible = 0.6; }, 3400);

  return {
    souffler(f) { if (!calme) { cible = Math.min(1, cible + f); demander(); } },
    defiler(p, poser) { if (!calme) { defileVise = p; suivi = poser; demander(); } },
    passer() { if (film) { film.passe = true; demander(); } },
    aller(ms) { if (film) { film.t = ms; film.vitesse = 0; } }, // pour les réglages : fige l'ouverture à cet instant
    rendreMaintenant() { entree = 1; image(performance.now()); },
    infos: () => ({ ...rendu.info.render, feuilles: couronne.userData.nombre, noeuds: sq.n.length, branches: sq.chaines.length }),
  };
}
