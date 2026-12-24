// Variante « pénombre » : le chêne se découpe au fond, dans l'ombre ; la lumière orangée ne touche que l'herbe du premier plan.
// S'ouvre avec ?variante=penombre. Même arbre, même papier, même ouverture que la version principale (arbre.js).
import { outils } from './arbre.js';

const { THREE, SEED, alea, mix, doux, facettes, prairie, uniformes } = outils;

const PLAN = {
  distance: 32,    // de l'objectif au chêne
  oeil: -0.6,      // hauteur de l'objectif (0 = pied du chêne)
  haut: 18.5,      // hauteur vue au niveau du chêne
  large: 18.8,       // largeur minimale vue : sur écran étroit, on élargit le champ
  pied: 0.42,      // place du collet, en part de la hauteur
  arbre: -4.6,     // le chêne, un peu à gauche de l'axe
  defile: [6, 0.35], // au défilement : avancée, descente
};
const CIEL = ['#eaf0f1', '#e2e9ec', '#d8e2e6', '#cbd7dd']; // de l'horizon au zénith : un bleu délavé, presque uni
const SOLEIL = 17;

// --- Lumière : l'orange s'arrête avant la crête, tout ce qui est derrière reste presque noir ---
function eclairage(kx) {
  const C = THREE.ShaderChunk, deja = C.lights_pars_begin.indexOf('vec3 lieuDuPli'), i = deja >= 0 ? deja : C.lights_pars_begin.indexOf('vec3 orangeDuLevant'), j = C.lights_pars_begin.indexOf('  }\n', C.lights_pars_begin.indexOf('vec3 chromieDuLevant')) + 4;
  if (i < 0 || j < 4) { console.warn('Variante pénombre : lumière introuvable dans arbre.js.'); return; }
  C.lights_pars_begin = C.lights_pars_begin.slice(0, i) + `
  vec3 lieuDuPli(vec3 versVue) { return cameraPosition - vec3(dot(viewMatrix[0].xyz, versVue), dot(viewMatrix[1].xyz, versVue), dot(viewMatrix[2].xyz, versVue)); }
  vec3 orangeDuLevant(vec3 versVue) {
    vec3 p = lieuDuPli(versVue); float d = ${PLAN.distance.toFixed(1)} - p.z, x = p.x / ${kx.toFixed(3)};
    float loin = 1.0 - smoothstep(13.5, 18.0, d + 0.10 * abs(x));                                    // s'éteint avant le creux
    float bord = d + 0.42 * max(x, 0.0) + 0.55 * sin(x * 0.8 + 0.6) + 0.25 * sin(x * 2.3);
    float pres = smoothstep(8.2, 10.4, bord);                                                       // devant, le papier reste charbon
    float nuage = smoothstep(-0.42, 0.18, sin(x * 0.42 - 0.30 + 0.6 * sin(d * 0.5)) + 0.45 * sin(d * 0.72 - x * 0.35 + 0.6)); // des trouées de lumière, au bord franc
    return vec3(1.0, 0.20, 0.008) * loin * pres * nuage;
  }
  vec3 chromieDuLevant(vec3 versVue, float force) { // corail en bas des versants, orange vif, or sur la crête ; à gauche, la crête vire au lilas
    vec3 p = lieuDuPli(versVue); float d = ${PLAN.distance.toFixed(1)} - p.z, x = p.x / ${kx.toFixed(3)};
    float gauche = smoothstep(0.5, -4.0, x), t = 0.95 * smoothstep(8.6, 14.2, d + 0.12 * max(x, 0.0)) + (min(force, 1.2) - 0.55) * 0.42 - 0.20 * gauche;
    vec3 c = mix(vec3(1.0, 0.058, 0.036), vec3(1.0, 0.165, 0.020), smoothstep(0.05, 0.42, t));
    c = mix(c, vec3(1.0, 0.470, 0.110), smoothstep(0.52, 1.0, t));
    return mix(c, vec3(0.80, 0.390, 0.700), 0.85 * gauche * smoothstep(12.2, 14.0, d));
  }
` + C.lights_pars_begin.slice(j);
  C.lights_fragment_end = C.lights_fragment_end.replace('smoothstep(0.03, 0.15, q)', 'smoothstep(0.0, 0.05, q)').replace('min(q * 1.35, 1.15)', 'min(pow(q, 0.62) * 1.12, 1.15)');
}

