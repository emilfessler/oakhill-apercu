/* Un halo profond et très léger (« deep glow ») : la lumière des grains clairs diffuse autour d'eux, forte tout près, presque rien au loin.
   L'image est réduite de moitié en moitié, puis remontée : chaque taille ajoute une couronne plus large et plus faible. */
const PLEIN = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const TETE = `#version 300 es
precision highp float; uniform sampler2D im; uniform vec2 pas; uniform float dose; out vec4 o;
`;
const PRENDRE = TETE + `void main() { float c = max(0.0, texture(im, gl_FragCoord.xy * pas).g - 0.10); o = vec4(vec3(c * c * 1.2), 1.0); }`; // seuls les grains clairs rayonnent, jamais le fond
const REDUIRE = TETE + `void main() {
  vec2 p = gl_FragCoord.xy * pas, d = pas * 0.5;
  o = 0.25 * (texture(im, p + d) + texture(im, p - d) + texture(im, p + vec2(d.x, -d.y)) + texture(im, p + vec2(-d.x, d.y)));
}`;
const MONTER = TETE + `void main() {
  vec2 p = gl_FragCoord.xy * pas, d = 1.0 / vec2(textureSize(im, 0)), e = vec2(d.x, -d.y);
  vec4 s = texture(im, p) * 4.0 + 2.0 * (texture(im, p + vec2(d.x, 0.0)) + texture(im, p - vec2(d.x, 0.0)) + texture(im, p + vec2(0.0, d.y)) + texture(im, p - vec2(0.0, d.y)))
         + texture(im, p + d) + texture(im, p - d) + texture(im, p + e) + texture(im, p - e);
  o = vec4(s.rgb / 16.0 * dose, 1.0);
}`;
const POSER = TETE + `void main() {
  float g = texture(im, gl_FragCoord.xy * pas).g * dose; g = g / (1.0 + 2.5 * g);                             // jamais de voile blanc
  o = vec4(vec3(g + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0), 0.0); // un rien de trame : pas de paliers dans le noir
}`;

export async function halo(gl, faire, relever) {
  const P = { prendre: PRENDRE, reduire: REDUIRE, monter: MONTER, poser: POSER };
  for (const n in P) P[n] = faire(PLEIN, P[n]);
  for (const n in P) P[n] = await relever(P[n]);
  const vide = gl.createVertexArray(); let L = 0, H = 0, copie = null, etages = [];
  const toile = (interne, l, h, format, type) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, h, 0, format, type, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return tex;
  };
  const tailler = (l, h, n) => {
    if (copie) gl.deleteTexture(copie); for (const e of etages) { gl.deleteTexture(e.tex); gl.deleteFramebuffer(e.fb); }
    [L, H] = [l, h]; copie = toile(gl.RGB8, l, h, gl.RGB, gl.UNSIGNED_BYTE); etages = [];
    for (let i = 0; i < n; i++) {
      l = Math.max(2, Math.ceil(l / 2)); h = Math.max(2, Math.ceil(h / 2));
      const tex = toile(gl.RGBA16F, l, h, gl.RGBA, gl.HALF_FLOAT), fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); etages.push({ tex, fb, l, h });
    }
  };
  const tracer = ({ p, u }, tex, fb, l, h, dose = 1) => {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, l, h); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(u.pas, 1 / l, 1 / h); if (u.dose) gl.uniform1f(u.dose, dose); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // l, h : la toile ; rayon : la portée voulue en pixels de toile
  return (l, h, force, rayon) => {
    const n = Math.max(4, Math.min(8, Math.round(Math.log2(rayon))));
    gl.activeTexture(gl.TEXTURE0); if (l !== L || h !== H || n !== etages.length) tailler(l, h, n);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vide);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, copie); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, l, h);
    etages.forEach((e, i) => tracer(i ? P.reduire : P.prendre, i ? etages[i - 1].tex : copie, e.fb, e.l, e.h));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.CONSTANT_ALPHA);                                             // tout près, presque rien : le grain garde son éclat, c'est l'air autour qui s'éclaire
    for (let i = n - 1; i > 0; i--) { gl.blendColor(0, 0, 0, i < 4 ? 0.12 * i : 0.6); tracer(P.monter, etages[i].tex, etages[i - 1].fb, etages[i - 1].l, etages[i - 1].h, 0.92); }
    gl.blendFunc(gl.ONE, gl.ONE);
    tracer(P.poser, etages[0].tex, null, l, h, force);
    gl.disable(gl.BLEND);
  };
}
