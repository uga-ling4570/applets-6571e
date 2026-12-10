(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {vocabulary, presets, distribution} = window.SmoothingCore;
  const views = window.SmoothingViews;
  const countInputs = vocabulary.map(word => $('count-' + word));
  const modeButtons = Array.from(document.querySelectorAll('.mode-switch [data-mode]'));
  const presetButtons = Array.from(document.querySelectorAll('[data-alpha]'));
  const number = value => Number(value.toFixed(4)).toString();
  const percentage = value => (value * 100).toFixed(2) + '%';
  let current;

  function openMode(mode, focus = false) {
    for (const button of modeButtons) {
      const selected = button.dataset.mode === mode;
      button.setAttribute('aria-pressed', String(selected));
      $(button.getAttribute('aria-controls')).hidden = !selected;
    }
    if (focus) $(mode + '-title').focus();
  }
  views.openMode = openMode;
  for (const button of modeButtons) {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  }
  for (const link of document.querySelectorAll('[data-open-mode]')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openMode(link.dataset.openMode, true);
    });
  }
  const linkedMode = modeButtons.find(button => location.hash === '#' + button.dataset.mode + '-title');
  if (linkedMode) openMode(linkedMode.dataset.mode, true);

  function traceWord() {
    const row = current.rows.find(candidate => candidate.word === $('word-selection').value);
    const smoothed = row.smoothed === null
      ? 'The new total is also zero, so the smoothed probability is undefined.'
      : `Smoothed: ${number(row.pseudoCount)} / ${number(current.denominator)} = ${percentage(row.smoothed)} (rounded).`;
    const mle = row.mle === null
      ? 'With no observations, the original probability is undefined.'
      : `Original: ${row.count} / ${current.total} = ${percentage(row.mle)} (rounded).`;
    $('worked-formula').textContent = `For ${row.word} after study — ${mle} ${smoothed}`;
    $('worked-reconstituted').textContent = row.smoothed === null
      ? 'A reconstituted count needs a defined smoothed probability. Try positive α or add an observed count.'
      : `For ${row.word}, multiply its new probability by the original total of ${current.total}: ${current.total} × (${number(row.pseudoCount)} / ${number(current.denominator)}) ≈ ${number(row.reconstitutedCount)}. Across all four words, the effective counts sum to ${current.total}.`;
  }

  function renderResults() {
    const inflated = current.rows.map(row => {
      const item = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = row.word;
      item.append(label, ` ${row.count} + ${number(current.alpha)} = ${number(row.pseudoCount)}`);
      return item;
    });
    $('inflated-rows').replaceChildren(...inflated);
    $('denominator').textContent = `New total = N + αV = ${current.total} + ${number(current.alpha)} × ${current.vocabularySize} = ${number(current.denominator)}.`;
    traceWord();
    $('probability-charts').replaceChildren(views.comparison(current));
    $('explore-summary').replaceChildren(views.summary(current, 'Counts and probabilities after study'));
  }

  function updateExploration(announce = false) {
    const alpha = $('alpha').valueAsNumber;
    const validAlpha = Number.isFinite(alpha) && alpha >= 0 && alpha <= 10 && Math.abs(alpha * 10 - Math.round(alpha * 10)) < 1e-9;
    $('alpha').setAttribute('aria-invalid', String(!validAlpha));
    const counts = countInputs.map(input => input.valueAsNumber);
    const invalidWords = [];
    countInputs.forEach((input, i) => {
      const valid = Number.isSafeInteger(counts[i]) && counts[i] >= 0;
      input.setAttribute('aria-invalid', String(!valid));
      if (!valid) invalidWords.push(vocabulary[i]);
    });
    const errors = [];
    if (!validAlpha) errors.push('Enter an α from 0 to 10 in steps of 0.1.');
    if (invalidWords.length) errors.push(`Enter a whole number of zero or more for ${invalidWords.join(', ')}.`);
    else if (!Number.isSafeInteger(counts.reduce((sum, count) => sum + count, 0))) errors.push('The total is too large to represent exactly. Try smaller counts.');
    if (validAlpha) $('alpha-slider').value = alpha;
    for (const button of presetButtons) button.setAttribute('aria-pressed', String(validAlpha && Number(button.dataset.alpha) === alpha));
    const message = errors.join(' ');
    if ($('error').textContent !== message) $('error').textContent = message;
    $('explore-results').hidden = Boolean(message);
    if (message) {
      $('parameter-status').textContent = '';
      return;
    }
    current = distribution(vocabulary, counts, alpha);
    renderResults();
    if (announce) $('parameter-status').textContent = `Updated for α = ${number(alpha)} and ${current.total} observed tokens.`;
  }

  function useAlpha(value, announce) {
    $('alpha').value = value;
    updateExploration(announce);
  }

  for (const input of [$('alpha'), ...countInputs]) {
    input.addEventListener('input', () => updateExploration());
    input.addEventListener('change', () => updateExploration(true));
  }
  $('alpha-slider').addEventListener('input', () => useAlpha($('alpha-slider').value, false));
  $('alpha-slider').addEventListener('change', () => useAlpha($('alpha-slider').value, true));
  for (const button of presetButtons) button.addEventListener('click', () => useAlpha(button.dataset.alpha, true));
  $('word-selection').addEventListener('change', traceWord);

  const explanations = {
    1: 'Each of V candidate counts receives α, so the sum of the new counts is N + αV. For example, when α = 1, adding one to each candidate adds 4 pseudo-counts in total, changing the denominator from 10 to 14.',
    2: 'When α dominates the observed counts, each probability approaches α / (αV) = 1/V. With four candidates that is 25% each. A finite α moves the distribution toward uniformity; it does not make these unequal counts exactly equal.'
  };

  function resetQuestion(id, focus = false) {
    const form = $(`quiz-${id}`);
    form.reset();
    form.querySelectorAll('input').forEach(input => { input.disabled = false; });
    $(`quiz-${id}-group`).setAttribute('aria-invalid', 'false');
    $(`quiz-${id}-check`).hidden = false;
    $(`quiz-${id}-retry`).hidden = true;
    $(`quiz-${id}-feedback`).textContent = '';
    if (focus) form.querySelector('input').focus();
  }

  for (const id of [1, 2]) {
    const form = $(`quiz-${id}`);
    const group = $(`quiz-${id}-group`);
    form.addEventListener('change', () => {
      if (group.getAttribute('aria-invalid') === 'true') {
        group.setAttribute('aria-invalid', 'false');
        $(`quiz-${id}-feedback`).textContent = '';
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const selected = form.querySelector('input:checked');
      const feedback = $(`quiz-${id}-feedback`);
      if (!selected) {
        group.setAttribute('aria-invalid', 'true');
        feedback.textContent = 'Choose an answer before checking.';
        form.querySelector('input').focus();
        return;
      }
      group.setAttribute('aria-invalid', 'false');
      feedback.textContent = `${selected.value === 'correct' ? 'Correct.' : 'Not quite.'} ${explanations[id]}`;
      form.querySelectorAll('input').forEach(input => { input.disabled = true; });
      $(`quiz-${id}-check`).hidden = true;
      $(`quiz-${id}-retry`).hidden = false;
      $(`quiz-${id}-retry`).focus();
    });
    $(`quiz-${id}-retry`).addEventListener('click', () => resetQuestion(id, true));
  }

  $('reset').addEventListener('click', () => {
    countInputs.forEach((input, i) => { input.value = presets[0].counts[i]; });
    $('word-selection').selectedIndex = 0;
    $('edit-counts').open = false;
    $('course-example').open = false;
    resetQuestion(1);
    resetQuestion(2);
    useAlpha('0', false);
    $('parameter-status').textContent = '';
    document.dispatchEvent(new Event('smoothing:reset'));
    openMode('tutorial', true);
    $('reset-status').textContent = 'Activity reset. The tutorial is back at the first step.';
  });
  updateExploration();
})();
