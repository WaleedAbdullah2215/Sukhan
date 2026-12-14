import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { byId, poems } from '../public/catalog.mjs';
import { lookup, findTopic, versesContaining } from '../public/search.mjs';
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
  assert.deepEqual(versesContaining('عِشق').filter(entry=>!entry.archive).map(entry=>entry.id),['ishq-ne-ghalib','sitaron-se-aage']);
  assert.ok(versesContaining('گوارا').some(entry=>entry.id==='gawara-ghazal'));
  assert.deepEqual(versesContaining('عش'),[]);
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
  const response=await post('search',{query:'Teri har baat mohabbat mein',online:false});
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

test('Gemini handles text, image and audio requests without falling back after a quota error',async t=>{
  const requests=[];
  let status=200;
  const provider=http.createServer(async (req,res)=>{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks));
    requests.push({url:req.url,headers:req.headers,body});
    const text=body.generationConfig.responseJsonSchema.required.includes('kind') ? {
      kind:'word',urdu:'ہجر',title:'Hijr',origin:'',pronunciation:'',meaning:'Separation from someone you long for.',
      romanMeaning:'Judai.',detail:'The word often describes being apart.',deep:'The word can suggest longing.',
      example:'',synonyms:[],antonyms:[],alternatives:[],related:[]
    } : {text:'ہجر'};
    const parts=[{thought:true,text:'ignored'},{text:JSON.stringify(text)}];
    res.writeHead(status,{'Content-Type':'application/json'});
    res.end(JSON.stringify(status===400 ? {error:{details:[{reason:'API_KEY_INVALID'}]}} : {candidates:[{content:{parts}}]}));
  });
  const upstream=await listen(provider,t);
  const address=await listen(createServer({Gemini_API_Key:' test-gemini ',GEMINI_API_BASE_URL:upstream,AI_API_KEY:'test-openai',AI_BASE_URL:upstream}),t);
  const post=(name,body)=>fetch(address+'/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.deepEqual(await (await fetch(address+'/api/status')).json(),{ai:true,provider:'gemini',voice:true,personalVoice:false});
  assert.equal((await post('ask',{question:'What is hijr?'})).status,400);
  const search=await (await post('search',{query:'What is hijr?',online:true})).json();
  assert.equal(search.entry.id,'hijr');
  assert.equal(search.entry.meaning,byId.hijr.meaning);
  assert.match(search.explanation.meaning,/Separation/);
  assert.equal(JSON.parse(requests[0].body.contents[0].parts[0].text).reference.id,'hijr');
  const searchUnknown=await (await post('search',{query:'Please explain a term outside the catalog',online:true})).json();
  assert.equal(searchUnknown.entry.generated,true);
  assert.match(searchUnknown.entry.meaning,/Separation/);
  assert.equal(searchUnknown.entry.poet,undefined);
  assert.equal(requests.length,2);

  assert.deepEqual(await (await post('ask',{question:'What is hijr?',online:true})).json(),{text:'ہجر'});
  const question='What is the image about?';
  assert.equal((await post('ocr',{image:'data:image/png;base64,YQ==',question})).status,200);
  assert.equal((await post('transcribe',{audio:'data:audio/m4a;base64,Yg==',online:true})).status,200);
  assert.equal((await post('transcribe',{audio:'data:audio/webm;base64,Yg=='})).status,400);
  assert.equal((await post('transcribe',{audio:'data:audio/mpeg;base64,%%%%',online:true})).status,400);
  assert.equal(requests.length,5);
  for (const request of requests.slice(2)) {
    assert.equal(request.url,'/models/gemini-3.1-flash-lite:generateContent');
    assert.equal(request.headers['x-goog-api-key'],'test-gemini');
    assert.equal(request.headers.authorization,undefined);
    assert.equal(request.body.generationConfig.responseMimeType,'application/json');
    assert.deepEqual(request.body.generationConfig.responseJsonSchema.required,['text']);
    assert.equal(request.body.tools,undefined);
  }
  assert.equal(JSON.parse(requests[2].body.contents[0].parts[0].text).reference.id,'hijr');
  assert.match(requests[2].body.systemInstruction.parts[0].text,/Rowa’s AI Assistant/);
  assert.deepEqual(requests[3].body.contents[0].parts,[{inlineData:{mimeType:'image/png',data:'YQ=='}},{text:question}]);
  assert.deepEqual(requests[4].body.contents[0].parts[0].inlineData,{mimeType:'audio/m4a',data:'Yg=='});

  status=429;
  const limited=await post('ask',{question:'What is hijr?',online:true});
  assert.equal(limited.status,429);
  assert.match((await limited.json()).error,/usage limit/);
  assert.equal(requests.length,6);
  assert.match(requests[5].url,/generateContent$/);
  status=400;
  const rejected=await post('ask',{question:'What is hijr?',online:true});
  assert.equal(rejected.status,503);
  assert.match((await rejected.json()).error,/rejected the server’s API key/);
});

