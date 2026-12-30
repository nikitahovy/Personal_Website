/* The map: a stippled relief with contour lines, a trail across it, and one peak per project. */
import * as T from 'three';
import { DATA } from './data.js';

export const LITE = matchMedia('(pointer:coarse)').matches || innerWidth < 760, STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const SKY = '#0b2a0e';

/* ---------- height ---------- */
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g) * 2 - 1; };
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.03 + 9, y * 2.03) * .28 + noise(x * 4.1, y * 4.1 + 5) * .14, ridge = (x, y) => (1 - Math.abs(noise(x, y))) * .66 + (1 - Math.abs(noise(x * 2.1 + 3, y * 2.1))) * .34;

/* the first six stand on the trail, tallest last; the rest fill in the range on both sides */
const LEAD = [[-92, 6, 16, 23], [-54, -12, 15, 21], [-15, 9, 18, 23], [25, -11, 17, 22], [63, 8, 20, 24], [102, -8, 25, 27]];
export const PEAKS = DATA.map((d, i) => {
  if (i < 6) { const [x, z, h, r] = LEAD[i]; return { ...d, i, x, z, h, r, lead: true }; }
  const k = i - 6, north = k % 2, n = k >> 1, x = -112 + n * 22.5 + hash(k, 3) * 7 + (north ? 5 : -3), z = north ? -39 - hash(k, 7) * 13 : 33 + hash(k, 9) * 15;
  return { ...d, i, x, z, h: 8.5 + hash(k, 1) * 5, r: 15 + hash(k, 5) * 5 };
});
export const LAKE = .55;
export function height(x, z) {
  const wx = fbm(x * .05 + 7, z * .05) * 7, wz = fbm(x * .05, z * .05 + 31) * 7; let m = 0;
  for (const p of PEAKS) {
    let dx = x - p.x, dz = z - p.z; const d0 = Math.hypot(dx, dz); if (d0 > p.r * 1.5) continue;
    const f = Math.min(1, d0 / (p.r * .5)); dx += wx * f; dz += wz * f;
    const t = 1 - Math.sqrt(dx * dx + dz * dz + 1.6) / p.r; if (t <= 0) continue;
    const a = Math.atan2(dz, dx), sp = d0 * .035, u = Math.cos(a + sp) * 1.45 + p.i * 7.3, w = Math.sin(a + sp) * 1.45 + p.i * 3.1, spur = 1 - Math.abs(noise(u, w)) * 1.9, fine = 1 - Math.abs(noise(u * 2.3 + 5, w * 2.3 + d0 * .05)) * 2;
    const v = p.h * 1.06 * Math.pow(t, 1.42 - f * .26 * spur) * (1 + f * (.15 * spur + .075 * fine) * Math.min(1, t * 5)), k = 2.4 * Math.min(1, t * 6), q = clamp(.5 + .5 * (v - m) / (k + 1e-4)); m = mix(m, v, q) + k * q * (1 - q);
  }
  const rough = Math.min(1, m / 6), bx = x + wx * 1.5 + noise(z * .045 + 40, x * .03) * 9, bz = z + wz * 1.5 + noise(x * .045 + 80, z * .03) * 9; return m + 1.55 + (fbm(bx * .031 + 2, bz * .035) + fbm(bx * .022 - bz * .027 + 17, bx * .027 + bz * .022 + 5)) * 1.75 + 2.6 * (ease(-54, -72, z) + ease(56, 72, z)) + (ridge(x * .15 + z * .05, z * .15) - .62) * 2.6 * rough + (ridge(x * .37, z * .37 + 8) - .62) * .75 * rough;
}
PEAKS.forEach(p => { p.top = height(p.x, p.z); });

