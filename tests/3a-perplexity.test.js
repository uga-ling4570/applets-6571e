const test = require('node:test');
const assert = require('node:assert/strict');
const {fromLogs, fromProbabilities} = require('../docs/module_3/perplexity/score.js');
const {evaluate, samples, sizes, vocabulary, test: words} = require('../docs/module_3/perplexity/models.js');
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-10, `${a} != ${b}`);
test('Switching axes compares the same model while changing only the requested factor', () => {
  const {comparison} = require('../docs/module_3/perplexity/models.js');
  for (const size of sizes) for (const n of [1,2,3]) for (const alpha of [0,0.5,1]) {
    const byOrder = comparison('order',n,size,alpha);
    const bySize = comparison('size',n,size,alpha);
    assert.ok(byOrder.rows.every(r => r.size === size && r.alpha === alpha));
    assert.ok(bySize.rows.every(r => r.n === n && r.alpha === alpha));
    assert.deepEqual(byOrder.rows[byOrder.index], evaluate(n,size,alpha));
    assert.deepEqual(byOrder.rows[byOrder.index], bySize.rows[bySize.index]);
  }
  assert.throws(() => comparison('unknown',2,4,0), RangeError);
});
test('Module 3.3 uses natural logs and four predictions; length changes LL but not mean loss', () => {
  const x = [-1.2,-0.8,-2,-1];
  assert.equal(fromLogs(x).ll,-5);
  close(fromLogs(x).pp,Math.exp(1.25));
  assert.equal(fromLogs([...x,...x]).ll,-10);
  close(fromLogs([...x,...x]).pp,fromLogs(x).pp);
  close(fromProbabilities(Array(10000).fill(.25)).pp,4);
});
test('Undefined contexts and empty tests differ from known zero probabilities', () => {
  assert.equal(fromProbabilities([]).pp,null);
  assert.equal(fromProbabilities([1,0]).pp,Infinity);
  assert.equal(fromProbabilities([1,null,0]).ll,null);
  assert.deepEqual(fromProbabilities([0,.8,0]).zeros,[0,2]);
  assert.equal(fromProbabilities([1]).pp,1);
  for (const x of [2, -1,NaN,undefined,Infinity]) assert.throws(()=>fromProbabilities([x]));
  assert.throws(()=>fromLogs([0.1]));
});
test('No leakage, fixed word predictions, order-specific histories and hand-counted ratios', () => {
  assert.equal(samples.includes(words.join(' ')),false);
  assert.equal(vocabulary.length,8);
  assert.deepEqual(evaluate(1,4,0).rows.map(r=>r.p),[.125,.125,.125,.125]);
  assert.deepEqual(evaluate(2,4,0).rows.map(r=>r.p),[.5,.5,.5,.5]);
  assert.deepEqual(evaluate(3,4,0).rows.map(r=>r.p),[.5,.5,0,0]);
  assert.equal(evaluate(3,4,0).pp,Infinity);
  assert.equal(evaluate(3,4,1).rows[2].p,1/9);
  for (const n of [1,2,3]) for (const size of sizes) for (const a of [0,.5,1]) {
    const m=evaluate(n,size,a);
    assert.equal(m.tokens,size*4);
    assert.equal(m.m,4);
    assert.equal(m.rows[0].context,Array(n-1).fill('<s>').join(' '));
    assert.ok(m.pp>=1);
    if (a) assert.ok(Number.isFinite(m.pp));
  }
});

test('Practice shows the substituted terms but scores the unrounded answers', () => {
  const {practice} = require('../docs/module_3/perplexity/models.js');
  const worked = practice([0.5, 0.25, 0.125]);
  assert.deepEqual(worked.map(step => step.line), [
    'LL = Σ ln pᵢ = ln(0.5) + ln(0.25) + ln(0.125) ≈ −4.1589',
    'M = 3 predictions',
    'Mean loss = −LL / M ≈ −(−4.1589) / 3 ≈ 1.3863',
    'PP = exp(−LL / M) ≈ exp(1.3863) ≈ 4',
  ]);
  close(worked[0].answer, Math.log(1 / 64));
  close(worked[2].answer, Math.log(4));
  close(worked[3].answer, 4);
  const second = practice([0.4, 0.2, 0.5, 0.25]);
  assert.equal(second[1].answer, 4);
  close(second[3].answer, Math.sqrt(10));
  assert.match(second[2].line, /−\(−4\.6052\) \/ 4/);
  assert.throws(() => practice([0, 1]), /positive/);
});
