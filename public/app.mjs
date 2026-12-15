import { freshDeck, pageSize } from './browse.mjs';
import { words, poems, poets, references, topics, catalog, byId } from './catalog.mjs';
import { lookup, normalize, findTopic, moodForQuery, formForQuery, versesContaining } from './search.mjs';
import { createGarden } from './garden.mjs';
import { icon } from './icons.mjs';
import { load, persist, storageKey, record, saveEntry, removeSaved } from './storage.mjs';
import { openCard } from './card.mjs';
import { createRoom } from './room.mjs';
import { readingKey } from './voice-takes.mjs';
import { spokenUrdu } from './recital.mjs';
import { voiceDownloadsRemaining } from './personal-voice.mjs';
import { curate, grouped, dailyDeck, readingDay, selectVerses, eras, forms } from './reading.mjs';
import { recordings, spokenSource, tarannumSource } from './recitations.mjs';
import { practiceQuestion, practiceStreak, markPractice, chainLetter, baitChoices, baitOpening, baitReply } from './practice.mjs';
import { poetNotes } from './poet-notes.mjs';

const main=document.querySelector('#content');
const dialog=document.querySelector('#sheet');
const toast=document.querySelector('#toast');
let role;
let state=load(localStorage);
let page='home', active=null, pending=false, noMatch=null, approximate=false, depth=state.settings.depth;
let queryText='', topic='', libraryFilter='recent', collectionId='', librarySearch='', order='new';
let dailyMood='', dailyForm='shair';
let browseFilters={form:'',poet:'',era:''};
let readerDeck=[], readerEntry, readerOrigin, readerSwipe, readerSuppressClick=0;
let lesson={kind:'line',index:0,answer:null}, bait;
let requestId=0, toastTimer, aiAvailable=false, aiProvider=null, providerVoice=false, personalVoiceAvailable, recognition, installPrompt;
let recording, sheetRequest, scene, sceneAnimation, photoURL, playbackURL, statusRequest, personalVoiceWorker;
let lookupNotice='', onlineExplanation=null;
let followup='', followupQuestion='';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const mountGarden=createGarden(reducedMotion,dialog,announce);
const day=readingDay();
const wordVerses=word=>{
  const direct=versesContaining(word.urdu);
  return selectVerses().filter(entry=>direct.includes(entry) || Object.values(entry.terms || {}).includes(word.id));
};
const verseWords=new Set([...poems,...references].flatMap(v=>Object.values(v.terms||{})));
const literary=w=>!w.archive || (w.part==='Noun' && w.urdu.length>=4 && !['دنیا','پانی','لڑکا','لڑکی','کھانا','کپڑا','روٹی'].includes(w.urdu));
const dailyWords=words.filter(w=>literary(w)&&verseWords.has(w.id)&&!w.title.includes('-e-'));
const dailyWord=dailyWords[day%dailyWords.length];

const nav=[['home','Home'],['discover','Discover'],['our-sukhan','Our Sukhan'],['library','Library'],['words','Words'],['settings','Settings']];
const mobileNav=[['home','Home','home'],['discover','Discover','discover'],['library','Library','library'],['words','Words','book']];
const labels={word:'Word',...Object.fromEntries(forms),poet:'Poet',question:'Literary question'};
const assistantName='Rowa’s AI Assistant';
const askAssistant='Ask '+assistantName;
const assistantThinking=assistantName+' is thinking…';
const readingScripts=[['all','All'],['urdu','Urdu'],['roman','Roman Urdu'],['translation','Translation']];
const voiceClips=new Map();
const searchExamples=['Search a word, verse, or feeling','Type a line you half remember','A couplet about waiting','A line about the moon and loneliness','Dil-e-nadaan tujhe hua kya hai'];
const smallExamples=['Search poetry…','A verse on love','Waiting','Moonlight','Dil-e-nadaan'];
let searchExample=0;
const searchPrompt=()=>matchMedia('(max-width: 460px), (min-width: 781px) and (max-width: 995px)').matches?
  smallExamples[searchExample]:searchExamples[searchExample];
const urduLabels={
  Home:'گھر',Search:'تلاش',Discover:'دریافت',Library:'کتب خانہ',Words:'الفاظ',Settings:'ترتیبات','Our Sukhan':'ہمارا سخن',
  'The Daily Page':'آج کا ورق','More poetry':'مزید شاعری','Start again':'دوبارہ شروع کریں',Listen:'سنیں',
  'Listen in Urdu':'اردو میں سنیں','Listen to the shair':'شعر سنیں','Read full screen':'پورے پردے پر پڑھیں',
  'Reading mode':'مطالعہ','Close reading mode':'مطالعہ بند کریں',Previous:'پچھلا',Next:'اگلا',
  Interpretation:'تشریح',Translation:'ترجمہ',Urdu:'اردو','Roman Urdu':'رومن اردو',All:'سب',
  'Browse poetry':'شاعری دیکھیں','Any mood':'ہر کیفیت','All forms':'تمام اصناف','All poets':'تمام شاعر','All eras':'تمام ادوار',
  Mood:'کیفیت',Form:'صنف',Poet:'شاعر',Era:'دور','Word story':'لفظ کی کہانی','Pronounce':'تلفظ سنیں',
  'Make a poetry card':'شاعری کا کارڈ بنائیں','Your Library':'آپ کا کتب خانہ','Currently reading':'زیرِ مطالعہ',
  Journal:'روزنامچہ',Learn:'سیکھیں',Midnight:'نصف شب','Save to library':'کتب خانے میں محفوظ کریں','Remove from library':'کتب خانے سے ہٹائیں',
  'Type a line you half remember':'کوئی ادھورا یاد آیا مصرع لکھیں','Search poetry…':'شاعری تلاش کریں…'
};
const translated=label=>state.settings.interface==='urdu'&&Object.hasOwn(urduLabels,label)?urduLabels[label]:label;
const escape=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const ur=(value,cls='')=>'<span dir="rtl" lang="ur" class="ur '+cls+'">'+escape(value)+'</span>';
const btn=(action,label,look='outline',symbol='',value='')=>'<button type="button" class="'+look+'" data-action="'+action+'" data-value="'+escape(value)+'">'+(symbol?icon(symbol,17):'')+escape(translated(label))+'</button>';
const mini=(action,label,symbol,value='',saved=false)=>'<button type="button" class="icon-button'+(saved?' is-saved':'')+'" aria-label="'+escape(label)+'" title="'+escape(label)+'" data-action="'+action+'" data-value="'+escape(value)+'">'+icon(symbol,18)+'</button>';
const entryFor=id=>Object.hasOwn(byId,id) ? byId[id] : state.saved[id]?.entry || Object.values(state.history).find(row=>row.entry.id===id)?.entry || (active?.id===id?active:null);
const favorite=entry=>{
  const saved=Boolean(state.saved[entry.id]);
  const label=translated(saved?'Remove from library':'Save to library');
  return '<button type="button" class="icon-button favorite'+(saved?' is-saved':'')+'" data-action="favorite" data-value="'+escape(entry.id)+
    '" aria-pressed="'+saved+'" aria-label="'+escape(label)+'" title="'+escape(label)+'">'+icon('heart',18)+'</button>';
};
const listTitle=(label,inner='')=>'<div class="section-head"><h2>'+escape(translated(label))+'</h2>'+inner+'</div>';
const source=(url,label)=>url?.startsWith('https://')?'<a class="source" href="'+escape(url)+'" rel="noopener noreferrer" target="_blank">'+escape(label)+' ↗</a>':'';
const hint=(title,message)=>'<div class="empty"><strong>'+escape(title)+'</strong><p>'+escape(message)+'</p></div>';
const heading=(title,message='')=>'<div class="page-head"><h1>'+escape(translated(title))+'</h1>'+(message?'<p>'+escape(message)+'</p>':'')+'</div>';

