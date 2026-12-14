import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server.mjs';
import { nextSelection } from '../private-space.mjs';
import { csvRows } from '../public/room.mjs';
import { pcmWav } from '../public/recital.mjs';

test('delivery respects date, priority, theme, and prevents accidental repetition',()=>{
  const day='2026-12-09';
  const a={id:'a',theme:'time',date:''};
  const b={id:'b',theme:'life',date:'',priority:true};
  const c={id:'c',theme:'time',date:day};
  const state={queue:[a,b,c],letters:{},rules:{mode:'priority',repeat:false,theme:''}};
  assert.equal(nextSelection(state,day),c);
  assert.equal(nextSelection(state,'2026-12-10'),b);
  state.letters['2026-12-10']={entry:b};
  assert.equal(nextSelection(state,'2026-12-11'),a);
  state.rules={mode:'theme',repeat:false,theme:'life'};
  assert.equal(nextSelection(state,'2026-12-11'),null);
  state.rules.repeat=true;
  assert.equal(nextSelection(state,'2026-12-11'),b);
  state.rules={mode:'random',repeat:false,theme:''};
  assert.equal(nextSelection(state,'2026-12-11'),a);
});

test('CSV import preserves quoted couplets, commas, and escaped quotation marks',()=>{
  assert.deepEqual(csvRows('urdu,meaning\r\n"مصرع اول\nمصرع دوم","One, ""two"""'),[
    ['urdu','meaning'],['مصرع اول\nمصرع دوم','One, "two"']
  ]);
  assert.throws(()=>csvRows('urdu\n"مصرع'),/Close the quoted/);
});

test('private letters are isolated by role, delivered as snapshots, and survive restart',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'sukhan-private-test-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const editorKey='e'.repeat(32), readerKey='r'.repeat(32);
  const voiceFile=join(directory,'voice.json');
  const voiceProfile={version:1,text:'اردو عبارت',tokens:Array.from({length:8},()=>[15,2])};
  await writeFile(voiceFile,JSON.stringify(voiceProfile));
  const config={SUKHAN_EDITOR_KEY:editorKey,SUKHAN_READER_KEY:readerKey,SUKHAN_PRIVATE_FILE:join(directory,'private.json'),SUKHAN_DEVICE_VOICE_FILE:voiceFile};
  async function launch() {
    const server=createServer(config);
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    t.after(()=>server.close());
    return 'http://127.0.0.1:'+server.address().port;
  }
  let base=await launch();
  const request=(segment,data,cookie)=>fetch(base+'/api/private/'+segment,{
    ...(data!==undefined?{method:'POST',body:JSON.stringify(data)}:{}),
    headers:{...(data!==undefined?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{})}
  });
  async function signIn(key) {
    const reply=await request('signin',{key});
    assert.equal(reply.status,200);
    const header=reply.headers.get('set-cookie');
    assert.match(header,/HttpOnly; SameSite=Strict.*Secure/);
    return header.split(';')[0];
  }
  assert.equal((await request('workspace')).status,401);
  assert.equal((await request('voice-profile')).status,401);
  assert.deepEqual(await (await fetch(base+'/api/status')).json(),{ai:false,provider:null,voice:false,personalVoice:true});
  assert.equal((await request('signin',{key:'bad'})).status,401);
  let editor=await signIn(editorKey);
  const reader=await signIn(readerKey);
  for(const ext of ['mp4','webp']) {
    const url=base+'/api/private/love-letter.'+ext;
    assert.equal((await fetch(url)).status,401);
    for(const cookie of [editor,reader]) {
      const head=await fetch(url,{method:'HEAD',headers:{cookie}});
      assert.equal(head.status,200);
      assert.match(head.headers.get('cache-control'),/private, no-store/);
      if(ext==='mp4') {
        const probe=await fetch(url,{headers:{cookie,range:'bytes=0-1'}});
        assert.equal(probe.status,206);
        assert.equal((await probe.arrayBuffer()).byteLength,2);
      }
    }
  }
  const passage={id:'a'.repeat(64)};
  const audio=Buffer.from(pcmWav(new Float32Array(24000).fill(.1))).toString('base64');
  const save={...passage,operation:'save',audio};
  assert.equal((await request('reading',passage)).status,401);
  assert.equal((await request('reading',{id:'../private.json'},editor)).status,400);
  assert.equal((await request('reading',{...save,audio:'invalid'},reader)).status,403);
  assert.equal((await request('reading',{...save,audio:'invalid'},editor)).status,400);
  assert.deepEqual(await (await request('reading',save,editor)).json(),{saved:true});
  const take=await request('reading',passage,reader);
  assert.equal(take.headers.get('cache-control'),'no-store');
  assert.deepEqual(await take.json(),{audio,generated:false});
  assert.equal((await request('reading',{...save,generated:true},editor)).status,200);
  assert.deepEqual(await (await request('reading',passage,reader)).json(),{audio,generated:true});
  assert.equal((await request('reading',{...passage,operation:'delete'},reader)).status,403);
  assert.equal((await request('reading',{...passage,operation:'delete'},editor)).status,200);
  assert.equal((await (await request('reading',passage,reader)).json()).audio,null);
  const voice=await request('voice-profile',undefined,reader);
  assert.equal(voice.headers.get('cache-control'),'no-store');
  assert.deepEqual(await voice.json(),voiceProfile);
  assert.equal((await fetch(base+'/voice.json')).status,404);
  const original={urdu:'ایک شعر',meaning:'An example verse',note:'An original private note'};
  assert.equal((await request('entry',original,reader)).status,403);
  assert.equal((await request('entry',original)).status,401);
  const queued=await (await request('entry',original,editor)).json();
  assert.equal(queued.queue.length,1);
  assert.equal(queued.letters.length,0);
  assert.equal((await request('entry',original,editor)).status,409);
  const delivered=await request('workspace',undefined,reader);
  assert.equal(delivered.headers.get('cache-control'),'no-store');
  const room=await delivered.json();
  assert.equal(room.queue,undefined);
  assert.equal(room.deviceVoice,true);
  assert.equal(room.tokens,undefined);
  assert.equal(room.letters[0].entry.note,original.note);
  const day=room.day;
  await request('reaction',{day,reaction:true},reader);
  await request('keep',{day,kept:true},reader);
  await request('reply',{day,text:'A private reply'},reader);
  await request('entry',{...original,id:queued.queue[0].id,note:'Edited draft'},editor);
  assert.equal((await (await request('workspace',undefined,reader)).json()).letters.length,1);
  const pick={id:'ishq-ne-ghalib',meaning:'A forged meaning'};
  assert.equal((await request('send-couplet',pick,reader)).status,403);
  assert.equal((await request('send-couplet',{id:'ishq'},editor)).status,400);
  const sent=await (await request('send-couplet',pick,editor)).json();
  const quick=sent.letters.find(letter=>letter.sentAt);
  assert.ok(quick.id);
  assert.equal(quick.page,null);
  assert.equal(quick.entry.poet,'Mirza Ghalib');
  assert.notEqual(quick.entry.meaning,pick.meaning);
  assert.equal(sent.queue.length,1);
  assert.equal((await (await request('send-couplet',pick,editor)).json()).letters.length,2);
  assert.equal((await request('reply',{day:quick.id,text:'Reply to the extra letter'},reader)).status,200);
  assert.equal((await fetch(base+'/private.json')).status,404);
  base=await launch();
  assert.equal((await request('workspace',undefined,editor)).status,200);
  const restored=await (await request('workspace',undefined,editor)).json();
  const daily=restored.letters.find(letter=>letter.day===day && !letter.id);
  assert.equal(daily.entry.note,original.note);
  assert.equal(daily.replies[0].text,'A private reply');
  assert.equal(daily.reaction,true);
  assert.equal(daily.kept,true);
  assert.equal(restored.letters.find(letter=>letter.id===quick.id).replies[0].text,'Reply to the extra letter');
  await request('signout',{},editor);
  assert.equal((await request('workspace',undefined,editor)).status,401);
});

