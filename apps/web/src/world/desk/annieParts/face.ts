/**
 * Nét mặt vẽ bằng công thức ngay trên tấm mặt: phóng to bao nhiêu cũng nét, và biến đổi mượt giữa các cảm xúc.
 * Mọi số đo theo radian quanh tâm đầu.
 */
import * as THREE from "three";
import { EYE } from "./headShape";

export interface Expression {
  /** 0 nhắm, 1 mở thường, >1 mở to. */
  open: number;
  /** 0 = nhắm hiền (cong xuống), 1 = cười tít (cong lên). */
  joy: number;
  /** Má đẩy mí dưới lên khi cười. */
  cheek: number;
  pupil: number;
  lookX: number;
  lookY: number;
  browL: number;
  browR: number;
  /** > 0: đuôi mày hạ xuống (hiền, lo); < 0: chụm lại. */
  browTilt: number;
  mouthX: number;
  mouthW: number;
  mouthOpen: number;
  /** Khoé miệng nhếch lên. */
  smile: number;
  /** 0 miệng cười chữ D, 1 miệng tròn chữ O. */
  round: number;
  teeth: number;
  blush: number;
}

export const NEUTRAL: Expression = {
  open: 1, joy: 0, cheek: 0.12, pupil: 1, lookX: 0, lookY: 0, browL: 0, browR: 0, browTilt: 0.12,
  mouthX: 0, mouthW: 0.135, mouthOpen: 0, smile: 0.06, round: 0, teeth: 0, blush: 0.75,
};

