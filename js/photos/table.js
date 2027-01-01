/* The Photos page: small prints on a green leather desk, leaf shadows from a window, and a brass magnifying glass that follows the cursor. */
import * as THREE from 'three';

const VERT = 'varying vec2 v,w; void main(){ v=uv; vec4 p=modelMatrix*vec4(position,1.); w=vec2(p.x,-p.y); gl_Position=projectionMatrix*viewMatrix*p; }';
const NOISE = 'float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } vec2 h2(vec2 p){ return vec2(h1(p),h1(p+17.7)); }';
/* sunlight through a tree outside: two layers of leaves, one sharper than the other, swaying out of step */
const SUN = `uniform sampler2D uLeafA,uLeafB; uniform vec2 uRes; uniform float uT;
float sun(vec2 p){ vec2 q=p/1150.,sw=vec2(sin(uT*.43)+.5*sin(uT*.97+1.),.6*sin(uT*.37+2.))*.0065; float a=texture2D(uLeafA,q*.78+vec2(.02,.03)+sw).r,b=texture2D(uLeafB,vec2(1.-q.x,q.y)*.56+vec2(.31,.17)-sw*1.7).r; return (1.-.74*a)*(1.-.46*b); }
float pool(vec2 p){ vec2 c=(p-vec2(uRes.x*.36,uRes.y*.36))/vec2(max(uRes.x*.78,700.),max(uRes.y*.86,620.)); return exp(-dot(c,c)*.9); }`;
const BLUR = `precision highp float; varying vec2 v,w; uniform sampler2D uSrc; uniform vec2 uStep; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-12;i<13;i++){ float x=float(i)/5.; float k=exp(-x*x*.5); c+=texture2D(uSrc,v+uStep*float(i)).rgb*k; s+=k; } gl_FragColor=vec4(c/s,1.); }`;
/* leather grain, worked out once and kept as a tile: bumps in xy, height in z */
const GRAIN = `precision highp float; varying vec2 v,w; ${NOISE}
float vn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(mod(i,n)),h1(mod(i+vec2(1,0),n)),f.x),mix(h1(mod(i+vec2(0,1),n)),h1(mod(i+vec2(1,1),n)),f.x),f.y); }
vec2 cells(vec2 p,float n){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=h2(mod(i+g,n)+3.1); float d=length(g+.12+.76*o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return vec2(a,b); }
float H(vec2 u){ vec2 q=u+vec2(vn(u*22.,22.),vn(u*22.+9.,22.))*.012; vec2 a=cells(q*72.,72.),b=cells(q*151.,151.); float crease=smoothstep(-.05,.42,a.y-a.x); return .25+crease*(.42+.24*(1.-a.x*a.x))+.2*smoothstep(0.,.35,b.y-b.x)+.2*vn(u*9.,9.)+.05*vn(u*400.,400.); }
void main(){ float e=1./2048.,h=H(v); vec2 d=vec2(H(v+vec2(e,0.))-h,H(v+vec2(0.,e))-h); gl_FragColor=vec4(clamp(.5-d*1.5,0.,1.),clamp(h*.72,0.,1.),1.); }`;
const DESK = `precision highp float; varying vec2 v,w; uniform sampler2D uGrain; ${SUN} ${NOISE}
void main(){ vec4 g=texture2D(uGrain,w/330.); vec3 n=normalize(vec3((g.xy-.5)*1.5,1.)),L=normalize(vec3(-.52,-.62,.72)); float s=sun(w),l=pool(w),d=max(0.,dot(n,L))/.66; vec3 base=mix(vec3(.030,.104,.040),vec3(.047,.158,.062),g.z); vec3 c=base*(.60+.34*l)+base*vec3(1.16,1.06,.72)*d*s*l*1.28;
  float sh=pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),26.); c+=vec3(.30,.33,.20)*sh*s*l*.16; c*=.88+.12*smoothstep(0.,260.,min(min(w.x,uRes.x-w.x),min(w.y,uRes.y-w.y))); gl_FragColor=vec4(c+(h1(w)-.5)/220.,1.); }`;
