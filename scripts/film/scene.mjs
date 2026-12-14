import * as T from './three.module.js';
import {scenery} from './garden.js';

const {sin,cos,PI,exp}=Math;
const sunset=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
sunset.setSize(1000,700);
const camera=new T.OrthographicCamera(-500/150,500/150,350/150,-350/150,.1,40);
camera.position.set(0,1.75,12);
const scene=new T.Scene();
const canvas=document.createElement('canvas');
canvas.width=1920;canvas.height=900;
const ctx=canvas.getContext('2d',{alpha:false});
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  parent.add(g);g.position.set(x,y,z);
  return g;
}
// A plush surface with a warm fuzzy rim, sky fill, local occlusion and two
// soft portrait lights. Cheek tint follows the surface as the head turns.
const velvet=new Map();
function fabric(color,face=false) {
  const key=color+face;
  if (!velvet.has(key)) velvet.set(key,new T.ShaderMaterial({
    uniforms:{base:{value:new T.Color(color)},face:{value:face}},
    vertexShader:`
      varying vec3 n,v;
      void main(){
        n=normalMatrix*normal;
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n,v;
      uniform vec3 base;
      uniform bool face;
      void main(){
        vec3 N=normalize(n), p=v;
        float key=max(0.,dot(N,normalize(vec3(-.56,.85,.6)))*.7+.3);
        float fill=max(0.,dot(N,normalize(vec3(.72,.3,.4))));
        float etch=pow(1.-clamp(N.z,0.,1.),2.7);
        vec3 albedo=base;
        if(face && p.z>0.){
          vec2 d=(vec2(abs(p.x),p.y)-vec2(.54,-.22))*vec2(5.,8.);
          float blush=exp(-dot(d,d)*.7);
          albedo=mix(base,vec3(.99,.165,.15),blush*.65);
        }
        vec3 lit=albedo*(vec3(.42,.25,.4)+key*vec3(.87,.76,.57)+fill*vec3(.29,.23,.29));
        lit+=vec3(.025,.013,.046)*fill;
        lit+=pow(max(0.,N.y*.82-N.x*.53),4.)*vec3(.26,.094,.052);
        lit+=vec3(1.,.44,.18)*etch*(.36+.63*max(0.,N.y));
        lit+=vec3(.42,.1,.06)*pow(max(N.x,0.),4.);
        float grain=fract(sin(dot(v.xy,vec2(456.34,718.65)))*4325.75);
        lit*=.96+.08*grain;
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }`
  }));
  return velvet.get(key);
}
const sphere=new T.SphereGeometry(1,48,36);
const small=new T.SphereGeometry(1,22,18);
function mesh(parent,geo,material,x,y,z) {
  const m=new T.Mesh(geo,typeof material==='string'?fabric(material):material);
  parent.add(m);m.position.set(x,y,z);
  return m;
}
function oval(parent,col,x,y,z,a,b=a,d=b) {
  const m=mesh(parent,a>.31||b>.38?sphere:small,col,x,y,z);
  m.scale.set(a,b,d);
  return m;
}
function line(parent,col,points,r) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return mesh(parent,new T.TubeGeometry(curve,14,r,8,false),col,0,0,0);
}
function shape(parent,col,path,x,y,z,depth,bevel) {
  const s=new T.ExtrudeGeometry(path,{depth,bevelSegments:6,bevelThickness:bevel,bevelSize:bevel,curveSegments:24});
  return mesh(parent,s,col,x,y,z);
}
function valentine(parent,x,y,z,r,color) {
  const s=new T.Shape();
  s.moveTo(0,-.92);
  s.bezierCurveTo(-.42,-.53,-1,-.1,-1,.32);
  s.bezierCurveTo(-1,.96,-.37,1.12,0,.59);
  s.bezierCurveTo(.37,1.12,1,.96,1,.32);
  s.bezierCurveTo(1,-.1,.42,-.53,0,-.92);
  const m=shape(parent,color,s,x,y,z-.12*r,.17,.13);
  m.scale.setScalar(r);
  return m;
}
const white='#ffe7cb',brown='#382033',gold='#efa532',rose='#d51f4c',ink='#31314c';
const glint=new T.MeshBasicMaterial({color:'#fffde4'});
const eyeMat=new T.MeshBasicMaterial({color:'#1a0f21'});
function ears(root,side,coat){
  const outer=new T.Shape();
  outer.moveTo(-.4,0);
  outer.quadraticCurveTo(-.28,.42,.18,.7);
  outer.bezierCurveTo(.29,.79,.39,.75,.41,.62);
  outer.quadraticCurveTo(.5,.15,.37,-.13);
  outer.quadraticCurveTo(.2,-.31,-.4,0);
  const ear=group(root,side*.52,.45,-.12);
  ear.scale.x=side;
  shape(ear,coat,outer,0,0,0,.2,.085);
  shape(ear,coat===white?'#f48683':'#b95668',outer,.065,.062,.26,.04,.049).scale.setScalar(.70);
  for (let i=0;i<3;i++) oval(ear,coat,.22+i*.04,.16,.31,.06,.16-i*.027,.065).rotation.z=-.38-i*.25;
  return ear;
}
function makeEye(head,side) {
  const at=group(head,.368*side,-.036,.742);
  at.rotation.y=side*.29;
  const eye=group(at),closed=group(at);
  oval(eye,eyeMat,0,0,0,.105,.137,.063);
  oval(eye,'#603339',0,-.078,.047,.062,.038,.014);
  oval(eye,glint,-.033,.054,.056,.035,.037,.014);
  oval(eye,glint,.047,-.029,.059,.013);
  line(closed,eyeMat,[[-.11,-.015,0],[0,.044,.022],[.11,-.015,0]],.016);
  return (blink,smile)=>{
    closed.visible=smile;
    eye.visible=!smile;
    eye.scale.y=1-blink*.96;
  };
}
function kitten(side) {
  const light=side===1, coat=light?white:ink, scarf=light?'#df4d71':'#aa1438';
  const root=group(scene);
  const body=group(root);
  const tail=group(root,side*.32,.26,-.33);
  const joints=[];
  let joint=tail;
  for(let i=0;i<16;i++) {
    joint=group(joint,side*.098,0,0);
    joints.push(joint);
    oval(joint,i>11&&light?'#f6c195':coat,0,0,0,.161,.136,.135);
  }
  oval(body,coat,0,.66,0,.667,.765,.53);
  oval(body,light?'#fff5d8':'#59516c',0,.55,.26,.468,.481,.34);
  const arms=[];
  for (const d of [-1,1]) {
    const leg=group(root,d*.388,.17,.402);
    leg.rotation.z=d*.24;
    oval(leg,coat,0,0,0,.236,.215,.24);
    const pad=light?'#e78d87':'#af5f79';
    oval(leg,pad,0,-.039,.222,.098,.072,.025);
    for(let k=-1;k<=1;k++)oval(leg,pad,k*.077,.071-.02*k*k,.217,.027,.031,.015);

    const arm=group(body,d*.434,.894,.26);
    const sleeve=oval(arm,coat,0,0,0,.163,.32,.163);
    const paw=oval(arm,coat,0,0,0,.166,.154,.148);
    arms.push({arm,sleeve,paw});
  }
  // Ribbed scarf, with a hanging end, contrast seam and a little bell.
  const collar=group(body,0,1.035,0);
  collar.rotation.z=-.06*side;
  if(!light) {
    const end=group(collar,-.432,-.085,.416);
    end.rotation.z=-.45;
    oval(end,scarf,0,-.224,0,.145,.343,.083);
    for(let k=0;k<5;k++)oval(end,'#ec5264',.052*(k-2),-.55+.019*(k-2)**2,0,.025,.069,.025);
    for(let k=0;k<2;k++)line(end,'#f9756e',[[-.103,-.424-.05*k,.025],[0,-.413-.05*k,.07],[.103,-.4-.05*k,.026]],.012);
  }
  oval(collar,scarf,0,0,0,.723,.16,.602);
  oval(collar,light?'#f96379':'#ce2146',0,.115,0,.733,.169,.608);
  oval(collar,gold,.008,-.063,.619,.099);
  oval(collar,brown,.008,-.09,.714,.016);
  const head=group(body,0,1.883,.058);
  const earL=ears(head,-1,coat),earR=ears(head,1,coat);
  oval(head,fabric(coat,true),0,0,0,1,.864,.814);
  const eyes=[makeEye(head,-1),makeEye(head,1)];
  const mouth=light?'#542137':'#edaf9a';
  for(const d of [-1,1]){
    line(head,mouth,[[0,-.157,.809],[d*.05,-.203,.80],[d*.111,-.17,.799]],.012);
    for(let k=0;k<3;k++) {
      const y=-.158-k*.081;
      line(head,light?'#864659':'#ffd7bd',[[d*.674,y,.587],[d*.864,y-.025*k,.5],[d*1.075,y+.026-k*.06,.417]],.006);
    }
  }
  oval(head,'#f9847a',0,-.138,.818,.056,.037,.029);
  oval(head,glint,-.016,-.126,.846,.011);
  if(light){
    // A coral blossom worn above the ear.
    const bloom=group(head,.642,.5,.535);
    bloom.rotation.set(-.36,.52,.28);
    for(let k=0;k<2;k++)oval(bloom,'#579582',.141+k*.091,.17-k*.10,-.084,.068,.172,.048).rotation.z=-.47-k*.65;
    for(let k=0;k<6;k++) {
      const a=k*PI/3;
      oval(bloom,'#fd506d',sin(a)*.14,cos(a)*.14,0,.093,.139,.078).rotation.z=-a;
    }
    oval(bloom,gold,0,0,.062,.092);
    for(let k=0;k<5;k++)oval(bloom,'#ffe799',.056*sin(k*1.26),.056*cos(k*1.26),.139,.014);
  } else {
    for(let k=0;k<3;k++){
      const tuft=oval(head,coat,(k-1)*.102,.812,.11,.101,.171-.025*k,.13);
      tuft.rotation.z=.65-k*.38;
    }
  }
  return (t,u,give,receive,snuggle,lookUp,lookDown)=>{
    const breath=sin(9*u+side);
    const happy=windowed(t,9.5+side*.2,10.1+side*.2,11.1,11.45)+windowed(t,18.7,19.1,24.9,25.4);
    root.position.x=side*(1.13-.14*snuggle-.047*give);
    body.scale.y=1+breath*.009;
    head.position.y=1.883-.069*lookDown+.043*lookUp+.018*sin(u*6+side);
    head.position.x=-side*(.05*snuggle+.02*give);
    head.rotation.order='YXZ';
    head.rotation.y=-side*(.35+.164*give-.21*snuggle-.215*lookUp+.052*sin(u*3+side));
    head.rotation.x=.043+.24*lookDown-.245*lookUp+.036*sin(u*6+side);
    head.rotation.z=side*(.049+.14*snuggle+.085*give+.023*breath)+.052*cos(u*4+side);
    earL.rotation.z=.037*sin(9*u)+.17*exp(-(((t-9-side)*6)**2));
    earR.rotation.z=.047*sin(7*u)+.16*exp(-(((t-16-side)*5)**2));
    const blink=[2,6.7,12,15.4,26.7,31.4,34.4].reduce((a,b)=>a+exp(-(((t-b-side*.317)*13)**2)),0);
    eyes.forEach(eye=>eye(blink,happy>.5));
    const reach=light?receive:give;
    arms.forEach(({arm,sleeve,paw},k)=>{
      const d=k*2-1, inside=d!==side;
      // The inside paw follows the near edge of the moving letter. Blend
      // along the handoff so there is always a paw under the paper.
      const x=letter.position.x-root.position.x+side*.389;
      const grip=inside?1-ease(Math.abs(x),.74,1.056):0;
      const at=new T.Vector3(d*(.31+.077*snuggle),.55+reach*.184+.015*breath,.621);
      at.lerp(new T.Vector3(x,letter.position.y-.08,1.037),grip);
      paw.position.copy(at).sub(arm.position);
      sleeve.position.copy(paw.position).multiplyScalar(.5);
      sleeve.scale.y=paw.position.length()*.54+.056;
      sleeve.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),at.sub(arm.position).normalize());
    });
    joints.forEach((j,k)=>j.rotation.z=side*((k===0?-.22:k<7?.048:k<13?.26:.129)+.059*sin(4*u-k*.32+side)));
  };
}
const left=kitten(-1),right=kitten(1);
const letter=group(scene);
const paper=new T.Shape();
paper.moveTo(-.42,-.26);paper.lineTo(.42,-.26);paper.lineTo(.42,.26);paper.lineTo(-.42,.26);paper.closePath();
shape(letter,'#ffdda0',paper,0,0,0,.035,.025);
const fold=new T.Shape();
fold.moveTo(-.43,.26);fold.lineTo(0,-.056);fold.lineTo(.43,.26);fold.closePath();
shape(letter,'#fff0c3',fold,0,0,.067,.012,.016);
for(const side of [-1,1]) line(letter,'#d98d68',[[.43*side,-.244,.061],[.19*side,-.051,.061],[.09*side,.015,.061]],.008);
valentine(letter,0,-.01,.129,.101,rose);
const hearts=[-1,0,1].map(k=>valentine(scene,0,0,0,1,k?'#ff6082':'#ef214c'));
function ease(t,a,b) {
  const v=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return v*v*(3-2*v);
}
function windowed(t,a,b,c,d){return ease(t,a,b)-ease(t,c,d);}
window.frame=seconds=>{
  const t=seconds%36,u=t*PI/18;
  const give=windowed(t,2.9,5.9,8,10),receive=windowed(t,5.4,7.3,10.6,13);
  const snuggle=windowed(t,15.1,19.8,24.3,27.9);
  const pass=ease(t,4,8.1)-ease(t,29.4,33.8);
  const lift=windowed(t,2.5,5.7,7.6,10.4)+windowed(t,29,31,32,34.7);
  letter.position.set(-.504+pass*1.008,.646+.298*lift+.017*cos(9*u),.996);
  letter.rotation.set(-.12,.215*(1-2*pass),.136*(1-2*pass)+.042*sin(u*4));
  for(const [kit,delay] of [[left,0],[right,.43]]){
    const down=windowed(t,1+delay,2.6+delay,5,6)+windowed(t,7.9+delay,9+delay,10,11)+windowed(t,30,31.7,33.5,35);
    const up=windowed(t,11.6+delay,13.3,14.3,15.9)+windowed(t,25.1+delay,26.9,28.2,30);
    kit(t,u,give,receive,snuggle,up,down);
  }
  for(const [i,item] of hearts.entries()) {
    const a=t<9?t+36:t;
    const p=(a-9-.63*Math.abs(i-1))/8, q=(a-17.9-.55*Math.abs(i-1))/12;
    const v=p<1?p:q;
    const appear=windowed(v,0,.2,.75,1);
    item.visible=appear>0;
    const x=(i-1)*(.16+v*.69)+sin(v*6+i)*.061;
    item.position.set(x,2.44+ease(v,0,.89)*(1.55-.27*Math.abs(i-1)),1.067);
    item.scale.setScalar(appear*(i===1?.198:.108));
    item.rotation.set(.12,.35*sin(u*7+i),.185*sin(u*4+i));
  }
  sunset.render(scene,camera);
  scenery(ctx,t,sunset.domElement);
  return canvas;
};
