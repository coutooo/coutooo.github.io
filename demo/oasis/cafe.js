// A cup of coffee seen from above. The name is poured in milk and the visitor can stir it; left alone, it settles back.
(() => {
  const cup = document.querySelector('.cup'), canvas = document.querySelector('#cafe'), kit = glKit(canvas); if (!kit) return;
  const R = .565; // coffee radius, as a share of half the canvas
  const N = 192, D = 448, inside = `float cup(vec2 u){ return step(length(u*2.-1.),.985); }`;
  const advect = kit.pass(`uniform sampler2D v,t; uniform float dt,keep,shift;${inside} void main(){ vec2 s=texture(v,uv).xy*dt; vec4 c=texture(t,uv-s); o=vec4((c.xy-s*shift)*keep*(shift>.5?1.:cup(uv)),0,1); }`);
  const splat = kit.pass(`uniform sampler2D t; uniform vec2 a,b,f; uniform float r; void main(){ vec2 d=b-a,p=uv-a; float k=clamp(dot(p,d)/max(dot(d,d),1e-6),0.,1.),q=length(p-d*k); o=vec4(texture(t,uv).xy+f*exp(-q*q/(r*r)),0,1); }`);
  const diverge = kit.pass(`uniform sampler2D v; uniform float e; void main(){ o=vec4(.5*(texture(v,uv+vec2(e,0)).x-texture(v,uv-vec2(e,0)).x+texture(v,uv+vec2(0,e)).y-texture(v,uv-vec2(0,e)).y),0,0,1); }`);
  const relax = kit.pass(`uniform sampler2D p,d; uniform float e; void main(){ o=vec4((texture(p,uv+vec2(e,0)).x+texture(p,uv-vec2(e,0)).x+texture(p,uv+vec2(0,e)).x+texture(p,uv-vec2(0,e)).x-texture(d,uv).x)*.25,0,0,1); }`);
  const project = kit.pass(`uniform sampler2D v,p; uniform float e;${inside} void main(){ vec2 g=.5*vec2(texture(p,uv+vec2(e,0)).x-texture(p,uv-vec2(e,0)).x,texture(p,uv+vec2(0,e)).x-texture(p,uv-vec2(0,e)).x); o=vec4((texture(v,uv).xy-g)*cup(uv),0,1); }`);
  const show = kit.pass(`uniform sampler2D disp,milk,vel; uniform float spin,px;${NOISE}
  float ring(float r,float c,float w){ return exp(-pow((r-c)/w,2.)); }
  void over(inout vec4 d,vec3 c,float a){ d=vec4(mix(d.rgb,c,a),mix(d.a,1.,a)); }
  float edge(float d){ return smoothstep(px,-px,d); }
  void main(){
    vec2 p=uv*2.-1.; p*=1.02; float r=length(p); vec2 n=p/max(r,1e-4), L=normalize(vec2(-.6,.8)); float lit=dot(n,L);
    // shadows on the table
    vec2 sp=p-vec2(.055,-.075); float sh=smoothstep(.98,.8,length(sp))*.34; vec4 c=vec4(vec3(.10,.03,.0)*0.,sh);
    vec3 china=vec3(.985,.975,.955);
    // saucer: a dished plate, lit by its slope
    float sl=-.9*ring(r,.885,.035)+.8*ring(r,.80,.05)-.35*ring(r,.68,.05);
    vec3 s=china*(.90+.16*lit*sl*-1.)-.05*ring(r,.845,.012); s+=.22*pow(max(0.,lit),14.)*ring(r,.862,.016);
    s=mix(s,vec3(.76,.22,.10),smoothstep(px*1.5,0.,abs(r-.835)-.0065)*.92);
    float cs=smoothstep(.80,.60,length(p-vec2(.06,-.085))); s*=1.-.42*cs; s*=vec3(1.,.985-.02*cs,.96-.04*cs); over(c,s,edge(r-.90));
    // handle
    vec2 h=p-vec2(.70,-.245); h=mat2(.94,-.34,.34,.94)*h; vec2 b=abs(h)-vec2(.125,.028); float hd=length(max(b,0.))-.030+min(max(b.x,b.y),0.);
    float hs=length(max(abs(h-vec2(.035,-.05))-vec2(.125,.028),0.))-.03; c.rgb*=1.-.33*smoothstep(.05,-.02,hs)*c.a*step(.62,r);
    over(c,china*(.86+.13*smoothstep(-.05,.05,h.y))+.25*ring(h.y,.022,.009),edge(hd));
    // rim and inner wall
    float rim=.665; over(c,china*(.93+.10*lit*clamp((r-.642)/.02,-1.,1.))+.28*pow(max(lit,0.),9.)*ring(r,.650,.008)+.16*pow(max(-lit,0.),9.)*ring(r,.637,.006),edge(r-rim));
    over(c,china*(.80-.24*lit)*(1.-.25*smoothstep(.62,.57,r)),edge(r-.622));
    // coffee
    vec2 q=p/${R.toFixed(3)}; float cr=length(q);
    if(cr<1.02){
      float a=spin*pow(max(0.,1.-cr*.93),1.4); mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 u=q*.5+.5; vec2 k=u+texture(disp,u).xy; k=(m*(k*2.-1.))*.5+.5;
      vec2 f=k*7.; float cloud=fbm(f+1.6*vec2(fbm(f*.8+3.),fbm(f*.8+9.))), bub=noise(k*150.)*.5+noise(k*310.)*.5;
      vec3 cof=mix(vec3(.23,.085,.022),vec3(.60,.315,.115),smoothstep(.2,.78,cloud)); cof=mix(cof,vec3(.69,.41,.18),smoothstep(.80,1.,cr)*.75); cof*=.93+.14*bub;
      float mk=texture(milk,k).r; mk=smoothstep(.34,.66,mk+(bub-.5)*.10+(cloud-.45)*.12); cof=mix(cof,vec3(.975,.90,.765)*(.965+.05*bub),mk*.97); cof*=1.-.20*(1.-mk)*smoothstep(.0,.55,texture(milk,k).r);
      cof*=mix(.60,1.,smoothstep(1.,.90,cr)*.5+.5*smoothstep(-.25,.35,-(dot(q,L)-.78)));
      vec2 v=texture(vel,u).xy; vec2 w=q+v*.05*vec2(1,-1)+.006*vec2(noise(q*6.),noise(q*6.+4.)); w=mat2(.9,.43,-.43,.9)*(w-vec2(-.38,.60));
      float win=smoothstep(.155,.135,abs(w.x))*smoothstep(.085,.068,abs(w.y))*smoothstep(.004,.010,abs(w.x)); cof+=vec3(1.,.97,.9)*win*.30;
      over(c,cof,edge((cr-1.)*${R.toFixed(3)}));
    }
    o=c; if(c.a<.999) o=vec4(c.rgb*(r<.9||hd<px?1.:0.),c.a);
  }`);
  const pair = (w, h) => { let a = kit.target(w, h), b = kit.target(w, h); return { get now() { return a; }, get next() { return b; }, swap() { [a, b] = [b, a]; } }; };
  const vel = pair(N, N), disp = pair(D, D), pres = pair(N, N), div = kit.target(N, N), milk = kit.texture(), E = 1 / N;
  let size = 0, spin = calm ? 0 : 9, idle = 9, queue = [];
  const pour = () => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), s = c.width = c.height = 1024; x.fillStyle = '#000'; x.fillRect(0, 0, s, s); x.fillStyle = '#fff';
    x.textAlign = 'center'; x.font = '100px Caprasimo'; const f = 100 * s * .80 / x.measureText('Oásis').width; x.font = `${f}px Caprasimo`; x.fillText('Oásis', s / 2, s * .5 + f * .30);
    x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 15; [[.10, 1], [.155, .62]].forEach(([dy, k]) => { const y = s * (.655 + dy), l = s * .23 * k; x.beginPath(); for (let i = 0; i <= 40; i++) x.lineTo(s / 2 - l + 2 * l * i / 40, y + Math.sin(i / 40 * Math.PI * 4) * 12); x.stroke(); });
    const d = document.createElement('canvas'), z = d.getContext('2d'); d.width = d.height = 512; z.imageSmoothingQuality = 'high'; z.drawImage(c, 0, 0, 512, 512); kit.upload(milk, d);
  };
  const step = dt => {
    vel.now && kit.quad(advect, vel.next, { v: vel.now, t: vel.now, dt, keep: Math.exp(-dt * .85), shift: 0 }); vel.swap();
    queue.splice(0).forEach(([a, b]) => { kit.quad(splat, vel.next, { t: vel.now, a, b, f: [(b[0] - a[0]) * 15, (b[1] - a[1]) * 15], r: .045 }); vel.swap(); });
    kit.quad(diverge, div, { v: vel.now, e: E });
    for (let i = 0; i < 18; i++) { kit.quad(relax, pres.next, { p: pres.now, d: div, e: E }); pres.swap(); }
    kit.quad(project, vel.next, { v: vel.now, p: pres.now, e: E }); vel.swap();
    kit.quad(advect, disp.next, { v: vel.now, t: disp.now, dt, keep: idle > 2.2 ? Math.exp(-dt * 1.5) : 1, shift: 1 }); disp.swap();
  };
  let ready = false; // nothing is measured or drawn before the web font arrives
  const frame = dt => {
    if (!ready) return false;
    const s = cup.clientWidth; if (s !== size) { size = s; canvas.width = canvas.height = Math.min(1700, s * Math.min(devicePixelRatio || 1, 2)); }
    idle += dt; if (spin > .002) spin *= Math.exp(-dt * 1.9); else spin = 0;
    step(dt); kit.quad(show, null, { disp: disp.now, milk, vel: vel.now, spin, px: 2 / canvas.width });
    return spin > 0 || idle < 8;
  };
  const wake = animate(cup, frame);
  const to = p => { const s = cup.clientWidth, f = v => ((v / s * 2 - 1) * 1.02 / R) * .5 + .5; return [f(p[0]), 1 - f(p[1])]; };
  drag(cup, { move(a, b) { queue.push([to(a), to(b)]); idle = 0; wake(); } });
  document.fonts.load('100px Caprasimo', 'Oásis').catch(() => 0).then(() => { ready = true; pour(); cup.classList.add('on'); new ResizeObserver(wake).observe(cup); wake(); });
})();
