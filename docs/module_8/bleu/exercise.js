/* Exercise: the student calculates each part of BLEU-2 for a fixed example and checks it. */
(() => {
  'use strict';

  const host = document.getElementById('exercise-body');
  const views = window.BleuViews;
  const {element, format} = views;
  const SOURCE = 'Bees and other pollinators carry pollen from flower to flower. About a third of the food crops we eat depend on them, including apples, almonds and coffee. Pesticides and habitat loss are reducing bee populations worldwide.';
  const REFERENCE = 'Bees pollinate a third of our crops.';
  const CANDIDATE = 'Bees and more bees pollinate crops.';
  const data = window.BleuCore.score(CANDIDATE, REFERENCE);
  const {c, r, p1, p2, bp, bleu} = data;

  // Whole numbers, decimals and fractions such as 3/6 are accepted.
  function readAnswer(raw) {
    const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
    const text = raw.trim();
    if (text.includes('/')) {
      const parts = text.split('/').map(part => part.trim());
      if (parts.length !== 2 || !parts.every(part => decimal.test(part)) || Number(parts[1]) === 0) return NaN;
      return Number(parts[0]) / Number(parts[1]);
    }
    return decimal.test(text) ? Number(text) : NaN;
  }

  const bigramList = p2.grams.map(gram => `“${gram}”`).join(', ');
  const stages = [
    {
      title: 'Split both sentences into words',
      instruction: 'Lowercase both sentences, remove the punctuation and split them at the spaces. Then count the words in each one.',
      format: 'Enter whole numbers.',
      tolerance: 0,
      fields: [
        {label: 'Summary length, c', expected: c, hint: 'Count every word in the summary, including repeated ones.'},
        {label: 'Reference length, r', expected: r, hint: 'Count every word in the reference, including short words such as “a” and “of”.'},
      ],
      success: `The summary has c = ${c} words and the reference has r = ${r}.`,
    },
    {
      title: 'Clip the single-word matches and find p1',
      instruction: 'For each different word in the summary, enter how many times it earns credit: the number of times it appears in the summary, but never more than the number of times it appears in the reference. Then add up the credit and divide by c.',
      format: 'Enter whole numbers for the credits. Give p1 as a fraction (such as 2/5) or a decimal to two places.',
      tolerance: 0.005,
      fields: [
        ...p1.rows.map(row => ({
          label: `“${row.gram}”: credit`,
          expected: row.clipped,
          exact: true,
          hint: `“${row.gram}” appears ${row.candidateCount} ${row.candidateCount === 1 ? 'time' : 'times'} in the summary. Check how often it appears in the reference, and credit the smaller number.`,
        })),
        {label: 'p1', expected: p1.value, hint: `Add up the credits and divide by c = ${c}.`},
      ],
      success: `“bees” appears twice in the summary but once in the reference, so it earns 1, not 2. p1 = ${p1.matched}/${p1.total} = ${format(p1.value)}. Without clipping, p1 would have been 4/6.`,
    },
    {
      title: 'Find the word-pair matches and p2',
      instruction: 'List the bigrams (pairs of neighbouring words) in the summary. Count how many of them also appear, in the same order, in the reference. Then divide by the number of bigrams.',
      format: 'Enter whole numbers for the counts. Give p2 as a fraction or a decimal to two places.',
      tolerance: 0.005,
      fields: [
        {label: 'Bigrams in the summary', expected: p2.total, exact: true, hint: 'A summary of c words has c − 1 bigrams.'},
        {label: 'Bigrams that match', expected: p2.matched, exact: true, hint: `Check each pair against the reference: ${bigramList}.`},
        {label: 'p2', expected: p2.value, hint: 'Divide the matching bigrams by the bigrams in the summary.'},
      ],
      success: `Only “bees pollinate” appears in the reference. “pollinate crops” misses because the reference says “our crops”. p2 = ${p2.matched}/${p2.total} = ${format(p2.value)}.`,
    },
    {
      title: 'Apply the brevity penalty and combine',
      instruction: `Is the summary (c = ${c}) longer than the reference (r = ${r})? If so, BP = 1; otherwise BP = e^(1 − r/c). Then calculate BLEU-2 = BP × √(p1 × p2). A calculator is fine.`,
      format: 'Give decimals to three places. Answers within 0.001 are accepted.',
      tolerance: 0.001,
      fields: [
        {label: 'Brevity penalty, BP', expected: bp, hint: `c = ${c} is not longer than r = ${r}, so use e^(1 − ${r}/${c}).`},
        {label: 'BLEU-2', expected: bleu, hint: `Multiply your BP by √(${format(p1.value)} × ${format(p2.value)}).`},
      ],
      success: `BP = ${format(bp)} and BLEU-2 = ${format(bleu)}. The summary is accurate, but it scores low because it repeats a word, drops “our” before “crops” and is one word too short.`,
    },
  ];

  const overview = element('div', undefined, 'practice-overview');
  const pair = element('dl', undefined, 'bleu-pair');
  pair.append(element('dt', 'Source'), element('dd', SOURCE),
    element('dt', 'Reference'), element('dd', REFERENCE),
    element('dt', 'Summary to score'), element('dd', CANDIDATE));
  overview.append(element('p', 'Score this summary against the reference, one part at a time. Check each step before moving on.'), pair);
  const stageHost = element('div');
  host.append(overview, stageHost);

  function showSummary() {
    const heading = element('h4', 'Completed calculation', 'step-heading');
    heading.tabIndex = -1;
    const actions = element('div', undefined, 'btn-row');
    const explore = element('button', 'Explore your own summaries', 'btn-uga');
    explore.type = 'button';
    explore.addEventListener('click', () => views.openMode('exploration', true));
    const again = element('button', 'Try the exercise again', 'btn-uga-outline');
    again.type = 'button';
    again.addEventListener('click', () => showStage(0, true));
    actions.append(explore, again);
    stageHost.replaceChildren(heading, views.breakdown(data), actions);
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
    form.append(element('p', `Step ${index + 1} of ${stages.length}`, 'step-counter'), heading, element('p', stage.instruction));

    const formatHint = element('p', stage.format, 'field-hint');
    formatHint.id = 'exercise-answer-format';
    const fields = element('div', undefined, 'practice-fields');
    const feedback = element('p', '', 'practice-feedback');
    feedback.setAttribute('role', 'status');
    const controls = stage.fields.map((field, i) => {
      const group = element('div', undefined, 'field practice-field');
      const input = element('input');
      input.id = `exercise-${index}-answer-${i}`;
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.spellcheck = false;
      const label = element('label', field.label);
      label.htmlFor = input.id;
      const hint = element('span', '', 'field-hint practice-feedback');
      hint.id = input.id + '-feedback';
      input.setAttribute('aria-describedby', formatHint.id);
      input.addEventListener('input', () => {
        input.removeAttribute('aria-invalid');
        hint.textContent = '';
        feedback.textContent = '';
      });
      group.append(label, input, hint);
      fields.append(group);
      return {input, hint, field};
    });

    const actions = element('div', undefined, 'btn-row');
    const check = element('button', 'Check this step', 'btn-uga');
    check.type = 'submit';
    actions.append(check);
    form.append(formatHint, fields, feedback, actions);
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
      let errors = 0;
      for (const {input, hint, field} of controls) {
        const value = readAnswer(input.value);
        const tolerance = (field.exact ? 0 : stage.tolerance) + 1e-9;
        const correct = Number.isFinite(value) && Math.abs(value - field.expected) <= tolerance;
        input.setAttribute('aria-invalid', String(!correct));
        if (correct) {
          hint.textContent = 'Correct.';
          input.setAttribute('aria-describedby', `${formatHint.id} ${hint.id}`);
        } else {
          hint.textContent = input.value.trim() ? field.hint : 'Enter an answer for this field.';
          input.setAttribute('aria-describedby', `${hint.id} ${formatHint.id}`);
          firstError ??= {input, hint};
          errors++;
        }
      }
      if (errors) {
        const summary = errors === 1 ? 'Check the marked answer and try again.' : `Review the ${errors} marked answers and try again.`;
        // Enter can submit without moving focus. Announce the same help in that case.
        feedback.textContent = document.activeElement === firstError.input
          ? `${firstError.hint.textContent} ${stage.format} ${summary}` : summary;
        firstError.input.focus();
        return;
      }
      passed = true;
      for (const {input} of controls) input.readOnly = true;
      feedback.textContent = 'Correct. ' + stage.success;
      check.textContent = index + 1 < stages.length ? 'Continue to the next step' : 'See the full calculation';
      check.focus();
    });
  }

  document.addEventListener('bleu:reset', () => showStage(0));
  showStage(0);
})();
