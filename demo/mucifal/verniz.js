// Wet nail varnish. The word and the visitor's strokes are drawn as a flat mask, blurred into a height map, then lit as gloss.
(() => {
  const $ = s => document.querySelector(s), root = document.documentElement;
  const form = $('form[data-wa]'), cor = form.elements.cor, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let paint = () => {};

  // The colour only belongs in the message when nails are being booked.
  form.addEventListener('input', () => { cor.disabled = !form.elements.servico.value.includes('unhas'); }, true);
  const refresh = () => form.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelectorAll('[data-servico]').forEach(a => a.addEventListener('click', () => { form.elements.servico.value = a.dataset.servico; refresh(); }));
  document.querySelectorAll('.row input').forEach(i => i.addEventListener('change', () => {
    const c = getComputedStyle(i.parentElement).getPropertyValue('--c').trim();
    root.style.setProperty('--cor', c); root.style.setProperty('--cor-ink', i.dataset.ink);
    $('[data-nome]').textContent = i.value; cor.value = i.value; refresh(); paint(c);
  }));

  const stage = $('.stage'), word = $('.word'), canvas = $('#verniz');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return; // the plain coloured word stays

  const VS = `#version 300 es
  in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`;
  const BLUR = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 d; uniform float s;
  void main(){ float a=0., w=0.; for(int i=-16;i<=16;i++){ float x=float(i)*s*.17, g=exp(-.5*x*x/(s*s)); a+=texture(t,uv+d*x).r*g; w+=g; } o=vec4(a/w,0,0,1); }`;
  const LIT = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D h, c; uniform vec2 px, m; uniform float k;
  float H(vec2 u){ return sqrt(clamp(texture(h,u).r*2.-1.,0.,1.)); }
  float box(vec2 p, vec2 b, float f){ vec2 q=smoothstep(b+f,b-f,abs(p)); return q.x*q.y; }
  void main(){
    float b=texture(h,uv).r, e=1.25;
    vec2 g=vec2(H(uv+vec2(px.x*e,0))-H(uv-vec2(px.x*e,0)), H(uv+vec2(0,px.y*e))-H(uv-vec2(0,px.y*e)))/(2.*e);
    vec2 w=uv/px/k; g+=.005*vec2(sin(w.y*5.+w.x*2.3),cos(w.x*4.1-w.y*3.))/k*6.;
    vec3 n=normalize(vec3(-g*k*.62,1.)), r=reflect(vec3(0,0,-1),n);
    vec3 base=pow(texture(c,uv).rgb,vec3(2.2));
    float dif=max(dot(n,normalize(vec3(-.35,.7,.75))),0.), fr=pow(1.-max(n.z,0.),3.);
    vec2 l=r.xy-m*.18;
    float win=box(l-vec2(-.34,.56),vec2(.15,.2),.03)*(1.-.9*box(l-vec2(-.34,.56),vec2(.012,.3),.006)); // a window, with its bar
    float strip=box(l-vec2(.5,-.52),vec2(.34,.045),.04);
    vec3 col=base*(.34+.95*dif)+base*fr*.5+vec3(1.,.99,.96)*win*.95+vec3(.85,.93,1.)*strip*.35+vec3(.9,.96,1.)*fr*.16*smoothstep(-.2,.9,r.y);
    col=pow(clamp(col,0.,1.),vec3(1./2.2));
    float a=smoothstep(.49,.54,b), sh=smoothstep(.1,.95,texture(h,uv+vec2(-.05,.075)*k*px).r)*.3;
    o=vec4(mix(vec3(.09,.12,.08)*sh,col,a),mix(sh,1.,a));
  }`;
  const program = fs => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); });
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return [p, n => gl.getUniformLocation(p, n)];
  };
  const texture = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  };
  const [blur, bu] = program(BLUR), [lit, lu] = program(LIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const maskT = texture(), colT = texture(), passes = [0, 1].map(() => ({ t: texture(), f: gl.createFramebuffer() }));

  const layer = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const [mask, M] = layer(), [strokes, S] = layer(), [colour, C] = layer();
  let Q = 1, W, HT, size, base, drips = [], grow = still ? 1 : 0, sweep = null, last = null, queued = false;
  let current = getComputedStyle(root).getPropertyValue('--cor').trim(), light = [0, 0];

  const layout = () => {
    const r = stage.getBoundingClientRect();
    const q = Math.max(1, Math.min(3, 1300 / r.width)); // small screens need a finer height map than their CSS pixels
    if (Math.round(r.width * q) === W && Math.round(r.height * q) === HT) return;
    Q = q; W = Math.round(r.width * q); HT = Math.round(r.height * q);
    const dpr = Math.max(Math.min(devicePixelRatio || 1, 2), Math.min(q, 2));
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    [mask, strokes].forEach(c => { c.width = W; c.height = HT; });
    colour.width = Math.ceil(W / 4); colour.height = Math.ceil(HT / 4);
    C.fillStyle = current; C.fillRect(0, 0, colour.width, colour.height);
    passes.forEach(p => {
      gl.bindTexture(gl.TEXTURE_2D, p.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, HT, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.t, 0);
    });
    size = parseFloat(getComputedStyle(word).fontSize) * Q;
    write();
    // Hang the drips from the real underside of the letters.
    const width = M.measureText('Mucifal').width, x0 = (W - width) / 2;
    drips = [[.035, .17, .03], [.205, .06, .024], [.61, .19, .032], [.79, .07, .024], [.965, .12, .028]].map(([fx, len, r]) => {
      const x = Math.round(x0 + width * fx), col = M.getImageData(x, 0, 1, HT).data;
      let y = HT - 1; while (y > 0 && col[y * 4] < 128) y--;
      return { x, y, len: len * size, r: r * size };
    }).filter(d => d.y > base - size * .2);
  };
  const write = () => {
    M.globalCompositeOperation = 'source-over'; M.fillStyle = '#000'; M.fillRect(0, 0, W, HT);
    M.fillStyle = '#fff'; M.font = `${size}px "Bagel Fat One"`; M.textAlign = 'center'; M.textBaseline = 'alphabetic';
    const t = M.measureText('Mucifal'); base = (size * 1.02 - t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 2 + t.fontBoundingBoxAscent;
    M.fillText('Mucifal', W / 2, base);
  };
  const draw = () => {
    layout(); write();
    drips.forEach((d, i) => {
      const t = Math.min(1, Math.max(0, grow * 1.5 - i * .1)), l = d.len * (1 - Math.pow(1 - t, 3));
      if (t <= 0) return;
      M.beginPath(); M.moveTo(d.x - d.r * 2, d.y - d.r); M.quadraticCurveTo(d.x - d.r, d.y, d.x - d.r, d.y + l); M.arc(d.x, d.y + l, d.r * 1.15, Math.PI, 0, true); M.quadraticCurveTo(d.x + d.r, d.y, d.x + d.r * 2, d.y - d.r); M.fill();
    });
    M.globalCompositeOperation = 'lighten'; M.drawImage(strokes, 0, 0);
    if (sweep) { // the new colour is brushed on from left to right
      const w = colour.width, h = colour.height, x = (w * 1.25) * sweep.t; C.fillStyle = sweep.c; C.beginPath(); C.moveTo(0, 0);
      for (let y = 0; y <= h; y += 2) C.lineTo(x - w * .1 + Math.sin(y / h * 9) * w * .025 - (y / h) * w * .1, y);
      C.lineTo(0, h); C.fill();
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, colour);
    gl.bindTexture(gl.TEXTURE_2D, maskT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    gl.useProgram(blur); gl.uniform1f(bu('s'), Math.max(1.5, size * .021)); gl.viewport(0, 0, W, HT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, passes[0].f); gl.uniform2f(bu('d'), 1 / W, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, passes[0].t); gl.bindFramebuffer(gl.FRAMEBUFFER, passes[1].f); gl.uniform2f(bu('d'), 0, 1 / HT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(lit); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, passes[1].t); gl.uniform1i(lu('h'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, colT); gl.uniform1i(lu('c'), 1);
    gl.uniform2f(lu('px'), 1 / W, 1 / HT); gl.uniform2f(lu('m'), ...light); gl.uniform1f(lu('k'), size * .11);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = now => {
    queued = false;
    const dt = last ? Math.min(50, now - last) : 16; last = now;
    if (grow < 1) grow = Math.min(1, grow + dt / 4200);
    if (sweep) sweep.t += dt / 700;
    draw();
    if (sweep && sweep.t >= 1) sweep = null;
    if (grow < 1 || sweep) ask(); else last = null;
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };

  paint = c => {
    if (sweep) { C.fillStyle = sweep.c; C.fillRect(0, 0, colour.width, colour.height); }
    current = c; sweep = { c, t: still ? 1 : 0 }; ask();
  };

  let pen = null;
  const at = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) * Q, (e.clientY - r.top) * Q]; };
  const dab = (a, b) => {
    const line = (c, col, s, w) => { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w * s; c.beginPath(); c.moveTo(a[0] * s, a[1] * s); c.lineTo(b[0] * s, b[1] * s); c.stroke(); };
    line(S, '#fff', 1, size * .13); line(C, current, .25, size * .2);
    $('[data-acetona]').classList.add('on'); ask();
  };
  stage.addEventListener('pointerdown', e => { if (e.button) return; pen = at(e); if (e.pointerType === 'mouse') { stage.setPointerCapture(e.pointerId); dab(pen, pen); } });
  stage.addEventListener('pointermove', e => {
    const p = at(e); light = [p[0] / W - .5, .5 - p[1] / HT];
    if (pen) { dab(pen, p); pen = p; } else ask();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => stage.addEventListener(t, () => { pen = null; }));
  $('[data-acetona]').addEventListener('click', e => { S.clearRect(0, 0, W, HT); C.fillStyle = current; C.fillRect(0, 0, colour.width, colour.height); e.target.classList.remove('on'); ask(); });
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('wet'));

  document.fonts.load('100px "Bagel Fat One"', 'Mucifal').then(() => {
    draw(); root.classList.add('wet');
    $('[data-dica]').textContent = '. O verniz está fresco: pinte por cima do nome.';
    new ResizeObserver(ask).observe(stage); ask();
  });
})();
