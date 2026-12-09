import { createHash } from 'node:crypto';
import { normalize } from './public/search.mjs';

export const literaryKinds=['Shair','Ghazal','Nazm','Quotation','Fragment','Punjabi poetry','English poetry','Personal writing','Unclassified'];
export const letterCategories=['From my favorites','Especially for you','Something to think about','A little smile','A new word for you'];

function sourceText(item) {
  if (typeof item === 'string') return item;
  return ['originalText','original_text','text','poetry','urdu','verse','content'].map(key=>item?.[key]).find(value=>typeof value === 'string');
}

export function mergeAnthology(existing, input) {
  const items=Array.isArray(input)?input:input?.entries ?? input?.items ?? input?.poems ?? input?.collection;
  if (!Array.isArray(items) || !items.length) throw new TypeError('Use a JSON array of poems or an object with an entries array.');
  const result={...existing};
  for (const raw of items) {
    const original=sourceText(raw);
    if (typeof original!=='string' || !original.trim()) throw new TypeError('Each item needs original text. The file was kept intact.');
    const id=createHash('sha256').update(JSON.stringify(raw)).digest('hex');
    if (Object.hasOwn(result,id)) continue;
    const kind=literaryKinds.find(value=>value.toLowerCase()===String(raw?.kind ?? raw?.type ?? '').toLowerCase()) || 'Unclassified';
    result[id]={id,original,raw,kind,personal:kind==='Personal writing',favorite:false,annotation:'',group:'',difficulty:'Unrated'};
  }
  return result;
}
export function similarSources(items) {
  const counts=new Map();
  for (const item of Object.values(items)) {
    const key=normalize(item.original);
    if (key) counts.set(key,(counts.get(key)||0)+1);
  }
  return Object.values(items).map(item=>({...item,similar:(counts.get(normalize(item.original))||1)-1}));
}
