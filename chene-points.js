/* Le chêne du pied de page pousse point par point : les points de l'image montent du sol, des racines à la couronne,
   et rejoignent leur place. À la fin, l'image prend le relais et la toile disparaît. */
const DUREE = 2600, MAX = 110000;

const SOMMETS = `
attribute vec4 p; // x, y dans l'image ; clarté ; hasard
uniform float t, taille; uniform vec4 cadre; varying float a; varying float c;
void main() {
  float depart = (1.0 - p.y) * 0.5 + p.w * 0.12;              // le sol d'abord, la couronne ensuite
  float k = clamp((t - depart) / 0.38, 0.0, 1.0), r = pow(1.0 - k, 4.0);
  float n = fract(p.w * 57.31) - 0.5;
  vec2 q = p.xy;
  q.x += r * (n * 0.10 + (0.385 - p.x) * 0.10) + sin(r * 5.0 + p.w * 6.283) * 0.006 * r;
  q.y += r * (0.10 + 0.16 * p.w);
  q = q * cadre.xy + cadre.zw;                                // même cadrage que l'image (object-fit: cover)
  gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0);
  gl_PointSize = taille; a = smoothstep(0.0, 0.35, k); c = p.z;
}`;
const FRAGMENTS = `precision mediump float; varying float a; varying float c; void main() { gl_FragColor = vec4(vec3(c) * a, a); }`;

async function pousser(img) {
  await img.decode();
  const L = 1100, H = Math.round(L * img.naturalHeight / img.naturalWidth);
  const lecture = Object.assign(document.createElement('canvas'), { width: L, height: H }).getContext('2d', { willReadFrequently: true });
  lecture.drawImage(img, 0, 0, L, H);
  const px = lecture.getImageData(0, 0, L, H).data, clairs = [];
  for (let i = 0; i < L * H; i++) if (px[i * 4] > 58) clairs.push(i);
  const pas = Math.max(1, clairs.length / MAX), n = Math.floor(clairs.length / pas), pts = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const i = clairs[Math.floor(k * pas)];
    pts.set([(i % L + Math.random()) / L, (Math.floor(i / L) + Math.random()) / H, px[i * 4] / 255, Math.random()], k * 4);
  }

  const toile = document.createElement('canvas'), boite = img.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
  toile.className = 'pousse'; toile.setAttribute('aria-hidden', 'true');
  toile.width = boite.width * dpr; toile.height = boite.height * dpr;
  toile.style.cssText = `top:${img.offsetTop}px;height:${boite.height}px`;
  const gl = toile.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) throw new Error('pas de WebGL');
  const prog = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 0, 0);
  const u = (nom) => gl.getUniformLocation(prog, nom);
  const e = Math.max(boite.width / img.naturalWidth, boite.height / img.naturalHeight), fx = img.naturalWidth * e / boite.width, fy = img.naturalHeight * e / boite.height;
  const ancre = parseFloat(getComputedStyle(img).objectPosition) / 100;
  gl.uniform4f(u('cadre'), fx, fy, (1 - fx) * ancre, (1 - fy) / 2);
  gl.uniform1f(u('taille'), Math.max(1, img.naturalWidth * e / L * dpr * 0.95));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, toile.width, toile.height);

  const dessiner = (t) => { gl.uniform1f(u('t'), t); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n); };
  const ranger = () => { toile.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  img.after(toile);
  return () => new Promise((fini) => {
    let debut = 0, relais = false;
    const image = (maintenant) => {
      debut ||= maintenant;
      const t = (maintenant - debut) / DUREE;
      dessiner(Math.min(t, 1));
      if (t > 0.86 && !relais) { relais = true; img.classList.remove('attente'); img.animate({ opacity: [0, 1] }, { duration: 700, easing: 'ease' }); }
      if (t < 1.15) return requestAnimationFrame(image);
      toile.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease' }).finished.finally(() => { ranger(); fini(); });
    };
    requestAnimationFrame(image);
  });
}

export function chene(img) {
  if (!img || img.getBoundingClientRect().top < innerHeight) return;
  img.classList.add('attente');
  const montrer = () => { img.classList.remove('attente'); img.animate({ opacity: [0, 1] }, { duration: 600, easing: 'ease' }); };
  let pret;
  new IntersectionObserver((v, o) => { if (v.some((x) => x.isIntersecting)) { o.disconnect(); img.loading = 'eager'; pret = pousser(img); pret.catch(() => {}); } }, { rootMargin: '900px 0px' }).observe(img); // les points se préparent un peu avant
  new IntersectionObserver(async (v, o) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    try { await (await pret)(); } catch { document.querySelector('.pousse')?.remove(); montrer(); }
  }, { threshold: 0.3 }).observe(img);
}
