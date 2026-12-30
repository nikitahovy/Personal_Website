/* One fixed canvas draws everything that moves: the energy around the photos, the stream it
   sends down the page, the clay on the wheel, and the water. Text stays ordinary HTML on top. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const $ = s => document.querySelector(s);
const canvas = $('#fx'), me = $('#me'), wheelEl = $('#wheel'), swimEl = $('#swim'), potWords = $('#potwords');
const steps = [...document.querySelectorAll('#steps li')], shots = [...document.querySelectorAll('.shots figure img')];
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
document.documentElement.classList.add('fx'); renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .05, 60);

/* ---------- clay: one closed outline, bent from pose to pose ---------- */
/* each pose is outer wall, rim, inside; points are [radius, height] */
const POSES = [
  [[[0, 0], [.55, 0], [.84, .16], [.9, .5], [.74, .86]], [[.62, 1], [.5, 1.08]], [[.35, 1.15], [.2, 1.19], [.08, 1.2], [0, 1.2]]],
  [[[0, 0], [.7, 0], [.8, .12], [.78, .4], [.73, .6]], [[.65, .7], [.54, .745]], [[.4, .77], [.25, .78], [.1, .785], [0, .785]]],
  [[[0, 0], [.72, 0], [.82, .14], [.82, .42], [.78, .64]], [[.69, .72], [.57, .7]], [[.45, .5], [.41, .28], [.28, .17], [0, .16]]],
  [[[0, 0], [.56, 0], [.62, .2], [.59, .8], [.6, 1.48]], [[.565, 1.55], [.51, 1.5]], [[.48, 1.1], [.48, .45], [.4, .16], [0, .13]]],
  [[[0, 0], [.42, 0], [.47, .09], [.98, .4], [1.32, .98]], [[1.305, 1.05], [1.24, 1.02]], [[.98, .52], [.66, .25], [.3, .13], [0, .11]]],
];
const N_OUT = 52, N_RIM = 10, N_IN = 42, N = N_OUT + N_RIM + N_IN;
const along = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'); return Array.from({ length: n }, (_, i) => c.getPoint(i / (n - 1))); };
const POINTS = POSES.map(([o, r, i]) => [...along(o, N_OUT), ...along([o.at(-1), ...r, i[0]], N_RIM + 2).slice(1, -1), ...along(i, N_IN)].map(p => [Math.max(0, p.x), p.y]));
const prof = Array.from({ length: N }, () => new THREE.Vector4());
function pose(k) {
  const a = Math.min(POINTS.length - 2, Math.floor(k)), t = ease(0, 1, k - a), A = POINTS[a], B = POINTS[a + 1];
  for (let i = 0; i < N; i++) { prof[i].x = mix(A[i][0], B[i][0], t); prof[i].y = mix(A[i][1], B[i][1], t); }
  for (let i = 0; i < N; i++) { const p = prof[Math.max(0, i - 1)], q = prof[Math.min(N - 1, i + 1)], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; prof[i].z = dy / l; prof[i].w = -dx / l; }
}
const insideRadius = y => { for (let i = N - 1; i > N_OUT; i--) if (prof[i].y >= y) return mix(prof[i + 1]?.x ?? 0, prof[i].x, clamp((y - (prof[i + 1]?.y ?? 0)) / ((prof[i].y - (prof[i + 1]?.y ?? 0)) || 1))); return prof[N_OUT].x; };

const SEG = 120, geo = new THREE.BufferGeometry(), ids = [], idx = [];
for (let j = 0; j <= SEG; j++) for (let i = 0; i < N; i++) ids.push(i, j / SEG * Math.PI * 2, 0);
for (let j = 0; j < SEG; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + N; idx.push(a, a + 1, b, b, a + 1, b + 1); }
geo.setAttribute('position', new THREE.Float32BufferAttribute(ids, 3)); geo.setIndex(idx);

const NOISE = `
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s/.9375; }`;
const pot = { uProf: { value: prof }, uSpin: { value: 0 }, uLump: { value: 1 }, uHull: { value: 0 }, uGlaze: { value: 0 }, uTop: { value: 1 }, uSpark: { value: 0 }, uHeat: { value: 0 }, uRaw: { value: 0 } };
const POT_VERT = `
uniform vec4 uProf[${N}]; uniform float uSpin,uLump,uHull; varying vec3 vN,vW; varying vec2 vA;
void main(){ vec4 p=uProf[int(position.x+.5)]; float a=position.y, s=a+uSpin; float hgt=smoothstep(.05,.6,p.y);
  float bump=1.+uLump*(.10*sin(a*2.+p.y*3.)+.07*sin(a*3.-p.y*5.+1.)+.05*sin(a*5.+p.y*9.));
  float r=p.x*bump; vec2 off=uLump*.13*hgt*vec2(cos(uSpin),sin(uSpin));
  vec3 n=normalize(vec3(cos(s)*p.z,p.w,sin(s)*p.z)); vec3 w=vec3(cos(s)*r+off.x,p.y,sin(s)*r+off.y)+n*uHull;
  vN=n; vW=w; vA=vec2(a,position.x); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const LIGHT = `vec3 L=normalize(vec3(-.55,.75,.5));`;
const clay = new THREE.ShaderMaterial({ uniforms: pot, side: THREE.DoubleSide, vertexShader: POT_VERT, fragmentShader: `
uniform float uGlaze,uTop,uLump,uSpark,uHeat,uRaw; varying vec3 vN,vW; varying vec2 vA; ${NOISE}
void main(){ ${LIGHT} vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
  float R=length(vW.xz); vec2 o=vec2(cos(vA.x),sin(vA.x))*R; float grain=fbm(vec2(o.x*1.7+o.y*1.2+3.,vW.y*6.+o.y*1.4)); float ring=sin(vA.y*1.25+vA.x+grain*2.)*smoothstep(.03,.22,R);
  float lit=dot(n,L)+ring*.045*(1.-uLump*.7)+(grain-.5)*.15;
  float inner=smoothstep(${(N_OUT + N_RIM - 1).toFixed(1)},${(N_OUT + N_RIM + 1).toFixed(1)},vA.y);
  vec3 dark=vec3(.36,.17,.10), midc=vec3(.66,.34,.21), hi=vec3(.86,.53,.35);
  vec3 g0=vec3(.02,.12,.03), g1=vec3(.04,.225,.065), g2=vec3(.105,.37,.12);
  float line=uTop*(1.-uGlaze*.93)+(.05*sin(vA.x*5.)+.05*sin(vA.x*3.+1.))*smoothstep(.0,.35,R);
  float isG=step(line,vW.y)*step(.001,uGlaze);
  g0=mix(g0,vec3(.22,.35,.19),uRaw); g1=mix(g1,vec3(.40,.57,.33),uRaw); g2=mix(g2,vec3(.57,.74,.46),uRaw);
  dark=mix(dark,vec3(.62,.10,.02),uHeat); midc=mix(midc,vec3(1.,.36,.05),uHeat); hi=mix(hi,vec3(1.,.76,.30),uHeat); g0=mix(g0,vec3(.62,.10,.02),uHeat); g1=mix(g1,vec3(1.,.40,.06),uHeat); g2=mix(g2,vec3(1.,.80,.34),uHeat);
  vec3 a=mix(dark,g0,isG), b=mix(midc,g1,isG), c=mix(hi,g2,isG);
  vec3 col=mix(a,b,smoothstep(.02,.05,lit-inner*.12)); col=mix(col,c,smoothstep(.56,.59,lit-inner*.1));
  float sp=pow(max(dot(n,normalize(L+v)),0.),mix(30.,90.,isG)); col=mix(col,mix(vec3(1.,.82,.66),vec3(.86,1.,.93),isG),smoothstep(.55,.6,sp)*mix(.55,.95,isG)*(1.-uRaw*isG));
  float edge=abs(vW.y-line); col=mix(col,vec3(.015,.05,.02),(1.-smoothstep(.008,.013,edge))*step(.001,uGlaze)*(1.-step(.995,uGlaze)*.4));
  float rim=1.-max(dot(n,v),0.); col=mix(col,vec3(.36,.72,1.),smoothstep(.80,.83,rim)*uSpark*.8);
  gl_FragColor=vec4(col,1.); }` });
const INK = 'gl_FragColor=vec4(.012,.045,.014,1.);';
const hull = new THREE.ShaderMaterial({ uniforms: { ...pot, uHull: { value: .02 } }, side: THREE.BackSide, vertexShader: POT_VERT, fragmentShader: `void main(){${INK}}` });
const pots = new THREE.Group(); for (const m of [clay, hull]) { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; pots.add(o); } scene.add(pots);

/* wheel head; in the kiln it goes brick red */
const HOT = 'col=mix(col,vec3(.62,.24,.12)*mix(.45,1.,smoothstep(.1,.13,l)),uHeat*.84);';
const flat = (c, extra = '') => new THREE.ShaderMaterial({ uniforms: { uSpin: pot.uSpin, uHeat: pot.uHeat, uC: { value: new THREE.Color(...c) }, uT: { value: 0 }, uR: { value: 1 } }, vertexShader: `varying vec3 vN,vW; varying vec3 vO; void main(){ vN=normalize(mat3(modelMatrix)*normal); vO=position; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `uniform vec3 uC; uniform float uSpin,uT,uR,uHeat; varying vec3 vN,vW,vO; ${NOISE} void main(){ ${LIGHT} vec3 n=normalize(vN); float l=dot(n,L); vec3 col=uC*mix(.5,1.,smoothstep(.1,.13,l)); ${extra} gl_FragColor=vec4(col,1.); }` });
const disc = (r, h, y, mat) => { const g = new THREE.CylinderGeometry(r, r, h, 96), m = new THREE.Mesh(g, mat), o = new THREE.Mesh(new THREE.CylinderGeometry(r + .02, r + .02, h + .04, 96), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `void main(){${INK}}` })); m.position.y = o.position.y = y; scene.add(m, o); return m; };
disc(1.72, .13, -.067, flat([.62, .68, .55], `float r=length(vW.xz), a=atan(vW.z,vW.x)-uSpin; if(n.y>.5){ col*=1.-.16*step(.86,sin(r*42.)); col=mix(col,vec3(.62,.35,.23),step(.60,fbm(vec2(a*1.5+20.,r*7.)))*smoothstep(1.55,.9,r)*.8); } ${HOT}`));
disc(1.28, .5, -.42, flat([.11, .24, .11], HOT));

