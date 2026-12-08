import { icon } from './icons.mjs';

const palettes = {
  ivory:['#f7f3e9','#53262c','#a38454'],
  burgundy:['#722f37','#fff3dd','#d1a976'],
  mono:['#fffcf5','#191919','#7a7771'],
  dark:['#111210','#f2e8d8','#b49b72'],
  traditional:['#ede1c7','#3d3020','#8f713f']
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
  showSheet('Make a poetry card','<form id="card-form"><div class="controls">'+
    '<select class="field" name="palette" aria-label="Template"><option value="ivory">Classic ivory</option><option value="burgundy">Burgundy &amp; gold</option><option value="mono">Monochrome</option><option value="dark">Dark literary</option><option value="traditional">Traditional Nastaliq</option></select>'+
    '<select class="field" name="format" aria-label="Aspect ratio"><option value="square">Square</option><option value="story">Story</option><option value="portrait">Portrait</option></select>'+
    '<select class="field" name="language" aria-label="Script"><option value="urdu">Urdu</option><option value="roman">Roman Urdu</option></select>'+
    '<select class="field" name="align" aria-label="Alignment"><option value="center">Centered</option><option value="left">Left</option><option value="right">Right</option></select></div>'+
    '<label class="form-line">Font size <input type="range" min="34" max="74" value="53" name="size"></label>'+
    '<label><input type="checkbox" name="poet" checked> Poet attribution</label> · <label><input type="checkbox" name="mark" checked> Sukhan watermark</label>'+
    '<canvas class="preview" aria-label="Poetry card preview"></canvas><div class="actions"><button type="submit" class="primary">'+icon('share',16)+' Download PNG</button>'+
    (navigator.share?'<button type="button" class="outline" id="share-card">Share</button>':'')+'</div></form>');
  const form=dialog.querySelector('form');
  const canvas=form.querySelector('canvas');
  const context=canvas.getContext('2d');
  async function draw() {
    const data=new FormData(form);
    const urdu=data.get('language')==='urdu';
    const family=urdu?'Nastaliq':'Cormorant';
    const size=Number(data.get('size'));
    await document.fonts.load(size+'px '+family);
    const [width,height]=formats[data.get('format')];
    const [paper,ink,gold]=palettes[data.get('palette')];
    canvas.width=width; canvas.height=height;
    context.fillStyle=paper; context.fillRect(0,0,width,height);
    context.strokeStyle=gold; context.lineWidth=2; context.strokeRect(49,49,width-98,height-98);
    if(data.get('palette')==='traditional') context.strokeRect(62,62,width-124,height-124);
    const align=data.get('align');
    const x={left:122,center:width/2,right:width-122}[align];
    context.direction=urdu?'rtl':'ltr'; context.textAlign=align;
    context.textBaseline='middle'; context.fillStyle=ink; context.font='500 '+size+'px '+family;
    const lines=lineWrap(context,urdu?entry.urdu:entry.roman,width-210);
    const gap=size*(urdu?1.95:1.45);
    lines.forEach((line,index)=>context.fillText(line,x,height/2+(index-(lines.length-1)/2)*gap-18,width-210));
    context.direction='ltr'; context.textAlign='center'; context.fillStyle=gold;
    context.font='600 40px Cormorant'; context.fillText('✧',width/2,124);
    if(data.get('poet')) context.fillText(poet || '',width/2,height/2+lines.length*gap/2+35,width-165);
    if(data.get('mark')) {
      context.font='600 28px Cormorant';
      context.fillText('S U K H A N',width/2,height-112);
    }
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
