/* One day of photos. Every picture fills the screen, moves a little, and hands over to the next one as the light changes. */
const PIC = 'images/photos/';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* w: how many screens it lasts. at: clock time. */
export const STOPS = [
  { p: ['fog'], w: 2.3, at: 8 * 60 + 16, ink: 'dark' },
  { p: ['bridge'], w: 1, at: 618 },
  { p: ['cliff'], w: 1.05, at: 657 },
  { p: ['florence'], w: 1.15, at: 686 },
  { p: ['crossing'], w: .95, at: 863 },
  { p: ['bench', 'canopy', 'boardwalk'], cut: [.3, .27, .43], w: 1.15, at: 883 },
  { p: ['clocktower', 'walk'], cut: [.4, .6], w: 1.05, at: 1075 },
  { p: ['house'], w: .9, at: 1101 },
  { p: ['venice'], w: 1.2, at: 1143 },
  { p: ['golden'], w: 1.1, at: 1160 },
  { p: ['blooms', 'hall', 'sunflower'], cut: [.29, .43, .28], w: 1.15, at: 1175 },
  { p: ['snow', 'leaves'], cut: [.5, .5], w: 1.5, at: 1200, slide: true },
  { p: ['bikes'], w: .95, at: 1210 },
  { p: ['fence'], w: 1.05, at: 1243 },
  { p: ['third'], w: .9, at: 1253 },
  { p: ['burning'], w: .9, at: 1279 },
  { p: ['field'], w: .8, at: 1281 },
  { p: ['purple'], w: .9, at: 1285 },
  { p: ['tennis'], w: .85, at: 1289 },
  { p: ['rain'], w: 1.5, at: 1314 },
  { p: ['tower'], w: 1.45, at: 1421 },
];
/* y: part of the picture shown on wide screens, start to end. x: the same across, on tall screens.
   flow: how far the sky drifts. sway: wind in the leaves. */
const LOOK = {
  fog: { y: [.2, .62], x: [.5, .5], fx: 'FOG' },
  bridge: { y: [.42, .6], x: [.25, .66], sway: 1 },
  cliff: { y: [.4, .55], x: [.2, .6], sway: 1, fx: 'BEAMS' },
  florence: { y: [.36, .54], x: [.2, .72], flow: [.05, -.006], rate: .075 },
  crossing: { y: [.45, .6], x: [.3, .62], sway: .7 },
  bench: { y: [.5, .5], x: [.42, .46], sway: .8 }, canopy: { y: [.45, .5], x: [.4, .6], sway: .7, flow: [.04, 0], rate: .07 }, boardwalk: { y: [.45, .55], x: [.36, .5], flow: [.04, .002], rate: .07 },
  clocktower: { y: [.36, .46], x: [.4, .5], sway: .8 }, walk: { y: [.5, .55], x: [.5, .56], sway: .8 },
  house: { y: [.46, .56], x: [.4, .66], sway: .6, flow: [.03, 0], rate: .06 },
  venice: { y: [.42, .72], x: [.18, .6], flow: [.018, 0], rate: .05, fx: 'WATER' },
  golden: { y: [.4, .55], x: [.42, .62], sway: 1.2, flow: [.03, -.004], rate: .06, fx: 'SUN', sun: [.553, .466] },
  blooms: { y: [.45, .5], x: [.5, .5], sway: .9 }, hall: { y: [.5, .5], x: [.42, .56] }, sunflower: { y: [.45, .5], x: [.44, .5], sway: 1.5 },
  snow: { y: [.42, .5], x: [.52, .52], fx: 'SNOW', sun: [.526, .395] }, leaves: { y: [.4, .5], x: [.5, .52], sway: 1.7 },
  bikes: { y: [.42, .62], x: [.3, .6], sway: 1.3, flow: [.035, 0], rate: .06 },
  fence: { y: [.42, .52], x: [.36, .56], fx: 'SUN', sun: [.507, .479] },
  third: { y: [.42, .5], x: [.35, .6], sway: .6, flow: [.022, -.004], rate: .06 },
  burning: { y: [.42, .56], x: [.4, .62], flow: [.03, 0], rate: .06 },
  field: { y: [.4, .48], x: [.36, .54], flow: [.03, -.006], rate: .06 },
  purple: { y: [.5, .64], x: [.36, .64], flow: [.035, .003], rate: .07 },
  tennis: { y: [.46, .56], x: [.36, .56], flow: [.03, -.004], rate: .06 },
  rain: { y: [.42, .56], x: [.4, .6], fx: 'RAIN', sun: [.657, .144] },
  tower: { y: [.82, .4], x: [.48, .48], sway: .7 },
};
const MAPS = new Set('bridge cliff florence crossing bench canopy boardwalk clocktower walk house venice golden blooms sunflower leaves bikes third burning field purple tennis tower'.split(' '));

