import { icon } from './icons.mjs';

// Keep the playhead across daily selections. Replace the source on session changes.
export function createGarden(reducedMotion, sheet, announce) {
  const movie=document.createElement('video');
  movie.muted=true;
  movie.defaultMuted=true;
  movie.playsInline=true;
  movie.loop=true;
  movie.preload='none';
  let film='', checking=false, sessionTimer;
  const stage=document.createElement('div');
  stage.className='garden-stage';
  const art=document.createElement('img');
  art.alt='';
  art.onerror=()=>{
    if(!art.src.endsWith('/assets/punjab.webp')) art.src='/assets/punjab.webp';
  };
  let retry, localMovie;
  function releaseMovie() {
    retry?.abort();
    retry=null;
    if(localMovie) URL.revokeObjectURL(localMovie);
    localMovie=null;
  }
  const controls=document.createElement('div');
  controls.className='garden-controls';
  const toggle=document.createElement('button');
  const expand=document.createElement('button');
  for(const button of [toggle,expand]) {
    button.type='button';
    button.className='icon-button';
    controls.append(button);
  }
  stage.append(art,movie,controls);
  const theater=document.createElement('dialog');
  theater.className='screening';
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
    if((blocked || checking || retry) && !userPlay) return;
    if (!movie.hasAttribute('src') || movie.error) movie.src=film+'.mp4';
    try {
      await movie.play();
      if(ticket===attempt) {blocked=false; buttons();}
    } catch (error) {
      if(ticket!==attempt) return;
      if(error.name==='AbortError' || retry) return;
      if(movie.error && !blocked) return;
      blocked=true; buttons();
      if(theater.open) theater.close();
      if(userPlay) announce('The story could not play. Check your connection and try again.');
    }
  }
  movie.addEventListener('error',async()=>{
    if(!movie.hasAttribute('src') || retry) return;
    ++attempt;
    // Some WebKit media requests lose the room cookie. Try the same protected
    // route once through fetch, then let the decoder seek inside the blob.
    if(stage.dataset.story==='letter' && !localMovie && navigator.onLine){
      const job=retry=new AbortController();
      try {
        const response=await fetch(film+'.mp4',{credentials:'same-origin',cache:'no-store',
          signal:AbortSignal.any([job.signal,AbortSignal.timeout(20000)])});
        if(response.ok && response.headers.get('Content-Type')?.startsWith('video/mp4')){
          const blob=await response.blob();
          if(job.signal.aborted)return;
          movie.src=localMovie=URL.createObjectURL(blob);
          retry=null;
          blocked=false;
          sync();
          return;
        }
      }catch { /* Keep artwork visible when the network is down. */ }
      if(job.signal.aborted)return;
      retry=null;
    }
    releaseMovie();
    blocked=true;
    movie.removeAttribute('src');
    movie.load();
    buttons();
    if(theater.open)theater.close();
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
    art.after(movie);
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
  return (slot,signedIn,pending)=>{
    const next=signedIn?'/api/private/love-letter':'/assets/punjab';
    if(next!==film) {
      ++attempt;
      if(theater.open) theater.close();
      movie.pause();
      releaseMovie();
      movie.removeAttribute('src');
      film=next;
      blocked=false;
      movie.poster=film+'.webp';
      art.src=movie.poster;
      movie.load();
      movie.setAttribute('aria-label',signedIn?'Two cats share a poetry letter under a crescent moon.':
        'An Urdu poetry book turns its pages in the breeze above mustard fields in Punjab.');
      theater.setAttribute('aria-label',signedIn?'The poetry letter':'An evening in Punjab');
      stage.dataset.story=signedIn?'letter':'punjab';
    }
    // Let a remembered session resolve before fetching a full guest movie.
    clearTimeout(sessionTimer);
    checking=pending;
    if (checking) sessionTimer=setTimeout(()=>{checking=false;sync();},1600);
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
