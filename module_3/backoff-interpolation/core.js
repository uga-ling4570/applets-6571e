/* Counts and probabilities for the one-discount classroom model. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BackoffCore = api;
})(globalThis, function () {
  'use strict';
  const corpora = {
    chocolate: ['chocolate is sweet', 'chocolate is sweet', 'chocolate is dark', 'tea is bitter'],
    boy: ['the dog saw a ball', 'the dog chased the ball', 'a boy saw the dog', 'the boy chased the dog']
  };
  const examples = {
    chocolate: {corpus: 'chocolate', history: 'chocolate is', target: 'sweet'},
    boy: {corpus: 'boy', history: 'boy', target: 'dog'},
    dog: {corpus: 'boy', history: 'dog', target: 'saw'},
    missing: {corpus: 'chocolate', history: 'sweet is', target: 'bitter'}
  };
  const methods = {
    score: 'Stupid Backoff', linear: 'Linear interpolation', discount: 'Absolute discounting',
    katz: 'Katz backoff', kn: 'Kneser–Ney backoff', mix: 'Kneser–Ney interpolation'
  };
  const sum = list => list.reduce((a, b) => a + b, 0);
  const order = example => example.history.split(' ').length + 1;

  function practiceTarget(context, target) {
    // Pair a seen example with an unseen one, keeping the same corpus and history.
    const pair = {chocolate: ['sweet', 'bitter'], boy: ['saw', 'dog'],
      dog: ['saw', 'boy'], missing: ['bitter', 'tea']}[context];
    return target === pair[0] ? pair[1] : pair[0];
  }

  function defaults(example) {
    return {copies: '1', delta: '0.1', weights: order(example) === 3 ? ['0.2', '0.3', '0.5'] : ['0.2', '0.8']};
  }

  // All arrays of orders run from unigram (index 0) to the full history.
  function observe(sentences, history, copies = 1) {
    if (!Number.isSafeInteger(copies) || copies < 1 || copies > 20) throw RangeError('Use 1 to 20 copies.');
    const h = history.split(' ');
    const counts = new Map();
    const totals = Array(h.length + 1).fill(0);
    sentences.forEach((sentence, index) => {
      const tokens = ['<s>', ...sentence.split(' '), '</s>'];
      const times = index === 0 ? copies : 1;
      for (let i = 1; i < tokens.length; i++) {
        const word = tokens[i];
        if (!counts.has(word)) counts.set(word, {word, counts: totals.map(() => 0), left: new Set()});
        const row = counts.get(word);
        row.left.add(tokens[i - 1]);
        for (let k = 0; k <= h.length; k++) {
          if (k && tokens[i - k] !== h[h.length - k]) break;
          row.counts[k] += times;
          totals[k] += times;
        }
      }
    });
    const rows = [...counts.values()].map(({word, counts, left}) => ({
      word, counts, predecessors: [...left].sort(), types: left.size, freq: counts[0], c: counts[h.length]
    }));
    // Keep the unseen candidates together, with the end marker last in its group.
    rows.sort((a, b) => Number(!a.c) - Number(!b.c) ||
      Number(a.word === '</s>') - Number(b.word === '</s>') || a.word.localeCompare(b.word));
    return {rows, totals};
  }

  function evaluate({rows, totals}, delta, weights) {
    if (!Number.isFinite(delta) || delta < 0) throw RangeError('Use a nonnegative discount.');
    if (weights.length !== totals.length || weights.some(w => !Number.isFinite(w) || w < 0 || w > 1) ||
        Math.abs(sum(weights) - 1) > 1e-12) throw RangeError('Weights must be nonnegative and sum to 1.');
    if (!totals[0]) throw RangeError('There are no predicted tokens. A unigram model is required.');
    const n = totals.length;
    const N = totals[n - 1];
    const D = sum(rows.map(row => Math.min(row.c, delta)));
    const mass = N ? D / N : null;
    const all = {freq: totals[0], types: sum(rows.map(r => r.types))};
    const unseen = rows.filter(row => !row.c);
    const U = {freq: sum(unseen.map(r => r.freq)), types: sum(unseen.map(r => r.types))};
    const errors = {};
    for (const key of ['discount', 'katz', 'kn', 'mix']) {
      if (!N) errors[key] = 'N = 0. This history never occurred, so D/N is undefined. Choose an observed history to discount counts or try a 3.5 method.';
    }
    if (N && !all.types) errors.mix = 'No distinct preceding words are available for the continuation distribution.';
    if (N && !U.freq) errors.katz = 'The unseen set has no frequency weight. Its Katz shares are undefined.';
    if (N && !U.types) errors.kn = 'The unseen set has no predecessor weight. Its Kneser–Ney shares are undefined. Try interpolation.';
    // A missing entire row passes its weight to the next shorter context.
    // An available row with a zero for this particular word keeps its weight.
    const effective = [...weights];
    for (let i = n - 1; i > 0; i--) {
      if (!totals[i]) {
        effective[i - 1] += effective[i];
        effective[i] = 0;
      }
    }
    const results = rows.map(row => {
      const ps = row.counts.map((v, i) => totals[i] ? v / totals[i] : null);
      const hit = row.counts.findLastIndex(c => c > 0);
      const drops = n - 1 - hit;
      const score = hit < 0 ? 0 : 0.4 ** drops * ps[hit];
      const linear = sum(ps.map((p, i) => p === null ? 0 : effective[i] * p));
      const kept = Math.max(row.c - delta, 0);
      const retained = N ? kept / N : null;
      const allocations = {
        katz: errors.katz ? null : row.c ? 0 : D * row.freq / U.freq,
        kn: errors.kn ? null : row.c ? 0 : D * row.types / U.types,
        mix: errors.mix ? null : D * row.types / all.types
      };
      const probabilities = Object.fromEntries(Object.entries(allocations).map(([key, added]) =>
        [key, added === null ? null : (kept + added) / N]));
      return {...row, ps, drops, hit, score, linear, kept, retained, allocations, ...probabilities};
    });
    return {rows: results, n, N, totals, weights, effective, delta, D, mass, all, U, errors};
  }

  const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
  function number(value) {
    if (typeof value !== 'string' || !decimal.test(value.trim())) return null;
    const x = Number(value);
    return Number.isFinite(x) ? x : null;
  }

  function validate(settings) {
    const errors = {};
    const copies = number(settings.copies);
    if (copies === null || !/^\d+(?:\.0{0,4})?$/.test(settings.copies.trim()) || copies < 1 || copies > 20) errors.copies = 'Use 1 to 20 whole copies of the first sentence.';
    const digits = text => (text.trim().split('.')[1] || '').length;
    const delta = number(settings.delta);
    if (delta === null || delta > 20 || digits(settings.delta) > 4) errors.delta = 'Use a discount δ from 0 to 20 with up to four decimal places.';
    const weights = settings.weights.map(number);
    if (weights.some((w, i) => w === null || w > 1 || digits(settings.weights[i]) > 4) || Math.abs(sum(weights) - 1) > 1e-12) {
      errors.weights = 'Enter each λ from 0 to 1 with up to four decimal places. Their sum must be 1.';
    }
    return {errors, copies, delta, weights};
  }

  function answer(value) {
    const parts = value.split('/').map(number);
    if (parts.includes(null) || parts.length > 2 || parts[1] === 0) return null;
    const x = parts[0] / (parts[1] ?? 1);
    return Number.isFinite(x) ? x : null;
  }

  // Match the precision of BackoffLessons.fmt without rounding the answer key.
  function matchesAnswer(value, expected, whole = false) {
    if (!Number.isFinite(value) || !Number.isFinite(expected) || value < 0 || expected < 0) return false;
    if (expected === 0 || value === 0) return value === expected;
    // Discrete counts (e.g. how many backoff steps) do not need rounding.
    // A fraction written with decimal operands may have floating-point noise.
    if (whole) return Number.isInteger(expected) && Math.abs(value - expected) <= 2 * Number.EPSILON * expected;
    const halfUnit = expected < 0.00001 ? 5e-11 : 5e-7;
    return Math.abs(value - expected) <= halfUnit + Number.EPSILON * expected;
  }

  return {corpora, examples, methods, practiceTarget, defaults, order, observe, evaluate, sum, validate, answer, matchesAnswer};
});
