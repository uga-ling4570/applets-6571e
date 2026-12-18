/* Mode switching, the Exploration sandbox, the quick checks and the reset button. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {score} = window.BleuCore;
  const views = window.BleuViews;
  const {element, format} = views;
  const modeButtons = Array.from(document.querySelectorAll('.mode-switch [data-mode]'));
  const MAX_SUMMARIES = 8;
  const PRESET_REFERENCE = 'Climate change threatens coral reefs.';
  const PRESET_SUMMARIES = [
    'Climate change threatens coral reefs.',
    'Global warming endangers coral reefs.',
    'Reefs coral threatens change climate.',
    'Coral reefs.',
    'Reefs reefs reefs reefs.',
  ].join('\n');

  function openMode(mode, focus = false) {
    for (const button of modeButtons) {
      const selected = button.dataset.mode === mode;
      button.setAttribute('aria-pressed', String(selected));
      $(button.getAttribute('aria-controls')).hidden = !selected;
    }
    if (focus) $(mode + '-title').focus();
  }
  views.openMode = openMode;
  for (const button of modeButtons) button.addEventListener('click', () => openMode(button.dataset.mode));
  for (const link of document.querySelectorAll('[data-open-mode]')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openMode(link.dataset.openMode, true);
    });
  }
  const linkedMode = modeButtons.find(button => location.hash === '#' + button.dataset.mode + '-title');
  if (linkedMode) openMode(linkedMode.dataset.mode, true);

  /* Exploration */
  let scored = [];

  function rankingTable() {
    const table = element('table', undefined, 'bleu-table bleu-ranking');
    table.createCaption().textContent = 'Summaries ranked by BLEU-2, highest first';
    const head = table.createTHead().insertRow();
    for (const label of ['Rank', 'Summary', 'p1', 'p2', 'BP', 'BLEU-2']) {
      const cell = element('th', label);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    const order = scored.map((entry, index) => ({...entry, index})).sort((a, b) => b.result.bleu - a.result.bleu);
    let rank = 0;
    order.forEach((entry, position) => {
      if (position === 0 || Math.abs(entry.result.bleu - order[position - 1].result.bleu) > 1e-12) rank = position + 1;
      const row = body.insertRow();
      const th = element('th', entry.text);
      th.scope = 'row';
      const {p1, p2, bp, bleu} = entry.result;
      row.append(element('td', String(rank)), th, element('td', format(p1.value)), element('td', format(p2.value)),
        element('td', format(bp)), element('td', format(bleu)));
    });
    const scroll = element('div', undefined, 'bleu-table-scroll');
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Ranking table. Scroll sideways if columns are hidden.');
    scroll.tabIndex = 0;
    scroll.append(table);
    return scroll;
  }

  function showWorking() {
    const entry = scored[Number($('explore-pick').value)];
    if (entry) $('explore-working').replaceChildren(views.breakdown(entry.result));
  }

  function updateExploration(announce = false) {
    const reference = $('explore-reference').value;
    const lines = $('explore-candidates').value.split('\n').map(line => line.trim()).filter(Boolean);
    const errors = [];
    if (!window.BleuCore.tokenize(reference).length) errors.push('Enter a reference with at least one word.');
    const usable = lines.slice(0, MAX_SUMMARIES).filter(line => window.BleuCore.tokenize(line).length);
    if (!usable.length) errors.push('Enter at least one summary, one per line.');
    $('explore-reference').setAttribute('aria-invalid', String(!window.BleuCore.tokenize(reference).length));
    const message = errors.join(' ');
    if ($('explore-error').textContent !== message) $('explore-error').textContent = message;
    $('explore-results').hidden = Boolean(message);
    if (message) { $('explore-status').textContent = ''; return; }

    const previous = $('explore-pick').value;
    scored = usable.map(text => ({text, result: score(text, reference)}));
    $('explore-ranking').replaceChildren(rankingTable());
    $('explore-pick').replaceChildren(...scored.map((entry, i) => {
      const option = element('option', `${i + 1}. ${entry.text}`);
      option.value = String(i);
      return option;
    }));
    $('explore-pick').value = previous !== '' && Number(previous) < scored.length ? previous : '0';
    showWorking();
    const extra = lines.length > MAX_SUMMARIES ? ` Only the first ${MAX_SUMMARIES} lines are scored.` : '';
    $('explore-limit').textContent = extra.trim();
    if (announce) $('explore-status').textContent = `Scored ${scored.length} ${scored.length === 1 ? 'summary' : 'summaries'}.${extra}`;
  }

  function loadPreset(announce) {
    $('explore-reference').value = PRESET_REFERENCE;
    $('explore-candidates').value = PRESET_SUMMARIES;
    updateExploration(announce);
  }

  for (const input of [$('explore-reference'), $('explore-candidates')]) {
    input.addEventListener('input', () => updateExploration());
    input.addEventListener('change', () => updateExploration(true));
  }
  $('explore-pick').addEventListener('change', showWorking);
  $('explore-preset').addEventListener('click', () => loadPreset(true));
  $('explore-clear').addEventListener('click', () => {
    $('explore-reference').value = '';
    $('explore-candidates').value = '';
    updateExploration();
    $('explore-reference').focus();
  });

  /* Quick checks */
  const explanations = {
    1: '“reefs” appears 4 times in the summary but only once in the reference, so clipping credits it once: p1 = 1/4 = 0.25. Clipping stops a summary from scoring well by repeating a correct word.',
    2: 'Every word matches, so p1 = 1, and the summary is as long as the reference, so BP = 1. But no neighbouring pair appears in the reference in the same order, so p2 = 0, and √(1 × 0) = 0.',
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
    resetQuestion(1);
    resetQuestion(2);
    loadPreset(false);
    $('explore-status').textContent = '';
    document.dispatchEvent(new Event('bleu:reset'));
    openMode('tutorial', true);
    $('reset-status').textContent = 'Activity reset. The tutorial is back at Step 1 and the exercise at its first step.';
  });
  loadPreset(false);
})();