// --- Relief : un vallon ouvert vers la crête où se tient le chêne ---
function relief(kx) {
  const cloche = (x, d, cx, cd, lx, ld) => Math.exp(-(((x - cx) / lx) ** 2) - (((d - cd) / ld) ** 2));
  const serre = kx < 1; // écran étroit : les sommets se rapprochent pour rester visibles
  return (X, z) => {
    const x = X / kx, d = PLAN.distance - z, a = Math.abs(x);
    const ailes = (x < 0 ? 2.5 * Math.pow(a / 8.3, 1.55) : 3.5 * Math.pow(a / 8.3, 1.7)) / (1 + Math.pow(a / 17, 3)); // les deux versants du premier plan
    const pres = 1 - doux((d - 13.5) / 7), sommet = (serre ? 1.15 * doux((x - 3.2) / 2.6) : 0.60 * doux((x - 5.0) / 2.2)); // la colline de droite sort du cadre
    const creux = -1.9 - 2.3 * doux((d - 13) / 6) + 1.75 * doux((d - 21) / 8) - 9 * doux((d - 34) / 16);
    const butte = 2.5 * cloche(x, d, PLAN.arbre, 32, 4.6, 6.5), pied = Math.hypot(X - PLAN.arbre * kx, z);
    const y = creux + (ailes + sommet) * pres + butte
      + (serre ? 7.4 * cloche(x, d, -15.8, 26, 4.6, 6.5) : 8.4 * cloche(x, d, -18.5, 26, 6.6, 6.5)) + 3.7 * cloche(x, d, 12.0, 28, 4.6, 6)
      + (0.16 * Math.sin(x * 0.9 + d * 0.5) + 0.11 * Math.sin(d * 1.1 - x * 0.6)) * doux((pied - 3) / 4);
    return mix(-0.8 * (1 - Math.exp(-((pied / 7) ** 2))), y, doux((pied - 3.2) / 3.0)); // le pied du chêne reste rond : les racines s'y posent
  };
}

