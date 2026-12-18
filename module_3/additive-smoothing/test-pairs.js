/* Score exactly the same two held-out predictions under each alpha. */
(function (root, make) {
  if (typeof module !== 'undefined' && module.exports) module.exports =
    make(require('../perplexity/score.js'), require('./core.js'));
  else root.PairLab = make(root.TestScore, root.SmoothingCore);
})(globalThis, (score, core) => {
  'use strict';
  const targets = ['language', 'meaning'];
  function evaluate(model) {
    const pairs = targets.map(t => model.rows.find(r=>r.word===t));
    if (pairs.some(r=>!r)) throw new RangeError('Test words must be in the vocabulary.');
    return {alpha:model.alpha, pairs, ...score.fromProbabilities(pairs.map(r=>r.smoothed))};
  }
  function compare(current) {
    const counts = current.rows.map(r=>r.count);
    return [...new Set([0,.1,.5,1,current.alpha])].sort((a,b)=>a-b).map(alpha =>
      evaluate(alpha===current.alpha ? current : core.distribution(core.vocabulary, counts, alpha)));
  }
  return {evaluate,compare};
});
