// A lawn grown blade by blade, with the gardener's name mown into it. Dragging mows more.
(() => {
  const stage = document.querySelector('.lawn'), canvas = document.querySelector('#relva'), mower = document.querySelector('.mower'), grow = document.querySelector('[data-crescer]');
  const grass = strands(canvas, { gap: innerWidth < 768 ? 3.6 : 4.4, cell: 4, segments: 6, look: `
    float tall=f.b, turn=f.a*2.-1.; vec2 p=root/unit; float plot=noise(p*1.1+2.), gust=noise(vec2(p.x*.9-time*.55,p.y*1.4+time*.12));
    float lean=(rnd.x-.5)*.75+(gust-.5)*1.1*tall; dir=vec2((rnd.x-.5)*.5+turn*.28*(1.-tall),-1.); curl=vec2(lean,.12+.25*abs(lean));
    len=unit*mix(.13,.37,tall)*(.7+.6*rnd.y); wide=max(1.7,unit*.021)*(.7+.6*rnd.z)*mix(2.7,1.,tall);
    vec3 dry=vec3(.66,.62,.26); float d=opt.x;
    vec3 a=mix(vec3(.11,.33,.08),vec3(.30,.55,.13),clamp(plot*.8+rnd.z*.5-.15,0.,1.)); a=mix(a,mix(dry,a,rnd.x*.5+.15),d*(.45+.55*plot));
    vec3 cut=mix(vec3(.74,.90,.40),vec3(.64,.83,.32),step(0.,turn)); cut=mix(cut,vec3(.80,.77,.45),d*.55);
    a=mix(cut*(.9+.2*rnd.z),a,tall); c0=a*mix(.80,.15,tall); c1=a*mix(1.06,1.12+.25*gust,tall);
    float bloom=step(1.-opt.y*.006,rnd.y)*step(.5,tall); if(bloom>0.){ len=unit*.42; wide=unit*.15; curl*=.35; shape=s<.6?.09:(s<.7?.75:(s<.9?1.:.55)); blend=s<.6?0.:1.; c0=vec3(.25,.45,.12); c1=mix(mix(vec3(1.,.98,.92),vec3(1.,.80,.16),step(.6,rnd.x)),vec3(.95,.45,.62),step(.8,rnd.x))*(.86+.16*s); }` });
  // how dry the lawn is and how much is in flower, January to December
  const dry = [0, 0, 0, 0, 0, .2, .55, .8, .5, .15, .05, 0], bloom = [0, .2, 1, 1.6, 1.3, .5, .15, 0, .1, .15, 0, 0];
  let unit = 100, t = 0, text = null, wave = calm ? 1 : 0, season = [dry[lisbon.month], bloom[lisbon.month]], goal = season, parked = 0;
  window.lawnMonth = i => { goal = [dry[i], bloom[i]]; wake(); };
  if (!grass) return;
  const plant = () => {
    const { w, h, data } = grass.field, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
    const wide = grass.w > 700, lines = wide ? ['Pedro Rocha'] : ['Pedro', 'Rocha'];
    x.font = '800 100px "Bricolage Grotesque"'; const fit = Math.min(w * (wide ? .88 : .9) / Math.max(...lines.map(l => x.measureText(l).width)) * 100, h * (wide ? .66 : .44));
    x.font = `800 ${fit}px "Bricolage Grotesque"`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.lineWidth = fit * .025; x.strokeStyle = '#fff'; x.lineJoin = 'round';
    lines.forEach((l, i) => { const y = h * .5 + fit * (.36 + (i - (lines.length - 1) / 2) * .9); x.fillText(l, w / 2, y); x.strokeText(l, w / 2, y); });
    text = x.getImageData(0, 0, w, h).data; unit = Math.max(64, fit * 4 * .46);
    for (let k = 0; k < w * h; k++) { data[k * 4] = data[k * 4 + 1] = 127; data[k * 4 + 2] = 255; data[k * 4 + 3] = 127; }
    wave = calm ? 1 : 0; mow(0, 1);
  };
  const mow = (from, to) => { // the name is cut in diagonal passes, left to right
    const { w, h, data } = grass.field;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, v = (i + (h - j) * .25) / (w + h * .25); if (v >= from && v < to && text[k * 4 + 3] > 20) { data[k * 4 + 2] = Math.min(data[k * 4 + 2], 255 - text[k * 4 + 3]); data[k * 4 + 3] = Math.floor((i + j * .35) / (unit * .07)) % 2 ? 200 : 55; } }
    grass.dirty = true;
  };
  const park = (p, angle) => { mower.style.opacity = 1; mower.style.width = `${unit * 1.25}px`; mower.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) rotate(${angle}rad)`; parked = 1.6; };
  let ready = false; // nothing is measured or drawn before the web font arrives
  const frame = dt => {
    if (!ready) return false;
    const r = stage.getBoundingClientRect(); if (grass.resize(r.width, r.height, 44)) { plant(); if (wave < 1) { const d = grass.field.data; for (let k = 2; k < d.length; k += 4) d[k] = 255; } }
    if (wave < 1) { const w = wave; wave = Math.min(1, wave + dt / 2.2); mow(w, wave + 1e-6); }
    if (!calm) t += dt; season = season.map((v, i) => v + (goal[i] - v) * (calm ? 1 : Math.min(1, dt * 2.2)));
    if (parked > 0 && (parked -= dt) <= 0) mower.style.opacity = 0;
    grass.draw({ unit, time: t, opt: [...season, 0, 0], band: [0, 0, 0] });
    return !calm || parked > 0;
  };
  const wake = animate(stage, frame);
  let angle = 0;
  drag(stage, { move(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1]; if (Math.hypot(dx, dy) > 1.5) angle = Math.atan2(dy, dx);
    grass.brush(a, b, unit * .44, (d, i, s) => { const edge = Math.min(1, s * 7); d[i + 2] = Math.min(d[i + 2], 255 * (1 - edge)); if (edge > .5) d[i + 3] = Math.cos(angle) >= 0 ? 225 : 30; });
    park(b, angle); grow.hidden = false; wake();
  } });
  grow.addEventListener('click', () => { plant(); wave = 1; grow.hidden = true; mower.style.opacity = 0; wake(); });
  document.fonts.load('800 80px "Bricolage Grotesque"').catch(() => 0).then(() => { ready = true; stage.classList.add('on'); new ResizeObserver(wake).observe(stage); wake(); });
})();
