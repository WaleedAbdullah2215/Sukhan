import { byId, poems, letterSelection as entryDraft } from './catalog.mjs';
import { lookup } from './search.mjs';
import { icon } from './icons.mjs';

const columns = ['urdu','roman','poet','meaning','romanMeaning','detail','lines','work','vocabulary','theme','source','note','date'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const glyph = name => icon(name, 18);
const action = (id, label, kind='outline', value='') => '<button type="button" class="'+kind+'" data-room-action="'+id+'" data-room-value="'+esc(value)+'">'+esc(label)+'</button>';
const text = (key, title, data, multi=false, type='text') => '<label class="room-field"><span>'+title+'</span>'+
  (multi?'<textarea class="field" name="'+key+'" rows="3" dir="auto">'+esc(data[key])+'</textarea>':'<input class="field" type="'+type+'" name="'+key+'" value="'+esc(data[key])+'">')+'</label>';
const dateLabel = date => new Date(date+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'});
const letterKey = letter => letter.id || letter.day;
const kinds=['Shair','Ghazal','Nazm','Quotation','Fragment','Punjabi poetry','English poetry','Personal writing','Unclassified'];
const categories=['From my favorites','Especially for you','Something to think about','A little smile','A new word for you'];
const difficulties=['Unrated','Beginner','Intermediate','Advanced'];
const select=(name,label,options,value)=>'<label class="room-field">'+label+'<select class="field" name="'+name+'">'+options.map(option=>'<option'+(option===value?' selected':'')+'>'+esc(option)+'</option>').join('')+'</select></label>';
const supportedSource = url => typeof url === 'string' && /^https:\/\/[^\s]+$/u.test(url);

export function csvRows(input) {
  const rows=[];
  let row=[], cell='', quoted=false;
  for (let i=0;i<input.length;i++) {
    const char=input[i];
    if (char==='"') {
      if (quoted && input[i+1]==='"') { cell+='"'; i++; }
      else quoted=!quoted;
    } else if (!quoted && (char===',' || char==='\n')) {
      row.push(cell.trim()); cell='';
      if (char==='\n') { rows.push(row); row=[]; }
    } else cell+=char;
  }
  if (quoted) throw new Error('Close the quoted CSV field before importing.');
  row.push(cell.trim());
  rows.push(row);
  return rows.filter(values=>values.some(Boolean));
}
function readDrafts(input, format) {
  if (format==='json') {
    const entries=JSON.parse(input);
    if (!Array.isArray(entries) || entries.some(item=>!item || typeof item!=='object' || Array.isArray(item))) throw new Error('Provide a JSON array of poetry objects.');
    return entries;
  }
  if (format==='csv') {
    const [header,...rows]=csvRows(input);
    if (!header?.includes('urdu')) throw new Error('CSV needs an urdu column.');
    return rows.map(values=>Object.fromEntries(columns.filter(key=>header.includes(key)).map(key=>[key,values[header.indexOf(key)]])));
  }
  return input.trim().split(/\n\s*\n/u).filter(Boolean).map(urdu=>{
    const match=lookup(urdu).entry;
    return match?.type==='shair' ? entryDraft(match) : {urdu};
  });
}

export function createRoom({render, profile, api, announce, openSheet, closeSheet, imageData, catalogCandidates, navigateToHome, listenText, renderVerse}) {
  let data=null, loading=true, draft=null, drafts=[], selected='', savedOnly=false, message='', generation=0, shelf='', search='', shelfKind='All types', animated=false;
  const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('sukhan-session'):null;
  changes?.addEventListener('message',event=>{
    if (event.data==='signin') refresh();
    if (event.data==='signout') {
      ++generation;
      loading=false;
      update(null);draft=null;drafts=[];closeSheet();navigateToHome('home');render();
    }
  });
  function update(value) {
    const changed=data?.role!==value?.role;
    data=value;
    if (changed) { shelf=''; selected=''; profile(data?.role); }
  }
  async function refresh() {
    const current=++generation;
    loading=true;
    try {
      const response=await fetch('/api/private/workspace',{cache:'no-store',signal:AbortSignal.timeout(18000)});
      if (current!==generation) return;
      if (response.ok) {
        const value=await response.json();
        if (current===generation) update(value);
      }
      else if ([401,404].includes(response.status)) {
        update(null);
        message=response.status===404?'This deployment has no private room configured.':'';
      } else throw new Error('Workspace unavailable');
    } catch {
      if (current===generation) {
        message=navigator.onLine===false?'Connect to the internet to open the reading room.':'The reading room is taking longer to open. Try again in a moment.';
      }
    }
    finally { if (current===generation) { loading=false; render(); } }
  }
  const intro = () => '<div class="room-copy"><div class="kicker">OUR SUKHAN</div><h1>Some words are<br>meant for us.</h1><p>A private reading room for daily poetry, notes, and words to remember.</p></div>';
  function envelope(letter) {
    return '<section class="stationery"><div class="stationery-art" aria-hidden="true"><div class="letter-object">'+
      '<div class="envelope-back"></div><span class="stationery-paper"><span class="ur">سخن</span><i></i><i></i></span><div class="envelope-pocket"></div><div class="envelope-flap"></div><span class="wax-seal">✿</span></div>'+
      '<span class="paper-bloom bloom-one">✿</span><span class="paper-bloom bloom-two">✦</span></div>'+
      '<div class="stationery-copy"><p class="issue-date">'+esc(dateLabel(data.day))+'</p><h2>Through My Eyes</h2>'+
      '<p>'+(letter?'A little piece of the poetry I love, for you.':'Your next poetry letter will appear here when it’s ready.')+'</p>'+
      (letter?action('open',letter.sentAt?'Open your new letter':'Open today’s letter','primary',letterKey(letter)):'')+'</div></section>';
  }
  function welcome() {
    const hour=new Date().getHours();
    const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
    const letter=data.letters.find(item=>item.day===data.day);
    return '<h1>'+greeting+',<br><em>'+esc(data.name)+'.</em></h1>'+
      (data.role==='reader'&&letter?
        '<div class="welcome-letter">'+action('open',letter.sentAt?'Open your new letter':'Open today’s letter','outline',letterKey(letter))+'</div>':
        '<p>Which verse is on your mind today?</p>');
  }
  function personalHome() {
    if (!data) return '';
    return '<section class="personal-home">'+
      (data.role==='reader'?envelope(data.letters.find(letter=>letter.day===data.day),true)+
        '<div class="learning-actions">'+[
          ['focus-query','Look up a word','book'],['ask-shair','Explain a shair','search'],
          ['voice','Something I heard','mic'],['image','Read a screenshot','image'],
          ['flash','Learn a word','layers','0'],['daily-jump','More poetry','shuffle']
        ].map(([id,label,symbol,value])=>'<button type="button" data-action="'+id+'" data-value="'+(value || '')+'">'+glyph(symbol)+'<span>'+label+'</span></button>').join('')+'</div><div class="garden-link">'+action('book','Our 100 Days of Poetry','text-button')+' '+action('garden','Little Poetry Garden','text-button')+'</div><details class="poetry-basics"><summary>What is a shair?</summary><p>A shair is a pair of poetic lines that form a thought together. A ghazal is a poem made of several ashaar. Its couplets often stand on their own, with a shared rhyme and sometimes a repeated phrase.</p></details>':
        '<div class="studio-strip"><span>'+glyph('book')+' Your poetry desk</span>'+action('anthology','All-time favorites','outline')+action('book','Our 100 Days of Poetry','outline')+'<a class="outline" href="#our-sukhan">Daily selections</a></div>')+'</section>';
  }
  function letterView(letter, preview=false) {
    const entry=letter.entry;
    const key=letterKey(letter);
    const catalogEntry=lookup(entry.urdu || '').entry;
    const poet=Object.values(byId).find(item=>item.type==='poet'&&item.title===entry.poet);
    return '<article tabindex="-1" class="letter-page'+(animated&&!preview?' letter-reveal':'')+'"><header class="letter-mast"><span class="kicker">'+(preview?'Selection preview':esc(entry.category || 'From my favorites'))+'</span><span>'+esc(dateLabel(letter.day))+'</span></header>'+
      '<div class="letter-flower" aria-hidden="true"><span>✿</span></div><p class="verse ur" dir="rtl" lang="ur">'+(preview?esc(entry.urdu):renderVerse(entry.urdu,catalogEntry?.terms))+'</p>'+
      (preview?'':'<div class="letter-listen">'+action('listen','Listen to the shair','outline',key)+'</div>')+
      '<p class="letter-credit">'+(entry.poet?esc(entry.poet)+(entry.source?'':' · attribution unverified'):'Unknown author')+
      (supportedSource(entry.source)?' · <a class="source" href="'+esc(entry.source)+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':'')+'</p>'+
      (entry.roman?'<p class="letter-roman">'+esc(entry.roman)+'</p>':'')+
      '<section><h3>What it means</h3><p>'+esc(entry.meaning)+'</p>'+
        (preview?'':action('listen-meaning','Listen to the meaning','text-button',key))+'</section>'+
      (entry.romanMeaning?'<details><summary>Simple Roman Urdu</summary><p>'+esc(entry.romanMeaning)+'</p></details>':'')+
      (entry.lines?'<details><summary>Line by line</summary><p>'+esc(entry.lines)+'</p></details>':'')+
      (entry.detail?'<details><summary>The feeling behind it</summary><p>'+esc(entry.detail)+'</p></details>':'')+
      (entry.vocabulary?'<details><summary>Little words to remember</summary><div class="word-index">'+entry.vocabulary.split('\n').filter(Boolean).map((word,index)=>{
        const name=word.split(/ [—–] /u)[0];
        return preview?'<p>'+esc(word)+'</p>':action('word',name+(data.garden.includes(word)?' · learned':''),'chip',key+'/'+index);
      }).join('')+'</div></details>':'')+
      (supportedSource(entry.work)?'<p class="longer-work"><a class="source" href="'+esc(entry.work)+'" rel="noopener noreferrer" target="_blank">There is more to this story…</a></p>':'')+
      (entry.note?'<aside class="letter-note"><span class="kicker">A NOTE FROM '+esc(data.role==='editor'?data.name:data.colleague)+'</span><p>'+esc(entry.note)+'</p>'+
        (preview?'':action('listen-note','Listen to the note','text-button',key))+'</aside>':'')+
      (preview?'':(data.role==='editor'&&letter.reaction?'<p class="muted">♥ '+esc(data.colleague)+' reacted to this letter.</p>':'')+'<div class="actions">'+(data.role==='reader'?action('reaction',letter.reaction?'♥ Reacted':'♡ React','outline',key)+
        action('keep',letter.kept?'Saved in this room':'Keep this letter','outline',key):'')+
        (poet?'<button type="button" class="outline" data-action="entry" data-value="'+poet.id+'">View poet</button>':'')+
        (catalogEntry?.type==='shair'?'<button type="button" class="outline" data-action="entry" data-value="'+catalogEntry.id+'">Explore this verse</button>':'')+'</div>'+
        '<section class="letter-thread"><h3>Replies</h3>'+letter.replies.map(reply=>'<div class="letter-reply"><strong>'+esc(reply.role===data.role?data.name:data.colleague)+'</strong><p>'+esc(reply.text)+'</p></div>').join('')+
        '<form data-room-form="reply" data-day="'+esc(key)+'"><label class="room-field">Leave a reply or ask a question<textarea class="field" name="text" maxlength="1800" required></textarea></label><button class="primary">Send reply</button></form></section>')+
      '</article>';
  }
  function archive() {
    const items=data.letters.filter(letter=>!savedOnly||letter.kept);
    return '<section class="room-archive"><div class="section-head"><h2>Letter archive</h2>'+
      (data.role==='reader'?action('saved-only',savedOnly?'Show all letters':'Show saved letters','text-button'):'')+'</div>'+
      (items.length?items.map(letter=>'<button class="archive-row" data-room-action="open" data-room-value="'+esc(letterKey(letter))+'"><span>'+esc(dateLabel(letter.day))+(letter.sentAt?' · Extra letter':'')+'</span><span class="ur" lang="ur" dir="rtl">'+esc(letter.entry.urdu.split('\n')[0])+'</span>'+glyph('chevron')+'</button>').join(''):'<p class="muted">No letters to show yet.</p>')+'</section>';
  }
  function anthology() {
    const shelves=['All entries','Favorites','Words That Are Ours'];
    const entries=data.anthology.filter(item=>(shelf!=='Favorites'||item.favorite)&&(shelf!=='Words That Are Ours'||item.personal)&&
      (shelfKind==='All types'||item.kind===shelfKind)&&[item.original,item.annotation,item.group,item.editorial?.author,item.editorial?.meaning].join(' ').toLowerCase().includes(search.toLowerCase()));
    return '<section class="anthology"><header class="folio-cover"><span class="ur" aria-hidden="true">سخن</span><h1>'+esc(data.name)+'’s All‑Time Favorites</h1>'+
      '<p>Private anthology</p></header><div class="actions">'+shelves.map(name=>action('shelf',name,shelf===name?'primary':'outline',name)).join('')+
      action('seed','Import collection','text-button')+'</div><form class="folio-tools" data-room-form="shelf">'+
      text('query','Search verse, author, or meaning',{query:search})+select('kind','Literary form',['All types',...kinds],shelfKind)+'<button class="outline">Filter</button></form>'+
      '<div class="folio-entries">'+(entries.length?entries.map(item=>'<article class="folio-entry"><p dir="auto">'+esc(item.original)+'</p><small>'+esc([item.editorial?.author || 'Unknown author',item.kind,item.group,item.difficulty,item.similar?'Similar source entries':''].filter(Boolean).join(' · '))+'</small><div class="actions">'+
      action('annotate','Read & annotate','text-button',item.id)+action('approve','Prepare a letter','outline',item.id)+'</div></article>').join(''):'<p class="muted">No entries on this shelf. Import the original JSON or change the filters.</p>')+'</div></section>';
  }
  function garden() {
    return '<section class="garden-page"><div class="folio-cover"><span class="garden-sprig" aria-hidden="true"><i></i><b>✿</b></span><h1>Little Poetry Garden</h1><p>Words gathered from your letters.</p></div>'+
      (data.garden.length?'<ul class="garden-words">'+data.garden.map(word=>'<li><span aria-hidden="true">✿</span><p>'+esc(word)+'</p></li>').join('')+'</ul>':'<p class="muted">Open a letter and keep a word to begin.</p>')+'</section>';
  }
  function bookView(letter) {
    const pages=data.letters.filter(item=>item.page).sort((a,b)=>a.page-b.page);
    if (letter) {
      const index=pages.findIndex(item=>item.day===letter.day);
      return '<div class="book-reader"><nav class="book-pagination" aria-label="Book pages">'+
        (index>0?action('book-page','← Previous','outline',pages[index-1].day):'<span></span>')+
        '<span>Page '+letter.page+' of '+data.book.length+'</span>'+
        (index+1<pages.length?action('book-page','Next →','outline',pages[index+1].day):'<span></span>')+'</nav>'+
        letterView(letter)+ (data.role==='reader'?'<section class="result book-memory"><h2>Your memory</h2><p>Visible only to you.</p><form data-room-form="memory" data-day="'+letter.day+'">'+
          text('text','Memory',{text:letter.memory},true)+'<button class="primary">Save memory</button></form></section>':'')+'</div>';
    }
    return '<section class="poetry-book"><header class="book-jacket"><div class="book-illustration" aria-hidden="true"><span>Our</span><b>100</b><span>Days of Poetry</span><i>✿</i></div>'+
      '<div class="book-jacket-copy"><h1>Our 100 Days of Poetry</h1><p>One approved poem becomes one page.</p><progress max="'+data.book.length+'" value="'+pages.length+'" aria-label="Poetry book progress"></progress>'+
      '<p class="book-count">'+pages.length+' of '+data.book.length+' pages</p>'+
      (pages.length?action('book-page','Read the latest page','primary',pages.at(-1).day):'<p>Your first page will appear here after its letter is delivered.</p>')+'</div></header>'+
      (data.role==='editor'?'<p class="book-queue-note">'+data.book.available+' undelivered approvals. '+action('anthology','Choose poems for the book','text-button')+'</p>':'')+
      (pages.length?'<ol class="book-index">'+pages.map(item=>'<li>'+action('book-page','Page '+item.page+' · '+dateLabel(item.day),'text-button',item.day)+'</li>').join('')+'</ol>':'')+'</section>';
  }
  function editor() {
    return '<section class="room-editor result"><div class="section-head"><h2>Poetry desk</h2>'+action('new','New selection','primary')+'</div>'+
      '<div class="actions">'+action('anthology','All-time favorites')+action('book','100-day book')+action('import','Import poems')+action('catalog','Choose existing poetry')+action('publish','Deliver today’s letter')+'</div>'+
      (data.exhausted?'<p class="muted">No eligible selection is left for today. Add a selection or allow repetition.</p>':'')+
      '<form class="delivery-rules" data-room-form="rules"><label class="room-field">Delivery order<select class="field" name="mode">'+
      [['ordered','Collection order'],['random','Shuffle without repeats'],['priority','Priority first'],['theme','Match a theme'],['learning','Build reading confidence']].map(([id,title])=>'<option value="'+id+'"'+(data.rules.mode===id?' selected':'')+'>'+title+'</option>').join('')+
      '</select></label>'+text('theme','Theme',data.rules)+text('time','Delivery time',data.rules,false,'time')+'<label><input type="checkbox" name="repeat"'+(data.rules.repeat?' checked':'')+'> Allow repeats</label><button class="outline">Save delivery settings</button></form>'+
      (data.queue.length?'<ol class="room-queue">'+data.queue.map((entry,index)=>'<li><div><div class="ur" dir="rtl" lang="ur">'+esc(entry.urdu.split('\n')[0])+'</div><small>'+esc([entry.poet,entry.date,entry.theme,entry.forBook?'100-day book':'',entry.priority?'Priority':''].filter(Boolean).join(' · '))+'</small></div>'+
        '<div class="actions">'+action('edit','Edit','outline',entry.id)+(index?action('move','Move up','outline',entry.id):'')+action('remove','Remove','text-button',entry.id)+'</div></li>').join('')+'</ol>':'<p class="muted">Add the first shair to your collection.</p>')+'</section>';
  }
  function view() {
    if (loading && !data) return '<section class="startup" role="status" aria-busy="true"><div class="ur" dir="rtl" lang="ur">سخن</div>'+
      '<p>Every word, a world within.</p><span class="startup-stroke" aria-hidden="true"></span></section>';
    if (!data) return '<section class="private-gate">'+intro()+'<form class="result" data-room-form="signin"><h2>Enter the reading room</h2>'+
      '<label class="room-field">Private access key<input class="field" name="key" type="password" maxlength="256" required autocomplete="current-password"></label>'+
      '<p class="muted" role="status">'+esc(message)+'</p><button class="primary">Continue</button>'+
      (message?action('retry-room','Try again','text-button'):'')+'</form></section>';
    const letter=data.letters.find(item=>letterKey(item)===selected);
    const arrow=document.documentElement.dir==='rtl'?'→ ':'← ';
    const back=shelf==='Book'&&letter?action('book',arrow+'Book cover','text-button'):letter?action('back',arrow+'Letter archive','text-button'):
      shelf?action('back',arrow+'Reading room','text-button'):'<a href="#home" class="text-button">'+arrow+'Back to your world</a>';
    const html='<div class="our-room"><div class="room-toolbar">'+back+action('signout','Sign out','text-button')+'</div>'+
      (shelf?(shelf==='Garden'?garden():shelf==='Book'?bookView(letter):anthology()):letter?letterView(letter):
        '<div class="room-banner">'+intro()+'</div>'+(data.role==='reader'?envelope(data.letters.find(item=>item.day===data.day)):editor())+archive())+'</div>';
    if (letter) animated=false;
    return html;
  }
  function editorSheet(entry={}) {
    draft=entry;
    openSheet(entry.id?'Edit selection':'Prepare a selection','<form data-room-form="entry">'+
      text('urdu','Original Urdu verse',entry,true)+text('roman','Roman Urdu',entry,true)+text('poet','Poet',entry)+text('source','HTTPS source',entry,false,'url')+
      text('meaning','Simple English meaning',entry,true)+text('romanMeaning','Simple Roman Urdu',entry,true)+text('detail','The feeling behind it',entry,true)+text('lines','Line-by-line explanation',entry,true)+text('work','Complete work URL',entry,false,'url')+
      text('vocabulary','Difficult vocabulary',entry,true)+text('theme','Theme',entry)+text('note','Optional note in your own words',entry,true)+text('date','Schedule for a date',entry,false,'date')+select('category','Letter category',categories,entry.category)+select('difficulty','Reading level',difficulties,entry.difficulty)+
      (entry.anthologyId?'<label class="room-field"><span><input type="checkbox" name="forBook"'+(entry.forBook?' checked':'')+'> Approve for Our 100 Days of Poetry</span></label>':'')+
      '<label><input type="checkbox" name="priority"'+(entry.priority?' checked':'')+'> Priority selection</label><div class="actions">'+
      action('prepare','Look up verse')+action('preview','Preview')+'<button class="primary">Save selection</button></div><p class="muted" role="status"></p></form>');
  }
  function values(form) {
    const result=Object.fromEntries(new FormData(form));
    return { ...result, id:draft?.id, anthologyId:draft?.anthologyId, forBook:result.forBook==='on', priority:result.priority==='on' };
  }
  function review() {
    const ready=drafts.filter(item=>item.urdu?.trim()&&item.meaning?.trim());
    openSheet('Review imported poetry','<p>'+ready.length+' of '+drafts.length+' selections have a verse and meaning.</p>'+
      '<div class="import-review">'+drafts.map((entry,i)=>'<div><span class="ur" dir="rtl" lang="ur">'+esc(entry.urdu || '—')+'</span>'+
        '<small>'+esc(entry.meaning || 'Add a meaning after opening this item.')+'</small>'+action('review-item','Review','outline',i)+'</div>').join('')+'</div>'+
      '<form data-room-form="commit-import" class="actions"><button class="primary">Add reviewed selections</button></form>');
  }

  async function mutate(path, payload) {
    try { update(await api('private/'+path,payload)); }
    catch (error) {
      if (error.status===401) { update(null); message=error.message; render(); }
      throw error;
    }
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-room-action]');
    if (!button || button.disabled) return;
    const {roomAction:id,roomValue:value}=button.dataset;
    const current=data?.letters.find(letter=>letterKey(letter)===value);
    button.disabled=true;
    try {
      switch (id) {
        case 'retry-room': await refresh(); break;
        case 'open': {
          if (!current) break;
          const card=button.closest('.stationery');
          const route=location.hash;
          const mode=matchMedia('(prefers-reduced-motion: reduce)');
          if (card && !mode.matches) {
            card.classList.add('opening');
            await Promise.race([card.querySelector('.stationery-paper').getAnimations()[0]?.finished.catch(()=>{}) || Promise.resolve(),
              new Promise(resolve=>setTimeout(resolve,1100))]);
            if (route!==location.hash || !button.isConnected) break;
          }
          selected=value; shelf=''; animated=Boolean(card)&&!mode.matches;
          navigateToHome('our-sukhan'); render();
          window.scrollTo(0,0);
          requestAnimationFrame(()=>document.querySelector('.letter-page')?.focus({preventScroll:true}));
          break;
        }
        case 'back': selected=''; shelf=''; render(); break;
        case 'book': shelf='Book'; selected=''; navigateToHome('our-sukhan'); render(); window.scrollTo(0,0); break;
        case 'book-page': shelf='Book'; selected=value; animated=true; render(); window.scrollTo(0,0);
          document.querySelector('.letter-page')?.focus({preventScroll:true}); break;
        case 'anthology': shelf='All entries'; selected=''; navigateToHome('our-sukhan'); render(); break;
        case 'garden': shelf='Garden'; selected=''; navigateToHome('our-sukhan'); render(); break;
        case 'shelf': shelf=value; search=''; shelfKind='All types'; render(); break;
        case 'seed':
          openSheet('Import the original collection','<form data-room-form="seed"><label class="room-field">Original JSON file<input type="file" name="file" accept=".json,application/json" required></label><p>Every original entry and its checklist metadata stay in your private anthology.</p><button class="primary">Import privately</button><p role="status"></p></form>'); break;
        case 'annotate': {
          const item=data.anthology.find(item=>item.id===value);
          const review=item.editorial;
          const notes='<p><strong>'+esc(review?.author || 'Unknown author')+'</strong> '+
            (supportedSource(review?.source)?'<a class="source" href="'+esc(review.source)+'" target="_blank" rel="noopener noreferrer">Attribution source ↗</a>':'')+'</p>'+
            (review?.note?'<p>'+esc(review.note)+'</p>':'')+(review?.meaning?'<h3>Meaning</h3><p>'+esc(review.meaning)+'</p>':'')+
            (review?.detail?'<h3>Interpretation</h3><p>'+esc(review.detail)+'</p>':'');
          openSheet('Original source',notes+'<blockquote class="source-transcript" dir="auto">'+esc(item.original)+'</blockquote><form data-room-form="annotation" data-record="'+item.id+'">'+
            select('kind','Literary form',kinds,item.kind)+select('difficulty','Reading level',difficulties,item.difficulty)+text('group','Ghazal or collection title',item)+text('annotation','Private annotation',item,true)+
            '<label><input type="checkbox" name="favorite"'+(item.favorite?' checked':'')+'> Favorite</label><br><label><input type="checkbox" name="personal"'+(item.personal?' checked':'')+'> Words That Are Ours</label>'+
            '<details><summary>Original import metadata</summary><pre class="source-transcript">'+esc(JSON.stringify(item.raw,null,2))+'</pre></details><button class="primary">Save annotation</button></form>');
          break;
        }
        case 'approve': {
          const item=data.anthology.find(item=>item.id===value);
          const result=lookup(item.original);
          const prepared=result.entry?.type==='shair'&&!result.approximate&&!item.personal?entryDraft(result.entry):{urdu:item.original};
          const review=item.editorial;
          editorSheet({...prepared,...(review?{poet:review.author || '',source:review.source || '',meaning:review.meaning || prepared.meaning,
            detail:review.detail || prepared.detail}:{}),anthologyId:item.id,difficulty:item.difficulty});
          break;
        }
        case 'word': {
          const [day,index]=value.split('/');
          const letter=data.letters.find(item=>letterKey(item)===day);
          const word=letter.entry.vocabulary.split('\n').filter(Boolean)[Number(index)];
          openSheet('Little Poetry Garden','<p>'+esc(word)+'</p>'+(data.role==='reader'&&!data.garden.includes(word)?action('learn','Keep this word','primary',value):''));
          break;
        }
        case 'learn': {
          const [day,index]=value.split('/');
          const word=data.letters.find(item=>letterKey(item)===day).entry.vocabulary.split('\n').filter(Boolean)[Number(index)];
          await mutate('learn',{day,word}); closeSheet(); render(); announce('Word added to your garden.'); break;
        }
        case 'saved-only': savedOnly=!savedOnly; render(); break;
        case 'signout':
          await api('private/signout',{}); changes?.postMessage('signout'); ++generation; update(null); selected=''; shelf=''; draft=null; drafts=[]; closeSheet(); navigateToHome('home'); break;
        case 'new': editorSheet(); break;
        case 'edit': editorSheet(data.queue.find(entry=>entry.id===value)); break;
        case 'move': await mutate('move',{id:value}); render(); break;
        case 'remove':
          openSheet('Remove selection?','<p>Delivered letters stay in the archive.</p><div class="actions">'+action('confirm-remove','Remove selection','primary',value)+'</div>'); break;
        case 'confirm-remove': await mutate('remove',{id:value}); closeSheet(); render(); break;
        case 'publish': await mutate('publish',{}); render(); announce('Today’s letter is available.'); break;
        case 'listen': if (current) listenText(current.entry.urdu,{privateLetter:true,roman:current.entry.roman}); break;
        case 'listen-meaning': if (current) listenText(current.entry.meaning,{privateLetter:true}); break;
        case 'listen-note': if (current) listenText(current.entry.note,{privateLetter:true}); break;
        case 'reaction': await mutate('reaction',{day:value,reaction:!current.reaction}); render(); break;
        case 'keep': await mutate('keep',{day:value,kept:!current.kept}); render(); break;
        case 'catalog': {
          const options=catalogCandidates();
          openSheet('Choose poetry',options.map(entry=>'<div class="archive-row"><span>'+esc(entry.title)+'</span>'+action('pick','Use selection','outline',entry.id)+'</div>').join(''));
          break;
        }
        case 'pick': {
          const entry=catalogCandidates().find(item=>item.id===value);
          if (entry) editorSheet(entryDraft(entry));
          break;
        }
        case 'prepare': {
          const form=button.form;
          const input=values(form);
          const match=lookup(input.urdu).entry;
          if (match?.type!=='shair') throw new Error('No sourced match. You can complete the details yourself.');
          const prepared=entryDraft(match);
          for (const [key,value] of Object.entries(prepared)) if (!input[key]) form.elements[key].value=value;
          form.querySelector('[role=status]').textContent='Catalog details added. Check them before saving.';
          break;
        }
        case 'preview': {
          const input=values(button.form);
          openSheet('Letter preview',letterView({day:input.date || data.day,entry:input},true)+action('return-draft','Back to editing'));
          draft=input;
          break;
        }
        case 'return-draft': editorSheet(draft); break;
        case 'import':
          openSheet('Import poetry','<form data-room-form="import"><label class="room-field">Format<select name="format" class="field"><option value="text">Plain text · blank line between verses</option><option value="csv">CSV with headers</option><option value="json">JSON array</option><option value="image">Screenshot · online transcription</option></select></label>'+
            '<label class="room-field">Paste poems or data<textarea name="input" class="field" rows="6" dir="auto"></textarea></label><label class="room-field">Or choose a file<input name="file" type="file" accept=".txt,.csv,.json,image/*"></label>'+
            '<label><input type="checkbox" name="consent"> Allow Rowa’s AI Assistant to read this screenshot</label><div class="actions"><button class="primary">Review import</button></div><p class="muted" role="status"></p></form>'); break;
        case 'review-item': {
          const entry=drafts[Number(value)];
          editorSheet({...entry,importIndex:Number(value)});
          break;
        }
      }
    } catch (error) {
      const status=button.form?.querySelector('[role=status]');
      if (status) status.textContent=error.message;
      else announce(error.message);
    } finally { button.disabled=false; }
  });
  document.addEventListener('submit',async event=>{
    const form=event.target;
    const id=form.dataset.roomForm;
    if (!id) return;
    event.preventDefault();
    const submit=form.querySelector('button[type=submit], button:not([type])');
    const payload=Object.fromEntries(new FormData(form));
    if (submit) submit.disabled=true;
    try {
      if (id==='signin') {
        await api('private/signin',{key:payload.key}); await refresh(); selected='';
        if (data) { changes?.postMessage('signin'); navigateToHome('home'); }
      } else if (id==='shelf') {
        search=payload.query.trim(); shelfKind=payload.kind; render();
      } else if (id==='seed') {
        if (payload.file.size>3_500_000) throw new Error('Use the server-side seed for collections larger than 3.5 MB.');
        const collection=JSON.parse((await payload.file.text()).replace(/^\uFEFF/u,''));
        await mutate('seed-anthology',{collection}); closeSheet(); render(); announce('Original collection imported.');
      } else if (id==='annotation') {
        await mutate('annotate',{...payload,id:form.dataset.record,personal:payload.personal==='on',favorite:payload.favorite==='on'});
        closeSheet(); render();
      } else if (id==='entry') {
        const input=values(form);
        if (!input.urdu?.trim() || !input.meaning?.trim()) throw new Error('Add the original verse and a short meaning.');
        if (draft.importIndex!=null) { drafts[draft.importIndex]=input; review(); }
        else { await mutate('entry',input); closeSheet(); render(); }
      } else if (id==='rules') {
        await mutate('rules',{...payload,repeat:payload.repeat==='on'}); render(); announce('Delivery settings saved.');
      } else if (id==='memory') {
        await mutate('memory',{day:form.dataset.day,text:payload.text}); render(); announce('Memory saved.');
      } else if (id==='reply') {
        await mutate('reply',{day:form.dataset.day,text:payload.text}); render();
      } else if (id==='import') {
        if (payload.file.size>20_000_000) throw new Error('Choose a smaller file.');
        let input=payload.input;
        let format=payload.format;
        if (format==='image') {
          if (!form.elements.consent.checked) throw new Error('Confirm photo transcription to send this image to Rowa’s AI Assistant.');
          const response=await api('ocr',{image:await imageData(payload.file)});
          input=response.text; format='text';
        } else if (payload.file.size) {
          input=await payload.file.text();
        }
        if (input.length>260000) throw new Error('Split this file into smaller imports.');
        drafts=readDrafts(input.replace(/^\uFEFF/u,''),format).map(item=>({
          ...Object.fromEntries(columns.map(key=>[key,typeof item[key]==='string'?item[key]:''])),priority:item.priority===true
        }));
        if (!drafts.length || drafts.length>80) throw new Error('Review between 1 and 80 entries per import.');
        review();
      } else if (id==='commit-import') {
        const entries=drafts.filter(item=>item.urdu?.trim()&&item.meaning?.trim());
        if (!entries.length) throw new Error('Add a meaning to at least one selection.');
        if (entries.length!==drafts.length) throw new Error('Complete each imported selection before adding the collection.');
        await mutate('import',{entries}); drafts=[]; closeSheet(); render();
      }
    } catch (error) {
      const status=form.querySelector('[role=status]');
      if (status) status.textContent=error.message;
      else announce(error.message);
    } finally { if (submit) submit.disabled=false; }
  });
  return { view, welcome, personalHome, refresh, sendCouplet: id=>mutate('send-couplet',{id}),
    get checkingSession() { return loading && !data; },
    get deviceVoice() { return data?.deviceVoice===true; },
    hasSentCouplet: id=>Boolean(data?.letters.some(letter=>letter.id==='sent-'+data.day+'-'+id)), get active() { return Boolean(data); },
    get scene() { return [data?.role || (loading?'loading':'signin'),shelf,selected]; } };
}
