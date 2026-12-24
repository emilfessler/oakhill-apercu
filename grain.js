// La v2 (penombre.js) formée de grains, comme un tirage poussé au maximum. S'ouvre avec ?variante=penombre&matiere=grain
// L'image n'est pas dessinée puis salie : chaque grain tire au sort un point de la scène tout près de lui, puis devient encre ou lumière selon ce qu'il y reçoit.
// Les contours se dissolvent donc d'eux-mêmes, d'autant plus que l'herbe est proche ; la couleur n'existe que dans les grains touchés par le soleil.
import { outils } from './arbre.js';
import { penombre } from './penombre.js';

const { THREE } = outils;

export const GRAIN = {
  taille: 0.78,            // côté d'un grain, en pixels de page
  flou: [1.7, 6.5],        // dispersion autour du chêne, puis tout devant, en pixels de page
  poussee: 0.74,           // plus petit : la lumière monte plus vite
  ciel: 0.62,              // part de grains clairs dans le ciel ; les autres y sont gris bleu, jamais noirs
  voile: [0.05, 0.13],     // grains sourds qui veloutent le noir : dans le chêne, puis dans l'herbe
};

// Version futuriste (?variante=penombre&matiere=futur) : les mêmes grains, mais la lumière se casse en plans courbes, francs d'un côté et fondus de l'autre.
// Un éventail de rayons part de sous le chêne et coupe de grands arcs ; au sol, les arcs suivent le creux du vallon et la lumière file le long d'eux.
// Tout est mesuré dans le plan du chêne, en unités de scène : ciel et terre partagent les mêmes lignes de force.
const FUTUR = `
      float sort(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
      float plan(float v) { return pow(1.0 - fract(v), 1.25); }                                          // arête vive, puis fondu
      vec3 ciels(vec2 P) { vec2 o = P - vec2(chene + 1.5, -13.0); float g = atan(o.x, o.y), v = g * 4.3 + 0.35 * sin(g * 5.0 + 0.6) + elan * 0.4, n = floor(v);
        float c = length(P - vec2(chene - 13.0, -19.0)) * 0.155 + 0.37 * n - elan, k = floor(c);
        return vec3(mix(plan(v), plan(c), 0.35 + 0.4 * sort(n + 3.0)) * mix(0.72, 1.0, sort(n * 7.0 + k)), sort(k * 3.0 + n * 11.0), plan(v)); }
      vec3 terres(vec2 P) { vec2 o = P - vec2(chene + 9.5, 21.0); float r = length(o) * 0.40 + 0.22 * sin(atan(o.x, -o.y) * 4.0) - elan, n = floor(r);
        vec2 w = P - vec2(chene - 3.0, 9.0); float v = atan(w.x, -w.y) * 2.1 + 0.16 * n + 0.35 + elan * 0.5, k = floor(v);
        return vec3(mix(plan(r), plan(v), 0.30 + 0.35 * sort(n + 5.0)), sort(k * 5.0 + n * 3.0), plan(r)); }`;

// Le chêne futuriste (matiere=chene) : une spirale de plans s'enroule autour de la fourche du tronc, des rayons la coupent.
// Chaque plan avance ou recule un peu : la silhouette se décale par arêtes nettes. La lumière vient de la colline, à droite, et n'accroche que les feuilles tournées vers elle.
const CHENE = `
      vec4 couronne(vec2 P) { vec2 o = P - vec2(chene + 0.2, 3.6); float R = length(o), g = atan(o.x, o.y);
        if (o.y < 0.3 && abs(o.x) < 1.9) { float c = P.y * 0.46 - (P.x - chene) * 0.62 - elan + 0.2, h = sort(floor(c) + 9.0); return vec4(plan(c), 0.4 + 0.6 * h, 0.0, 0.0); } // le tronc : des plans en hélice
        float v = g * 1.9 + 0.62, k = floor(v), j = sort(k * 7.0 + 2.0), c = R * 0.36 + g * 0.42 + 0.5 * j - elan * 0.6, n = floor(c), h = sort(n * 3.0 + k * 5.0 + 1.0);
        return vec4(mix(plan(c), plan(v), 0.34), h, smoothstep(1.0, 4.0, R) * (j - 0.45) * 0.62, plan(c)); }`; // le décalage ne dépend que du rayon : la couronne reste d'un seul tenant

