// Small WebGL2 helper shared by the demos in /demo.
const QUAD_VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }`;
function glKit(canvas, options) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, ...options });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const at = {};
    return { p, loc: n => n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n)) };
  };
  const set = (prog, uniforms) => {
    gl.useProgram(prog.p);
    let unit = 0;
    for (const [n, v] of Object.entries(uniforms)) {
      const l = prog.loc(n);
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (Array.isArray(v)) gl[`uniform${v.length}f`](l, ...v);
      else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); gl.uniform1i(l, unit++); }
    }
  };
  const texture = () => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    return t;
  };
  const upload = (t, source, flip = true) => { // a canvas, or { w, h, data } bytes
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    if (source.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, source.w, source.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };
  const target = (w, h) => {
    const t = texture(), f = gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  };
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const quad = (prog, to, uniforms) => {
    set(prog, uniforms); gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { gl, program, pass: fs => program(QUAD_VS, `#version 300 es\nprecision highp float; in vec2 uv; out vec4 o;${fs}`), set, texture, upload, target, quad };
}

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Calls frame(dt) while it returns true, only when the element is on screen. Returns wake().
function animate(el, frame) {
  let queued = false, last = 0, seen = true;
  const tick = now => { queued = false; if (!seen) return; const dt = last ? Math.min(.1, (now - last) / 1000) : .016; last = now; if (frame(dt)) wake(); else last = 0; };
  const wake = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (seen) wake(); }).observe(el);
  return wake;
}
// Mouse drags and sideways touch swipes over el; up and down still scrolls the page.
function drag(el, { move, hover, end }) {
  let from = null;
  const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const free = e => e.target.closest('a,button,label,input');
  el.addEventListener('pointerdown', e => { if (e.button || free(e)) return; from = at(e); if (e.pointerType === 'mouse') { el.setPointerCapture(e.pointerId); e.preventDefault(); } move(from, from); });
  el.addEventListener('pointermove', e => { const p = at(e); if (from) { move(from, p); from = p; } else if (hover) hover(p); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => { if (from && end) end(); from = null; }));
}

// Thousands of blades or hairs, drawn back to front. `look` is GLSL filling dir, len, wide, curl, root colour (c0) and tip colour (c1).
// The field is a coarse grid of bytes: r,g = direction, b = length, a = free for the page.
function strands(canvas, { gap, cell, segments = 4, look }) {
  const kit = glKit(canvas, { antialias: true }); if (!kit) return null;
  const { gl } = kit, n = (segments + 1) * 2;
  const prog = kit.program(`#version 300 es
  precision highp float; layout(location=1) in vec2 root; layout(location=2) in vec3 rnd; uniform sampler2D field; uniform vec2 size; uniform float time, unit; uniform vec4 opt; uniform vec3 band; out vec4 col;${NOISE}
  void main(){
    float s=float(gl_VertexID/2)/float(${segments}), side=float(gl_VertexID%2)*2.-1.; vec4 f=texture(field,root/size);
    vec2 dir=vec2(0,1), curl=vec2(0); float len=20., wide=2., shape=1.-pow(s,1.6), blend=s; vec3 c0=vec3(0), c1=vec3(1); ${look}
    vec2 q=root+(dir*s+curl*s*s)*len, tan=normalize(dir+2.*curl*s+1e-4), nor=vec2(-tan.y,tan.x);
    q+=nor*side*wide*.5*shape; col=vec4(mix(c0,c1,blend)*(1.+.12*side),1.); if(len<=0.) q=vec2(-99.);
    gl_Position=vec4(q.x/size.x*2.-1.,1.-q.y/size.y*2.,0,1);
  }`, `#version 300 es
  precision highp float; in vec4 col; out vec4 o; void main(){ o=col; }`);
  const vao = gl.createVertexArray(), buffer = gl.createBuffer(), tex = kit.texture();
  let sharp = Math.min(devicePixelRatio || 1, 2), last = 0, slow = 0; // drops resolution when the device cannot keep up
  const pace = () => {
    const now = performance.now(), gap = now - last; last = now; if (gap > 200) return;
    slow = Math.max(0, slow + (gap > 40 ? 1 : -1)); if (slow < 12 || sharp <= 1) return;
    slow = 0; sharp = Math.max(1, sharp - .25); canvas.width = me.w * sharp; canvas.height = me.h * sharp;
  };
  const me = { w: 0, h: 0, count: 0, field: null, dirty: true,
    resize(w, h, pad = 0) { // false when nothing changed
      w = Math.round(w); h = Math.round(h); if (w === me.w && h === me.h) return false;
      me.w = w; me.h = h; canvas.width = w * sharp; canvas.height = h * sharp;
      const roots = []; let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = -pad; y < h + pad; y += gap) for (let x = -pad; x < w + pad; x += gap) roots.push([x + r() * gap * 1.4, y + r() * gap * 1.4, r(), r(), r()]);
      roots.sort((a, b) => a[1] - b[1]); me.count = roots.length;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(roots.flat()), gl.STATIC_DRAW);
      [[1, 2, 0], [2, 3, 8]].forEach(([l, size, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 20, off); gl.vertexAttribDivisor(l, 1); });
      me.field = { w: Math.ceil(w / cell), h: Math.ceil(h / cell) }; me.field.data = new Uint8Array(me.field.w * me.field.h * 4);
      return true;
    },
    brush([x0, y0], [x1, y1], radius, fn) { // fn(bytes, index, strength) for every cell near the segment
      const { w, h, data } = me.field, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
      for (let j = Math.max(0, Math.floor((Math.min(y0, y1) - radius) / cell)); j < Math.min(h, (Math.max(y0, y1) + radius) / cell); j++)
        for (let i = Math.max(0, Math.floor((Math.min(x0, x1) - radius) / cell)); i < Math.min(w, (Math.max(x0, x1) + radius) / cell); i++) {
          const x = (i + .5) * cell, y = (j + .5) * cell, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)), d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
          if (d < radius) fn(data, (j * w + i) * 4, 1 - d / radius);
        }
      me.dirty = true;
    },
    draw(uniforms) {
      pace();
      if (me.dirty) { kit.upload(tex, me.field, false); me.dirty = false; }
      kit.set(prog, { field: tex, size: [me.w, me.h], ...uniforms });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, n, me.count);
    } };
  return me;
}
