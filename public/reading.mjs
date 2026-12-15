import { poems, references, byId } from './catalog.mjs';

export const forms=[['shair','Shair'],['ghazal','Ghazal'],['nazm','Nazm'],['rubai','Rubai'],['qita','Qita']];
export const eras=[['classical','Classical'],['early-modern','Early modern'],['modern','Modern']];
export const verses=[...poems,...references];

export function poetEra(poet) {
  const birth=Number(poet?.dates.slice(0,4));
  return birth<1850?'classical':birth<1920?'early-modern':'modern';
}

export function selectVerses({mood='',form='',poet='',era=''}={}) {
  return verses.filter(entry=>(!mood||entry.tags.includes(mood)) &&
    (!form||(form==='shair'?entry.type==='shair'&&!entry.archive:entry.form===form||entry.type===form)) &&
    (!poet||entry.poet===poet) && (!era||poetEra(byId[entry.poet])===era));
}

export function readingDay(date=new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86_400_000);
}

export function dailyDeck(day,filters,saved={}) {
  const items=selectVerses(filters);
  const pivot=items.length?day%items.length:0;
  const deck=curate(items,saved);
  const featured=deck.filter(p=>classics.has(p.id)||Object.hasOwn(saved,p.id));
  const other=deck.filter(p=>!featured.includes(p));
  const lead=featured.length>=2 && (day%3!==2 || !other.length)
    ?featured[(day-Math.floor(day/3)*(other.length?1:0))%featured.length]
    :featured.length>=2?other[Math.floor(day/3)%other.length]:deck[pivot%deck.length];
  if(!lead)return [];
  return [lead,...deck.filter(p=>p!==lead)];
}

// Opening lines matched to Rekhta's Top 100 Ghazals of 2026. No per-line
// ratings are supplied by the source. Keep the rest of the cycle diverse.
export const classics=new Set(['khwahishen','koi-ummeed','sitaron-se-aage','dil-e-nadan',
  'ek-umr-tasir','ye-na-thi-qismat','bazicha-e-atfal','dil-hi-to-hai']);
export function grouped(items){
  const seen=new Set();
  return items.filter(p=>{
    if(!p.archive)return true;
    if(seen.has(p.work))return false;
    seen.add(p.work);
    return true;
  });
}
export function curate(items,saved={},turn=0){
  const deck=grouped(items);
  const preferred=deck.filter(p=>classics.has(p.id)||Object.hasOwn(saved,p.id));
  if(!preferred.length)return deck;
  const others=deck.filter(p=>!preferred.includes(p));
  const mixed=[];
  for(const [i,p] of preferred.entries()){
    mixed.push(p);
    if(i<others.length)mixed.push(others[i]);
  }
  mixed.push(...others.slice(preferred.length));
  if(turn%3===2 && mixed.length>1)mixed.unshift(mixed.splice(1,1)[0]);
  return mixed;
}