const FRAGMENT = `
varying vec2 vFace;
uniform vec4 uEye;   // mở, vui, má, đồng tử
uniform vec4 uGaze;  // nhìn x, y, má hồng, răng
uniform vec3 uBrow;  // trái, phải, nghiêng
uniform vec3 uMouth; // x, rộng, mở
uniform vec2 uLips;  // nhếch, tròn
vec4 fc; float glossy, pix; vec3 glow;
// d tính bằng radian; pix = cỡ một điểm ảnh, nên mép luôn mượt đúng một điểm ảnh
float edge(float d){ return 1.-smoothstep(-.8,.8,d/pix); }
void over(vec3 c,float a){ fc.rgb=mix(fc.rgb,c,a/max(a+fc.a*(1.-a),1e-4)); fc.a=a+fc.a*(1.-a); }
// nét cong có đầu thon: khoảng cách tới đoạn (a → b)
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(ra,rb,t); }

void eye(vec2 f,float s){
  vec2 q=f-vec2(s*${EYE.x},${EYE.y})-uGaze.xy*vec2(.05,.045);
  q.x*=s; // +x = phía ngoài
  float o=clamp(uEye.x,0.,1.3);
  vec2 R=vec2(.17,.226)*mix(1.,o,.35*step(1.,o));
  float t=q.x/R.x, bend=1.-t*t;
  float shut=mix(-.42,.62,uEye.y)*bend*R.y+mix(-.05,-.16,uEye.y)*R.y; // đường mi khi nhắm
  float k=min(o,1.);
  float lift=uEye.z*.42*R.y*max(bend,0.);
  float y=(q.y-shut*(1.-k))/(max(k,.02)*R.y);
  // má đẩy mí dưới: nén nửa dưới của mắt
  float low=1.-uEye.z*.55*max(0.,1.-.5*t*t);
  float ye=y<0.?y/low:y;
  float e=length(vec2(t,ye));
  float vis=smoothstep(.05,.14,k);
  float px=max(fwidth(e),1e-4);
  float ball=(1.-smoothstep(1.-.75*px,1.+.75*px,e))*vis;
  // lòng mắt: nâu ấm sáng dần xuống dưới, đồng tử sâu, viền sẫm
  // lòng mắt đứng yên, chỉ có mí khép lại che dần: nén cả lòng mắt thì thành ánh nhìn lườm
  vec2 c=vec2(t,q.y/R.y);
  vec2 g=uGaze.xy*vec2(s,1.)*.16;
  vec3 iris=mix(vec3(.030,.011,.008),vec3(.33,.105,.028),smoothstep(.30,-.95,c.y+.12*t*t));
  float bowl=length((c-vec2(0.,-.42)-g)/vec2(.62,.40));
  iris=mix(iris,vec3(.62,.25,.065),.75*(1.-smoothstep(.25,1.05,bowl))*smoothstep(.1,-.5,c.y));
  float pu=length((c-g-vec2(0.,.04))/(vec2(.50,.52)*uEye.w));
  iris=mix(iris,vec3(.010,.004,.005),.94*(1.-smoothstep(.78,1.08,pu)));
  iris=mix(iris,vec3(.012,.004,.004),smoothstep(.80,.99,e));
  over(iris,ball); glossy=max(glossy,ball);
  // hai đốm sáng tròn, cùng phía ở cả hai mắt (nắng từ bên trái)
  vec2 h=vec2(t*s,c.y)+uGaze.xy*vec2(-.06,-.05);
  float aspect=R.y/R.x;
  float h1=length((h-vec2(-.30,.37))*vec2(1.,aspect))-.31;
  float h2=length((h-vec2(.34,-.40))*vec2(1.,aspect))-.135;
  float shine=max(edge(h1*R.x),edge(h2*R.x)*.92)*ball*smoothstep(.35,.7,k);
  over(vec3(1.),shine); glow+=vec3(.55)*shine;
  // mi trên: dày ở giữa, thon hai đầu; đuôi mi hất nhẹ khi mở, rũ theo mí khi khép
  float perk=smoothstep(.35,1.,k);
  vec3 ink=vec3(.022,.008,.007);
  float up=smoothstep(-.40,.60,ye);
  float th=.155*up*(1.+.25*t*perk);
  float lash=smoothstep(1.-.03-px,1.-.03+px,e)*(1.-smoothstep(1.+th-px,1.+th+px,e))*smoothstep(.0,.12,up)*smoothstep(.18,.4,k);
  over(ink,lash); glossy=max(glossy,lash);
  vec2 tip=vec2(R.x*.90,shut*(1.-k)+R.y*k*.50);
  float fl=min(seg(q,tip,tip+vec2(.052,mix(-.022,.040,perk)),.02,.005),seg(q,tip+vec2(-.022,.040)*perk,tip+mix(vec2(.040,-.004),vec2(.030,.090),perk),.019,.005));
  over(ink,edge(fl)*smoothstep(.2,.5,k));
  // mắt nhắm / cười tít: một nét cong đầu tròn
  float tc=clamp(t,-1.,1.), bc=1.-tc*tc;
  float cy=mix(-.42,.62,uEye.y)*bc*R.y+mix(-.05,-.16,uEye.y)*R.y;
  float sl=mix(.42,.62,uEye.y)*2.*tc*R.y/R.x;
  float line=length(vec2(max(abs(q.x)-R.x,0.),(q.y-cy)/sqrt(1.+sl*sl)))-.024*(1.-.25*tc*tc);
  over(ink,edge(line)*(1.-smoothstep(.12,.34,k)));
  // chân mày
  float bh=s<0.?uBrow.x:uBrow.y;
  vec2 b=f-vec2(s*(${EYE.x}+.005),.292+bh); b.x*=s;
  float u=clamp(b.x/.105,-1.,1.);
  float by=-uBrow.z*.10*u+.026*(1.-u*u);
  float bd=length(vec2(b.x-u*.105,b.y-by))-.0215*(1.-.42*u*u*step(0.,u)-.12*u*u);
  over(vec3(.115,.042,.020),edge(bd));
}

void mouth(vec2 f){
  vec2 q=f-vec2(uMouth.x,-.445);
  if(abs(q.x)>.26||abs(q.y)>.36) return;
  float w=uMouth.y, op=uMouth.z;
  float tt=clamp(q.x/w,-1.,1.), s2=1.-tt*tt;
  float rs=sqrt(max(s2,0.));
  float base=uLips.x*(tt*tt-.35);
  float arch=mix(s2,rs,.72+.28*uLips.y);
  float top=base+op*mix(.10,1.,uLips.y)*arch*.5;
  float bot=base-op*mix(1.,.5,uLips.y)*arch;
  // khoảng cách thật tới viền miệng, đo trên đường gấp khúc dày ở hai khoé
  float d=1e3; vec2 pt,pb;
  for(int i=0;i<=12;i++){
    float t=-cos(float(i)*.261799), e2=1.-t*t, ar=mix(e2,sqrt(max(e2,0.)),.72+.28*uLips.y), ba=uLips.x*(t*t-.35);
    vec2 nt=vec2(t*w,ba+op*mix(.05,.5,uLips.y)*ar), nb=vec2(t*w,ba-op*mix(1.,.5,uLips.y)*ar);
    if(i>0) d=min(d,min(seg(q,pt,nt,0.,0.),seg(q,pb,nb,0.,0.)));
    pt=nt; pb=nb;
  }
  if(abs(q.x)<w&&q.y<top&&q.y>bot) d=-d;
  float lw=.0185;
  vec3 lip=vec3(.20,.022,.022);
  over(lip,edge(d-lw));
  float inside=edge(d+.004)*smoothstep(.02,.06,op);
  over(mix(vec3(.30,.018,.028),vec3(.10,.006,.012),smoothstep(bot,top,q.y)),inside);
  // lưỡi hồng nằm dưới, có gờ sáng
  float th=op*mix(.52,.34,uLips.y);
  vec2 tq=(q-vec2(0.,base-op*mix(1.,.5,uLips.y)+th*.28))/vec2(w*.66,max(th*.8,.001));
  float tl=length(tq)-1.;
  over(mix(vec3(.80,.16,.15),vec3(.94,.30,.26),smoothstep(-.6,.7,tq.y)),edge(tl*max(th*.8,.01))*inside*smoothstep(.05,.1,op));
  float tooth=edge(top-.05*uGaze.w-q.y+.012*tt*tt)*inside*smoothstep(.06,.13,op)*smoothstep(.25,.5,uGaze.w);
  over(vec3(.97,.93,.88),tooth); glow+=vec3(.22,.2,.18)*tooth;
  glossy=max(glossy,inside*.6);
}`;

