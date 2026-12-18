'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../docs/module_3/backoff-interpolation/core.js');
const L = require('../docs/module_3/backoff-interpolation/lessons.js');

function model(id, delta = 0.1, copies = 1) {
  const ex = C.examples[id];
  return C.evaluate(C.observe(C.corpora[ex.corpus], ex.history, copies), delta, C.defaults(ex).weights.map(Number));
}
const find = (m, word) => m.rows.find(r => r.word === word);
const near = (actual, expected) => assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-12, `${actual} vs ${expected}`);

test('Each course sentence has its own start and end. The boy context is counted from the four sentences.', () => {
  const m = model('boy');
  assert.deepEqual(m.totals, [24, 2]);
  assert.equal(find(m, '<s>'), undefined);
  assert.equal(find(m, '</s>').freq, 4);
  assert.deepEqual(find(m, 'the').predecessors, ['<s>', 'chased', 'saw']);
  assert.deepEqual(find(m, 'dog').predecessors, ['the']);
  for (const word of ['saw', 'chased']) {
    const r = find(m, word);
    assert.equal(r.c, 1);
    near(r.kept, 0.9);
    assert.deepEqual(r.predecessors, ['boy', 'dog']);
  }
  const unseen = m.rows.filter(r => !r.c);
  assert.deepEqual(unseen.map(r => r.word), ['a', 'ball', 'boy', 'dog', 'the', '</s>']);
  assert.deepEqual(unseen.map(r => r.freq), [2, 2, 2, 4, 6, 4]);
  assert.deepEqual(unseen.map(r => r.types), [2, 2, 2, 1, 3, 2]);
});

test('Katz and Kneser–Ney backoff share D only among unseen targets. Interpolation also gives seen targets a share.', () => {
  const m = model('boy');
  near(m.D, 0.2);
  near(m.mass, 0.1);
  assert.deepEqual(m.U, {freq: 20, types: 12});
  assert.deepEqual(m.all, {freq: 24, types: 16});
  const dog = find(m, 'dog'), the = find(m, 'the'), saw = find(m, 'saw');
  near(dog.allocations.katz, 0.04);
  near(dog.allocations.kn, 0.2 / 12);
  near(the.allocations.katz, 0.06);
  near(the.allocations.kn, 0.05);
  near(dog.katz, 0.02);
  near(dog.kn, 0.1 / 12);
  near(dog.mix, 0.1 / 16);
  near(saw.kn, 0.45);
  near(saw.katz, 0.45);
  near(saw.mix, 0.4625);
  near(m.mass / (m.U.freq / m.all.freq) * dog.freq / m.all.freq, dog.katz);
});

test('Duplicating an existing sentence changes frequencies without inventing predecessor types', () => {
  const once = model('boy'), twice = model('boy', 0.1, 2);
  near(find(twice, 'dog').freq, 5);
  near(find(twice, 'dog').types, 1);
  near(find(twice, 'dog').kn, find(once, 'dog').kn);
  near(find(twice, 'dog').katz, find(once, 'dog').katz); // 5/25 is still 4/20.
  assert.notEqual(find(once, 'the').katz, find(twice, 'the').katz);
});

test('The 3.5 sample exercises zero, one and two reductions. Linear interpolation includes lower terms even on a hit.', () => {
  const m = model('chocolate');
  const [sweet, bitter, tea] = ['sweet', 'bitter', 'tea'].map(w => find(m, w));
  assert.deepEqual([sweet.drops, bitter.drops, tea.drops], [0, 1, 2]);
  near(sweet.score, 2/3);
  near(bitter.score, 0.4 * 1/4);
  near(tea.score, 0.4 ** 2 / 16);
  near(sweet.linear, 0.5 * 2/3 + 0.3 * 2/4 + 0.2 * 2/16);
  near(bitter.linear, 0.3 * 1/4 + 0.2 * 1/16);
  assert.ok(C.sum(m.rows.map(r => r.score)) > 1);
});

test('An absent history transfers interpolation weight and cannot supply a discount denominator', () => {
  const m = model('missing');
  assert.equal(m.N, 0);
  assert.deepEqual(m.effective, [0.2, 0.8, 0]);
  const r = find(m, 'bitter');
  near(r.score, 0.4 / 4);
  near(r.linear, 0.8 / 4 + 0.2 / 16);
  assert.match(m.errors.discount, /N = 0/);
  assert.equal(r.katz, null);
  assert.equal(r.kn, null);
  assert.equal(r.mix, null);
  assert.doesNotMatch(L.compare(m, r, 'sweet is'), /NaN|Infinity/);
  const absent = C.evaluate(C.observe(['a b'], 'c d'), 0.1, [0.1, 0.3, 0.6]);
  near(absent.effective[0], 1);
  near(find(absent, 'a').linear, 1/3);
});

test('The actual reduction is capped by each count. The total stays normalized across discount values.', () => {
  const capped = model('chocolate', 1.5);
  near(capped.D, 2.5);
  near(find(capped, 'dark').kept, 0);
  for (const id of ['boy', 'dog', 'chocolate']) for (const d of [0, 0.1, 1, 1.5, 20]) {
    const m = model(id, d);
    for (const method of ['linear', 'katz', 'kn', 'mix']) {
      assert.ok(m.rows.every(r => r[method] >= 0 && r[method] <= 1));
      near(C.sum(m.rows.map(r => r[method])), 1);
      if (method !== 'linear') near(C.sum(m.rows.map(r => r.allocations[method])), m.D);
    }
    for (const r of m.rows) for (const method of Object.keys(C.methods)) {
      const unit = L.lesson(m, r, method);
      assert.ok(unit.steps.every(step => Number.isFinite(step.answer)));
      assert.doesNotMatch(unit.trace + L.distribution(m, r, method), /NaN|Infinity|undefined/);
    }
  }
});