/* the title, pressed into the leather and filled with cream ink */
const STAMP = `precision highp float; varying vec2 v,w; uniform sampler2D uWord,uGrain; uniform vec2 uOne; ${SUN}
void main(){ float a=texture2D(uWord,v).a,up=texture2D(uWord,v+uOne*vec2(-1.3,1.5)).a,dn=texture2D(uWord,v+uOne*vec2(-1.1,1.3)).a; vec4 g=texture2D(uGrain,w/330.); float s=sun(w),l=pool(w); vec3 ink=vec3(.965,.968,.880)*(.90+.06*l+.10*s*l)*(.95+.07*g.z)-.15*a*(1.-up); float lip=dn*(1.-a); gl_FragColor=vec4(mix(vec3(.30,.46,.27),ink,a/(a+lip*.30+1e-4)),max(a*(.95+.05*g.z),lip*.30*(.4+.6*s))); }`;
/* a print: white paper, a photo, a name, and a shadow that widens where the paper curls up */
const PRINT = `precision highp float; varying vec2 v,w; uniform sampler2D uPic,uTag; uniform vec4 uCell; uniform vec2 uHalf,uWin; uniform float uLift,uPx,uSeed,uIn,uShow; ${SUN} ${NOISE}
float box(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void main(){ vec2 p=(v-.5)*1.5; float a=uPx*1.5,d=box(p,uHalf,.010),s=sun(w),l=pool(w); float cu=.35+.65*h1(vec2(uSeed,2.)),side=p.x/uHalf.x,bend=cu*side*side;
  vec2 dir=vec2(.62,-.78); float e=.014+.036*bend+.085*uLift,bl=.012+.036*bend+.075*uLift; float drop=smoothstep(bl,-bl,box(p-dir*e*1.25,uHalf,.012)); float near=smoothstep(.05+.06*uLift,-.03,box(p-dir*.006,uHalf,.02)); float shade=max(drop*(.52+.28*s*l),near*.5);
  vec3 lamp=mix(vec3(.60,.65,.62),vec3(1.10,1.04,.93),clamp(.22+.24*l+.72*s*l,0.,1.));
  vec3 m=vec3(.945,.935,.905)+(h1(floor(v*520.)+uSeed)-.5)*.016; m*=1.+.055*cu*side-.03*bend; vec2 tl=p-vec2(-uHalf.x,uHalf.y),rb=vec2(uHalf.x,-uHalf.y)-p; m+=.045*max(smoothstep(.007,0.,tl.x),smoothstep(.007,0.,-tl.y)); m-=.11*max(smoothstep(.008,0.,rb.x),smoothstep(.008,0.,-rb.y));
  vec2 t=(p-vec2(0.,-uHalf.y+.060))/vec2(uWin.x*2.,.104)+.5; float ink=texture2D(uTag,uCell.xy+t*uCell.zw).a*step(.004,t.x)*step(t.x,.996)*step(.08,t.y)*step(t.y,.92); m=mix(m,vec3(.11,.13,.11),ink*.9);
  vec2 c=p-vec2(0.,uHalf.y-.042-uWin.y); float q=box(c,uWin,.003); vec3 film=mix(vec3(.62,.62,.58),texture2D(uPic,c/(uWin*2.)+.5).rgb,uIn); float sheen=smoothstep(.34,0.,abs(dot(p,vec2(.72,.69))-.5*(h1(vec2(uSeed,5.))-.5))); film+=sheen*.045*(.3+.7*s*l); film*=mix(vec3(1.),lamp,.62)*1.07;
  vec3 col=mix(m*lamp,film,smoothstep(a,-a,q)); float body=smoothstep(a*.6,-a*.6,d); gl_FragColor=vec4(mix(vec3(.004,.022,.008),col,body),max(body,shade)*uShow); }`;
/* what the glass shows, bent the way a thick lens bends it */
const LENS = `precision highp float; varying vec2 v,w; uniform sampler2D uSee; uniform float uPx,uK;
float box(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
vec3 see(vec2 s){ return texture2D(uSee,s*.5+.5).rgb; }
void main(){ vec2 n=(v-.5)*2.; float r=length(n),k=r*r; if(r>1.) discard; vec2 u=n/max(r,1e-3),s=n*(.84+.09*k+.05*k*k); float e=smoothstep(.91,1.,r); s=mix(s,u*.42,e*e*.8); vec2 ab=n*k*.0075; vec3 c=vec3(see(s+ab).r,see(s).g,see(s-ab).b);
  c*=1.-.40*smoothstep(.72,1.,r)-.22*smoothstep(.955,1.,r); c=mix(c,c*vec3(.90,1.,.94),.6*k);
  /* the window, mirrored in the curve of the glass */
  vec2 b=mat2(.93,.36,-.36,.93)*(n*(1.+.30*k)-vec2(-.50,.56)); float pane=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++) pane+=smoothstep(.022,-.022,box(b-vec2(float(x)-.5,float(y)-.5)*vec2(.235,.285),vec2(.100,.125),.02)); c+=vec3(.96,1.,.95)*pane*.135*(1.-.5*smoothstep(-.3,.3,b.x-b.y));
  c+=vec3(1.,.97,.86)*.34*smoothstep(.045,0.,abs(r-.955))*pow(max(0.,dot(u,vec2(.64,-.77))),5.)+vec3(.8,1.,.9)*.10*smoothstep(.05,0.,abs(r-.93))*pow(max(0.,dot(u,vec2(-.6,.8))),3.); gl_FragColor=vec4(c,smoothstep(1.,1.-uPx*3.,r)*uK); }`;
