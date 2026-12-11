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
    (!form||entry.type===form||entry.form===form) &&
    (!poet||entry.poet===poet) && (!era||poetEra(byId[entry.poet])===era));
}

export function readingDay(date=new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86_400_000);
}

export function dailyDeck(day,filters) {
  const items=selectVerses(filters);
  const pivot=items.length?day%items.length:0;
  return [...items.slice(pivot),...items.slice(0,pivot)];
}