const room=createRoom({
  render:()=>{
    if (page==='home' && document.activeElement?.id==='query') {
      mountGarden(main.querySelector('.garden-slot'),room.active,room.checkingSession);
      return;
    }
    if (page==='our-sukhan' || ['home','results','library','learn','words'].includes(page) && document.activeElement?.id!=='query') render(); },
  profile: nextRole=>{
    if (role===nextRole) return;
    role=nextRole;
    voiceClips.clear();
    lesson={kind:'line',index:0,answer:null};
    bait=null;
    clearTimeout(toastTimer);
    toast.textContent='';
    state=load(localStorage,role);
    if (role) document.documentElement.dataset.profile=role;
    else delete document.documentElement.dataset.profile;
    if(active && !Object.hasOwn(byId,active.id)) active=null;
    theme();
  },
  api, announce, openSheet:showSheet, closeSheet, imageData, navigateToHome:navigate, listenText, renderVerse:tagged,
  catalogCandidates:()=>[...new Map([...Object.values(state.saved),...recentRows().map(([,entry])=>entry)].map(row=>row.entry)
    .concat(poems).filter(entry=>entry.type==='shair').map(entry=>[entry.id,entry])).values()]
});
function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toastTimer=setTimeout(()=>toast.textContent='',3300);
}
function commit() {
  try { persist(localStorage,state,role); return true; }
  catch { announce('Device storage is unavailable. Export your library before closing.'); return false; }
}
function tintBrowser() {
  document.querySelector('meta[name="theme-color"]').content=page==='home'?(role?'#201633':'#173338'):getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
}
function theme() {
  const dark=state.settings.theme==='dark' || state.settings.theme==='system' && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.documentElement.dir=state.settings.interface==='urdu'?'rtl':'ltr';
  document.documentElement.style.setProperty('--urdu-scale',state.settings.urduSize);
  document.documentElement.style.setProperty('--urdu-leading',state.settings.urduSpacing);
  tintBrowser();
  document.querySelector('.appearance').innerHTML=icon(dark?'sun':'moon',19);
  const settingsLink=document.querySelector('.mobile-settings');
  settingsLink.innerHTML=icon('settings',19);
  settingsLink.setAttribute('aria-label',translated('Settings'));
}
function navigate(name) {
  if (location.hash!=='#'+name) location.hash=name;
  else startPage(name);
}
function startPage(name) {
  page=name==='learn'||nav.some(([id])=>id===name)?name:'home';
  if(page==='discover'||page==='words') nextEdition(page);
  if (page!=='discover') topic='';
  if (dialog.open) closeSheet();
  if (page==='our-sukhan') room.refresh();
  ++requestId;
  render();
  window.scrollTo(0,0);
}
function searchForm(examples=false) {
  return '<div class="search-wrap"><form class="search-form" id="search-form" role="search">'+icon('search',21)+
    '<input id="query" name="query" type="search" dir="auto" autocomplete="off" maxlength="500" required aria-label="Search a word, a shair, or a feeling" placeholder="'+escape(translated(examples && state.settings.interface==='english'?searchPrompt():'Search poetry…'))+'" value="'+escape(page==='results'?queryText:'')+'">'+
    mini('voice','Dictate in Urdu','mic')+mini('image','Search a photo','image')+
    '<button type="submit" class="primary" aria-label="Search with '+assistantName+'" aria-describedby="search-privacy"><span>'+translated('Search')+'</span>'+icon('arrow',16)+'</button></form>'+
    '<div class="search-scope"><span id="search-privacy">Search with '+assistantName+'.</span>'+btn('catalog-search','Catalog only','text-button')+
    (examples?btn('paste','Paste','text-button','copy'):'')+'</div>'+
    '<div class="examples">'+btn('ask-ai',askAssistant,'chip ai-trigger','stars')+
    (examples?['Ishq','Intezaar','Watan'].map(mood=>btn('topic',mood,'chip','',mood)).join(''):'')+'</div></div>';
}
function poetryCard(entry,label='Shair of the day') {
  return '<article class="poetry-card"><div class="card-top"><div class="kicker">'+icon('book',15)+' '+label+'</div><div class="poetry-card-actions">'+
    btn('speak','Listen','outline daily-listen','sound',entry.id)+favorite(entry)+'</div></div>'+
    '<p class="verse ur" lang="ur" dir="rtl">'+tagged(entry.urdu,entry.terms)+'</p><div class="card-foot"><span class="poet-credit">'+escape(byId[entry.poet].title)+'</span>'+
    '<div class="actions">'+btn('reading','Read full screen','text-button','book',entry.id)+btn('entry','Interpretation','text-button','arrow',entry.id)+'</div></div></article>';
}
function filterSelect(group,name,label,value,choices) {
  return '<label class="poetry-filter"><span>'+escape(translated(label))+'</span><select class="field" data-'+group+'="'+name+'">'+
    choices.map(([key,title])=>'<option value="'+escape(key)+'"'+(key===value?' selected':'')+'>'+escape(translated(title))+'</option>').join('')+'</select></label>';
}
const moods=topics.map(([id,,label])=>[id,id+' · '+label]);
function dailyReading() {
  const today=readingDay();
  const items=dailyDeck(today,{mood:dailyMood,form:dailyForm},state.settings.personal?state.saved:{});
  const key=dailyForm+'-'+dailyMood;
  const position=state.daily.day===today?Math.min(state.daily.positions?.[key] || 0,Math.max(0,items.length-1)):0;
  return {today,items,key,position,entry:items[position]};
}
function dailyPage() {
  const {items,position,entry}=dailyReading();
  return '<section class="section" id="daily-page" aria-label="The Daily Page">'+
    '<div class="section-head"><h2>'+icon('sunrise',32)+escape(translated('The Daily Page'))+'</h2><div class="poetry-filters">'+
    filterSelect('daily','mood','Mood',dailyMood,[['','Any mood'],...moods])+
    filterSelect('daily','form','Form',dailyForm,[['','All forms'],...forms])+'</div></div>'+
    '<div class="feature-grid"><div class="daily-edition">'+
    (entry?poetryCard(entry,position===0&&!dailyMood&&dailyForm==='shair'?'Shair of the day':labels[entry.type]+(entry.excerpt?' excerpt':'')):
      hint('This pairing has no verses yet','Change the mood or form to see more.'))+
    '<div class="daily-next">'+(items.length>1?btn('daily-next',position<items.length-1?'More poetry':'Start again','primary','arrow'):'')+
    '<span class="muted" role="status">'+(items.length?(position+1)+' of '+items.length+' selections':'')+'</span></div></div>'+
    wordCard(dailyWord)+'</div></section>';
}
function wordCard(entry) {
  const example=wordVerses(entry)[0];
  return '<article class="word-card"><div class="card-top"><div class="kicker">'+icon('spark',15)+' Word of the day</div>'+btn('speak','Listen','outline daily-listen','sound',entry.id)+'</div>'+
    '<div class="word-main"><div><h3>'+escape(entry.title)+'</h3><small>'+escape(entry.origin?entry.origin+' origin':entry.part||'')+'</small></div>'+ur(entry.urdu)+'</div>'+
    '<p class="meaning">'+escape(entry.meaning)+'</p><p class="muted">'+escape(entry.pronunciation || entry.title)+'</p>'+
    (example?'<p class="word-example">'+ur(example.urdu.split('\n')[0])+'</p>'+btn('entry','Read the example shair','text-button','arrow',example.id):'')+
    '<div class="card-foot">'+btn('word-sheet','Word story','text-button','book',entry.id)+mini('share','Share word card','share',entry.id)+favorite(entry)+'</div></article>';
}
let wordDeck=words, poemDeck=selectVerses(), poetDeck=poets;
let indexPage=0, shelfTab='Poetry', wordFilter='';
function nextEdition(name){
  let store;
  try{store=localStorage;}catch{}
  const key='sukhan-edition-'+name;
  indexPage=0;
  if(name==='words'){
    wordFilter='';
    wordDeck=freshDeck(words.filter(literary),key,store).concat(words.filter(w=>!literary(w)));
  }else{
    shelfTab='Poetry';
    const pool=selectVerses();
    const singles=freshDeck(pool.filter(p=>p.type==='shair'),key+'-singles',store);
    const rest=freshDeck(pool.filter(p=>p.type!=='shair'),key,store);
    poemDeck=[...singles,...rest];
    poetDeck=freshDeck(poets,key+'-poets',store);
  }
}
function pageLinks(count) {
  const pages=Math.ceil(count/pageSize);
  if(pages<2)return '';
  return '<div class="page-links">'+(indexPage?mini('page-back','Previous page','chevron'):'')+
    '<span>Page '+(indexPage+1)+' of '+pages+'</span>'+
    (indexPage+1<pages?mini('page-forward','Next page','chevron'):'')+'</div>';
}
function pageOf(rows,display) {
  const start=indexPage*pageSize;
  return '<div class="index-meta" tabindex="-1"><span role="status">'+(start+1)+'–'+Math.min(start+pageSize,rows.length)+' of '+rows.length.toLocaleString('en')+'</span>'+pageLinks(rows.length)+'</div>'+
    '<div class="index-lines">'+rows.slice(start,start+pageSize).map(display).join('')+'</div>'+pageLinks(rows.length);
}
function wordResults(){
  const needle=normalize(wordFilter);
  const rows=needle?wordDeck.filter(w=>normalize([w.urdu,w.title,w.meaning,...(w.aliases||[])].join(' ')).includes(needle)):wordDeck;
  return rows.length?pageOf(rows,w=>entryRow(w,w.meaning)):hint('No words found','Try a shorter spelling or search in Urdu.');
}
function wordsPage() {
  const w=wordDeck[0];
  return '<section class="edition-index word-index"><header class="folio-title"><h1>'+translated('Words')+'</h1>'+
    '<div class="actions"><a class="primary" href="#learn">'+icon('layers',17)+' Learn and play</a>'+btn('flash','Flashcards','outline','book','0')+'</div></header>'+
    '<article class="keepsake"><button class="plate-title" data-action="entry" data-value="'+w.id+'">'+ur(w.urdu)+'<span>'+escape(w.title)+'</span></button>'+
    '<p>'+escape(w.meaning)+'</p><div class="plate-actions">'+btn('speak','Listen','outline','sound',w.id)+favorite(w)+btn('entry','Explore word','text-button','arrow',w.id)+'</div></article>'+
    '<div class="folio-tools"><label class="index-search">'+icon('search',20)+'<input type="search" dir="auto" id="word-filter" aria-label="Filter words by Urdu, Roman Urdu or meaning" placeholder="Find a word…" value="'+escape(wordFilter)+'"></label>'+
    btn('reshuffle','Fresh words','outline','shuffle')+'</div><div id="word-results">'+wordResults()+'</div></section>';
}
function tile([name,urdu,english]) {
  return '<button class="topic" type="button" data-action="topic" data-value="'+name+'"><span><strong>'+name+'</strong><small>'+english+'</small></span>'+ur(urdu)+'</button>';
}
function entryRow(entry,description='',extra='') {
  return '<div class="entry-row"><button type="button" class="entry-open" data-action="entry" data-value="'+escape(entry.id)+'"><span><strong>'+escape(entry.title)+'</strong><small>'+escape(description || (byId[entry.poet]?.title || labels[entry.type]))+'</small></span>'+
    (entry.urdu?ur(entry.urdu.split('\n')[0].replace(/(.{32}).{8,}/u,'$1…')):'')+icon('chevron',16)+'</button>'+extra+'</div>';
}
const recentRows=()=>Object.entries(state.history).sort(([,a],[,b])=>b.date.localeCompare(a.date));
function picks() {
  if (!state.settings.personal) return [];
  const known=[...Object.values(state.saved),...recentRows().slice(0,10).map(([,row])=>row)].map(row=>row.entry);
  const counts=new Map();
  for (const entry of known) for (const tag of [...entry.tags,entry.poet].filter(Boolean)) counts.set(tag,(counts.get(tag)||0)+1);
  return catalog.filter(entry=>!known.some(item=>item.id===entry.id)).map(entry=>({entry,points:[...entry.tags,entry.poet].reduce((sum,tag)=>sum+(counts.get(tag)||0),0)}))
    .filter(item=>item.points).sort((a,b)=>b.points-a.points).slice(0,3).map(item=>entryRow(item.entry)).join('');
}
function home() {
  const recents=recentRows().slice(0,3).map(([,row])=>entryRow(row.entry,row.query)).join('');
  const saved=Object.values(state.saved).filter(row=>row.entry.type==='shair').slice(-3).reverse().map(row=>entryRow(row.entry)).join('');
  const recommended=picks();
  const welcome=room.active?room.welcome():state.settings.interface==='urdu'?
    '<h1 class="ur" lang="ur" dir="rtl">ہر لفظ میں <br>ایک دنیا</h1><p class="ur" lang="ur">کوئی لفظ، شعر یا شاعر تلاش کریں۔</p>':
    '<h1>Every word,<br><em>a world within.</em></h1><p>Find the meaning of a word, a half-remembered verse, or a poet you love.</p>';
  return '<section class="overture"><div class="garden-slot"></div><div class="shell overture-content">'+
    '<div class="overture-title">'+welcome+'</div>'+searchForm(true)+'</div></section>'+
    (room.active?room.personalHome():'')+
    dailyPage()+
    '<section class="section">'+listTitle('Explore by Feeling',btn('all-topics','All themes','text-button','arrow'))+'<div class="tiles">'+topics.slice(0,4).map(tile).join('')+'</div></section>'+
    (recents||saved?'<div class="short-grid"><section class="section">'+listTitle('Recently searched')+'<div class="entry-list">'+(recents||hint('Your journal is ready','Your next search will appear here.'))+'</div></section>'+
      '<section class="section">'+listTitle('Recently saved')+'<div class="entry-list">'+(saved||hint('Save a favorite verse','Bookmark a shair to keep it close.'))+'</div></section></div>':'')+
    (recommended?'<section class="section">'+listTitle('For you')+'<div class="entry-list">'+recommended+'</div></section>':'');
}
function filteredPoems(){
  const {poet,form,era}=browseFilters;
  const rank=items=>curate(items,state.settings.personal?state.saved:{});
  if(!(topic||poet||form||era))return rank(poemDeck);
  const matches=new Set(selectVerses({mood:topic,...browseFilters}));
  return rank(poemDeck.filter(p=>matches.has(p)));
}
function verseListing(entry){
  const poet=byId[entry.poet];
  return '<div class="listed-verse"><button type="button" data-action="entry" data-value="'+entry.id+'">'+
    ur(entry.urdu)+'<span class="byline">'+(entry.archive?'Ghazal · ':entry.type==='shair'?'Shair · ':'')+escape(poet.title)+'</span></button>'+favorite(entry)+'</div>';
}
function discover() {
  const entries=filteredPoems();
  const tabs=['Poetry','Poets','Themes','Recitations'];
  const feature=shelfTab==='Poets'?poetDeck[0]:entries[0];
  let body='';
  if(shelfTab==='Themes')body='<div class="tiles">'+topics.map(tile).join('')+'</div>';
  if(shelfTab==='Recitations')body='<section class="result recording-shelf"><h2>Recitations</h2><div class="actions">'+
    btn('recordings','Taht-ul-lafz · 35 ghazals','outline','sound')+source(tarannumSource,'Tarannum · Jashn-e-Rekhta performance')+'</div></section>';
  if(shelfTab==='Poets')body=pageOf(poetDeck,p=>entryRow(p,p.dates));
  if(shelfTab==='Poetry')body='<div class="poetry-filters">'+
    filterSelect('browse','mood','Mood',topic,[['','Any mood'],...moods])+
    filterSelect('browse','form','Form',browseFilters.form,[['','All forms'],...forms])+
    filterSelect('browse','poet','Poet',browseFilters.poet,[['','All poets'],...poets.map(poet=>[poet.id,poet.title]).sort((a,b)=>a[1].localeCompare(b[1]))])+
    filterSelect('browse','era','Era',browseFilters.era,[['','All eras'],...eras])+'</div>'+
    (entries.length?pageOf(entries,verseListing):
      hint('No verses match these filters','Try another mood, form, poet, or era.')+btn('all-topics','Clear filters'));
  const portrait=shelfTab==='Poets';
  return '<section class="edition-index discovery"><header class="folio-title"><h1>'+translated('Discover')+'</h1>'+searchForm()+'</header>'+
    ((portrait||shelfTab==='Poetry')&&feature?'<article class="keepsake">'+
      '<button type="button" class="plate-title" data-action="entry" data-value="'+feature.id+'">'+ur(feature.urdu)+
      '<span>'+escape(portrait?feature.title:byId[feature.poet].title)+'</span></button>'+
      '<div class="plate-actions">'+(portrait?btn('entry','Meet the poet','outline','book',feature.id):
      btn('speak','Listen','outline','sound',feature.id)+favorite(feature)+btn('reading','Read','text-button','book',feature.id))+'</div></article>':'')+
    '<div class="folio-tools"><div class="folio-tabs" role="group" aria-label="Browse by">'+tabs.map(tab=>
      '<button type="button" data-action="browse-tab" data-value="'+tab+'" aria-pressed="'+(shelfTab===tab)+'">'+escape(translated(tab))+'</button>').join('')+
    '</div>'+(portrait||shelfTab==='Poetry'?btn('reshuffle',portrait?'Fresh poets':'Fresh poetry','outline','shuffle'):'')+'</div>'+body+
    (shelfTab==='Poetry'?'<div class="actions">'+btn('random','Surprise me','text-button','shuffle')+'</div>':'')+'</section>';
}
function tagged(text,terms) {
  return text.split(/([\p{L}\p{M}\u200c\u200d]+)/u).map(part=>{
    if (!/\p{Script=Arabic}/u.test(part)) return escape(part);
    const id=terms?.[part];
    return btn(id?'word-sheet':'word-token',part,'term','',id || part);
  }).join('');
}
function readingText(entry) {
  const script=state.settings.readingView;
  return (script==='all'||script==='urdu'?'<div class="verse ur" dir="rtl" lang="ur">'+tagged(entry.urdu,entry.terms)+'</div>':'')+
    (entry.roman && (script==='roman'||(script==='all'&&state.settings.roman))?'<p class="roman" lang="ur-Latn" dir="ltr">'+escape(entry.roman)+'</p>':'')+
    (entry.archive && script==='translation'?'<p class="reader-translation" dir="ltr">'+escape(entry===active && onlineExplanation?.meaning || 'Vocabulary · '+entry.meaning)+'</p>'+btn('explain-verse','Explain this shair','outline','stars',entry.id):
    !entry.archive && entry.meaning && (script==='all'||script==='translation')?'<p class="reader-translation" lang="en" dir="ltr">'+escape(entry.meaning)+'</p>':'');
}
function scriptsBar() {
  return '<div class="tabs script-options" aria-label="Reading script">'+readingScripts.map(([id,label])=>
    '<button type="button" class="chip" data-action="reading-script" data-value="'+id+'" aria-pressed="'+(state.settings.readingView===id)+'">'+escape(translated(label))+'</button>').join('')+'</div>';
}
function readingView() {
  const index=readerDeck.indexOf(readerEntry);
  const poet=byId[readerEntry.poet]?.title || '';
  return '<div class="reader-toolbar">'+btn('reading-close','Close reading mode','text-button','close')+
    '<span class="muted">'+(index+1)+' / '+readerDeck.length+'</span></div>'+
    '<article class="reader-plate" aria-label="Poetry reading">'+
    '<h1 class="visually-hidden">'+escape(readerEntry.title)+'</h1><div class="reader-ornament" aria-hidden="true">✧</div>'+readingText(readerEntry)+
    '<p class="reader-credit">'+escape(poet)+'</p></article>'+
    '<div class="reader-controls">'+scriptsBar()+'<div class="actions">'+
    (index>0?btn('reading-step','Previous','outline','',-1):'')+btn('speak','Listen','outline','sound',readerEntry.id)+
    (index+1<readerDeck.length?btn('reading-step','Next','outline','arrow',1):'')+'</div></div>';
}
function showReader(entry,deck=selectVerses()) {
  if (!deck.includes(entry)) deck=[entry,...deck];
  readerEntry=entry;
  readerDeck=deck;
  ++requestId;
  page='reader';
  render();
}
function stepReader(step) {
  const next=readerDeck[readerDeck.indexOf(readerEntry)+step];
  if (!next) return;
  readerEntry=next;
  history.replaceState(history.state,'','#read/'+next.id);
  render();
  window.scrollTo(0,0);
  main.querySelector('[data-action="reading-step"][data-value="'+step+'"]')?.focus({preventScroll:true});
}
function extended(title,value) {
  return value?.length?'<details><summary>'+title+'</summary><p>'+escape(Array.isArray(value)?value.join(' · '):value)+'</p></details>':'';
}
function related(entry,entries) {
  const items=entries.filter(item=>item.id!==entry.id).slice(0,5);
  return items.length?'<section class="result"><h2>Related reading</h2><div class="entry-list">'+items.map(item=>entryRow(item)).join('')+'</div></section>':'';
}
function poetFeatures(entry) {
  const notes=poetNotes[entry.id];
  const selections=grouped(selectVerses({poet:entry.id}));
  const similar=poets.filter(item=>item!==entry).map(item=>({
    item,common:item.tags.filter(tag=>entry.tags.includes(tag))
  })).filter(item=>item.common.length).sort((a,b)=>b.common.length-a.common.length).slice(0,3);
  return (notes?'<section class="result poet-timeline"><h2>Life and work</h2><ol>'+
    notes.events.map(([year,event])=>'<li><span>'+escape(year)+'</span><p>'+escape(event)+'</p></li>').join('')+'</ol>'+
    source(notes.source,'Biography source')+'</section>':'')+
    '<section class="result"><h2>Where to start</h2><div class="entry-list">'+selections.slice(0,5).map(item=>entryRow(item)).join('')+'</div>'+
      (notes?.feature?'<p>'+source(notes.feature[1],notes.feature[0]+' and other ghazals')+'</p>':'')+
      (selections.length?btn('poet-index','Browse all '+selections.length+' selections','outline','book',entry.id):'')+
      (entry.archive?source(entry.source,'Urdu Wikisource'):source(entry.source+'/couplets','More couplets at Rekhta'))+'</section>'+
    (similar.length?'<section class="result"><h2>Poets you might like</h2><div class="entry-list">'+
      similar.map(({item,common})=>entryRow(item,common.join(' · '))).join('')+'</div></section>':'');
}
function sendAsLetter(entry) {
  if (role!=='editor' || (entry.type!=='shair' && !(entry.archive && entry.type==='ghazal')) || !Object.hasOwn(byId,entry.id)) return '';
  return room.hasSentCouplet(entry.id)?'<span class="letter-sent" tabindex="-1" data-letter="'+escape(entry.id)+'">Sent to Roha today</span>':btn('send-couplet','Send as a letter to Roha','outline quick-letter','our-sukhan',entry.id);
}
function versesForWord(word,matches=versesContaining(word)) {
  if (!word || word.length>64 || normalize(word).split(' ').length>4) return '';
  return '<details class="result verse-examples"><summary>Shairs containing '+( /\p{Script=Arabic}/u.test(word)?ur(word):escape(word))+'</summary>'+
    (matches.length?'<div class="entry-list">'+matches.map(verse=>{
      const description=verse.type==='ghazal'?'Ghazal excerpt':byId[verse.poet]?.title;
      return '<div class="verse-example">'+entryRow(verse,description)+'<div class="actions">'+
        btn('speak','Listen in Urdu','text-button','sound',verse.id)+sendAsLetter(verse)+'</div></div>';
    }).join('')+'</div>':'<p>No matching verse in Sukhan yet.</p>')+
    '<a class="outline" href="https://www.rekhta.org/search/couplet?q='+encodeURIComponent(word)+'" target="_blank" rel="noopener noreferrer">Find more on Rekhta ↗</a></details>';
}
function depthPanel(entry,explanation=null) {
  if(entry.archive && !explanation){
    if(entry.type==='word')return '<section class="result interpretation"><h2>Meaning</h2><p>'+escape(entry.meaning)+'</p>'+
      extended('Other senses',entry.alternatives)+btn('listen-meaning','Listen to the explanation','text-button','sound',entry.meaning)+'</section>';
    return '<section class="result interpretation"><h2>Words in this shair</h2><p>'+escape(entry.meaning)+'</p>'+
      btn('explain-verse','Explain this shair','primary','stars',entry.id)+'</section>';
  }
  const plain=state.settings.language==='roman' && entry.romanMeaning ? entry.romanMeaning : entry.meaning;
  const texts={quick:plain,detailed:entry.detail || plain,deep:entry.deep || entry.detail || plain};
  if (explanation) {
    texts.quick=state.settings.language==='roman' && explanation.romanMeaning ? explanation.romanMeaning : explanation.meaning;
    texts.detailed=explanation.detail || texts.quick;
    texts.deep=explanation.deep || texts.detailed;
  }
  const romanMeaning=explanation?.romanMeaning || entry.romanMeaning;
  return '<section class="result interpretation"><h2>'+(explanation || entry.generated?assistantName:entry.type==='word'?'Meaning and usage':'Interpretation')+'</h2><div class="tabs" aria-label="Explanation depth">'+
    [['quick','Quick Meaning'],['detailed','Detailed Meaning'],['deep','Deep Interpretation']].map(([id,label])=>'<button class="chip" type="button" aria-pressed="'+(depth===id)+'" data-action="depth" data-value="'+id+'">'+label+'</button>').join('')+
    '</div><p class="meaning-copy">'+escape(texts[depth])+'</p>'+
    (texts[depth]?btn('listen-meaning','Listen to the explanation','text-button','sound',texts[depth]):'')+
    (romanMeaning?extended(state.settings.language==='roman'?'English meaning':'Roman Urdu meaning',state.settings.language==='roman'?(explanation?.meaning || entry.meaning):romanMeaning):'')+
    (explanation?extended('Catalog meaning',plain):'')+
    (entry.type==='word'?
      extended('Pronunciation',entry.pronunciation)+extended('Other meanings',entry.alternatives)+extended('Synonyms',entry.synonyms)+extended('Antonyms',entry.antonyms)+
      (Array.isArray(entry.example)?'<details><summary>Example sentence</summary><p>'+ur(entry.example[0])+'<br>'+escape(entry.example[1])+'</p></details>':extended('Example sentence',entry.example)):'')+
    '</section>';
}
function fromGhazal(entry){
  if(!entry.archive||entry.type!=='ghazal')return '';
  const siblings=poems.filter(p=>p.work===entry.work && p.id!==entry.id);
  return '<section class="result"><h2>From the same ghazal</h2>'+
    '<p class="ur" lang="ur" dir="rtl">'+escape(decodeURIComponent(entry.work.split('/wiki/')[1]).replaceAll('_',' '))+'</p>'+
    source(entry.work,'Read the original ghazal')+siblings.map(verseListing).join('')+'</section>';
}
function resultEntry(entry) {
  const isPoetry=Boolean(entry.form) || ['shair','ghazal'].includes(entry.type);
  const poet=byId[entry.poet];
  const saved=state.saved[entry.id];
  const context=catalog.filter(item=>entry.type==='word'?
    (entry.related || []).includes(item.id):
    entry.type==='poet'?item.poet===entry.id||item.type==='poet'&&item.tags.some(tag=>entry.tags.includes(tag)):
    item.type==='shair'&&item.tags.some(tag=>entry.tags.includes(tag)));
  const tools=
    '<div class="actions">'+(entry.urdu?btn('speak',isPoetry?'Listen in Urdu':'Pronounce','outline','sound',entry.id):'')+
    (isPoetry?btn('reading','Reading mode','outline','book',entry.id):'')+
    (isPoetry?btn('read-later',state.reading.includes(entry.id)?'Remove from currently reading':'Currently reading','outline','clock',entry.id)+
      btn('journal-new','Write in journal','outline','book',entry.id):'')+
    sendAsLetter(entry)+
    (isPoetry?btn('copy-urdu','Copy Urdu','outline','copy',entry.id)+btn('copy-roman','Copy Roman Urdu','outline','copy',entry.id):'')+
    (isPoetry||entry.type==='word'?btn('share',isPoetry?'Make a poetry card':'Share word card','outline','share',entry.id):'')+
    (Object.hasOwn(byId,entry.id)?btn('copy-entry-link','Copy entry link','outline','copy',entry.id):'')+
    (saved?btn('annotate','Notes & collections','outline','library',entry.id):'')+'</div>'+
    (entry.work?source(entry.work,'Read the complete work at source'):'');
  return '<div class="reading reading-edition">'+(lookupNotice?'<p class="lookup-notice" role="status">'+escape(lookupNotice)+'</p>':'')+
    '<article class="result entry-edition '+(isPoetry?'edition-verse':entry.type==='word'?'edition-word':'edition-profile')+'"><div class="card-top"><span class="kicker">'+escape(labels[entry.type])+'</span>'+favorite(entry)+'</div>'+
    (isPoetry?'<h1 class="edition-title">'+escape(entry.title)+'</h1>'+scriptsBar()+readingText(entry):
    '<h1>'+escape(entry.title)+'</h1>'+(entry.urdu?'<div class="big-urdu">'+ur(entry.urdu)+'</div>':''))+
    (poet?'<div class="actions" style="justify-content:center">'+btn('entry',poet.title,'text-button','diagonal',poet.id)+'</div>':'')+
    '<div class="meta">'+[entry.dates,entry.origin,entry.part,entry.collection,entry.excerpt?'Excerpt':null,isPoetry?'Sourced attribution':'',approximate?'Closest catalog match':''].filter(Boolean).map(value=>'<span>'+escape(value)+'</span>').join(' · ')+
    (entry.source?source(entry.source,'Source reference'):'')+'</div>'+
    (entry.type==='poet'&&!entry.archive?(entry.portrait?'<figure class="portrait"><img src="'+entry.portrait.path+'" alt="'+escape(entry.portrait.credit)+'" width="294" height="454"><figcaption>'+source(entry.portrait.source,'Portrait credit')+'</figcaption></figure>':'')+'<p>'+escape(entry.meaning)+'</p><p>'+escape(entry.detail)+'</p><h3>Published collections</h3><p>'+escape(entry.books.join(' · '))+'</p>'+source(entry.source+'/ghazals','Browse the poet’s ghazals'):'')+
    (isPoetry?'':tools)+'</article>'+(entry.type!=='poet' || onlineExplanation?depthPanel(entry,onlineExplanation):'')+
    (entry.type==='word'?versesForWord(entry.urdu || entry.title):'')+
    (isPoetry?'<div class="result edition-tools">'+tools+
      (recordings.some(track=>track.entry===entry.id)?btn('recording','Hear the spoken ghazal','text-button','sound',recordings.find(track=>track.entry===entry.id).id):'')+'</div>':'')+
    (isPoetry&&aiAvailable?'<section class="result"><h2>Ask about this verse</h2><form id="followup-form" class="form-line verse-question">'+
    '<input class="field" name="question" aria-label="Follow-up question" placeholder="What is the poet referring to here?" required maxlength="450" value="'+escape(followupQuestion)+'"><button class="primary">'+askAssistant+'</button></form>'+
    '<p id="followup-answer" aria-live="polite">'+escape(followup)+'</p><div id="followup-listen">'+followupListen()+'</div></section>':'')+
    fromGhazal(entry)+(entry.type==='poet'?poetFeatures(entry):related(entry,context))+'</div>';
}
function followupListen() {
  const prefix=assistantName+' · ';
  return followup.startsWith(prefix)?btn('listen-meaning','Listen to the answer','text-button','sound',followup.slice(prefix.length)):'';
}
function results() {
  if (pending) return searchForm()+'<div class="reading result"><p class="request-status" role="status">'+assistantThinking+'</p><div aria-hidden="true"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>'+
    (noMatch?.matches?.length?listTitle('Possible matches')+noMatch.matches.map(entry=>entryRow(entry)).join(''):'')+'</div>';
  if (active) return searchForm()+resultEntry(active);
  const urduQuery=/\p{Script=Arabic}/u.test(queryText);
  return searchForm()+'<div class="reading">'+hint('No confident match',noMatch?.error || 'Sukhan couldn’t find a reliable meaning for “'+queryText+'”. Try another spelling or add a line for context.')+
    (urduQuery?'<div class="actions">'+btn('listen-text','Listen to what you typed','outline','sound',queryText)+'</div>':'')+
    (noMatch?.matches?.length?'<section class="result" style="margin-top:15px"><h2>Possible matches</h2><div class="entry-list">'+noMatch.matches.map(entry=>entryRow(entry)).join('')+'</div></section>':'')+
    (urduQuery?versesForWord(queryText):'')+'</div>';
}
function library() {
  const collection=state.collections[collectionId];
  const filters=[['reading','Currently reading'],['journal','Journal'],['word','Words'],['shair','Ashaar'],['ghazal','Ghazals'],['poet','Poets'],['learned','Learned vocabulary']];
  const needle=normalize(librarySearch);
  const recent=libraryFilter==='recent'||libraryFilter==='learned';
  const rows=(recent?recentRows():Object.entries(state.saved)).filter(([id,row])=>
    (collection?collection.ids.includes(id):['recent','saved'].includes(libraryFilter)||libraryFilter==='reading'&&state.reading.includes(id)||
      libraryFilter==='learned'&&row.entry.type==='word'||libraryFilter===row.entry.type)&&
    (!needle||normalize([row.entry.title,row.entry.urdu,row.entry.roman,row.entry.meaning,row.entry.romanMeaning,row.entry.detail,row.entry.deep,row.query,row.queries?.join(' '),row.note,row.tags.join(' '),byId[row.entry.poet]?.title].filter(Boolean).join(' ')).includes(needle)));
  rows.sort(([,a],[,b])=>order==='name'?a.entry.title.localeCompare(b.entry.title):order==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
  const collections=Object.entries(state.collections).filter(([,item])=>!needle||normalize(item.name).includes(needle));
  const content=libraryFilter==='journal'?journalRows(needle):libraryFilter==='collections'&&!collection?
    collections.map(([id,item])=>'<div class="entry-row"><button class="entry-open" data-action="view-collection" data-value="'+id+'"><span><strong>'+escape(item.name)+'</strong><small>'+item.ids.length+' entries</small></span>'+icon('chevron',16)+'</button>'+mini('rename-collection','Rename collection','settings',id)+mini('delete-collection','Delete collection','trash',id)+'</div>').join(''):
    rows.map(([id,row])=>entryRow(row.entry,recent?row.query+' · '+new Date(row.date).toLocaleDateString():row.note,
      mini(recent?'recent-notes':'annotate','Edit notes and tags','settings',id)+
      mini(recent?'delete-recent':collection?'remove-collection-item':'favorite',recent?'Delete search':collection?'Remove from collection':'Remove from library','trash',id))).join('');
  const empty=needle?hint('No matching entries','Try another title, word, or tag.'):libraryFilter==='recent'?hint('A place for what you learn','Search for a word or shair and find it here again.'):
    libraryFilter==='collections'&&!collection?hint('Make a reading collection','Create a collection, then add entries through Notes & collections on any saved result.'):
      libraryFilter==='journal'?hint('A quiet page','Write down a line and what made you stop to read it again.'):
      libraryFilter==='reading'?hint('Your reading list is empty','Open a shair and choose Currently reading to return to it here.'):
      '<div class="empty library-empty"><span aria-hidden="true">'+icon('book',29)+'</span><p lang="ur" dir="rtl" class="ur">ابھی ورق پر خامشی ہے</p><p>The page is quiet for now.</p><a class="outline" href="#discover">Find a shair to save</a></div>';
  const counts=[['saved','Saved entries',Object.keys(state.saved).length,'bookmark'],['collections','Collections',Object.keys(state.collections).length,'library'],['recent','Recent lookups',Object.keys(state.history).length,'clock']];
  return '<header class="library-jacket"><div><h1>'+escape(collection?.name || 'Your Library')+'</h1><p>Words and verses worth returning to.</p></div>'+
    '<div class="shelf-illustration" aria-hidden="true"><i></i><i></i><i></i><i></i></div></header>'+
    '<div class="shelf-counts">'+counts.map(([value,label,count,symbol])=>'<button type="button" data-action="library-filter" data-value="'+value+'" aria-pressed="'+(libraryFilter===value)+'">'+icon(symbol,19)+'<strong>'+count+'</strong><span>'+label+'</span></button>').join('')+'</div>'+
    '<div class="library-workspace">'+
    '<div class="tabs">'+filters.map(([value,label])=>'<button class="chip" type="button" data-action="library-filter" data-value="'+value+'" aria-pressed="'+(libraryFilter===value)+'">'+label+'</button>').join('')+'</div>'+
    '<form id="library-filter-form" class="controls"><input type="search" name="text" class="field" aria-label="Search library" placeholder="Search your library" value="'+escape(librarySearch)+'">'+
    '<select class="field" name="order" aria-label="Sort library">'+[['new','Newest first'],['old','Oldest first'],['name','Title']].map(([value,label])=>'<option value="'+value+'"'+(order===value?' selected':'')+'>'+label+'</option>').join('')+
    '</select><button class="outline">Filter</button>'+btn('new-collection','New collection','outline','plus')+'</form>'+
    '<div class="actions">'+(libraryFilter==='journal'?btn('journal-new','New journal entry','primary','plus'):'')+
    btn('export-pdf','Print or save PDF','outline','share',collectionId)+btn('export-json','Download backup','outline','share')+'</div>'+
    (collection?'<div class="actions">'+btn('export-collection','Export collection','outline','share',collectionId)+'</div>':'')+
    '<div class="entry-list shelf-list">'+(content||empty)+'</div></div><div class="secondary-search">'+searchForm()+'</div>';
}
function journalRows(needle) {
  return Object.entries(state.journal).filter(([,item])=>!needle||normalize(item.quote+' '+item.note).includes(needle))
    .sort(([,a],[,b])=>b.date.localeCompare(a.date)).map(([id,item])=>'<article class="journal-page"><time datetime="'+escape(item.date)+'">'+
      escape(new Date(item.date+'T12:00:00').toLocaleDateString())+'</time>'+
      (item.quote?'<blockquote dir="auto">'+escape(item.quote)+'</blockquote>':'')+
      '<p dir="auto">'+escape(item.note)+'</p><div class="actions">'+btn('journal-edit','Edit','text-button','',id)+
      btn('journal-remove','Remove','text-button','trash',id)+'</div></article>').join('');
}
function journalEditor(item={},id='') {
  const now=new Date();
  const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  showSheet(id?'Edit journal entry':'Write in journal','<form id="journal-form" class="assistant-form" data-id="'+escape(id)+'">'+
    '<label>Date <input name="date" type="date" class="field" required value="'+escape(item.date || date)+'"></label>'+
    '<label for="journal-quote">A line worth keeping</label><textarea id="journal-quote" name="quote" class="field" dir="auto" maxlength="600" rows="2">'+escape(item.quote)+'</textarea>'+
    '<label for="journal-note">What stayed with you?</label><textarea id="journal-note" name="note" class="field" dir="auto" maxlength="3000" rows="5">'+escape(item.note)+'</textarea>'+
    '<button class="primary">Save journal entry</button></form>');
}
function printLibrary(collectionId) {
  const collection=state.collections[collectionId];
  const rows=collection?collection.ids.map(id=>state.saved[id]).filter(Boolean):Object.values(state.saved);
  const journal=collection?[]:Object.values(state.journal).sort((a,b)=>b.date.localeCompare(a.date));
  if (!rows.length && !journal.length) return announce('Save a poem or a journal entry before exporting.');
  const print=document.createElement('section');
  print.id='print-library';
  print.innerHTML='<h1>'+escape(collection?.name || 'Sukhan Library')+'</h1>'+
    rows.map(({entry,note,tags})=>'<article><h2>'+escape(entry.title)+'</h2><p class="ur" lang="ur" dir="rtl">'+escape(entry.urdu)+'</p>'+
      '<p>'+escape(byId[entry.poet]?.title || '')+'</p><p>'+escape(entry.meaning)+'</p>'+
      (note?'<p dir="auto">'+escape(note)+'</p>':'')+(tags.length?'<small>'+escape(tags.join(', '))+'</small>':'')+'</article>').join('')+
    (journal.length?'<h2>Journal</h2>'+journal.map(item=>'<article><time>'+escape(item.date)+'</time>'+
      '<blockquote dir="auto">'+escape(item.quote)+'</blockquote><p dir="auto">'+escape(item.note)+'</p></article>').join(''):'');
  document.querySelector('#print-library')?.remove();
  document.body.append(print);
  document.body.classList.add('printing-library');
  window.addEventListener('afterprint',()=>{print.remove();document.body.classList.remove('printing-library');},{once:true});
  window.print();
}
function learnPage() {
  const question=practiceQuestion(lesson.kind,readingDay(),lesson.index);
  const correct=lesson.answer!==null && question.options[lesson.answer]===question.correct;
  const streak=practiceStreak(state.practice,readingDay());
  return heading('Learn','A little Urdu every day.')+
    '<div class="tabs" aria-label="Practice activity">'+[['line','Finish the shair'],['meaning','Word meanings'],['bait','Bait bazi']].map(([kind,label])=>
    '<button class="chip" type="button" data-action="practice-kind" data-value="'+kind+'" aria-pressed="'+(lesson.kind===kind)+'">'+label+'</button>').join('')+'</div>'+
    '<p class="muted" role="status">'+streak+' day'+(streak!==1?'s':'')+' in a row</p>'+
    (lesson.kind==='bait'?baitPage():'<section class="result practice-card"><h2>'+(lesson.kind==='line'?'Pick the second line':'Pick the meaning')+'</h2>'+
      '<p class="verse ur" lang="ur" dir="rtl">'+escape(question.prompt)+'</p>'+
      '<div class="practice-options">'+question.options.map((option,index)=>{
        const result=lesson.answer===null?'':option===question.correct?' is-correct':lesson.answer===index?' is-incorrect':'';
        return '<button type="button" class="outline'+result+'" data-action="practice-answer" data-value="'+index+'"'+(lesson.answer===null?'':' disabled')+'>'+
          (lesson.kind==='line'?ur(option):escape(option))+'</button>';
      }).join('')+'</div>'+
      (lesson.answer!==null?'<p role="status">'+(correct?'That’s the one.':'The correct answer is shown above.')+'</p><div class="actions">'+
        btn('entry','Read the entry','outline','book',question.entry.id)+btn('practice-next','Next question','primary','arrow')+'</div>':'')+'</section>');
}
function resetBait() {
  const first=baitOpening(readingDay()+((bait?.index || 0)+1));
  bait={index:(bait?.index || 0)+1,turns:[{entry:first,cpu:true}],message:'',finished:false};
}
function baitPage() {
  if (!bait) resetBait();
  const last=bait.turns.at(-1).entry;
  const letter=chainLetter(last.urdu,true);
  const choices=baitChoices(letter,bait.turns.map(turn=>turn.entry.id));
  return '<section class="result practice-card"><h2>Bait bazi</h2><p>Answer with a shair that starts with the last letter of the previous one.</p>'+
    '<ol class="bait-chain">'+bait.turns.map(({entry,cpu})=>'<li><span class="muted">'+(cpu?'Sukhan':'You')+(entry.poet?' · '+escape(byId[entry.poet]?.title):'')+
    '</span><p class="ur" dir="rtl" lang="ur">'+escape(entry.urdu)+'</p></li>').join('')+'</ol>'+
    (bait.finished?'':'<form id="bait-form" class="assistant-form"><label for="bait-input">Your turn with '+ur(letter)+'</label>'+
      '<textarea id="bait-input" class="field" name="verse" lang="ur" dir="rtl" rows="2" maxlength="240" placeholder="پہلا مصرع&#10;دوسرا مصرع" required></textarea>'+
      '<button class="primary">Play shair</button></form>'+
      (choices.length?'<details class="verse-examples"><summary>Choose a shair from the library</summary><div class="practice-options">'+
        choices.map(entry=>btn('bait-pick',entry.title,'outline','',entry.id)).join('')+'</div></details>':''))+
    '<p class="muted" role="status" id="bait-status">'+escape(bait.message)+'</p>'+btn('bait-new','New game','text-button','shuffle')+'</section>';
}
function takeBaitTurn(text,entry) {
  if (bait.finished) return;
  const lines=text.trim().split(/\n/u).map(line=>line.trim()).filter(Boolean);
  const expected=chainLetter(bait.turns.at(-1).entry.urdu,true);
  const report=message=>{main.querySelector('#bait-status').textContent=message;};
  if (lines.length!==2 || !lines.every(line=>/\p{Script=Arabic}/u.test(line))) return report('Enter both lines of a shair in Urdu.');
  if (chainLetter(lines[0])!==expected) return report('Start your first line with '+expected+'.');
  const verse=lines.join('\n');
  if (bait.turns.some(turn=>normalize(turn.entry.urdu)===normalize(verse))) return report('That shair has already been played.');
  const known=entry || poems.find(item=>normalize(item.urdu)===normalize(verse));
  bait.turns.push({entry:known || {urdu:verse},cpu:false});
  const last=chainLetter(verse,true);
  const reply=baitReply(last,bait.turns.map(turn=>turn.entry.id));
  if (reply) bait.turns.push({entry:reply,cpu:true});
  else { bait.finished=true; bait.message='Sukhan has no unused shair starting with '+last+'. You win.'; }
  if (bait.turns.length>=40) { bait.finished=true; bait.message='That’s 20 turns each. Call this one a draw.'; }
  render();
  main.querySelector('#bait-input')?.focus();
}
function setting(key,label,description,options) {
  const value=state.settings[key];
  return '<label class="settings-row"><span><strong>'+label+'</strong><small>'+description+'</small></span>'+
    (options?'<select class="field" data-setting="'+key+'">'+options.map(([id,name])=>'<option value="'+id+'"'+(String(value)===id?' selected':'')+'>'+name+'</option>').join('')+
    '</select>':'<input type="checkbox" data-setting="'+key+'"'+(value?' checked':'')+'>')+'</label>';
}
function readingSlider(key,label,min,max,step) {
  return '<label class="settings-row reading-slider"><span><strong>'+escape(label)+'</strong></span>'+
    '<input type="range" data-setting="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+escape(state.settings[key])+'"></label>';
}
function settings() {
  const appearances=[['system','Match device','settings'],['light','Daylight','sun'],['dark','Midnight','moon']];
  return '<header class="settings-heading"><h1>Settings</h1><p>Set the pace and light of your reading room.</p></header><div class="actions settings-links"><a class="outline" href="#our-sukhan">'+icon('our-sukhan',18)+translated('Our Sukhan')+(role?'':' · Sign in')+'</a>'+btn('tour','Replay introduction','outline','book','0')+'</div><div class="preferences-layout">'+
    '<section class="result appearance-panel"><h2>Appearance</h2><div class="appearance-options" aria-label="Reading room appearance">'+appearances.map(([id,label,symbol])=>
      '<button class="appearance-option sample-'+id+'" data-action="set-theme" data-value="'+id+'" aria-pressed="'+(state.settings.theme===id)+'"><span class="palette-page" aria-hidden="true"><span class="ur">سخن</span></span><span>'+icon(symbol,16)+translated(label)+'</span></button>').join('')+'</div></section>'+
    '<section class="result preference-panel"><h2>Reading</h2>'+
    setting('interface','Layout and navigation','Urdu mirrors the layout and translates the main navigation.',[['english','English'],['urdu','اردو']])+
    setting('language','Quick meaning language','Choose the default where a translation is available.',[['english','English'],['roman','Roman Urdu']])+
    setting('depth','Explanation depth','Choose the section you open first.',[['quick','Quick Meaning'],['detailed','Detailed Meaning'],['deep','Deep Interpretation']])+
    readingSlider('urduSize','Urdu text size',.85,1.65,.05)+readingSlider('urduSpacing','Urdu line spacing',1.8,3,.05)+
    '<p class="reading-preview ur" dir="rtl" lang="ur">ہر لفظ، ایک دنیا<br>ہر شعر، ایک نئی آواز</p>'+
    setting('roman','Show transliteration','Display Roman Urdu under poems.')+'</section>'+
    '<section class="result preference-panel"><h2>Read aloud</h2><p>Hear a new Urdu line in Waleed’s voice.</p>'+
    btn('listen-test','Try Waleed’s voice','outline','sound')+'</section>'+
    '<section class="result preference-panel"><h2>Privacy & data</h2>'+
    setting('history','Search history','Store resolved searches on this device.')+
    setting('personal','Personal recommendations','Use themes and poets from this device to suggest reading.')+
    setting('online','Use '+assistantName+' for shortcut links','Allow links and shortcuts that open with a query to send it to the assistant automatically.')+
    '<p class="muted">'+escape(aiAvailable?privacyNote():'Your browser or keyboard may process dictation online through its speech service.')+'</p>'+
    '<div class="actions">'+btn('export-json','Export JSON','outline','share')+btn('export-text','Export text','outline','share')+btn('clear-history','Clear history','outline','trash')+'</div></section>'+
    '<section class="result preference-panel"><h2>Ask Sukhan</h2><p>Add Sukhan to your home screen for quick access. On iPhone, use Safari’s Share menu and choose Add to Home Screen. Create an Ask Sukhan shortcut using Ask for Input or Dictate Text, URL Encode, and Open URLs.</p>'+
    '<p class="muted">Append the encoded text to <code>'+escape(location.origin)+'/?q=</code>. A shortcut search opens the result and records it if history is on.</p>'+
    '<div class="actions">'+btn('copy-link','Copy shortcut URL','outline','copy')+(installPrompt?btn('install','Install Sukhan','primary','plus'):'')+'</div></section></div><div class="secondary-search">'+searchForm()+'</div>';
}
function render() {
  const navHTML=items=>items.map(([value,label,symbol])=>{
    const current=page===value || value==='discover'&&page==='results' || value==='words'&&page==='learn';
    return '<a class="nav-link" href="#'+value+'"'+(current?' aria-current="page"':'')+'>'+
      icon(symbol || value,17)+'<span'+(translated(label)!==label?' lang="ur"':'')+'>'+escape(translated(label))+'</span></a>';
  }).join('');
  document.querySelector('#desktop-nav').innerHTML=navHTML(nav.filter(([key])=>!['settings','our-sukhan'].includes(key)));
  document.documentElement.toggleAttribute('data-home',page==='home');
  document.querySelectorAll('a[href="#settings"]').forEach(link=>{
    if(page==='settings') link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  tintBrowser();
  document.querySelector('#mobile-nav').innerHTML=navHTML(mobileNav);
  main.classList.toggle('subpage',page!=='home');
  document.documentElement.toggleAttribute('data-reading',page==='reader');
  const view={home,discover,library,words:wordsPage,learn:learnPage,reader:readingView,settings,results,'our-sukhan':room.view};
  const nextScene=JSON.stringify([page,page==='results'?[active?.id,queryText,pending]:page==='discover'?topic:
    page==='library'?[libraryFilter,collectionId]:page==='our-sukhan'?room.scene:page==='reader'?readerEntry.id:page==='home'?role:null]);
  main.innerHTML=view[page]();
  mountGarden(main.querySelector('.garden-slot'),room.active,room.checkingSession);
  if (scene && scene!==nextScene && !reducedMotion.matches) {
    sceneAnimation?.cancel();
    const target=page==='results'?main.querySelector('.reading'):page==='reader'?main.querySelector('.reader-plate'):main;
    sceneAnimation=reveal(target,'--motion-page',page==='reader');
  }
  scene=nextScene;
}
function reveal(target,duration,pageTurn=false) {
  if (!target || reducedMotion.matches) return;
  const styles=getComputedStyle(document.documentElement);
  const direction=document.documentElement.dir==='rtl'?-1:1;
  return target.animate(pageTurn?
    [{opacity:.45,transform:'perspective(900px) rotateY('+direction*4+'deg)'},{opacity:1,transform:'none'}]:
    [{opacity:.24,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:parseFloat(styles.getPropertyValue(duration)),easing:styles.getPropertyValue('--ease-reveal').trim()});
}
function enterResult(entry,replacingSearch=false) {
  page='results';
  const hash=entry?'#entry/'+entry.id:'#result';
  if (location.hash!==hash) {
    if (replacingSearch) history.replaceState(null,'',hash);
    else history.pushState(null,'',hash);
  }
  window.scrollTo(0,0);
}
function showEntry(entry,query='',isApproximate=false,{explanation=null,notice=''}={}) {
  if (!entry) return;
  ++requestId;
  active=entry;
  approximate=isApproximate;
  queryText=query;
  depth=state.settings.depth;
  followup=followupQuestion='';
  onlineExplanation=explanation;
  lookupNotice=notice;
  pending=false;
  noMatch=null;
  if (query) { record(state,query,entry); commit(); }
  enterResult(entry,Boolean(query) && location.hash==='#result');
  render();
}
async function api(path,data,signal) {
  const timeout=AbortSignal.timeout(26000);
  const requestSignal=signal?AbortSignal.any([timeout,signal]):timeout;
  let response;
  try {
    response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:requestSignal});
  } catch { throw new Error(timeout.aborted?'The request took too long. Please try again.':'Connection unavailable. Offline entries are still accessible.'); }
  const result=await response.json().catch(()=>({error:'The server response could not be read. Please try again.'}));
  if (!response.ok) throw Object.assign(new Error(result.error||'Please try again.'),{status:response.status});
  if (result.error) throw new Error(result.error);
  return result;
}
async function runSearch(raw,online=true) {
  const query=raw.trim().slice(0,500);
  if (!normalize(query)) return announce('Enter a word or a line of poetry.');
  const local=lookup(query);
  const mood=moodForQuery(query);
  const form=formForQuery(query);
  if ((mood || form) && (!local.entry || form)) {
    browseFilters={form,poet:'',era:''}; topic=mood?.[0] || ''; navigate('discover'); return;
  }
  const cached=recentRows().find(([,row])=>row.queries?.some(value=>normalize(value)===normalize(query)) || normalize(row.query)===normalize(query));
  const saved=Object.values(state.saved).find(row=>[row.entry.title,row.entry.urdu].some(value=>normalize(value||'')===normalize(query)));
  const fallback=local.entry || cached?.[1].entry || saved?.entry;
  const useAI=online && navigator.onLine!==false;
  if (!useAI && fallback) return showEntry(fallback,query,local.approximate,{notice:online?'You’re offline. Showing the available entry.':''});
  const themeMatch=!useAI && findTopic(query);
  if (themeMatch) { topic=themeMatch[0]; navigate('discover'); return; }
  const immediate=useAI && local.entry;
  if (immediate) showEntry(immediate,query,local.approximate);
  else {
    enterResult();
    queryText=query;
    active=null;
    noMatch=local;
    pending=useAI;
    render();
  }
  const id=++requestId;
  if (!useAI) return;
  try {
    const result=await api('search',{query,online:true});
    if (id!==requestId) return;
    const entry=result.entry || result.offline && fallback;
    const error=result.offline?'Online search is unavailable on this deployment.':'';
    if (immediate && (!entry || entry.id===immediate.id)) {
      onlineExplanation=result.explanation || null;
      if (onlineExplanation && !dialog.open) render();
      return;
    }
    if (entry) return showEntry(entry,query,result.approximate,{explanation:result.explanation,
      notice:error?error+' Showing the available entry.':result.explanation || entry.generated?'':assistantName+' couldn’t add an explanation. Showing the catalog entry.'});
    noMatch={...result,error};
  } catch (error) {
    if (id!==requestId) return;
    if (immediate) return;
    if (fallback) return showEntry(fallback,query,local.approximate,{notice:error.message+' Showing the available entry.'});
    noMatch={...local,error:error.message};
  }
  pending=false;
  render();
}
const tourKey='sukhan-intro-v1';
function tour(step=0){
  const sample=byId['ishq-ne-ghalib'];
  const titles=['Find a half-remembered line','Tap a word','Save to your library'];
  const copy=['Try a few words in Urdu or Roman Urdu. Even “ishk ne ghalib” can find this shair.',
    'Tap the underlined word to see its meaning without leaving the verse.',
    'Tap the heart to keep this shair. You can find it again in Library.'];
  const [first,second]=sample.urdu.split('\n');
  const verse='<p class="ur" dir="rtl" lang="ur">'+(step===1?btn('tour-word','عشق','tour-word')+escape(first.slice(3)):escape(first))+'<br>'+escape(second)+'</p>';
  dialog.dataset.tour=String(step);
  showSheet(titles[step],'<div class="tour"><div class="tour-progress" aria-label="Step '+(step+1)+' of 3">'+
    titles.map((_,i)=>'<i class="'+(i<=step?'filled':'')+'"></i>').join('')+'</div><p>'+copy[step]+'</p>'+
    (step===0?'<button type="button" class="tour-search" data-action="tour-search">'+icon('search',20)+'ishk ne ghalib'+icon('arrow',19)+'</button>':'')+
    '<div class="tour-verse">'+verse+'<span>Mirza Ghalib</span>'+
    (step===2?favorite(sample):'')+'</div><p role="status" class="tour-note"></p>'+
    '<div class="actions">'+(step?btn('tour','Back','text-button','',step-1):btn('close','Skip tour','text-button'))+
    (step===2?btn('close','Finish','primary','arrow'):btn('tour','Next','primary','arrow',step+1))+'</div></div>');
  dialog.scrollTop=0;
}
function finishTour(){
  if(dialog.dataset.tour===undefined)return;
  delete dialog.dataset.tour;
  try{localStorage.setItem(tourKey,'done');}catch{}
}
dialog.addEventListener('cancel',finishTour);
function showSheet(title,html) {
  sheetRequest?.abort();
  releasePhoto();
  releasePlayback();
  const wasOpen=dialog.open;
  dialog.innerHTML='<div class="sheet-head"><h2 id="sheet-title" tabindex="-1">'+escape(title)+'</h2>'+mini('close','Close dialog','close')+'</div>'+html;
  if (!wasOpen) dialog.showModal();
  else {
    dialog.querySelector('#sheet-title').focus({preventScroll:true});
    reveal(dialog.querySelector('.sheet-head')?.nextElementSibling,'--motion-sheet');
  }
}
function wordSheet(entry) {
  if (!entry) return;
  showSheet(entry.title,'<div class="card-top"><div class="big-urdu" style="color:var(--accent);font-size:43px">'+ur(entry.urdu)+'</div>'+favorite(entry)+'</div>'+
    (entry.origin?'<p class="muted">'+escape([entry.origin,entry.root].filter(Boolean).join(' · '))+'</p>':'')+
    '<p>'+escape(entry.meaning)+'</p><p class="muted">'+escape(entry.detail)+'</p>'+
    (entry.pronunciation?'<p class="muted">'+escape(entry.pronunciation)+'</p>':'')+'<div class="actions">'+
    btn('speak','Pronounce','outline','sound',entry.id)+btn('share','Share word card','outline','share',entry.id)+
    btn('entry','Read full entry','primary','arrow',entry.id)+'</div>'+source(entry.source,'Dictionary source')+
    versesForWord(entry.urdu,wordVerses(entry)));
}
function wordToken(text) {
  const local=lookup(text).entry;
  if (local?.type==='word' && normalize(local.urdu)===normalize(text)) return wordSheet(local);
  showSheet('Word meaning','<div class="assistant-form" id="token-meaning"><p class="narration-text">'+ur(text)+'</p>'+
    '<div class="actions">'+btn('listen-text','Pronounce','outline','sound',text)+'</div>'+
    '<p class="request-status" role="status"></p><div id="token-definition"></div>'+
    source('https://www.rekhtadictionary.com/search?keyword='+encodeURIComponent(text),'Look up in Rekhta Dictionary')+versesForWord(text)+'</div>');
  const panel=dialog.querySelector('#token-meaning');
  if (navigator.onLine===false) {
    panel.querySelector('.request-status').textContent='Connect to look up the meaning.';
    return;
  }
  sheetTask(panel,'Looking up the word…',signal=>api('search',{query:'Meaning of '+text,online:true},signal),result=>{
    const entry=result.explanation || result.entry;
    if (!entry?.meaning || entry.type && entry.type!=='word') {
      panel.querySelector('.request-status').textContent='Try the dictionary for this word.';
      return;
    }
    panel.querySelector('.request-status').textContent='';
    panel.querySelector('#token-definition').innerHTML='<p>'+escape(entry.meaning)+'</p>'+
      (entry.origin?'<p class="muted">'+escape(entry.origin)+'</p>':'');
  });
}
function recordingList() {
  showSheet('Taht-ul-lafz','<p>Selected ghazals of Mirza Ghalib, read by Ahkam for LibriVox.</p><div class="recording-list">'+
    recordings.map(track=>btn('recording',track.title,'outline','sound',track.id)).join('')+'</div>'+source(spokenSource,'LibriVox recording credits'));
}
function playRecording(track) {
  showSheet(track.title,'<div class="narration-player"><p class="muted">Read by Ahkam · LibriVox</p>'+
    '<audio controls preload="none" aria-label="'+escape(track.title)+'" src="'+escape(track.url)+'"></audio><div class="actions">'+
    btn('recordings','All recitations','text-button','')+source(track.url,'Open audio on Internet Archive')+'</div></div>');
}
function collectionEditor(id='') {
  const item=state.collections[id];
  showSheet(item?'Rename collection':'New collection','<form id="collection-form" data-id="'+escape(id)+'"><label for="collection-name">Collection name</label>'+
    '<div class="form-line"><input id="collection-name" name="name" class="field" required maxlength="50" placeholder="e.g. Poetry to Remember" value="'+escape(item?.name)+'"><button class="primary">Save</button></div></form>');
  dialog.querySelector('input').focus();
}
function notesEditor(id,recent) {
  const item=(recent?state.history:state.saved)[id];
  if (!item) return;
  const collections=Object.entries(state.collections).map(([key,value])=>'<label class="form-line"><input type="checkbox" name="collections" value="'+key+'"'+(value.ids.includes(id)?' checked':'')+'> '+escape(value.name)+'</label>').join('');
  showSheet('Notes & tags','<form id="notes-form" data-id="'+escape(id)+'" data-recent="'+recent+'">'+
    '<label for="notes">Notes</label><textarea id="notes" name="note" class="field" rows="4" maxlength="3000">'+escape(item.note)+'</textarea>'+
    '<label for="tags">Tags (comma separated)</label><input id="tags" class="field" name="tags" maxlength="300" style="width:100%" value="'+escape(item.tags.join(', '))+'">'+
    (!recent?'<h3 style="margin-top:14px">Collections</h3>'+(collections||'<p class="muted">Create a collection from your Library.</p>'):'')+
    '<div class="actions"><button class="primary">Save changes</button></div></form>');
}
function flash(index=0,reveal=false) {
  const entry=wordDeck[index%wordDeck.length];
  showSheet('Vocabulary flashcards','<div style="font-size:45px;color:var(--accent)">'+ur(entry.urdu)+'</div>'+
    (reveal?'<p><strong>'+escape(entry.title)+'</strong> · '+escape(entry.meaning)+'</p>':'<p class="muted">Recall the word and its meaning.</p>')+
    '<div class="actions">'+(reveal?btn('flash','Next word','primary','arrow',String(index+1)):btn('reveal','Reveal meaning','primary','',String(index)))+favorite(entry)+'</div>');
  dialog.dataset.flash=index;
  dialog.dataset.reveal=String(reveal);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); announce('Copied to clipboard'); }
  catch { showSheet('Copy text','<textarea class="field" rows="4" readonly>'+escape(text)+'</textarea>'); dialog.querySelector('textarea').select(); }
}
function releasePlayback() {
  dialog.querySelector('audio')?.pause();
  if (!playbackURL) return;
  URL.revokeObjectURL(playbackURL);
  playbackURL=undefined;
}
function deviceVoice(text,language) {
  const voice=window.speechSynthesis?.getVoices().find(item=>item.localService && item.lang.split('-')[0].toLowerCase()===language);
  if (!voice) return announce('This device doesn’t have an offline voice for this language.');
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.voice=voice;
  utterance.lang=voice.lang;
  utterance.rate=0.82;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}
