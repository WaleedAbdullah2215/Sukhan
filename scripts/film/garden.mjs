// Painted multiplane scenery. All decoration is drawn at film resolution with a
// repeatable seed so each frame can be rendered independently.
const w=1920,h=900;
const {PI,sin,cos,pow}=Math, tau=PI*2;
let seed=3217;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=a=>a[Math.floor(rand()*a.length)];
function layer() {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
const sky=layer(), ground=layer(), petals=layer(), distance=layer();
let c=sky;
function grad(top,bottom,...colors) {
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function oval(x,y,a,b,col,t=0) {
  c.beginPath();c.ellipse(x,y,a,b,t,0,tau);c.fillStyle=col;c.fill();
}
function glow(x,y,r,color,intensity=1) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for (const p of [0,.1,.23,.5,.8,1]) g.addColorStop(p,color+Math.round(255*pow(1-p,3)*intensity).toString(16).padStart(2,'0'));
  oval(x,y,r,r,g);
}
function path(d,color,stroke=0) {
  const p=new Path2D(d);
  if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke(p);}
  else {c.fillStyle=color;c.fill(p);}
}
function star(x,y,s,color) {
  c.save();c.translate(x,y);c.scale(s,s);
  path('M0 -1 Q.04 -.08 .8 0 Q.05 .04 0 1 Q-.05 .08 -.8 0 Q-.05 -.08 0 -1',color);
  c.restore();
}
function skyline() {
  // Domed pavilions at the far shore, receding into the evening haze.
  function dome(x,y,s,color) {
    c.save();c.translate(x,y);c.scale(s,s);
    path('M-27 0H27V-43H23Q35 -59 11 -78Q1 -85 0 -94Q-1 -85 -11 -78Q-35 -59 -23 -43H-27Z',color);
    path('M0 -90V-109M-31 -43H31',color,2);
    oval(0,-97,2,3,color);
    for(let i=-2;i<=2;i++){
      const k=i*10;
      path('M'+(k-3)+' -15v-12q3 -9 6 0v12Z',rand()<.52?'#ffd797':'#64375d88');
    }
    c.restore();
  }
  for(let j=0;j<3;j++) {
    const base=543+54*j, color=['#99557666','#733c7099','#452352bb'][j];
    for(let x=0;x<w;x+=18+rand()*31) {
      const ht=rand()*31+22+15*sin(x/140);
      c.fillStyle=color;c.fillRect(x,base-ht,42,ht+124);
      if(rand()<.29)dome(x+16,base-ht+4,.13+rand()*.4,color);
      for(let k=0;k<6;k++) if (rand()<.5) {
        const ax=x+5+7*(k%3),ay=base-ht+6+Math.floor(k/3)*12;
        glow(ax,ay,10,'#ff993a',.45);oval(ax,ay,1.2,2,'#ffca85');
      }
    }
  }
  for(const [x,y,s] of [[904,564,1.02],[807,544,.48],[963,550,.46],[1769,556,.91],[1055,552,.29],[259,554,.74]]){
    dome(x,y,s,'#854567');
    for(const side of [-1,1]) {
      const n=x+side*s*50;
      c.fillStyle='#854567';c.fillRect(n-4*s,y-90*s,8*s,115*s);
      dome(n,y-87*s,s*.24,'#854567');
    }
  }
}
function hill(y,f,color) {
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=w;i+=4) c.lineTo(i,y+f(i));
  c.lineTo(w,h);c.fillStyle=color;c.fill();
}
function flower(x,y,s,a,colors) {
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s*.88);
  const tone=grad(-1,.9,...colors);
  for (let j=0;j<5;j++) {
    c.rotate(tau/5);
    oval(0,-.56,.38,.6,tone);
    oval(0,-.31,.08,.24,'#ffedbc88');
  }
  oval(0,0,.23,.21,'#fcaf57');oval(-.06,-.04,.14,.12,'#fff8c7');
  c.restore();
}
const pink=['#ffd4b1','#fa7a94','#922960'],peach=['#fff9bb','#ffa385','#f95767'],lilac=['#ffbbd8','#e462a4','#81357e'];
function branch() {
  const vein='#33183e';
  path('M1920 0H1860Q1715 114 1537 89Q1700 133 1806 88Q1785 142 1719 170Q1790 154 1837 79L1920 37Z',vein);
  path('M1922 0Q1800 35 1820 286Q1854 98 1922 85Z',vein);
  path('M1930 300Q1790 28 1568 40M1880 31Q1644 17 1552 149M1928 95Q1756 220 1718 242',vein,5);
  for (const [x,y] of [[1908,123],[1893,217],[1782,95],[1827,62],[1771,22],[1660,9],[1590,55],[1558,90],[1486,0],[1810,157],[1903,0]]) {
    for(let i=0;i<65;i++) {
      const th=rand()*tau,d=rand()*94,px=x+cos(th)*d,py=y+sin(th)*d*.8;
      oval(px,py,4+rand()*7,9+rand()*18,pick(['#241838','#44204b','#672855','#70234e','#8e345c']),th);
      if (rand()<.52) flower(px,py,3+rand()*12,th,pick([lilac,pink,pink]));
    }
  }
  for (const [x,y,r] of [[1743,222,18],[1847,324,11],[1574,144,11]]) {
    path('M'+x+' 34V'+y,'#613650',1.2);
    glow(x,y,105,'#ff9747',.9);
    c.save();c.translate(x,y);c.scale(r,r);
    path('M0 -1.35L.8 0L0 1.35L-.8 0Z','#ffcf75');
    path('M0 -1.1L.52 0L0 1.1L-.52 0Z','#fff7bc');
    c.restore();
    oval(x,y+2*r,2.3,3.2,'#fff2ad');
  }
}
function backdrop(){
  c=sky;
  c.fillStyle=grad(0,635,'#1a163a','#422357','#964574','#fa867d','#ffce92');
  c.fillRect(0,0,w,h);
  glow(1455,562,820,'#ffc26f',.88);
  // The moon lights the garden from behind.
  glow(1170,212,239,'#ffb665',.45);
  glow(1170,212,109,'#ffed93',.42);
  c.save();c.translate(1170,206);c.rotate(-.28);
  c.shadowColor='#ffce7e';c.shadowBlur=22;
  path('M9 -55A57 57 0 1 0 48 30A51 51 0 0 1 9 -55','#fff2c0');
  c.restore();
  for(let i=0;i<510;i++) {
    const x=rand()*w,y=rand()*449;
    oval(x,y,.45+rand(),.45+rand(),'rgba(255,245,201,'+(.17+rand()*.66)+')');
  }
  for(let j=0;j<12;j++) {
    const y=190+rand()*265,x=rand()*2200-120;
    c.save();c.translate(x,y);c.rotate(-.09);c.scale(1,.45);
    for(let i=0;i<38;i++) {
      const u=(rand()-.5)*540, r=rand()*31+(1-Math.abs(u)/270)*60;
      oval(u,-r*.48,r*1.8,r,grad(-r*1.4,0,'#ff87a31e','#fc8f9600'));
    }
    c.restore();
  }
  for(let i=0;i<4;i++) {
    const n=i*4;
    hill(460+i*44,x=>44*sin(x*.0049+n)+26*cos(x*.012+n)+14*cos(x*.022+n)+4*sin(x*.068+n),grad(408+i*51,640+i*25,['#ae5276b0','#853e72b0','#522657bd','#392050'][i],'#ef8b8a44'));
  }
  c=distance;
  skyline();
  for(let i=0;i<270;i++){
    const x=rand()*w,y=555+rand()*135;
    glow(x,y,rand()*22+4,'#ff9247',.67);oval(x,y,1.6,1.6,'#ffe497');
  }
  c=sky;
  c.save();c.filter='blur(3px)';c.drawImage(distance.canvas,0,0);c.restore();
  c.fillStyle=grad(525,722,'#bf657800','#602e5d22','#462046');
  c.fillRect(0,525,w,242);
  branch();
  c=ground;
  const ridge=x=>718+31*sin(x*.004)+20*cos(x*.008);
  hill(0,ridge,grad(665,880,'#7f4258','#472044','#201433'));
  for(let i=0;i<4300;i++){
    const x=rand()*w,y=ridge(x)+rand()*170;
    if (x>1095&&x<1735&&y<760) continue;
    const d=rand()*54+6, t=(rand()-.5)*1.6;
    oval(x,y,d*.12,d,pick(['#442255','#64335b','#812957','#391f47','#1c193b','#894563']),t);
    if (rand()<.17) flower(x,y-d,rand()*10+3,t,pick([pink,lilac,peach]));
  }
  for(const x of [1174,1404,1618]){
    c.save();c.translate(x,758);c.scale(1,.15);glow(0,0,280,'#180e2a',.96);c.restore();
  }
  // Deliberately leave room for paws and the letter between the flower beds.
  for(let i=0;i<800;i++){
    let x=rand()*w,y=810+rand()*130;
    if(x<1060||x>1745)y-=rand()*106;
    const d=rand()*62+8,t=(rand()-.5)*1.5;
    oval(x,y,d*.19,d,pick(['#30183f','#3a2751','#1e2746','#351836','#764069']),t);
    if(rand()<.32)flower(x,y-d*.66,rand()*17+6,t,pick([pink,pink,lilac,peach]));
  }
  for(let i=0;i<180;i++) {
    const x=rand()*w,y=837+rand()*106,d=rand()*30+7;
    oval(x,y,12,d*2,'#281632',rand()-.5);
    if(rand()<.62) flower(x,y,d,rand(),pick([pink,lilac]));
  }
  c=petals;
  c.save();c.filter='blur(6px)';c.drawImage(ground.canvas,0,0);c.restore();
  c.globalCompositeOperation='destination-in';
  c.fillStyle=grad(763,866,'#0000','#000');c.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';
}
backdrop();
const stars=Array.from({length:48},()=>[rand()*w,73+rand()*290,2+rand()*6,rand()*tau]);
const motes=Array.from({length:114},()=>[rand()*w,310+rand()*535,1+rand()*3.6,rand()*tau]);
const falling=Array.from({length:38},()=>[rand()*w,rand(),4+rand()*8,rand()*tau]);
export function scenery(ctx,time,models){
  c=ctx;
  const u=tau*time/36;
  c.drawImage(sky.canvas,0,0);
  for(const [x,y,r,p] of stars) {
    const size=r*(.63+.37*sin(u*6+p));
    star(x,y,size,'#fff5c2');glow(x,y,size*4,'#ffce76',.35);
  }
  c.drawImage(ground.canvas,0,0);
  c.drawImage(petals.canvas,0,0);
  for (const x of [1230,1570]) {
    c.save();c.translate(x,757);c.scale(1,.21);glow(0,0,219,'#170c26',.99);c.restore();
  }
  c.drawImage(models,900,140);
  for(const [x,y,r,p] of motes) {
    const a=x+20*cos(p+2*u),b=y+33*sin(u*3+p);
    c.globalAlpha=(.53+.47*sin(p+u*5))*Math.max(0,Math.min(1,(Math.abs(a-1400)-320)/100,(Math.abs(b-515)+300)/130));
    glow(a,b,r*9,'#ffa627',.67);oval(a,b,r*.7,r*.7,'#fff5a1');
  }
  c.globalAlpha=1;

  for (const [x,y,r,p] of falling) {
    const t=(y+time/18)%1;
    if (x>1130 && x<1660 && r>6) continue;
    c.save();c.translate(x+160*(.5-t)+36*cos(t*tau*3+p),t*980-40);
    c.rotate(sin(u*8+p)+p);c.scale(1,.15+.85*Math.abs(cos(u*9+p)));
    oval(0,0,r,r*.45,grad(-r,r,'#ffd0aa','#f7708e','#b03a77'));
    c.restore();
  }
}
