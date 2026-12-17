const {test} = require('node:test');
const assert = require('node:assert/strict');
const core = require('../docs/module_8/bleu/core.js');
const close = (actual, expected, tolerance = 1e-12) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
const REF = 'Climate change threatens coral reefs.';

test('tokenize lowercases, drops punctuation and keeps inner apostrophes and percentages', () => {
  assert.deepEqual(core.tokenize('Coral REEFS, at least 25% of the world’s species!'),
    ['coral', 'reefs', 'at', 'least', '25%', 'of', 'the', "world's", 'species']);
  assert.deepEqual(core.tokenize("  'quoted'  calcium-carbonate "), ['quoted', 'calcium', 'carbonate']);
  assert.deepEqual(core.tokenize('...'), []);
});

test('an exact match scores 1', () => {
  const s = core.score('climate change threatens coral reefs', REF);
  assert.equal(s.p1.value, 1);
  assert.equal(s.p2.value, 1);
  assert.equal(s.bp, 1);
  assert.equal(s.bleu, 1);
});

test('clipping limits credit to the reference count and marks only the first occurrences', () => {
  const s = core.score('Reefs reefs reefs reefs.', REF);
  assert.deepEqual(s.p1.rows, [{gram: 'reefs', candidateCount: 4, referenceCount: 1, clipped: 1}]);
  assert.deepEqual(s.p1.marks, [true, false, false, false]);
  assert.equal(s.p1.value, 0.25);
  assert.equal(s.p2.value, 0);
  assert.equal(s.bleu, 0);
});

test('scrambled word order keeps p1 but loses every bigram', () => {
  const s = core.score('Reefs coral threatens change climate.', REF);
  assert.equal(s.p1.value, 1);
  assert.equal(s.p2.value, 0);
  assert.equal(s.bp, 1);
  assert.equal(s.bleu, 0);
});

test('a short summary is penalised by e^(1 - r/c)', () => {
  const s = core.score('Coral reefs.', REF);
  assert.equal(s.p1.value, 1);
  assert.equal(s.p2.value, 1);
  close(s.bp, Math.exp(1 - 5 / 2));
  close(s.bleu, Math.exp(-1.5));
});

test('the exercise example matches the expected answers', () => {
  const s = core.score('Bees and more bees pollinate crops.', 'Bees pollinate a third of our crops.');
  assert.equal(s.c, 6);
  assert.equal(s.r, 7);
  assert.deepEqual(s.p1.rows.map(row => [row.gram, row.clipped]),
    [['bees', 1], ['and', 0], ['more', 0], ['pollinate', 1], ['crops', 1]]);
  assert.equal(s.p1.value, 0.5);
  assert.equal(s.p2.total, 5);
  assert.equal(s.p2.matched, 1);
  close(s.p2.value, 0.2);
  close(s.bp, Math.exp(-1 / 6));
  close(s.bleu, Math.exp(-1 / 6) * Math.sqrt(0.1));
});

test('a one-word summary has no bigrams and scores 0; a longer one has no penalty', () => {
  const one = core.score('reefs', REF);
  assert.equal(one.p2.total, 0);
  assert.equal(one.p2.value, null);
  assert.equal(one.bleu, 0);
  const long = core.score('climate change threatens the coral reefs of the world', REF);
  assert.equal(long.bp, 1);
  assert.equal(core.score('', REF).bp, 0);
});
