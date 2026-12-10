import { catalog, poems, references, topics } from './catalog.mjs';

export function normalize(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ۀة]/g,'ہ').replace(/[\u200c\u200dـ]/g,'')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function phonetic(value) {
  return value.replace(/khv/g,'khw').replace(/gh?av/g,'gaw')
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
const indexed = catalog.map(entry => ({
  entry,
  candidates: [entry.title, entry.urdu, entry.roman, ...entry.urdu.split('\n'), ...entry.roman.split('\n'), ...(entry.aliases || [])]
    .map(normalize).filter(Boolean)
}));
function score(query, candidate) {
  if (query === candidate) return 1;
  const a = phonetic(query), b = phonetic(candidate);
  if (a === b) return 0.97;
  if (a.length >= 7 && (' '+b+' ').includes(' '+a+' ')) return a.includes(' ') ? 0.94 : 0.74;
  if (a.length < 4 || a.length > b.length / 0.67) return 0;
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
  const matches = indexed.map(({entry,candidates}) => ({entry,score:Math.max(...candidates.map(candidate => score(query,candidate)))}))
    .filter(match => match.score >= 0.63).sort((a,b)=>b.score-a.score);
  const [first,second] = matches;
  const gap = first ? first.score - (second?.score || 0) : 0;
  const direct = first && (first.score === 1 && gap > 0 || first.score >= 0.94 && gap >= 0.02 || first.score >= 0.78 && gap >= 0.09);
  return { entry:direct ? first.entry : null, approximate:!!direct && first.score < 0.97, matches:matches.slice(0,4).map(match=>match.entry) };
}

export function findTopic(value) {
  const query=normalize(value).replace(/^(?:show me |find )?(?:poetry|poems|verses|ashaar|shayari) (?:about|on|for) /,'');
  return topics.find(topic=>topic.some(term=>normalize(term)===query));
}

export function versesContaining(word) {
  const query=normalize(word);
  if (!query) return [];
  const script=/\p{Script=Arabic}/u.test(query)?'urdu':'roman';
  return [...poems,...references].filter(verse=>(' '+normalize(verse[script])+' ').includes(' '+query+' '));
}
