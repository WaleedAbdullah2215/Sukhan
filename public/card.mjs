import { icon } from './icons.mjs';

const palettes = {
  parchment:['#f6ebd6','#53262c','#947446'],
  wash:['#e8e8e6','#2e3446','#766f7f'],
  midnight:['#14213b','#fcf0dc','#bda275']
};
const formats={story:[1080,1920],square:[1080,1080],portrait:[1080,1350]};
function lineWrap(ctx,text,width) {
  const lines=[];
  for (const line of text.split('\n')) {
    let current='';
    for (const word of line.split(' ')) {
      const next=current?current+' '+word:word;
      if (current&&ctx.measureText(next).width>width) { lines.push(current); current=word; }
      else current=next;
    }
    lines.push(current);
  }
  return lines;
}
export function openCard(dialog,entry,poet,showSheet,announce) {
  showSheet(entry.type==='word'?'Make a word card':'Make a poetry card','<form id="card-form"><div class="controls">'+
    '<select class="field" name="palette" aria-label="Background"><option value="parchment">Parchment</option><option value="wash">Ink wash</option><option value="midnight">Midnight</option></select>'+
    '<select class="field" name="format" aria-label="Aspect ratio"><option value="story">Story or status · 9:16</option><option value="square">Square</option><option value="portrait">Portrait</option></select>'+
    '<select class="field" name="language" aria-label="Script"><option value="urdu">Urdu</option><option value="roman">Roman Urdu</option></select>'+
    '<select class="field" name="align" aria-label="Alignment"><option value="center">Centered</option><option value="left">Left</option><option value="right">Right</option></select></div>'+
    '<label class="form-line">Font size <input type="range" min="34" max="74" value="53" name="size"></label>'+
    '<label><input type="checkbox" name="poet" checked> Poet attribution</label> · <label><input type="checkbox" name="mark" checked> Sukhan watermark</label>'+
    '<canvas class="preview" aria-label="Poetry card preview"></canvas><div class="actions"><button type="submit" class="primary">'+icon('share',16)+' Download PNG</button>'+
    (navigator.share?'<button type="button" class="outline" id="share-card">Share</button>':'')+'</div></form>');
  const form=dialog.querySelector('form');
  const canvas=form.querySelector('canvas');
  const context=canvas.getContext('2d');
  const buttons=form.querySelectorAll('.actions button');
  let drawing=0;
  async function draw() {
    const version=++drawing;
    buttons.forEach(button=>button.disabled=true);
    const data=new FormData(form);
    const urdu=data.get('language')==='urdu';
    const family=urdu?'Nastaliq':'Cormorant';
    const size=Number(data.get('size'));
    await Promise.all([document.fonts.load(size+'px '+family),document.fonts.load('40px Cormorant')]);
    if (version!==drawing || !form.isConnected) return;
    const [width,height]=formats[data.get('format')];
    const [paper,ink,gold]=palettes[data.get('palette')];
    canvas.width=width; canvas.height=height;
    context.fillStyle=paper; context.fillRect(0,0,width,height);
    if(data.get('palette')==='wash') {
      const wash=context.createRadialGradient(0,height,0,0,height,height*.92);
      wash.addColorStop(0,'#62718d75');
      wash.addColorStop(1,'#62718d00');
      context.fillStyle=wash;
      context.fillRect(0,0,width,height);
    }
    context.strokeStyle=gold; context.lineWidth=2; context.strokeRect(49,49,width-98,height-98);
    if(data.get('palette')==='parchment') context.strokeRect(62,62,width-124,height-124);
    const align=data.get('align');
    const x={left:122,center:width/2,right:width-122}[align];
    context.direction=urdu?'rtl':'ltr'; context.textAlign=align;
    context.textBaseline='middle'; context.fillStyle=ink; context.font='500 '+size+'px '+family;
    const lines=lineWrap(context,urdu?entry.urdu:entry.roman,width-210);
    const gap=size*(urdu?1.95:1.45);
    lines.forEach((line,index)=>context.fillText(line,x,height/2+(index-(lines.length-1)/2)*gap-18,width-210));
    context.direction='ltr'; context.textAlign='center'; context.fillStyle=gold;
    context.font='600 40px Cormorant'; context.fillText('✧',width/2,124);
    if(entry.type==='word') {
      context.font='600 33px Cormorant';
      const copy=lineWrap(context,[entry.pronunciation || entry.title,entry.meaning,entry.origin].filter(Boolean).join('\n'),width-240);
      copy.forEach((line,index)=>context.fillText(line,width/2,height/2+gap/2+30+index*46,width-220));
    } else if(data.get('poet')) context.fillText(poet || '',width/2,height/2+lines.length*gap/2+35,width-165);
    if(data.get('mark')) {
      context.font='600 28px Cormorant';
      context.fillText('S U K H A N',width/2,height-112);
    }
    buttons.forEach(button=>button.disabled=false);
  }
  const safeDraw=()=>draw().catch(()=>announce('Could not draw the card.'));
  form.addEventListener('input',safeDraw);
  safeDraw();
  function exportCard(share) {
    canvas.toBlob(async blob=>{
      if(!blob) return announce('Could not create the card.');
      const filename='sukhan-'+entry.id+'.png';
      const file=new File([blob],filename,{type:'image/png'});
      if(share && navigator.canShare?.({files:[file]})) {
        try { await navigator.share({files:[file]}); return; }
        catch(error) { if(error.name==='AbortError') return; }
      }
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url; link.download=filename; link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
  }
  form.addEventListener('submit',event=>{event.preventDefault();exportCard(false);});
  form.querySelector('#share-card')?.addEventListener('click',()=>exportCard(true));
}
