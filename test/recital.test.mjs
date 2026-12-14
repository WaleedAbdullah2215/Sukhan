import { test } from 'node:test';
import assert from 'node:assert/strict';
import { framesFor, planRecital, renderSpeech, spokenUrdu, speechGain } from '../public/recital.mjs';
import { readingKey } from '../public/voice-takes.mjs';
import { speechChunks } from '../public/personal-voice.mjs';
import { poems } from '../public/catalog.mjs';

const voice={text:'ایک شام میں نے کتاب کھولی اور اس میں ایک خوب صورت شعر پڑھا۔',tokens:[new Array(200)]};

test('Urdu vowel hints respect user marks and do not stretch a verse',()=>{
  assert.equal(spokenUrdu('عشق'), 'عِشْق');
  assert.equal(spokenUrdu('گِل'), 'گِل');
  assert.equal(spokenUrdu('ایک شعر'), 'ایک شِعْر');
  assert.equal(spokenUrdu('كتاب'), 'کتاب');
  const duration=s=>framesFor(s,voice.text,voice.tokens[0].length);
  assert.equal(duration('عشق'),duration('عِشْق'));
  assert.ok(duration('عشق')>=18);
  assert.ok(framesFor('عشق',voice.text,200,.88)>duration('عشق'));
});
test('long readings fit the decoder and keep all words, marks, and line punctuation',()=>{
  const text=speechChunks(spokenUrdu(poems.map(p=>p.urdu).join('\n')),'ur').join(' ');
  for(const pace of [1,.88]){
    const parts=planRecital(text,voice,pace);
    assert.ok(parts.length>1);
    assert.ok(parts.every(p=>p.frames<=342 && p.frames>=18));
    assert.equal(parts.map(p=>p.text).join(' '),text);
  }
  assert.throws(()=>planRecital('ا'.repeat(500),voice),/too long/);
});
test('audio includes headroom and a pause without clipping or clicks',()=>{
  assert.equal(speechGain(Float32Array.of(.01,.01)),4);
  const loud=new Float32Array(2400).fill(1.5);
  loud[920]=9;
  const audio=Buffer.from(renderSpeech([loud,loud]));
  assert.equal(audio.readUInt32LE(24),24000);
  assert.equal(audio.readUInt32LE(40),audio.length-44);
  const samples=new Int16Array(audio.buffer,audio.byteOffset+44,(audio.length-44)/2);
  assert.equal(samples.length,1920*2+2400*2+6000);
  assert.ok(Math.max(...samples)<30000);
  assert.equal(samples[1920],0);
  assert.ok(samples.slice(1920+2399,1920+2400+6000).every(s=>s===0));
  assert.throws(()=>renderSpeech([new Float32Array(2400)]),/silent/);
});
test('a recording follows its words across line breaks but not changes in pronunciation',async()=>{
  assert.equal(await readingKey(' میرا\nگل '),await readingKey('میرا گل'));
  assert.notEqual(await readingKey('گِل'),await readingKey('گُل'));
});
