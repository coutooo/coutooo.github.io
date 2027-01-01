// A coat of fur to stroke, with the clinic's name on the collar.
(() => {
  const stage = document.querySelector('.hero'), canvas = document.querySelector('#pelo'), collar = document.querySelector('.collar'), tag = document.querySelector('.tag');
  const coats = { caramelo: 0, preto: 1, tigrado: 2, malhado: 3 }, skin = ['#a06a34', '#131115', '#5d4830', '#6d4a31'];
  const fur = strands(canvas, { gap: innerWidth < 768 ? 3.3 : 3.8, cell: 8, look: `
    vec2 nap=f.rg*2.-1.; float k=opt.x, grow=.75+.5*rnd.x; vec2 p=root/unit;
    dir=normalize(nap+(rnd.yz-.5)*.55); len=unit*.33*grow; wide=max(1.3,unit*.0135)*(.7+.6*rnd.y); curl=vec2((rnd.x-.5)*.35,.22);
    float n=noise(p*1.3+4.), m=noise(p*5.+2.), v=rnd.z;
    vec3 a=mix(vec3(.84,.50,.20),vec3(1.,.79,.48),clamp(n*.9+v*.45-.1,0.,1.));
    if(k>.5&&k<1.5) a=mix(vec3(.055,.05,.06),vec3(.15,.135,.15),v*.7+n*.3);
    if(k>1.5&&k<2.5){ float st=sin((p.x*.95+p.y*.28+noise(p*1.1)*1.5)*9.5); a=mix(vec3(.58,.46,.33),vec3(.76,.65,.50),v*.7+n*.3); a=mix(a,vec3(.24,.17,.12),smoothstep(.0,.9,st+(v-.5)*.9)*smoothstep(.22,.55,noise(p*1.7+7.))*.88); }
    if(k>2.5){ float s1=smoothstep(.5,.56,noise(p*.75+21.)+(v-.5)*.06); a=mix(vec3(.93,.90,.85),mix(vec3(.20,.13,.10),vec3(.62,.33,.14),step(.5,noise(p*.5+3.))),s1); a*=.93+.1*v; }
    float ang=dot(dir,normalize(vec2(.75,-.5))), sheen=pow(sqrt(max(0.,1.-ang*ang)),7.);
    float below=root.y-(band.x+band.y*root.x), sh=1.-.62*smoothstep(unit*.34,0.,abs(below)-band.z)*step(0.,below);
    if(below<0.) len*=mix(.5,1.,smoothstep(0.,unit*.5,-below-band.z));
    if(abs(below)<band.z) len=0.;
    c0=a*(k<.5?.54:.42)*sh; c1=(a*(1.02+.3*(m-.5))+(.13+.5*a)*sheen*.5)*sh;` });
  const flow = (x, y, i, d) => { const a = Math.PI * (.5 + .16 * Math.sin(x * .0042 + y * .002) + .1 * Math.sin(y * .011 - x * .003)); d[i] = 127.5 + Math.cos(a) * 127; d[i + 1] = 127.5 + Math.sin(a) * 127; };
  let unit = 150, coat = 0, angle = 7, speed = 0;
  const comb = () => { const { w, h, data } = fur.field; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) flow(i * 8, j * 8, (j * w + i) * 4, data); fur.dirty = true; };
  const frame = dt => {
    if (fur) stage.style.backgroundColor = skin[coat];
    speed += (-angle * 38 - speed * 2.1) * dt; angle += speed * dt; tag.style.setProperty('--swing', `${angle.toFixed(2)}deg`);
    const swinging = Math.abs(angle) + Math.abs(speed) > .08;
    if (!fur) return swinging;
    const r = stage.getBoundingClientRect(); unit = Math.max(92, Math.min(150, r.width * .15));
    if (fur.resize(r.width, r.height, 30)) comb();
    const box = collar.getBoundingClientRect(), slope = -Math.tan(3.2 * Math.PI / 180);
    fur.draw({ unit, opt: [coat, 0, 0, 0], time: 0, band: [(box.top + box.bottom) / 2 - r.top - slope * r.width / 2, slope, collar.offsetHeight / 2] });
    return swinging;
  };
  const wake = animate(stage, frame);
  document.querySelectorAll('[name=pelo]').forEach(i => i.addEventListener('change', () => { coat = coats[i.value]; speed += 40; wake(); }));
  new ResizeObserver(wake).observe(stage);
  if (!fur) return;
  stage.classList.add('on');
  drag(stage, { move(a, b) { // the hand lays the coat the way it moves
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < .5) return;
    fur.brush(a, b, unit * .62, (d, i, s) => { const k = Math.min(1, s * 1.5) * Math.min(1, l / 9); d[i] += (127.5 + dx / l * 127 - d[i]) * k; d[i + 1] += (127.5 + dy / l * 127 - d[i + 1]) * k; });
    if (!calm) speed += dx * .5; wake();
  } });
  tag.addEventListener('pointerenter', () => { if (!calm) { speed += 130; wake(); } });
  document.fonts.ready.then(wake);
})();
