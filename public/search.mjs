import { catalog, poems, references, topics } from './catalog.mjs';

export function normalize(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ۀة]/g,'ہ').replace(/[\u200c\u200dـ]/g,'')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function phonetic(value) {
  return value.replace(/khv/g,'khw').replace(/gh?av/g,'gaw')
    .replace(/\b(?:ishq|ishk|eshq)\b/g,'ishk').replace(/\b(?:nahin|nahi|nehin)\b/g,'nahi')
    .replace(/\b(?:mire|mere|meray)\b/g,'mere').replace(/\b(te?ri|teree|tire)\b/g,'teri')
    .replace(/([aeiou])\1+/g,'$1').replace(/\b(?:ki|ke|kay)\b/g,'ke')
    .replace(/\b(?:kia|kyaa)\b/g,'kya').replace(/\b(?:mein|main|men)\b/g,'me');
}
function distance(a,b) {
  let previous = Array.from({length:b.length + 1}, (_,i) => i);
  for (let i = 0; i < a.length; i++) {
    const current = [i + 1];
    for (let j = 0; j < b.length; j++) {
      current.push(Math.min(previous[j+1]+1,current[j]+1,previous[j]+Number(a[i]!==b[j])));
    }
    previous = current;
  }
  return previous[b.length];
}
function queryText(value) {
  return normalize(value)
    .replace(/^(?:what does|what is(?: the meaning of)?|meaning of|define|explain|complete|identify|who wrote|who was|who is)\s+/, '')
    .replace(/^(?:اس شعر کو مکمل کریں|یہ شعر کس کا ہے|مطلب بتائیں|معنی بتائیں)\s+/, '')
    .replace(/ (?:mean(?:ing)?|in)(?: (?:in|urdu|english|poetry|literature))*$/, '')
    .replace(/ (?:k[ai] (?:matlab|maani|meaning)(?: kya hai)?|kya hota hai|meaning)$/, '')
    .replace(/ (?:ک[اے] (?:مطلب|معنی)(?: کیا (?:ہے|ہیں))?|کا مفہوم|یہ شعر کس کا ہے|مکمل کریں)$/, '')
    .trim();
}
// Keep fuzzy matching bounded as the archive grows. An exact word or a
// remembered pair of words narrows candidates before the edit-distance pass.
let index;
function searchIndex(){
  if(index)return index;
  const tokens=new Map(),base=[],all=[];
  for(const entry of catalog){
    const candidates=[...new Set([entry.title,entry.urdu,entry.roman,...entry.urdu.split('\n'),
      ...entry.roman.split('\n'),...(entry.aliases||[])].map(normalize).filter(Boolean))];
    const item={entry,candidates};
    all.push(item);
    if(!entry.archive || entry.type==='poet')base.push(item);
    if(!entry.archive)continue;
    for(const term of new Set(candidates.flatMap(c=>phonetic(c).split(' ')))){
      if(!tokens.has(term))tokens.set(term,[]);
      tokens.get(term).push(item);
    }
  }
  return index={tokens,base,all};
}
function shortlist(query){
  const {tokens,base,all}=searchIndex();
  const terms=[...new Set(phonetic(query).split(' '))];
  if(terms.length===1)return all.filter(({entry})=>entry.type!=='shair'||!entry.archive);
  const overlap=new Map();
  for(const term of terms)for(const row of tokens.get(term)||[]){
    overlap.set(row,(overlap.get(row)||0)+1);
  }
  const ranked=[...overlap].sort((a,b)=>b[1]-a[1]);
  return [...new Set([...base,...ranked.slice(0,125).map(([row])=>row)])];
}
function score(query, candidate) {
  if (query === candidate) return 1;
  const a = phonetic(query), b = phonetic(candidate);
  if (a === b) return 0.97;
  if (a.length >= 7 && (' '+b+' ').includes(' '+a+' ')) return a.includes(' ') ? 0.94 : 0.74;
  if (a.length < 4 || a.length > b.length / 0.67 || a.length>170) return 0;
  const count = a.split(' ').length;
  const parts = b.split(' ');
  const variants = [b];
  if (count >= 3 && parts.length > count) {
    for (let i = 0; i + count <= parts.length; i++) variants.push(parts.slice(i,i+count).join(' '));
  }
  return Math.max(...variants.map(v => 1-distance(a,v)/Math.max(a.length,v.length))) * 0.94;
}
export function lookup(value) {
  const query = queryText(value);
  if (!query) return { matches: [] };
  const matches = shortlist(query).map(({entry,candidates}) => ({entry,score:Math.max(...candidates.map(candidate => score(query,candidate)))}))
    .filter(match => match.score >= 0.63).sort((a,b)=>b.score-a.score);
  const [first,second] = matches;
  const gap = first ? first.score - (second?.score || 0) : 0;
  const direct = first && (first.score === 1 && gap > 0 || first.score >= 0.94 && gap >= 0.02 || first.score >= 0.78 && gap >= 0.09);
  return { entry:direct ? first.entry : null, approximate:!!direct && first.score < 0.97, matches:matches.slice(0,4).map(match=>match.entry) };
}