/* water in the bowl */
const poolMat = flat([.10, .60, .52], `float r=length(vO.xz); float k=sin(r*16./max(uR,.2)-uT*5.+fbm(vO.xz*3.)*2.); col=mix(col,vec3(.70,1.,.90),step(.86,k)*.85); col=mix(col,vec3(.03,.33,.30),step(k,-.55)); col=mix(col,vec3(.012,.045,.014),smoothstep(uR-.035,uR-.02,r));`);
const pool = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .002, 96), poolMat); scene.add(pool);
const three = [pots, ...scene.children.filter(o => o !== pots)];

/* ---------- energy ---------- */
const U = { uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uT: { value: 0 }, uBox: { value: new THREE.Vector4(-9999, -9999, 1, 1) }, uPow: { value: 0 }, uBig: { value: 1 }, uS: { value: 1 }, uMouse: { value: new THREE.Vector3(-9999, -9999, 0) },
  uPot: { value: new THREE.Vector4() }, uEdge: { value: Array.from({ length: 28 }, () => new THREE.Vector2()) }, uAmax: { value: 0 }, uFall: { value: new THREE.Vector4() }, uFallX: { value: new THREE.Vector4() }, uDepth: { value: 0 }, uBack: { value: 0 }, uBar: { value: 0 },
  uWater: { value: 0 }, uShore: { value: 0 }, uFire: { value: new THREE.Vector4() }, uDuck: { value: new THREE.Vector4(-9999, 0, 0, 1) }, uWake: { value: 0 }, uRope: { value: [0, 1, 2].map(() => new THREE.Vector4(-9999, 0, 0, 0)) }, uBob: { value: 50 }, uFish: { value: Array.from({ length: 9 }, () => new THREE.Vector4(-9999, 0, 0, 1)) }, uPan: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(-9999, 0, 1, 1)) }, uCut: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uHot: { value: [0, 0, 0, 0] }, uCalm: { value: new THREE.Vector4(-9999, -9999, 1, 1) } };
const quad = new THREE.PlaneGeometry(2, 2);
const HEAD = `precision highp float; uniform vec2 uRes; uniform float uDpr,uT; ${NOISE} vec4 over(vec4 a,vec4 b){ return a+b*(1.-a.a); } vec4 pm(vec3 c,float a){ return vec4(c*a,a); }`;
/* fire, shared by the kiln and the experience blocks */
const FIRE = `float soft(vec2 p){ return vn(p)*.60+vn(mat2(1.6,1.2,-1.2,1.6)*p+7.3)*.28+vn(mat2(1.12,3.84,-3.84,1.12)*p+3.1)*.12; }
/* flat bands of flame; x: how deep inside the fire, below 0 is outside */
float burn(vec2 p,float base,float tall,float s,float seed){ vec2 q=vec2(p.x+seed*311.,p.y)/s; q.x+=(vn(vec2(q.x*.8,q.y*.9+uT*1.5))-.5)*.75; float v=(base-p.y)/max(tall,1.); float n=soft(vec2(q.x*1.7,q.y*.40+uT*1.75)); float f=pow(smoothstep(.12,.88,n),1.35); return (.14+f*1.15-v*(.75+.25*v)); }
vec3 heat(float f,float n){ vec3 c=vec3(.36,.035,.02); c=mix(c,vec3(.80,.13,.03),smoothstep(.10,.112,f)); c=mix(c,vec3(1.,.40,.05),smoothstep(.27,.282,f)); c=mix(c,vec3(1.,.70,.18),smoothstep(.50,.512,f)); return mix(c,vec3(1.,.94,.66),smoothstep(.80,.812,f+n*.0)); }
vec4 flames(vec2 p,float base,float tall,float s,float seed){ float f=burn(p,base,tall,s,seed), k=max(tall,1.)*.55/s; float in0=smoothstep(-.004,.004,f); vec3 c=mix(vec3(.05,.008,.006),heat(f,0.),smoothstep(.014,.02,f)); return vec4(c*in0,in0); }
vec4 sparks(vec2 p,float top,float s){ vec2 g=vec2(p.x+sin(p.y/80.+uT)*16.,p.y+uT*190.)/s, id=floor(g), f=(fract(g)-.5)*s; float a=h21(id); vec2 o=(vec2(h21(id+7.),h21(id+13.))-.5)*s*.6; float rad=mix(1.2,3.6,h21(id+3.))*step(.62,a)*smoothstep(top,top+160.,p.y); float k=smoothstep(rad,rad-1.,length((f-o)*vec2(1.,.55)))*step(.5,rad); return pm(vec3(1.,.72,.25),k); }`;
const PASS = { uniforms: U, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }' };
const kiln = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...PASS, transparent: false, fragmentShader: `${HEAD} ${FIRE}
uniform vec4 uFire,uCalm; void main(){ vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; float H=uRes.y, s=clamp(uRes.x*.105,72.,140.);
  float loud=smoothstep(0.,230.,length(max(abs(p-uCalm.xy)-uCalm.zw,0.)));
  vec4 a=flames(p,H*1.05,H*uFire.x,s*1.35,1.); vec4 b=flames(p,H*1.05,H*uFire.x*.50,s*.95,5.); vec4 col=over(b,a); col=over(col,pm(vec3(.20,.03,.015),smoothstep(.35,.95,uFire.y)));
  col.rgb=mix(vec3(.17,.028,.018)*col.a,col.rgb,mix(.12,1.,loud)); col=over(sparks(p,H*(1.-uFire.x),92.)*uFire.y*loud,col); gl_FragColor=col; }` }));