const faire = (futur, chene = false) => function (place) {
  const V = penombre(place), taille = new THREE.Vector2(), vp = new THREE.Vector4(), ecran = new THREE.Scene(), face = new THREE.Camera();
  let photo = null, bord = 1, unite = V.champ(place.largeur, place.hauteur) / place.hauteur; // unités de scène par pixel de page, au niveau du chêne
  const uni = { t: { value: null }, z: { value: null }, np: { value: new THREE.Vector2() }, coin: { value: new THREE.Vector2() }, boite: { value: new THREE.Vector2() }, part: { value: new THREE.Vector2(1, 1) }, inv: { value: new THREE.Matrix4() }, oeil: { value: new THREE.Vector3() }, pas: { value: 1 }, px: { value: 1 }, bord: { value: 1 }, chene: { value: -4.6 }, elan: { value: 0 }, vu: { value: 18.5 }, axe: { value: new THREE.Vector3() }, petit: { value: Math.min(1, 0.45 + place.largeur / 1800) } }; // petit : sur téléphone, les contours se dispersent moins
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uni, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D t, z; uniform vec2 np, coin, boite, part; uniform mat4 inv; uniform vec3 oeil; uniform float vu; uniform float pas, px, bord, petit, chene, elan; uniform vec3 axe; ${futur ? FUTUR : ''} ${chene ? CHENE : ''}
      uvec3 melange(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
      vec3 hasard(ivec2 c, uint k) { return vec3(melange(uvec3(uvec2(c + 40000), k)) >> 8u) / 16777216.0; }
      float loin(vec2 u) { float d = texture2D(z, u * part).r; return d > 0.99999 ? 999.0 : np.x * np.y / (np.y - d * (np.y - np.x)); }
      vec3 encoder(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec2 u = (gl_FragCoord.xy - coin) / boite;
        vec4 w = inv * vec4(u * 2.0 - 1.0, 0.5, 1.0); vec3 dir = w.xyz / w.w - oeil;
        vec2 P = (oeil - dir * oeil.z / dir.z).xy; ivec2 c = ivec2(floor(P / pas));                                 // les grains tiennent à la scène, au niveau du chêne : ils avancent avec elle
        vec3 a = hasard(c, 7u), b = hasard(c, 23u);
        float d = loin(u), r = petit * mix(${GRAIN.flou[0].toFixed(2)}, ${GRAIN.flou[1].toFixed(2)}, 1.0 - smoothstep(6.0, 21.0, min(d, 32.0)));
        vec2 q = u + r * px * sqrt(-2.0 * log(max(a.x, 1e-4))) * 0.75 * vec2(cos(a.y * 6.2832), sin(a.y * 6.2832)) / boite;
        q = clamp(q, 0.5 * px / boite, 1.0 - 0.5 * px / boite);
        ${chene ? `vec2 ec = vec2(boite.y / boite.x, 1.0) / vu; vec4 K = vec4(0.0); vec2 oc = P - vec2(chene + 0.2, 3.6);
        if (P.y > 0.9 && abs(oc.x) < 9.0 && oc.y < 9.0) { K = couronne(P); vec2 e = q - normalize(oc) * K.z * ec; float g = loin(e); if (g > 26.0) q = e; }` : ''}
        float D = loin(q); bool ciel = D > 900.0;
        ${futur ? `float T = 0.0; vec3 F = ciel ? ciels(P) : terres(P); T = F.x; vec2 un = vec2(boite.y / boite.x, 1.0) / vu;
        bool arbre = !ciel && D > 26.0 && P.y > 0.6 && abs(P.x - chene) < 8.5;` : ''}
        if (ciel) {                                                                                     // le ciel : le cadre garde un bord net
          if (u.y > bord) { gl_FragColor = vec4(0.0); return; }
          vec4 k = texture2D(t, vec2(q.x, min(q.y, bord - 2.0 * px / boite.y)) * part); vec3 l = k.rgb / max(k.a, 0.01);
          gl_FragColor = vec4(b.x < ${futur ? 'mix(0.22, 1.0, T)' : GRAIN.ciel.toFixed(3)} ? min(l * ${futur ? 'mix(vec3(1.03), F.y > 0.74 && P.x > chene + 9.0 ? vec3(1.06, 0.93, 0.80) : F.y < 0.16 ? vec3(0.96, 0.90, 1.03) : vec3(1.03), 0.9)' : '1.03'}, vec3(1.0)) : l * ${futur ? 'mix(vec3(0.52, 0.60, 0.69), vec3(0.88, 0.92, 0.96), b.y)' : 'mix(vec3(0.76, 0.80, 0.84), vec3(0.96), b.y)'}, 1.0); return;
        }
        vec4 s = texture2D(t, q * part); vec3 l = s.rgb / max(s.a, 0.01);${futur ? `
        if (!arbre) { vec2 e = q + vec2(0.35, 1.0) * (1.2 + 3.6 * F.z) * un; if (e.y < 1.0 && e.x < 1.0 && loin(e) < 26.0) { vec4 h = texture2D(t, e * part); l = max(l, h.rgb / max(h.a, 0.01) * 0.75 * T * T * smoothstep(50.0, 105.0, u.y * boite.y / px)); } } // la lumière file le long des plans, et s'éteint sous la légende` : ''}
        ${chene ? `if (arbre) {
          float relief = smoothstep(0.03, 0.55, loin(q + vec2(0.13, -0.07) * ec) - D), cote = smoothstep(-6.5, 6.0, oc.x - 0.35 * oc.y);
          float p = pow(K.x, 1.7) * mix(0.42, 1.0, relief) * mix(0.62, 1.15, cote);
          vec3 chaud = mix(vec3(0.90, 0.24, 0.15), mix(vec3(0.98, 0.43, 0.15), vec3(0.98, 0.70, 0.32), smoothstep(0.55, 0.95, K.x)), smoothstep(0.25, 0.75, K.x)), froid = mix(vec3(0.30, 0.36, 0.44), K.y > 0.72 ? vec3(0.74, 0.62, 0.84) : vec3(0.56, 0.64, 0.74), K.x);
          bool soleil = cote > mix(0.36, 0.56, smoothstep(1.2, 3.4, length(oc))) + 0.14 * K.y; vec3 k = soleil ? chaud : froid; p *= (soleil ? 1.0 : 0.78) * smoothstep(0.9, 2.6, P.y); // au pied, le tronc rejoint le noir de la colline
          gl_FragColor = vec4(b.x < p ? k * mix(0.82, 1.0, b.z) : b.z < 0.05 ? vec3(0.09 + 0.2 * b.y * b.y) : vec3(0.032), 1.0); return; }` : ''}
        float m = max(max(l.r, l.g), l.b)${futur ? ' * (arbre ? 1.0 : mix(0.06, 2.1, T))' : ''};
        float p = pow(m, ${GRAIN.poussee.toFixed(3)}), sourd = mix(${GRAIN.voile[1].toFixed(3)}, ${GRAIN.voile[0].toFixed(3)}, smoothstep(22.0, 27.0, D)) ${futur ? '* (arbre ? 1.0 : mix(0.10, 4.2, T * T))' : ''} + 1.6 * m;
        vec3 teinte = encoder(l / max(max(l.r, max(l.g, l.b)), 1e-4)) * 0.97, encre = vec3(0.032);
        float couleur = smoothstep(0.025, 0.11, m * smoothstep(0.15, 0.5, (max(l.r, max(l.g, l.b)) - min(min(l.r, l.g), l.b)) / max(max(l.r, max(l.g, l.b)), 1e-4)));
        if (b.x < p * couleur) gl_FragColor = vec4(teinte * mix(0.80, 1.0, b.y), 1.0);                   // touché par le soleil
        else if (b.z < sourd * (1.0 - couleur)) gl_FragColor = vec4(vec3(mix(0.09, 0.40, b.y * b.y)) * (1.0 + 2.0 * min(m, 0.2)), 1.0); // à l'ombre : un grain sourd
        else gl_FragColor = vec4(encre, 1.0);
      }`,
  }));
  plan.frustumCulled = false; ecran.add(plan);

  return { ...V,
    placer(arbre) { V.placer(arbre); uni.chene.value = arbre.position.x; },
    cadrer(camera, e, L, H, part, vu, p) { V.cadrer(camera, e, L, H, part, vu, p); uni.vu.value = vu; uni.elan.value = 1.6 * (1 - e); // les plans finissent leur course avec la caméra
      if (e >= 1) unite = vu / H; },
    peindre(rendu, scene, camera) {
      const px = rendu.getPixelRatio(); rendu.getViewport(vp);
      const f = Math.min(1.25, px), l = Math.max(2, Math.round(vp.z * f)), h = Math.max(2, Math.round(vp.w * f)), stable = taille.x === l && taille.y === h; taille.set(l, h);
      if (!photo) photo = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(l, h, THREE.UnsignedIntType) });
      else if (l > photo.width || h > photo.height || (stable && photo.width * photo.height > l * h * 1.1)) photo.setSize(l, h); // pendant le recadrage on garde la même image, on n'en remplit qu'une partie
      photo.viewport.set(0, 0, l, h); uni.part.value.set(l / photo.width, h / photo.height);
      const st = rendu.getScissorTest(); rendu.setScissorTest(false); camera.layers.enable(1);
      V.border(bord, taille.y); rendu.setClearColor(0, 0); rendu.setRenderTarget(photo); rendu.clear(); rendu.render(scene, camera); rendu.setRenderTarget(null);
      camera.layers.disable(1); rendu.setScissorTest(st);
      uni.t.value = photo.texture; uni.z.value = photo.depthTexture; uni.np.value.set(camera.near, camera.far);
      uni.coin.value.set(vp.x * px, vp.y * px); uni.boite.value.set(vp.z * px, vp.w * px); uni.px.value = px; uni.bord.value = bord; uni.pas.value = unite * GRAIN.taille;
      uni.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); uni.oeil.value.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(uni.axe.value);
      rendu.render(ecran, face);
    },
    border(part) { bord = part; },
  };
};

export const grain = faire(false), futur = faire(true), chene = faire(true, true);
