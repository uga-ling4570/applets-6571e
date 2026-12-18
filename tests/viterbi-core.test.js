const {test} = require('node:test');
const assert = require('node:assert/strict');
const {START, example, solve} = require('../docs/module_4/viterbi/core.js');

test('the Week 4 word-cost example recovers i mean and all five prefix minima', () => {
  // Week 4, Class 1, slides 18–26. These costs depend only on the word
  // crossed. The position-only recurrence is valid for this example alone.
  const text = 'imean';
  const costs = {
    i: 1,
    im: 5, m: 2,
    ime: 20, me: 5, e: 2,
    imea: 20, mea: 10, ea: 7, a: 3,
    imean: 30, mean: 3, ean: 7, an: 2, n: 2
  };
  const best = [0], previous = [];
  for (let j = 1; j <= text.length; j++) {
    const sums = best.map((prefix, i) => prefix + costs[text.slice(i, j)]);
    best[j] = Math.min(...sums);
    previous[j] = sums.indexOf(best[j]);
  }
  const words = [];
  for (let j = text.length; j > 0; j = previous[j]) words.unshift(text.slice(previous[j], j));
  assert.deepEqual(best, [0, 1, 3, 5, 8, 4]);
  assert.deepEqual(words, ['i', 'mean']);

  // Cross-check the production bigram solver with predecessor-independent
  // costs, without collapsing its distinct (gap, last word) states.
  const pairs = [START, ...Object.keys(costs)].flatMap(u =>
    Object.entries(costs).map(([v, cost]) => [u, v, cost]));
  const result = solve({text, pairs});
  assert.deepEqual(result.layers.map(layer => Math.min(...Array.from(layer.values(), s => s.cost))), best);
  assert.deepEqual(result.tokens, words);
  assert.equal(result.total, 4);
});

test('the cheaper prefix at gap two can lead to the more expensive complete path', () => {
  const input = example();
  const result = solve(input);
  assert.equal(result.layers[2].get('b').cost, 2);
  assert.equal(result.layers[2].get('ab').cost, 3);
  assert.deepEqual(result.layers[3].get('c').candidates.map(e => e.total), [4, 7]);
  assert.deepEqual(result.tokens, ['ab', 'c']);
  assert.deepEqual(result.trace.map(e => [e.from.gap, e.from.word]), [[2, 'ab'], [0, START]]);
  assert.equal(result.total, 4);
  input.pairs.find(([u]) => u === 'b')[2] = 1;
  const changed = solve(input);
  assert.equal(changed.total, 3);
  assert.deepEqual(changed.tokens, ['a', 'b', 'c']);
  assert.deepEqual(changed.trace.map(e => e.from.gap), [2, 1, 0]);
});

test('equal paths keep the first predecessor in traversal order', () => {
  const input = example();
  input.pairs[4][2] = 2;
  const result = solve(input);
  assert.deepEqual(result.tokens, ['ab', 'c']);
  assert.deepEqual(result.layers[3].get('c').candidates.map(e => e.total), [4, 4]);
});

test('zero probability, a blocked prefix, an unreachable end and a free arc', () => {
  const input = example();
  input.pairs[1][2] = Infinity;
  assert.deepEqual(solve(input).tokens, ['a', 'b', 'c']);
  input.pairs[4][2] = Infinity;
  const blocked = solve(input);
  assert.equal(blocked.total, Infinity);
  assert.deepEqual(blocked.trace, []);
  assert.deepEqual(blocked.tokens, []);
  assert.equal(blocked.finish.best, null);
  assert.equal(blocked.layers[3].get('c').best, null);
  input.pairs[4][2] = 0;
  assert.equal(solve(input).total, 2);
  assert.equal(solve({text: 'abc', pairs: []}).total, Infinity);
});

test('sentence-end transitions are scored before choosing the final state', () => {
  const input = {text: 'ab', pairs: example().pairs};
  assert.deepEqual(solve(input).tokens, ['a', 'b']);
  const result = solve({...input, endCosts: {b: 6, ab: 1}});
  assert.equal(result.total, 4);
  assert.deepEqual(result.tokens, ['ab']);
  assert.equal(solve({...input, endCosts: {}}).total, Infinity);
});

test('the independent exercise uses different numbers and a different winner', () => {
  const result = solve(example(true));
  assert.equal(result.total, 5);
  assert.deepEqual(result.tokens, ['s', 'u', 'n']);
});

test('same word at different gaps and a long jump both backtrack correctly', () => {
  const repeated = solve({text: 'aaaa', pairs: [[START,'a',1],['a','a',1]]});
  assert.deepEqual(repeated.trace.map(e => e.from.gap), [3,2,1,0]);
  const long = solve({text: 'inspiredallies', pairs: [[START,'inspired',2], ['inspired','allies',1], [START,'inspiredallies',5]]});
  assert.deepEqual(long.tokens, ['inspired', 'allies']);
  assert.equal(long.total, 3);
});

test('reject ambiguous, negative or malformed local costs', () => {
  for (const invalid of [-1, NaN, null, '1']) {
    assert.throws(() => solve({text:'a', pairs: [[START,'a',invalid]]}));
  }
  assert.throws(() => solve({text:'a', pairs: [[START,'a',1], [START,'a',2]]}));
  assert.throws(() => solve({text:'a', pairs: [[START,'',1]]}));
});

test('Cost editor accepts tenths only, even if native step validation rounds away a small offset', () => {
  const {validEdit} = require('../docs/module_4/viterbi/core.js');
  for (let i = 0; i <= 990; i++) assert.ok(validEdit(i / 10));
  for (const v of [NaN, null, Infinity, -0.1, 1e-11, 1.000000001, 0.25, 99.1]) {
    assert.equal(validEdit(v), false);
  }
});