kiln.frustumCulled = false; kiln.renderOrder = -5; kiln.visible = false; scene.add(kiln);
/* Cursed energy, after the show: a see-through glow that hugs the body at a distance, brightest at its
   outer edge, held in by black ink that swells from a thin line into fat curls with cyan glints in it. */
/* PACE: how fast the energy moves; 1 was the first, slower take */
const AURA = `
#define PACE 1.45
float lobes(vec2 p,float S){ p/=S; vec2 w=vec2(vn(p/60.+vec2(3.,(uT*PACE)*1.05)),vn(p/60.+vec2(41.,(uT*PACE)*1.05)))-.5; vec2 q=p+w*vec2(96.,64.); return vn(q/vec2(48.,96.)+vec2(0.,(uT*PACE)*.85))*.86+vn(q/vec2(25.,40.)+vec2(7.,(uT*PACE)*1.4))*.14; }
/* e: distance inside the edge, in pixels */
vec4 cursed(float e,float i,vec2 p,float S,float halo){ float v=vn(p/(31.*S)+vec2(5.,(uT*PACE)*1.25)), w=(2.6+12.5*smoothstep(.42,.90,v))*S, rough=(vn(p/3.4)-.5)*1.0+(vn(p/12.+vec2(0.,(uT*PACE)*1.5))-.5)*2.4*S;
  float glow=exp(-max(i-7.*S,0.)/(25.*S)), sheen=smoothstep(.45,.9,vn(vec2(p.x/(26.*S),p.y/(230.*S)+(uT*PACE)*.45)))*(1.-glow); vec3 c=mix(vec3(.01,.36,.62),vec3(.06,.84,1.),glow)+vec3(.02,.16,.20)*sheen; c=mix(c,vec3(.42,.97,1.),smoothstep(.80,1.,glow)*.55);
  vec4 col=pm(c,mix(.50,.97,glow)*smoothstep(-.7,.7,e)); float m=e+w*.18+rough*.7, ink=smoothstep(.7,-.7,abs(m)-w*.5); col=over(pm(vec3(.004,.008,.016),ink),col);
  float gl=smoothstep(.56,.66,vn(p/vec2(5.5,8.)+vec2(0.,(uT*PACE)*2.4)))*smoothstep(1.15,.35,abs(m-w*.16))*smoothstep(3.6,6.,w/S); col=over(pm(vec3(.50,.96,1.),gl),col);
  return over(col,pm(vec3(.01,.36,.62),.30*halo*exp(min(i,0.)/(26.*S))*step(e,1.))); }
/* droplets of ink thrown off the tips; b is how close the edge is */
vec4 drops(vec2 p,float e,float S){ vec2 u=p/S, gp=vec2(u.x+sin(u.y/60.+(uT*PACE)*.6)*7.,u.y+(uT*PACE)*62.)/vec2(74.,92.), id=floor(gp), f=(fract(gp)-.5)*vec2(74.,92.); float a=h21(id), b=h21(id+31.); vec2 o=(vec2(h21(id+7.),h21(id+13.))-.5)*vec2(36.,40.), dv=f-o; dv.x+=dv.y*.3*(b-.5);
  float rad=mix(2.,6.,b*b)*step(.52,a)*smoothstep(-74.,-20.,e/S)*smoothstep(-5.,-13.,e/S); float d=(rad-length(dv*vec2(1.,.42))+(vn(u/3.)-.5)*1.6)*S; vec4 c=pm(vec3(.004,.008,.016),smoothstep(-.7,.7,d)*step(1.,rad)); return over(pm(vec3(.18,.80,1.),smoothstep(-.7,.7,d-2.2*S)*step(.5,b)*step(3.4,rad)),c); }
`;
const energy = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: U, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false,
  vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `${HEAD}
${AURA}
uniform vec4 uBox,uPot,uFall,uFallX; uniform vec2 uEdge[28]; uniform float uAmax; uniform vec3 uMouse; uniform float uPow,uBig,uS,uBar;
float box(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float outline(vec2 p){ p.x=abs(p.x-uPot.x); float d=1e9, side=1.; for(int i=0;i<27;i++){ vec2 a=uEdge[i], b=uEdge[i+1], e=b-a, v=p-a; vec2 q=v-e*clamp(dot(v,e)/max(dot(e,e),1e-4),0.,1.); d=min(d,dot(q,q));
  if(p.y>=a.y&&p.y<b.y&&p.x<a.x+e.x*(p.y-a.y)/max(e.y,1e-4)) side=-1.; } return side*sqrt(d); }
float join(float a,float b,float k){ float h=clamp(.5+.5*(a-b)/k,0.,1.); return mix(b,a,h)+k*h*(1.-h); }
void main(){ vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; float e=-400., body=400., S=uS, live=0.;
  /* round a photo: low at the sides, rising to points on top */
  if(uPow>.01){ vec2 c=p-uBox.xy; float d=box(c,uBox.zw-22.)-22.; if(d<240.){ S=uS*mix(.62,1.,uBig); float n=lobes(p,S), top=smoothstep(30.,-30.,c.y+uBox.w)*smoothstep(.0,1.,max(-c.y-uBox.w,0.)/(max(abs(c.x)-uBox.z,0.)+1.)+smoothstep(30.,-6.,c.y+uBox.w)*.35);
      float ax=abs(c.x+sin((uT*PACE)*.5)*uBox.z*.10)/uBox.z, crown=(1.12-.86*smoothstep(0.,1.1,ax))*(.80+.40*vn(vec2(p.x/(110.*S)+3.,(uT*PACE)*.33))), near=exp(-dot(p-uMouse.xy,p-uMouse.xy)/15000.)*uMouse.z;
      float ext=mix(mix(3.,14.,1.-smoothstep(-1.,1.,c.y/uBox.w)),14.+34.*crown,top)*S+n*(mix(mix(74.,30.,smoothstep(.2,1.,c.y/uBox.w)),205.*crown,top)*S+46.*near); ext*=smoothstep(uBar-6.,uBar+80.,p.y); e=ext*uPow-(1.-uPow)*24.-max(d,0.)-smoothstep(34.,120.,abs(c.x)-uBox.z)*60.; body=d; live=smoothstep(0.,.3,uPow); } }
  /* the trail down the page: beads of light strung on an ink thread */
  if(uFall.w>.01&&p.y>uFall.x-30.&&p.y<uFall.y+30.){ float t=clamp((p.y-uFallX.z)/max(uFallX.w-uFallX.z,1.),0.,1.), s=t*t*(3.-2.*t);
    float cx=mix(uFallX.x,uFallX.y,s)+(sin(p.y/150.-(uT*PACE)*1.1)*34.+sin(p.y/63.-(uT*PACE)*2.1)*11.)*sin(t*3.1416); float b=vn(vec2(3.,p.y/92.-(uT*PACE)*1.5)), b2=vn(vec2(p.x/40.+9.,p.y/44.-(uT*PACE)*2.2));
    float w=(1.6+30.*smoothstep(.36,.80,b)+9.*(b2-.5)*smoothstep(.36,.6,b))*uFall.w; w*=smoothstep(uFall.y+20.,uFall.y-40.,p.y); float a=w-abs(p.x-cx)-smoothstep(uFall.y,uFall.y+24.,p.y)*20.; e=join(e,a,16.); live=max(live,smoothstep(.15,.65,uFall.w)); }
  /* round the pot */
  if(uPot.w>.01&&abs(p.x-uPot.x)<uAmax+190.&&abs(p.y-uPot.y)<uPot.z+230.){ float d=outline(p), up=smoothstep(-.7,1.05,(uPot.y-p.y)/uPot.z), n=lobes(p+vec2(170.,60.),uS), crown=(1.15-.62*smoothstep(0.,1.,abs(p.x-uPot.x)/max(uAmax,1.)))*(.75+.45*vn(vec2(p.x/(80.*uS)+9.,(uT*PACE)*.35)));
    float ext=mix(5.,14.,up)+n*mix(26.,158.*crown,up*up); float a=ext*uPot.w-max(d,0.)-(1.-uPot.w)*14.; e=join(e,a,14.*uPot.w+1.); body=min(body,d); live=max(live,smoothstep(.08,.5,uPot.w)); }
  float g=length(vec2(dFdx(e),dFdy(e)))*uDpr, k=e/clamp(g,.75,2.4); vec4 col=vec4(0.);
  if(e>-190.&&live>0.){ col=cursed(k,e,p,S,1.); col=over(col,drops(p,k,S)*step(k,-3.)); col*=live;
    /* never cover the body: only a little light spills over its rim */
    col=mix(pm(vec3(.12,.72,1.),.42*exp(min(body,0.)/8.)*live*smoothstep(-30.,6.,e)),col,smoothstep(-1.,1.2,body)); }
  gl_FragDepth=0.; gl_FragColor=col; }` }));
