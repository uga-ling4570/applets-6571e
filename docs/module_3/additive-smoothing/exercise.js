(() => {
  'use strict';

  const host = document.getElementById('exercise-body');
  const data = window.SmoothingCore.distribution(['water', 'tea', 'juice'], [5, 1, 0], 0.5);
  const { rows, total, vocabularySize, denominator, alpha } = data;

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function percent(value) {
    return Number((100 * value).toFixed(2)) + '%';
  }

  // A bare decimal in a percentage field is a percentage. An unmarked
  // fraction represents a probability, as in a textbook calculation.
  function readAnswer(raw, isPercentage) {
    const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
    const text = raw.trim();
    if (text.includes('/')) {
      const parts = text.split('/').map(part => part.trim());
      if (parts.length !== 2 || !parts.every(part => decimal.test(part))) return NaN;
      const ratio = Number(parts[0]) / Number(parts[1]);
      return isPercentage ? 100 * ratio : ratio;
    }
    const digits = isPercentage ? text.replace(/%$/, '').trimEnd() : text;
    return decimal.test(digits) ? Number(digits) : NaN;
  }

  const rawCounts = rows.map(row => row.word + ' ' + row.count).join(', ');
  const inflated = rows.map(row => row.word + ' ' + row.pseudoCount).join(', ');
  const probabilities = rows.map(row => row.word + ' ' + row.pseudoCount + '/' + denominator).join(', ');
  const formulas = [
    'For h = drink, c(h,w) is the observed count of w after h. Use c(h,w) + α, then N + αV.',
    'Original P₀(w | h) = c(h,w) / N. Smoothed Pα(w | h) = (c(h,w) + α) / (N + αV). Multiply by 100 for percentages.',
    'Reconstituted count = N × Pα(w | h). Use N = 6, the original number of observations.'
  ];
  const stages = [
    {
      title: 'Add a pseudo-count to every word',
      instruction: 'Add α even when the observed count is zero. The denominator is the sum of all three adjusted counts.',
      format: 'Enter counts as numbers. You may use decimals or fractions.',
      fields: [
        ...rows.map(row => ({
          label: row.word + ', count + α',
          expected: row.pseudoCount,
          hint: 'Start with ' + row.count + ' and add ' + alpha + '.',
        })),
        {
          label: 'New denominator',
          expected: denominator,
          hint: 'Check that you added α once for each of the three words. Then add the three adjusted counts.',
        },
      ],
      success: 'Each of the three candidates received 0.5, so the context total rose from 6 to 7.5.',
      next: 'Continue to percentages',
    },
    {
      title: 'Compare the percentages',
      instruction: 'Work on one word at a time. Divide its original count by ' + total + ' and its adjusted count by ' + denominator + '.',
      evidence: 'Adjusted counts: ' + inflated + '.',
      format: 'For a probability of 0.25, enter 25, 25% or 1/4. Round percentages to two decimal places. Answers within 0.005 percentage points are accepted.',
      fields: rows.flatMap(row => [
        {
          label: row.word + ', original (%)',
          expected: row.mle * 100,
          hint: 'Divide the observed count of ' + row.word + ' by ' + total + ', then multiply by 100 for a percentage.',
        },
        {
          label: row.word + ', smoothed (%)',
          expected: row.smoothed * 100,
          hint: 'Divide the adjusted count of ' + row.word + ' by ' + denominator + ', then multiply by 100 for a percentage.',
        },
      ]),
      isPercentage: true,
      success: 'Water fell from ' + percent(rows[0].mle) + ' to ' + percent(rows[0].smoothed) +
        '. Juice was unseen after drink and now receives ' + percent(rows[2].smoothed) + '.',
      next: 'Continue to reconstituted counts',
    },
    {
      title: 'Reconstitute the counts',
      instruction: 'How many times would you expect each word in ' + total + ' predictions? Use the fractions below to avoid rounding too early.',
      evidence: 'Smoothed probabilities: ' + probabilities + '.',
      format: 'Enter counts to two decimal places, or use exact fractions. Answers within 0.005 tokens are accepted.',
      fields: rows.map(row => ({
        label: row.word + ', reconstituted count',
        expected: row.reconstitutedCount,
        hint: 'Use ' + total + ' × (' + row.pseudoCount + '/' + denominator + '). The result is a count on the original scale.',
      })),
      success: 'The reconstituted counts add up to the original six occurrences of drink.',
      next: 'See the full calculation',
    },
  ];

  const intro = element('p',
    'Predict the word after drink. Observed counts: ' + rawCounts + '. ' +
    'You saw “drink” ' + total + ' times (N = ' + total + '). There are ' +
    vocabularySize + ' possible next words (V = ' + vocabularySize + '). Use α = ' + alpha + ' throughout.',
    'practice-overview');
  const stageHost = element('div');
  host.append(intro, stageHost);

  function showSummary() {
    const heading = element('h4', 'Completed calculation', 'step-heading');
    heading.tabIndex = -1;
    const restart = element('button', 'Try the exercise again', 'btn-uga-outline');
    restart.type = 'button';
    restart.addEventListener('click', () => showStage(0, true));
    const actions = element('div', undefined, 'btn-row');
    const explore = element('button', 'Explore the model', 'btn-uga');
    explore.type = 'button';
    explore.addEventListener('click', () => window.SmoothingViews.openMode('exploration', true));
    actions.append(explore, restart);
    stageHost.replaceChildren(heading,
      window.SmoothingViews.summary(data, 'Counts and probabilities after drink (α = 0.5)'),
      actions);
    heading.focus();
  }

  function showStage(index, focus = false) {
    const stage = stages[index];
    const form = element('form');
    form.noValidate = true;
    const heading = element('h4', stage.title, 'step-heading');
    heading.id = 'exercise-step-title';
    heading.tabIndex = -1;
    form.setAttribute('aria-labelledby', heading.id);
    form.append(element('p', 'Step ' + (index + 1) + ' of ' + stages.length, 'step-counter'),
      heading, element('p', formulas[index] + ' ' + stage.instruction));
    if (stage.evidence) form.append(element('p', stage.evidence, 'practice-overview'));

    const format = element('p', stage.format, 'field-hint');
    format.id = 'exercise-answer-format';
    const fields = element('div', undefined, stage.isPercentage ? 'practice-fields probability-pairs' : 'practice-fields');
    const controls = stage.fields.map((field, i) => {
      const group = element('div', undefined, 'field practice-field');
      const input = element('input');
      input.id = 'exercise-' + index + '-answer-' + i;
      input.type = 'text';
      input.required = true;
      input.autocomplete = 'off';
      input.spellcheck = false;
      const label = element('label', field.label);
      label.htmlFor = input.id;
      const hint = element('span', '', 'field-hint practice-feedback');
      hint.id = input.id + '-feedback';
      input.setAttribute('aria-describedby', format.id);
      input.addEventListener('input', () => {
        input.removeAttribute('aria-invalid');
        hint.textContent = '';
        feedback.textContent = '';
      });
      group.append(label, input, hint);
      fields.append(group);
      return { input, hint, field };
    });

    const feedback = element('p', '', 'practice-feedback');
    feedback.setAttribute('role', 'status');
    const actions = element('div', undefined, 'btn-row');
    const check = element('button', 'Check this step', 'btn-uga');
    check.type = 'submit';
    actions.append(check);
    form.append(format, fields, feedback, actions);
    stageHost.replaceChildren(form);
    if (focus) heading.focus();

    let passed = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (passed) {
        if (index + 1 < stages.length) showStage(index + 1, true);
        else showSummary();
        return;
      }
      let firstError;
      let errorCount = 0;
      for (const { input, hint, field } of controls) {
        const value = readAnswer(input.value, stage.isPercentage);
        const tolerance = index === 0 ? 1e-10 : 0.005 + 1e-10;
        const correct = Number.isFinite(value) && Math.abs(value - field.expected) <= tolerance;
        input.setAttribute('aria-invalid', String(!correct));
        if (correct) {
          hint.textContent = 'Correct.';
          input.setAttribute('aria-describedby', format.id + ' ' + hint.id);
        } else {
          const enteredProbability = stage.isPercentage && field.expected > 0 && value > 0 && value < 1 &&
            !/[/%]/.test(input.value) && Math.abs(value - field.expected / 100) <= 0.005;
          hint.textContent = !input.value.trim() ? 'Enter an answer for this field.' :
            enteredProbability ? 'That looks like a probability. Multiply it by 100 to get a percentage, or enter an exact fraction.' :
            field.hint;
          input.setAttribute('aria-describedby', hint.id + ' ' + format.id);
          firstError ??= { input, hint };
          errorCount++;
        }
      }
      if (errorCount) {
        const summary = errorCount === 1 ? 'Check the marked answer and try again.'
          : 'Review the ' + errorCount + ' marked answers and try again.';
        // Enter can submit without moving focus. Announce the same ordered help in that case.
        feedback.textContent = document.activeElement === firstError.input
          ? firstError.hint.textContent + ' ' + stage.format + ' ' + summary
          : summary;
        firstError.input.focus();
        return;
      }
      passed = true;
      for (const { input } of controls) input.readOnly = true;
      feedback.textContent = 'Correct. ' + stage.success;
      if (stage.isPercentage) form.insertBefore(window.SmoothingViews.comparison(data), actions);
      check.textContent = stage.next;
      check.focus();
    });
  }

  document.addEventListener('smoothing:reset', () => showStage(0));
  showStage(0);
})();