test('anthology import preserves verbatim text and checklist state and is idempotent', async()=>{
  const {mergeAnthology,similarSources}=await import('../anthology.mjs');
  const source={text:'  پہلے مصرعے\nدوسرے مصرعے  ',checked:false,type:'Shair'};
  const variant={text:'پہلے مصرعے دوسرے مصرعے',checked:true};
  const seed=[source,variant];
  const original=mergeAnthology({},seed);
  const repeated=mergeAnthology(original,seed);
  assert.deepEqual(repeated,original);
  const [first,second]=similarSources(repeated);
  assert.equal(first.original,source.text);
  assert.equal(first.raw.checked,false);
  assert.equal(second.raw.checked,true);
  assert.equal(first.similar,1);
  assert.throws(()=>mergeAnthology(original,[{checked:true}]),/original text/);
});

test('the book waits for unique approvals and ends after page 100',()=>{
  const day='2026-12-10';
  const a={id:'a',urdu:'Verse A',anthologyId:'a',forBook:true};
  const b={id:'b',urdu:'Verse B',anthologyId:'b',forBook:true};
  const general={id:'c',urdu:'Verse C'};
  const state={queue:[general,a,b],letters:{},rules:{mode:'ordered',repeat:true}};
  assert.equal(nextSelection(state,day),a);
  state.letters['2026-12-09']={page:1,entry:a};
  assert.equal(nextSelection(state,day),b);
  state.queue=[general,{...a,id:'another'}, {...b,id:'copy',urdu:'Verse A'}];
  assert.equal(nextSelection(state,day),null);
  state.letters=Object.fromEntries(Array.from({length:100},(_,index)=>['past-'+index,{page:index+1,entry:a}]));
  assert.equal(nextSelection(state,day),general);
});
