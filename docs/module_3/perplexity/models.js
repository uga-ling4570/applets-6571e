/* A small, inspectable corpus. The test sentence does not occur in any training set. */
(function (root, make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make(require('./score.js'));
  else root.WordLab = make(root.TestScore);
})(globalThis, score => {
  'use strict';
  const test = ['we', 'study', 'language', 'together'];
  const samples = [
    'we study speech together', 'we learn language together',
    'they study language today', 'they learn speech today',
    'we study language today', 'they study language together',
    'we study speech today', 'we learn speech together',
    'we study language today', 'they learn language together',
    'they study language together', 'we learn language today',
    'we learn speech today', 'we study language today',
    'they study language together', 'we study speech today'
  ];
  const vocabulary = [...new Set(samples.join(' ').split(' '))];
  const sizes = [4, 8, 16];
  const fmt = x => x === null ? 'undefined' : x === Infinity ? '∞' : x === -Infinity ? '−∞' :
    String(Number(x.toFixed(4))).replace('-', '−');

  // Build each worked line from the same full-precision answers used to grade it.
  function practice(probabilities) {
    const {ll, m, loss, pp} = score.fromProbabilities(probabilities);
    if (!Number.isFinite(pp)) throw new RangeError('Choose positive probabilities for this numeric exercise.');
    const terms = probabilities.map(p => `ln(${p})`).join(' + ');
    return [
      {answer:ll, line:`LL = Σ ln pᵢ = ${terms} ≈ ${fmt(ll)}`},
      {answer:m, line:`M = ${m} predictions`},
      {answer:loss, line:`Mean loss = −LL / M ≈ −(${fmt(ll)}) / ${m} ≈ ${fmt(loss)}`},
      {answer:pp, line:`PP = exp(−LL / M) ≈ exp(${fmt(loss)}) ≈ ${fmt(pp)}`}
    ];
  }
  function evaluate(n, size, alpha) {
    if (![1,2,3].includes(n) || !sizes.includes(size) || ![0, 0.5, 1].includes(alpha)) {
      throw new RangeError('Unknown model setting.');
    }
    // Prefix markers are history only. The final event is the last word, not an end marker.
    const events = words => {
      const padded = [...Array(n - 1).fill('<s>'), ...words];
      return words.map((word, i) => ({word, context: padded.slice(i, i + n - 1).join(' ')}));
    };
    const training = samples.slice(0, size).flatMap(s => events(s.split(' ')));
    const rows = events(test).map(({word, context}) => {
      const row = training.filter(t => t.context === context);
      const count = row.filter(t => t.word === word).length;
      const total = row.length, numerator = count + alpha, denominator = total + alpha * vocabulary.length;
      const p = denominator ? numerator / denominator : null;
      return {word, context, count, total, numerator, denominator, p};
    });
    return {n, size, alpha, rows, tokens: training.length, ...score.fromProbabilities(rows.map(row => row.p))};
  }
  // Switching the axis must keep the chosen model on both sides of the comparison.
  function comparison(axis, n, size, alpha) {
    const byOrder = axis === 'order';
    const values = byOrder ? [1, 2, 3] : sizes;
    const index = values.indexOf(byOrder ? n : size);
    if (index < 0 || (!byOrder && axis !== 'size')) throw new RangeError('Unknown comparison setting.');
    const rows = values.map(value => evaluate(byOrder ? value : n, byOrder ? size : value, alpha));
    return {rows, index};
  }
  return {evaluate, comparison, test, samples, sizes, vocabulary, fmt, practice};
});
