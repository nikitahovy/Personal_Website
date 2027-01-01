/* The darkroom: six raw photos come up in the tray under a red safelight, get pegged on the line, and then the lights go on. */
import * as THREE from 'three';

const RAW = ['branches', 'lamp', 'arch', 'lights', 'porch', 'headlights'];
const TRAY = { w: 3.3, d: 2.6, y: .27 }, SHEET = [2.6, 2], START = 1.05, EACH = 1.05, LIGHTS = START + RAW.length * EACH + .5, WALK = [LIGHTS + .25, LIGHTS + 2.95], LINE = { y: 4.02, z: -1.75, gap: 3.02 };

/* ---------- surfaces, painted once ---------- */
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tex = (c, rx = 1, ry = 1, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < .5 ? `rgba(255,255,255,${a * rnd()})` : `rgba(0,0,0,${a * rnd()})`; const s = .5 + rnd() * 2.4; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const blockWall = bump => canvas(1024, 1024, (g, w, h) => {
  g.fillStyle = bump ? '#8a8a8a' : '#b9b4a8'; g.fillRect(0, 0, w, h); const bh = h / 6, bw = w / 3;
  for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh, v = rnd() * 10; g.fillStyle = bump ? `rgb(${176 + v},${176 + v},${176 + v})` : `rgb(${186 + v},${181 + v},${168 + v})`; g.beginPath(); g.roundRect(x + 5, y + 5, bw - 10, bh - 10, 5); g.fill(); }
  speckle(g, w, h, bump ? 26000 : 9000, bump ? .3 : .08);
  if (!bump) for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 160, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(70,58,40,${.09 * rnd()})`); q.addColorStop(1, 'rgba(70,58,40,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
});
const counterTop = rough => canvas(1024, 512, (g, w, h) => {
  g.fillStyle = rough ? '#9a9a9a' : '#3a352f'; g.fillRect(0, 0, w, h); speckle(g, w, h, 14000, rough ? .28 : .16);
  for (let i = 0; i < 170; i++) { g.strokeStyle = rough ? `rgba(230,230,230,${.3 * rnd()})` : `rgba(210,200,180,${.09 * rnd()})`; g.lineWidth = .5 + rnd(); const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 20 + rnd() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  if (rough) for (let i = 0; i < 16; i++) { const x = rnd() * w, y = rnd() * h, r = 14 + rnd() * 60, q = g.createRadialGradient(x, y, r * .5, x, y, r); q.addColorStop(0, 'rgba(20,20,20,.55)'); q.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
});

const LIQUID_V = `varying vec3 vW; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIQUID_F = `
varying vec3 vW; varying vec2 vUv; uniform sampler2D uH,uPrint,uRub; uniform vec3 uRed,uWhite,uLamp; uniform float uDev,uIn,uT,uTwist,uShut; uniform vec2 uOff;
const vec2 SIZE=vec2(${TRAY.w},${TRAY.d}); const vec2 PAPER=vec2(${SHEET[0].toFixed(1)},${SHEET[1].toFixed(1)});
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float H(vec2 u){ vec2 p=u*SIZE; return texture2D(uH,u).r+.011*sin(p.x*2.1+uT*1.25+sin(p.y*1.7+uT*.6))+.0075*sin(p.y*3.1-uT*1.05+p.x*.8)+.0030*sin(dot(p,vec2(4.3,2.9))+uT*1.7+1.3*sin(p.y*2.3))+.0021*sin(dot(p,vec2(-3.7,6.1))-uT*2.1+1.1*sin(p.x*2.9+uT*.4))+.0011*sin(dot(p,vec2(8.9,-5.2))+uT*2.9+sin(p.x*4.1)); }
vec3 slope(vec2 u){ vec2 e=vec2(1./176.,1./138.); float a=H(u+vec2(e.x,0.)),b=H(u-vec2(e.x,0.)),c=H(u+vec2(0.,e.y)),d=H(u-vec2(0.,e.y)),m=H(u); return vec3((a-b)/(2.*e.x*SIZE.x),(c-d)/(2.*e.y*SIZE.y),(a+b+c+d-4.*m)); }
/* silver darkens where the most light fell: shadows first, highlights last */
vec3 develop(vec2 q){
  vec3 pic=texture2D(uPrint,q).rgb; float l=dot(pic,vec3(.3,.59,.11)),rub=texture2D(uRub,vec2(q.x,1.-q.y)).r,patchy=vn(q*vec2(7.,5.))*.6+vn(q*23.)*.25;
  float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y)); float d=uDev*1.34-.12*patchy*(1.-uDev)+rub*.55*smoothstep(.0,.1,uDev+.04)+.1*(1.-smoothstep(0.,.12,edge))*(1.-uDev); if(uDev>.985) d=2.;
  float a=clamp(d*1.75-l*.85-.06,0.,1.); a=a*a*(3.-2.*a); return mix(vec3(.93,.92,.88),pic,a);
}
void main(){
  vec2 u=vec2(vUv.x,1.-vUv.y); vec3 s=slope(u); vec3 N=normalize(vec3(-s.x*1.7,1.,-s.y*1.7)),V=normalize(vW-cameraPosition),R=refract(V,N,.752);
  vec2 p=vW.xz+R.xz*((vW.y-.1)/-R.y),fl=vW.xz+R.xz*((vW.y-.03)/-R.y);
  float ct=cos(uTwist),st=sin(uTwist); vec2 k=mat2(ct,-st,st,ct)*(p-uOff),q=vec2(k.x/PAPER.x+.5,.5-k.y/PAPER.y); vec2 b=abs(k)-PAPER*.5; float box=max(b.x,b.y),aa=fwidth(box)*1.2; float inside=smoothstep(aa,-aa,box)*uIn;
  vec2 ks=mat2(ct,-st,st,ct)*(fl-uOff-vec2(.05,.07)),bs=abs(ks)-PAPER*.5; float shade=smoothstep(.10,-.06,max(bs.x,bs.y))*uIn;
  vec2 wall=SIZE*.5-abs(fl); float ao=smoothstep(-.02,.34,min(wall.x,wall.y));
  vec3 enamel=vec3(.74,.73,.68)*(.42+.58*ao)*(1.-.45*shade); vec3 c=mix(enamel,develop(clamp(q,0.,1.)),inside);
  /* light bent by the ripples, pooled on the paper */
  vec3 s2=slope(clamp(p/SIZE+.5,0.,1.)); float pool=clamp(1.-s2.z*88.,.4,3.); vec2 fall=(p-vec2(-.35,-.1))/vec2(2.7,2.3); float cone=exp(-dot(fall,fall)*1.25);
  vec3 light=uRed*(.1+.95*cone)*mix(1.,pool,.62)+uWhite*(.4+.5*cone)*mix(1.,pool,.35); c*=light*vec3(.97,.95,.9);
  vec3 F=reflect(V,N); float fr=.022+.978*pow(1.-clamp(dot(-V,N),0.,1.),5.); vec3 L=normalize(uLamp-vW); float g=max(dot(F,L),0.);
  vec3 to=F*((uLamp.z-vW.z)/min(F.z,-.001))+vW; vec2 bx=abs(to.xy-uLamp.xy)-vec2(1.5,.62); float win=smoothstep(.22,-.1,max(bx.x,bx.y))*step(F.z,-.01);
  float edge=min(min(vUv.x,1.-vUv.x)*SIZE.x,min(vUv.y,1.-vUv.y)*SIZE.y); c*=mix(.72,1.,smoothstep(0.,.05,edge)); c+=uRed*(fr*.22+win*(.10+fr*2.2)+pow(g,160.)*.5+smoothstep(.022,.004,edge)*.1)+uWhite*(fr*.55+win*.12); gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const WAVE_F = `precision highp float; varying vec2 vUv; uniform sampler2D uH; uniform vec2 uPx; uniform vec3 uHit[4]; void main(){ vec2 h=texture2D(uH,vUv).rg; float l=texture2D(uH,vUv+vec2(uPx.x,0.)).r+texture2D(uH,vUv-vec2(uPx.x,0.)).r+texture2D(uH,vUv+vec2(0.,uPx.y)).r+texture2D(uH,vUv-vec2(0.,uPx.y)).r; float n=(h.r*2.-h.g+(l-4.*h.r)*.24); n*=.9875; for(int i=0;i<4;i++){ vec2 d=(vUv-uHit[i].xy)*vec2(${TRAY.w},${TRAY.d}); n+=uHit[i].z*exp(-dot(d,d)*70.); } gl_FragColor=vec4(n,h.r,0.,1.); }`;

export function makeRoom(cv, { by, openPhoto, still, phone, clamp, mix, ease }) {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#050101'); const cam = new THREE.PerspectiveCamera(38, 1, .1, 60);
  const std = o => new THREE.MeshStandardMaterial(o), add = (g, m, x = 0, y = 0, z = 0, cast = true) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = cast; e.receiveShadow = true; scene.add(e); return e; };

  /* lights: the safelight does nearly everything until someone flips the switch */
  const red = new THREE.SpotLight(new THREE.Color(1, .035, .008), 0, 0, .56, 1, 0); red.position.set(-2.3, 6.6, 3.2); red.target.position.set(.15, .1, -.35); red.castShadow = true; red.shadow.mapSize.set(phone() ? 1024 : 2048, phone() ? 1024 : 2048); red.shadow.camera.near = 1; red.shadow.camera.far = 18; red.shadow.bias = -.0006; red.shadow.normalBias = .02; red.shadow.radius = 7; scene.add(red, red.target);
  const wallGlow = new THREE.PointLight(new THREE.Color(1, .03, .006), 0, 8, 1.7); wallGlow.position.set(3.7, 1.42, -2.15); scene.add(wallGlow);
  const dim = new THREE.HemisphereLight(new THREE.Color(1, .1, .05), new THREE.Color(.3, .01, 0), 0); scene.add(dim);
  const white = new THREE.SpotLight(new THREE.Color(1, .93, .82), 0, 0, 1.15, .8, 0); white.position.set(1.5, 8, 7); white.target.position.set(0, 2.6, -2); white.castShadow = true; white.shadow.mapSize.set(phone() ? 1024 : 2048, phone() ? 1024 : 2048); white.shadow.camera.near = 2; white.shadow.camera.far = 24; white.shadow.bias = -.0006; white.shadow.normalBias = .02; white.shadow.radius = 9; scene.add(white, white.target);
  const day = new THREE.HemisphereLight('#fff6e6', '#8a7a66', 0); scene.add(day);

  /* the room */
  add(new THREE.PlaneGeometry(40, 14), std({ map: tex(blockWall(false), 8, 3), bumpMap: tex(blockWall(true), 8, 3, false), bumpScale: 5, roughness: .82 }), 0, 5, -3.15, false);
  add(new THREE.BoxGeometry(40, .3, 7), std({ map: tex(counterTop(false), 6, 1.4), roughnessMap: tex(counterTop(true), 6, 1.4, false), roughness: .85, metalness: .0 }), 0, -.15, .25, false);
  add(new THREE.BoxGeometry(40, .5, .07), std({ color: '#7d776c', roughness: .55 }), 0, .25, -3.1, false);

  /* trays */
  const round = (w, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
  const rim = round(TRAY.w + .13, TRAY.d + .13, .2); rim.holes.push(round(TRAY.w - .02, TRAY.d - .02, .12)); const wallG = new THREE.ExtrudeGeometry(rim, { depth: .42, bevelEnabled: true, bevelThickness: .028, bevelSize: .028, bevelSegments: 6, curveSegments: 14 }); wallG.rotateX(-Math.PI / 2);
  const baseG = new THREE.BoxGeometry(TRAY.w + .1, .04, TRAY.d + .1), plastic = std({ color: '#c9c4b8', roughness: .3 });
  for (const x of [0, -4.5, 4.5]) { add(wallG, plastic, x, .04, 0); add(baseG, plastic, x, .03, 0); if (x) add(new THREE.PlaneGeometry(TRAY.w, TRAY.d).rotateX(-Math.PI / 2), std({ color: x < 0 ? '#5c5850' : '#6a675c', roughness: .06, metalness: .0 }), x, TRAY.y - .03, 0, false); }
  { const lip = round(TRAY.w + .3, TRAY.d + .3, .27); lip.holes.push(round(TRAY.w + .1, TRAY.d + .1, .18)); const g = new THREE.ExtrudeGeometry(lip, { depth: .012, bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelSegments: 5, curveSegments: 14 }); g.rotateX(-Math.PI / 2); for (const x of [0, -4.5, 4.5]) add(g, plastic, x, .47, 0); }
  /* tongs resting on the edge */
  const steel = std({ color: '#b9b4aa', roughness: .28, metalness: .9 }), rubber = std({ color: '#2a1a17', roughness: .6 });
  { const g = new THREE.Group(); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.75, .035, .07), steel); a.position.z = s * .1; a.rotation.y = s * .075; const t = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .16, 4, 10).rotateZ(Math.PI / 2), rubber); t.position.set(-.9, 0, s * .165); g.add(a, t); } g.position.set(2.3, .74, .78); g.rotation.set(0, -.36, .27); g.traverse(o => { o.castShadow = o.receiveShadow = true; }); scene.add(g); }
  /* bottles along the back */
  const label = (a, b) => tex(canvas(512, 256, (g, w, h) => { g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#2c2822'; g.textAlign = 'center'; g.font = '600 60px "Hanken Grotesk",sans-serif'; g.fillText(a, w / 2, 112); g.font = '500 38px "Hanken Grotesk",sans-serif'; g.fillText(b, w / 2, 176); g.fillRect(40, 30, w - 80, 4); g.fillRect(40, h - 34, w - 80, 4); }));
  const glass = std({ color: '#3a1606', roughness: .09, metalness: .1 }), cap = std({ color: '#15110f', roughness: .5 });
  for (const [x, z, k, a, b] of [[-3.75, -2.35, 1, 'Developer', '1 + 4'], [-2.95, -2.5, .86, 'Stop bath', '1 + 19'], [-2.25, -2.3, .72, 'Fixer', '1 + 4']]) {
    const p = [[0, 0], [.36, 0], [.4, .05], [.4, .98], [.37, 1.12], [.2, 1.32], [.15, 1.4], [.15, 1.6], [0, 1.6]].map(v => new THREE.Vector2(v[0] * k, v[1] * k)); add(new THREE.LatheGeometry(p, 40), glass, x, 0, z); add(new THREE.CylinderGeometry(.17 * k, .17 * k, .2 * k, 28), cap, x, 1.62 * k, z);
    const l = add(new THREE.CylinderGeometry(.406 * k, .406 * k, .52 * k, 36, 1, true, -.85, 1.7), std({ map: label(a, b), roughness: .7 }), x, .5 * k, z, false); l.rotation.y = .25; }
  /* the safelight on the wall */
  const lamp = std({ color: '#200', emissive: new THREE.Color(1, .04, .01), emissiveIntensity: 0, roughness: .4 }); add(new THREE.BoxGeometry(1.1, .82, .34), std({ color: '#181513', roughness: .55, metalness: .3 }), 3.7, 1.42, -2.95); add(new THREE.PlaneGeometry(.86, .58), lamp, 3.7, 1.42, -2.775, false);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float r=length(v*vec2(1.,1.15))*2.; gl_FragColor=vec4(vec3(1.,.045,.01)*pow(max(0.,1.-r),2.6)*.42*k,1.); }' })); halo.position.set(3.7, 1.42, -2.7); scene.add(halo);
  /* the timer: glowing hands, one turn per print */
  const face = tex(canvas(512, 512, (g, w) => { g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.strokeStyle = g.fillStyle = '#d6ffc0'; for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillRect(-(i % 5 ? 2 : 4), -232, i % 5 ? 4 : 8, i % 5 ? 14 : 28); g.restore(); } g.font = '600 46px "Hanken Grotesk",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillText(i * 5 || 60, Math.sin(a) * 172, -Math.cos(a) * 172); } }));
  const dial = std({ map: face, emissive: '#7dff6a', emissiveMap: face, emissiveIntensity: .0, roughness: .3 }), timer = new THREE.Group(); { const box = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, .34), std({ color: '#1b1816', roughness: .45, metalness: .35 })), f = new THREE.Mesh(new THREE.CircleGeometry(.47, 48), dial); f.position.z = .175; const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .022, 12, 60), steel); ring.position.z = .175; timer.add(box, f, ring); }
  const hand = new THREE.Mesh(new THREE.BoxGeometry(.028, .4, .012).translate(0, .15, 0), std({ color: '#d8ffc4', emissive: '#7dff6a', emissiveIntensity: .5 })); hand.position.z = .2; timer.add(hand); timer.position.set(2.05, .55, -2.62); timer.rotation.y = -.2; timer.traverse(o => { o.castShadow = o.receiveShadow = true; }); scene.add(timer);

  /* the line and its pegs */
  const slot = i => (i - (RAW.length - 1) / 2) * LINE.gap, sag = x => LINE.y - .035 * Math.cos(x * Math.PI * 2 / LINE.gap); const pts = []; for (let x = -18; x <= 18; x += .5) pts.push(new THREE.Vector3(x, sag(x + LINE.gap / 2), LINE.z)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .018, 8), std({ color: '#cfc7b4', roughness: .9 }));
  const grain = canvas(64, 256, (g, w, h) => { g.fillStyle = '#c9a273'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = rnd() * w, d = rnd() * 7; g.strokeStyle = rnd() < .7 ? `rgba(110,68,30,${.1 + .3 * rnd()})` : `rgba(255,232,190,${.25 * rnd()})`; g.lineWidth = .5 + rnd() * 1.6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + d, h * .3, x - d, h * .7, x + d * .5, h); g.stroke(); } g.fillStyle = 'rgba(70,40,16,.35)'; g.fillRect(0, h * .30, w, 5); g.fillRect(0, h * .44, w, 4); }), wood = std({ map: tex(grain), roughness: .78 }), pegA = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .52, .055), wood, 24), spring = new THREE.InstancedMesh(new THREE.TorusGeometry(.045, .014, 8, 20).rotateY(Math.PI / 2), steel, 12), wire = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0085, .1, 4, 10).rotateZ(Math.PI / 2), steel, 24); { const o = new THREE.Object3D(); let n = 0, m = 0; for (let i = 0; i < 6; i++) for (const s of [-.86, .86]) { const x = slot(i) + s, y = sag(x + LINE.gap / 2) - .05, tilt = (rnd() - .5) * .12; for (const f of [-1, 1]) { o.position.set(x, y, LINE.z + (f > 0 ? .112 : -.035)); o.rotation.set(f * -.045, 0, tilt); o.updateMatrix(); pegA.setMatrixAt(n++, o.matrix); } o.position.set(x, y + .06, LINE.z + .04); o.rotation.set(0, 0, tilt); o.updateMatrix(); spring.setMatrixAt(m, o.matrix); for (const k of [0, 1]) { o.position.set(x - Math.sin(tilt) * (.085 - k * .07), y + .085 - k * .07, LINE.z + .146 + k * .003); o.updateMatrix(); wire.setMatrixAt(m * 2 + k, o.matrix); } m++; } for (const e of [pegA, spring, wire]) { e.castShadow = e.receiveShadow = true; scene.add(e); } }

  /* the paper */
  const sheetG = new THREE.PlaneGeometry(SHEET[0], SHEET[1], 26, 18), bend = { uT: { value: 0 } };
  const paper = (map, i) => { const m = std({ map, color: map ? '#fff' : '#efece2', roughness: .3, side: THREE.DoubleSide }), u = { uT: bend.uT, uCurl: { value: 0 }, uHang: { value: 0 }, uId: { value: i } }; m.userData = u; const edit = s => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform float uT,uCurl,uHang,uId;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'float kx=uCurl*position.x*.16, sw=uHang*(1.-position.y)*.5; vec3 objectNormal=normalize(vec3(-kx,uHang*.05*sin(uT*.8+uId*1.7),1.));').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.z+=uCurl*(position.x*position.x*.08+.04*(1.-position.y)*(1.-position.y))+sw*sw*.085*sin(uT*.8+uId*1.7)+sw*.02*sin(uT*1.3+uId*2.9+position.x);'); }; m.onBeforeCompile = edit; m.customProgramCacheKey = () => 'paper' + !!map; return m; };
  const blank = new THREE.Mesh(sheetG, paper(null, 0)); blank.castShadow = blank.receiveShadow = true; scene.add(blank);
  const white1 = tex(canvas(8, 8, g => { g.fillStyle = '#efece2'; g.fillRect(0, 0, 8, 8); }));
  const prints = RAW.map((id, i) => { const m = new THREE.Mesh(sheetG, paper(white1, i)); m.castShadow = m.receiveShadow = true; m.visible = false; m.userData = { id, i }; scene.add(m); return m; });
  /* each print keeps a white edge, like real paper */
  const load = async (p, i) => { const im = await createImageBitmap(await (await fetch(`images/photos/${p.userData.id}-${phone() ? 'm' : 'l'}.webp`)).blob()); const w = phone() ? 1040 : 1560, h = w * SHEET[1] / SHEET[0], b = w * .042, c = canvas(w, h, g => { g.fillStyle = '#f1eee5'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; const W = w - b * 2, H = h - b * 2, s = Math.max(W / im.width, H / im.height); g.drawImage(im, (im.width - W / s) / 2, (im.height - H / s) / 2, W / s, H / s, b, b, W, H); }); const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; p.material.map = t; p.userData.tex = t; R.initTexture(t); im.close(); await new Promise(r => setTimeout(r, 60)); };
  let asked = false; const loadAll = async () => { if (asked) return; asked = true; for (const [i, p] of prints.entries()) await load(p, i).catch(() => { }); };

  /* the developer: a small wave simulation */
  const N = [176, 138], rt = () => new THREE.WebGLRenderTarget(N[0], N[1], { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); let A = rt(), B = rt(); const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), waveM = new THREE.ShaderMaterial({ uniforms: { uH: { value: null }, uPx: { value: new THREE.Vector2(1 / N[0], 1 / N[1]) }, uHit: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: WAVE_F }), waveS = new THREE.Scene(); waveS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), waveM)); const hits = [];
  const RW = 72, RH = 54, rub = new Float32Array(RW * RH), rubB = new Uint8Array(RW * RH), rubT = new THREE.DataTexture(rubB, RW, RH, THREE.RedFormat); rubT.minFilter = rubT.magFilter = THREE.LinearFilter; rubT.needsUpdate = true;
  const LU = { uH: { value: A.texture }, uPrint: { value: white1 }, uRub: { value: rubT }, uRed: { value: new THREE.Vector3() }, uWhite: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3(1.1, 5.4, -5.2) }, uDev: { value: 0 }, uIn: { value: 0 }, uT: { value: 0 }, uTwist: { value: 0 }, uOff: { value: new THREE.Vector2() } };
  const liquid = add(new THREE.PlaneGeometry(TRAY.w, TRAY.d).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: LU, vertexShader: LIQUID_V, fragmentShader: LIQUID_F }), 0, TRAY.y, 0, false);
  let acc = 0; function waves(dt) { acc = Math.min(acc + dt, .05); while (acc > 1 / 120) { acc -= 1 / 120; const h = waveM.uniforms.uHit.value; for (let i = 0; i < 4; i++) { const k = hits.shift(); k ? h[i].set(...k) : h[i].set(0, 0, 0); } waveM.uniforms.uH.value = A.texture; R.setRenderTarget(B); R.render(waveS, flat); [A, B] = [B, A]; } R.setRenderTarget(null); LU.uH.value = A.texture; }

  /* pointer */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), surf = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TRAY.y), at = new THREE.Vector3(); let lastHit = null, current = -1;
  const aim = e => { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); };
  const touch = e => { aim(e); if (!ray.ray.intersectPlane(surf, at)) return; const u = at.x / TRAY.w + .5, v = at.z / TRAY.d + .5; if (u < 0 || u > 1 || v < 0 || v > 1) { lastHit = null; return; } const d = lastHit ? Math.hypot(u - lastHit[0], v - lastHit[1]) : .02; lastHit = [u, v]; if (hits.length < 12) hits.push([u, v, -Math.min(.0085, .0016 + d * .11)]);
    const cx = (at.x / SHEET[0] + .5) * RW, cy = (at.z / SHEET[1] + .5) * RH, r = 9; for (let j = Math.max(0, cy - r | 0); j < Math.min(RH, cy + r); j++) for (let i = Math.max(0, cx - r | 0); i < Math.min(RW, cx + r); i++) { const q = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r); if (q < 1) { const k = j * RW + i; rub[k] = Math.min(1, rub[k] + (1 - q) * .13); rubB[k] = rub[k] * 255; } } rubT.needsUpdate = true; };
  const hanging = e => { aim(e); return ray.intersectObjects(prints.filter(p => p.visible && p.userData.hung), false)[0]?.object; };
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') touch(e); const p = hanging(e); cv.style.cursor = p ? 'zoom-in' : ''; }); cv.addEventListener('touchmove', e => touch(e.touches[0]), { passive: true }); cv.addEventListener('pointerdown', e => { touch(e); if (lastHit) hits.push([...lastHit, -.02]); }); cv.addEventListener('pointerleave', () => { lastHit = null; });
  cv.addEventListener('click', e => { const p = hanging(e); if (p) openPhoto(p.userData.id); });

  const note = document.querySelector('#note'), capE = document.querySelector('#rcap'), capB = capE.querySelector('b'), capS = capE.querySelector('span'); let named = '', swap = 0;
  const tell = (id, on, lit) => { capE.classList.toggle('in', on); capE.classList.toggle('lit', lit); if (id && id !== named) { named = id; clearTimeout(swap); const p = capE.querySelector('p'); p.classList.add('swap'); swap = setTimeout(() => { capB.textContent = by[id].name; capS.textContent = `${by[id].time}, ${by[id].where}`; p.classList.remove('swap'); }, 200); } };

  let W = 1, H = 1, lit = 0, litT = 0, scale = 1; const v = new THREE.Vector3(), bez = (a, b, c, d, t, o) => { const s = 1 - t; return o.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
  const P0 = new THREE.Vector3(0, .1, 0), IN = [new THREE.Vector3(3.6, 4.6, 3.2), new THREE.Vector3(1.6, 2.6, 1.6), new THREE.Vector3(0, 1.1, .2), P0], eye = new THREE.Vector3(), look = new THREE.Vector3(), eB = new THREE.Vector3(), lB = new THREE.Vector3();
  const api = {
    scene, R, cam,
    size(w, h) { W = w; H = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, phone() ? 2 : 1.75) * scale); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    frame(r, t, dt) {
      if (r > -2.5) loadAll(); if (r < -.02) { if (!api.black) { api.black = true; R.setClearColor(0x050101); R.clear(); } return; } api.black = false; api.shown = true;
      const T = still ? 3 : t; bend.uT.value = T; LU.uT.value = T;
      /* the switch */
      const on = r > LIGHTS ? 1 : 0; if (on !== lit) { lit = on; litT = 0; } litT += dt; api.lit = lit; const f = litT, flick = still ? 1 : f < .09 ? .5 : f < .2 ? .05 : f < .28 ? .8 : f < .4 ? .2 : Math.min(1, .55 + (f - .4) * 1.4), W1 = lit ? flick : Math.max(0, 1 - f * 5) * (f < 1 && r > LIGHTS - 1.5 ? 1 : 0), warm = ease(.1, .75, r) * (still ? 1 : 1 - .025 * Math.sin(T * 47) * Math.sin(T * 13));
      const Rd = warm * (1 - .72 * W1); red.intensity = 2.6 * Rd; dim.intensity = .05 * Rd; wallGlow.intensity = 2.6 * Rd; lamp.emissiveIntensity = 1.05 * Rd; halo.material.uniforms.k.value = Rd; white.intensity = 4.1 * W1; day.intensity = 1.05 * W1; dial.emissiveIntensity = .3 * warm * (1 - W1); LU.uRed.value.set(.98, .034, .008).multiplyScalar(Rd); LU.uWhite.value.set(.8, .75, .67).multiplyScalar(W1);

      /* where every sheet is */
      let now = -1; blank.visible = false; LU.uIn.value = 0;
      prints.forEach((p, i) => {
        const u = (r - START - i * EACH) / EACH, M = p.material.userData; p.visible = u > .79; p.userData.hung = u >= 1; if (u < 0 || u >= 1) { if (u >= 1) { p.position.set(slot(i), sag(slot(i) + LINE.gap / 2) - .98, LINE.z + .03); p.rotation.set(0, 0, 0); M.uCurl.value = .55; M.uHang.value = 1; } return; } now = i;
        if (current !== i) { current = i; rub.fill(0); rubB.fill(0); rubT.needsUpdate = true; } LU.uPrint.value = p.userData.tex || white1; LU.uTwist.value = .045 * Math.sin(i * 2.4 + .7) + .012 * Math.sin(T * .7); LU.uOff.value.set(.05 * Math.sin(i * 3.1) + .02 * Math.sin(T * .55), .03 * Math.cos(i * 1.9) + .016 * Math.sin(T * .8)); LU.uDev.value = clamp((u - .15) / .56); hand.rotation.z = -LU.uDev.value * Math.PI * 2;
        if (u < .15) { const k = ease(0, .15, u); blank.visible = true; bez(...IN, k, blank.position); blank.rotation.set(mix(-.5, -Math.PI / 2, ease(0, .85, k)), 0, mix(.5, LU.uTwist.value, k)); const m = blank.material.userData; m.uCurl.value = 1 - k; LU.uIn.value = ease(.9, .985, k); if (k > .93 && !p.userData.splash) { p.userData.splash = true; for (let a = 0; a < 5; a++) hits.push([.5 + (rnd() - .5) * .7, .5 + (rnd() - .5) * .7, -.012]); } }
        else if (u < .79) { LU.uIn.value = 1; p.userData.splash = false; }
        else { const k = ease(.79, 1, u); const x = slot(i), end = v.set(x, sag(x + LINE.gap / 2) - .98, LINE.z + .03).clone(); bez(P0, new THREE.Vector3(0, 1.9, .5), new THREE.Vector3(x, 3.1, 1.5), end, k, p.position); p.rotation.set(mix(-Math.PI / 2, 0, ease(.1, .8, k)), 0, mix(LU.uTwist.value, 0, k) + Math.sin(k * Math.PI) * .06); M.uCurl.value = .3 + Math.sin(k * Math.PI) * .9 + .25 * k; M.uHang.value = ease(.6, 1, k); LU.uIn.value = 1 - ease(.0, .09, k); if (!still && k > .02 && k < .8 && rnd() < dt * 16) hits.push([.5 + (rnd() - .5) * .6, .5 + (rnd() - .5) * .5, -.011]); }
      });

      /* the camera looks into the tray, then stands up and walks along the line */
      const tall = W / H, half = Math.tan(cam.fov * Math.PI / 360), backA = Math.max(1, 4.3 / (2 * half * tall * 5.6)), backB = Math.max(1, 3.0 / (2 * half * tall * 5.1)), up = ease(LIGHTS - .75, LIGHTS + .1, r), go = ease(0, 1, clamp((r - WALK[0]) / (WALK[1] - WALK[0]))), end = tall > 1.1 ? 1.75 : 2.5; const x = mix(-end, end, clamp((r - WALK[0]) / (WALK[1] - WALK[0]))) * LINE.gap;
      /* on a phone, lean over the tray so the print fills more of the screen */ look.set(0, tall < 1 ? .3 : .72, tall < 1 ? -.3 : -.5); eye.set(0, tall < 1 ? 5 : 3.25, tall < 1 ? 2.75 : 4.5).sub(look).multiplyScalar(backA).add(look); eB.set(x, 3.05, LINE.z + 5.1 * backB); lB.set(x, tall < 1 ? 2.7 : 2.92, LINE.z); eye.lerp(eB, up); look.lerp(lB, up); if (!still) { eye.x += Math.sin(T * .22) * .05; eye.y += Math.sin(T * .31) * .03; } cam.position.copy(eye); cam.lookAt(look);
      if (r < LIGHTS + .2 && !still) waves(dt); R.render(scene, cam);
      const near = clamp(Math.round(x / LINE.gap + 2.5), 0, 5); note.classList.toggle('in', r > .35 && r < START + .95); tell(r > LIGHTS ? RAW[near] : now >= 0 ? RAW[now] : '', (now >= 0 && r > START + .25) || (r > LIGHTS + .2 && r < WALK[1] + .35), !!lit);
    },
  };
  /* build everything before it is needed, so scrolling in never stutters */
  (async () => { try { await R.compileAsync(scene, cam); await R.compileAsync(waveS, flat); if (!api.shown) { waves(.009); const w = new THREE.WebGLRenderTarget(8, 8); R.setRenderTarget(w); R.render(scene, cam); R.setRenderTarget(null); w.dispose(); api.black = false; } } catch { } })();
  return api;
}
export const ROOM_LENGTH = LIGHTS + 3.1 + 1;