/* the glass's own shadow, with the bright spot a lens throws */
const CAST = `precision highp float; varying vec2 v,w; uniform float uTurn,uK; ${SUN}
float cap(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
void main(){ vec2 p=(v-.5)*7.,h=vec2(sin(uTurn),-cos(uTurn)); float s=sun(w)*pool(w),r=length(p),d=min(abs(r-1.)-.075,cap(p,h*1.1,h*2.5,.115)); float k=(smoothstep(.13,-.09,d)*.60+smoothstep(1.,.86,r)*.17)*(.66+.34*s),spot=smoothstep(.62,0.,length(p-vec2(.28,-.35)))*.34*s; gl_FragColor=vec4(mix(vec3(.004,.02,.008),vec3(1.,.95,.72),spot/(k+spot+1e-3)),max(k,spot)*uK); }`;

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const rnd = i => { const s = Math.sin(i * 127.1 + 4.7) * 43758.5453; return s - Math.floor(s); };

/* twigs with leaves on both sides, white on black; blurred afterwards */
const leaves = () => canvas(1024, 1024, (g, w, h) => {
  let n = 1; const r = () => rnd(n++ * 1.37); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
  const leaf = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -l * .34, l * .72, -l * .27, l, 0); g.bezierCurveTo(l * .72, l * .27, l * .25, l * .34, 0, 0); g.fill(); g.restore(); };
  const twig = (x, y, a, len, wide, deep) => { const steps = Math.max(4, len / 16 | 0); for (let i = 0; i < steps; i++) { const nx = x + Math.cos(a) * len / steps, ny = y + Math.sin(a) * len / steps; g.lineWidth = wide * (1 - .6 * i / steps); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - .5) * .22; if (i > 1 && r() < .85) leaf(x, y, a + (i % 2 ? 1 : -1) * (.5 + r() * .6), 34 + r() * 42); if (deep && i > 2 && r() < .34) twig(x, y, a + (r() < .5 ? -1 : 1) * (.45 + r() * .5), len * (.35 + r() * .25), wide * .55, deep - 1); } leaf(x, y, a, 48); };
  twig(1060, 60, 2.75, 760, 13, 2); twig(1050, 420, 2.95, 520, 10, 2); twig(-30, 980, -.45, 620, 11, 2); twig(-30, 560, -.2, 330, 8, 1); twig(560, 1060, -1.25, 360, 9, 1);
});

