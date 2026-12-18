/* One set of worked calculations drives the tutorial, checks and exploration. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.BackoffLessons = factory(root.BackoffCore);
})(globalThis, function (C) {
  'use strict';
  const fmt = x => {
    if (x === null) return '—';
    if (x > 0 && x < 0.00001) return x.toLocaleString('en-US', {maximumFractionDigits: 10});
    return String(Number(x.toFixed(6)));
  };
  const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const sub = ['₁', '₂', '₃'];
  const orders = ['unigram', 'bigram', 'trigram'];
  const badge = (i, content) => `<span class="bo-term bo-order-${i}">${content}</span>`;
  const caption = (history, word) => `${esc(history)} → ${esc(word)}`;
  const formula = content => `<div class="bo-formula">${content}</div>`;
  const insight = content => `<p class="bo-insight">${content}</p>`;
  const branch = r => r.c ? 'seen' : 'unseen';
  const step = (prompt, answer, hint, working, whole = false) => ({prompt, answer, hint, working, whole});
  const total = (m, fn) => C.sum(m.rows.map(fn));
  const targets = m => m.rows.filter(r => r.c).map(r => esc(r.word)).join(' and ');

  function scoreLesson(m, r) {
    const count = r.counts[r.hit], base = r.ps[r.hit];
    const path = r.counts.map((c, i) => {
      if (i < r.hit) return '';
      const value = m.totals[i] ? `${c} / ${m.totals[i]}` : 'history absent';
      return `<li>${badge(i, orders[i])} ${value} ${i === r.hit ? '→ use this order' : '→ shorten the history and multiply by 0.4'}</li>`;
    }).reverse().join('');
    const equation = `${'0.4 × '.repeat(r.drops)}(${count} / ${m.totals[r.hit]})`;
    return {
      intro: 'Start with the longest phrase. If it never occurs, drop the first word and try again. Use the first positive fraction and multiply by 0.4 for each word dropped.',
      question: 'Which order supplies the first positive count?',
      choices: orders.slice(0, m.n), correct: r.hit,
      trace: `<ol class="bo-trace">${path}</ol>` +
        formula(`S = 0.4<sup>k</sup> × p at the first hit<br>k = ${r.drops} &nbsp; S = ${equation} ≈ <strong>${fmt(r.score)}</strong>`) +
        insight('Higher scores rank words ahead of other choices. Scores can sum to more than 1, so you cannot use them to calculate perplexity.'),
      steps: [
        step('How many times do you shorten this history?', r.drops, 'Start at the longest phrase. Count each zero or missing history before the first positive count.', `The ${orders[r.hit]} is the first hit after ${r.drops} reduction${r.drops === 1 ? '' : 's'}.`, true),
        step('What is the relative frequency at that order?', base, 'Divide the count by the total at the first hit.', `${count} / ${m.totals[r.hit]} ≈ ${fmt(base)}.`),
        step('What is the final backoff score?', r.score, 'Multiply the relative frequency by 0.4 once per reduction.', `${equation} ≈ ${fmt(r.score)}.`)
      ]
    };
  }

  function linearLesson(m, r) {
    const idx = Array.from(m.weights.keys()).reverse();
    const terms = idx.map(i => badge(i, `λ${sub[i]}p${sub[i]}`)).join(' + ');
    const products = idx.map(i => badge(i, r.ps[i] === null ? '0 (absent row)' :
      `${fmt(m.effective[i])} × ${r.counts[i]}/${m.totals[i]}`)).join(' + ');
    const weights = idx.map(i => `λ${sub[i]} = ${fmt(m.weights[i])}`).join(', ');
    const missing = m.totals.includes(0) ?
      `<p>The full history is absent. Its weight transfers to the next available shorter history. Effective weights from longest to shortest are ${idx.map(i => fmt(m.effective[i])).join(', ')}.</p>` : '';
    const steps = idx.map(i => {
      const p = r.ps[i], w = m.effective[i], term = p === null ? 0 : w * p;
      return step(`What is the ${orders[i]} fraction times its weight?`, term,
        p === null ? 'An absent row hands off its entire weight.' : `Multiply ${r.counts[i]} / ${m.totals[i]} by the effective weight ${fmt(w)}.`,
        p === null ? 'This row contributes zero.' : `λ${sub[i]}p${sub[i]} = ${fmt(w)} × ${r.counts[i]} / ${m.totals[i]} ≈ ${fmt(term)}.`);
    });
    steps.push(step('What is the combined probability?', r.linear, 'Add the weighted contributions using the original fractions.', `P = ${idx.map(i => r.ps[i] === null ? '0' : `${fmt(m.effective[i])} × ${r.counts[i]}/${m.totals[i]}`).join(' + ')} ≈ ${fmt(r.linear)}.`));
    return {
      intro: `Multiply each fraction p by its weight λ, then add the results. From longest to shortest, use ${weights}. The weights sum to 1. A missing history passes its weight to the next shorter history. If the history occurs but this word never follows it, keep the weight and multiply by zero.`,
      question: 'Does the highest-order term contribute a positive amount here?',
      choices: ['Yes', 'No'], correct: r.c && m.effective[m.n - 1] ? 0 : 1,
      trace: missing + formula(`P = ${terms}<br>P = ${products} ≈ <strong>${fmt(r.linear)}</strong>`) +
        insight(`${r.c ? 'This combination has a positive count.' : 'The highest-order contribution is zero.'} Each lower order still contributes according to its effective weight and relative frequency.`),
      steps
    };
  }

  function reduction(m) {
    return m.rows.filter(r => r.c).map(r => fmt(Math.min(r.c, m.delta))).join(' + ');
  }

  function discountTrace(m) {
    const freed = reduction(m);
    return formula(`Retained count = max(c − δ, 0)<br>D = ${freed} = <strong>${fmt(m.D)} counts</strong><br>D/N = ${fmt(m.D)} / ${m.N} ≈ <strong>${fmt(m.mass)} probability</strong> (${fmt(100 * m.mass)}%)`);
  }

  function discountLesson(m, r) {
    const actual = Math.min(r.c, m.delta);
    return {
      intro: `This history occurs N = ${m.N} times. Subtract the discount δ = ${fmt(m.delta)} from each positive count, stopping at zero. Add the amounts removed to get D. Divide D by N to convert counts to probability.`,
      question: 'Which words lose some of their count?',
      choices: ['None', 'Only the seen words', 'Every word in this vocabulary'], correct: m.delta ? 1 : 0,
      trace: `<p>Seen next words include ${targets(m)}. For <strong>${esc(r.word)}</strong>, keep max(${r.c} − ${fmt(m.delta)}, 0) = ${fmt(r.kept)} and remove ${fmt(actual)}.</p>` +
        discountTrace(m) + insight(`The retained probabilities sum to ${fmt(1 - m.mass)}. The next lesson decides which words receive the remaining ${fmt(m.mass)}.`),
      steps: [
        step('What count remains for this target?', r.kept, 'Stop at zero if the discount exceeds the count.', `max(${r.c} − ${fmt(m.delta)}, 0) = ${fmt(r.kept)}.`),
        step('How many counts does the whole row release, D?', m.D, `Open “Inspect all counts” and use the ${orders[m.n - 1]} column. For each row, take the smaller of the count and δ. Add those amounts.`, `D = ${reduction(m)} = ${fmt(m.D)} counts.`),
        step('What probability is available for redistribution?', m.mass, 'Divide the count D by the original row total N.', `D/N = ${fmt(m.D)} / ${m.N} ≈ ${fmt(m.mass)}.`)
      ]
    };
  }

  function allocationLesson(m, r, method) {
    const katz = method === 'katz', mix = method === 'mix';
    const key = katz ? 'freq' : 'types';
    const rule = katz
      ? 'Katz shares D among words never seen after this history (U). Give each of those words one vote per occurrence in the full sample.'
      : mix
        ? 'Every word can share D, even a seen word. A word gets one vote for each different word immediately before it.'
        : 'Only words unseen after this history (U) share D. Each gets one vote per distinct word immediately before it. Repeating a pair adds no votes.';
    const measure = katz ? 'token frequency' : 'number of distinct preceding words';
    const population = mix ? 'all words' : 'unseen words only';
    const denominator = (mix ? m.all : m.U)[key];
    const allowed = mix || !r.c;
    const part = r.allocations[method];
    const numerator = r[key];
    const share = `${numerator} / ${denominator}`;
    const target = esc(r.word);
    const occurrence = `<strong>${target}</strong> occurs ${r.freq === 1 ? 'once' : r.freq + ' times'}.`;
    const facts = katz ?
      occurrence :
      `${occurrence} ${r.types === 1 ? 'Its only predecessor is' : 'Its distinct predecessors are'} <em>${r.predecessors.map(esc).join(', ')}</em>. Counting the same predecessor again adds no new type.`;
    let explanation;
    if (mix) {
      const high = m.D === m.N ?
        'No original counts remain. The whole prediction now comes from the different preceding words.' :
        `The upper weight is (N − D)/N ≈ ${fmt(1 - m.mass)}. Multiply it by the normalized retained distribution c′/(N − D) to get c′/N.`;
      explanation = formula(`P = c′/N + (D/N) × P<sub>cont</sub><br>P = ${fmt(r.kept)}/${m.N} + (${fmt(m.D)}/${m.N}) × (${share}) ≈ <strong>${fmt(r.mix)}</strong>`) +
        `<p>P<sub>cont</sub> is the share based on different preceding words. Its weight is D/N ≈ ${fmt(m.mass)}. The two weights sum to 1. ${high}</p>`;
    } else {
      const denom = m.all[key];
      const alpha = m.mass / (denominator / denom);
      explanation = formula(`Seen → c′/N<br>Unseen → (D/N) × q(w) / Σ<sub>u in U</sub> q(u)<br>${target} is ${branch(r)} → ${r.c ? `${fmt(r.kept)}/${m.N}` : `(${fmt(m.D)}/${m.N}) × (${share})`} ≈ <strong>${fmt(r[method])}</strong>`) +
        `<p>Here q counts ${katz ? 'word occurrences' : 'different preceding words'}. The unseen words U account for ${denominator}/${denom} of the total weight. The backoff multiplier is α(h) = (D/N) / (${denominator}/${denom}) ≈ ${fmt(alpha)}. Multiply an unseen word’s lower probability ${r.c ? 'by α(h)' : `(${numerator}/${denom}) by α(h)`} to recover its share. In Activity 3B, α was a pseudo-count added to each cell.</p>`;
    }
    return {
      intro: `This history occurs N = ${m.N} times. Remove up to δ = ${fmt(m.delta)} from each count c. Keep c′ = max(c − δ, 0) and call the total removed D. ${rule}`,
      question: 'Which words are eligible for a share of D?',
      choices: ['Only unseen words', 'Only seen words', 'Every word'], correct: mix ? 2 : 0,
      trace: discountTrace(m) + `<p>This example discounts once and uses the full sample for the lower model${m.n === 3 ? ', skipping the intermediate bigram step' : ''}. ${facts} Across ${population}, the weights sum to ${denominator}. ${allowed ? `Its allocated count is ${fmt(m.D)} × (${share}) ≈ ${fmt(part)}.` : 'This seen word keeps its discounted count and receives no extra share.'}</p>` + explanation +
        insight(`Total count for ${target} ≈ ${fmt(r.kept + part)}. Divide by N = ${m.N} to get a probability of approximately ${fmt(r[method])}.`),
      steps: [
        step('How many counts are available to share, D?', m.D, `In “Inspect all counts”, use the ${orders[m.n - 1]} column. Add the amounts removed, up to δ per positive count.`, `D = ${reduction(m)} = ${fmt(m.D)} counts.`),
        step(`What is the total weight across ${population}?`, denominator, `Open “Inspect all counts”. Add the ${katz ? 'unigram' : 'Types'} column ${mix ? 'for all words' : 'only where the ' + orders[m.n - 1] + ' count is zero'}.`, `Total ${measure} across ${population} = ${m.rows.filter(x => mix || !x.c).map(x => x[key]).join(' + ')} = ${denominator}.`, true),
        step('How much extra count does this target receive?', part, `${allowed ? `Multiply D by this word’s ${katz ? 'unigram count' : 'number of distinct preceding words'} divided by the total weight.` : 'Seen words receive no extra count under backoff.'}`, allowed ? `${fmt(m.D)} × (${share}) ≈ ${fmt(part)}.` : 'The target is outside U and receives zero extra count.'),
        step('What is the target probability after redistribution?', r[method], 'Add the count kept after discounting to the extra count. Divide the sum by N.', `(${fmt(r.kept)} + ${allowed ? `${fmt(m.D)} × ${numerator}/${denominator}` : '0'}) / ${m.N} ≈ ${fmt(r[method])}.`)
      ]
    };
  }

  function lesson(m, r, method) {
    if (m.errors[method]) return null;
    if (method === 'score') return scoreLesson(m, r);
    if (method === 'linear') return linearLesson(m, r);
    if (method === 'discount') return discountLesson(m, r);
    return allocationLesson(m, r, method);
  }

  // Render only labels from fixed corpora and computed numbers here. Inputs never enter HTML.
  function table(m, selected, title, columns, totals) {
    return `<h4 class="bo-table-heading">${title}</h4><p class="field-hint bo-scroll-hint">Scroll the table sideways for all columns.</p>
      <div class="bo-scroll" role="region" aria-label="${title}" tabindex="0">
      <table class="bo-table">
        <caption class="visually-hidden">${title}</caption>
        <thead><tr><th scope="col">Word</th>${columns.map(([name]) => `<th scope="col">${name}</th>`).join('')}</tr></thead>
        <tbody>${m.rows.map(r => `<tr${selected === r ? ' class="bo-selected"' : ''}>
          <th scope="row">${selected === r ? '<span aria-hidden="true">→ </span><span class="visually-hidden">Selected </span>' : ''}${esc(r.word)}</th>
          ${columns.map(([, fn]) => `<td>${fn(r)}</td>`).join('')}</tr>`).join('')}</tbody>
        ${totals ? `<tfoot><tr><th scope="row">Total</th>${totals.map(x => `<td>${x}</td>`).join('')}</tr></tfoot>` : ''}
      </table></div>`;
  }

  function evidence(m, r) {
    const idx = Array.from(m.weights.keys()).reverse();
    return table(m, r, 'Raw counts by order and distinct predecessors', [
      ...idx.map(i => [orders[i], x => x.counts[i]]),
      ['Types', x => x.types], ['Preceding words', x => x.predecessors.map(esc).join(', ')]
    ], [...idx.map(i => m.totals[i]), m.all.types, '']);
  }

  function distribution(m, r, method) {
    const idx = Array.from(m.weights.keys()).reverse();
    const col = {
      score: [['Drops', x => x.drops], ['First hit', x => orders[x.hit]], ['Score', x => fmt(x.score)]],
      linear: [...idx.map(i => [`λ${sub[i]}p${sub[i]}`, x => fmt(m.effective[i] * (x.ps[i] ?? 0))]), ['P', x => fmt(x.linear)]],
      discount: [['Kept', x => fmt(x.kept)], ['Freed', x => fmt(Math.min(m.delta, x.c))], ['Kept / N', x => fmt(x.retained)]]
    };
    const eligible = method === 'mix' ? m.all : m.U;
    const key = method === 'katz' ? 'freq' : 'types';
    const cols = col[method] ?? [
      ['Kept', x => fmt(x.kept)], [key === 'freq' ? 'Eligible tokens' : 'Eligible types', x => method !== 'mix' && x.c ? 'Excluded' : x[key]],
      ['Added count', x => fmt(x.allocations[method])], ['P', x => fmt(x[method])]
    ];
    const summaries = {
      score: ['', '', fmt(total(m, x => x.score))],
      linear: [...idx.map(i => fmt(m.effective[i])), fmt(total(m, x => x.linear))],
      discount: [fmt(m.N - m.D), fmt(m.D), fmt(1 - m.mass)]
    };
    const sums = summaries[method] ?? [fmt(m.N - m.D), eligible[key], fmt(total(m, x => x.allocations[method])), fmt(total(m, x => x[method]))];
    return table(m, r, `${C.methods[method]} across all candidates`, [['Count', x => x.c], ...cols], [m.N, ...sums]) +
      '<p class="field-hint">Numbers are rounded for display. Very small values show extra digits. Totals use unrounded values.</p>';
  }

  function compare(m, r, h) {
    const weights = [...m.effective.keys()].reverse().map(i => `λ${sub[i]} = ${fmt(m.effective[i])}`).join(', ');
    const score = `<section class="bo-score"><h4>Ranking score only</h4>
      <strong>Stupid Backoff &nbsp; ${fmt(r.score)}</strong>
      <p>The ${orders[r.hit]} supplies the score after ${r.drops} history reduction${r.drops === 1 ? '' : 's'}. Use ${'0.4 × '.repeat(r.drops)}(${r.counts[r.hit]} / ${m.totals[r.hit]}). The score row sums to ${fmt(total(m, x => x.score))}. Scores are unsuitable for perplexity.</p></section>`;
    const discount = m.N ? `<h4>Absolute discounting</h4><p>At δ = ${fmt(m.delta)}, ${fmt(m.D)} counts out of ${m.N} are available. Each discount model redistributes D/N ≈ ${fmt(m.mass)} using a corpus-wide lower model. U contains the words never observed after this history.</p>` : insight(m.errors.discount);
    const cards = [
      ['linear', 'All words', `Mix by order. ${weights}.`, `${[...m.effective.keys()].reverse().map(i => `${fmt(m.effective[i])} × ${r.ps[i] === null ? '0' : `${r.counts[i]}/${m.totals[i]}`}`).join(' + ')}`],
      ['katz', 'Unseen only', `Token frequency over U. ${m.U.freq} tokens.`, r.c ? `${fmt(r.kept)} / ${m.N}` : `${fmt(m.mass)} × ${r.freq}/${m.U.freq}`],
      ['kn', 'Unseen only', `Distinct predecessors over U. ${m.U.types} types.`, r.c ? `${fmt(r.kept)} / ${m.N}` : `${fmt(m.mass)} × ${r.types}/${m.U.types}`],
      ['mix', 'All words', `Distinct predecessors over all words. ${m.all.types} types.`, `${fmt(r.kept)}/${m.N} + ${fmt(m.mass)} × ${r.types}/${m.all.types}`]
    ].filter(([method]) => !m.errors[method]);
    const max = Math.max(...cards.map(([method]) => r[method]), 1e-12);
    const panels = cards.map(([method, shares, reason, calculation]) => `<article class="bo-compare">
      <h5>${C.methods[method]}</h5><strong>P ≈ ${fmt(r[method])}</strong>
      <div class="bo-track" aria-hidden="true"><span style="width:${r[method] / max * 100}%"></span></div>
      <b>${shares}</b><p>${reason}</p><div>${calculation}</div>
      <div class="btn-row"><button class="btn-uga-outline" type="button" data-trace="${method}" aria-label="Trace ${C.methods[method]}">Trace</button></div>
      </article>`).join('');
    let note = '';
    if (m.N && !m.errors.kn && !m.errors.katz && !m.errors.mix) {
      note = r.c ?
        `Backoff reserves all freed mass for unseen words. The seen word <em>${esc(r.word)}</em> keeps ${fmt(r.retained)} probability. Interpolation adds ${fmt(r.allocations.mix / m.N)} from its ${r.types} predecessor type${r.types === 1 ? '' : 's'}.` :
        `<em>${esc(r.word)}</em> accounts for ${r.freq}/${m.U.freq} of the eligible tokens and ${r.types}/${m.U.types} of the eligible predecessor types. Kneser–Ney backoff assigns it ${fmt(r.kn)} probability, compared with ${fmt(r.katz)} under Katz. Kneser–Ney interpolation expands the denominator to ${m.all.types} types.`;
    }
    return score + discount + `<h4>Probabilities for ${caption(h, r.word)}</h4>
      <p class="field-hint">Longer bars mean higher probability for the same next word. Select Trace to see where the numbers come from. Calculations use unrounded values.</p>
      <div class="bo-grid">${panels}</div>` + (note ? insight(note) : '') +
      table(m, r, 'Probability distributions by method', cards.map(([method]) =>
        [C.methods[method], x => fmt(x[method])]), cards.map(([method]) => fmt(total(m, x => x[method]))));
  }

  return {fmt, esc, orders, badge, caption, branch, lesson, evidence, distribution, compare};
});