energy.frustumCulled = false; energy.renderOrder = 5; scene.add(energy);

const CELL = `vec2 cell(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=vec2(h21(i+g),h21(i+g+57.)); o=.5+.42*sin(uT*.9+6.2831*o); g+=o-f; float d=dot(g,g); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(vec2(a,b)); }`;
/* things in the pool, all seen from above and facing +x; each returns colour + coverage */
const TOYS = `uniform float uBob;
float ell(vec2 p,vec2 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-4); }
vec2 turn(vec2 p,float a){ float c=cos(a), s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y); }
float px(float d,float s){ return smoothstep(.7,-.7,d*s); }
const vec3 INKC=vec3(.012,.045,.014);
float duckBody(vec2 p){ float b=ell(p+vec2(.12,0.),vec2(.92,.66)); vec2 t=p+vec2(1.08,0.); float tail=max(abs(t.y)*.9-(t.x+.20)*.62,t.x-.42); return min(b,tail); }
vec4 duck(vec2 w,float s,float a){ vec2 p=turn(w,a)/s, L=turn(vec2(-.62,-.78),a); float lw=3.2/s; float bd=duckBody(p), hd=length(p-vec2(.40,0.))-.45, bk=ell(p-vec2(.90,0.),vec2(.25,.25)); float all_=min(min(bd,hd),bk);
  vec4 c=vec4(INKC,1.)*px(all_-lw,s); vec3 y=vec3(1.,.80,.16), ys=vec3(.90,.55,.07), yh=vec3(1.,.93,.52);
  vec3 b=mix(ys,y,px(ell(p+vec2(.12,0.)-L*.20,vec2(.88,.62)),s)); b=mix(b,yh,px(ell(p+vec2(.42,0.)-L*.36,vec2(.26,.13)),s));
  for(float k=-1.;k<=1.;k+=2.){ vec2 q=turn(p-vec2(-.30,k*.40),k*-.20); float wd=ell(q,vec2(.44,.20)); b=mix(b,INKC,px(wd-lw*.7,s)); b=mix(b,mix(ys,y,px(ell(q-L*.07,vec2(.42,.17)),s)),px(wd,s)); b=mix(b,INKC,px(max(abs(q.y-k*.02)-lw*.32,abs(q.x+.16)-.13),s)); }
  c.rgb=mix(c.rgb,b,px(bd,s)); vec3 o=mix(vec3(.85,.26,.04),vec3(1.,.47,.10),px(ell(p-vec2(.90,0.)-L*.07,vec2(.24,.22)),s)); c.rgb=mix(c.rgb,o,px(bk,s)); c.rgb=mix(c.rgb,INKC,px(max(ell(p-vec2(1.0,0.),vec2(.05,.10)),-1.),s)*.0);
  c.rgb=mix(c.rgb,INKC,px(hd-lw,s)); vec3 h=mix(ys,y,px(length(p-vec2(.40,0.)-L*.11)-.42,s)); h=mix(h,yh,px(ell(p-vec2(.36,0.)-L*.23,vec2(.13,.09)),s)); c.rgb=mix(c.rgb,h,px(hd,s));
  for(float k=-1.;k<=1.;k+=2.){ vec2 q=p-vec2(.60,k*.25); c.rgb=mix(c.rgb,INKC,px(length(q)-.085,s)); c.rgb=mix(c.rgb,vec3(1.),px(length(q-L*.035)-.028,s)); } return c; }
vec4 fish(vec2 w,float s,float a,float id){ vec2 p=turn(w,a)/s; float lw=2.4/s; p.y+=.17*sin(p.x*2.7+uT*6.5+id*2.)*smoothstep(.9,-1.4,p.x); float x=clamp((p.x+.95)/1.95,0.,1.);
  float bw=.30*sqrt(max(1.-pow(abs(x-.62)/(x>.62?.38:.62),2.),0.))+.035*(1.-x); float bd=max(abs(p.y)-bw,abs(p.x-.02)-.98)*.8; vec2 t=p+vec2(.92,0.); float tail=max(max(t.x-.05,-t.x-.52+.9*abs(abs(t.y)-.22)),abs(t.y)-(-t.x*.62+.05));
  vec2 f=vec2(p.x-.30,abs(p.y)-.30); f=turn(f,2.35); float fin=ell(f-vec2(.12,0.),vec2(.21,.085)); float d=min(bd,min(tail,fin)); vec4 c=vec4(INKC,1.)*px(d-lw,s);
  vec3 cream=vec3(1.,.95,.84), koi=vec3(.98,.40,.12); c.rgb=mix(c.rgb,mix(cream,koi,.35),px(min(tail,fin),s)); if(mod(id,3.)>1.5) koi=vec3(1.,.70,.18); vec3 b=mix(cream,koi,step(.36+.20*fract(id*.37+.7),vn(vec2(p.x*2.4+id*9.,p.y*2.2+4.)))); if(mod(id,4.)>2.5) b=mix(b,vec3(.10,.12,.11),step(.62,vn(vec2(p.x*3.+id*5.,p.y*2.6+9.)))); b=mix(b,b*vec3(.74,.62,.60),px(.10-p.y,s)*.8); c.rgb=mix(c.rgb,b,px(bd,s));
  c.rgb=mix(c.rgb,INKC,px(max(abs(p.y)-lw*.35,abs(p.x-.02)-.30),s)*.55); c.rgb=mix(c.rgb,INKC,px(length(vec2(p.x-.74,abs(p.y)-.13))-.045,s)); return c; }
/* a lane rope: r = height on screen, phase, where the cursor dents it, how far. uBob is the size of a float */
/* bend: the rope at x as height, slope, change of slope, and length along it, so the floats keep their spacing through the bends */
vec4 bend(float x,vec4 r){ const float a=.3515, b=.3189; float k=.370/uBob, l=.938/uBob; vec2 w=vec2(x*k+uT*.55+r.y,x*l-uT*.8+r.y*1.7), S=sin(w), C=cos(w); float z=x-r.z, e=r.w*exp(-z*z/9000.);
  return vec4(r.x+uBob*(.95*S.x+.34*S.y)+e, a*C.x+b*C.y-e*z/4500., -a*k*S.x-b*l*S.y+e*(z*z/4500.-1.)/4500., x*(1.+(a*a+b*b)*.25)+a*a*S.x*C.x/(4.*k)+b*b*S.y*C.y/(4.*l)+a*b*.5*((S.x*C.y+C.x*S.y)/(k+l)+(S.y*C.x-C.y*S.x)/(l-k))); }
/* nearest float: q = place inside it, its direction, cable distance, float number. False when the rope is not here */
bool ropeAt(vec2 p,vec4 r,out vec2 q,out vec2 dir,out float cable,out float i){ float s=uBob; if(abs(p.y-r.x)>s*2.1+abs(r.w)) return false; vec4 g=bend(p.x,r); float d=p.y-g.x; if(abs(d)>s*.9) return false;
  float k=1.+g.y*g.y, xf=p.x+g.y*d/k, cw=.62*s; cable=abs(d)/sqrt(k)/s-.05; g=bend(xf,r); i=floor(g.w/cw); float dx=((i+.5)*cw-g.w)/sqrt(1.+g.y*g.y); dir=normalize(vec2(1.,g.y+g.z*dx)); vec2 w=p-vec2(xf+dx,g.x+dx*(g.y+.5*g.z*dx)); q=vec2(dot(dir,w),dir.x*w.y-dir.y*w.x)/s; return true; }
float floatD(vec2 q){ vec2 b=abs(q)-vec2(.255,.40)+.11; return length(max(b,0.))+min(max(b.x,b.y),0.)-.11; }
float ropeShade(vec2 p,vec4 r){ vec2 q,dir; float cable,i; return ropeAt(p,r,q,dir,cable,i)?px(min(floatD(q),cable)-2.8/uBob,uBob):0.; }
vec4 rope(vec2 p,vec4 r,float id){ vec2 q,dir; float cable,i,s=uBob,lw=2.8/s; if(!ropeAt(p,r,q,dir,cable,i)) return vec4(0.); float bd=floatD(q); if(min(bd,cable)>lw*1.6) return vec4(0.);
  const vec2 sun=vec2(-.62,-.78); float up=dir.x*sun.y-dir.y*sun.x; vec4 c=vec4(INKC,1.)*px(min(bd,cable)-lw,s); c.rgb=mix(c.rgb,vec3(.86,.90,.80),px(cable,s));
  float n=mod(i,id==1.?6.:4.); vec3 f0=id==1.?(n<3.?vec3(1.,.74,.16):vec3(.17,.18,.16)):(n<2.?vec3(.90,.20,.13):vec3(1.,.95,.84)); vec3 f=mix(f0*vec3(.66,.58,.60),f0,px(-(q.y*up+.10),s)); f=mix(f,mix(f0,vec3(1.),.65),px(max(abs(q.y-up*.20)-.045,abs(q.x)-.16),s)); f=mix(f,INKC,px(abs(abs(q.x)-.10)-lw*.22,s)*.45); c.rgb=mix(c.rgb,f,px(bd,s)); return c; }
`;
/* water you dive into */
const over = new THREE.Scene(), flatCam = new THREE.Camera();
const wet = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: U, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false,
  vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `${HEAD} ${FIRE}
uniform float uWater,uShore,uWake; uniform vec4 uCalm,uBox,uFire,uDuck,uRope[3],uFish[9]; ${TOYS}
${CELL}
void main(){ vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; vec4 col=vec4(0.);
  if(uWater>.001){ float shore=uShore+sin(p.x/170.+uT*.9)*16.+sin(p.x/67.-uT*1.4)*6.+(vn(vec2(p.x/40.,uT))-.5)*14.; float d=shore-p.y;
    if(d>-5.){ vec2 cq=max(abs(p-uCalm.xy)-uCalm.zw,0.); float loud=smoothstep(10.,190.,length(cq)); vec2 q=vec2(p.x,p.y-uShore)/(235.*clamp(uRes.x/900.,.62,1.)); q+=(vec2(vn(q*1.7+uT*.25),vn(q*1.7+9.-uT*.2))-.5)*.75; vec2 c=cell(q); float w=c.y-c.x, th=.05+.05*vn(q*3.);
      vec3 base=mix(vec3(.022,.27,.25),vec3(.03,.40,.36),smoothstep(-.1,1.1,(uShore-p.y)/uRes.y)); base=mix(base,vec3(.016,.205,.195),step(.50,c.x));
      base=mix(base,vec3(.016,.205,.195),(1.-loud)*.75); vec2 sh=vec2(16.,24.); float fa=0.;
      for(int i=0;i<9;i++){ vec4 f=uFish[i]; vec2 v=p-f.xy; float R=f.w*f.w*2.9; if(dot(v-sh,v-sh)<R) base=mix(base,vec3(.012,.15,.145),fish(v-sh,f.w,f.z,float(i)).a*.75); if(dot(v,v)<R){ vec4 k=fish(v,f.w,f.z,float(i)); base=mix(base,mix(k.rgb,vec3(.03,.36,.33),.16),k.a); fa=max(fa,k.a); } }
      { vec2 v=p-uDuck.xy-sh*.9; if(dot(v,v)<uDuck.w*uDuck.w*4.) base=mix(base,vec3(.012,.15,.145),px(duckBody(turn(v,uDuck.z)/uDuck.w),uDuck.w)*.8); for(int i=0;i<3;i++) base=mix(base,vec3(.012,.15,.145),ropeShade(p-sh*.9,uRope[i])*.8); }
      base=mix(base,mix(vec3(.02,.29,.27),vec3(.10,.58,.50),loud),(1.-smoothstep(th,th+.012,w))*(1.-.65*fa)); if(w<th*.28+.012) base=mix(base,vec3(.55,.95,.84),(1.-smoothstep(th*.28,th*.28+.012,w))*step(.55,vn(q*2.+5.))*loud);
       { /* rings spreading from the duck, then the lane ropes and the duck */
        for(int i=0;i<3;i++){ vec4 g0=rope(p,uRope[i],float(i)); base=mix(base,g0.rgb,g0.a); }
        vec2 v=p-uDuck.xy; float s=uDuck.w, rr=length(v); if(rr<s*4.6){ float bd=ell(turn(v,uDuck.z)+vec2(.08*s,0.),vec2(1.12,.80)*s); float ph=fract(uT*.42), k=0.; for(float j=0.;j<3.;j++){ float f=fract(ph+j/3.); float at=6.+f*s*(1.9+uWake); k=max(k,(1.-smoothstep(1.2,2.4,abs(bd-at-2.5*sin(atan(v.y,v.x)*4.+j+uT*.6))-1.6*(1.-f)))*(1.-f)*step(.34,vn(v/26.+j*7.))); } base=mix(base,vec3(.62,.97,.87),k*.9); vec4 c=duck(v,s,uDuck.z); base=mix(base,c.rgb,c.a); } }
      base=mix(vec3(.80,1.,.94),base,smoothstep(9.,11.,d+5.*vn(p/9.))); float a=smoothstep(-.5,.5,d); base=mix(vec3(.008,.045,.035),base,a); col=pm(base,smoothstep(-5.,-4.,d)*uWater); } }
  if(uFire.x>.01){ float loud=smoothstep(0.,150.,length(max(abs(p-uCalm.xy)-uCalm.zw,0.))); vec4 f=flames(p,uRes.y*1.02,uRes.y*.30*min(uFire.x,1.)*mix(.35,1.,loud),clamp(uRes.x*.09,60.,130.),9.); col=over(f*loud,col); }
  gl_FragColor=col; }` }));