test('missing key is reported separately from a successful catalog fallback',async t=>{
  const address=await listen(createServer({GEMINI_API_KEY:' '}),t);
  const post=(name,data)=>fetch(address+'/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.deepEqual(await (await fetch(address+'/api/status')).json(),{ai:false,provider:null,voice:false,personalVoice:false});
  const search=await (await post('search',{query:'Hijr',online:true})).json();
  assert.equal(search.entry.id,'hijr');
  assert.equal(search.offline,true);
  const ask=await post('ask',{question:'What is hijr?',online:true});
  assert.equal(ask.status,503);
  assert.match((await ask.json()).error,/needs an API key/);
});

test('Urdu audio uses the configured narrator, validates WAV output, and skips caching private clips',async t=>{
  const wav=Buffer.alloc(46);
  wav.write('RIFF',0);
  wav.writeUInt32LE(38,4);
  wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);
  wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(24000,24);
  wav.writeUInt32LE(48000,28);
  wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34);
  wav.write('data',36);
  wav.writeUInt32LE(2,40);
  let calls=0;
  const mock=await listen(http.createServer(async (req,res)=>{
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    const payload=JSON.parse(Buffer.concat(chunks));
    ++calls;
    if(req.url==='/narrator') {
      assert.equal(req.headers.authorization,'Bearer test-voice');
      assert.equal(payload.text,'عشق');
      res.end(wav);
    } else {
      assert.equal(req.url,'/interactions');
      assert.equal(payload.input[0].content[0].text,'اردو شعر');
      assert.equal(payload.store,false);
      const content=[{type:'audio',data:wav.toString('base64')}];
      res.end(JSON.stringify({steps:[{type:'model_output',content}]}));
    }
  }),t);
  const post=(address,privateLetter,text='اردو شعر',language='ur')=>fetch(address+'/api/listen',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,privateLetter,language})});
  const google=await listen(createServer({GEMINI_API_KEY:'mock',GEMINI_API_BASE_URL:mock}),t);
  assert.equal((await fetch(google+'/voice-engine/omnivoice-engine.js')).status,200);
  assert.equal((await fetch(google+'/personal-voice-worker.mjs')).status,200);
  const standard=await post(google,false);
  assert.equal(standard.status,200);
  assert.deepEqual(await standard.json(),{audio:wav.toString('base64'),personal:false});
  await post(google,false);
  assert.equal(calls,1);
  await post(google,true);
  assert.equal(calls,2);
  await post(google,false,'اردو شعر','en');
  assert.equal(calls,3);
  const own=await listen(createServer({SUKHAN_NARRATOR_URL:mock+'/narrator',SUKHAN_NARRATOR_TOKEN:'test-voice'}),t);
  assert.equal((await post(own,false)).status,503);
  assert.deepEqual(await (await post(own,false,'عشق')).json(),{audio:wav.toString('base64'),personal:true});
});
