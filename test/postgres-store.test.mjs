import assert from 'node:assert/strict';
import { test } from 'node:test';
import { neonConfig } from '@neondatabase/serverless';
import { postgresStore } from '../postgres-store.mjs';

test('cloud store preserves the initial state and rejects a stale writer', async t=>{
  const restore=neonConfig.fetchFunction;
  t.after(()=>{neonConfig.fetchFunction=restore;});
  let row;
  neonConfig.fetchFunction=async (_url, request)=>{
    const {query,params}=JSON.parse(request.body);
    let rows=[];
    let fields=[];
    if (query.startsWith('INSERT')) row ||= [params[0],'0'];
    if (query.startsWith('SELECT')) {
      fields=[{name:'state',dataTypeID:3802},{name:'revision',dataTypeID:23}];
      rows=row?[row]:[];
    }
    if (query.startsWith('UPDATE')) {
      fields=[{name:'revision',dataTypeID:23}];
      if (String(params[1])===row[1]) {
        row=[params[0],String(Number(row[1])+1)];
        rows=[[row[1]]];
      }
    }
    return Response.json({rows,fields,rowCount:rows.length});
  };
  const url='postgresql://fixture:fixture@sample.invalid/sukhan';
  const first=postgresStore(url), second=postgresStore(url);
  assert.deepEqual(await first.initialize({letters:{}}),{state:{letters:{}},revision:0});
  assert.equal((await second.initialize({unexpected:true})).state.unexpected,undefined);
  const next={letters:{today:{entry:{urdu:'شعر'}}}};
  assert.deepEqual(await first.write(next,0),{state:next,revision:1});
  assert.equal(await second.write({letters:{}},0),null);
  assert.deepEqual(await second.read(),{state:next,revision:1});
});

test('audio uses its own table, preserves AI labels and strips wrapped base64',async t=>{
  const restore=neonConfig.fetchFunction;
  t.after(()=>{neonConfig.fetchFunction=restore;});
  let creates=0,recording;
  neonConfig.fetchFunction=async(_url,request)=>{
    const {query,params}=JSON.parse(request.body);
    assert.match(query,/sukhan_readings/);
    let rows=[],fields=[];
    if(query.startsWith('CREATE')) creates++;
    if(query.startsWith('INSERT')) {
      assert.match(query,/ON CONFLICT/);
      if(Number(params[2])>=Buffer.from(params[1],'base64').length) {
        recording=[params[1]+'\n',params[3]==='true'?'t':'f'];
        fields=[{name:'passage',dataTypeID:25}];
        rows=[[params[0]]];
      }
    }
    if(query.startsWith('SELECT')) {
      fields=[{name:'data',dataTypeID:25},{name:'generated',dataTypeID:16}];
      if(recording) rows=[recording];
    }
    if(query.startsWith('DELETE')) recording=null;
    return Response.json({rows,fields,rowCount:rows.length});
  };
  const store=postgresStore('postgresql://fixture:fixture@sample.invalid/sukhan');
  assert.deepEqual(await store.readRecording('shair'),{audio:null});
  assert.equal(await store.writeRecording('shair','YQ==',8,true),true);
  assert.equal(await store.writeRecording('shair','YWI=',1,false),false);
  assert.deepEqual(await store.readRecording('shair'),{audio:'YQ==',generated:true});
  await store.deleteRecording('shair');
  assert.deepEqual(await store.readRecording('shair'),{audio:null});
  assert.equal(creates,1);
});