export interface FaceMaterial {
  material: THREE.MeshStandardMaterial;
  set(e: Expression): void;
}

export function faceMaterial(): FaceMaterial {
  const U = {
    uEye: { value: new THREE.Vector4() },
    uGaze: { value: new THREE.Vector4() },
    uBrow: { value: new THREE.Vector3() },
    uMouth: { value: new THREE.Vector3() },
    uLips: { value: new THREE.Vector2() },
  };
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.56, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace=uv;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT}`)
      .replace("#include <color_fragment>", `
pix=max(length(fwidth(vFace))*.72,1e-5);
fc=vec4(.96,.20,.13,0.); glossy=0.; glow=vec3(0.);
{ vec2 b=vec2((abs(vFace.x)-.645)/.205,(vFace.y+.335)/.135); fc.a=uGaze.z*.52*exp(-pow(dot(b,b),1.35)); }
eye(vFace,-1.); eye(vFace,1.); mouth(vFace);
diffuseColor=fc;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.56,.22,glossy);")
      // mắt đã có đốm sáng vẽ tay: ghìm phản chiếu để không loá xám trên mi
      .replace("#include <opaque_fragment>", "outgoingLight -= totalSpecular*glossy;\n#include <opaque_fragment>")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += glow;");
  };
  m.customProgramCacheKey = () => "annie-face";
  return {
    material: m,
    set(e) {
      U.uEye.value.set(e.open, e.joy, e.cheek, e.pupil);
      U.uGaze.value.set(e.lookX, e.lookY, e.blush, e.teeth);
      U.uBrow.value.set(e.browL, e.browR, e.browTilt);
      U.uMouth.value.set(e.mouthX, e.mouthW, e.mouthOpen);
      U.uLips.value.set(e.smile, e.round);
    },
  };
}