/* the magnifying glass: turned brass and dark walnut, lit by the same window */
function makeGlass(R) {
  const room = new THREE.Scene(), glow = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#0d140c', side: THREE.BackSide }))); glow(7, 7, -7, 8, 8, '#fff1d6', 9); glow(3, 12, 11, 1, 5, '#dfe9d6', 1.7); glow(12, 3, 1, -11, 4, '#3b5a2f', 1.1); glow(4, 4, 2, 3, 14, '#fff6e6', .7);
  const pm = new THREE.PMREMGenerator(R), env = pm.fromScene(room, .025).texture; pm.dispose(); const both = { side: THREE.DoubleSide, transparent: true, envMap: env };
  const brass = new THREE.MeshStandardMaterial({ ...both, color: '#e3c27c', metalness: 1, roughness: .23, envMapIntensity: 1.15 });
  const wood = new THREE.CanvasTexture(canvas(256, 1024, (g, w, h) => { g.fillStyle = '#4b2a16'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = rnd(i) * w, k = rnd(i + 900); g.strokeStyle = k < .62 ? `rgba(24,10,4,${.05 + .17 * rnd(i + 40)})` : `rgba(168,104,58,${.04 + .12 * rnd(i + 70)})`; g.lineWidth = .5 + rnd(i + 13) * 2; const d = (rnd(i + 5) - .5) * 60; g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + d, h * .3, x - d, h * .65, x + d * .6, h + 5); g.stroke(); } })); wood.colorSpace = THREE.SRGBColorSpace; wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2, 1); wood.anisotropy = 8;
  const walnut = new THREE.MeshPhysicalMaterial({ ...both, map: wood, roughness: .46, clearcoat: .8, clearcoatRoughness: .16, envMapIntensity: .95 });
  const turn = (pts, m, seg = 96) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m), g = new THREE.Group();
  const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  /* a rounded rim with a thin groove and a fine inner lip */
  const ring = turn([[.925, -.05], [.925, .035], ...arc(.948, .035, .023, Math.PI, Math.PI * .2, 7), [.972, .034], [.978, .05], ...arc(1.022, .045, .047, Math.PI * .86, 0, 14), [1.069, -.05]], brass, 220); ring.rotation.x = Math.PI / 2;
  g.add(ring, turn([[0, -1.45], [.101, -1.45], [.098, -1.42], [.088, -1.33], [.083, -1.312], [.093, -1.29], [.083, -1.268], [.060, -1.25], [.060, -1.17], [.074, -1.155], [.084, -1.135], [.074, -1.115], [.05, -1.10], [.05, -1.03]], brass));
  g.add(turn([...arc(0, -2.40, .1, -Math.PI / 2, -.12, 9), [.109, -2.30], [.121, -2.12], [.122, -1.96], [.114, -1.78], [.1, -1.58], [.094, -1.45], [0, -1.45]], walnut), turn([[0, -2.535], [.03, -2.532], [.045, -2.515], [.05, -2.49], [.05, -2.47], [0, -2.47]], brass, 40));
  const key = new THREE.DirectionalLight('#fff0d2', 2.1); key.position.set(-5, 7, 8); return { g, key, mats: [brass, walnut] };
}

