/* Both activities score actual test events, never training counts or a rounded display. */
(function (root, make) {
  const api = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TestScore = api;
})(globalThis, () => {
  'use strict';
  function fromLogs(logs) {
    if (!Array.isArray(logs)) throw new TypeError('Supply a list of log probabilities.');
    let ll = 0;
    const zeros = [], missing = [];
    for (let i = 0; i < logs.length; i++) {
      const x = logs[i];
      if (x === null) missing.push(i);
      else if (x === -Infinity) zeros.push(i);
      else if (!Number.isFinite(x) || x > 0) throw new RangeError('Log probabilities must be nonpositive.');
      else ll += x;
    }
    const m = logs.length;
    const base = { m, zeros, missing };
    if (!m || missing.length) return { ...base, ll: null, loss: null, pp: null };
    if (zeros.length) return { ...base, ll: -Infinity, loss: Infinity, pp: Infinity };
    const loss = ll === 0 ? 0 : -ll / m;
    return { ...base, ll, loss, pp: Math.exp(loss) };
  }
  function fromProbabilities(values) {
    return fromLogs(values.map(p => {
      if (p === null) return null;
      if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError('Use probabilities between 0 and 1.');
      return Math.log(p);
    }));
  }
  return {fromLogs, fromProbabilities};
});