function terre(sol, demi) {
  const r = alea(SEED * 5), pas = 0.55, x0 = -demi, z0 = -20, z1 = 44, nx = Math.round((2 * demi) / pas), nz = Math.round((z1 - z0) / pas), P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (i + (r() - 0.5) * 0.7) * pas, z = z0 + (j + (r() - 0.5) * 0.7) * pas;
    P.push([x, sol(x, z) - 0.05 + (r() - 0.5) * 0.08, z]);
  }
  const tris = [], tons = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1];
    if (r() > 0.5) tris.push([a, c, b], [b, c, d]); else tris.push([a, c, d], [a, d, b]);
    tons.push(0.05 + r() * 0.03, 0.05 + r() * 0.03);
  }
  const m = new THREE.Mesh(facettes(tris, tons), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.material.shadowSide = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

// --- Épis : quelques tiges fines qui portent un fuseau plié ; elles prennent la lumière en premier ---
function epis(sol, kx, petit) {
  const r = alea(SEED * 57), pos = [], ton = [];
  const tri = (a, b, c, t) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 9; i++) ton.push(t); };
  const tige = (y) => [0.30 * y * y, y * (1 - 0.06 * y), 0];
  for (let k = 0; k < 5; k++) { const a = tige(k * 0.16), b = tige((k + 1) * 0.16), w = 0.006; tri([a[0] - w, a[1], 0], [a[0] + w, a[1], 0], [b[0], b[1], 0], 0.30 + k * 0.08); tri([a[0] + w, a[1], 0], [b[0] + w, b[1], 0], [b[0] - w, b[1], 0], 0.26 + k * 0.08); }
  const bas = tige(0.78), haut = [bas[0] + 0.17, bas[1] + 0.25, 0], ventre = (k) => { const a = (k / 5) * Math.PI * 2, R = 0.024; return [mix(bas[0], haut[0], 0.42) + Math.cos(a) * R * 0.83, mix(bas[1], haut[1], 0.42) - Math.cos(a) * R * 0.56, Math.sin(a) * R]; };
  for (let k = 0; k < 5; k++) { const t = [1, 0.72, 0.9, 0.62, 0.82][k]; tri(bas, ventre(k), ventre(k + 1), t * 0.8); tri(ventre(k), haut, ventre(k + 1), t); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ton, 3)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformes);
    sh.vertexShader = 'uniform float uVent, uTemps;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += uVent * position.y * position.y * (0.30 + 0.30 * sin(uTemps * 3.0 + instanceMatrix[3].x * 0.8));`);
  };
  const o = new THREE.Object3D(), lots = [];
  // Ils poussent par petites compagnies, au bord des versants
  const lieux = [[-6.6, 11.5, 9], [-4.3, 10.6, 12], [-1.9, 11.4, 16], [0.4, 10.8, 13], [2.6, 12.0, 10], [4.6, 12.6, 9], [6.2, 11.0, 5], [8.2, 12.5, 7]];
  for (const [cx, cd, n] of lieux) for (let i = 0; i < n * (petit ? 0.7 : 1); i++) {
    const x = (cx + (r() + r() + r() - 1.5) * 1.5) * kx, z = PLAN.distance - cd - (r() + r() - 1) * 1.8, h = 0.72 + r() * 0.50;
    o.position.set(x, sol(x, z) - 0.05, z); o.rotation.set((r() - 0.5) * 0.4, (r() - 0.5) * 1.6, -0.05 - r() * 0.30); o.scale.setScalar(h); o.updateMatrix();
    lots.push(...o.matrix.elements);
  }
  const m = new THREE.InstancedMesh(g, mat, lots.length / 16);
  m.instanceMatrix.array.set(lots); m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

