/* Le pied de l'accueil : une prairie vue d'en haut, en vrais brins, parcourue d'ondulations comme une eau.
   1. les ondes (la souris y laisse un sillage) ; 2. le relief, sa pente et ses ombres ; 3. les brins, posés dessus.
   Sans WebGL 2, l'image d'origine reste en place. */
export const REGLAGES = {
  densite: 2000, longueur: 0.34, largeur: 0.016,      // brins par unité carrée vue, taille d'un brin
  creux: 0.33, serrage: 2.2, vitesse: 0.5,            // hauteur des plis, écart entre deux plis, allure
  lumiere: [-0.30, 0.80, 0.50], ambiance: 0.075, force: 0.26, // lumière rasante venue du fond
  inclinaison: 0.98, recul: 20,                       // caméra : angle au-dessus de l'horizon, distance
  sillage: 0.085,
};
const R = REGLAGES, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

const PLEIN = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const ONDES = `#version 300 es
precision highp float; uniform sampler2D avant; uniform vec4 geste; uniform vec3 pousse; uniform vec2 taille; out vec2 o;
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), m = textureSize(avant, 0) - 1;
  vec2 c = texelFetch(avant, i, 0).xy;
  float v = (texelFetch(avant, clamp(i + ivec2(1, 0), ivec2(0), m), 0).x + texelFetch(avant, clamp(i - ivec2(1, 0), ivec2(0), m), 0).x
           + texelFetch(avant, clamp(i + ivec2(0, 1), ivec2(0), m), 0).x + texelFetch(avant, clamp(i - ivec2(0, 1), ivec2(0), m), 0).x) * 0.25;
  c.y = (c.y + (v - c.x) * 0.9) * 0.986; c.x = (c.x + c.y) * 0.998;
  vec2 uv = gl_FragCoord.xy / vec2(m + 1), p = uv * taille, ab = geste.zw - geste.xy;   // le geste : un segment, pas des points
  float k = clamp(dot(p - geste.xy, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0), d = length(p - geste.xy - ab * k);
  c.x -= pousse.x * exp(-d * d / (pousse.y * pousse.y));
  vec2 b = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv);
  o = c * mix(0.9, 1.0, b.x * b.y);                                                     // les bords absorbent l'onde
}`;
const HAUTEUR = `#version 300 es
precision highp float; uniform sampler2D ondes; uniform vec2 coin, taille, dims; uniform float t, creux, serrage; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / dims, p = coin + uv * taille, q = p - vec2(0.9, 0.2);
  q = mat2(0.93, 0.36, -0.36, 0.93) * q; q.y *= 1.28;
  q += 0.62 * vec2(sin(q.y * 0.75 + 1.1 + t * 0.05), sin(q.x * 0.6 - 0.5));               // des plis, pas des cercles
  float d = sqrt(dot(q, q) + 0.35), f = d * serrage - t + 0.55 * sin(p.x * 0.42 + p.y * 0.3);
  float h = sin(f + 0.5 * sin(f)) * creux * (0.4 + 0.6 * smoothstep(0.0, 2.4, d)) * (0.85 + 0.25 * sin(p.x * 0.5 - p.y * 0.7 + 2.0));
  o = vec4(h + texture(ondes, uv).x, 0.0, 0.0, 1.0);
}`;
const RELIEF = `#version 300 es
precision highp float; uniform sampler2D hauteur; uniform vec2 taille, dims; uniform vec3 L; out vec4 o;
float H(vec2 uv) { return texture(hauteur, uv).x; }
void main() {
  vec2 uv = gl_FragCoord.xy / dims, e = 1.0 / dims; float h = H(uv);
  vec2 pente = vec2(H(uv + vec2(e.x, 0.0)) - H(uv - vec2(e.x, 0.0)), H(uv + vec2(0.0, e.y)) - H(uv - vec2(0.0, e.y))) / (2.0 * taille * e);
  vec2 vers = normalize(L.xy); float monte = L.z / length(L.xy), cache = 0.0;             // l'ombre portée des plis
  for (int i = 1; i <= 16; i++) { float s = float(i) * 0.13; cache = max(cache, (H(uv + vers * s / taille) - h - monte * s) / (0.20 + s * 0.26)); }
  o = vec4(-pente, 1.0 - smoothstep(0.0, 1.0, cache), h);
}`;
const BRINS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location = 0) in vec2 pied; layout(location = 1) in vec4 r;
uniform sampler2D relief; uniform mat4 vp; uniform vec3 oeil, L; uniform vec2 coin, taille; uniform vec4 brin; uniform float t, ambiance, force; out float clair;
void main() {
  float s = float(gl_VertexID / 2) / 3.0, cote = float(gl_VertexID % 2) * 2.0 - 1.0;
  vec4 m = texture(relief, (pied - coin) / taille); vec3 n = normalize(vec3(m.xy, 1.0));
  float souffle = sin(t * 2.1 + pied.x * 0.9 - pied.y * 0.6 + r.x * 2.0) * 0.10 + sin(t * 3.7 + r.y * 6.28) * 0.04;
  vec2 couche = normalize(vec2(0.16 + souffle, -1.0) + (r.xy - 0.5) * 1.15 + m.xy * 0.55);  // le sens du poil, dévié par la pente
  vec3 a = normalize(n + vec3(couche * 0.45, 0.0)), b = normalize(n * 0.42 + vec3(couche, 0.05));
  float l = brin.x * (0.6 + 0.75 * r.z);
  vec3 p0 = vec3(pied, m.w - 0.03), p1 = p0 + a * l * 0.55, p2 = p1 + b * l * 0.6;
  vec3 p = mix(mix(p0, p1, s), mix(p1, p2, s), s), T = normalize(mix(p1 - p0, p2 - p1, s)), V = normalize(oeil - p);
  float w = max(brin.y * (0.7 + 0.6 * r.w), brin.z) * (1.0 - 0.88 * s * s);
  p += normalize(cross(T, V)) * cote * w * 0.5;
  float diff = max(0.0, dot(n, L)), poil = sqrt(max(0.0, 1.0 - pow(dot(T, L), 2.0)));       // une fibre brille de côté
  float eclat = pow(max(0.0, dot(normalize(L + V), n)), 10.0);
  float lum = ambiance * (0.75 + 0.5 * n.y) + force * (diff * (0.45 + 0.75 * poil) + 0.35 * eclat) * m.z;
  lum *= mix(0.55, 1.25, smoothstep(-0.34, 0.30, m.w));                                       // le creux se bouche, la crête prend le jour
  clair = lum * mix(0.40, 1.12, s) * (0.62 + 0.76 * r.w * r.w + 0.12 * r.x);
  gl_Position = vp * vec4(p, 1.0);
}`;
const COULEUR = `#version 300 es
precision highp float; in float clair; uniform vec2 ecran; out vec4 o;
void main() {
  float y = gl_FragCoord.y / ecran.y, c = clair * mix(0.58, 1.0, smoothstep(0.08, 0.62, y));  // plus calme derrière le texte
  c = c / (1.0 + c * 0.9);
  o = vec4(vec3(0.045 + c), 1.0);
}`;

const moins = (a, b) => a.map((x, i) => x - b[i]), prod = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norme = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const Lum = norme(R.lumiere);

function camera(haut, rapport, incl, lacet) {
  const oeil = [Math.sin(lacet) * Math.cos(incl) * R.recul, -Math.cos(lacet) * Math.cos(incl) * R.recul, Math.sin(incl) * R.recul];
  const f = norme(oeil.map((x) => -x)), d = norme(prod(f, [0, 0, 1])), h = prod(d, f), k = haut / 2 / R.recul, n = 5, l = 60;
  const x = 1 / (k * rapport), y = 1 / k, a = -(l + n) / (l - n), b = -2 * l * n / (l - n), z = f.map((v) => -v), t = [-point(d, oeil), -point(h, oeil), -point(z, oeil)];
  const vp = new Float32Array([0, 1, 2].flatMap((i) => [d[i] * x, h[i] * y, z[i] * a, -z[i]]).concat([t[0] * x, t[1] * y, t[2] * a + b, -t[2]]));
  const sol = (u, v) => { const r = f.map((q, i) => q + d[i] * u * k * rapport + h[i] * v * k), s = -oeil[2] / r[2]; return [oeil[0] + r[0] * s, oeil[1] + r[1] * s]; };
  return { oeil, vp, sol };
}

const souffler = () => new Promise(requestAnimationFrame);
// La préparation s'étale sur plusieurs images : elle a lieu pendant qu'on fait défiler la page.
export async function prairie(boite, zone = boite) {
  const toile = document.createElement('canvas'), gl = toile.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('WebGL 2 insuffisant');
  const faire = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); return p;
  };
  const enParallele = gl.getExtension('KHR_parallel_shader_compile');
  const relever = async (p) => {
    for (let i = 0; i < 90 && enParallele && !gl.getProgramParameter(p, enParallele.COMPLETION_STATUS_KHR); i++) await souffler();
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || p && gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join());
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const P = { ondes: faire(PLEIN, ONDES), hauteur: faire(PLEIN, HAUTEUR), relief: faire(PLEIN, RELIEF), brins: faire(BRINS, COULEUR) };
  for (const nom in P) { P[nom] = await relever(P[nom]); await souffler(); }
  const vide = gl.createVertexArray(), vao = gl.createVertexArray(), tampon = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_SHORT, true, 16, 8); gl.vertexAttribDivisor(1, 1);

  const tactile = matchMedia('(pointer: coarse)').matches;
  let haut, rapport, coin, taille, dims, cartes = null, nombre = 0, part = 1, finesse = 1, base;
  const carte = (interne, format) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, interne, dims[0], dims[1], 0, format, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('carte refusée');
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb };
  };
  let semis = 0;
  async function semer() {
    const tour = ++semis, b = boite.getBoundingClientRect(), rap = b.width / b.height, ht = Math.max(9.6, 6.4 / rap), vueDe = camera(ht, rap, R.inclinaison, 0);
    const [U, B, T] = [1.12, -1.2, 1.45], coins = [[-U, B], [U, B], [-U, T], [U, T]].map(([x, y]) => vueDe.sol(x, y)), xs = coins.map((c) => c[0]), ys = coins.map((c) => c[1]);
    const n = Math.min(tactile ? 100000 : 340000, Math.round(ht * ht * rap * R.densite * (U * (T - B) / 2)));
    const mem = new ArrayBuffer(n * 16), F = new Float32Array(mem), S = new Uint16Array(mem);
    for (let i = 0; i < n; i++) { // suite régulière : on peut en retirer la fin sans faire de trous
      if (i % 40000 === 39999) { await souffler(); if (tour !== semis) return; }
      const [x, y] = vueDe.sol(((0.5 + i * 0.7548776662466927) % 1 * 2 - 1) * U, B + (0.5 + i * 0.5698402909980532) % 1 * (T - B));
      F[i * 4] = x; F[i * 4 + 1] = y; for (let k = 4; k < 8; k++) S[i * 8 + k] = Math.random() * 65535;
    }
    [rapport, haut, base, nombre] = [rap, ht, vueDe, n]; // tout change d'un coup : l'ancienne prairie reste affichée jusque-là
    coin = [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5]; taille = [Math.max(...xs) + 0.5 - coin[0], Math.max(...ys) + 0.5 - coin[1]];
    const maille = Math.max(...taille) / 288; dims = taille.map((x) => Math.round(x / maille));
    if (cartes) for (const c of Object.values(cartes)) { gl.deleteTexture(c.tex); gl.deleteFramebuffer(c.fb); }
    cartes = { a: carte(gl.RG16F, gl.RG), b: carte(gl.RG16F, gl.RG), h: carte(gl.RGBA16F, gl.RGBA), r: carte(gl.RGBA16F, gl.RGBA) };
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, mem, gl.STATIC_DRAW);
    mesurer();
  }
  function mesurer() {
    const l = boite.clientWidth, h = boite.clientHeight, px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (l * h))) * finesse;
    toile.width = Math.round(l * px); toile.height = Math.round(h * px);
  }

  const passe = ({ p, u }, cible, tex, noms) => {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, cible.fb); gl.viewport(0, 0, dims[0], dims[1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.tex);
    noms(u); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let temps = 3.2, reste = 0, geste = null, elan = 0, vue = { p: 1, x: 0 }, vise = { p: 1, x: 0 };
  function peindre(dt) {
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vide);
    reste = Math.min(reste + dt * 60, 3);
    for (; reste >= 1; reste--) {
      const g = geste || { a: [0, 0], b: [0, 0], force: 0, rayon: 1 };
      passe(P.ondes, cartes.b, cartes.a, (u) => { gl.uniform4f(u.geste, g.a[0] - coin[0], g.a[1] - coin[1], g.b[0] - coin[0], g.b[1] - coin[1]); gl.uniform3f(u.pousse, g.force, g.rayon, 0); gl.uniform2f(u.taille, ...taille); });
      [cartes.a, cartes.b] = [cartes.b, cartes.a]; geste = null;
    }
    temps += dt;
    passe(P.hauteur, cartes.h, cartes.a, (u) => { gl.uniform2f(u.coin, ...coin); gl.uniform2f(u.taille, ...taille); gl.uniform2f(u.dims, ...dims); gl.uniform1f(u.t, temps * R.vitesse); gl.uniform1f(u.creux, R.creux); gl.uniform1f(u.serrage, R.serrage); });
    passe(P.relief, cartes.r, cartes.h, (u) => { gl.uniform2f(u.taille, ...taille); gl.uniform2f(u.dims, ...dims); gl.uniform3f(u.L, ...Lum); });

    const k = 1 - Math.exp(-dt / 0.35); vue.p += (vise.p - vue.p) * k; vue.x += (vise.x - vue.x) * k;
    const c = camera(haut, rapport, R.inclinaison - 0.13 * (1 - vue.p), vue.x * 0.035), { p, u } = P.brins;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height);
    gl.clearColor(0.05, 0.05, 0.05, 1); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p); gl.bindVertexArray(vao); gl.bindTexture(gl.TEXTURE_2D, cartes.r.tex);
    gl.uniformMatrix4fv(u.vp, false, c.vp); gl.uniform3f(u.oeil, ...c.oeil); gl.uniform3f(u.L, ...Lum); gl.uniform2f(u.coin, ...coin); gl.uniform2f(u.taille, ...taille);
    gl.uniform4f(u.brin, R.longueur, R.largeur, 1.3 * haut / toile.height, 0); gl.uniform1f(u.t, temps); gl.uniform1f(u.ambiance, R.ambiance); gl.uniform1f(u.force, R.force); gl.uniform2f(u.ecran, toile.width, toile.height);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, Math.round(nombre * part));
  }

  let id = 0, avant = 0, lentes = 0, visible = false, vu = false;
  function image(t) {
    const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000)); avant = t;
    if (dt > 0.024) { if (++lentes > 20 && part > 0.4) { part *= 0.75; finesse = Math.max(0.6, finesse * 0.85); lentes = 0; mesurer(); } } else lentes = Math.max(0, lentes - 1); // la machine peine : moins de brins, moins de points
    peindre(dt); id = visible ? requestAnimationFrame(image) : 0;
  }
  const suivre = () => { const b = zone.getBoundingClientRect(); vise.p = Math.min(1, Math.max(0, (innerHeight - b.top) / b.height)); };

  await semer(); await souffler(); peindre(1 / 60);
  toile.setAttribute('aria-hidden', 'true'); boite.append(toile); boite.classList.add('vivante');
  toile.addEventListener('webglcontextlost', () => { visible = false; toile.remove(); boite.classList.remove('vivante'); });
  let large = boite.clientWidth, attente = 0;
  new ResizeObserver(() => { clearTimeout(attente); attente = setTimeout(async () => { if (!toile.isConnected) return; if (Math.abs(boite.clientWidth - large) > 1) { large = boite.clientWidth; await semer(); } else mesurer(); if (!id) peindre(0); }, 120); }).observe(boite);
  if (calme) return { peindre };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting && !document.hidden;
    if (visible && !vu) { vu = true; suivre(); vue.p = vise.p; const c = base.sol(0.1, 0.35); geste = { a: c, b: c, force: 0.42, rayon: 0.75 }; } // une première onde à l'arrivée
    if (visible && !id) { avant = performance.now(); lentes = 0; id = requestAnimationFrame(image); }
  }).observe(boite);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !id) { avant = performance.now(); id = requestAnimationFrame(image); } });
  addEventListener('scroll', suivre, { passive: true });
  let dernier = null;
  zone.addEventListener('pointermove', (e) => { // l'herbe se creuse sous la main, et l'onde s'éloigne
    const b = toile.getBoundingClientRect(), u = (e.clientX - b.left) / b.width * 2 - 1, v = 1 - (e.clientY - b.top) / b.height * 2, q = base.sol(u, v);
    vise.x = u;
    if (dernier) { const d = Math.hypot(q[0] - dernier[0], q[1] - dernier[1]); if (d < 4) geste = { a: geste ? geste.a : dernier, b: q, force: Math.min(1, d * 4) * R.sillage, rayon: 0.38 }; }
    dernier = q;
  }, { passive: true });
  zone.addEventListener('pointerleave', () => { dernier = null; vise.x = 0; });
  return { peindre };
}

// On ne prépare la prairie qu'en approchant du bas de page.
const boite = document.querySelector('.relief');
if (boite) new IntersectionObserver((v, o) => {
  if (!v.some((e) => e.isIntersecting)) return;
  o.disconnect();
  prairie(boite, boite.parentElement).catch((err) => console.warn('Herbe 3D indisponible', err));
}, { rootMargin: '120% 0px' }).observe(boite);
