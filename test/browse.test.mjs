import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshDeck,pageSize} from '../public/browse.mjs';
import {words,poems,poets,byId} from '../public/catalog.mjs';
test('opening a new edition advances without repeating the previous page',()=>{
  for(const list of [words,poems]){
    let value;
    const storage={getItem:()=>value,setItem:(_,v)=>value=v};
    const deck=()=>freshDeck(list,'edition',storage).slice(0,pageSize);
    assert.equal(new Set([...deck(),...deck()]).size,2*pageSize);
    assert.ok(list.length>500 && list.every(item=>byId[item.id]===item));
  }
  assert.ok(poets.length>50 && poems.every(p=>byId[p.poet]));
});

import {curate,selectVerses} from '../public/reading.mjs';
test('standalone shairs exclude archive fragments and ghazals appear once per work',()=>{
  const singles=selectVerses({form:'shair'});
  assert.ok(singles.length && singles.every(p=>!p.archive));
  const collection=curate(selectVerses()).filter(p=>p.archive);
  assert.equal(new Set(collection.map(p=>p.work)).size,collection.length);
  assert.ok(collection.length>1000);
});
