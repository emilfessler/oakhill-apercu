// Essai « scan » : la v2 (penombre.js) relevée en nuage de points. S'ouvre avec ?variante=penombre&matiere=scan
// La scène est photographiée sous plusieurs angles ; chaque photo donne la profondeur et la couleur de points placés dans l'espace.
// Tout est posé sur le blanc de la page : le chêne et l'ombre en encre noire, le soleil seul en couleur. Des fils très fins partent de certains points.
import { outils } from './arbre.js';
import { penombre } from './penombre.js';

const { THREE, SEED, alea, mix, borne, doux, uniformes } = outils;

const PRISES = [[0, 0.3, 0.8], [-5.5, 1.0, 1.0], [5.5, 1.2, 0.5]], TOURS = [[0, 0, 0], [-4.5, 0.6, 0], [4.5, 0.8, 0]]; // écart de chaque prise de vue avec l'objectif final ; le chêne a les siennes, plus serrées
const NUAGE = {
  sol: 0.033, chene: 0.026, butte: 0.020,        // pas du relevé, en unités de scène
  gardes: [1, 0.25, 0.25],         // part de points gardée, par prise de vue
  taille: 0.0112,                  // rayon d'un point
  fils: 0.040,                     // part des points éclairés d'où part un fil
};

export function scan(place) {
  const V = penombre(place), oeil = new THREE.PerspectiveCamera(), monde = new THREE.Scene(), r = alea(SEED * 41);
  const uni = { uVent: uniformes.uVent, uTemps: uniformes.uTemps, jour: { value: 1 }, pose: { value: 1 }, haut: { value: 1 } };
  const P = [], C = [], G = [], LP = [], LC = [];
  let chene = null, pret = false, devant = null;

  const releve = new THREE.ShaderMaterial({ // la profondeur, codée sur trois octets
    uniforms: { t: { value: null }, np: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 np; varying vec2 vUv;
      void main() { float d = texture2D(t, vUv).r; if (d >= 0.99999) { gl_FragColor = vec4(0.0); return; }
        float z = np.x * np.y / (np.y - d * (np.y - np.x)); vec3 e = fract(clamp(z / 128.0, 0.0, 0.99999) * vec3(1.0, 255.0, 65025.0)); e.xy -= e.yz / 255.0; gl_FragColor = vec4(e, 1.0); }`,
  });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), releve), ecran = new THREE.Scene(), face = new THREE.Camera(); plan.frustumCulled = false; ecran.add(plan);

  function relever(rendu, scene, [dx, dy, dz], garde, pas, centre, seule) { // seule : on ne garde que la colline du chêne
    const h0 = 2 * Math.tan(oeil.fov * Math.PI / 360) * oeil.position.z, haut = centre ? 15.4 : h0 * 1.26, large = centre ? 15.4 : h0 * oeil.aspect * 1.12 + 4, cam = new THREE.PerspectiveCamera(2 * Math.atan(haut / 2 / oeil.position.z) * 180 / Math.PI, large / haut, 1.2, 120);
    cam.position.copy(oeil.position).add(new THREE.Vector3(dx, dy, dz));
    cam.lookAt(centre || new THREE.Vector3(0, 0, -1).applyQuaternion(oeil.quaternion).multiplyScalar(oeil.position.z * 0.72).add(oeil.position)); cam.updateMatrixWorld(); cam.layers.enable(1);
    const k = place.petit ? (centre || seule ? 1.2 : 1.3) : 1, l = Math.round(large / pas / k), h = Math.round(haut / pas / k), n = l * h, photo = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const prof = new THREE.WebGLRenderTarget(l, h, { depthTexture: new THREE.DepthTexture(l, h, THREE.UnsignedIntType) }), lu = new THREE.WebGLRenderTarget(l, h, { depthBuffer: false }), c = new Uint8Array(n * 4), o = new Uint8Array(n * 4);
    rendu.setClearColor(0, 0);
    for (const q of [photo, prof]) { rendu.setRenderTarget(q); rendu.clear(); rendu.render(scene, cam); }
    releve.uniforms.t.value = prof.depthTexture; releve.uniforms.np.value.set(cam.near, cam.far); rendu.setRenderTarget(lu); rendu.render(ecran, face);
    rendu.readRenderTargetPixels(photo, 0, 0, l, h, c); rendu.readRenderTargetPixels(lu, 0, 0, l, h, o); rendu.setRenderTarget(null);
    prof.depthTexture.dispose(); prof.dispose(); photo.dispose(); lu.dispose();

    const z = (i) => (o[i * 4 + 3] ? (o[i * 4] / 255 + o[i * 4 + 1] / 65025 + o[i * 4 + 2] / 16581375) * 128 : 1e3), th = Math.tan(cam.fov * Math.PI / 360), p = new THREE.Vector3(), vu = new THREE.Vector3();
    if (seule) devant = (q) => { // ce que l'objectif final voit à cet endroit : un point caché derrière, ou sous le bord du terrain, n'est pas gardé
      vu.copy(q).applyMatrix4(cam.matrixWorldInverse); const g = -vu.z, a = Math.floor((vu.x / (g * th * cam.aspect) + 1) / 2 * l), b = Math.floor((vu.y / (g * th) + 1) / 2 * h);
      return a >= 0 && b >= 0 && a < l && b < h && g < z(b * l + a) + 1.2;
    };
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
      const i = y * l + x, d = z(i); if (d > 900) continue;
      const u = (x + 0.5) / l * 2 - 1, v = (y + 0.5) / h * 2 - 1;
      p.set(u * th * cam.aspect * d, v * th * d, -d).applyMatrix4(cam.matrixWorld);
      const R = c[i * 4] / 255, W = c[i * 4 + 1] / 255, B = c[i * 4 + 2] / 255, m = Math.max(R, W, B, 0.004), chaud = centre ? 0 : doux((m - 0.16) / 0.42) * doux((m - Math.min(R, W, B)) / Math.max(m, 0.01) / 0.35);
      const arete = Math.max(z(i + l), z(i - 1), z(i + 1)) - d > (centre ? 0.5 : 2.2) ? 1 : 0, loin = oeil.position.z - p.z; // au bord d'une forme : son contour se lit
      const amas = 0.5 + 0.5 * Math.sin(p.x * 1.3 + 2 * Math.sin(p.z * 0.7)) * Math.sin(p.z * 1.1 + p.y); // la densité varie, comme d'un passage de scanner à l'autre
      if (centre && (p.y < 0.08 || (p.y < 0.7 && Math.abs(p.x - centre.x) > 1.5))) continue; // ni feuilles tombées, ni racines vues à travers le sol
      const jourF = centre ? Math.pow(borne(m / 0.13), 1.3) : 0; // le relief des feuilles, tel que la photo l'a vu
      const butte = centre ? 0 : doux((loin - 19) / 3) * (1 - doux((Math.abs(p.x - chene.position.x) - 7.5) / 3.5)) * (1 - chaud); // la colline qui porte le chêne : aussi noire que lui
      if (!centre && !seule && !devant(p)) continue;
      const lien = centre ? 0 : doux((loin - 9.5) / 6) * (1 - doux((Math.abs(p.x - chene.position.x) - 5) / 6)) * (1 - chaud); // la pente de devant s'assombrit vers elle, pour qu'elle ne paraisse pas découpée
      const chance = centre ? 0.96 - 0.72 * jourF + 0.3 * arete : mix(0.30 + 0.34 * amas + 0.4 * arete, 0.46 + 0.50 * amas, chaud) * Math.pow(doux((loin - 5.2) / 7), 1.2) * doux((vu.copy(p).project(oeil).y + 0.88) / 0.34); // vers le bas, le relevé s'éclaircit et laisse la page à la légende
      if (r() > (seule ? butte * (0.92 - 0.30 * Math.pow(borne(m / 0.16), 1.3)) * doux((vu.copy(p).project(oeil).y + 0.80) / 0.3) : mix(chance, 0.95, 0.85 * lien * doux((vu.copy(p).project(oeil).y + 0.80) / 0.45)) * garde * (1 - butte))) continue; // la colline a son relevé à elle, de face : rien de caché ne ressort
      const j = pas * 1.3; p.x += (r() - 0.5) * j; p.y += (r() - 0.5) * j; p.z += (r() - 0.5) * j;
      const f = r(), gris = centre ? 0.045 + 0.05 * f : mix(0.05 + 0.13 * f * f, 0.045 + 0.05 * f, butte), e = 0.72 + 0.28 * f;
      const q = [mix(gris, R / m * e, chaud), mix(gris * 0.97, W / m * e, chaud), mix(gris * 0.95, B / m * e, chaud)];
      P.push(p.x, p.y, p.z); C.push(...q); G.push((0.75 + 0.9 * Math.pow(f, 5)) * (centre ? 0.95 : 1), chaud, r(), centre ? 1 : 0);
      // Les fils partent par faisceaux : droit vers le haut, ou au ras du sol selon deux axes qui fuient vers le fond.
      const bouquet = Math.pow(0.5 + 0.5 * Math.sin(p.x * 1.9 + 1.2 * Math.sin(p.x * 0.6)), 5);
      if (!centre && garde === 1 && (chaud > 0.4 || r() < 0.05) && r() < NUAGE.fils * (0.12 + 2.2 * bouquet)) {
        const sort = r(), L = sort < 0.72 ? 2 + 7 * r() * r() : 4 + 14 * r(), s1 = r() < 0.5 ? -1 : 1, a = (sort < 0.72 ? 0.34 : 0.13) * (0.35 + 0.65 * r()), D = sort < 0.72 ? [0, L, 0] : sort < 0.88 ? [L * 0.94 * s1, 0, -L * 0.34 * s1] : [L * 0.42 * s1, 0, L * 0.90 * s1];
        if (p.z + D[2] > oeil.position.z - 5) continue; // jamais jusque dans l'objectif
        const t = mix(0.55, 1, chaud);
        LP.push(p.x, p.y, p.z, p.x + D[0], p.y + D[1], p.z + D[2]); LC.push(q[0] / Math.max(...q) * t, q[1] / Math.max(...q) * t, q[2] / Math.max(...q) * t, a, q[0], q[1], q[2], 0);
      }
    }
  }

  const melange = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, uniforms: uni };
  function monter() {
    const g = new THREE.BufferGeometry(), a = (n, t) => new THREE.Float32BufferAttribute(t, n);
    g.setAttribute('position', a(3, P)); g.setAttribute('aTon', a(3, C)); g.setAttribute('aG', a(4, G));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...melange,
      vertexShader: `attribute vec3 aTon; attribute vec4 aG; uniform float uVent, uTemps, jour, pose, haut; varying vec3 vT; varying float vA, vR;
        void main() {
          vec3 p = position; float k = clamp(pose * 1.6 - aG.z * 0.6, 0.0, 1.0); k = 1.0 - pow(1.0 - k, 3.0);
          p.y += (1.0 - k) * (3.0 + 9.0 * aG.z);                                                         // à l'ouverture, chaque point descend à sa place
          p.x += uVent * mix(0.05, 0.16 * smoothstep(1.0, 9.0, p.y), aG.w) * sin(uTemps * 2.2 - p.x * 0.7 + p.y * 0.4);
          vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
          float R = ${NUAGE.taille} * aG.x * haut * projectionMatrix[1][1] * 0.5 / pow(-v.z / 32.0, 0.35) / 32.0;
          vR = clamp(R, 0.55, 5.0); vA = min(1.0, (R * R) / (vR * vR)) * k; vT = aTon * mix(1.0, jour, aG.y); gl_PointSize = 2.0 * vR + 1.5;
          float b = (1.0 - abs(gl_Position.x / gl_Position.w)) / 0.13; if (aG.w < 0.5) b = min(b, (1.0 - gl_Position.y / gl_Position.w) / 0.22); if (fract(aG.z * 37.0) > 0.04 + b) vA = 0.0;       // sans cadre, les bords se dispersent au lieu d'être coupés net
        }`,
      fragmentShader: `varying vec3 vT; varying float vA, vR;
        void main() { float d = length(gl_PointCoord - 0.5) * (2.0 * vR + 1.5), a = clamp(vR + 0.5 - d, 0.0, 1.0) * vA; if (a < 0.02) discard; gl_FragColor = vec4(vT * a, a); }` }));
    const h = new THREE.BufferGeometry(); h.setAttribute('position', a(3, LP)); h.setAttribute('aTon', a(4, LC));
    const fils = new THREE.LineSegments(h, new THREE.ShaderMaterial({ ...melange,
      vertexShader: 'attribute vec4 aTon; uniform float jour, pose; varying float vH, vX; varying vec4 vT; void main() { vT = vec4(aTon.rgb * jour, aTon.a * (0.35 + 0.65 * pose)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vH = gl_Position.y / gl_Position.w; vX = gl_Position.x / gl_Position.w; }',
      fragmentShader: 'varying float vH, vX; varying vec4 vT; void main() { float a = vT.a * (1.0 - smoothstep(0.35, 0.96, vH)) * smoothstep(1.0, 0.86, abs(vX)); gl_FragColor = vec4(vT.rgb * a, a); }' }));
    pts.frustumCulled = fils.frustumCulled = false; fils.renderOrder = -1; monde.add(fils, pts); scan.points = P.length / 3; scan.fils = LP.length / 6;
  }

  return { ...V,
    placer(arbre) { V.placer(arbre); chene = arbre; },
    lever(soleil, f) { V.lever(soleil, f); uni.jour.value = 0.25 + 0.75 * f; },
    cadrer(camera, e, L, H, p, vu) { V.cadrer(camera, e, L, H, p, vu); uni.pose.value = borne(0.12 + e * 1.5); },
    border(part, pas) { uni.haut.value = pas; },
    peindre(rendu, scene, camera, soleil) {
      const vp = rendu.getViewport(new THREE.Vector4());
      if (!pret) {
        pret = true;
        const i0 = soleil.intensity, j = uni.jour.value, e0 = uniformes.uEntree.value, sc = rendu.getScissor(new THREE.Vector4()), st = rendu.getScissorTest(); rendu.setScissorTest(false);
        soleil.intensity = V.SOLEIL; V.lever(soleil, 1); uniformes.uEntree.value = 1; uniformes.uVent.value = 0;
        V.cadrer(oeil, 1, place.largeur, place.hauteur, 1, V.champ(place.largeur, place.hauteur)); oeil.updateMatrixWorld(); oeil.matrixWorldInverse.copy(oeil.matrixWorld).invert();
        const reste = scene.children.filter((o) => o.isGroup && o !== chene), pied = new THREE.Vector3(chene.position.x, 4.5, 0);
        V.decor[0].visible = chene.visible = false; V.decor[2].visible = false; relever(rendu, scene, [0, 0, 0], 0.5, NUAGE.butte, null, true); V.decor[2].visible = true;
        PRISES.forEach((q, n) => relever(rendu, scene, q, NUAGE.gardes[n], NUAGE.sol));
        chene.visible = true; for (const o of reste) o.visible = false;
        TOURS.forEach((q, n) => relever(rendu, scene, q, NUAGE.gardes[n], NUAGE.chene, pied));
        for (const o of reste) o.visible = true;
        V.decor[0].visible = true; monter(); soleil.intensity = i0; V.lever(soleil, borne((j - 0.25) / 0.75)); uniformes.uEntree.value = e0;
        rendu.setViewport(vp); rendu.setScissor(sc); rendu.setScissorTest(st);
      }
      rendu.setClearColor(0xffffff, 0); rendu.render(monde, camera);
    },
  };
}