let at = 0; for (const s of STOPS) { s.from = at; at += s.w; }
export const LENGTH = at, HAND = .42;

const VERT = `#version 300 es
uniform vec4 uRect; uniform vec2 uRes; out vec2 vQ;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vQ=q; vec2 p=(uRect.xy+q*uRect.zw)/uRes; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.); }`;

const FRAG = `
precision highp float; precision highp int; in vec2 vQ; out vec4 o;
uniform sampler2D uPic,uMap,uTrail; uniform vec4 uRect,uCrop; uniform vec2 uRes,uFlow,uSun,uCur; uniform float uT,uP,uSway,uRate,uNight,uDim,uScrim,uAsp,uShow,uFill;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+3.7)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }
vec3 pic(vec2 u){ return texture(uPic,u).rgb; }
vec3 soft(vec2 u,float l){ vec2 e=exp2(l)/vec2(textureSize(uPic,0))*.75; vec3 s=textureLod(uPic,u,l).rgb*2.; for(int i=0;i<6;i++){ float a=float(i)*1.0472; s+=textureLod(uPic,u+vec2(cos(a),sin(a))*e,l).rgb; } return s/8.; }

/* the sky drifts, leaves sway, everything solid stays put */
vec3 alive(vec2 u){
  vec3 m=texture(uMap,u).rgb;
  float gust=.55+.45*sin(uT*.6+u.x*3.); vec2 w=vec2(vn(u*vec2(uAsp,1.)*8.+vec2(uT*.55,uT*.12)),vn(u*vec2(uAsp,1.)*8.+vec2(41.-uT*.48,9.)))-.5;
  vec2 fine=vec2(vn(u*vec2(uAsp,1.)*34.+uT*.9),vn(u*vec2(uAsp,1.)*34.+17.-uT*.8))-.5;
  u+=(w*vec2(.0095,.0055)*gust+fine*.0011)*uSway*m.g;
#ifdef WATER
  float far=smoothstep(.5,1.,u.y); vec2 k=vec2(60.,150.)*mix(2.2,1.,far);
  u+=m.b*vec2(sin(u.y*k.y*.9+uT*1.7+vn(u*40.)*5.)*.0017+(vn(u*k*.5+vec2(uT*.5,-uT*.7))-.5)*.006,(vn(u*k*.4+vec2(-uT*.4,uT*.8))-.5)*.0075)*mix(.35,1.,far);
#endif
  vec3 c=pic(u);
#ifdef WATER
  float gl=vn(u*vec2(150.,310.)+vec2(uT*1.1,-uT*1.6))*vn(u*vec2(90.,210.)-vec2(uT*.9,uT*.7)); c+=m.b*smoothstep(.5,.86,gl)*vec3(.95,.72,.5)*.55*smoothstep(.12,.45,dot(c,vec3(.33)));
#endif
  if(m.r>.004&&uRate>0.){
    float a=fract(uT*uRate),b=fract(a+.5); vec2 wob=(w*.35)*length(uFlow);
    vec2 ua=u-(uFlow+wob)*(a-.5),ub=u-(uFlow+wob)*(b-.5);
    vec3 ca=mix(c,pic(ua),texture(uMap,ua).r),cb=mix(c,pic(ub),texture(uMap,ub).r);
    c=mix(c,mix(ca,cb,abs(a-.5)*2.),m.r);
  }
  return c;
}

#ifdef SNOW
/* the streaks in the photo itself fall, on top of a still, soft copy of the light behind them */
vec3 snowing(vec2 u){
  vec2 d=vec2(-.4,1.); d.y*=uAsp; d*=.055; vec3 base=soft(u,4.5); float a=fract(uT*1.15),b=fract(a+.5);
  vec2 ua=u-d*(a-.5),ub=u-d*(b-.5); vec3 fa=pic(ua)-textureLod(uPic,ua,4.).rgb,fb=pic(ub)-textureLod(uPic,ub,4.).rgb; vec2 q=(u-uSun)*vec2(uAsp,1.); float r=length(q),core=smoothstep(.035,.085,r);
  vec3 c=mix(pic(u),base+mix(fa,fb,abs(a-.5)*2.)*1.35,core);
  float lit=.12+1.1*exp(-r*r*9.);
  for(int i=0;i<3;i++){ float z=7.-float(i)*2.1; vec2 p=u*vec2(uAsp,1.)*z; p.x+=p.y*.42; p.y-=uT*(2.6+float(i)*1.5); p.x+=sin(uT*.5+p.y*.4)*.12; vec2 id=floor(p),f=fract(p)-.5; vec2 h=h2(id+float(i)*31.); f-=(h-.5)*.7; f.x+=f.y*.0; float s=smoothstep(.05+.02*h.x,.0,length(f*vec2(1.,.22)))*step(.55,h.y); c+=s*lit*vec3(1.,.9,.68)*(.3+.22*float(i)); }
  return c;
}
#endif

#ifdef RAIN
/* drops that run down the glass; each one is a tiny upside-down view of the street */
vec4 runner(vec2 p,float t,float k){
  vec2 g=vec2(k,k*.34),c=p*g; float col=floor(c.x),hc=h1(vec2(col,k)); c.y-=t*(.035+.05*hc)+hc*9.; vec2 id=vec2(col,floor(c.y)); vec2 h=h2(id+k); if(h.y<.45) return vec4(0);
  float tt=fract(t*(.10+.07*h.x)+h.y*7.),fall=mix(.12,.88,smoothstep(.15,.5,tt)*.45+smoothstep(.55,.92,tt)*.55); vec2 f=fract(c); float wig=(vn(vec2(f.y*4.+h.x*9.,h.y*9.))-.5)*.22,x=mix(.32,.68,h.x)+wig*smoothstep(0.,1.,f.y);
  float life=smoothstep(0.,.08,tt)*smoothstep(1.,.95,tt); vec2 d=vec2(f.x-x,(f.y-fall)*2.9); d.y*=d.y<0.?.72:1.; float R=(.085+.07*h.y)*life,l=length(d); float drop=smoothstep(R,R*.72,l);
  float up=smoothstep(fall,fall-.02,f.y)*smoothstep(.1,.16,f.y)*smoothstep(R*.62,R*.2,abs(f.x-x))*life;
  return vec4(d/max(R,.001),drop,up);
}
vec3 raining(vec2 u,float wipe){
  vec2 p=u*vec2(uAsp,1.); vec3 clean=soft(u,5.6),c=mix(pic(u),clean,wipe);
  float keep=1.-smoothstep(.25,.7,wipe);
  for(int i=0;i<3;i++){ vec4 r=runner(p+float(i)*.37,uT,13.+float(i)*8.); c=mix(c,mix(clean*.96,c,smoothstep(.3,.75,dot(c,vec3(.33)))),r.w*.8*keep);
    if(r.z>.0){ float e=dot(r.xy,r.xy); vec2 q=u-r.xy*vec2(.05,.075)*(.6+e); vec3 lens=textureLod(uPic,clamp(q,0.,1.),4.2).rgb*1.25; lens+=vec3(.05,.12,.6)*smoothstep(.35,.95,e)*.55; lens*=1.-.7*smoothstep(.62,1.05,e)*step(r.y,0.); lens+=vec3(1.,.82,.45)*smoothstep(.22,.05,length(r.xy-vec2(.12,.5)))*.9; c=mix(c,lens,r.z*keep); } }
  return c;
}
#endif

#ifdef FOG
vec3 foggy(vec2 u,float wipe){
  vec3 c=pic(clamp(u,vec2(0.),vec2(1.))); vec3 air=vec3(.89,.895,.885); float roll=fbm(u*vec2(uAsp,1.)*3.2+vec2(uT*.045,uT*.012)+fbm(u*2.4-uT*.03));
  float t=mix(.42,.62,smoothstep(.45,.95,u.y)); vec3 clear=(c-air*(1.-t))/t; clear=mix(vec3(dot(clear,vec3(.33))),clear,1.35); clear=clamp(clear,0.,1.);
  return mix(mix(c,air,smoothstep(.3,.75,roll)*.62),clear,wipe);
}
#endif

void main(){
  vec2 s=(uRect.xy+vQ*uRect.zw)/uRes,u=uCrop.xy+vQ*uCrop.zw; float wipe=texture(uTrail,s).r; vec3 c;
  if(uFill>.5) c=vec3(.028,.03,.026);
  else {
#if defined(FOG)
  c=foggy(u,smoothstep(.05,.8,wipe));
#elif defined(SNOW)
  c=snowing(u);
#elif defined(RAIN)
  c=raining(u,smoothstep(.08,.6,wipe));
#else
  c=alive(u);
#endif
#ifdef SUN
  { vec2 d=(u-uSun)*vec2(uAsp,1.); float r=length(d),an=atan(d.y,d.x),fl=.82+.18*vn(vec2(uT*1.3,3.)); float ray=vn(vec2(an*5.+uT*.07,uT*.09))*vn(vec2(an*13.-uT*.05,4.)); c+=vec3(1.,.72,.36)*(exp(-r*r*70.)*.5+exp(-r*5.2)*.3*(.45+1.9*ray))*fl; }
#endif
#ifdef BEAMS
  { float b=texture(uMap,u).b,x=u.x*uAsp+u.y*.62; float sh=vn(vec2(x*7.-uT*.06,uT*.05))*.6+vn(vec2(x*17.+uT*.09,2.))*.4; c+=vec3(.95,1.,.7)*smoothstep(.42,.82,sh)*b*.24*smoothstep(1.,.1,u.y);
    for(int i=0;i<2;i++){ vec2 p=u*vec2(uAsp,1.)*(13.+float(i)*8.); p+=vec2(uT*.13,-uT*.09+sin(uT*.3+p.x)*.1); vec2 id=floor(p),h=h2(id); vec2 f=fract(p)-.5-(h-.5)*.7+.1*vec2(sin(uT*.7+h.x*30.),cos(uT*.6+h.y*30.)); c+=vec3(1.,1.,.75)*smoothstep(.055,.0,length(f))*step(.62,h.y)*b*(.25+.55*sin(uT*1.1+h.x*50.)*sin(uT*1.1+h.x*50.)); } }
#endif
  }
  /* the next picture arrives with its light: bright parts first by day, dark parts first at night, from east to west */
  float l=dot(c,vec3(.3,.59,.11)),th=mix(mix(1.-l,l,uNight),s.x,.42)*.78,a=uP>=1.?1.:smoothstep(th,th+.2,uP);
  float low=smoothstep(.56,1.,s.y),top=smoothstep(.16,0.,s.y); c*=1.-uScrim*(.6*low*low+.24*top);
  c*=uDim; c+=(h1(gl_FragCoord.xy+fract(uT))-.5)/255.; o=vec4(c,a*uShow);
}`;

