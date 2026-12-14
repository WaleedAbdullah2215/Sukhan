import { poems, words } from './catalog.mjs';

export function practiceQuestion(kind,day,index) {
  const line=kind==='line';
  const items=line?poems:words;
  const position=(day+index)%items.length;
  const entry=items[position];
  const answer=item=>line?item.urdu.split('\n')[1]:item.meaning;
  const distractors=[1,3,5].map(offset=>items[(position+offset)%items.length]);
  const options=distractors.map(answer);
  options.splice((day+index)%4,0,answer(entry));
  return {entry,prompt:line?entry.urdu.split('\n')[0]:entry.urdu,options,correct:answer(entry)};
}

export function practiceStreak(activity,day) {
  return activity?.day>=day-1 && activity.day<=day?activity.count:0;
}

export function markPractice(activity,day) {
  if (activity?.day===day) return activity;
  const prior=practiceStreak(activity,day);
  return {day,count:prior+1};
}

export function chainLetter(text,last=false) {
  const letters=text.normalize('NFKD').match(/\p{L}/gu) || [];
  return (last?letters.at(-1):letters[0])?.replace(/[یےيى]/u,'ی').replace(/[نں]/u,'ن').replace(/[اآأإ]/u,'ا') || '';
}

export function baitChoices(letter,used) {
  return poems.filter(entry=>chainLetter(entry.urdu)===letter && !used.includes(entry.id));
}

export function baitOpening(day) {
  const initials=new Map();
  for(const p of poems){
    const key=chainLetter(p.urdu);
    initials.set(key,1+(initials.get(key)||0));
  }
  const starters=poems.filter(p=>(initials.get(chainLetter(p.urdu,true))||0)>Number(chainLetter(p.urdu)===chainLetter(p.urdu,true)));
  return starters[day%starters.length] || poems[day%poems.length];
}

export function baitReply(letter,used) {
  const choices=baitChoices(letter,used);
  return choices.find(entry=>baitChoices(chainLetter(entry.urdu,true),[...used,entry.id]).length) || choices[0];
}
