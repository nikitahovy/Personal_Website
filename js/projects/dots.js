/* One cloud of dots that is, in turn: snow on a summit, the project itself, the layers it is made of, and the screen you play on. */
import * as T from 'three';
import { FOG, fogU, LITE, mix, ease } from './land.js';
import { sculpt, PLATE } from './sculpt.js';

const LIGHT = 'normalize(vec3(-.55,.62,.62))';
export function buildDots() {
  const g = new T.Group(), M = Array.from({ length: 4 }, () => new T.Matrix4());
  const U = { uRise: { value: 0 }, uSplit: { value: 0 }, uFlat: { value: 0 }, uT: { value: 0 }, uPx: { value: 1 }, uAsp: { value: 1 }, uCur: { value: new T.Vector3(9, 9, 0) }, uModel: { value: new T.Matrix4() }, uPlate: { value: M }, uTop: { value: new T.Vector3() }, uC: { value: new T.Vector3() }, uX: { value: new T.Vector3() }, uY: { value: new T.Vector3() }, uAcc: { value: new T.Color() }, uSize: { value: LITE ? .125 : .098 }, ...fogU };
  const pts = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec3 aM,aN; attribute vec4 aT,aL; attribute float aK; uniform float uRise,uSplit,uFlat,uT,uPx,uAsp,uSize; uniform vec3 uCur,uTop,uC,uX,uY; uniform mat4 uModel,uPlate[4]; varying float vA,vI,vD; varying float vL;
      float e(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
      void main(){
        float k=e(uRise*1.75-aT.w*.6-aT.z*.15), s=e(uSplit*1.3-aT.z*.3), f=e(uFlat*1.25-aT.z*.25);
        /* off the mountain: a rising swirl that tightens into the shape */
        vec3 a=position, b=(uModel*vec4(aM,1.)).xyz, p=mix(a,b,k); float arc=sin(k*3.14159); vec3 d=p-uTop; float w=arc*(1.1+aT.z*1.5), c=cos(w), n=sin(w); d.xz=mat2(c,n,-n,c)*d.xz*(1.+arc*(.2+aT.z*.75)); d.y+=arc*(aT.z-.3)*2.2; p=uTop+d;
        vec3 N=normalize(mat3(uModel)*aN+1e-6), V=normalize(cameraPosition-b); float flat_=step(dot(aN,aN),.01), face=mix(smoothstep(-.02,.30,dot(N,V)),1.,flat_), lit=mix(.13+1.02*max(dot(N,${LIGHT}),0.)+.10*max(N.y,0.),.95,flat_);
        float tone=aT.x*lit*mix(1.,face,smoothstep(.55,.95,k)), tint=aT.y;
        int l=int(aL.z+.5); mat4 P=l==0?uPlate[0]:l==1?uPlate[1]:l==2?uPlate[2]:uPlate[3]; vec3 q=(P*vec4(aL.x*${PLATE[0].toFixed(2)},.085,aL.y*${PLATE[1].toFixed(2)},1.)).xyz;
        float bow=sin(s*3.14159); p=mix(p,q,s)+vec3(aT.z-.5,sin(aT.z*40.)*.5,cos(aT.z*70.)*.5)*bow*1.3; float pt=.10+aK*1.0; tone=mix(tone,pt,s); tint=mix(tint,aL.w,s);
        p=mix(p,uC+uX*aL.x-uY*aL.y,f); tone=mix(tone,.75,f); tint=mix(tint,0.,f);
        p+=vec3(sin(uT*1.1+aT.z*50.),cos(uT*.9+aT.z*80.),sin(uT*.7+aT.z*31.))*.018*(1.-s);
        vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; gl_Position=projectionMatrix*v;
        /* dots step aside for the cursor */
        vec2 o=(gl_Position.xy/gl_Position.w-uCur.xy)*vec2(uAsp,1.); float near=exp(-dot(o,o)*26.)*uCur.z*(1.-f)*k; gl_Position.xy+=normalize(o+1e-4)*near*(.05+.10*aT.z)*vec2(1./uAsp,1.)*gl_Position.w;
        float seen=smoothstep(0.,.07,uRise); float z=mix(.55,1.,k)*sqrt(max(tone,0.)); gl_PointSize=clamp(uSize*z*uPx/vD,0.,64.)*step(.05,tone); vA=seen*(1.-smoothstep(.82,1.,uFlat)); vI=tint; vL=mix(1.,.72+.28*min(tone,1.),k);
      }`,
    fragmentShader: `uniform vec3 uAcc; varying float vA,vI,vD,vL; ${FOG} void main(){ vec2 q=gl_PointCoord-.5; float d=length(q), w=max(fwidth(d),.001); float a=1.-smoothstep(.5-w*1.2,.5,d); if(a*vA<.01) discard; gl_FragColor=vec4(mix(vec3(.945,.955,.875),uAcc,vI)*vL,a*vA); }` }));
  pts.frustumCulled = false; pts.renderOrder = 5; g.add(pts);

  /* a dark body behind the dots, so you never see the far side through the near one; it fills in grain by grain */
  const body = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uOn: { value: 0 }, uEdge: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec2 vU; void main(){ vU=uv; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vN; varying vec2 vU; uniform float uOn,uEdge; void main(){ vec2 p=fract(floor(gl_FragCoord.xy)*vec2(.1031,.1030)); float h=dot(p,p.yx+33.33); p+=h; if(fract((p.x+p.y)*p.x)>=uOn) discard; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=max(dot(n,${LIGHT}),0.); vec3 c=mix(vec3(.022,.085,.032),vec3(.075,.215,.095),l);
      if(uEdge>.5&&abs(n.y)>.1){ vec2 d=min(vU,1.-vU)*vec2(${PLATE[0].toFixed(2)},${PLATE[1].toFixed(2)}); } gl_FragColor=vec4(c,1.); }` });
  const solid = new T.Mesh(new T.BufferGeometry(), body); solid.frustumCulled = false; g.add(solid);
  const slab = body.clone(), slabs = M.map(() => { const s = new T.Mesh(new T.BoxGeometry(PLATE[0] + .34, .13, PLATE[1] + .34), slab), e = new T.LineSegments(new T.EdgesGeometry(s.geometry), new T.LineBasicMaterial({ color: '#dfe6c8', transparent: true, opacity: 0 })); s.add(e); s.matrixAutoUpdate = false; s.edge = e.material; g.add(s); return s; });

  let cur = null; const tilt = new T.Matrix4(), lift = new T.Matrix4(), rot = new T.Matrix4(), at = new T.Vector3(), mid = new T.Vector3();
  return { g, U, pts, get peak() { return cur; }, slabs,
    show(p) { if (p === cur) return; cur = p; const s = sculpt(p); pts.geometry = s.g; solid.geometry = s.solid; U.uAcc.value.set(p.c).convertLinearToSRGB(); },
    /* v: rise, split, flat (0 to 1); yaw: how the shape is turned */
    pose(v, t, yaw, tall) {
      if (!cur) return; U.uRise.value = v.rise; U.uSplit.value = v.split; U.uFlat.value = v.flat; U.uT.value = t;
      at.set(cur.x, cur.top + .9, cur.z); U.uTop.value.set(cur.x, cur.top + 3.5, cur.z); rot.makeRotationY(yaw).setPosition(at); U.uModel.value.copy(rot);
      solid.matrixAutoUpdate = false; solid.matrix.copy(rot); body.uniforms.uOn.value = ease(.72, .98, v.rise) * (1 - ease(.02, .3, v.split)); solid.visible = body.uniforms.uOn.value > .01;
      const L = cur.layers.length, gap = (tall ? [0, 0, 3.0, 2.35, 1.95] : [0, 0, 3.0, 2.45, 1.92])[L]; mid.set(cur.x, cur.top + 4.4, cur.z); tilt.makeRotationFromEuler(new T.Euler(.40, -.62, 0, 'XYZ')).setPosition(mid);
      const on = ease(.55, .95, v.split) * (1 - ease(.0, .35, v.flat)); slab.uniforms.uOn.value = on;
      M.forEach((m, i) => { lift.makeTranslation(0, ((L - 1) / 2 - i) * gap * mix(.55, 1, ease(.3, 1, v.split)) * (1 - .6 * ease(0, .8, v.flat)), 0); m.multiplyMatrices(tilt, lift); const s = slabs[i]; s.visible = i < L && on > .01; s.matrix.copy(m); s.edge.opacity = on * .8; s.edge.needsUpdate = false; });
    },
    edgeOf(i, out) { return out.set(PLATE[0] / 2 + .17, 0, -PLATE[1] / 2 + 1.2).applyMatrix4(M[i]); },
  };
}