wet.frustumCulled = false; over.add(wet);

/* experience: four inked blocks, each holding one element */
const panels = [...document.querySelectorAll('.list article')];
const blocks = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...PASS, fragmentShader: `${HEAD} ${FIRE} ${CELL} ${AURA}
uniform vec4 uPan[4],uCut[4]; uniform float uHot[4];
float pine(vec2 p,float base,float w,float seed,float sway){ float c=p.x/w, i=floor(c), best=-1e3; for(float k=-1.;k<=1.;k++){ float id=i+k, a=h21(vec2(id,seed)); float h=w*(1.5+1.5*a), y=base-p.y; float x=p.x-(id+.5+(a-.5)*.5)*w-sway*pow(clamp(y/h,0.,1.),2.)*sin(uT*1.3+id*1.7+seed); float t=clamp(y/h,0.,1.); float tier=fract(t*5.); float half_=w*.66*(1.-t)*(.72+.42*(1.-tier)); best=max(best,min(half_-abs(x),h-y)); } return best; }
vec4 scene(int k,vec2 p,vec2 o,vec2 s,float hot){ /* p from the block's top left */
  float up=(s.y-p.y); vec2 w=p+o; float tall=mix(118.,134.,hot)*mix(.74,1.,smoothstep(380.,460.,s.x));
  if(k==0){ vec4 b=pm(vec3(.27,.055,.03),1.); vec4 c=over(flames(p,s.y+16.,tall*.72,74.,3.),flames(p,s.y+16.,tall*1.3,104.,8.)); c=over(c,sparks(p,s.y-tall*1.7,70.)); return over(c,b); }
  if(k==1){ vec4 b=pm(vec3(.022,.055,.17),1.); float n=lobes(p*vec2(1.25,.8)+vec2(40.,0.),.86), cr=.45+.75*vn(vec2(p.x/64.,uT*.4)); float e=tall*(.20+1.15*smoothstep(.12,.95,n)*cr)-up; vec4 c=over(cursed(e*.62,e*.8,p,.86,1.),drops(p,e*.62,.86)*step(e,-4.)); return over(c,b); }
  if(k==2){ vec3 b=vec3(.02,.235,.225); float shore=tall*.92+sin(p.x/70.+uT*1.1)*8.+sin(p.x/31.-uT*1.5)*4., d=shore-up; vec2 q=p/vec2(104.,78.); q+=(vec2(vn(q*1.7+uT*.25),vn(q*1.7+9.-uT*.2))-.5)*.75; vec2 c=cell(q); float g=c.y-c.x, th=.06+.05*vn(q*3.);
    vec3 a=mix(vec3(.03,.42,.38),vec3(.02,.30,.28),step(.5,c.x)); a=mix(a,vec3(.14,.66,.57),1.-smoothstep(th,th+.02,g)); a=mix(a,vec3(.62,.97,.87),(1.-smoothstep(th*.3,th*.3+.02,g))*step(.5,vn(q*2.+5.))); a=mix(vec3(.85,1.,.95),a,smoothstep(6.,7.5,d)); a=mix(vec3(.008,.05,.04),a,smoothstep(-.6,.6,d)); return pm(mix(b,a,smoothstep(-4.,-3.,d)),1.); }
  vec3 b=vec3(.16,.33,.09); vec2 sp=p-vec2(s.x-96.,s.y-tall*1.25); b=mix(b,vec3(.26,.43,.12),smoothstep(.7,-.7,length(sp)-92.)); b=mix(b,vec3(.90,.80,.38),smoothstep(.7,-.7,length(sp)-40.));
  float m=40.*vn(vec2(p.x/90.,3.))+tall*.42-up; b=mix(b,vec3(.12,.27,.08),smoothstep(-.7,.7,m));
  float t1=max(pine(p,s.y-tall*.22,34.,1.,3.),tall*.25-up); b=mix(b,vec3(.012,.05,.012),smoothstep(-2.8,-1.8,t1)); b=mix(b,vec3(.09,.23,.06),smoothstep(-.7,.7,t1));
  float t2=max(pine(p,s.y-8.,58.,7.,5.),22.-up); b=mix(b,vec3(.008,.03,.008),smoothstep(-3.2,-2.2,t2)); b=mix(b,vec3(.04,.135,.035),smoothstep(-.7,.7,t2)); return pm(b,1.); }
void main(){ vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; vec4 col=vec4(0.);
  for(int i=0;i<4;i++){ vec4 b=uPan[i], c=uCut[i]; vec2 q=p-b.xy; if(q.x<-50.||q.y<-50.||q.x>b.z+50.||q.y>b.w+50.) continue; vec2 t=q/b.zw-.5;
    /* c: how far each side leans (left, right, top, bottom) */
    float d=min(min(q.x-c.x*t.y,b.z+c.y*t.y-q.x),min(q.y-c.z*t.x,b.w+c.w*t.x-q.y)); d+=(vn(p/19.)-.5)*1.6;
    if(d>-.7){ vec4 v=scene(i,q,b.xy,b.zw,uHot[i]); v.rgb=mix(vec3(.006,.022,.008),v.rgb,smoothstep(4.6,6.,d)); col=v*smoothstep(-.7,.7,d); } }
  gl_FragColor=col; }` }));