export function makeTable(cv, { PHOTOS, openPhoto, still, phone, clamp, mix }) {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.NeutralToneMapping; R.autoClear = false; R.setClearColor('#0c2b0f');
  const $ = q => document.querySelector(q), sheet = $('#sheet'), sec = $('#all'), under = $('#under'), grip = $('#grip'), touchy = matchMedia('(pointer:coarse)').matches;
  const scene = new THREE.Scene(), over = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10), plane = new THREE.PlaneGeometry(1, 1);
  if (touchy) under.textContent = 'Drag the glass over a photo, then tap the glass to open it.';
  const grow = (c, aniso = 8) => { const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; return t; };

  /* textures worked out once on the graphics card */
  const bakeCam = new THREE.OrthographicCamera(-.5, .5, .5, -.5, -1, 1), bake = (size, fs, uniforms, o = {}) => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, ...o }), s = new THREE.Scene(), m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: fs }); s.add(new THREE.Mesh(plane, m)); R.setRenderTarget(t); R.render(s, bakeCam); R.setRenderTarget(null); m.dispose(); return t; };
  const mirror = { wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping }, soft = (src, r) => { const a = bake(512, BLUR, { uSrc: { value: src }, uStep: { value: new THREE.Vector2(r / 512, 0) } }, mirror), b = bake(512, BLUR, { uSrc: { value: a.texture }, uStep: { value: new THREE.Vector2(0, r / 512) } }, mirror); a.dispose(); return b.texture; };
  const leafT = grow(leaves()), light = { uLeafA: { value: soft(leafT, .28) }, uLeafB: { value: soft(leafT, .95) }, uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 } }; leafT.dispose();
  const grain = bake(2048, GRAIN, {}, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const shader = (fs, u) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...light, ...u }, vertexShader: VERT, fragmentShader: fs });
  const desk = new THREE.Mesh(plane, shader(DESK, { uGrain: { value: grain.texture } })); desk.renderOrder = -1; scene.add(desk);

  const wordC = canvas(4, 4, () => { }), h1 = $('.all h1'), more = $('.more'); let wordT = null; const word = new THREE.Mesh(plane, shader(STAMP, { uWord: { value: null }, uGrain: { value: grain.texture }, uOne: { value: new THREE.Vector2(.001, .001) } })); word.renderOrder = -.5; word.visible = false; scene.add(word);
  function stamp() {
    const a = sec.getBoundingClientRect(), b = h1.getBoundingClientRect(), c = getComputedStyle(h1), pad = 12, w = b.width + pad * 2, h = b.height + pad * 2, k = Math.min(2, devicePixelRatio || 1) * 2; if (!b.width) return; wordC.width = Math.round(w * k); wordC.height = Math.round(h * k); const g = wordC.getContext('2d'); g.scale(k, k); g.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; if (c.letterSpacing !== 'normal') g.letterSpacing = c.letterSpacing; g.fillStyle = '#fff';
    const m = g.measureText('Photos'); g.fillText('Photos', pad, pad + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); wordT?.dispose(); wordT = grow(wordC); word.material.uniforms.uWord.value = wordT; word.material.uniforms.uOne.value.set(1 / w, 1 / h); word.scale.set(w, h, 1); word.position.set(b.left - a.left + b.width / 2, -(b.top - a.top + b.height / 2), 0); word.visible = true; document.documentElement.classList.add('stamped'); dirty = 3;
  }

  /* the names printed under the photos, all on one texture */
  const COLS = 4, TW = 720, TH = 84, rows = Math.ceil(PHOTOS.length / COLS), tagC = canvas(COLS * TW, rows * TH, () => { }), tagT = grow(tagC), shape = p => { const im = p.a.querySelector('img'); return +im.getAttribute('height') > +im.getAttribute('width'); };
  let dirty = 3; const print = () => { const g = tagC.getContext('2d'); g.clearRect(0, 0, tagC.width, tagC.height); g.fillStyle = '#000'; g.textBaseline = 'middle'; PHOTOS.forEach((p, i) => { let s = 60; const room = TW * (shape(p) ? .68 : 1) - 12, f = () => { g.font = `500 ${s}px "Hanken Grotesk",sans-serif`; }; f(); while (g.measureText(p.name).width > room && s > 40) { s--; f(); } g.fillText(p.name, i % COLS * TW + 5, Math.floor(i / COLS) * TH + TH / 2, room); }); tagT.needsUpdate = true; dirty = 3; };
  const none = new THREE.DataTexture(new Uint8Array([158, 158, 148, 255]), 1, 1); none.needsUpdate = true;
  const slides = PHOTOS.map((p, i) => { const up = shape(p), win = up ? [.306, .408] : [.45, .3375], half = [win[0] + .042, win[1] + .08];
    const m = new THREE.Mesh(plane, shader(PRINT, { uPic: { value: none }, uTag: { value: tagT }, uCell: { value: new THREE.Vector4(i % COLS / COLS, 1 - (Math.floor(i / COLS) + 1) / rows, (up ? .68 : 1) / COLS, 1 / rows) }, uWin: { value: new THREE.Vector2(...win) }, uHalf: { value: new THREE.Vector2(...half) }, uLift: { value: 0 }, uPx: { value: .01 }, uSeed: { value: i * 7.7 + 1 }, uIn: { value: 0 }, uShow: { value: 0 } })); m.renderOrder = i; scene.add(m); p.a.draggable = false; return { p, i, m, u: m.material.uniforms, half, x: 0, y: 0, dx: 0, dy: 0, a: (rnd(i) - .5) * .1, lift: 0, k: still ? 1 : 0 }; });
  const texOf = b => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const get = async (id, s, wide) => createImageBitmap(await (await fetch(`images/photos/${id}-${s}.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(wide && { resizeWidth: wide, resizeQuality: 'low' }) });
  let asked = false, here = false; async function loadAll() { if (asked) return; asked = true; (document.fonts?.load('500 50px "Hanken Grotesk"') || Promise.resolve()).then(() => { print(); stamp(); }, print); const q = [...slides]; await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (q.length) { const s = q.shift(); try { s.low = texOf(await get(s.p.id, 's')); if (!s.high) s.u.uPic.value = s.low; R.initTexture(s.low); s.seen = true; dirty = 3; } catch { } } })); here = true; }
  /* only the prints near the glass are loaded sharp */
  const sharp = []; async function sharpen(s) { if (s.high || s.busy || !s.seen) return; s.busy = true; const full = shape(s.p) ? 960 : 1280; try { const t = texOf(await get(s.p.id, 'm', clamp(Math.ceil(s.u.uWin.value.x * 2 * S * zoom() * dpr * 1.1), full / 2, full))); R.initTexture(t); s.high = t; s.u.uPic.value = t; sharp.push(s); if (sharp.length > 14) { const o = sharp.shift(); if (o !== s) { o.u.uPic.value = o.low || none; o.high.dispose(); o.high = null; } } dirty = 3; } catch { } s.busy = false; }

  const see = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), uK = { value: 1 }, cast = new THREE.Mesh(plane, shader(CAST, { uTurn: { value: 0 }, uK })), lens = new THREE.Mesh(plane, shader(LENS, { uSee: { value: see.texture }, uPx: { value: .01 }, uK })), { g: glass, key, mats } = makeGlass(R); cast.renderOrder = 0; lens.renderOrder = 1; glass.traverse(o => { o.renderOrder = 2; }); over.add(cast, lens, glass, key, key.target);
  let W = 1, H = 1, S = 100, box = { x: 0, y: 0 }, rad = 110, age = still ? 9 : 0, held = null, hot = -1, drawn = -1, dpr = 1, top = 100, ate = false, where = false, hid = false, cap = null; const L = { x: 0, y: 0, tx: 0, ty: 0, k: 1, tk: 1, turn: .5, tipx: 0, tipy: 0, set: false };
  const zoom = () => phone() ? 2.05 : 2.15;
  const place = s => { const k = 1 - Math.pow(1 - s.k, 3), x = box.x + s.x + s.dx, y = box.y + s.y + s.dy, far = 1 - k; s.m.position.set(x + far * (60 + 50 * rnd(s.i + 3)), -(y - far * 70), 0); s.m.rotation.z = s.a + far * (rnd(s.i + 8) - .5) * .9; s.m.scale.setScalar(S * 1.5 * (1 + .05 * s.lift + .16 * far)); s.u.uLift.value = Math.max(s.lift, far); s.u.uShow.value = clamp(s.k * 2.6); s.u.uPx.value = 1 / S / dpr; };
  const link = s => { const e = s.p.a.style, w = s.half[0] * 2 * S, h = s.half[1] * 2 * S; e.width = w + 'px'; e.height = h + 'px'; e.transform = `translate(${s.x + s.dx - w / 2}px,${s.y + s.dy - h / 2}px) rotate(${-s.a}rad)`; };
  const go = (x, y) => { L.tx = x; L.ty = y; dirty = Math.max(dirty, 2); }, centre = s => go(box.x + s.x + s.dx, box.y + s.y + s.dy - S * .04);
  const api = {
    size() {
      const n = PHOTOS.length, small = phone(); sheet.style.minHeight = small ? Math.ceil(n / 3) * sheet.clientWidth / 3 * 1.02 + 'px' : ''; const a = sec.getBoundingClientRect(), b = sheet.getBoundingClientRect(); if (!b.width) return; const oldW = W; W = a.width; H = a.height; box = { x: b.left - a.left, y: b.top - a.top }; dpr = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(dpr); R.setSize(W, H, false); cam.right = W; cam.bottom = -H; cam.updateProjectionMatrix(); desk.scale.set(W, H, 1); desk.position.set(W / 2, -H / 2, -1); light.uRes.value.set(W, H);
      let best = [0, 1]; for (let c = 3; c <= (small ? 3 : n); c++) { const s = Math.min(b.width / c / 1.06, b.height / Math.ceil(n / c) / 1.01); if (s > best[0]) best = [s, c]; } const c = best[1], r = Math.ceil(n / c), cw = b.width / c, ch = b.height / r; S = Math.min(best[0], 210); const gx = Math.min(cw, S * 1.3), gy = Math.min(ch, S * 1.16), x0 = (b.width - gx * c) / 2, y0 = (b.height - gy * r) / 2;
      slides.forEach((s, i) => { const row = Math.floor(i / c), count = row === r - 1 ? n - c * (r - 1) : c, jx = Math.max(0, gx - s.half[0] * 2 * S) * .5, jy = Math.max(0, gy - s.half[1] * 2 * S) * .6; if (oldW > 1 && oldW !== W) s.dx = s.dy = 0; s.x = x0 + (i % c + .5 + (c - count) / 2) * gx + (rnd(i + 50) - .5) * jx; s.y = y0 + (row + .5) * gy + (rnd(i + 90) - .5) * jy; place(s); link(s); });
      rad = small ? 82 : clamp(S * .9, 96, 150); const px = Math.round(rad * 2 * dpr * 1.1); see.setSize(px, px); if (!L.set || oldW !== W) { centre(slides[small ? 4 : 3]); if (still || L.set) { L.x = L.tx; L.y = L.ty; } else { L.x = W + rad * 3; L.y = Math.min(H, innerHeight) * .9; } L.set = true; } cap = where = null; if (word.visible) stamp(); dirty = 3;
    },
    frame(t, dt) {
      loadAll(); light.uT.value = still ? 5 : t;
      /* the prints are dealt onto the desk, then the glass slides in */
      if (age < 9) { if (here || t > 1.6) age += dt; for (const s of slides) if (s.k < 1) { s.k = clamp((age - .15 - s.i * .024) / .62); place(s); dirty = 3; } }
      const late = age < 1.1, rate = still ? 1 : late ? 0 : Math.min(1, dt * (age < 2.3 && !api.used ? 4.2 : 15)), px = L.x, py = L.y; L.x += (L.tx - L.x) * rate; L.y += (L.ty - L.y) * rate; L.k += (L.tk - L.k) * Math.min(1, dt * 12);
      /* the handle swings as if an arm were holding it from below */
      const ease = still ? 1 : Math.min(1, dt * 9), vx = (L.x - px) / Math.max(dt, .004), vy = (L.y - py) / Math.max(dt, .004), push = still ? 0 : 1; L.turn += (mix(.72, -.72, clamp(L.x / W)) + clamp(-vx * .00016, -.3, .3) * push - L.turn) * ease; L.tipx += (clamp(vy * .00022, -.22, .22) * push - L.tipx) * ease; L.tipy += (clamp(vx * .00022, -.22, .22) * push - L.tipy) * ease;
      if (Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > .05 || Math.abs(L.tk - L.k) > .002 || Math.abs(L.tipx) + Math.abs(L.tipy) > .002) dirty = Math.max(dirty, 2);
      for (const s of slides) { const want = held?.s === s && held.moved ? 1 : hot === s.i && L.tk ? .16 : 0; if (Math.abs(want - s.lift) > .003) { s.lift += (want - s.lift) * Math.min(1, dt * 13); place(s); dirty = 3; } if (s.seen && s.u.uIn.value < 1) { s.u.uIn.value = still ? 1 : Math.min(1, s.u.uIn.value + dt * 3.2); dirty = 3; } }
      /* leaves move slowly, so a resting page needs fewer frames */
      if (dirty <= 0 && (still || t - drawn < 1 / 45)) return; dirty--; drawn = t;
      let near = -1, nd = 1e9; for (const s of slides) { const d = Math.hypot(box.x + s.x + s.dx - L.x, box.y + s.y + s.dy - L.y); if (d < S * 1.05 && L.k > .5 && !late) sharpen(s); if (d < nd) { nd = d; near = s.i; } }
      if (near !== hot && nd < S * .62 && !late) hot = near; if (api.used && hot >= 0 && api.told !== hot) { api.told = hot; const p = PHOTOS[hot]; under.textContent = `${p.name}, ${p.time}, ${p.where}`; cap = where = null; }
      /* the caption steps aside when the glass is over it */
      cap ||= { x: box.x + under.offsetLeft, w: under.offsetWidth, l: box.x + h1.offsetLeft + h1.offsetWidth + 40 }; const atRight = L.tx + rad + 14 - cap.x, atLeft = cap.l + cap.w + 14 - L.tx + rad, aside = !phone() && !!L.tk && L.ty - rad < box.y - 8 && atRight > 0 && atLeft < atRight; if (aside !== where) { where = aside; under.style.transform = aside ? `translateX(${cap.l - cap.x}px)` : ''; }
      const on = L.k > .02, z = rad / zoom(); if (on) { eye.left = -z; eye.right = z; eye.top = z; eye.bottom = -z; eye.position.set(L.x, -L.y, 0); eye.updateProjectionMatrix(); for (const s of slides) s.u.uPx.value = 1 / S / dpr / zoom(); R.setRenderTarget(see); R.clear(); R.render(scene, eye); R.setRenderTarget(null); for (const s of slides) s.u.uPx.value = 1 / S / dpr; }
      R.clear(); R.render(scene, cam);
      if (on) { const q = rad * (.82 + .18 * L.k), y = -L.y; uK.value = L.k; for (const m of mats) m.opacity = L.k; cast.position.set(L.x + rad * .17, y - rad * .21, 0); cast.scale.set(q * 7, q * 7, 1); cast.material.uniforms.uTurn.value = L.turn; lens.position.set(L.x, y, 1); lens.scale.set(q * 1.9, q * 1.9, 1); lens.material.uniforms.uPx.value = 1 / q / dpr; glass.position.set(L.x, y, 10); glass.scale.setScalar(q); glass.rotation.set(L.tipx, L.tipy, L.turn); R.render(over, cam); }
      /* the small links pass under the glass and its handle */
      const mx = L.x - more.offsetLeft, my = L.y - more.offsetTop, hit = on && my + rad * 2.7 > 0; if (hit || hid) { hid = hit; const w = more.offsetWidth, h = more.offsetHeight, c = Math.cos(L.turn), s = -Math.sin(L.turn), mid = (Math.abs(w * c) + Math.abs(h * s)) / 2 + (mx - w / 2) * c + (my - h / 2) * s, q = rad * .125, cut = `radial-gradient(circle at ${mx}px ${my}px,#0000 ${rad * 1.05}px,#000 ${rad * 1.06}px)`; more.style.maskImage = !hit ? '' : my + rad * 2.53 > 0 ? `${cut},linear-gradient(${90 - L.turn * 57.2958}deg,#000 ${mid - q}px,#0000 ${mid - q + 1}px,#0000 ${mid + q - 1}px,#000 ${mid + q}px)` : cut; more.style.maskComposite = 'intersect'; }
      if (touchy) grip.style.transform = `translate(${L.x}px,${L.y}px) rotate(${-L.turn}rad) scale(${rad / 100})`;
    },
  };
  const local = e => { const a = sec.getBoundingClientRect(); return [e.clientX - a.left, e.clientY - a.top]; };
  sheet.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; api.used = true; const [x, y] = local(e); if (held && !held.moved && Math.hypot(x - held.x, y - held.y) > 7) { held.moved = true; L.tk = 0; held.s.m.renderOrder = ++top; held.s.p.a.style.cursor = sheet.style.cursor = 'grabbing'; try { sheet.setPointerCapture(e.pointerId); } catch { } } if (held?.moved) { const s = held.s; s.dx = clamp(held.dx + x - held.x, -s.x, sheet.clientWidth - s.x); s.dy = clamp(held.dy + y - held.y, -s.y, sheet.clientHeight - s.y); place(s); link(s); dirty = 3; } go(x, y); });
  sheet.addEventListener('pointerdown', e => { const a = e.target.closest('a'); ate = false; if (!a || e.button || e.pointerType === 'touch') return; const s = slides.find(s => s.p.a === a), [x, y] = local(e); held = { s, x, y, dx: s.dx, dy: s.dy, moved: false }; });
  const drop = () => { if (!held) return; ate = held.moved; held.s.p.a.style.cursor = sheet.style.cursor = ''; if (held.moved) held.s.p.a.style.zIndex = top; held = null; L.tk = 1; dirty = 3; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  sheet.addEventListener('pointerleave', () => { if (!held?.moved && hot >= 0) centre(slides[hot]); });
  sheet.addEventListener('focusin', e => { const s = slides.find(s => s.p.a === e.target); if (s && e.target.matches(':focus-visible')) { api.used = true; centre(s); } });
  sheet.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (ate) { ate = false; return; } const s = slides.find(s => s.p.a === a); if (e.pointerType === 'touch' && hot !== s.i) { api.used = true; centre(s); return; } openPhoto(s.p.id); });
  /* when a phone scrolls past the glass, it comes along */
  if (touchy) { let wait = 0; addEventListener('scroll', () => { clearTimeout(wait); wait = setTimeout(() => { const o = sec.getBoundingClientRect().top, y = L.ty + o; if (pull || !sheet.clientWidth || (y > 70 && y < innerHeight - 130)) return; api.used = true; let best = slides[0], bd = 1e9; for (const s of slides) { const d = Math.hypot(box.x + s.x + s.dx - W / 2, box.y + s.y + s.dy + o - innerHeight * .42); if (d < bd) { bd = d; best = s; } } centre(best); }, 120); }, { passive: true }); }
  /* on a touch screen the glass itself is the handle: drag it, or tap it to open the photo */
  let pull = null; grip.addEventListener('pointerdown', e => { const [x, y] = local(e); pull = { x: L.tx - x, y: L.ty - y, sx: x, sy: y, moved: false }; grip.setPointerCapture(e.pointerId); }); grip.addEventListener('pointermove', e => { if (!pull) return; const [x, y] = local(e); if (Math.hypot(x - pull.sx, y - pull.sy) > 6) pull.moved = api.used = true; go(clamp(x + pull.x, 20, W - 20), clamp(y + pull.y, box.y, H - 40)); }); grip.addEventListener('pointerup', () => { if (pull && !pull.moved && hot >= 0) openPhoto(PHOTOS[hot].id); pull = null; }); grip.addEventListener('pointercancel', () => { pull = null; });
  return api;
}
