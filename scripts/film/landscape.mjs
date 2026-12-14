// A Punjab evening, built in layers from the distant river plain to the
// mustard flowers in front of the reader. Coordinates are film pixels.
const {sin,cos,PI,floor,abs}=Math,turn=PI*2;
let seed=842;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const pick=a=>a[floor(random()*a.length)];
export function layer(w=1920,h=900){
  const node=document.createElement('canvas');
  node.width=w;node.height=h;
  return node.getContext('2d');
}
const view=layer(),mist=layer(),rug=layer(),bough=layer(),bloom=layer();
let c=view;
function fade(a,b,...palette){
  const g=c.createLinearGradient(0,a,0,b);
  palette.forEach((p,i)=>g.addColorStop(i/(palette.length-1),p));
  return g;
}
function oval(x,y,w,h,col,r=0){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,r,0,turn);c.fill();
}
function glow(x,y,r,rgb,alpha){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const t of [0,.16,.4,.75,1])g.addColorStop(t,'rgba('+rgb+','+alpha*(1-t)**2+')');
  oval(x,y,r,r,g);
}
function stroke(d,col,width=0){
  if(width){c.lineWidth=width;c.strokeStyle=col;c.stroke(new Path2D(d));}
  else {c.fillStyle=col;c.fill(new Path2D(d));}
}
function hills(y,n,col){
  c.beginPath();c.moveTo(0,900);
  for(let x=0;x<=1920;x+=5) c.lineTo(x,y+13*sin(n+x/92)+5*cos(n+x/34)+3*sin(x/17)+random()*3);
  c.lineTo(1920,900);c.fillStyle=col;c.fill();
}
function grove(x,y,r,col){
  const keep=seed;
  oval(x-r*.34,y,r*.68,r*.057,'#50372155');
  c.lineCap='round';
  for(const d of [-1,1])stroke('M'+x+' '+y+'q'+d*r*.03+' '+(-.56*r)+' '+d*r*.36+' '+(-.8*r),col,.06*r);
  seed=keep;
  for(let j=0;j<52;j++){
    const a=random()*turn,d=random()*r*.53;
    oval(x+cos(a)*d,y-r*.83+sin(a)*d*.62,r*(.04+random()*.16),r*(.05+random()*.16),col);
  }
  if (r>30) {
    const saved=seed;
    for(let i=0;i<440;i++) {
      const a=random()*turn,l=Math.sqrt(random())*r*.63;
      const lit=(cos(a)-sin(a)+random())*.5;
      oval(x+cos(a)*l,y-r*.83+sin(a)*l*.69,r*(.012+random()*.045),r*.03,lit>.62?'#ffbd3754':lit<.2?'#34221661':'#8568216b',a);
    }
    seed=saved;
  }
}
function village(x,y,scale,col) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  for(let i=0;i<21;i++){
    const dx=(random()-.5)*440,h=7+random()*20;
    c.fillStyle=col;c.fillRect(dx,-h,24+random()*32,h);
    c.fillRect(dx+5,-h-3,4,4);
    if(i%3===0) grove(dx+24,0,14+random()*38,col);
  }
  // An old brick pavilion with arched bays, a fluted onion dome and turrets.
  stroke('M-54 0V-44H54V0Z M-31 -44V-51 Q-49 -76 -15 -90Q0 -97 0 -106Q1 -97 15 -90Q49 -76 31 -51V-44Z',col);
  stroke('M0 -96V-121 M-57 -45H57 M-34 -52H34',col,2);
  oval(0,-111,2.7,3,col);
  for(let i=-2;i<=2;i++){
    c.save();c.translate(i*19,0);
    stroke('M-6 -7V-24Q-6 -29 0 -34Q6 -29 6 -24V-7Z','#ffbe6c8c');c.restore();
  }
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    stroke('M62 0L65 -89H70L74 0Z M61 -91Q54 -101 67 -110Q81 -101 74 -91Z',col);
    stroke('M67 -104V-120M59 -89H76M60 -69H75',col,2);
    c.restore();
  }
  c.restore();
}
function horizon(){
  c.fillStyle=fade(0,478,'#1f3f55','#6d8089','#f3a574','#ffdb86','#ffe4a5');
  c.fillRect(0,0,1920,900);
  for(let i=0;i<48;i++) {
    const x=random()*2050,y=15+random()*286;
    c.save();c.translate(x,y);c.rotate(-.09);c.scale(1,.24);
    for(let j=0;j<24;j++){
      const u=(random()-.5)*410;
      const r=random()*28+55*(1-abs(u)/210);
      oval(u,-r*.33,r*2,r*.65,fade(-r,.52*r,'#522c4e0a','#ffbd7c10','#ffe1ac16'));
    }
    c.restore();
  }
  glow(1230,253,493,'255,195,99',.94);
  glow(1230,253,213,'255,217,112',1);
  oval(1230,253,54,54,'#fffed6');
  for(let i=0;i<41;i++) oval(1230+random()*632-316,236+random()*120,random()*128,random()*2,'#ffe5a441');
  hills(345,1.9,'#cc805749');
  hills(362,4.2,'#a1614a85');
  for(let x=0;x<1920;x+=7+random()*19) grove(x,393,random()*21+5,'#9861488a');
  village(1510,397,.82,'#945842');
  village(729,393,.54,'#875445');
  for(const x of [1005,1024,1040,1052,1096,1107,1680,1744,1760,1780,98,137,151,395]){
    const h=37+random()*41;
    oval(x,394-h*.46,h*.107,h*.49,'#684d33',random()*.12-.06);
    c.fillStyle='#755231';c.fillRect(x,390-h*.35,2,h*.53);
  }
  hills(400,.7,'#a17a35');
  c.fillStyle=fade(399,722,'#95923b','#b19a20','#be8417','#3b521f','#203825');
  c.fillRect(0,398,1920,502);
  for(let i=0;i<13;i++) {
    const v=i/13;
    const y=397+v*v*289, band=11+v*30;
    c.save();c.translate(0,y);c.rotate(.027*sin(2*i));
    c.fillStyle=pick(['#c5992f','#ba8926','#e9b526','#606927','#dca024']);
    c.fillRect(0,0,1990,band);
    for(let j=0;j<2060;j++){
      const x=random()*2048,r=random()*(1.3+2*v);
      oval(x,random()*band,r*2,r*.69,pick(['#ffe6678a','#fbd652cd','#60432140','#e2831c7a']));
    }
    c.restore();
  }
  stroke('M1250 398Q1015 431 1241 444C1503 458 854 500 1000 563Q1096 600 1152 683L1312 663C734 498 1519 469 1254 440Q1049 431 1250 398',fade(400,652,'#fff3b8','#dda667','#b67742'));
  for(let i=0;i<26;i++)grove(random()*1910,414+random()*32,12+random()*42,'#665629');
  for(const [x,y,r] of [[988,471,113],[894,482,72],[1637,446,56],[1762,477,93],[322,477,190]]){
    grove(x,y,r,'#584b27');grove(x-6,y-4,r*.86,'#6f6827');
  }
  for(let i=0;i<12;i++){
    c.save();c.translate(1230,253);c.rotate(PI*.1+i*.197);
    stroke('M0 0 L630 -18 L682 31Z','#fff3a413');
    c.restore();
  }
  glow(1230,306,530,'255,176,65',.56);
  glow(1230,255,210,'255,242,170',.55);
  glow(1230,253,116,'255,251,203',.95);
  // Branches framing the sun.
  c=bough;
  stroke('M1935 690Q1844 484 1895 241Q1791 114 1539 133Q1740 89 1875 149Q1815 65 1745 -10L1820 -6Q1850 68 1910 111L1921 77Z','#382926');
  for(let i=0;i<35;i++){
    const x=1400+random()*580,y=random()*95+(x>1800?random()*196:15);
    stroke('M1950 50Q1730 50 '+x+' '+y,'#3b2b23',2);
    for(let j=0;j<74;j++){
      const a=random()*turn,r=random()*100;
      const px=x+r*cos(a),py=y+r*sin(a)*.85;
      oval(px,py,4+random()*7,8+random()*16,pick(['#253229','#2b3727','#685021','#45371a','#813e18','#ae641e']),a);
    }
  }
  const canopy=c.getImageData(0,0,1920,300).data;
  for(let i=0;i<2100;i++){
    const x=1450+random()*520,y=random()*186+Math.max(0,(x-1760)*.62);
    if(canopy[4*((y|0)*1920+Math.min(1919,x|0))+3]) oval(x,y,2+random()*4,4+random()*6,pick(['#ffbe516e','#25161885','#ffcf7c5c']),random()*4);
  }
  c=mist;
  c.save();c.filter='blur(1.25px)';c.drawImage(view.canvas,0,0);c.restore();
  c=rug;
  // A woven shawl under the book.
  c.save();c.translate(1390,747);c.rotate(-.056);c.scale(1,.49);
  c.fillStyle=fade(-249,250,'#78301f','#9c3927','#52202b');c.fillRect(-562,-247,1100,700);
  for(let j=0;j<26;j++) {
    const y=j*26-230;
    c.fillStyle=j%4===0?'#e98b44':'#582429';c.fillRect(-562,y,1100,5);
    for(let i=-14;i<=14;i++){
      const x=42*i+20*(j%2);
      stroke('M'+x+' '+(y+4)+'l18 11 -18 11 -18 -11Z',j%3?'#ebb56d7c':'#ffc87ca0',3);
      oval(x,y+15,5,5,'#321c24aa');
    }
  }
  c.restore();
  for(const [x,y,w] of [[1381,740,451],[1645,615,136],[1119,672,122]]){
    c.save();c.translate(x,y);c.scale(1,.35);glow(0,0,w,'20,8,12',1);c.restore();
  }
}
horizon();
function stalk(x,y,r,angle) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
  stroke('M-12 76Q8 29 0 0','#586022',1.8);
  oval(-3,42,6,19,'#68702b',-.63);
  oval(10,30,4,14,'#75802a',.9);
  for(let i=0;i<6;i++) {
    const u=i%2?7:-6, v=i*3-12;
    c.save();c.translate(u,v);c.rotate(i*.81);
    const g=fade(-6,6,'#fff694','#ffcb23','#f89509');
    for(let p=0;p<4;p++){
      c.rotate(PI/2);oval(0,-3.9,2.9,4.2,g);
    }
    oval(0,0,1.7,1.7,'#c16b00');c.restore();
  }
  c.restore();
}
const patches=[];
for(let k=0;k<3;k++){
  const field=layer();c=field;
  for(let j=0;j<345;j++) {
    const x=1918*random(), y=522+random()*184;
    const edge=x<1030||x>1775;
    stalk(x,(edge?y-42:y)+k*23,.23+random()*.5,(random()-.5)*1.22);
  }
  patches.push(field.canvas);
}
const sprays=Array.from({length:63},()=>[random()<.6?863+random()*218:1713+random()*215,593+random()*280,.7+random()*1.3,random()*turn]);
const dust=Array.from({length:82},()=>[random()*1920,random()*530+280,random()*2+.65,random()*turn]);
c=bloom;
for(let j=0;j<160;j++){
  const x=random()*1920;
  stalk(x,852+random()*138,2.5+random()*1.9,random()-.5);
}
const foreground=layer();
foreground.filter='blur(10px)';foreground.drawImage(bloom.canvas,0,0);
export function landscape(ctx,t,book){
  c=ctx;
  const u=t/36*turn;
  c.drawImage(mist.canvas,0,0);
  c.drawImage(bough.canvas,-4+4*cos(3*u),-4+4*sin(4*u));
  for(let j=0;j<3;j++)c.drawImage(patches[j],sin(5*u+j)*5,2*cos(3*u+j));
  c.drawImage(rug.canvas,0,0);
  for(let j=0;j<9;j++){
    const a=(t/36+.5)%1;
    const x=2170-2500*a+abs(j-4)*66,y=168+j*21+23*sin(3*u+j*.55);
    const d=9*sin(41*u+j*2);
    c.save();c.translate(x,y);c.scale(.67+.24*sin(j),.68);
    stroke('M-19 '+d+'Q-9 '+(d-6)+' 0 3Q7 '+(d-7)+' 19 '+d+'Q8 '+(d-1)+' 0 7Q-10 '+d+' -19 '+d,'#452a25');c.restore();
  }
  c.drawImage(book,900,150);
  glow(1656,521,132,'255,157,21',.78+.09*sin(29*u));
  glow(1656,521,69,'255,240,154',.86+.09*sin(29*u));
  for(const [x,y,r,p] of sprays)stalk(x,y,r,.37*sin(p)+.123*sin(u*7+p)+.07*cos(5*u));
  c.drawImage(foreground.canvas,12*sin(u*6)-10,0);
  c.fillStyle=fade(735,900,'#37122200','#30152887');c.fillRect(0,735,1920,165);
  for(const [x,y,r,p] of dust) {
    const a=x+24*sin(2*u+p),b=y+47*cos(3*u+p);
    c.globalAlpha=.38+.37*cos(u*5+p);
    glow(a,b,13*r,'255,196,63',.63);oval(a,b,r,r,'#fff4b0');
  }
  c.globalAlpha=1;
}
