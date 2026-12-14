import * as T from './three.module.js';
import {landscape,layer} from './landscape.js';
const {sin,cos,PI}=Math, tau=2*PI;
const font=await new FontFace('Nastaliq','url(/nastaliq.ttf)').load();
document.fonts.add(font);
const ctx=layer();
const render=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
render.setSize(1000,750);
const cam=new T.OrthographicCamera(-500,500,375,-375,1,4000);
cam.position.z=1950;
const scene=new T.Scene();
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
const table=group(scene,0,-145,0);
table.rotation.x=.656;
scene.add(new T.HemisphereLight(0xfff6df,0xec9d72,1.65));
const sun=new T.DirectionalLight(0xffd496,2.4);
sun.position.set(-220,380,-310);scene.add(sun);
const fill=new T.DirectionalLight(0xfff4eb,.89);
fill.position.set(200,570,260);scene.add(fill);
function pigment(color,metalness=.02,roughness=.78) {
  return new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
}
const bronze=pigment('#9d5521',.54,.3),brass=pigment('#dfa947',.42,.38),leather=pigment('#782e1a'),onyx=pigment('#281a21',.36,.28);
function make(parent,geo,mat,x=0,y=0,z=0) {
  const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function orb(parent,x,y,z,a,b,d,mat){
  const o=make(parent,new T.SphereGeometry(1,30,24),mat,x,y,z);
  o.scale.set(a,b,d);return o;
}
function lathe(parent,h,r1,r2,y,mat,segments=48) {
  return make(parent,new T.CylinderGeometry(r2,r1,h,segments),mat,0,y,0);
}
function ring(parent,r,y,tube,mat) {
  const o=make(parent,new T.TorusGeometry(r,tube,12,64),mat,0,y,0);
  o.rotation.x=PI/2;return o;
}
function curve(parent,points,thickness,material) {
  const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return make(parent,new T.TubeGeometry(spline,36,thickness,8,false),material);
}
// A pierced brass lantern, flame and suspension loop.
const lamp=group(table,256,0,-92);
for(const [y,a,b,h] of [[6,83,82,12],[21,82,66,18],[38,66,76,16],[192,79,78,10],[210,82,53,28],[232,55,30,24],[249,31,16,16]])
  lathe(lamp,h,a,b,y,bronze,8);
for(const y of [7,15,35,46,189,201,221,243,257])ring(lamp,y>246?20:y>232?34:y>210?58:77,y,3,brass);
for(let i=0;i<8;i++){
  const face=group(lamp);face.rotation.y=i*PI/4;
  lathe(group(face,0,119,73),149,4,4,0,brass);
  for(const s of [-1,1]){
    curve(face,[[0,147,73],[s*6,164,71],[s*26,179,63]],2,brass);
    curve(face,[[0,91,73],[s*8,61,70],[s*26,48,63]],2,brass);
  }
  orb(face,0,105,73,6,13,6,bronze);
  orb(face,0,201,77,4,8,4,brass);
}
const glass=make(lamp,new T.CylinderGeometry(67,67,143,8),new T.MeshBasicMaterial({color:'#ffad26',opacity:.20,transparent:true,depthWrite:false}),0,118,0);
const flame=orb(lamp,0,125,0,19,48,20,new T.MeshBasicMaterial({color:'#fff7b4'}));
const bulb=new T.PointLight(0xffac40,97000,660);lamp.add(bulb);bulb.position.y=118;
lathe(lamp,31,32,20,61,bronze);
orb(lamp,0,267,0,12,16,12,brass);
make(lamp,new T.TorusGeometry(22,3,12,40),bronze,0,299,0);
// A quill in a turned inkpot.
const ink=group(table,-295,0,-31);
orb(ink,0,37,0,55,44,53,onyx);
for(const [r,y] of [[41,10],[54,32],[53,46],[28,69],[32,84]])ring(ink,r,y,3,brass);
lathe(ink,24,26,31,72,bronze);lathe(ink,2,25,25,85,onyx);
const quill=group(ink,0,56,0);
const ivory=pigment('#ffe2a5'),wheat=pigment('#ca8339');
curve(quill,[[0,0,0],[-17,114,0],[-16,202,0],[3,294,0]],2.6,ivory);
for(const s of [-1,1]) {
  for(let k=0;k<73;k++) {
    const t=k/73, y=83+t*203, x=-18+21*t**3;
    const w=(s>0?42:29)*Math.pow(sin(t*PI),.83)*(1-.2*t);
    if([9,10,31,54].includes(k+(s>0?2:0)))continue;
    curve(quill,[[x,y,0],[x+s*w*.74,y+13+7*t,3],[x+s*w+3,y+24-12*t,0]],2.1,k%9===0?wheat:ivory);
  }
}
function pageTexture(lines) {
  const ink=layer(704,984);
  const tint=ink.createLinearGradient(0,0,704,0);
  tint.addColorStop(0,'#d5ab72');tint.addColorStop(.12,'#fce5af');tint.addColorStop(.86,'#fff1ca');tint.addColorStop(1,'#edc282');
  ink.fillStyle=tint;ink.fillRect(0,0,704,984);
  for(const [margin,size] of [[27,5],[40,1.5],[56,3]]){
    ink.lineWidth=size;ink.strokeStyle='#a3562e';ink.strokeRect(margin,margin,704-2*margin,984-2*margin);
  }
  for(const y of [143,841]){
    ink.save();ink.translate(352,y);
    for(let i=0;i<12;i++){
      ink.rotate(PI/6);ink.beginPath();ink.ellipse(0,28,9,27,0,0,tau);ink.stroke();
    }
    for(const d of [-1,1]){ink.fillStyle='#b06a31';ink.fillRect(d*70,-1,d*138,2);}
    ink.restore();
  }
  ink.textAlign='center';ink.direction='rtl';ink.fillStyle='#532119';
  for(let i=0;i<lines.length;i++){
    ink.font='500 57px Nastaliq';
    ink.fillText(lines[i],352,313+i*143,556);
  }
  const texture=new T.CanvasTexture(ink.canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return new T.MeshStandardMaterial({map:texture,roughness:.98,side:T.FrontSide});
}
const pages=[
  ['دلِ ناداں تجھے ہوا کیا ہے','آخر اس درد کی دوا کیا ہے','کوئی امید بر نہیں آتی','کوئی صورت نظر نہیں آتی'],
  ['دیکھ تو دل کہ جاں سے اٹھتا ہے','یہ دھواں سا کہاں سے اٹھتا ہے','تم مرے پاس ہوتے ہو گویا','جب کوئی دوسرا نہیں ہوتا'],
  ['ستاروں سے آگے جہاں اور بھی ہیں','ابھی عشق کے امتحاں اور بھی ہیں','خودی کو کر بلند اتنا کہ ہر تقدیر سے پہلے','خدا بندے سے خود پوچھے بتا تیری رضا کیا ہے'],
  ['یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا','اگر اور جیتے رہتے یہی انتظار ہوتا','آہ کو چاہیے اک عمر اثر ہوتے تک','کون جیتا ہے تری زلف کے سر ہوتے تک']
].map(pageTexture);
const book=group(table,-17,1,55);
book.rotation.y=.13;
const top=[];
const paper=[pigment('#f8d591'),pigment('#ce934e'),pigment('#ffdf9f')];
function leaf(side,mat,level,flip=false) {
  const geo=new T.PlaneGeometry(1,1,44,10);
  const m=make(book,geo,mat);
  function bend(angle,breeze=0) {
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=geo.attributes.uv.getX(i),v=geo.attributes.uv.getY(i);
      const f=side===1?u:1-u;
      const rad=f*(231+level*.36);
      const bow=sin(PI*f)**.82*18+8*f;
      const a=angle+sin(angle)*(.34*(1-f)+.12*(v-.5))+breeze*f**3*(1.2-v);
      pos.setXYZ(i,side*rad*cos(a),(flip?34:4+level*2)+bow+rad*sin(a),(1-2*v)*(153+level*.36));
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  }
  bend(0);
  return {mesh:m,bend};
}
for(const side of [-1,1]) {
  make(book,new T.BoxGeometry(259,11,343),leather,side*128,0,0);
  make(book,new T.BoxGeometry(255,3,337),brass,side*128,7,0);
  for(let n=0;n<14;n++)leaf(side,paper[n%3],n);
  top.push(leaf(side,pages[side>0?1:0],14));
}
const turning=leaf(-1,pages[0],15,true);
const reverse=make(book,turning.mesh.geometry,pages[1]);
const backs=pages.map(m=>{const mat=m.clone();mat.map=m.map.clone();mat.map.repeat.x=-1;mat.map.offset.x=1;mat.side=T.BackSide;return mat;});
const red=pigment('#922023');
curve(book,[[0,36,119],[0,36,156],[4,27,178],[16,3,217],[21,2,242]],5,red);
orb(book,21,4,243,8,7,8,brass);
window.frame=seconds=>{
  const t=seconds%36,a=t*tau/36,part=t%9;
  const k=Math.floor(t/9);
  const f=Math.max(0,Math.min(1,(part-4.2)/2.9)),progress=f*f*(3-2*f);
  const breeze=.013*sin(8*a)+.006*cos(14*a);
  top[0].mesh.material=pages[(2*k+(f>0?2:0))%4];
  top[1].mesh.material=pages[(2*k+(f===1?3:1))%4];
  turning.mesh.visible=reverse.visible=f>0&&f<1;
  if(turning.mesh.visible) {
    turning.mesh.material=pages[(k*2)%4];
    reverse.material=backs[(2*k+3)%4];
    turning.bend(progress*PI,breeze*cos(progress*PI)+.07*sin(progress*PI)*sin(20*a));
  }
  top[0].bend(0,breeze*.66);top[1].bend(0,breeze);
  quill.rotation.z=.24+.055*sin(a*3)+.018*cos(a*11);
  bulb.intensity=82000+13500*cos(28*a)+7900*sin(41*a);
  flame.scale.y=43+5*sin(28*a);
  flame.position.x=4*sin(21*a);
  glass.material.opacity=.2+.03*sin(a*28);
  render.render(scene,cam);
  landscape(ctx,t,render.domElement);
  return ctx.canvas;
};