test('Absent lower evidence, absent unseen weights and invalid parameters cannot produce invalid probabilities', () => {
  const data = C.observe(['a a'], 'a');
  const m = C.evaluate(data, 0.1, [0.2, 0.8]);
  assert.match(m.errors.katz, /unseen/);
  assert.match(m.errors.kn, /unseen/);
  assert.ok(m.rows.every(r => r.kn === null && r.katz === null));
  near(C.sum(m.rows.map(r => r.mix)), 1);
  assert.throws(() => C.evaluate(C.observe([], 'a'), 0.1, [0.2, 0.8]), /unigram/);
  assert.throws(() => C.evaluate(data, -1, [0.2, 0.8]), /discount/);
  for (const weights of [[1], [1.1, -0.1], [0.2, 0.3], [NaN, 0]]) {
    assert.throws(() => C.evaluate(data, 0.1, weights), /Weights/);
  }
  for (const value of ['', '1/0', '2/1/2', '-1', 'Infinity', '0x10', 'NaN']) assert.equal(C.answer(value), null);
  near(C.answer(' 0.2 / 12 '), 0.2/12);
  const bad = C.validate({weights: ['0.3','0.2'], copies: '1.5', delta: '-0.1'});
  assert.deepEqual(Object.keys(bad.errors), ['copies','delta','weights']);
});

test('Practice switches the word while keeping the model, history and vocabulary', () => {
  for (const id of Object.keys(C.examples)) {
    const m = model(id);
    for (const row of m.rows) {
      const next = C.practiceTarget(id, row.word);
      assert.notEqual(next, row.word);
      assert.ok(find(m, next));
    }
  }
  assert.equal(C.practiceTarget('chocolate', 'sweet'), 'bitter');
  assert.equal(C.practiceTarget('boy', 'dog'), 'saw');
});

test('Katz practice grades a tiny positive probability to ten places or accepts its exact fraction', () => {
  const m = model('chocolate', 0.0001, 20);
  const r = find(m, 'tea');
  const expected = L.lesson(m, r, 'katz').steps.at(-1).answer;
  near(expected, 0.0002 / (70 * 22));
  assert.equal(L.fmt(expected), '0.0000001299');
  for (const value of ['0.0000001299', '0.0002/1540', '1/7700000']) {
    assert.ok(C.matchesAnswer(C.answer(value), expected), value);
  }
  for (const value of ['0', '0.0000006', '0.0000001298', '1/0', '']) {
    assert.equal(C.matchesAnswer(C.answer(value), expected), false, value);
  }
});

test('Grading uses exact zero and switches to six decimal places at 0.00001', () => {
  assert.ok(C.matchesAnswer(C.answer('0/12'), 0));
  assert.equal(C.matchesAnswer(1e-12, 0), false);
  assert.equal(C.matchesAnswer(null, 0), false);
  assert.equal(C.matchesAnswer(0, 1e-12), false);
  assert.equal(C.matchesAnswer(0.0000098, 0.0000099), false);
  assert.ok(C.matchesAnswer(0.0000104, 0.00001));
  assert.ok(C.matchesAnswer(0.333333, 1 / 3));
  assert.equal(C.matchesAnswer(0.333334, 1 / 3), false);
  for (const id of ['boy', 'dog', 'chocolate']) {
    const m = model(id, 0.0001, 20);
    for (const r of m.rows) for (const key of Object.keys(C.methods)) {
      for (const step of L.lesson(m, r, key).steps) {
        assert.ok(C.matchesAnswer(C.answer(L.fmt(step.answer)), step.answer), step.prompt);
      }
    }
  }
});

test('Discrete exercise answers must be whole even within the probability rounding tolerance', () => {
  const m = model('chocolate'), row = find(m, 'bitter');
  for (const [key, index] of [['score',0],['kn',1],['katz',1],['mix',1]]) {
    const step = L.lesson(m, row, key).steps[index];
    assert.equal(step.whole, true);
    const accept = input => C.matchesAnswer(C.answer(input), step.answer, step.whole);
    assert.ok(accept(String(step.answer)));
    assert.ok(accept(`${2 * step.answer}/2`));
    assert.equal(accept(String(step.answer + 0.0000004)), false);
  }
  assert.ok(C.matchesAnswer(C.answer('0.3/0.1'), 3, true));
  assert.ok(C.matchesAnswer(C.answer('0.333333'),1 / 3));
  const config = C.defaults(C.examples.boy);
  for (const copies of ['1.0000','2','20']) assert.ok(!C.validate({...config,copies}).errors.copies);
  for (const copies of ['1.01','2.00000000000000001']) assert.ok(C.validate({...config,copies}).errors.copies);
});

test('Practice hints direct students to the correct evidence column and eligible rows', () => {
  for (const [id, col] of [['boy','bigram'], ['chocolate','trigram']]) {
    const m = model(id);
    const r = find(m, id === 'boy' ? 'dog' : 'bitter');
    const hints = key => L.lesson(m, r, key).steps.map(s => s.hint);
    assert.match(hints('discount')[1],new RegExp(col + ' column'));
    assert.match(hints('katz')[1],new RegExp('unigram column only where the ' + col + ' count is zero'));
    assert.match(hints('kn')[1],new RegExp('Types column only where the ' + col + ' count is zero'));
    assert.match(hints('mix')[1],/Types column for all words/);
  }
});
