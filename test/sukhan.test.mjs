import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { byId, poems } from '../public/catalog.mjs';
import { lookup, findTopic } from '../public/search.mjs';
import { load, persist, record, saveEntry, removeSaved } from '../public/storage.mjs';
import { createServer } from '../server.mjs';

test('Urdu, Roman Urdu, phonetic fragments and literary questions resolve to the same editorial entries',()=>{
  const cases={
    'What does hijr mean in Urdu poetry?':'hijr', 'ہِجر':'hijr', 'hijar':'hijr',
    'ہجر کا مطلب کیا ہے؟':'hijr', 'vasl ka matlab kya hai':'vasl',
    'What is the meaning of Khudi?':'khudi', 'Gawara':'gavaaraa', 'Khasara':'khasaara', 'Sar e aaina':'sar-e-aaina', 'Pas e aina':'pas-e-aaina',
    'Dil e nadan tujhe howa kia h':'dil-e-nadan', 'آخر اس درد کی دوا کیا ہے':'dil-e-nadan',
    'Teri har baat mohabbat mein gawara kar ke':'gawara-ghazal', 'Parveen Shakir':'parveen-shakir'
  };
  for (const [query,id] of Object.entries(cases)) assert.equal(lookup(query).entry?.id,id,query);
  assert.equal(lookup('Dil e nadan tujhe howa kia h').approximate,true);
  assert.equal(lookup('I want to know whether two different poets wrote something about hijr').entry,null);
  assert.equal(lookup('a mysterious line that has no catalog entry').entry,null);
  assert.equal(findTopic('poetry about loneliness')[0],'Tanhaai');
  for (const entry of poems) {
    assert.equal(entry.urdu.split('\n').length,2);
    assert.equal(entry.roman.split('\n').length,2);
    assert.match(entry.source,/^https:\/\//);
  }
});
test('library reload keeps annotations, deduplicates history, and removes saved collection memberships consistently',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  let state=load(storage);
  record(state,'Hijr',byId.hijr,new Date(0));
  state.history.hijr.note='A note';
  record(state,'ہجر',byId.hijr,new Date(1000));
  saveEntry(state,byId.hijr);
  state.collections.ishq={name:'Ishq',ids:['hijr']};
  persist(storage,state);
  state=load(storage);
  assert.equal(Object.keys(state.history).length,1);
  assert.equal(state.history.hijr.note,'A note');
  assert.equal(state.saved.hijr.entry.urdu,'ہجر');
  assert.equal(state.saved.hijr.note,'A note');
  removeSaved(state,'hijr');
  assert.deepEqual(state.collections.ishq.ids,[]);
  state.settings.history=false;
  record(state,'Gawara',byId.gavaaraa);
  assert.equal(Object.keys(state.history).length,1);
});
async function listen(server,t) {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  return 'http://127.0.0.1:'+server.address().port;
}
test('API validates provider results, retrieves local attributions and keeps OCR separate from search',async t=>{
  let mode='word';
  let calls=0;
  const provider=http.createServer(async (req,res)=>{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const payload=JSON.parse(Buffer.concat(chunks));
    calls++;
    assert.equal(payload.store,false);
    assert.equal(payload.text.format.type,'json_schema');
    let result;
    if(mode==='word') result={
      kind:'word',urdu:'لفظ',title:'Provider entry',origin:'Arabic',pronunciation:'lafz',meaning:'Word',
      romanMeaning:'lafz', detail:'A term.',deep:'',example:'',synonyms:[],antonyms:[],alternatives:[],related:[]
    };
    if(mode==='word') await delay(70);
    if(mode==='invalid') result={text:123};
    if(mode==='ocr') {
      assert.equal(payload.input[0].content[0].type,'input_image');
      result={text:'ہجر'};
    }
    if(mode==='followup') result={text:'The heart is addressed as another person.'};
    res.end(JSON.stringify({output:[{content:[{type:'output_text',text:JSON.stringify(result)}]}]}));
  });
  const upstream=await listen(provider,t);
  const address=await listen(createServer({AI_API_KEY:'test-key',AI_BASE_URL:upstream,AI_MODEL:'test'}),t);
  const post=(name,body)=>fetch(address+'/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const response=await post('search',{query:'Teri har baat mohabbat mein',online:true});
  assert.equal((await response.json()).entry.poet,'rahat-indori');
  assert.equal(calls,0);
  assert.equal((await (await post('search',{query:'an unfamiliar term',online:false})).json()).entry,null);
  const [online,concurrent]=await Promise.all(['an unfamiliar term','An unfamiliar term'].map(async query=>(await post('search',{query,online:true})).json()));
  assert.deepEqual(concurrent,online);
  assert.equal(online.entry.generated,true);
  assert.equal(online.entry.poet,undefined);
  assert.equal((await (await post('search',{query:'an unfamiliar term',online:true})).json()).entry.id,online.entry.id);
  assert.equal(calls,1);
  mode='invalid';
  assert.equal((await post('search',{query:'another unfamiliar term',online:true})).status,502);
  mode='word';
  assert.equal((await post('search',{query:'another unfamiliar term',online:true})).status,200);
  mode='ocr';
  assert.deepEqual(await (await post('ocr',{image:'data:image/jpeg;base64,YQ=='})).json(),{text:'ہجر'});
  assert.equal((await post('ocr',{image:'data:text/html;base64,YQ=='})).status,400);
  mode='followup';
  assert.match((await (await post('followup',{id:'dil-e-nadan',question:'Why address the heart?'})).json()).text,/heart/);
  assert.equal((await fetch(address+'/.env')).status,404);
});
