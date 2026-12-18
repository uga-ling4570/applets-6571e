const test = require('node:test');
const assert = require('node:assert/strict');
const {distribution, vocabulary} = require('../docs/module_3/additive-smoothing/core.js');
const {compare,evaluate} = require('../docs/module_3/additive-smoothing/test-pairs.js');
const model = (a,c=[6,3,1,0])=>distribution(vocabulary,c,a);
test('same two unseen test events, original probabilities, no display rounding',()=>{
  const a=compare(model(.7));
  assert.deepEqual(a.map(x=>x.alpha),[0,.1,.5,.7,1]);
  assert.ok(a.every(x=>x.m===2));
  assert.deepEqual(a[0].zeros,[1]);
  assert.equal(a[0].pp,Infinity);
  assert.ok(Math.abs(a[4].pp-Math.sqrt(28))<1e-12);
  assert.equal(compare(model(1)).length,4);
  assert.ok(Math.abs(evaluate(model(1,[0,2,0,1])).pp-7/Math.sqrt(2))<1e-12);
});
test('no observations, unseen counts, equal distribution',()=>{
  assert.equal(evaluate(model(0,[0,0,0,0])).pp,null);
  assert.equal(evaluate(model(.1,[0,0,0,0])).pp,4);
  assert.equal(evaluate(model(0,[1,0,0,1])).pp,2);
  assert.throws(()=>evaluate(distribution(['language','syntax'],[1,2],1)));
});

test('Exploration requires exact tenths even for numbers near zero and around a preset', () => {
  const {readSetting} = require('../docs/module_3/additive-smoothing/core.js');
  for (let i = 0; i <= 100; i++) {
    assert.equal(readSetting(String(i / 10), 'alpha'), i / 10);
  }
  for (const raw of ['1e-11', '1e-999', '0.00000000001', '0.0999999999999999999', '0.10000000001',
    '1.05', '10.1', '-1', '', ' ', '.', 'Infinity', 'NaN']) assert.equal(readSetting(raw, 'alpha'), null);
  for (const raw of ['.1', '0.10', '1e-1', '100E-3']) assert.equal(readSetting(raw, 'alpha'), 0.1);
  for (const raw of ['', '1e-99', '3.00000000000000001', '-1', '1.1', '9007199254740992']) {
    assert.equal(readSetting(raw, 'count'), null);
  }
  assert.equal(readSetting('0', 'count'), 0);
  assert.equal(readSetting('2.0e4', 'count'), 20000);
});

test('Only exact endpoints are labelled 0.00% and 100.00% in charts, tables and calculations', () => {
  const {percent} = require('../docs/module_3/additive-smoothing/views.js');
  const m = model(1,[20000,3,1,0]);
  const meaning = m.rows[3];
  assert.equal(percent(meaning.mle), '0.00%');
  assert.equal(percent(meaning.smoothed), '<0.005%');
  assert.ok(Math.abs(evaluate(m).pp - 20008 / Math.sqrt(20001)) < 1e-10);
  assert.equal(percent(0.99999999), '≥99.995%');
  assert.equal(percent(1), '100.00%');
  assert.equal(percent(null), 'Undefined');
  assert.equal(percent(1/14), '7.14%');
});

test('At the largest classroom total every slider step still preserves fractional counts', () => {
  const {maxContextTotal} = require('../docs/module_3/additive-smoothing/core.js');
  assert.ok(maxContextTotal >= 20000);
  for (let tenths = 0; tenths <= 100; tenths++) {
    const m = model(tenths / 10, [maxContextTotal,0,0,0]);
    const expected = k => String(maxContextTotal + Math.floor(k/10)) + '.' + (k%10) + '000';
    assert.equal(m.rows[0].pseudoCount.toFixed(4), expected(tenths));
    assert.equal(m.denominator.toFixed(4), expected(4*tenths));
  }
});
