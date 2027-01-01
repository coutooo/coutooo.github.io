// Shaving foam over the name. The razor clears it; what is left is shaded as thick, matte foam.
(() => {
  const stage = document.querySelector('.stage'), canvas = document.querySelector('#espuma'), razor = document.querySelector('.razor'), again = document.querySelector('[data-espuma]');
  const lines = [...document.querySelectorAll('h1 span')], kit = glKit(canvas); if (!kit) return;
  const blur = kit.pass(`uniform sampler2D t; uniform vec2 d; void main(){ float a=0.,w=0.; for(int i=-12;i<=12;i++){ float x=float(i), g=exp(-x*x/60.); a+=texture(t,uv+d*x).r*g; w+=g; } o=vec4(a/w); }`);
  const foam = kit.pass(`uniform sampler2D h; uniform vec2 size; uniform float u;${NOISE}
  float H(vec2 p){ float m=texture(h,p/size).r; vec2 q=p/u;
    q+=vec2(noise(q*1.7),noise(q*1.7+9.))*.9; // folds, as if spread with a brush
    float lump=noise(q*vec2(1.3,2.1))*.62+noise(q*vec2(3.1,4.7)+5.)*.26+noise(q*9.)*.06;
    return smoothstep(.3,1.,m+(lump-.45)*.42)*(.5+lump*.9)+noise(p/u*34.)*.006; }
  void main(){ vec2 p=uv*size; if(max(texture(h,uv).r,texture(h,(p+vec2(-.07,.11)*u)/size).r)<.03){ o=vec4(0); return; } float e=1.2, c=H(p);
    vec2 g=vec2(H(p+vec2(e,0))-H(p-vec2(e,0)),H(p+vec2(0,e))-H(p-vec2(0,e)))/(2.*e)*u*.5;
    vec3 n=normalize(vec3(-g,1.)), l=normalize(vec3(-.5,.75,.62));
    float d=dot(n,l)*.5+.5, cav=smoothstep(.15,1.,c), pore=noise(p/u*46.);
    vec3 col=mix(vec3(.66,.74,.76),vec3(1.,1.,.985),smoothstep(.22,.82,d))*mix(.84,1.,cav); col-=.035*smoothstep(.8,.97,pore); col+=.09*pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),40.);
    float a=smoothstep(.02,.16,c), s=smoothstep(.0,.5,H(p+vec2(-.07,.11)*u))*.42;
    o=vec4(mix(vec3(0),clamp(col,0.,1.),a),mix(s,1.,a)); }`);
  const mask = document.createElement('canvas'), m = mask.getContext('2d'), wet = document.createElement('canvas'), w2 = wet.getContext('2d'), tex = kit.texture();
  let W = 0, H = 0, u = 0, size = 0, a, b, intro = null, pile = null, busy = 0;
  const S = .5; // the mask is half size; the blur hides it
  const lather = () => {
    m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.fillStyle = '#fff';
    const r = lines.map(l => l.getBoundingClientRect()), s = stage.getBoundingClientRect(), x0 = Math.min(...r.map(q => q.left)) - s.left, x1 = Math.max(...r.map(q => q.right)) - s.left, y0 = r[0].top - s.top, y1 = r[r.length - 1].bottom - s.top;
    for (let i = 0; i <= 46; i++) { // overlapping dollops, uneven at the rim
      const f = i / 46, x = x0 - size * .22 + (x1 - x0 + size * .44) * f, k = .5 + .5 * Math.sin(i * 2.4) * Math.cos(i * .9);
      m.beginPath(); m.ellipse(x, (y0 + y1) / 2 + Math.sin(i * 1.7) * size * .05, size * .34, (y1 - y0) / 2 + size * (.17 + .15 * k), 0, 0, 7); m.fill();
    }
  };
  const shave = (x0, y0, x1, y1, tall) => {
    m.fillStyle = '#000'; m.beginPath(); m.moveTo(x0, y0 - tall / 2); m.lineTo(x1, y1 - tall / 2); m.lineTo(x1, y1 + tall / 2); m.lineTo(x0, y0 + tall / 2); m.fill();
    m.fillRect(x1 - 3, y1 - tall / 2, 6, tall);
  };
  const place = (x, y, tall, flip) => { razor.style.opacity = 1; razor.style.height = `${tall * 2.15}px`; razor.style.transform = `translate(${x}px,${y - tall / 2}px) scaleX(${flip ? -1 : 1})`; };
  const layout = () => {
    const r = stage.getBoundingClientRect(); if (r.width === W && r.height === H) return;
    W = r.width; H = r.height; const d = Math.min(devicePixelRatio || 1, 1.5); canvas.width = W * d; canvas.height = H * d;
    mask.width = W * S; mask.height = H * S; m.scale(S, S); wet.width = mask.width; wet.height = mask.height; size = parseFloat(getComputedStyle(lines[0]).fontSize); u = size * .62;
    a?.free(); b?.free(); a = kit.target(mask.width, mask.height); b = kit.target(mask.width, mask.height);
    lather(); start(calm ? 1 : 0);
  };
  const start = t => { intro = { t, at: 0 }; };
  const track = () => { // one pass per line, with a beat to lift the blade
    const s = stage.getBoundingClientRect();
    return lines.map((l, i) => { const q = l.getBoundingClientRect(); return { x0: q.left - s.left - size * .2, x1: q.right - s.left + size * (i === lines.length - 1 || lines[0].offsetTop !== lines[1].offsetTop ? .75 : .2), y: q.top - s.top + q.height * .5, tall: q.height * .98 }; });
  };
  let ready = false; // nothing is measured or drawn before the web font arrives
  const frame = dt => {
    if (!ready) return false;
    layout();
    if (intro) {
      const way = track(), total = way.length, before = intro.t; intro.t = Math.min(1, intro.t + dt / (1.15 * total));
      way.forEach((w, i) => {
        const e = v => { v = Math.max(0, Math.min(1, v * total - i)); return v * v * (3 - 2 * v); }, p = e(calm ? 0 : before), q = e(intro.t);
        if (q > p) { const x = w.x0 + (w.x1 - w.x0) * q; shave(w.x0 + (w.x1 - w.x0) * p, w.y, x, w.y, w.tall); pile = { x: x + size * .05, y: w.y, tall: w.tall, r: size * .09 * Math.sin(Math.PI * Math.min(1, q * 1.05)) }; if (!calm) place(x, w.y, w.tall, false); }
      });
      if (intro.t >= 1) { intro = null; pile = null; razor.style.opacity = 0; }
    }
    w2.setTransform(1, 0, 0, 1, 0, 0); w2.drawImage(mask, 0, 0);
    if (pile) { w2.scale(S, S); w2.fillStyle = '#fff'; w2.beginPath(); w2.ellipse(pile.x + pile.r, pile.y, Math.max(0, pile.r), pile.tall * .46, 0, 0, 7); w2.fill(); } // foam riding on the blade
    kit.upload(tex, wet);
    kit.quad(blur, a, { t: tex, d: [u / 62 / W, 0] }); kit.quad(blur, b, { t: a, d: [0, u / 62 / H] });
    kit.quad(foam, null, { h: b, size: [W, H], u });
    return !!intro || (busy -= dt) > 0;
  };
  const wake = animate(stage, frame);
  let right = true, turn = 0;
  drag(stage, {
    move(p, q) { if (intro) return; clearTimeout(turn); const tall = Math.min(size * .8, 130); if (Math.abs(q[0] - p[0]) > 1) right = q[0] > p[0]; shave(p[0], p[1], q[0], q[1], tall); pile = { x: q[0] + (right ? 1 : -1) * size * .05 - (right ? 0 : size * .1), y: q[1], tall, r: size * .05 }; place(q[0], q[1], tall, !right); again.hidden = false; busy = .1; wake(); },
    hover(p) { if (!intro && matchMedia('(hover:hover)').matches) place(p[0], p[1], Math.min(size * .8, 130), false); },
    end() { pile = null; wake(); }
  });
  stage.addEventListener('pointerleave', () => { if (!intro) razor.style.opacity = 0; });
  again.addEventListener('click', () => { // the visitor's turn; the razor finishes the job if nobody does
    lather(); intro = pile = null; const w = track()[0]; place(w.x0, w.y, Math.min(size * .8, 130), false); wake();
    clearTimeout(turn); turn = setTimeout(() => { start(calm ? 1 : 0); wake(); }, 5000);
  });
  document.fonts.load('80px Bevan').catch(() => 0).then(() => { ready = true; stage.classList.add('on'); again.hidden = false; new ResizeObserver(wake).observe(stage); wake(); });
})();
