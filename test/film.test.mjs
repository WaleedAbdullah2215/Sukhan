import { once } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from '../server.mjs';

test('the Punjab film supports Safari probes, seeks, end ranges and offline artwork',async t=>{
  const server=createServer({});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const path='/assets/punjab.mp4';
  for(const ext of ['mp4','webp']) {
    assert.equal((await fetch(base+'/assets/love-letter.'+ext)).status,404);
  }
  const movie=await readFile(new URL('../public'+path,import.meta.url));
  const head=await fetch(base+path,{method:'HEAD'});
  assert.equal(head.status,200);
  assert.equal(head.headers.get('content-type'),'video/mp4');
  assert.equal(head.headers.get('accept-ranges'),'bytes');
  assert.equal(Number(head.headers.get('content-length')),movie.length);
  assert.equal(movie.subarray(4,8).toString(),'ftyp');
  assert.ok(movie.includes('moov') && movie.indexOf('moov')<movie.indexOf('mdat'));
  for(const [range,start,end] of [['0-1',0,1],['99-199',99,199],['-32',movie.length-32,movie.length-1],
    [movie.length-18+'-',movie.length-18,movie.length-1],['0-'+movie.length,0,movie.length-1]]) {
    const res=await fetch(base+path,{headers:{range:'bytes='+range}});
    assert.equal(res.status,206);
    assert.equal(res.headers.get('content-range'),'bytes '+start+'-'+end+'/'+movie.length);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),movie.subarray(start,end+1));
  }
  for(const range of ['2-1',movie.length+'-','-0']) {
    const res=await fetch(base+path,{headers:{range:'bytes='+range}});
    assert.equal(res.status,416);
    assert.equal(res.headers.get('content-range'),'bytes */'+movie.length);
  }
  const sw=await (await fetch(base+'/sw.js')).text();
  assert.match(sw,/punjab\.webp/);
  assert.doesNotMatch(sw,/love-letter|punjab\.mp4/);
  const poster=await fetch(base+'/assets/punjab.webp');
  assert.equal(poster.headers.get('content-type'),'image/webp');
  assert.equal(Buffer.from(await poster.arrayBuffer()).subarray(8,12).toString(),'WEBP');
});