/* ---------- trail ---------- */
const way = [[-136, 30], [-122, 20], [-110, 15]];
PEAKS.slice(0, 6).forEach((p, i, a) => { way.push([p.x - 7, p.z + 7.5], [p.x + .5, p.z + 4.2], [p.x + 8, p.z + 5]); const n = a[i + 1]; if (n) way.push([mix(p.x, n.x, .42), mix(p.z, n.z, .4) + 5], [mix(p.x, n.x, .66), mix(p.z, n.z, .7) + 7]); });
way.push([118, -1], [132, 8]);
const curve = new T.CatmullRomCurve3(way.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), STEPS = 1500;
export const TRAIL = curve.getSpacedPoints(STEPS).map((p, i) => { const w = Math.sin(i * .11) * .55 + Math.sin(i * .047 + 1) * .8; p.x += w * .3; p.z += w; p.y = Math.max(LAKE, height(p.x, p.z)); return p; });
PEAKS.slice(0, 6).forEach(p => { let b = 0, d = 1e9; TRAIL.forEach((q, i) => { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < d) { d = e; b = i; } }); p.at = b / STEPS; });
export const onTrail = u => { const f = clamp(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)); return new T.Vector3().lerpVectors(TRAIL[i], TRAIL[i + 1], f - i); };

const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
export const FOG = `uniform vec3 uSky; uniform vec2 uFog; vec3 fog(vec3 c,float d){ return mix(c,uSky,smoothstep(uFog.x,uFog.y,d)); }`;
export const fogU = { uSky: { value: new T.Color(SKY).convertLinearToSRGB() }, uFog: { value: new T.Vector2(60, 190) } };

