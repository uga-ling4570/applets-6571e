/* Sentence-level BLEU-2 for one candidate and one reference: clipped unigram and bigram
   precision, the brevity penalty, and their combination. No smoothing. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BleuCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Lowercase, treat curly apostrophes as straight ones, and split at anything that is not
      a letter, mark, digit, apostrophe or percent sign. Edge apostrophes are dropped. */
  function tokenize(text) {
    if (typeof text !== 'string') throw new TypeError('Text must be a string.');
    return text.normalize('NFC').toLowerCase().replace(/[\u2018\u2019]/g, "'")
      .split(/[^\p{L}\p{M}\p{N}'%]+/u)
      .map(token => token.replace(/^'+|'+$/g, ''))
      .filter(Boolean);
  }

  function ngrams(tokens, n) {
    const grams = [];
    for (let i = 0; i + n <= tokens.length; i++) grams.push(tokens.slice(i, i + n).join(' '));
    return grams;
  }

  function tally(grams) {
    const counts = new Map();
    for (const gram of grams) counts.set(gram, (counts.get(gram) || 0) + 1);
    return counts;
  }

  /** Clipped (modified) n-gram precision. rows are in order of first appearance in the
      candidate; marks[i] says whether the i-th candidate n-gram earns credit (the first
      `clipped` occurrences of each n-gram do). value is null when there are no n-grams. */
  function precision(candidate, reference, n) {
    const grams = ngrams(candidate, n);
    const referenceCounts = tally(ngrams(reference, n));
    const rows = [...tally(grams)].map(([gram, candidateCount]) => {
      const referenceCount = referenceCounts.get(gram) || 0;
      return {gram, candidateCount, referenceCount, clipped: Math.min(candidateCount, referenceCount)};
    });
    const credit = new Map(rows.map(row => [row.gram, row.clipped]));
    const seen = new Map();
    const marks = grams.map(gram => {
      const index = seen.get(gram) || 0;
      seen.set(gram, index + 1);
      return index < credit.get(gram);
    });
    const matched = rows.reduce((sum, row) => sum + row.clipped, 0);
    const total = grams.length;
    return {n, grams, marks, rows, matched, total, value: total ? matched / total : null};
  }

  /** BP = 1 when the candidate is longer than the reference, otherwise e^(1 - r/c). */
  function brevityPenalty(c, r) {
    if (c === 0) return 0;
    return c > r ? 1 : Math.exp(1 - r / c);
  }

  /** A missing precision (no bigrams in a one-word summary) counts as 0. */
  function score(candidateText, referenceText) {
    const candidate = tokenize(candidateText);
    const reference = tokenize(referenceText);
    const p1 = precision(candidate, reference, 1);
    const p2 = precision(candidate, reference, 2);
    const c = candidate.length;
    const r = reference.length;
    const bp = brevityPenalty(c, r);
    const geometricMean = Math.sqrt((p1.value ?? 0) * (p2.value ?? 0));
    return {candidate, reference, c, r, p1, p2, bp, geometricMean, bleu: bp * geometricMean};
  }

  return {tokenize, ngrams, precision, brevityPenalty, score};
});