export function findTopic(value) {
  const query=normalize(value).replace(/^(?:(?:show|give|find)\s+(?:me\s+)?)?(?:a\s+)?(?:poetry|poems?|verses?|ashaar|shayari|couplets?|shairs?) (?:about|on|for) /,'');
  return topics.find(topic=>topic.some(term=>normalize(term)===query)) ||
    topics.find(([label])=>Array.isArray(moodWords[label]) && moodWords[label].includes(query));
}

const moodWords={
  Intezaar:['waiting','wait','someone who wont come','someone who won t come','intizar','intezar','muntazir'],
  Tanhaai:['alone','lonely','loneliness','solitude','akelapan','tanhai'],
  Hijr:['apart','separation','parting','breakup','judai','missing someone'],
  Yaadein:['nostalgia','memories','remembering','yaad','yadein'],
  Watan:['homeland','exile','homesick','patriotism','desh'],
  Shikwa:['complaint','grievance','unfairness','shikva'],
  Ishq:['love','lovers','romance','mohabbat','ishk'],
  Vasl:['reunion','reunite','meeting again','wasl'],
  Falsafa:['philosophy','existence','meaning of life'],
  Roohaniyat:['spirituality','faith','prayer','devotion'],
  Waqt:['time','passing time','getting old']
};

export function moodForQuery(value) {
  const query=normalize(value);
  if (!/(?:\b(?:about|feeling|poetry|couplet|verse|shayari|shair|poem|ghazal|nazm|rubai|qita)\b|(?:پر|کے بارے میں) (?:شعر|شاعری))/u.test(query)) return null;
  const exact=findTopic(value);
  if (exact) return exact;
  const match=Object.entries(moodWords).find(([,terms])=>terms.some(term=>(' '+query+' ').includes(' '+term+' ')));
  return match?topics.find(([label])=>label===match[0]):null;
}

export function formForQuery(value) {
  const query=normalize(value);
  if (/^(?:ghazals?|غزل|غزلیں)$/u.test(query)) return 'ghazal';
  if (/^(?:nazms?|نظم|نظمیں)$/u.test(query)) return 'nazm';
  if (/^(?:rubai|rubaai|rubaiyat|رباعی|رباعیات)$/u.test(query)) return 'rubai';
  if (/^(?:qita|qataat|قطعہ|قطعات)$/u.test(query)) return 'qita';
  const request=/^(?:(?:show|give|find|recommend) (?:me )?|(?:a|some) )(?:(?:a|some) )?(ghazals?|nazms?|rubaais?|qita)(?:\s|$)/u.exec(query);
  return request?formForQuery(request[1].replace(/rubaais?$/u,'rubai')):'';
}

let verseIndex;
function buildVerseIndex(){
  const map=new Map();
  for(const verse of [...poems,...references]){
    const terms=new Set([...normalize(verse.urdu).split(' '),...phonetic(normalize(verse.roman)).split(' ')]);
    for(const t of terms){
      if(!map.has(t))map.set(t,[]);
      map.get(t).push(verse);
    }
  }
  return map;
}
export function versesContaining(word) {
  const query=normalize(word);
  if (!query) return [];
  const script=/\p{Script=Arabic}/u.test(query)?'urdu':'roman';
  const match=script==='roman'?phonetic(query):query;
  if(!match.includes(' '))return (verseIndex ||= buildVerseIndex()).get(match)||[];
  return [...poems,...references].filter(verse=>{
    const plain=normalize(verse[script]);
    return (' '+(script==='roman'?phonetic(plain):plain)+' ').includes(' '+match+' ');
  });
}
