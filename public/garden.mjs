import { icon } from './icons.mjs';

// Keep the decoder and playhead when the daily selection or login changes.
export function createGarden(reducedMotion, sheet, announce) {
  const movie=document.createElement('video');
  movie.muted=true;
  movie.defaultMuted=true;
  movie.playsInline=true;
  movie.loop=true;
  movie.preload='none';
  movie.poster='/assets/love-letter.webp';
  movie.setAttribute('aria-label','Two cats share a poetry letter under a crescent moon.');
  const stage=document.createElement('div');
  stage.className='garden-stage';
  const controls=document.createElement('div');
  controls.className='garden-controls';
  const toggle=document.createElement('button');
  const expand=document.createElement('button');
  for(const button of [toggle,expand]) {
    button.type='button';
    button.className='icon-button';
    controls.append(button);
  }
  stage.append(movie,controls);
  const theater=document.createElement('dialog');
  theater.className='screening';
  theater.setAttribute('aria-label','The poetry letter');
  const close=document.createElement('button');
  close.type='button';
  close.className='icon-button';
  close.innerHTML=icon('close');
  theater.append(close);
  document.body.append(theater);

  let paused=reducedMotion.matches || navigator.connection?.saveData===true;
  try { paused ||= localStorage.getItem('sukhan-garden')==='paused'; } catch {}
  let visible=false, blocked=false, attempt=0;
  const label=(button,text)=>{button.title=text;button.setAttribute('aria-label',text);};
  const copy=(english,urdu)=>document.documentElement.dir==='rtl'?urdu:english;
  function buttons() {
    const stopped=paused||blocked;
    toggle.innerHTML=icon(stopped?'play':'pause',18);
    label(toggle,stopped?copy('Play background story','کہانی چلائیں'):copy('Pause background story','کہانی روکیں'));
    label(expand,copy('Watch the full story','پوری کہانی دیکھیں'));
    label(close,copy('Close story','کہانی بند کریں'));
    expand.innerHTML=icon('expand',18);
  }
  async function sync(userPlay=false) {
    const ticket=++attempt;
    if (document.hidden || (!theater.open && (!visible || paused || sheet.open || !stage.isConnected))) {
      movie.pause();
      return;
    }
    if(blocked && !userPlay) return;
    if (!movie.hasAttribute('src') || movie.error) movie.src='/assets/love-letter.mp4';
    try {
      await movie.play();
      if(ticket===attempt) {blocked=false; buttons();}
    } catch {
      if(ticket!==attempt) return;
      blocked=true; buttons();
      if(theater.open) theater.close();
      if(userPlay) announce('The story could not play. Check your connection and try again.');
    }
  }
  movie.addEventListener('error',()=>{
    blocked=true;
    movie.removeAttribute('src');
    movie.load();
    buttons();
  });
  toggle.onclick=()=>{
    paused=!(paused||blocked);
    blocked=false;
    try {localStorage.setItem('sukhan-garden',paused?'paused':'playing');} catch {}
    buttons();
    sync(!paused);
  };
  expand.onclick=()=>{
    theater.append(movie);
    movie.controls=true;
    theater.showModal();
    movie.currentTime=0;
    sync(true);
  };
  close.onclick=()=>theater.close();
  theater.addEventListener('close',()=>{
    movie.controls=false;
    stage.prepend(movie);
    sync();
  });
  reducedMotion.addEventListener('change',event=>{
    if(event.matches) {paused=true; buttons();sync();}
  });
  const observer=window.IntersectionObserver && new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  });
  new MutationObserver(()=>sync()).observe(sheet,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',()=>sync());
  return slot=>{
    if (!slot) {
      if(theater.open) theater.close();
      observer?.disconnect();
      visible=false;
    } else {
      slot.append(stage);
      if(observer) observer.observe(stage);
      else visible=true;
      buttons();
    }
    sync();
  };
}
