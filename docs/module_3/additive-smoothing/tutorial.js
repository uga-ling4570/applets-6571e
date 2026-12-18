(() => {
  'use strict';

  const host = document.getElementById('tutorial-body');
  const { vocabulary, presets, defaultContext, distribution } = window.SmoothingCore;
  const example = presets.find(preset => preset.id === defaultContext);
  const result = distribution(vocabulary, example.counts, 1);
  const { rows, total, alpha, denominator, vocabularySize } = result;
  const context = example.context;
  const frequent = rows.find(row => row.word === 'language');
  const unseen = rows.find(row => row.word === 'meaning');
  const format = value => Number(value.toFixed(2)).toString();
  const percent = value => `${format(value * 100)}%`;

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function calculations(describe) {
    const list = node('ul', '', 'calculation-list');
    for (const row of rows) {
      const line = node('li');
      line.append(node('strong', row.word), ` — ${describe(row)}`);
      list.append(line);
    }
    return list;
  }

  const formulas = [
    'Here h is “study” and w is a possible next word. The count c(h,w) tells you how often w followed h. Add the counts to get N = Σᵥ c(h,v).',
    'Adjusted count = c(h,w) + α. The same α goes to every word.',
    'Σᵥ (c(h,v) + α) = N + αV. Include every candidate, even one with zero observations.',
    'P₀(w | h) = c(h,w) / N. Pα(w | h) = (c(h,w) + α) / (N + αV).',
    'Reconstituted count = N × Pα(w | h). Use the original context total N.',
    'c(h,w) → c(h,w) + α → Pα(w | h) → N × Pα(w | h).'
  ];
  const steps = [
    {
      title: 'Count the words that follow “study”',
      content: () => [
        node('p', `Count the different words on the list to get the vocabulary size V = ${vocabularySize}. Now add the numbers beside them.`),
        calculations(row => `${row.count} observed ${row.count === 1 ? 'occurrence' : 'occurrences'}`),
        node('p', `Together, the counts give N = ${rows.map(row => row.count).join(' + ')} = ${total}. “${unseen.word}” belongs to the vocabulary even though it never followed “${context}” in this sample.`, 'smoothing-insight')
      ]
    },
    {
      title: 'Add one pseudo-count to every word',
      content: () => [
        node('p', `At α = 0, “${unseen.word}” would still have zero. Here α = ${alpha}. Compare its count before and after adding α.`),
        calculations(row => `${row.count} + ${alpha} = ${row.pseudoCount}`),
        node('p', `“${unseen.word}” now has an adjusted count of ${unseen.pseudoCount}. The training sample still contains ${unseen.count} observed instances of “${context} ${unseen.word}.”`, 'smoothing-insight')
      ]
    },
    {
      title: 'Find the new denominator',
      content: () => [
        node('p', `The denominator is the total you divide by. Add the adjusted counts from step 2 to get ${rows.map(row => row.pseudoCount).join(' + ')} = ${denominator}.`),
        node('p', `Each of the ${vocabularySize} words gained ${alpha}, so N + αV = ${total} + ${alpha} × ${vocabularySize} = ${denominator}.`, 'smoothing-formula'),
        node('p', `If you divided the new counts by ${total}, the percentages would add up to ${percent(denominator / total)}. Dividing by ${denominator} keeps the total at 100%.`, 'smoothing-insight')
      ]
    },
    {
      title: 'Calculate and compare the probabilities',
      content: () => [
        node('p', `Read P(w | h) as “the chance of w after h”. Divide the observed count by ${total} for the original chance (P₀). Divide the adjusted count by ${denominator} for the smoothed chance (Pα).`),
        calculations(row => `observed ${row.count}/${total} (${percent(row.mle)}) → smoothed ${row.pseudoCount}/${denominator} (${percent(row.smoothed)})`),
        window.SmoothingViews.comparison(result),
        node('p', `“${frequent.word}” gains one pseudo-count, yet its share drops from ${percent(frequent.mle)} to ${percent(frequent.smoothed)} because the total also grows. “${unseen.word}” now receives ${percent(unseen.smoothed)} of the probability.`, 'smoothing-insight')
      ]
    },
    {
      title: 'Put the new probabilities on the original count scale',
      content: () => [
        node('p', `Imagine ${total} more predictions after “${context}”. How often would you expect each word? Multiply its smoothed probability by ${total}, the number of original observations.`),
        calculations(row => `${total} × (${row.pseudoCount}/${denominator}) ${Number.isInteger(row.reconstitutedCount) ? '=' : '≈'} ${format(row.reconstitutedCount)}`),
        node('p', `For “${unseen.word}”, ${format(unseen.reconstitutedCount)} is an average over many such sets of ${total}. A reconstituted count can be fractional. Before rounding, all ${vocabularySize} counts add up to ${total}.`, 'smoothing-insight')
      ]
    },
    {
      title: 'Trace one word through the full calculation',
      content: () => [
        node('p', `Read the “${unseen.word}” row from left to right. Its observed count of ${unseen.count} becomes an adjusted count of ${unseen.pseudoCount}. Its new share, ${unseen.pseudoCount}/${denominator}, corresponds to about ${format(unseen.reconstitutedCount)} on the original count scale.`),
        window.SmoothingViews.summary(result, `Worked example after “${context}” with α = ${alpha}`)
      ]
    }
  ];

  function button(label, className, action) {
    const control = node('button', label, className);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function showStep(index, moveFocus = true) {
    const step = steps[index];
    const counter = node('p', `Step ${index + 1} of ${steps.length}`, 'step-counter');
    counter.id = 'tutorial-step-counter';
    const heading = node('h4', step.title, 'step-heading');
    heading.tabIndex = -1;
    heading.setAttribute('aria-describedby', counter.id);
    const body = node('div', '', 'stage-content');
    body.append(node('p', formulas[index], 'smoothing-insight'), ...step.content());
    const controls = node('div', '', 'btn-row');
    const back = button('Back', 'btn-uga-outline', () => showStep(index - 1));
    back.disabled = index === 0;
    controls.append(back);
    if (index + 1 < steps.length) {
      controls.append(button('Next', 'btn-uga', () => showStep(index + 1)));
    } else {
      controls.append(button('Try the exercise', 'btn-uga', () => window.SmoothingViews.openMode('exercise', true)));
    }
    host.replaceChildren(counter, heading, body, controls);
    if (moveFocus) heading.focus();
  }

  document.addEventListener('smoothing:reset', () => showStep(0, false));
  showStep(0, false);
})();
