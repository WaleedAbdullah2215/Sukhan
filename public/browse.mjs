// Stable order while reading. A new visit advances a complete page in the
// same shuffled deck, including after a reload. Store only the seed and offset.
export const pageSize=150;
export function freshDeck(items,key,storage,random=Math.random){
  let last;
  try{last=JSON.parse(storage.getItem(key));}catch{}
  const valid=last?.size===items.length && Number.isInteger(last.seed) && Number.isInteger(last.offset);
  const seed=valid?last.seed:Math.floor(random()*4294967296);
  let state=seed;
  const deck=items.slice();
  for(let i=deck.length-1;i>0;i--){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    const j=Math.floor((state/4294967296)*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  const advance=Math.min(pageSize,Math.max(1,Math.floor(deck.length/2)));
  const offset=valid?(last.offset+advance)%deck.length:0;
  try{storage.setItem(key,JSON.stringify({seed,offset,size:items.length}));}catch{}
  return deck.slice(offset).concat(deck.slice(0,offset));
}
