/* Hand engine: real 3D hands printed in two inks.
   Second ink: a flat, slightly misregistered shape. Key ink: the shading, as round dots that crumble into loose grains. */
(async () => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const heroEl = document.querySelector('#top .pin');
  const touchEl = document.querySelector('#contact .pin');
  let T;
  try { T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'); }
  catch (e) { root.classList.add('no-gl'); return; }
  const V = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- shaders ---------- */
  const light = { value: V(0, 6, 14) }, neg = { value: 0 };
  const NOISE = `
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
  const inkMat = new T.ShaderMaterial({
    glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { uL: light, uNeg: neg },
    vertexShader: `in float aH; in float aNail; out vec3 vN; out vec3 vW; out float vH; out float vD; out float vK;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vec4 v=viewMatrix*w; vD=-v.z; vH=aH/45.; vK=aNail; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `precision highp float;
      layout(location=0) out vec4 g0; layout(location=1) out vec4 g1;
      in vec3 vN; in vec3 vW; in float vH; in float vD; in float vK; uniform vec3 uL; uniform float uNeg;
      void main(){
        vec3 n=normalize(vN), eye=normalize(cameraPosition-vW); if(dot(n,eye)<0.) n=-n;
        vec3 ld=uL-vW; float dist=length(ld); ld/=dist;
        float key=max(dot(n,ld),0.), sky=max(dot(n,normalize(vec3(-.45,.8,.45))),0.), rim=pow(1.-max(dot(n,eye),0.),3.);
        float lit=clamp(key*1.05/(1.+dist*dist*.0022)+sky*.42+.03,0.,1.);
        float k=fwidth(vK)+1e-4, line=smoothstep(k*1.9,k*.7,abs(vK))*smoothstep(.35,.65,dot(n,eye)); lit=mix(lit,min(1.,lit+.22),smoothstep(-k,k,vK));
        g0=vec4(n.xy,vD,1.); g1=vec4(vH,clamp(mix(1.-lit+rim*.25,lit-rim*.1,uNeg),0.,1.),line,1.);
      }`
  });
  const col = { paper: { value: new T.Color() }, ink: { value: new T.Color() }, second: { value: new T.Color() } };
  const comp = new T.ShaderMaterial({
    glslVersion: T.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { t0: { value: null }, t1: { value: null }, tT: { value: null }, uRes: { value: new T.Vector2() }, uDpr: { value: 1 }, uUnit: { value: 1 }, uPaper: col.paper, uInk: col.ink, uSecond: col.second,
      uReveal: { value: 0 }, uFront: { value: 0 }, uCur: { value: new T.Vector2() }, uTouch: { value: 0 }, uBreak: { value: 0 }, uSand: { value: .6 }, tA: { value: null }, uShift: { value: 6 }, uFine: { value: 0 } },
    vertexShader: `out vec2 vU; void main(){vU=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `precision highp float; ${NOISE}
      in vec2 vU; out vec4 o; uniform sampler2D t0,t1,tT,tA; uniform float uShift,uFine; uniform vec2 uRes,uCur; uniform float uDpr,uUnit,uReveal,uFront,uTouch,uBreak,uSand; uniform vec3 uPaper,uInk,uSecond;
      /* under a point in css pixels: x = how dark, y = is there a hand, z = how far along the limb (0 wrist, 1 fingertip) */
      vec3 shade(vec2 q){ vec2 u=q*uDpr/uRes; vec4 s=texture(t1,u); return vec3(s.g,step(texture(t0,u).z,150.),s.r); }
      /* the previews are smaller than the hand, so they get finer dots; they mark themselves in the alpha of t1 */
      float small(vec2 q){ return step(texture(t1,q*uDpr/uRes).a,.75); }
      float near(vec2 q){ float d=length(q-uCur)/(120.*uUnit); return uTouch*exp(-d*d); }
      /* 0 = crisp dots, 1 = loose grains: sandy up the arm, wherever the cursor is, and everywhere once the page scrolls */
      float sand(vec2 q,float along){ return smoothstep(-.16,.16,uSand-along+(noise(q*.02)-.5)*.16)+near(q)*1.4+uBreak*6.; }
      vec2 drift(vec2 id,vec2 at){
        float a=6.283*hash(id+3.1), r=pow(hash(id+9.3),2.), n=near(at); vec2 away=normalize(at-uCur+.01);
        return vec2(cos(a),sin(a)*.8+.35)*r*(uBreak*190.+n*26.)*uUnit-away*n*r*34.*uUnit;
      }
      void main(){
        vec2 px=vU*uRes, q=px/uDpr; vec4 t=texture(tT,vU); float show=smoothstep(0.,.25,uReveal*1.35-vU.x*.5-(1.-vU.y)*.2-noise(q*.012)*.3);
        /* grains share one grid, so the flat ink and the shading fall apart together */
        float gc=1.7*mix(.85,1.,uUnit); vec2 id=floor(q/gc), at=(id+.5)*gc, dr=drift(id,at), j=vec2(hash(id+.5),hash(id+7.7))-.5;
        vec2 off=vec2(9.,-8.)*uUnit;
        vec2 fq=(uBreak+near(q)>.02?at:q)+dr; float under=shade(fq-off).y;
        if(uFine>.5){ vec2 a=fq-off, b=fq-off*.5; under=max(under*(1.-small(a)),shade(b).y*small(b)); }
        float flat_=under*step(hash(id+55.3),1.02-uBreak*.8);
        flat_*=show*(1.-.2*step(.86,noise(q*1.3)))*(1.-.09*noise(q*.6));
        vec3 g=shade(at+dr); float grain=step(hash(id+21.4)+.004,pow(g.x,1.35)*1.1*g.y*(1.-uBreak*.5))*smoothstep(gc*.62+.35,gc*.62-.35,length(q-at-j*gc*.35));
        float dc=6.4*uUnit; const mat2 m=mat2(.9659,.2588,-.2588,.9659); vec2 mid=uRes/uDpr*.5, r=m*(q-mid), di=floor(r/dc), dp=transpose(m)*((di+.5)*dc)+mid; vec3 h=shade(dp);
        float rad=min(sqrt(pow(h.x,1.45)*.9)*.7,.57)*dc*h.y, dots=smoothstep(rad+.55,rad-.55,length(r-(di+.5)*dc))*step(.01,rad);
        if(uFine>.5){ dots*=1.-small(dp); float d2=dc*.66; vec2 i2=floor(r/d2), p2=transpose(m)*((i2+.5)*d2)+mid; vec3 h2=shade(p2); float r2=min(sqrt(pow(h2.x,1.45)*.9)*.7,.6)*d2*h2.y; dots=max(dots,smoothstep(r2+.5,r2-.5,length(r-(i2+.5)*d2))*step(.01,r2)*small(p2)); }
        /* each dot decides on its own whether it has crumbled */
        float gone=step(hash(di+13.7),sand(dp,h.y>.5?h.z:g.z)*1.02-.01);
        float key=max(mix(dots,grain,gone),texture(t1,vU).b*(1.-gone*(1.-uFine*small(q)*step(.5,shade(q).z)))*mix(.9,1.,uFine*small(q)))*show;
        /* the title is printed like the hand: a second-ink plate slightly out of line, then the top ink. Broken cells (b) lose their top ink, their symbols (r) fly off */
        vec4 sy=texture(tA,vU); vec2 to=vec2(uShift,-uShift);
        float plate=texture(tT,(q-to)*uDpr/uRes).r, solid=t.r*(1.-sy.b)*(1.-.1*step(.88,noise(q*1.1+40.)))*(1.-.05*noise(q*.5+9.)), word=max(solid,sy.r);
        plate=max(plate,t.r);
        vec3 c=mix(mix(uPaper,uSecond,plate*uFront),uInk,word*uFront);
        c=mix(c,uSecond,flat_); c=mix(c,uInk,key*(1.-t.b*(1.-uFront)));
        c=mix(mix(c,uSecond,plate*(1.-uFront)),uInk,word*(1.-uFront));
        o=vec4(c,1.);
      }`
  });

  /* ---------- hands ---------- */
  const touch = new T.Scene(), reach = new T.Scene(), hands = {}, solo = {};
  const buf = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  for (const [k, d] of Object.entries(window.INK_DATA.hands)) {
    const g = new T.BufferGeometry(), f = (A, s) => Float32Array.from(A, v => v * s);
    g.setAttribute('position', new T.BufferAttribute(f(new Int16Array(buf(d.p)), d.s), 3)); g.setAttribute('normal', new T.BufferAttribute(f(new Int16Array(buf(d.n)), 1 / 32000), 3));
    g.setAttribute('aH', new T.BufferAttribute(f(new Int16Array(buf(d.h)), 1 / 700), 1)); g.setAttribute('aNail', new T.BufferAttribute(f(new Int8Array(buf(d.k)), 1 / 127), 1));
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf(d.i)), 1));
    hands[k] = new T.Mesh(g, inkMat); solo[k] = new T.Mesh(g, inkMat); hands[k].frustumCulled = solo[k].frustumCulled = false; touch.add(hands[k]); reach.add(solo[k]);
  }

  /* the project previews, and which project the hand is pointing at (-1: at the name) */
  const props = window.INK_PROPS(T, light, neg, inkMat.fragmentShader), shows = props.list.map(p => { reach.add(p.g); p.g.visible = false; return { p, k: 0, v: 0, since: 0 }; });
  const links = [...heroEl.querySelectorAll('.work a')]; let aim = -1, leave = 0, rows = [], stage = null; const arm = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, set: false };
  const point = n => { clearTimeout(leave); aim = n; dirty = true; }, drop = n => { if (aim !== n) return; clearTimeout(leave); leave = setTimeout(() => { aim = -1; dirty = true; }, 140); };
  links.forEach((l, n) => {
    l.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') point(n); }); l.addEventListener('pointerleave', () => drop(n));
    l.addEventListener('focus', () => { if (l.matches(':focus-visible')) point(n); }); l.addEventListener('blur', () => drop(n));
  });

  /* ---------- pose ----------
     turn: angle of the arm. at(box): where the fingertip lands, just under the name, and css pixels per unit of hand. */
  const pose = { front: 0, flip: true, turn: s => s ? .6 : .66, sand: .56, at: b => {
    if (b.small) { const y = b.base + 12, u = clamp((b.lede - y - 14) / 11, W / 34, W / 14); return { x: W * .8, y, u }; }
    const y = b.tail + 8; return { x: b.y + W * .035, y, u: Math.min(W / 24, Math.max(W / 29, (H - y) / 12)) }; /* a shorter name leaves room for a bigger hand */
  } };

  /* ---------- renderer ---------- */
  let R;
  try { R = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); if (!R.extensions.get('EXT_color_buffer_float') && !R.extensions.get('EXT_color_buffer_half_float')) throw 0; }
  catch (e) { root.classList.add('no-gl'); return; }
  R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = true;
  const cv = R.domElement; cv.className = 'ink-canvas'; cv.setAttribute('aria-hidden', 'true');
  const G = new T.WebGLRenderTarget(4, 4, { count: 2, type: T.HalfFloatType, samples: 4 });
  const quad = new T.Scene(); quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), comp)); quad.children[0].frustumCulled = false;
  const cam = new T.PerspectiveCamera(38, 1, .5, 220), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tc = document.createElement('canvas'), tx = tc.getContext('2d', { willReadFrequently: true }), tt = new T.CanvasTexture(tc); tt.generateMipmaps = false; tt.minFilter = T.LinearFilter; tt.colorSpace = T.NoColorSpace;
  const U = comp.uniforms; U.t0.value = G.textures[0]; U.t1.value = G.textures[1]; U.tT.value = tt;
  let W = 0, H = 0, dpr = 1, active = null, dirty = true;

  const STRETCH = { 50: 'ultra-condensed', 62.5: 'extra-condensed', 75: 'condensed', 87.5: 'semi-condensed', 100: 'normal', 112.5: 'semi-expanded', 125: 'expanded', 150: 'extra-expanded' };
  function fit() { /* every line of a big title is sized to fill the same width */
    document.querySelectorAll('[data-fit]').forEach(b => { const w = b.clientWidth; if (!w) return; b.querySelectorAll('.ln').forEach(l => { l.style.fontSize = '100px'; const k = w / l.getBoundingClientRect().width; l.style.fontSize = Math.min(100 * k * .995, innerHeight * (+b.dataset.max || .5)) + 'px'; }); });
  }
  function drawText() {
    tc.width = Math.round(W * dpr); tc.height = Math.round(H * dpr); tx.setTransform(dpr, 0, 0, dpr, 0, 0); tx.fillStyle = '#000'; tx.fillRect(0, 0, W, H);
    const base = active.getBoundingClientRect(); tx.globalCompositeOperation = 'lighter'; tx.lineJoin = 'round';
    active.querySelectorAll('.ln').forEach(l => {
      if (!l.offsetWidth) return;
      const c = getComputedStyle(l), s = parseFloat(c.fontSize), r = l.getBoundingClientRect(), st = STRETCH[parseFloat(c.fontStretch)] || 'normal', t = c.textTransform === 'uppercase' ? l.textContent.toUpperCase() : l.textContent;
      const font = `${st === 'normal' ? '' : st + ' '}${c.fontWeight} ${s}px ${c.fontFamily}`; tx.font = font; tx.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing; const m = tx.measureText(t);
      const y = r.top - base.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, x = r.left - base.left;
      const fat = parseFloat(c.webkitTextStrokeWidth) || 0; /* the page thickens the letters with an outline: print it too */
      tx.save(); tx.translate(x, y); tx.scale(r.width / m.width, 1);
      tx.shadowColor = tx.strokeStyle = tx.fillStyle = '#00f'; tx.lineWidth = 9 + fat; tx.shadowBlur = 6 * dpr; tx.strokeText(t, 0, 0); tx.fillText(t, 0, 0); tx.shadowBlur = 0;
      tx.fillStyle = tx.strokeStyle = '#f00'; tx.fillText(t, 0, 0); if (fat) { tx.lineJoin = 'miter'; tx.miterLimit = 3; tx.lineWidth = fat; tx.strokeText(t, 0, 0); tx.lineJoin = 'round'; } tx.restore();
    });
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tt.dispose(); tt.needsUpdate = true;
  }
  /* ---------- the title breaks into symbols ----------
     The title is solid. Behind it sits a grid of cells, each with one bold symbol on a spring. Where the pointer passes, cells drop out of the letter and their symbols scatter, then settle back. */
  const SYMS = '@#$%&8{}[]<>/\\*+=?!01NH', ac = document.createElement('canvas'), at = new T.CanvasTexture(ac), A = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  U.tA.value = A.texture; at.colorSpace = T.NoColorSpace; at.minFilter = T.LinearMipmapLinearFilter;
  function atlas() {
    ac.width = SYMS.length * 64; ac.height = 80; const x = ac.getContext('2d'); x.fillRect(0, 0, ac.width, 80); x.fillStyle = '#fff'; x.font = '800 92px "JetBrains Mono", Menlo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...SYMS].forEach((c, n) => { x.save(); x.beginPath(); x.rect(n * 64 + 2, 1, 60, 78); x.clip(); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.strokeText(c, n * 64 + 32, 43); x.fillText(c, n * 64 + 32, 43); x.restore(); }); at.needsUpdate = true;
  }
  const symMat = new T.ShaderMaterial({
    glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    uniforms: { tS: { value: at }, uView: { value: new T.Vector2() }, uHole: { value: 0 } },
    vertexShader: `in vec2 aHome; in vec4 aMove; in vec4 aSym; uniform vec2 uView; uniform float uHole; out vec2 vS; out float vOn;
      void main(){ vec2 k=position.xy, cell=vec2(aSym.z,aSym.z*1.2), p; float a=aSym.y*aMove.w, c=cos(a), s=sin(a); vOn=step(.1+abs(aSym.y)*.14,aMove.w);
        p=mix(aHome+aMove.xy+mat2(c,s,-s,c)*(k*cell*aMove.z*aSym.w),aHome+k*(cell+.6),uHole);
        vS=vec2((aSym.x+.5+k.x)/${SYMS.length}.,.5-k.y); gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.); if(vOn<.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `precision highp float; in vec2 vS; in float vOn; out vec4 o; uniform sampler2D tS; uniform float uHole;
      void main(){ o=uHole>.5?vec4(0.,0.,1.,1.):vec4(smoothstep(.25,.55,texture(tS,vS).r),0.,0.,1.); }`
  });
  const symGeo = new T.InstancedBufferGeometry(); symGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); symGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const symMesh = new T.Mesh(symGeo, symMat), symScene = new T.Scene(); symMesh.frustumCulled = false; symScene.add(symMesh);
  let cells = 0, home, move, sym, vel, seed, burst = !reduced;
  const hand = { x: -1e4, y: -1e4, lx: 0, ly: 0, on: false };
  addEventListener('pointermove', e => { hand.x = e.clientX; hand.y = e.clientY; if (!hand.on) { hand.lx = hand.x; hand.ly = hand.y; } hand.on = true; }, { passive: true });
  document.addEventListener('pointerleave', () => { hand.on = false; }); addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hand.on = false; }); addEventListener('pointercancel', () => { hand.on = false; });
  function cut() { /* find every cell that holds some of the letters */
    const base = active.getBoundingClientRect(), list = [], size = [];
    active.querySelectorAll('.ln').forEach(l => {
      if (!l.offsetWidth) return; const r = l.getBoundingClientRect(), cw = clamp(parseFloat(getComputedStyle(l).fontSize) * .066, 5.5, 13), ch = cw * 1.2, x0 = r.left - base.left - cw, y0 = Math.max(0, r.top - base.top - r.height * .15), w = r.width + cw * 2, h = r.height * 1.45, iw = Math.min(tc.width, Math.ceil(w * dpr)), ih = Math.ceil(h * dpr), ox = Math.round(x0 * dpr), oy = Math.round(y0 * dpr), px = tx.getImageData(ox, oy, iw, ih).data;
      for (let y = 0; y + ch <= h; y += ch) for (let x = 0; x < w; x += cw) {
        let hit = 0; for (let k = 0; k < 20; k++) { const i = Math.floor((x + cw * ((k % 4) + .5) / 4) * dpr), j = Math.floor((y + ch * ((k >> 2) + .5) / 5) * dpr); if (i < iw && j < ih && px[(j * iw + i) * 4] > 90) hit++; }
        if (hit) { list.push(x0 + x + cw / 2, y0 + y + ch / 2); size.push(cw, hit > 6 ? 1.12 : .5 + hit * .06); }
      }
    });
    cells = list.length / 2; home = new Float32Array(list); move = new Float32Array(cells * 4); sym = new Float32Array(cells * 4); vel = new Float32Array(cells * 2); seed = new Float32Array(cells);
    for (let n = 0; n < cells; n++) {
      seed[n] = Math.random(); sym[n * 4] = Math.floor(Math.random() * SYMS.length); sym[n * 4 + 1] = (Math.random() - .5) * 2.4; sym[n * 4 + 2] = size[n * 2]; sym[n * 4 + 3] = size[n * 2 + 1]; move[n * 4 + 2] = 1;
      if (burst) { const a = Math.random() * 6.283, d = 20 + Math.random() * 90; move[n * 4] = Math.cos(a) * d; move[n * 4 + 1] = Math.sin(a) * d; move[n * 4 + 3] = 1; }
    }
    burst = false; symGeo.dispose();
    [['aHome', home, 2], ['aMove', move, 4], ['aSym', sym, 4]].forEach(([n, a, s]) => { const b = new T.InstancedBufferAttribute(a, s); if (n !== 'aHome') b.setUsage(T.DynamicDrawUsage); symGeo.setAttribute(n, b); });
    symGeo.instanceCount = cells; symMat.uniforms.uView.value.set(W, H);
  }
  /* clicking the title sends a ring through it */
  const waves = [];
  addEventListener('click', e => {
    if (reduced || !active || e.target.closest?.('a,button') || getSelection().toString()) return;
    if (![...active.querySelectorAll('.ln')].some(l => { const r = l.getBoundingClientRect(); return l.offsetWidth && e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8; })) return;
    if (waves.length > 3) waves.shift(); waves.push({ x: e.clientX, y: e.clientY - active.getBoundingClientRect().top, r: 0 });
  });
  let last = 0;
  function push(t) { /* fixed steps, so it feels the same on any screen */
    const steps = reduced ? 0 : Math.min(4, Math.max(1, Math.round((t - last) * 60))); last = t; if (!steps) return;
    const top = active.getBoundingClientRect().top, R0 = 92 * clamp(W / 1300, .6, 1.2), px = hand.x, py = hand.y - top, mx = clamp(hand.x - hand.lx, -60, 60) / steps, my = clamp(hand.y - hand.ly, -60, 60) / steps; hand.lx = hand.x; hand.ly = hand.y;
    const wide = clamp(W / 1300, .45, 1.3);
    for (let s = 0; s < steps; s++) { for (const w of waves) w.r += 21 * wide; while (waves.length && waves[0].r > W * 1.3) waves.shift(); for (let n = 0; n < cells; n++) {
      const m = n * 4, v = n * 2; let ox = move[m], oy = move[m + 1], hot = move[m + 3] * .95;
      if (hand.on) {
        const dx = home[v] + ox * .5 - px, dy = home[v + 1] + oy * .5 - py, d = Math.hypot(dx, dy) + .01;
        if (d < R0) { const f = (1 - d / R0) ** 2, g = f * (.55 + seed[n] * 1.1); vel[v] += dx / d * g * 4.4 + mx * g * .4 - dy / d * f * .7; vel[v + 1] += dy / d * g * 4.4 + my * g * .4 + dx / d * f * .7; hot = Math.max(hot, Math.min(1, f * 2.2)); }
      }
      for (const w of waves) {
        const dx = home[v] - w.x, dy = home[v + 1] - w.y, d = Math.hypot(dx, dy) + .01, off = Math.abs(d - w.r) / (46 * wide);
        if (off < 1) { const f = (1 - off) * (.35 + .65 * Math.exp(-w.r / (620 * wide))), g = f * (.6 + seed[n]) * 6.5 * wide; vel[v] += dx / d * g; vel[v + 1] += dy / d * g - f * seed[n] * 3 * wide; hot = Math.max(hot, f); }
      }
      vel[v] = (vel[v] - ox * .075) * .83; vel[v + 1] = (vel[v + 1] - oy * .075) * .83; ox += vel[v]; oy += vel[v + 1]; move[m] = ox; move[m + 1] = oy; move[m + 2] = 1 + hot * .3; move[m + 3] = hot < .004 ? 0 : hot;
      if (hot && Math.random() < hot * .08) sym[n * 4] = Math.floor(Math.random() * SYMS.length);
    } }
    symGeo.attributes.aMove.needsUpdate = symGeo.attributes.aSym.needsUpdate = true;
  }

  /* follow the page's colours, including while they fade from one set to the next */
  let inks = '', settle = 0;
  function theme() {
    const s = getComputedStyle(active), v = ['--paper', '--ink', '--second'].map(n => s.getPropertyValue(n).trim()), now = v.join(); if (now === inks) return false;
    inks = now; [col.paper, col.ink, col.second].forEach((c, n) => c.value.setStyle(v[n], T.LinearSRGBColorSpace));
    const sum = c => c.value.r + c.value.g + c.value.b; neg.value = sum(col.paper) < sum(col.ink) ? 1 : 0; return dirty = true;
  }
  function size() {
    W = active.clientWidth; H = active.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.7e6 / (W * H))));
    R.setPixelRatio(dpr); R.setSize(W, H, false); const w = Math.round(W * dpr), h = Math.round(H * dpr); G.setSize(w, h);
    U.uRes.value.set(w, h); U.uDpr.value = dpr; U.uUnit.value = clamp(.62 + (W - 400) / 1500, .62, 1); cam.aspect = W / H; fit(); if (active === heroEl) { const m = measure(); spot = pose.at(m); arm.set = false;
      const b = heroEl.getBoundingClientRect(), box = heroEl.querySelector('.lede').getBoundingClientRect(), gap = m.lede - m.tail, pad = Math.min(26, gap * .11), top = m.tail + pad, low = m.lede - pad;
      rows = m.small ? [] : links.map(l => { const r = l.getBoundingClientRect(); return { x: r.left - b.left - 20, y: (r.top + r.bottom) / 2 - b.top }; });
      stage = m.small || low - top < 105 ? null : { x: (box.left + box.right) / 2 - b.left, y: (top + low) / 2, w: box.width, h: low - top }; root.style.setProperty('--ledge', Math.round(H - m.lede + 12) + 'px'); } drawText(); U.uShift.value = clamp(parseFloat(getComputedStyle([...active.querySelectorAll('.ln')].find(l => l.offsetWidth)).fontSize) * .026, 2.5, 5); A.setSize(w, h); cut(); theme();
  }
  function activate(el) { if (active === el) return; active = el; el === heroEl ? still.after(cv) : el.prepend(cv); size(); }

  const ptr = { x: .3, y: .32, tx: .3, ty: .32, seen: false };
  addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth; ptr.ty = e.clientY / innerHeight; ptr.seen = true; ptr.mouse = e.pointerType === 'mouse'; dirty = true; }, { passive: true });
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x);
  const prog = s => { const r = s.getBoundingClientRect(); return s === heroS ? clamp(-r.top / Math.max(1, r.height - 2 * innerHeight)) : clamp((innerHeight * .5 - r.top) / Math.max(1, r.height - innerHeight * .5)); };
  const heroS = document.querySelector('#top'), touchS = document.querySelector('#contact');
  let tick = 0, start = 0, stale = false, born = 0, clock = 0, spot = { x: 0, y: 0, u: 40 };
  const still = document.createElement('canvas'); still.className = 'ink-canvas'; still.setAttribute('aria-hidden', 'true'); heroEl.prepend(still);
  /* the page's own layout tells the hand where to point */
  function measure() {
    const b = heroEl.getBoundingClientRect(), h = [...heroEl.querySelectorAll('h1')].find(e => e.offsetWidth), small = W < 820;
    /* where the last line sits: its baseline, the bottom of its "y", and that letter's place across */
    const ln = [...h.querySelectorAll('.ln')].pop(), c = getComputedStyle(ln), n = ln.firstChild.data.indexOf('y'), r = document.createRange(), box = ln.getBoundingClientRect(); r.setStart(ln.firstChild, n); r.setEnd(ln.firstChild, n + 1);
    const st = STRETCH[parseFloat(c.fontStretch)] || 'normal'; tx.setTransform(1, 0, 0, 1, 0, 0); tx.font = `${st === 'normal' ? '' : st + ' '}${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = tx.measureText(c.textTransform === 'uppercase' ? 'Y' : 'y'), base = box.top - b.top + (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, k = r.getBoundingClientRect();
    return { small, base, tail: base + m.actualBoundingBoxDescent + (parseFloat(c.webkitTextStrokeWidth) || 0) / 2, y: (k.left + k.right) / 2 - b.left, lede: heroEl.querySelector('.lede').getBoundingClientRect().top - b.top };
  }
  const clearG = () => { const gl = R.getContext(); R.setRenderTarget(G); R.clear(); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 200, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); };

  function frame(now) {
    requestAnimationFrame(frame);
    if (!start) start = now; const t = (now - start) / 1000; clock = t; const covering = touchS.getBoundingClientRect().top < innerHeight - 1; root.classList.toggle('down', covering);
    /* the hands slide up over the hero: leave a still of the hero underneath and move the live canvas across */
    if (covering && (active !== touchEl || stale)) { activate(heroEl); aim = -1; arm.set = false; shows.forEach(s => { s.k = s.v = 0; }); draw(Math.max(t, born + 4)); still.width = cv.width; still.height = cv.height; still.getContext('2d').drawImage(cv, 0, 0); stale = false; dirty = true; }
    activate(covering ? touchEl : heroEl);
    /* once a colour change made down here has settled, reprint the hero still too */
    if (theme()) settle = covering ? now : 0; else if (settle && now - settle > 200) { settle = 0; stale = covering; }
    if (reduced && !dirty) return; dirty = false;
    draw(t);
  }
  function draw(t) {
    const k = reduced ? 1 : .09; if (!ptr.seen && !reduced) { ptr.tx = .36 + Math.sin(t * .35) * .3; ptr.ty = .3 + Math.cos(t * .27) * .16; }
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; const mx = ptr.x * 2 - 1, my = 1 - ptr.y * 2, dist = 60;
    U.uCur.value.set(ptr.x * W, (1 - ptr.y) * H); U.uTouch.value += ((ptr.seen && ptr.mouse && !reduced ? 1 : 0) - U.uTouch.value) * .06; let scene;
    const zoom = u => { cam.fov = 2 * Math.atan(H / u / 2 / dist) * 180 / Math.PI; };
    if (active === heroEl) {
      const p = prog(heroS), q = ease(p), age = t - born, a = reduced ? 1 : 1 - Math.pow(1 - clamp((age - .15) / 1.6), 3), mesh = solo.god, left = pose.flip ? -1 : 1;
      scene = reach; solo.adam.visible = false; mesh.scale.x = left;
      /* the arm swings on a spring between the name and whichever project is pointed at */
      const row = rows[aim], goal = row ? { x: row.x, y: row.y, a: .2 - aim * .04 } : { x: spot.x, y: spot.y, a: pose.turn(W < 820) }, dt = Math.min(.05, Math.max(0, t - tick)); tick = t;
      if (!arm.set || reduced) { Object.assign(arm, goal, { vx: 0, vy: 0, va: 0, set: true }); }
      else for (let n = 0; n < 4; n++) for (const [p, v] of [['x', 'vx'], ['y', 'vy'], ['a', 'va']]) { arm[v] += ((goal[p] - arm[p]) * 95 - arm[v] * 15.5) * dt / 4; arm[p] += arm[v] * dt / 4; }
      const turn = arm.a;
      let solid = 0; shows.forEach((s, n) => {
        const on = stage && n === aim; if (on && s.k < .02) s.since = t;
        if (reduced) s.k = on ? 1 : 0; else for (let i = 0; i < 4; i++) { s.v += ((on ? 1 : 0) - s.k) * (on ? 150 : 210) * dt / 4 - s.v * (on ? 17 : 27) * dt / 4; s.k = Math.max(0, s.k + s.v * dt / 4); }
        s.p.g.visible = s.k > .01; if (!s.p.g.visible || !stage) return; solid = Math.max(solid, clamp((s.k - .45) * 1.9));
        const h = Math.min(stage.h, stage.w * .92 / s.p.wide); s.p.g.position.set((stage.x - W / 2) / spot.u, (H / 2 - stage.y) / spot.u, 0); s.p.g.scale.setScalar(h / spot.u * s.k); s.p.tick(t - s.since, reduced, stage.w * .92 / h);
      }); props.crisp.value = solid; U.uFine.value = shows.some(s => s.p.g.visible) ? 1 : 0; zoom(spot.u); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0);
      U.uReveal.value = reduced ? 1 : clamp(age / 1.6); U.uBreak.value = reduced ? 0 : ease(clamp((p - .1) / .85)); U.uFront.value = pose.front; U.uSand.value = pose.sand;
      const pull = (1 - a) * 8 + q * 5 + (reduced ? 0 : Math.sin(t * .9) * .07 + .07);
      mesh.position.set((arm.x - W / 2) / spot.u + Math.cos(turn) * left * pull + mx * .12 * a, (H / 2 - arm.y) / spot.u + Math.sin(turn) * left * pull, 0);
      mesh.rotation.set(mx * .05, 0, turn - (1 - a) * .1 * left + my * .02); light.value.set(mx * 20, 6 + my * 12, 15);
    } else {
      scene = touch; const p = prog(touchS), q = ease(clamp(p / .82)), cy = W < 720 ? (H < 760 ? -6.6 : -3.4) : .1;
      zoom(W / (W < 720 ? 27 : 50)); cam.position.set(mx * 5, cy + my * 3, dist); cam.lookAt(0, cy, 0);
      const g = .42 + (1 - q) * 9.5, br = reduced ? 0 : Math.sin(t * .8) * .012; hands.adam.position.set(-g, 1.1 + (1 - q) * 1.2, 0); hands.god.position.set(g, 1.35 + (1 - q) * 2.2, 0);
      hands.adam.rotation.set((1 - q) * .25, 0, -(1 - q) * .1 + br); hands.god.rotation.set((1 - q) * .2, 0, (1 - q) * .1 - br);
      light.value.set(mx * 20, 4 + my * 11, 15); U.uReveal.value = 1; U.uBreak.value = 1 - ease(clamp((p - .12) / .7)); U.uFront.value = 1; U.uSand.value = .56;
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); R.autoClear = false; push(t); R.setRenderTarget(A); R.clear(); for (const h of [1, 0]) { symMat.uniforms.uHole.value = h; R.render(symScene, flat); } clearG(); R.render(scene, cam); R.setRenderTarget(null); R.render(quad, flat);
    root.classList.add('gl');
  }
  await Promise.race([Promise.all(['extra-condensed 900 80px Anybody', 'semi-condensed 900 80px Anybody', 'semi-expanded 700 80px Anybody', '800 80px "JetBrains Mono"'].map(f => document.fonts.load(f, 'Nikita'))).then(() => document.fonts.ready), new Promise(r => setTimeout(r, 3500))]);
  atlas();
  addEventListener('resize', () => { if (active) { size(); dirty = stale = true; } });
  document.fonts.addEventListener?.('loadingdone', () => { if (active) { size(); dirty = stale = true; } });
  requestAnimationFrame(frame);
})();
