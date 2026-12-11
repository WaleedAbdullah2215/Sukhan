import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyDeck, selectVerses } from '../public/reading.mjs';
import { moodForQuery, formForQuery, lookup } from '../public/search.mjs';
import { practiceQuestion, markPractice, practiceStreak, baitOpening, baitChoices, chainLetter } from '../public/practice.mjs';
import { speechChunks } from '../public/personal-voice.mjs';

test('the daily deck exhausts unique local verses and changes with the reader’s mood and form',()=>{
  const today=20_799;
  const deck=dailyDeck(today,{mood:'Intezaar',form:'shair'});
  assert.ok(deck.length>=3);
  assert.equal(new Set(deck.map(item=>item.id)).size,deck.length);
  assert.notEqual(deck[0].id,dailyDeck(today+1,{mood:'Intezaar',form:'shair'})[0].id);
  assert.ok(selectVerses({era:'classical',form:'qita'}).length);
  assert.equal(selectVerses({poet:'allama-iqbal',form:'rubai'}).length,2);
  assert.equal(moodForQuery("a couplet about waiting for someone who won't come")[0],'Intezaar');
  assert.equal(formForQuery('show me a nazm about home'),'nazm');
  assert.equal(formForQuery('رباعی'),'rubai');
  assert.equal(lookup('tum meray pas hotey ho').entry.id,'tum-mere-paas');
});

test('practice options are unique and a correct day counts once toward a streak',()=>{
  const day=20_799;
  for (const kind of ['line','meaning']) {
    const quiz=practiceQuestion(kind,day,3);
    assert.equal(new Set(quiz.options).size,4);
    assert.equal(quiz.options.filter(option=>option===quiz.correct).length,1);
  }
  let practice=markPractice(null,day);
  practice=markPractice(practice,day);
  assert.equal(practice.count,1);
  assert.equal(markPractice(practice,day+1).count,2);
  assert.equal(practiceStreak(practice,day+2),0);
});

test('bait bazi has a valid opening reply and treats Urdu yeh variants as the same letter',()=>{
  const opening=baitOpening(20_799);
  assert.equal(chainLetter('آگے۔',true),chainLetter('یہ'));
  assert.ok(baitChoices(chainLetter(opening.urdu,true),[opening.id]).length);
});

test('both lines of a short Urdu shair use one synthesis pass',()=>{
  assert.deepEqual(speechChunks('اک مصرع\nدوسرا مصرع','ur'),['اک مصرع۔ دوسرا مصرع']);
  assert.equal(speechChunks(('word ').repeat(180),'en').join(' '),('word ').repeat(180).trim());
});