const DOTV = `#version 300 es
precision highp float; in vec2 aP; in float aS; uniform vec4 uCrop; uniform vec4 uMark[4]; uniform vec2 uRes,uCur; uniform float uT,uForm,uGone,uPx,uUnit,uPush; out float vA;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){ float id=float(gl_VertexID),a=h1(id),b=h1(id+.31),c=h1(id+.77);
  vec2 q=(aP-uCrop.xy)/uCrop.zw*uRes;
  float f=smoothstep(0.,1.,clamp(uForm*1.9-a*.9,0.,1.));
  vec2 far=q+vec2(b-.62,c-.4)*vec2(.42,.3)*uRes.x+vec2(sin(uT*.2+c*40.),cos(uT*.17+a*40.))*30.; q=mix(far,q,f);
  float gl=smoothstep(0.,1.,clamp(uGone*1.7-b*.7,0.,1.)); q+=vec2(-60.-120.*c,-20.+40.*a)*gl*gl+vec2(sin(uT*.5+a*30.),cos(uT*.43+b*30.))*.7;
  vec2 d=q-uCur; float r=length(d),R=min(uRes.x,uRes.y)*.17; q+=d/max(r,1.)*exp(-r*r/(R*R))*R*.62*uPush*(.55+.9*c);
  float z=(.7+aS*1.75)*uUnit*(1.-gl)*f*f; for(int i=0;i<4;i++){ vec2 mk=abs(q-uMark[i].xy)-uMark[i].zw; z*=smoothstep(0.,26.,max(mk.x,mk.y)); } vA=min(1.,z*1.4)*(1.-gl); gl_PointSize=(z*2.+1.5)*uPx; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.); }`;