// Ciel : un dégradé posé derrière tout, calé sur le cadre (pas sur la toile, qui dépasse au-dessus).
function voute() {
  const c = CIEL.map((h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3(n >> 16, (n >> 8) & 255, n & 255).divideScalar(255); });
  const mat = new THREE.ShaderMaterial({
    uniforms: { part: { value: 1 }, bord: { value: 1 }, pas: { value: 1 }, c: { value: c } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying float vY; void main() { vY = position.y * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float part, bord, pas; uniform vec3 c[4]; varying float vY;
      void main() { float t = clamp((vY / part - 0.34) / 0.66, 0.0, 1.0);
        vec3 k = mix(c[0], c[1], smoothstep(0.02, 0.40, t)); k = mix(k, c[2], smoothstep(0.30, 0.78, t)); k = mix(k, c[3], smoothstep(0.62, 1.08, t));
        float a = clamp((bord - vY) * pas + 0.5, 0.0, 1.0); // au-dessus du cadre : la page, avec un bord net au dixième de pixel
        gl_FragColor = vec4(k * a, a); }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

export function penombre({ petit, largeur, hauteur }) {
  const etroit = largeur / hauteur < 1.35, kx = etroit ? 0.56 : Math.max(1, largeur / hauteur / 2.6), // écran très large et bas : le vallon s'étire, les versants gardent leur sommet
     k = petit ? 0.42 : 1, lg = petit ? 1.4 : 1;
  eclairage(kx);
  const sol = relief(kx), D = PLAN.distance, ciel = voute();
  // L'herbe éclairée, la crête noire, puis les brins tout proches (flous)
  const vallon = prairie(Math.round(96000 * k), (r) => {
    const d = -5 + 27 * Math.pow(r(), 0.86), x = (r() - 0.5) * 2 * (Math.max(3, d) * 0.80 + 2.5) * (etroit ? 0.62 : kx);
    return [x, D - d];
  }, (r, n, x, z) => { const d = D - z; return [(0.016 + r() * 0.015) * lg * mix(0.9, 1.5, doux((d - 6) / 12)), 0.30 + 0.32 * n + Math.pow(r(), 2.2) * 0.60]; }, true, 11, sol);
  const crete = prairie(Math.round(32000 * k), (r) => {
    const d = 20 + r() * 17, x = (r() - 0.5) * 2 * d * 0.78 * (etroit ? 0.62 : kx), p = Math.hypot(x - PLAN.arbre * kx, D - d);
    return r() < doux((p - 0.7) / 1.6) && [x, D - d];
  }, (r, n, x, z) => [(0.020 + r() * 0.018) * lg, (0.24 + 0.24 * n + Math.pow(r(), 3) * 0.55) * mix(0.55, 1, doux((Math.hypot(x - PLAN.arbre * kx, z) - 1) / 3))], false, 12, sol);
  const devant = prairie(petit ? 2600 : 5200, (r) => {
    const d = 2.6 + Math.pow(r(), 0.8) * 2.6, x = (r() - 0.5) * 2 * (d * 0.85 + 0.8);
    return [x * (etroit ? 0.7 : kx), D - d];
  }, (r, n) => [0.010 + r() * 0.012, 0.30 + 0.24 * n + Math.pow(r(), 2.6) * 0.42], true, 13, sol);
  devant.traverse((o) => o.layers.set(1));

  return {
    border(part, pas) { ciel.material.uniforms.bord.value = part; ciel.material.uniforms.pas.value = pas; }, // seul le ciel s'arrête au bord du cadre : le chêne et les deux collines passent devant
    herbes: { nets: [vallon, crete], devant },
    decor: [ciel, terre(sol, etroit ? 26 : 38), epis(sol, kx, petit)],
    clartes: { ciel: 0.085, jour: 0.035, haut: 0xf0ece8, bas: 0x4e4843 }, SOLEIL,
    placer(arbre) { arbre.position.x = PLAN.arbre * kx; 
      const vus = new Set();
      arbre.traverse((o) => { // dans le noir, ses ombres ne se voient pas : on ne les calcule pas
        o.castShadow = o.receiveShadow = false;
        for (const m of [o.material].flat()) if (m && m.color && !vus.has(m)) { vus.add(m); m.color.multiplyScalar(0.42); } // bouché : les feuilles se devinent à peine
      });
    },
    ombre: { mapSize: 2048, camera: { left: -20, right: 20, top: 12, bottom: -12, near: 1, far: 90 } },
    lever(soleil, f) { // le soleil est dans le dos, à gauche ; il monte pendant l'ouverture
      soleil.target.position.set(0, -1, D - 11);
      soleil.position.set(-0.78, mix(0.16, 0.50, f), 0.42).multiplyScalar(44).add(soleil.target.position);
    },
    champ: (l, h) => Math.max(PLAN.haut, PLAN.large / (l / h)),
    cadrer(camera, e, L, H, part, V, p = 0) { // e : 0 = plan large du début, 1 = cadrage final ; p : la page défile, l'objectif avance et se baisse un peu, les versants s'ouvrent devant le chêne
      const d = (D + 8) * Math.pow(D / (D + 8), e); // grossissement régulier : l'avancée n'accélère pas en arrivant
      camera.position.set(0, mix(PLAN.oeil + 0.5, PLAN.oeil, e), d);
      camera.lookAt(0, V * (0.5 - PLAN.pied) + mix(1.2, 0, e), 0);
      camera.position.y -= PLAN.defile[1] * p; camera.position.z -= PLAN.defile[0] * p; // sans tourner : le chêne reste droit
      camera.fov = 2 * Math.atan(V / 2 / D) * 180 / Math.PI;
      camera.aspect = L / H; camera.updateProjectionMatrix();
      devant.position.z = camera.position.z - D; // l'herbe floue avance avec l'objectif
      ciel.material.uniforms.part.value = 1 - (1 - part) * 0.2925; // le dégradé suit le recadrage, sans à-coup
    },
  };
}