blocks.frustumCulled = false; blocks.visible = false; over.add(blocks);
const lean = [[0, -1, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [1, 0, 0, 0]], leanS = [[0, 0, 0, 1], [0, 0, 1, -1], [0, 0, -1, 1], [0, 0, 1, 0]], hot = [0, 0, 0, 0]; let over_ = -1;
panels.forEach((a, i) => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over_ = i; dirty = true; } }); a.addEventListener('pointerleave', () => { if (over_ === i) over_ = -1; dirty = true; }); });

/* ---------- moving parts ---------- */
let W = 0, H = 0, dpr = 1, q = null, spin = 0, last = 0, power = 0, target = me.firstElementChild, hover = null, dirty = true;
const mouse = { x: -9999, y: -9999, on: 0 };
let fine = 1, slow = 0;
function size() { W = document.documentElement.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, W * H > 1.6e6 ? 1.5 : 2) * fine; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); U.uRes.value.set(W, canvas.height / dpr); U.uDpr.value = dpr; dirty = true; }
addEventListener('resize', size); addEventListener('scroll', () => dirty = true, { passive: true }); size();
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = 1; } }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => mouse.on = 0);
shots.forEach(s => { s.parentElement.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = s; dirty = true; } }); s.parentElement.addEventListener('pointerleave', () => { if (hover === s) hover = null; dirty = true; }); });
/* a Black Flash (flash.js) blows the energy off the photo; it grows back by itself */
me.addEventListener('blackflash', () => { if (target === me.firstElementChild) power = .04; });