const DOTF = `#version 300 es
precision highp float; in float vA; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,1.-max(.12,fwidth(r)*1.6),r)*vA; o=vec4(.055,.075,.06,a); }`;

export function makeDay(canvas, { still, phone }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const build = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); p['s' + t] = sh; } gl.linkProgram(p); return p; };
  const finish = p => { if (p.u) return p; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) || gl.getProgramInfoLog(p)); p.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; p.u[n] = gl.getUniformLocation(p, n); } gl.useProgram(p); for (const [n, k] of [['uPic', 0], ['uMap', 1], ['uTrail', 2]]) if (p.u[n]) gl.uniform1i(p.u[n], k); return p; };
  const progs = {}; for (const k of ['', 'FOG', 'BEAMS', 'WATER', 'SUN', 'SNOW', 'RAIN']) progs[k] = build(VERT, `#version 300 es\n${k ? `#define ${k}\n` : ''}${FRAG}`);
  const dotP = build(DOTV, DOTF), empty = gl.createVertexArray(), dotA = gl.createVertexArray(); let dots = 0;

  const texture = (src, mip = true) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const none = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; return texture(c, false); })();
  const fetchPic = async n => { const r = await fetch(PIC + n); if (!r.ok) throw Error(n); const b = await r.blob(), o = { premultiplyAlpha: 'none' }; if (phone() && n.endsWith('-l.webp')) try { return await createImageBitmap(b, { ...o, resizeHeight: 1500, resizeQuality: 'high' }); } catch { } return createImageBitmap(b, o); };

  /* small copies come first; the sharp one replaces it when its turn is near */
  const pics = {}, ready = []; for (const id of new Set(STOPS.flatMap(s => s.p))) pics[id] = { id, small: null, big: null, map: null, asp: 4 / 3, want: false };
  const small = id => pics[id].load ??= fetchPic(id + '-s.webp').then(b => { pics[id].bmp = b; pics[id].asp = b.width / b.height; pics[id].small = texture(b); api.dirty = true; if (MAPS.has(id)) return fetchPic(id + '-k.webp').then(m => { pics[id].map = texture(m, false); }); });
  const size = () => navigator.connection?.saveData ? '-m.webp' : '-l.webp';
  const sharp = id => { const p = pics[id]; p.want = true; if (p.big || p.busy) return; p.busy = true; fetchPic(id + size()).then(b => ready.push([p, b])).catch(() => { }).finally(() => { p.busy = false; }); };
  const drop = id => { const p = pics[id]; p.want = false; if (p.big) { gl.deleteTexture(p.big); p.big = null; } };

  /* where the cursor has been: a small sheet that slowly heals */
  const TW = 112, TH = 64, trail = new Float32Array(TW * TH), bytes = new Uint8Array(TW * TH), tTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, TW, TH, 0, gl.RED, gl.UNSIGNED_BYTE, bytes); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  let hot = 0, last = null;
  const stamp = (x, y, k) => { const R = Math.max(7, 10 * Math.min(1, api.H / api.W) + 3), rx = R, ry = R * (TH / api.H) / (TW / api.W), cx = x / api.W * TW, cy = y / api.H * TH; for (let j = Math.max(0, cy - ry | 0); j < Math.min(TH, cy + ry + 1); j++) for (let i = Math.max(0, cx - rx | 0); i < Math.min(TW, cx + rx + 1); i++) { const d = ((i + .5 - cx) / rx) ** 2 + ((j + .5 - cy) / ry) ** 2; if (d < 1) trail[j * TW + i] = Math.min(1.25, trail[j * TW + i] + (1 - d) * (1 - d) * k); } hot = 1; };
  const wipe = (x, y) => { if (last) { const d = Math.hypot(x - last[0], y - last[1]), n = Math.min(24, Math.ceil(d / 14)); for (let i = 1; i <= n; i++) stamp(mix(last[0], x, i / n), mix(last[1], y, i / n), .34); } last = [x, y]; };

  const api = {
    W: 1, H: 1, gl, pics, dirty: true, wipe, lift: () => { last = null; }, ready: false, rects: [], form: 0, mark: new Float32Array(16), cur: { x: -999, y: -999, tx: -999, ty: -999, on: 0, to: 0 }, split: .5,
    size(W, H) { api.W = W; api.H = H; const d = Math.min(devicePixelRatio || 1, phone() ? 2 : 1.75) * api.scale; api.px = d; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); api.dirty = true; },
    scale: 1, small,
    /* panel boxes for a stop, in page pixels */
    boxes(s) {
      const { W, H } = api, tall = W < H, gap = s.p.length > 1 ? (tall ? 3 : 4) : 0; if (s.p.length === 1) return [[0, 0, W, H]];
      const cut = s.slide ? [api.split, 1 - api.split] : tall ? s.p.map(() => 1 / s.p.length) : s.cut; let a = 0;
      return cut.map((c, i) => { const L = tall ? H : W, x0 = Math.round(a * L) + (i ? gap / 2 : 0); a += c; const x1 = Math.round(a * L) - (i < cut.length - 1 ? gap / 2 : 0); return tall ? [0, x0, W, x1 - x0] : [x0, 0, x1 - x0, H]; });
    },
    crop(id, box, q, first) {
      const p = pics[id], L = LOOK[id], A = box[2] / box[3], B = p.asp, z = 1 / (1.035 + .035 * q); let w = 1, h = 1; if (A > B) h = B / A; else w = A / B; w *= z; h *= z;
      const fx = A > B ? .5 : mix(L.x[0], L.x[1], q), fy = A > B ? mix(L.y[0], L.y[1], q) : .5; let x = clamp(fx - w / 2, 0, 1 - w), y = clamp(fy - h / 2, 0, 1 - h);
      if (id === 'fog' && A <= B) { x = mix(clamp(.33 - w / 2, 0, 1 - w), clamp(.42 - w / 2, 0, 1 - w), ease(.1, .75, q)); y = mix(-.3, 0, ease(.05, .55, q)); }
      return [x, y, w, h];
    },
  };
  api.stopAt = s => { let i = STOPS.findIndex(k => s < k.from + k.w); return i < 0 ? STOPS.length - 1 : i; };

  fetch(PIC + 'fog.dots').then(r => r.arrayBuffer()).then(b => {
    /* five bytes per dot: x, y, size */
    const v = new DataView(b), n = b.byteLength / 5, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = v.getUint16(i * 5, true) / 65535; a[i * 3 + 1] = v.getUint16(i * 5 + 2, true) / 65535; a[i * 3 + 2] = v.getUint8(i * 5 + 4) / 255; }
    gl.bindVertexArray(dotA); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); finish(dotP); const p = gl.getAttribLocation(dotP, 'aP'), s = gl.getAttribLocation(dotP, 'aS'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(s); gl.vertexAttribPointer(s, 1, gl.FLOAT, false, 12, 8); gl.bindVertexArray(null); dots = n; api.dotsIn = true; api.dirty = true;
  }).catch(() => { });

  function panel(id, box, q, o) {
    const p = pics[id], L = LOOK[id], P = finish(progs[o.fill ? '' : L.fx || '']), u = P.u, { W, H } = api; gl.useProgram(P);
    gl.uniform4f(u.uRect, ...box); gl.uniform2f(u.uRes, W, H); gl.uniform4f(u.uCrop, ...(o.fill ? [0, 0, 1, 1] : o.crop || api.crop(id, box, q))); gl.uniform1f(u.uFill, o.fill ? 1 : 0);
    gl.uniform1f(u.uT, o.t); gl.uniform1f(u.uP, o.p); gl.uniform1f(u.uNight, o.night); gl.uniform1f(u.uDim, o.dim); gl.uniform1f(u.uShow, o.show ?? 1); gl.uniform1f(u.uScrim, o.scrim); gl.uniform1f(u.uAsp, p.asp);
    gl.uniform1f(u.uSway, still ? 0 : L.sway || 0); gl.uniform1f(u.uRate, still ? 0 : L.rate || 0); gl.uniform2f(u.uFlow, ...(L.flow || [0, 0])); gl.uniform2f(u.uSun, ...(L.sun || [0, 0]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.big || p.small || none); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.map || none); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tTex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  let shown = -1;
  api.draw = (s, t, dt) => {
    /* one sharp picture is handed to the graphics card per frame, so nothing stutters */
    if (ready.length) { const [p, b] = ready.shift(); if (p.want && !p.big) { p.big = texture(b); } b.close?.(); api.dirty = true; }
    const i = api.stopAt(s), S = STOPS[i];
    if (i !== shown) { shown = i; const keep = new Set([i - 1, i, i + 1, i + 2].flatMap(k => STOPS[k]?.p || [])); for (const id in pics) if (keep.has(id)) { small(id); sharp(id); } else drop(id); }
    const heal = S.p[0] === 'rain' ? .12 : .34; if (hot > 0) { hot = 0; const k = Math.exp(-dt * heal), sub = dt * heal * .08; for (let j = 0; j < trail.length; j++) { const v = trail[j] = Math.max(0, trail[j] * k - sub); bytes[j] = Math.min(255, v * 255); if (v > .003) hot = 1; } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, TH, gl.RED, gl.UNSIGNED_BYTE, bytes); }
    const c = api.cur; c.x += (c.tx - c.x) * Math.min(1, dt * 14); c.y += (c.ty - c.y) * Math.min(1, dt * 14); c.on += (c.to - c.on) * Math.min(1, dt * 6);
    const wantSplit = .5 + (S.slide && c.to ? ((api.W < api.H ? c.ty / api.H : c.tx / api.W) - .5) * -.62 : 0); api.split += (clamp(wantSplit, .22, .78) - api.split) * Math.min(1, dt * 5);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.bindVertexArray(empty); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const q = clamp((s - S.from) / S.w), left = S.from + S.w - s, go = i < STOPS.length - 1 ? clamp(1 - left / HAND) : 0, dim = i === STOPS.length - 1 ? 1 - ease(S.w - .4, S.w - .02, s - S.from) : 1;
    const hero = i === 0 ? s : 9, paper = i === 0 && hero < 1.3; gl.clearColor(...(paper ? [.898, .902, .888] : [.028, .03, .026]), 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const scrim = S.ink === 'dark' ? 0 : 1; api.rects = api.boxes(S);
    const look = (S, boxes, q, o) => { if (S.p.length > 1) panel(S.p[0], [0, 0, api.W, api.H], 0, { ...o, fill: true }); S.p.forEach((id, k) => panel(id, boxes[k], q, o)); };
    if (paper) { const crop = api.crop('fog', [0, 0, api.W, api.H], q), a = ease(.3, 1.05, hero); if (a > 0) panel('fog', [0, 0, api.W, api.H], q, { t, p: a * 1.02, night: 1, dim: 1, scrim: 0, crop });
      if (dots && hero < 1.2) { gl.bindVertexArray(dotA); const P = finish(dotP), u = P.u; gl.useProgram(P); gl.uniform4f(u.uCrop, ...crop); gl.uniform2f(u.uRes, api.W, api.H); gl.uniform2f(u.uCur, c.x, c.y); gl.uniform1f(u.uPush, c.on * (1 - ease(.5, .9, hero))); gl.uniform1f(u.uT, t); gl.uniform1f(u.uForm, api.form); gl.uniform1f(u.uGone, ease(.42, 1.18, hero)); gl.uniform1f(u.uPx, api.px); gl.uniform1f(u.uUnit, Math.max(.6, api.W / crop[2] / 1280)); gl.uniform4fv(u['uMark[0]'] || u.uMark, api.mark); gl.drawArrays(gl.POINTS, 0, dots); gl.bindVertexArray(empty); }
    } else look(S, api.rects, q, { t, p: 1, night: 0, dim, scrim });
    if (go > 0) { const N = STOPS[i + 1]; look(N, api.boxes(N), 0, { t, p: go * 1.0, night: N.at > 1240 ? 1 : 0, dim: 1, scrim: 1 }); }
    api.dirty = false; api.i = i; api.q = q; api.go = go; api.hot = hot > 0;
  };
  return api;
}