const generatedLabel='Waleed’s voice · generated on this device';
const savedLabel=generated=>generated?'Waleed’s voice · saved AI reading':'Waleed’s original recording';
function readingTools(host,reading) {
  if(!role || !host || !reading) return;
  const {text,saved,language}=reading;
  const tools=document.createElement('div');
  tools.className='reading-tools actions';
  const add=(name,symbol,fn)=>{
    const b=document.createElement('button');
    b.type='button';
    b.className='outline';
    b.innerHTML=icon(symbol,17)+escape(name);
    b.onclick=fn;
    tools.append(b);
  };
  if(!saved && language==='ur' && /\p{Script=Arabic}/u.test(text)) add('Adjust pronunciation','sound',()=>{
    showSheet('Adjust pronunciation','<form id="pronunciation" class="assistant-form">'+
      '<label for="spoken">Change the sounds or add vowel marks. The poem stays as written.</label>'+
      '<textarea class="field ur" id="spoken" lang="ur" dir="rtl" rows="4" required>'+escape(reading.spoken)+'</textarea>'+
      '<label>Reading pace <select class="field" name="pace"><option value="1">Natural</option><option value="0.88">Slower</option></select></label>'+
      '<button type="submit" class="primary">Try this reading</button></form>');
    const form=dialog.querySelector('#pronunciation');
    form.elements.pace.value=String(reading.pace);
    form.onsubmit=event=>{
      event.preventDefault(); event.stopPropagation();
      const spoken=form.querySelector('#spoken').value.trim();
      if(spoken) listenText(text,{...reading,spoken,pace:Number(form.elements.pace.value),retry:true});
    };
  });
  if(tools.childElementCount)host.append(tools);
}
function passageHtml(text) {
  return /\p{Script=Arabic}/u.test(text)?'<p lang="ur" dir="rtl" class="ur narration-text">'+escape(text)+'</p>':
    '<p class="narration-text" dir="auto">'+escape(text)+'</p>';
}
async function listenText(text,{privateLetter=false,pronunciation='',language=/\p{Script=Arabic}/u.test(text)?'ur':'en',sample=false,
  spoken=language==='ur'?spokenUrdu(text):text,pace=1,retry=false,roman=''}={}) {
  if (!text?.trim()) return;
  const reading={text,privateLetter,pronunciation,language,sample,spoken,pace,roman};
  const cached=!retry && voiceClips.get(language+'\n'+text);
  showSheet(sample?'Try Waleed’s voice':'Listen','<form id="listen-form" class="assistant-form">'+passageHtml(text)+
    (pronunciation?'<p class="muted narration-note">'+escape(pronunciation)+'</p>':'')+
    '<p class="muted narration-note" id="listen-note" hidden></p><p class="request-status" role="status"></p>'+
    '<progress class="voice-progress" max="100" aria-label="Voice download progress" hidden></progress>'+
    '<div class="actions" id="listen-actions"></div></form>');
  const form=dialog.querySelector('#listen-form');
  readingTools(form,reading);
  const actions=form.querySelector('#listen-actions');
  const note=form.querySelector('#listen-note');
  const standard='<button type="submit" value="standard" class="outline">Use standard voice</button>';
  const device='<button type="button" class="outline" data-device-voice>'+icon('sound',17)+'Use device voice</button>';
  const retryButton='<button type="button" class="primary" data-retry-voice>Try again</button>';
  const audioOptions=sample?'':standard+(privateLetter?'':' '+device);
  let voice;
  function options(message,html) {
    note.textContent=message+(privateLetter && html.includes(standard)?' Using the standard voice sends this text to the speech provider.':'');
    note.hidden=!note.textContent;
    actions.innerHTML=html;
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    event.stopPropagation();
    if (event.submitter?.value==='personal' && voice) {
      options('',audioOptions);
      preparePersonalVoice(form,reading,voice);
    } else if (event.submitter?.value==='standard') prepareAudio(form,text,{language,privateLetter});
  });
  form.addEventListener('click',event=>{
    if (event.target.closest('[data-device-voice]')) deviceVoice(text,language);
    if (event.target.closest('[data-retry-voice]')) listenText(text,{...reading,retry:true});
  });
  if (navigator.onLine===false) {
    if(role && cached) return playNarration(cached.audio,generatedLabel,cached.reading);
    options('Connect to the internet to use Waleed’s voice.',sample?'':device);
    return;
  }
  let result;
  await sheetTask(form,'Checking the narrator…',async signal=>{
    if(role && !retry && !cached) {
      const take=await api('private/reading',{id:await readingKey(text)},signal).catch(error=>{
        if(error.status===401) return {signIn:true};
        return null;
      });
      signal.throwIfAborted();
      if(take?.signIn) {room.refresh();return {kind:'sign-in'};}
      if(take?.audio) return {kind:'take',generated:take.generated,audio:Uint8Array.from(atob(take.audio),char=>char.charCodeAt(0))};
    }
    if(role && cached) return {kind:'cached'};
    if (personalVoiceAvailable===undefined && !room.deviceVoice) await refreshAiCapabilities();
    signal.throwIfAborted();
    if (personalVoiceAvailable===false && !room.deviceVoice) return {kind:'standard'};
    if (personalVoiceAvailable===undefined && !room.deviceVoice) throw new Error('Couldn’t check the narrator. Try again.');
    const response=await fetch('/api/private/voice-profile',{
      cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(18_000)])
    }).catch(()=>null);
    if (response?.status===401) return {kind:'sign-in'};
    if (response?.status===404) return {kind:'standard'};
    if (!response?.ok) throw new Error('Couldn’t reach the narrator. Try again.');
    if (!navigator.gpu || !navigator.storage?.getDirectory || !window.Worker) return {kind:'unsupported'};
    return {kind:'personal',voice:await response.json(),remaining:await voiceDownloadsRemaining()};
  },value=>{result=value;});
  if (!dialog.open || !form.isConnected) return;
  if (!result) return options('',retryButton+audioOptions);
  const status=form.querySelector('.request-status');
  status.textContent='';
  if(result.kind==='take') return playNarration(result.audio,savedLabel(result.generated),{...reading,saved:true});
  if(result.kind==='cached') return playNarration(cached.audio,generatedLabel,cached.reading);
  if (result.kind==='sign-in') {
    return options('Sign in to Our Sukhan to hear Waleed’s voice.',
      btn('listen-signin','Sign in to Our Sukhan','primary')+audioOptions);
  }
  if (result.kind==='unsupported') {
    return options('For Waleed’s voice on iPhone, open Sukhan in Safari on iOS 26 or later. On a computer, try an up-to-date Chrome browser.',audioOptions);
  }
  if (result.kind==='standard') {
    options(sample || role?'Waleed’s voice file isn’t active on the server yet.':'',audioOptions);
    if (!sample && !privateLetter && !role) prepareAudio(form,text,{language,privateLetter});
    return;
  }
  voice=result.voice;
  if (result.remaining) {
    const size=result.remaining>1e9?'about 1.3 GB':'about 90 MB';
    return options('Download '+size+' once on this device. Use Wi-Fi and keep Sukhan open until it finishes.',
      '<button type="submit" value="personal" class="primary">Download and listen</button>'+audioOptions);
  }
  options('',audioOptions);
  preparePersonalVoice(form,reading,voice);
}
function prepareAudio(form,text,{language,privateLetter}) {
  sheetTask(form,'Preparing audio…',signal=>api(role || privateLetter?'private/listen':'listen',{
    text,language,privateLetter
  },signal),result=>{
    const bytes=Uint8Array.from(atob(result.audio),char=>char.charCodeAt(0));
    playNarration(bytes,result.personal?'Waleed’s voice':'Standard narration');
  });
}
function playNarration(bytes,label,reading) {
  showSheet('Listen','<div class="narration-player"><p class="muted">'+escape(label)+'</p>'+
    '<audio controls aria-label="'+escape(label)+'"></audio><div class="actions" hidden data-play-when-ready>'+
    btn('play-ready','Play audio','primary','sound')+'</div><p class="request-status" role="status"></p></div>');
  const audio=dialog.querySelector('audio');
  readingTools(dialog.querySelector('.narration-player'),reading);
  const playButton=dialog.querySelector('[data-play-when-ready]');
  playbackURL=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
  audio.src=playbackURL;
  audio.addEventListener('play',()=>{playButton.hidden=true;});
  audio.play().catch(()=>{if (audio.isConnected) playButton.hidden=false;});
}
async function preparePersonalVoice(form,reading,voice) {
  const {text,spoken,language,pace}=reading;
  const meter=form.querySelector('progress');
  const status=form.querySelector('.request-status');
  let played=false;
  await sheetTask(form,'Getting Waleed’s voice ready…',signal=>{
    personalVoiceWorker||=new Worker('/personal-voice-worker.mjs',{type:'module'});
    const worker=personalVoiceWorker;
    return new Promise((resolve,reject)=>{
      function cleanup() {
        signal.removeEventListener('abort',abort);
        worker.removeEventListener('message',receive);
        worker.removeEventListener('error',failed);
      }
      function stop(error) {
        cleanup();
        worker.terminate();
        personalVoiceWorker=undefined;
        reject(error);
      }
      function abort() { stop(signal.reason); }
      function failed() { stop(new Error('This device couldn’t run Waleed’s voice. Try again in Safari or Chrome.')); }
      function receive({data}) {
        if (data.progress) {
          if (status.textContent!==data.progress) status.textContent=data.progress;
          meter.hidden=!Number.isFinite(data.percent);
          if (!meter.hidden) meter.value=data.percent;
        } else if (data.error) stop(new Error(data.error));
        else if (data.audio) { cleanup(); resolve(data.audio); }
      }
      signal.addEventListener('abort',abort,{once:true});
      worker.addEventListener('message',receive);
      worker.addEventListener('error',failed,{once:true});
      worker.postMessage({text:spoken,voice,language,pace});
    });
  },audio=>{
    played=true;
    if (voiceClips.size>=8) voiceClips.delete(voiceClips.keys().next().value);
    voiceClips.set(language+'\n'+text,{audio,reading});
    playNarration(audio,generatedLabel,reading);
  });
  meter.hidden=true;
  if (!played && dialog.open && form.isConnected) {
    form.querySelector('.actions').insertAdjacentHTML('afterbegin','<button type="button" class="outline" data-retry-voice>Try again</button>');
  }
}
function putQuery(value) {
  const input=document.querySelector('#query');
  if (!input) return;
  input.value=value.slice(0,500);
  input.focus();
}
function privacyNote() {
  return aiProvider==='gemini'?'Google, our processing provider, may use free-tier requests to improve its products. Share only what you’re comfortable sending.':
    'The assistant’s processing provider receives the selected text or media. Share only what you’re comfortable sending.';
}
function askSheet(question=document.querySelector('#query')?.value || '') {
  refreshAiCapabilities();
  showSheet(askAssistant,'<form id="ask-form" class="assistant-form"><label for="ai-question">What would you like to ask?</label>'+
    '<textarea class="field" id="ai-question" name="question" dir="auto" rows="3" maxlength="500" required placeholder="Why do Urdu poets write about the moon?">'+escape(question)+'</textarea>'+
    '<p class="muted assistant-privacy">'+escape(privacyNote())+'</p><button class="primary">'+askAssistant+'</button>'+
    '<p class="request-status" role="status"></p></form>');
}
function showAnswer(text) {
  showSheet(assistantName,'<article class="assistant-answer"><p dir="auto">'+escape(text)+'</p></article>'+
    '<div class="actions">'+btn('listen-meaning','Listen to the answer','outline','sound',text)+btn('close','Done','primary')+'</div>');
}
function reviewTranscript(text,origin) {
  showSheet('Review the transcription','<form id="review-form" class="assistant-form"><label for="transcript">Check the '+origin+' transcript before using it.</label>'+
    '<textarea id="transcript" class="field" dir="auto" name="query" rows="5" maxlength="500" required>'+escape(text.slice(0,500))+'</textarea>'+
    (text.length>500?'<p class="muted">Showing the first 500 characters. You can edit the excerpt below.</p>':'')+
    '<div class="actions"><button class="primary" value="search">Search transcription</button>'+
    (aiAvailable?'<button class="outline" value="ask">'+askAssistant+'</button>':'')+'</div></form>');
}
async function sheetTask(form,message,task,done) {
  if (sheetRequest && !sheetRequest.signal.aborted) return;
  const request=new AbortController();
  sheetRequest=request;
  const status=form.querySelector('.request-status');
  const buttons=form.querySelectorAll('button[type="submit"],button:not([type])');
  buttons.forEach(button=>button.disabled=true);
  status.dataset.pending='true';
  status.textContent=message;
  try {
    const result=await task(request.signal);
    if (!request.signal.aborted && dialog.open && form.isConnected) done(result);
  } catch (error) {
    if (!request.signal.aborted && form.isConnected) status.textContent=error.message;
  } finally {
    buttons.forEach(button=>button.disabled=false);
    delete status.dataset.pending;
    if (sheetRequest===request) sheetRequest=null;
  }
}
async function beginVoice() {
  if (recognition || recording) return;
  if (!providerVoice && navigator.onLine!==false && window.MediaRecorder && navigator.mediaDevices?.getUserMedia) {
    showSheet('Dictate in Urdu','<p id="voice-check" class="request-status" data-pending="true" role="status">Checking available dictation options…</p>');
    const marker=dialog.querySelector('#voice-check');
    await refreshAiCapabilities();
    if (!dialog.open || !marker.isConnected) return;
  }
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRecord=providerVoice && window.MediaRecorder && navigator.mediaDevices?.getUserMedia;
  if (!canRecord && !Recognition) return showSheet('Dictate in Urdu','<p>Use your keyboard’s microphone and choose Urdu, if your device supports it.</p>'+btn('focus-query','Back to search','primary'));
  showSheet('Dictate in Urdu',canRecord?'<p>Record up to 25 seconds and review the transcript before searching or asking a question.</p>'+
    '<p class="muted assistant-privacy">'+escape(privacyNote())+'</p><div class="actions">'+
    btn('record-voice','Record audio','primary','mic')+btn(Recognition?'start-voice':'focus-query',Recognition?'Use browser dictation':'Use keyboard dictation')+'</div>':
    '<p>Your browser’s speech service may process dictation online. You can edit the transcript before searching.</p>'+btn('start-voice','Start listening','primary','mic'));
}
function listen() {
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  if (recognition || !Recognition) return;
  const session=new Recognition();
  let finished=false;
  recognition=session;
  session.lang='ur-PK';
  session.onresult=event=>{
    const text=event.results[0]?.[0]?.transcript;
    if (text && dialog.open && recognition===session) { finished=true; reviewTranscript(text,'dictation'); }
  };
  session.onerror=event=>{
    finished=true;
    if (event.error!=='aborted' && recognition===session && dialog.open) showSheet('Dictation unavailable','<p>Check microphone access or use your keyboard’s dictation.</p>'+btn('focus-query','Use keyboard dictation','primary'));
  };
  session.onend=()=>{
    if (recognition!==session) return;
    recognition=null;
    if (!finished && dialog.open) showSheet('No speech detected','<p>Try speaking closer to the microphone.</p>'+btn('voice','Try again','primary'));
  };
  showSheet('Listening…','<p>Speak your word or verse in Urdu.</p>'+btn('close','Cancel','outline'));
  try { session.start(); }
  catch { recognition=null; announce('Your browser could not start dictation.'); }
}
function finishRecording(session) {
  clearTimeout(session.timer);
  if (session.recorder?.state==='recording') session.recorder.stop();
  session.stream?.getTracks().forEach(track=>track.stop());
}
async function recordVoice() {
  if (recording) return;
  const session={};
  recording=session;
  showSheet('Allow microphone access','<p>When your browser asks, allow microphone access to start recording.</p>'+btn('close','Cancel'));
  try {
    session.stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if (recording!==session) { finishRecording(session); return; }
    const supported=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));
    const recorder=new MediaRecorder(session.stream,supported?{mimeType:supported,audioBitsPerSecond:64000}:undefined);
    session.recorder=recorder;
    const chunks=[];
    recorder.ondataavailable=event=>{ if (event.data.size) chunks.push(event.data); };
    recorder.onstop=()=>{
      if (recording!==session || !dialog.open) return;
      recording=null;
      finishRecording(session);
      const type=(recorder.mimeType || chunks[0]?.type || '').split(';')[0];
      const clip=new Blob(chunks,{type:type==='audio/mp4'?'audio/m4a':type});
      showSheet('Dictate in Urdu','<div id="recording-status"><p class="request-status" role="status"></p>'+btn('voice','Record again')+'</div>');
      sheetTask(dialog.querySelector('#recording-status'),assistantName+' is transcribing…',async signal=>{
        if (!clip.size || !clip.type) throw new Error('No supported audio was recorded. Try browser or keyboard dictation.');
        if (clip.size>2_200_000) throw new Error('This recording is too large. Try a shorter clip.');
        const audio=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=()=>reject(new Error('The recording could not be read. Try again.'));
          reader.readAsDataURL(clip);
        });
        if (signal.aborted) return;
        return api('transcribe',{audio,online:true},signal);
      },result=>{
        if (!result.text.trim()) throw new Error('No speech was recognized. Try again closer to the microphone.');
        reviewTranscript(result.text,'audio');
      });
    };
    recorder.onerror=()=>{
      if (recording!==session) return;
      recording=null;
      finishRecording(session);
      showSheet('Recording unavailable','<p>Try browser or keyboard dictation.</p>'+btn('voice','Dictation options','primary'));
    };
    recorder.start();
    session.timer=setTimeout(()=>finishRecording(session),25000);
    showSheet('Recording','<p class="request-status recording-status" role="status" data-pending="true">Speak now. Recording stops after 25 seconds.</p>'+
      '<div class="actions">'+btn('stop-voice','Transcribe recording','primary','mic')+btn('close','Discard')+'</div>');
  } catch {
    if (recording!==session) return;
    recording=null;
    finishRecording(session);
    showSheet('Microphone unavailable','<p>Check your browser’s microphone permissions or use your keyboard’s dictation.</p>'+btn('focus-query','Use keyboard dictation','primary'));
  }
}
function imageSheet() {
  refreshAiCapabilities();
  showSheet('Search a photo','<form id="image-form" class="assistant-form"><div class="media-pickers">'+
    '<label class="media-picker"><input name="gallery" type="file" accept="image/*">'+icon('image',20)+' Choose photo</label>'+
    '<label class="media-picker"><input name="camera" type="file" accept="image/*" capture="environment">'+icon('camera',20)+' Use camera</label></div>'+
    '<div class="photo-selection" hidden><img alt="" width="52" height="52"><p role="status"></p></div>'+
    '<label for="image-question">Question about the photo (optional)</label><textarea class="field" id="image-question" name="question" rows="2" maxlength="500" dir="auto" placeholder="What does the second line mean?"></textarea>'+
    '<p class="muted assistant-privacy">'+escape(privacyNote())+'</p><button class="primary" type="submit">Read photo</button><p class="request-status" id="image-status" role="status"></p></form>');
}
function releasePhoto() {
  if (photoURL) URL.revokeObjectURL(photoURL);
  photoURL=undefined;
}
async function imageData(file) {
  if (!file?.size) throw new Error('Choose a photo first.');
  if (file.size>20_000_000) throw new Error('Choose an image smaller than 20 MB.');
  let bitmap;
  try { bitmap=await createImageBitmap(file); }
  catch { throw new Error('Choose a photo your browser can open, such as a JPG or PNG.'); }
  const scale=Math.min(1,1900/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d',{alpha:false});
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg',0.88);
}
function download(content,type,name) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=name;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function libraryText(title,rows) {
  const entries=rows.map(row=>[row.query,row.entry.title,row.entry.urdu,row.entry.roman,row.entry.meaning,
    row.entry.detail,byId[row.entry.poet]?.title,row.entry.source,row.note,row.tags.join(', ')].filter(Boolean).join('\n'));
  return [title,...entries].join('\n\n');
}
function closeSheet() {
  finishTour();
  if (!dialog.open) return;
  endSheetActivity();
  dialog.close();
}
function endSheetActivity() {
  const session=recognition;
  recognition=null;
  session?.abort();
  if (recording) {
    const clip=recording;
    recording=null;
    finishRecording(clip);
  }
  sheetRequest?.abort();
  releasePhoto();
  releasePlayback();
}
dialog.addEventListener('cancel',endSheetActivity);
dialog.addEventListener('close',()=>{
  if (dialog.open) return;
  endSheetActivity();
  dialog.dataset.flash='';
  dialog.dataset.word='';
});
function safeDelete(action,id,message) {
  showSheet('Confirm removal','<p>'+escape(message)+'</p><div class="actions">'+btn('close','Cancel')+btn(action,'Remove','primary','trash',id)+'</div>');
}
document.addEventListener('click',async event=>{
  const control=event.target.closest('[data-action]');
  if (!control) {
    if (event.target.closest('.nav-link[href="#discover"]')) {
      topic=''; browseFilters={form:'',poet:'',era:''};
      if(page==='discover')startPage('discover');
    }
    if (event.target.closest('.nav-link[href="#words"]') && page==='words')startPage('words');
    return;
  }
  const {action,value}=control.dataset;
  const entry=entryFor(value);
  switch (action) {
    case 'browse-tab':
      shelfTab=value; indexPage=0; render();
      main.querySelector('.folio-tabs [aria-pressed=true]')?.focus({preventScroll:true});
      reveal(main.querySelector('.index-lines,.tiles,.recording-shelf'),'--motion-sheet');
      break;
    case 'reshuffle': {
      const tab=shelfTab;
      nextEdition(page);
      shelfTab=tab;
      render();
      reveal(main.querySelector('.keepsake'),'--motion-page',true);
      main.querySelector('[data-action=reshuffle]')?.focus({preventScroll:true});
      break;
    }
    case 'page-back':case 'page-forward':
      indexPage=Math.max(0,indexPage+(action==='page-forward'?1:-1));
      render();
      main.querySelector('.index-meta')?.focus({preventScroll:true});
      main.querySelector('.index-meta')?.scrollIntoView({block:'start'});
      break;
    case 'set-theme':
      if (['system','light','dark'].includes(value)) {
        state.settings.theme=value; commit(); theme(); render();
        main.querySelector('[data-action="set-theme"][data-value="'+value+'"]')?.focus({preventScroll:true});
      }
      break;
    case 'theme':
      state.settings.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'; commit(); theme(); if(page==='settings') render(); break;
    case 'search': runSearch(value); break;
    case 'catalog-search': {
      const field=document.querySelector('#query');
      if (field.reportValidity()) runSearch(field.value,false);
      break;
    }
    case 'explain-verse': {
      showSheet('Explain this shair','<div class="verse-explanation"><p class="request-status" role="status"></p></div>');
      const panel=dialog.querySelector('.verse-explanation');
      await sheetTask(panel,assistantThinking,async signal=>{
        const result=await api('search',{query:entry.urdu,online:true},signal);
        if(!result.explanation?.meaning) throw new Error('An interpretation is unavailable right now. You can still tap individual Urdu words.');
        return result.explanation;
      },explanation=>{
        if(page==='results' && active===entry){onlineExplanation=explanation;depth='quick';render();closeSheet();main.querySelector('.interpretation')?.scrollIntoView({block:'center'});}
        else panel.innerHTML='<p>'+escape(explanation.meaning)+'</p>';
      });
      break;
    }
    case 'entry': closeSheet(); showEntry(entry); break;
    case 'word-sheet': wordSheet(entry); dialog.dataset.word=value; break;
    case 'word-token': wordToken(value); break;
    case 'reading': {
      if (!entry?.urdu) break;
      const deck=page==='home'?dailyReading().items:page==='discover'?filteredPoems():grouped(selectVerses());
      readerOrigin=location.href;
      history.pushState({sukhanReader:true},'','#read/'+entry.id);
      showReader(entry,deck);
      main.querySelector('[data-action="reading-close"]')?.focus();
      break;
    }
    case 'reading-close':
      if (history.state?.sukhanReader && readerOrigin) history.back();
      else if (readerEntry) showEntry(readerEntry);
      break;
    case 'reading-step': stepReader(Number(value)); break;
    case 'reading-script':
      state.settings.readingView=value; commit(); render();
      main.querySelector('[data-action="reading-script"][data-value="'+value+'"]')?.focus({preventScroll:true});
      break;
    case 'recordings': recordingList(); break;
    case 'recording': {
      const track=recordings.find(item=>item.id===value);
      if (track) playRecording(track);
      break;
    }
    case 'depth': depth=value; render(); requestAnimationFrame(()=>main.querySelector('[data-action="depth"][data-value="'+value+'"]')?.focus({preventScroll:true})); break;
    case 'tour':tour(Number(value));break;
    case 'tour-search':
      dialog.querySelector('.tour-note').textContent=lookup('ishk ne ghalib').matches.some(p=>p.id==='ishq-ne-ghalib')?'Found in Sukhan · Ishq ne Ghalib':'Try searching for “ishq ne ghalib” on Home.';
      reveal(dialog.querySelector('.tour-verse'),'--motion-sheet');
      break;
    case 'tour-word':
      dialog.querySelector('.tour-note').textContent='Ishq · '+byId.ishq.meaning;
      break;
    case 'favorite': {
      if (!entry) return;
      const added=!state.saved[value];
      if (!added) { removeSaved(state,value); if(commit()) announce('Removed from your library'); }
      else { saveEntry(state,entry); if(commit()) announce('Saved to your library'); }
      const wasInSheet=dialog.contains(control);
      render();
      if(dialog.open && dialog.dataset.tour==='2'){
        control.outerHTML=favorite(entry);
        dialog.querySelector('.tour-note').textContent=added?'Saved in Library':'Removed from Library';
      }
      if(dialog.open && dialog.dataset.word===value) wordSheet(entry);
      if(dialog.open && dialog.dataset.flash!=='') flash(Number(dialog.dataset.flash),dialog.dataset.reveal==='true');
      const target=[...(wasInSheet?dialog:main).querySelectorAll('[data-action="favorite"]')].find(button=>button.dataset.value===value);
      target?.focus({preventScroll:true});
      if (added) target?.classList.add('just-saved');
      break;
    }
    case 'paste':
      try { const text=await navigator.clipboard.readText(); if(text) putQuery(text); else announce('Clipboard is empty.'); }
      catch { document.querySelector('#query').focus(); announce('Paste into the search field using your keyboard.'); }
      break;
    case 'close': closeSheet(); break;
    case 'speak': if (entry) listenText(entry.urdu,{pronunciation:entry.pronunciation,roman:entry.roman}); break;
    case 'listen-text': listenText(value); break;
    case 'listen-meaning': listenText(value,{language:state.settings.language==='roman' || /\p{Script=Arabic}/u.test(value)?'ur':'en'}); break;
    case 'listen-test': listenText('ہر لفظ ایک نئی کہانی سناتا ہے۔',{sample:true}); break;
    case 'listen-signin': navigate('our-sukhan'); break;
    case 'play-ready': {
      const audio=dialog.querySelector('audio');
      audio?.play().catch(()=>{if (audio.isConnected) dialog.querySelector('.request-status').textContent='This audio could not play. Close and try again.';});
      break;
    }
    case 'send-couplet': {
      if (role!=='editor' || !entry || control.disabled) break;
      control.disabled=true;
      try {
        await room.sendCouplet(value);
        if (control.isConnected) {
          control.outerHTML=sendAsLetter(entry);
          main.querySelector('[data-letter="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
        }
        announce('Letter sent to Roha.');
      } catch (error) { announce(error.message); }
      finally { control.disabled=false; }
      break;
    }
    case 'copy-urdu': if(entry) await copy(entry.urdu); break;
    case 'copy-roman': if(entry) await copy(entry.roman); break;
    case 'share': if(entry) openCard(dialog,entry,byId[entry.poet]?.title,showSheet,announce); break;
    case 'poet-index': topic=''; browseFilters={form:'',era:'',poet:value};navigate('discover');break;
    case 'topic': topic=value; browseFilters={form:'',poet:'',era:''}; navigate('discover'); break;
    case 'all-topics': topic=''; browseFilters={form:'',poet:'',era:''}; navigate('discover'); break;
    case 'daily-next': {
      const {today,items,key,position}=dailyReading();
      if (items.length<2) return;
      const positions=state.daily.day===today?state.daily.positions:{};
      state.daily={day:today,positions:{...positions,[key]:(position+1)%items.length}};
      commit();
      render();
      main.querySelector('[data-action="daily-next"]')?.focus({preventScroll:true});
      reveal(main.querySelector('.daily-edition .poetry-card'),'--motion-sheet');
      break;
    }
    case 'daily-jump': document.querySelector('#daily-page')?.scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'}); break;
    case 'random': {
      const pool=page==='discover'?filteredPoems():poems.filter(p=>!p.archive);
      const choices=Math.random()<.6?pool.slice(0,12):pool;
      if (choices.length) showEntry(choices[Math.floor(Math.random()*choices.length)]);
      else announce('Change the poetry filters to pick a verse.');
      break;
    }
    case 'flash': flash(Number(value)); break;
    case 'reveal': flash(Number(value),true); break;
    case 'practice-kind':
      lesson={kind:value,index:0,answer:null};
      render();
      main.querySelector('[data-action="practice-kind"][data-value="'+value+'"]')?.focus({preventScroll:true});
      break;
    case 'practice-answer': {
      if (lesson.answer!==null) break;
      lesson.answer=Number(value);
      const day=readingDay();
      const question=practiceQuestion(lesson.kind,day,lesson.index);
      if (question.options[lesson.answer]===question.correct) { state.practice=markPractice(state.practice,day); commit(); }
      render();
      main.querySelector('[data-action="practice-next"]')?.focus({preventScroll:true});
      break;
    }
    case 'practice-next':
      lesson.index++; lesson.answer=null; render();
      main.querySelector('[data-action="practice-answer"]')?.focus({preventScroll:true});
      break;
    case 'bait-pick': if (entry) takeBaitTurn(entry.urdu,entry); break;
    case 'bait-new': resetBait(); render(); main.querySelector('#bait-input')?.focus(); break;
    case 'read-later': {
      if (!entry) break;
      const added=!state.reading.includes(value);
      if (added) { saveEntry(state,entry); state.reading.push(value); }
      else state.reading=state.reading.filter(id=>id!==value);
      if (commit()) announce(added?'Added to Currently reading':'Removed from Currently reading');
      render();
      break;
    }
    case 'journal-new': journalEditor(entry?{quote:entry.urdu}:{}); break;
    case 'journal-edit': if (state.journal[value]) journalEditor(state.journal[value],value); break;
    case 'journal-remove': safeDelete('confirm-journal',value,'Remove this journal entry from this device?'); break;
    case 'confirm-journal': delete state.journal[value]; commit(); closeSheet(); render(); break;
    case 'export-pdf': printLibrary(value); break;
    case 'library-filter': libraryFilter=value; collectionId=''; render(); break;
    case 'view-collection': collectionId=value; librarySearch=''; render(); break;
    case 'new-collection': collectionEditor(); break;
    case 'rename-collection': collectionEditor(value); break;
    case 'delete-collection': safeDelete('confirm-collection',value,'Remove this collection? Its entries will stay in your library.'); break;
    case 'confirm-collection': delete state.collections[value]; if(collectionId===value) collectionId=''; commit(); closeSheet(); render(); break;
    case 'remove-collection-item': state.collections[collectionId].ids=state.collections[collectionId].ids.filter(id=>id!==value); commit(); render(); break;
    case 'annotate': notesEditor(value,false); break;
    case 'recent-notes': notesEditor(value,true); break;
    case 'delete-recent': delete state.history[value]; commit(); render(); break;
    case 'clear-history': safeDelete('confirm-history','','Clear all recent searches from this device? Your saved library stays available.'); break;
    case 'confirm-history': state.history={}; commit(); closeSheet(); render(); break;
    case 'export-json':
      download(JSON.stringify({version:1,...state},null,2),'application/json','sukhan-library.json'); break;
    case 'export-text': {
      const sections=[['Saved entries',Object.values(state.saved)],['Recent searches',recentRows().map(([,row])=>row)],...Object.values(state.collections).map(item=>[item.name,item.ids.map(id=>state.saved[id]).filter(Boolean)])];
      download(sections.map(([title,rows])=>libraryText(title,rows)).join('\n\n'),'text/plain;charset=utf-8','sukhan-library.txt'); break;
    }
    case 'export-collection': {
      const item=state.collections[value];
      if (!item) break;
      const entries=item.ids.map(id=>state.saved[id]).filter(Boolean);
      const filename=item.name.replace(/[^\p{L}\p{N}-]+/gu,'-').replace(/^-+|-+$/g,'') || 'collection';
      download(libraryText(item.name,entries),'text/plain;charset=utf-8','sukhan-'+filename+'.txt'); break;
    }
    case 'voice': beginVoice(); break;
    case 'start-voice': listen(); break;
    case 'record-voice': recordVoice(); break;
    case 'stop-voice': if (recording) { control.disabled=true; finishRecording(recording); } break;
    case 'image': imageSheet(); break;
    case 'ask-ai': askSheet(); break;
    case 'focus-query': closeSheet(); document.querySelector('#query')?.focus(); break;
    case 'ask-shair': {
      const input=document.querySelector('#query');
      input.placeholder='Type or paste a line of poetry…';
      input.focus();
      break;
    }
    case 'copy-entry-link': await copy(new URL('#entry/'+value,location.href).href); break;
    case 'copy-link': await copy(location.origin+'/?q='); break;
    case 'install': if(installPrompt) { await installPrompt.prompt(); installPrompt=null; render(); } break;
  }
});
document.addEventListener('input',event=>{
  if(event.target.id!=='word-filter')return;
  wordFilter=event.target.value;
  indexPage=0;
  main.querySelector('#word-results').innerHTML=wordResults();
});
document.addEventListener('change',event=>{
  const field=event.target;
  if (field.dataset.daily || field.dataset.browse) {
    if(field.dataset.browse)indexPage=0;
    if (field.dataset.daily==='mood') dailyMood=field.value;
    if (field.dataset.daily==='form') dailyForm=field.value;
    if (field.dataset.browse==='mood') topic=field.value;
    else if (field.dataset.browse) browseFilters[field.dataset.browse]=field.value;
    const selector=field.dataset.daily?'[data-daily="'+field.dataset.daily+'"]':'[data-browse="'+field.dataset.browse+'"]';
    render();
    main.querySelector(selector)?.focus({preventScroll:true});
    return;
  }
  if (field.form?.id==='image-form' && field.type==='file') {
    const file=field.files[0];
    if (!file) return;
    field.form.elements[field.name==='gallery'?'camera':'gallery'].value='';
    const preview=field.form.querySelector('.photo-selection');
    releasePhoto();
    photoURL=URL.createObjectURL(file);
    const image=preview.querySelector('img');
    image.hidden=false;
    image.onerror=()=>{ image.hidden=true; };
    image.src=photoURL;
    preview.querySelector('p').textContent=file.name;
    preview.hidden=false;
    return;
  }
  const key=event.target.dataset.setting;
  if (!key) return;
  state.settings[key]=event.target.type==='checkbox'?event.target.checked:event.target.value;
  commit();
  theme();
  if (key==='interface') {
    render();
    main.querySelector('[data-setting="interface"]')?.focus({preventScroll:true});
  }
});
main.addEventListener('input',event=>{
  const field=event.target;
  if (field.type!=='range') return;
  const property={urduSize:'--urdu-scale',urduSpacing:'--urdu-leading'}[field.dataset.setting];
  if (property) document.documentElement.style.setProperty(property,field.value);
});
dialog.addEventListener('input',event=>{
  if (event.target.id==='image-question') event.target.form.querySelector('[type="submit"]').textContent=event.target.value.trim()?'Ask about photo':'Read photo';
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if (form.id==='card-form' || form.dataset.roomForm) return;
  event.preventDefault();
  const data=new FormData(form);
  if (form.id==='search-form') runSearch(data.get('query'));
  if (form.id==='bait-form') takeBaitTurn(data.get('verse'));
  if (form.id==='journal-form') {
    const quote=data.get('quote').trim(), note=data.get('note').trim();
    if (!quote && !note) return announce('Add a line or a note first.');
    const id=form.dataset.id || crypto.randomUUID();
    state.journal[id]={date:data.get('date'),quote,note};
    if (commit()) announce('Journal entry saved');
    closeSheet();
    libraryFilter='journal';
    collectionId='';
    librarySearch='';
    navigate('library');
  }
  if (form.id==='library-filter-form') {
    librarySearch=data.get('text'); order=data.get('order'); render();
  }
  if (form.id==='collection-form') {
    const name=data.get('name').trim();
    if (!name) return announce('Enter a collection name.');
    if (Object.entries(state.collections).some(([id,item])=>id!==form.dataset.id&&normalize(item.name)===normalize(name))) return announce('That collection already exists.');
    const id=form.dataset.id || crypto.randomUUID();
    state.collections[id]={...state.collections[id],name,ids:state.collections[id]?.ids||[]};
    commit(); closeSheet(); libraryFilter='collections'; collectionId=id; navigate('library');
  }
  if (form.id==='notes-form') {
    const id=form.dataset.id;
    const recent=form.dataset.recent==='true';
    const item=(recent?state.history:state.saved)[id];
    if (!item) return;
    item.note=data.get('note').trim();
    item.tags=[...new Set(data.get('tags').split(',').map(tag=>tag.trim()).filter(Boolean))];
    if (!recent) for (const [key,value] of Object.entries(state.collections)) {
      value.ids=value.ids.filter(itemId=>itemId!==id);
      if (data.getAll('collections').includes(key)) value.ids.push(id);
    }
    if(commit()) announce('Notes saved');
    closeSheet(); render();
  }
  if (form.id==='followup-form') {
    const id=requestId;
    followupQuestion=data.get('question').trim();
    const answer=form.parentElement.querySelector('#followup-answer');
    const button=form.querySelector('button');
    button.disabled=true;
    answer.dataset.pending='true';
    answer.textContent=assistantThinking;
    try {
      const result=await api('followup',{id:active.id,question:followupQuestion,language:state.settings.language});
      if(id===requestId) followup=assistantName+' · '+result.text;
    } catch(error) { if(id===requestId) followup=error.message; }
    if(id===requestId) {
      answer.textContent=followup;
      const listen=answer.parentElement?.querySelector('#followup-listen');
      if (listen) listen.innerHTML=followupListen();
      button.disabled=false;
      delete answer.dataset.pending;
    }
  }
  if (form.id==='ask-form') sheetTask(form,assistantThinking,signal=>
    api('ask',{question:data.get('question'),language:state.settings.language,online:true},signal),result=>{
      if (!result.text.trim()) throw new Error('No answer came back. Try rephrasing the question.');
      showAnswer(result.text);
    });
  if (form.id==='image-form') {
    const question=data.get('question')?.trim();
    sheetTask(form,question?assistantThinking:assistantName+' is reading your photo…',async signal=>{
      const image=await imageData(data.get('camera')?.size?data.get('camera'):data.get('gallery'));
      if (signal.aborted) return;
      return api('ocr',{image,question,language:state.settings.language},signal);
    },result=>{
      if (!result.text.trim()) throw new Error('No legible text was found. Try a clearer photo.');
      if (question) showAnswer(result.text);
      else reviewTranscript(result.text,'photo');
    });
  }
  if (form.id==='review-form') {
    if (event.submitter?.value==='ask') { askSheet(data.get('query')); return; }
    closeSheet();
    putQuery(data.get('query'));
    runSearch(data.get('query'));
  }
});
function openRoute() {
  const route=location.hash.slice(1);
  const reading=/^read\/([a-z0-9-]+)$/.exec(route);
  const readingEntry=reading && entryFor(reading[1]);
  if (readingEntry?.urdu) { showReader(readingEntry,history.state?.sukhanReader && readerDeck.length?readerDeck:selectVerses()); return; }
  const match=/^entry\/([a-z0-9-]+)$/.exec(route);
  const entry=match && entryFor(match[1]);
  if (entry) showEntry(entry);
  else startPage(route);
}
main.addEventListener('pointerdown',event=>{
  if (event.pointerType==='mouse' || !event.isPrimary || !event.target.closest('.reader-plate')) return;
  readerSwipe={id:event.pointerId,x:event.clientX,y:event.clientY};
});
main.addEventListener('pointerup',event=>{
  if (readerSwipe?.id!==event.pointerId) return;
  const x=event.clientX-readerSwipe.x, y=event.clientY-readerSwipe.y;
  readerSwipe=null;
  if (Math.abs(x)<55 || Math.abs(y)>Math.abs(x)*.6) return;
  readerSuppressClick=performance.now()+320;
  stepReader((x<0?1:-1)*(document.documentElement.dir==='rtl'?-1:1));
});
main.addEventListener('pointercancel',()=>{readerSwipe=null;});
main.addEventListener('click',event=>{
  if (performance.now()<readerSuppressClick && event.target.closest('.reader-plate')) event.stopImmediatePropagation();
},true);
document.addEventListener('keydown',event=>{
  if (page!=='reader' || dialog.open || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stepReader((event.key==='ArrowRight'?1:-1)*(document.documentElement.dir==='rtl'?-1:1));
});
window.addEventListener('hashchange',openRoute);
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault(); installPrompt=event; if(page==='settings') render();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);
window.addEventListener('storage',event=>{ if(event.key===storageKey(role)){ state=load(localStorage,role); theme(); render(); } });
theme();
dialog.dataset.flash='';
dialog.dataset.word='';
openRoute();
if (page!=='our-sukhan') room.refresh().then(()=>{
  if(page!=='home'||location.search||incoming||dialog.open||document.activeElement!==document.body)return;
  try{if(!localStorage.getItem(tourKey))tour();}catch{}
});
const queryParams=new URLSearchParams(location.search);
const incoming=queryParams.get('q') || queryParams.get('text') || (queryParams.has('share')?queryParams.get('title') || queryParams.get('url'):'');
if (incoming) history.replaceState(null,'',location.pathname);
if (queryParams.get('quick')==='1') requestAnimationFrame(()=>document.querySelector('#query').focus());
if (incoming) runSearch(incoming,state.settings.online===true);
function refreshAiCapabilities() {
  if (statusRequest) return statusRequest;
  statusRequest=fetch('/api/status',{cache:'no-store',signal:AbortSignal.timeout(12000)}).then(async response=>{
    if (!response.ok) return;
    const data=await response.json();
    if (typeof data.ai!=='boolean') return;
    const changed=aiAvailable!==data.ai || aiProvider!==data.provider;
    aiAvailable=data.ai;
    aiProvider=data.provider;
    providerVoice=data.voice===true;
    personalVoiceAvailable=data.personalVoice===true;
    if (changed && !dialog.open && document.activeElement===document.body && (page==='settings' || page==='results' && !pending)) render();
  }).catch(()=>{}).finally(()=>{ statusRequest=null; });
  return statusRequest;
}
refreshAiCapabilities();
setInterval(()=>{
  if (page!=='home' || document.hidden || reducedMotion.matches || state.settings.interface==='urdu') return;
  const field=main.querySelector('#query');
  if (!field || document.activeElement===field || field.value) return;
  searchExample=(searchExample+1)%searchExamples.length;
  field.placeholder=searchPrompt();
},6400);
window.addEventListener('online',refreshAiCapabilities);
window.addEventListener('pageshow',event=>{ if(event.persisted) room.refresh(); });
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) refreshAiCapabilities(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