export function buildLand(gl) {
  const g = new T.Group(), X0 = -165, X1 = 165, Z0 = -85, Z1 = 80, s = LITE ? .72 : .46, nx = Math.round((X1 - X0) / s), nz = Math.round((Z1 - Z0) / s);
  const H = new Float32Array((nx + 1) * (nz + 1)), pos = new Float32Array(H.length * 3);
  for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) { const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz; H[k] = height(x, z); pos.set([x, Math.max(LAKE, H[k]), z], k * 3); }
  /* index in blocks so the parts off screen can be skipped */
  const tex = new T.DataTexture(H, nx + 1, nz + 1, T.RedFormat, T.FloatType), smooth = !!gl.getExtension('OES_texture_float_linear'); tex.minFilter = tex.magFilter = smooth ? T.LinearFilter : T.NearestFilter; tex.needsUpdate = true;
  const mat = new T.ShaderMaterial({
    uniforms: { tH: { value: tex }, uN: { value: new T.Vector2(nx + 1, nz + 1) }, uBox: { value: new T.Vector4(X0, Z0, X1 - X0, Z1 - Z0) }, uHot: { value: new T.Vector4(0, 0, 0, 0) }, uLake: { value: LAKE }, uT: { value: 0 }, uVeil: { value: new T.Vector4(1, 2, 0, 0) }, ...fogU },
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vW=position; vec4 v=viewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `precision highp float; varying vec3 vW; varying float vD; uniform sampler2D tH; uniform vec2 uN; uniform vec4 uBox,uHot; uniform float uLake,uT; uniform vec4 uVeil; ${NOISE} ${FOG}
      ${smooth ? `float H(vec2 xz){ /* smooth (cubic) height, so the contour lines are curves and not corners */
        vec2 p=(xz-uBox.xy)/uBox.zw*(uN-1.), i=floor(p), f=p-i, f2=f*f, f3=f2*f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
        vec2 a=w0+w1, b=w2+w3, pa=(i-1.+w1/a+.5)/uN, pb=(i+1.+w3/b+.5)/uN;
        return a.y*(a.x*texture2D(tH,pa).r+b.x*texture2D(tH,vec2(pb.x,pa.y)).r)+b.y*(a.x*texture2D(tH,vec2(pa.x,pb.y)).r+b.x*texture2D(tH,pb).r); }` : `float H(vec2 xz){ return vW.y; }`}
      float iso(float h,float step_,float w){ float x=h/step_, d=abs(fract(x-.5)-.5)/max(fwidth(x),1e-5); return 1.-smoothstep(w-.6,w+.6,d); }
      void main(){
        float h=H(vW.xz); vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(n.y<0.) n=-n;
        ${smooth ? 'const float e=.5; n=normalize(vec3(H(vW.xz-vec2(e,0.))-H(vW.xz+vec2(e,0.)),2.*e,H(vW.xz-vec2(0.,e))-H(vW.xz+vec2(0.,e))));' : ''}
        float lit=clamp(dot(n,normalize(vec3(-.62,.55,.42))),0.,1.), far=smoothstep(30.,120.,vD);
        float lake=H(vW.xz)-uLake; /* green valleys, moss on the slopes, bare rock up high and wherever it is steep */
        float rk=smoothstep(7.,17.5,h+noise(vW.xz*.33)*4.4+(1.-n.y)*6.-2.2), moss=smoothstep(1.6,6.,h+noise(vW.xz*.21)*2.5-1.2);
        vec3 dark=mix(mix(vec3(.026,.072,.034),vec3(.044,.072,.036),moss),vec3(.074,.078,.068),rk), sun=mix(mix(vec3(.080,.200,.088),vec3(.185,.240,.112),moss),vec3(.430,.412,.345),rk);
        vec3 c=mix(dark,sun,pow(lit,1.3));
        c*=.93+.14*noise(vW.xz*1.7);
        /* up close the rock is grainy and layered */
        { float near=1.-smoothstep(.35,1.1,fwidth(vW.x*9.)+fwidth(vW.z*9.)); if(near>0.) c*=mix(1.,.58+.40*noise(vec2(vW.x*3.1+vW.z*1.7,h*5.5+noise(vW.xz)*1.2))+.26*noise(vW.xz*9.7)+.20*noise(vW.xz*21.),near*rk); }
        float px=fwidth(h), thin=iso(h,.8,.55)*(1.-smoothstep(.20,.55,px/.8)), thick=iso(h,4.,1.05)*(1.-smoothstep(.2,.6,px/4.));
        vec3 cream=vec3(.86,.90,.74); c=mix(c,cream,thin*.24*(.45+.75*lit)); c=mix(c,cream,thick*.50*(.5+.6*lit));
        /* stipple: snow on the tops, thinning out downhill, heavier where the sun lands */
        const float g=.235; vec2 q=vW.xz/g, id=floor(q); float r=0.;
        float snow=smoothstep(8.4,17.5,h+noise(vW.xz*.55)*4.2-(1.-n.y)*5.)*(.25+.95*lit)+smoothstep(.62,.95,lit)*.16*smoothstep(3.,8.,h);
        float hot=uHot.w*smoothstep(uHot.z,uHot.z*.45,length(vW.xz-uHot.xy)); snow=mix(snow,snow*.12,hot);
        vec2 o=(vec2(hash(id),hash(id+7.7))-.5)*.5; vec2 dd=q-id-.5-o; float sl=dot(dd,n.xz)/max(n.y,.25), d=sqrt(dot(dd,dd)+sl*sl), fw=fwidth(q.x)+fwidth(q.y), rad=.47*sqrt(clamp(snow,0.,1.))*step(hash(id+3.3),snow*1.5);
        float dots=smoothstep(rad+fw*.5,rad-fw*.5,d)*step(.02,rad); c=mix(c,vec3(.93,.95,.86),mix(dots,clamp(snow,0.,1.)*.34,smoothstep(.35,.9,fw))*(.45+.55*lit));
        /* lakes: darker with depth, with the thin lines mapmakers draw inside a shore, lapping very slowly */
        if(lake<.12){ float dp=max(-lake,0.), wl=fwidth(lake)+1e-4, x=pow(dp,.62)*6.5+.5-uT*.05, w=fwidth(pow(dp,.62)*6.5)+1e-4, ring=(1.-smoothstep(.1,1.2,abs(fract(x)-.5)/w-.25))*(1.-smoothstep(.16,.42,w))*exp(-dp*3.6);
          vec3 eye=normalize(cameraPosition-vW), sea=mix(vec3(.105,.250,.310),vec3(.030,.092,.140),smoothstep(0.,.75,dp)); float low=pow(1.-max(eye.y,0.),3.);
          vec2 u=vec2(vW.x*.55,vW.z*2.1); float a1=noise(u+vec2(-uT*.22,uT*.10)), a2=noise(u*1.7+vec2(uT*.17,uT*.13)+11.), fine=1.-smoothstep(.25,.9,fwidth(u.y));
          sea=mix(sea,vec3(.250,.390,.430),low*.55*(.6+.8*noise(vW.xz*.12+uT*.03))); sea+=vec3(.45,.60,.64)*smoothstep(.52,.80,a1*.55+a2*.55)*fine*(.10+.55*low);
          sea=mix(sea,vec3(.70,.84,.84),ring*.34); sea=mix(sea,cream,(1.-smoothstep(wl*.6,wl*1.7,abs(lake)))*.6); c=mix(sea,c,smoothstep(-wl*.5,wl*.5,lake)); }
        float at=mix(gl_FragCoord.x,gl_FragCoord.y,uVeil.w), veil=uVeil.z*(1.-smoothstep(uVeil.x,uVeil.y,at)); vec2 rim=min(vW.xz-uBox.xy,uBox.xy+uBox.zw-vW.xz); veil=max(veil,1.-smoothstep(1.,26.,min(rim.x,rim.y))); gl_FragColor=vec4(mix(fog(c,vD),uSky,veil)+(hash(gl_FragCoord.xy)-.5)/255.,1.);
      }`
  });
  const B = 90; for (let bj = 0; bj < nz; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const w = Math.min(B, nx - bi), h = Math.min(B, nz - bj), p = new Float32Array((w + 1) * (h + 1) * 3), id = new Uint16Array(w * h * 6);
    for (let j = 0, k = 0; j <= h; j++) for (let i = 0; i <= w; i++, k++) p.set(pos.subarray(((bj + j) * (nx + 1) + bi + i) * 3, ((bj + j) * (nx + 1) + bi + i) * 3 + 3), k * 3);
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; id.set([a, c, b, b, c, d], k); k += 6; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setIndex(new T.BufferAttribute(id, 1)); geo.computeBoundingSphere(); g.add(new T.Mesh(geo, mat));
  }


  /* the trail, drawn at a steady width on screen: dashes ahead of you, solid where you have been */
  const n = TRAIL.length, a = new Float32Array(n * 6), b = new Float32Array(n * 6), sgn = new Float32Array(n * 2), len = new Float32Array(n * 2), ix = []; let L = 0;
  TRAIL.forEach((p, i) => { const q = TRAIL[Math.min(n - 1, i + 1)], o = TRAIL[Math.max(0, i - 1)]; if (i) L += p.distanceTo(o); for (const k of [0, 1]) { a.set([p.x, p.y + .16, p.z], (i * 2 + k) * 3); b.set([q.x - o.x, q.y - o.y, q.z - o.z], (i * 2 + k) * 3); sgn[i * 2 + k] = k * 2 - 1; len[i * 2 + k] = i / (n - 1); } if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); });
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(a, 3)); tg.setAttribute('aD', new T.BufferAttribute(b, 3)); tg.setAttribute('aS', new T.BufferAttribute(sgn, 1)); tg.setAttribute('aU', new T.BufferAttribute(len, 1)); tg.setIndex(ix);
  const trail = new T.Mesh(tg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uRes: { value: new T.Vector2(1, 1) }, uWide: { value: 3 }, uGone: { value: 0 }, uLen: { value: L }, uVeil: mat.uniforms.uVeil, ...fogU },
    vertexShader: `attribute vec3 aD; attribute float aS,aU; uniform vec2 uRes; uniform float uWide; varying float vU,vD,vS; void main(){ vec4 p=projectionMatrix*viewMatrix*vec4(position,1.), q=projectionMatrix*viewMatrix*vec4(position+aD*.2,1.); vec2 d=normalize((q.xy/max(q.w,.01)-p.xy/max(p.w,.01))*uRes+1e-5); vD=p.w; float w=uWide*clamp(46./p.w,.42,2.1); p.xy+=vec2(-d.y,d.x)*aS*w/uRes*p.w; p.z-=.0006*p.w; vU=aU; vS=aS; gl_Position=p; }`,
    fragmentShader: `varying float vU,vD,vS; uniform float uGone,uLen; uniform vec4 uVeil; ${FOG} void main(){ float s=vU*uLen/1.7, w=fwidth(s), on=smoothstep(.31+w,.31-w,abs(fract(s)-.5)), gone=smoothstep(uGone+.0004,uGone-.0004,vU); float a=mix(on,1.,gone)*smoothstep(1.,.6,abs(vS)); vec3 c=mix(vec3(.95,.95,.86),vec3(1.,.50,.18),gone); gl_FragColor=vec4(fog(c,vD),a*(1.-smoothstep(uFog.x*1.2,uFog.y,vD)*.8)*(1.-uVeil.z*(1.-smoothstep(uVeil.x,uVeil.y,mix(gl_FragCoord.x,gl_FragCoord.y,uVeil.w))))); }` }));
  trail.renderOrder = 2; g.add(trail);
  return { g, mat, trail };
}