/* the duck floats on a loose spring; the cursor or a tap shoves it */
const toy = { x: 0, y: 0, vx: 0, vy: 0, a: 2.5, va: 0, wake: 0 };
addEventListener('pointerdown', e => { const d = U.uDuck.value, dx = d.x - e.clientX, dy = d.y - e.clientY, l = Math.hypot(dx, dy) || 1; if (U.uWater.value && l < d.w * 2.2) { toy.vx += dx / l * 420; toy.vy += dy / l * 420; toy.va += (Math.random() - .5) * 9; toy.wake = 1.6; } });
/* v: crosses the pool at this speed. x, y are parts of the page width and of the section height; big: left out on phones */
const KOI = [{ x: .73, sx: .5, y: .55, rx: .20, ry: .08, w: .23, p: 0, s: 44 }, { x: .30, sx: .4, y: .27, rx: .17, ry: .06, w: .19, p: 2.6, s: 40 }, { v: 44, x: .10, y: .06, s: 46 }, { v: 48, x: .24, y: .14, s: 36 }, { v: 41, x: .02, y: .19, s: 40, big: 1 }, { v: -38, x: .62, y: .30, s: 42 }, { v: -42, x: .80, y: .22, s: 34, big: 1 }, { v: 36, x: .60, y: .10, s: 38, big: 1 }, { v: -46, x: .30, y: .01, s: 44 }];
const shy = KOI.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, a: null })), dents = [0, 1, 2].map(() => ({ x: 0, a: 0, v: 0 }));
function swimmers(dt, t, small, calm) {
  const r = swimEl.getBoundingClientRect(), D = small ? 40 : clamp(W * .044, 48, 66), hx = W * (small ? .70 : .66), hy = r.top + r.height * (small ? .27 : .40);
  if (!calm) { const dx = hx + toy.x - mouse.x, dy = hy + toy.y - mouse.y, l = Math.hypot(dx, dy) || 1, push = mouse.on * Math.max(0, 1 - l / (D * 2.6)) * 900;
    toy.vx += (dx / l * push - toy.x * 1.1 - toy.vx * 1.3) * dt; toy.vy += (dy / l * push - toy.y * 1.1 - toy.vy * 1.3) * dt; toy.va += (push * .004 * Math.sign(dx * .3 - dy) - toy.va * 1.1) * dt; toy.x += toy.vx * dt; toy.y += toy.vy * dt; toy.a += (toy.va + .10 * Math.sin(t * .31)) * dt; toy.wake = Math.max(0, Math.max(toy.wake - dt * .8, Math.min(1.4, Math.hypot(toy.vx, toy.vy) / 160))); }
  toy.x = clamp(toy.x, D * 1.4 - hx, W - D * 1.4 - hx); toy.y = clamp(toy.y, -r.height * .22, r.height * .22); U.uWake.value = toy.wake;
  U.uDuck.value.set(hx + toy.x + Math.sin(t * .53) * 12, hy + toy.y + Math.cos(t * .41) * 10, toy.a + Math.sin(t * .9) * .10, D);
  /* lane ropes under the text; the cursor pushes them and they bob back */
  const B = U.uBob.value = Math.min(small ? 36 : clamp(W * .037, 38, 58), r.height * .046);
  U.uRope.value.forEach((o, i) => { const d = dents[i], y = r.top + r.height * (.675 + i * .118), at = y + B * (.95 * Math.sin(mouse.x * .37 / B + t * .55 + o.y) + .34 * Math.sin(mouse.x * .938 / B - t * .8 + o.y * 1.7)) - mouse.y, near = calm ? 0 : mouse.on * Math.exp(-at * at / 5000);
    d.v += ((at < 0 ? -34 : 34) * near - d.a) * 46 * dt - d.v * 4.5 * dt; d.a += d.v * dt; if (near > .05) d.x = Math.abs(d.x - mouse.x) > 260 ? mouse.x : mix(d.x, mouse.x, 1 - Math.exp(-dt * 9)); o.set(y, i * .55, d.x, d.a); });
  /* koi: most cross the pool above the text, a few circle; all of them dart away from the cursor */
  const M = 130; KOI.forEach((k, i) => { const f = U.uFish.value[i], e = shy[i], sz = small ? k.s * .66 : k.s; if (small && k.big) { f.x = -9999; return; }
    const at = u => k.v ? [((((u * k.v * (small ? .7 : 1) + k.x * (W + 2 * M)) % (W + 2 * M)) + W + 2 * M) % (W + 2 * M)) - M, r.top + r.height * k.y + Math.sin(u * .5 + i * 2) * 22] : [W * ((small ? k.sx ?? k.x : k.x) + (small ? .28 : k.rx) * Math.cos(u * k.w + k.p)), r.top + r.height * (k.y + k.ry * Math.sin(u * k.w * 2 + k.p * .42))];
    const a = at(t), b = at(t + .05), gx = a[0] + e.x - mouse.x, gy = a[1] + e.y - mouse.y, l = Math.hypot(gx, gy) || 1, go = calm ? 0 : mouse.on * Math.max(0, 1 - l / 170) * 1500, px = k.v ? k.v * (small ? .7 : 1) : (b[0] - a[0]) / .05;
    e.vx += (gx / l * go - e.x * 1.6 - e.vx * 2.2) * dt; e.vy += (gy / l * go - e.y * 1.6 - e.vy * 2.2) * dt; e.x += e.vx * dt; e.y += e.vy * dt;
    const to = Math.atan2((b[1] - a[1]) / .05 + e.vy, px + e.vx); e.a = e.a === null || calm ? to : e.a + (((to - e.a + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 6); f.set(a[0] + e.x, a[1] + e.y, e.a, sz); });
}

const v3 = new THREE.Vector3(), project = (y, r = 0) => { v3.set(r, y, 0).project(cam); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H, v3.z]; };
const STOPS = [0, .035, .12, .225, .335, .445]; /* scroll position of each pose */

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (dt > .021 && dt < .049 && fine > .8) { if (++slow > 50) { slow = 0; fine *= .9; size(); } } else slow = Math.max(0, slow - .5);
  const calm = still.matches; if (calm && !dirty) return; dirty = false;
  const s = now / 1000, small = W <= 760;
  U.uT.value = calm ? 2 : s;

  /* which photo carries the energy */
  const mr = me.getBoundingClientRect(), heroOn = mr.bottom > -40;
  let want = heroOn ? me.firstElementChild : hover;
  if (!heroOn && !hover && matchMedia('(hover:none)').matches) want = shots.find(i => { const r = i.getBoundingClientRect(); return r.top < H * .5 && r.bottom > H * .5; }) || null;
  if (calm) { target = want; power = want ? 1 : 0; } else if (want !== target) { power -= dt * 5; if (power <= 0) { power = 0; target = want; } } else if (target) power = Math.min(1, power + dt * 1.7);
  if (target) { const r = target.getBoundingClientRect(); U.uBox.value.set(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2); U.uBig.value = heroOn ? (small ? .72 : 1) : (small ? .34 : .42); }
  U.uS.value = small ? .62 : 1; U.uPow.value = 1 - (1 - power) ** 3; U.uMouse.value.set(mouse.x, mouse.y, mix(U.uMouse.value.z, mouse.on, clamp(dt * 6)));

  /* scroll through the pottery scene */
  const wr = wheelEl.getBoundingClientRect(), goal = clamp(-wr.top / (wr.height - H)); q = q === null || calm ? goal : mix(q, goal, 1 - Math.exp(-dt * 11));
  let k = 0; for (let i = 1; i < STOPS.length - 1; i++) k += clamp((q - STOPS[i]) / (STOPS[i + 1] - STOPS[i]));
  const glaze = ease(.475, .545, q), fire = ease(.555, .65, q) * (1 - ease(.745, .815, q)), fired = ease(.63, .72, q), fill = ease(.82, .895, q), dive = ease(.90, .99, q), seen = wr.top < H * 1.05 && wr.bottom > 0 && dive < 1;
  U.uWater.value = wr.bottom < H * .5 || q > .999 ? 1 : ease(.75, 1, dive); if (wr.top > 0) U.uWater.value = 0;
  const cr = (dive > 0 || wr.bottom < H ? swimEl.firstElementChild : potWords).getBoundingClientRect(); U.uFire.value.set(seen ? fire * 1.7 : 0, fire, 0, 0); kiln.visible = seen && fire > .005; U.uCalm.value.set(cr.left + cr.width / 2, cr.top + cr.height / 2, cr.width / 2, cr.height / 2); U.uShore.value = swimEl.getBoundingClientRect().bottom + 36;
  if (U.uWater.value) swimmers(dt, U.uT.value, small, calm);
  potWords.style.opacity = 1 - ease(.875, .915, q); potWords.style.visibility = q > .915 ? 'hidden' : 'visible';
  const on = q < .035 ? -1 : q < .13 ? 0 : q < .235 ? 1 : q < .345 ? 2 : q < .47 ? 3 : q < .56 ? 4 : 5; steps.forEach((li, i) => li.classList.toggle('on', i === on));

  three.forEach(o => o.visible = seen); U.uPot.value.w = 0; U.uFall.value.w = 0; U.uDepth.value = U.uBack.value = -1; U.uBar.value = 62 - scrollY;
  if (seen) {
    pose(k); const top = Math.max(...prof.map(p => p.y)); pot.uLump.value = 1 - ease(.035, .12, q); pot.uGlaze.value = glaze; pot.uRaw.value = 1 - fired; pot.uHeat.value = ease(.61, .67, q) * (1 - ease(.725, .80, q)); pot.uTop.value = top + .12; pot.uSpark.value = (1 - ease(.42, .475, q)) * ease(.0, .04, q);
    if (!calm) spin -= dt * mix(6.2, .7, ease(.42, .56, q)); pot.uSpin.value = calm ? q * 30 : spin;
    const lvl = mix(.12, .84, fill), R = insideRadius(lvl); pool.visible = fill > .002; pool.position.y = lvl; pool.scale.set(R, 1, R); poolMat.uniforms.uR.value = 1; poolMat.uniforms.uT.value = U.uT.value;
    /* camera: beside the wheel, then up and down into the bowl */
    const ppu = small ? Math.min(W * .255, H * .16) : Math.min(H * .2, W * .15), half = Math.tan(cam.fov * Math.PI / 360), D0 = H / (2 * ppu * half);
    const D = mix(D0, .22, dive ** 1.35), pitch = mix(.40, 1.5, ease(0, .7, dive)), ty = mix(.52, lvl, ease(0, .6, dive));
    cam.position.set(0, ty + Math.sin(pitch) * D, Math.cos(pitch) * D); cam.up.set(0, 1, 0); cam.lookAt(0, ty, 0); cam.aspect = W / H; cam.updateProjectionMatrix();
    const px = small ? .5 : .68, py = small ? .33 : .53, enter = Math.max(0, wr.top) / H + Math.min(0, wr.bottom - H) / H, c = 1 - ease(0, .7, dive);
    cam.projectionMatrix.elements[8] = -(px * 2 - 1) * c; cam.projectionMatrix.elements[9] = -((1 - py * 2) * c - enter * 2); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();

    const base = project(0), tip = project(top), land = [0, project(top)[1]]; const V = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x * .5 + .5) * W, (.5 - v3.y * .5) * H]; };
    const rings = prof.slice(3, N_OUT + 6).map(p => { const r = Math.max(p.x, .02), near = V(0, p.y, r)[1], far = V(0, p.y, -r)[1]; return [(near + far) / 2, V(r, p.y, 0)[0] - base[0], Math.max(.5, Math.abs(near - far) / 2)]; });
    /* the pot's outline on screen: its widest point at each height */
    const lo = Math.max(...rings.map(g => g[0] + g[2])), hi = Math.min(...rings.map(g => g[0] - g[2])), amax = Math.max(...rings.map(g => g[1]));
    U.uEdge.value.forEach((e, n) => { const y = mix(hi, lo, .5 - .5 * Math.cos(n / 27 * Math.PI)); let x = 0; for (const g of rings) { const v = (y - g[0]) / g[2]; if (v * v < 1) x = Math.max(x, g[1] * Math.sqrt(1 - v * v)); } e.set(x, y); });
    U.uDepth.value = project(top * .5)[2]; v3.set(0, top * .5, -1.45).project(cam); U.uBack.value = v3.z; const run = 1 - ease(.43, .48, q);
    U.uPot.value.set(base[0], (lo + hi) / 2, Math.max(20, (lo - hi) / 2), run * ease(.05, .12, q) * (small ? .72 : 1)); U.uAmax.value = amax;
    /* stream: starts under the first photo, its head runs ahead of the scroll */
    const y0 = mr.bottom - 2, y1 = land[1], lead = ease(0, H * .7, scrollY + 1), head = mix(y0, y1, ease(.0, .95, scrollY / Math.max(1, scrollY + wr.top)));
    U.uFall.value.set(y0, Math.min(y1, head), 0, run * lead * (small ? .62 : 1)); U.uFallX.value.set(mr.left + mr.width * .5, base[0], y0, y1);
  }
  /* experience blocks */
  const lr = panels[0].parentElement.getBoundingClientRect(); blocks.visible = lr.top < H && lr.bottom > 0;
  if (blocks.visible) panels.forEach((a, i) => { const r = a.getBoundingClientRect(), L = (small ? leanS : lean)[i], m = small ? 16 : 54; U.uPan.value[i].set(r.left, r.top, r.width, r.height); U.uCut.value[i].set(L[0] * m, L[1] * m, L[2] * m, L[3] * m); hot[i] = mix(hot[i], over_ === i ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 7)); U.uHot.value[i] = hot[i]; });

  renderer.clear(); energy.visible = U.uPow.value > .01 || U.uFall.value.w > .01 || U.uPot.value.w > .01; wet.visible = U.uWater.value > .001 && U.uShore.value > -40 || kiln.visible; if (energy.visible || seen) renderer.render(scene, cam);
  if (wet.visible || blocks.visible) renderer.render(over, flatCam);
}
requestAnimationFrame(frame);
