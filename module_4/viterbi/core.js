/* Costs are negative natural logs. Missing pairs and Infinity are forbidden. */
(function (root) {
  'use strict';
  const START = 'Start';
  const END = 'End';
  // Two small teaching lattices. Only the pairs that can occur in each string
  // are listed. Each row can have additional mass outside this vocabulary.
  function example(exercise = false) {
    const [a, b, c] = exercise ? 'sun' : 'abc';
    return {
      text: a + b + c,
      pairs: [
        [START, a, exercise ? 2 : 1],
        [START, a + b, exercise ? 4 : 3],
        [a, b, 1],
        [a + b, c, exercise ? 3 : 1],
        [b, c, exercise ? 2 : 5]
      ]
    };
  }

  // The exploration editor only accepts tenths. The browser's built-in
  // step check can round a tiny off-grid value to an apparently valid 0.
  function validEdit(value) {
    return Number.isFinite(value) && value >= 0 && value <= 99 && Number.isInteger(value * 10);
  }

  function checkCost(cost) {
    if (typeof cost !== 'number' || !(cost >= 0)) throw new RangeError('Use a non-negative cost or Infinity.');
    return cost;
  }

  // Costs can be fractional. Avoid changing the winner on numerical noise
  // when, for example, the two routes evaluate 0.1 + 0.2 and 0.3.
  function tied(x, y) {
    return x === y || (Number.isFinite(x) && Number.isFinite(y) &&
      Math.abs(x - y) <= 8 * Number.EPSILON * Math.max(Math.abs(x), Math.abs(y)));
  }

  function retain(state, edge) {
    state.candidates.push(edge);
    if (!Number.isFinite(edge.total)) return;
    if (!state.best || (edge.total < state.cost && !tied(edge.total, state.cost))) {
      state.best = edge;
      state.cost = edge.total;
    }
  }

  // A state is identified by both gap and last word. We retain other incoming
  // edges for teaching, but extend only the best prefix *of each state*.
  function solve({text, pairs, endCosts}) {
    if (typeof text !== 'string' || !text || !Array.isArray(pairs)) throw new TypeError('Expected text and a list of word pairs.');
    const rows = new Map();
    pairs.forEach(([u, v, cost], index) => {
      if (!u || !v || typeof u !== 'string' || typeof v !== 'string' ||
          v === START || v === END || u === END) throw new TypeError('Invalid word pair.');
      if (!rows.has(u)) rows.set(u, new Map());
      const row = rows.get(u);
      if (row.has(v)) throw new Error('Each pair must have exactly one cost.');
      row.set(v, {local: checkCost(cost), index, length: Array.from(v).length});
    });
    const chars = Array.from(text);
    const layers = Array.from({length: chars.length + 1}, () => new Map());
    const initial = {gap: 0, word: START, cost: 0, best: null, candidates: []};
    layers[0].set(START, initial);
    const edges = [];
    for (let i = 0; i < chars.length; i++) {
      for (const from of layers[i].values()) {
        for (const [word, {local, length, index}] of rows.get(from.word) || []) {
          const j = i + length;
          if (j > chars.length || chars.slice(i, j).join('') !== word) continue;
          if (!layers[j].has(word)) layers[j].set(word, {gap: j, word, cost: Infinity, best: null, candidates: []});
          const to = layers[j].get(word);
          const edge = {from, to, index, local, total: from.cost + local};
          retain(to, edge);
          edges.push(edge);
        }
      }
    }
    const finish = {gap: chars.length, word: END, cost: Infinity, best: null, candidates: []};
    for (const from of layers[chars.length].values()) {
      // Omitting the terminal table means no sentence-end penalty.
      const local = endCosts === undefined ? 0 :
        Object.hasOwn(endCosts, from.word) ? checkCost(endCosts[from.word]) : Infinity;
      retain(finish, {from, to: finish, local, total: from.cost + local});
    }
    const trace = [];
    for (let state = finish.best?.from; state?.best; state = state.best.from) trace.push(state.best);
    const tokens = trace.map(edge => edge.to.word).reverse();
    return {layers, edges, finish, trace, tokens, total: finish.cost};
  }
  const core = {START, END, example, solve, tied, validEdit};
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.Viterbi = core;
})(globalThis);
