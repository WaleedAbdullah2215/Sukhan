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
