/* All markup below is generated from the two fixed examples and validated
   numbers. Student-entered text stays in form controls. */
(function () {
  'use strict';
  const {solve, example, tied, validEdit} = window.Viterbi;
  const el = id => document.getElementById(id);
  const modes = ['tutorial', 'exercise', 'exploration'];
  const steps = [
    ['Read one arc', () => `Start at gap 0 with total 0. Crossing a takes you to gap 1. Read row Start, column a. Add that cost to the starting total to get ${cost(edgeById(0))}.`],
    ['Keep two ways to reach gap 2', () => `The jump over ab costs ${fmt(edgeById(1).local)}. Going through a then b costs ${cost(edgeById(2))}. Save both totals because c can cost different amounts after ab and b.`],
    ['Compare the complete paths', () => `Look down column c. After ab, the total is ${cost(edgeById(3))}. After b, it is ${cost(edgeById(4))}. Both end at (3, c), so keep the lower total and remember its previous state.`],
    ['Read the winning path backwards', () => 'Begin at (3, c). Follow each saved predecessor back to Start. Write down the word at each step, then reverse the list to read the split from left to right.']
  ];
  let mode, step, practice, experiment, model, answer, active;
  const fmt = n => Number.isFinite(n) ? String(Number(n.toFixed(4))) : '∞';
  const pair = e => e.from.word + ' → ' + e.to.word;
  const state = s => '(' + s.gap + ', ' + s.word + ')';
  const cost = e => fmt(e.from.cost) + ' + ' + fmt(e.local) + ' = ' + fmt(e.total);
  const edgeById = id => answer.edges.find(e => e.index === Number(id));
  const isExercise = () => mode === 'exercise';
  const finished = () => mode === 'exploration' || (isExercise() ? practice.phase === 'done' : step === 4);
  const currentGap = () => isExercise() ? practice.gap : Math.min(step, 3);
  const incoming = () => answer.edges.filter(e => e.to.gap === currentGap());
  const earlier = () => answer.layers.slice(0, currentGap()).flatMap(layer => [...layer.values()]);
  const btn = (id, text, style = 'btn-uga') => '<button type="button" class="' + style + '" id="' + id + '">' + text + '</button>';
  const hints = () => el('vt-hints').checked;
  function clearFeedback() {
    el('vt-status').textContent = '';
    el('vt-error').textContent = '';
    el('reset-status').textContent = '';
  }
  function warn(message, field) {
    el('vt-error').textContent = message;
    field?.focus();
  }
  function resetPractice() {
    practice = {gap: 1, phase: 'draw', drawn: new Set(), cursor: 0, previous: null, local: null, entry: ''};
  }
  function resetExperiment() {
    experiment = {input: example(), index: 4, disabled: new Set()};
  }

  // The two teaching strings share the same topology. Parallel arcs ending
  // at the last gap represent different preceding words, not duplicate paths.
  const x = gap => 8 + gap * 28;
  function canSee(e) {
    if (!isExercise() || finished() || e.to.gap < practice.gap) return true;
    if (e.to.gap > practice.gap) return false;
    return practice.phase !== 'draw' || practice.drawn.has(e.from.word);
  }
  function drawGraph() {
    const visible = answer.edges.filter(canSee);
    const path = [], badges = [];
    visible.forEach(e => {
      const i = e.from.gap, j = e.to.gap;
      const top = e.index === 1 || e.index === 3;
      const mid = top ? 30 : 99;
      const left = x(i), right = x(j);
      const tagged = finished() && answer.trace.includes(e);
      const cls = tagged ? 'on-path' : Number.isFinite(e.total) ? '' : 'blocked';
      // Give outer curves vertical tangents so they clear the inner labels
      // even on a phone. Each arrow sits on the descending side of its arc.
      const bend = (4 * mid - 164) / 3;
      const d = 'M' + left + ' 164 C' + left + ' ' + bend + ' ' + right + ' ' + bend + ' ' + right + ' 164';
      const t = top ? 0.76 : 0.875;
      const arrowX = left + (right - left) * t * t * (3 - 2 * t);
      const arrowY = 164 - 4 * (164 - mid) * t * (1 - t);
      badges.push('<span class="vt-arrow ' + cls + '" aria-hidden="true" data-arrow="' + e.index + '" style="left:' +
        arrowX + '%;top:' + arrowY + 'px;--tilt:' + (top && j - i > 1 ? -28 : -15) + 'deg"></span>');
      path.push('<g class="vt-route ' + cls + '" data-route="' + e.index + '">' +
        '<path d="' + d + '" class="vt-stroke"/><path class="vt-hit" d="' + d + '"/></g>');
      const label = e.to.word + (isExercise() && !finished() ? '' : ' (' + fmt(e.local) + ')');
      const picking = isExercise() && practice.phase === 'add';
      const pressed = picking ? ' aria-pressed="' + (practice.local === e.index) + '"' : '';
      badges.push('<button type="button"' + pressed + ' class="vt-token ' + cls + '" data-arc="' + e.index +
        '" style="left:' + (left + right) / 2 + '%;top:' + mid + 'px" aria-label="' + (picking ? 'Select local cost for ' : '') + label +
        ', after ' + e.from.word + ', gap ' + i + ' to ' + j + (tagged ? ', on the best path' : '') +
        '">' + label + (j === 3 ? '<small>after ' + e.from.word + '</small>' : '') + '</button>');
    });
    const axis = Array.from(model.text, (letter, i) =>
      '<span class="vt-letter" data-letter="' + i + '" style="left:' + (x(i) + 14) + '%">' + letter + '</span>').join('');
    const nodes = [0,1,2,3].map(gap =>
      '<span class="vt-gap' + (gap === currentGap() && !finished() ? ' target' : '') + '" style="left:' + x(gap) + '%">' +
      gap + (gap === 0 ? '<small>Start</small>' : gap === 3 ? '<small>End</small>' : '') + '</span>').join('');
    el('vt-graph').innerHTML = '<div class="vt-lattice" role="group" aria-label="Arcs across ' + model.text + '">' +
      '<svg aria-hidden="true" viewBox="0 0 100 164" preserveAspectRatio="none">' + path.join('') + '</svg>' +
      '<div class="vt-line" aria-hidden="true"></div>' + axis + nodes + badges.join('') + '</div>';
    el('vt-lexicon').textContent = 'Split ' + model.text + ' using ' + [...new Set(model.pairs.map(r => r[1]))].join(', ') + '.';
    el('vt-key').textContent = isExercise() && !finished()
      ? 'Each arc crosses one word. Two arcs may cross the same letters if the previous words differ.'
      : 'Parentheses show the cost of this arc alone.' +
        (finished() && answer.trace.length ? ' Thick lines mark the best path.' : '') +
        (answer.edges.some(e => !Number.isFinite(e.total)) ? ' Dashed arcs are unreachable.' : '');
  }

  function drawTable() {
    const rows = [...new Set(model.pairs.map(row => row[0]))];
    const cols = [...new Set(model.pairs.map(row => row[1]))];
    const picking = isExercise() && practice.phase === 'add';
    const table = rows.map(u => '<tr><th scope="row" data-prev="' + u + '">' + u + '</th>' +
      cols.map(v => {
        const e = answer.edges.find(item => item.from.word === u && item.to.word === v);
        if (!e) return '<td aria-label="Unavailable">—</td>';
        const value = fmt(e.local);
        const pressed = picking ? ' aria-pressed="' + (practice.local === e.index) + '"' : '';
        const description = picking ? 'Select local cost' : mode === 'exploration' ? 'Edit cost' : 'Inspect cost';
        const label = description + ' ' + value + ', previous ' + u + ', next ' + v;
        const cell = canSee(e) || picking ?
          '<button class="vt-cost" type="button" data-cell="' + e.index + '"' + pressed + ' aria-label="' + label + '">' + value + '</button>' : value;
        return '<td data-coordinate="' + e.index + '">' + cell + '</td>';
      }).join('') + '</tr>').join('');
    el('vt-table').innerHTML = '<table class="vt-grid"><caption>Previous word ↓ &nbsp; Next word →</caption>' +
      '<thead><tr><th scope="col">From</th>' + cols.map(v => '<th scope="col" data-next="' + v + '">' + v + '</th>').join('') +
      '</tr></thead><tbody>' + table + '</tbody></table>';
  }

  function inspect(index) {
    const e = edgeById(index);
    const workspace = el('workspace');
    workspace.querySelectorAll('.vt-match').forEach(n => n.classList.remove('vt-match'));
    const box = el('vt-selected');
    if (!e || !canSee(e)) {
      box.textContent = 'Select an earlier state below to draw its arc to gap ' + currentGap() + '.';
      return;
    }
    const i = e.from.gap, j = e.to.gap;
    const linked = hints();
    if (linked) {
      const selectors = ['[data-route="' + index + '"]','[data-arc="' + index + '"]','[data-arrow="' + index + '"]',
        '[data-prev="' + e.from.word + '"]','[data-next="' + e.to.word + '"]',
        '[data-coordinate="' + index + '"]','[data-state="' + e.from.word + '"]',
        '[data-sum="' + index + '"]'];
      for (let pos = i; pos < j; pos++) selectors.push('[data-letter="' + pos + '"]');
      workspace.querySelectorAll(selectors.join(',')).forEach(n => n.classList.add('vt-match'));
    }
    const prompt = '<strong>' + pair(e) + '</strong> &nbsp; Gap ' + i + ' → ' + j +
      ' covers <strong>' + model.text.slice(i, j) + '</strong>. ';
    const withheld = isExercise() && !finished() && j === currentGap() && practice.phase !== 'review';
    let formula = 'D' + state(e.from) + ' + C(' + e.from.word + ', ' + e.to.word + ')';
    if (!linked && mode !== 'exploration') formula = 'Add the saved total to the cost of this arc.';
    else if (withheld) formula += ' = ?';
    else if (mode === 'tutorial' && e.to.gap > currentGap()) formula += ' = ' + fmt(e.from.cost) + ' + ' + fmt(e.local) + ' = ?';
    else if (!Number.isFinite(e.local)) formula += ' = ∞. This transition is blocked.';
    else if (!Number.isFinite(e.from.cost)) formula += ' = ∞. The previous state is unreachable.';
    else formula += ' = ' + cost(e);
    box.innerHTML = prompt + '<br>' + formula;
  }

  function showHistory() {
    const reveal = !isExercise() || ['review', 'done'].includes(practice.phase);
    const stop = finished() ? 3 : currentGap() - (reveal ? 0 : 1);
    const rows = answer.edges.filter(e => e.to.gap <= stop);
    el('vt-history').innerHTML = !rows.length ? '' :
      '<h4>Candidate sums</h4><p class="field-hint">Read (gap, last word) on each side of the arrow. The first number in the sum is the saved total D for the previous state. The second is the table entry C for this arc.</p>' +
      '<ul class="vt-list">' + rows.map(e => {
        const selected = e.to.best === e;
        const decision = !Number.isFinite(e.total) ? 'Unreachable' : selected ? 'Saved' :
          tied(e.total, e.to.cost) ? 'Tied' : 'Higher cost';
        return '<li data-sum="' + e.index + '"><span>' + state(e.from) + ' → ' + state(e.to) + '</span>' +
          '<span>' + cost(e) + '</span><strong>' + decision + '</strong></li>';
      }).join('') + '</ul>';
  }

  function showResult() {
    const target = el('vt-result');
    if (!finished()) {
      target.innerHTML = '';
      return;
    }
    if (!answer.trace.length) {
      target.innerHTML = '<p class="vt-verdict"><strong>No feasible path.</strong> Every complete path contains a blocked transition. Unblock a cost or restore the example.</p>';
      return;
    }
    const last = answer.trace[0];
    const other = last.to.candidates.find(edge => edge !== last);
    const compare = tied(last.total, other.total)
      ? 'Both paths tie. We keep the first predecessor checked. Here that gives the longer first word.'
      : Number.isFinite(other.total)
        ? 'After ' + other.from.word + ', the same final word costs ' + fmt(other.local) + '. That path totals ' +
          fmt(other.total) + ', so we can drop it. Both now end in ' + state(last.to) + '.'
        : 'The other path contains a blocked transition.';
    target.innerHTML = '<div class="vt-verdict"><h4>Best split</h4><p class="vt-outcome">' + answer.tokens.join(' ') +
      ' <span>Total cost ' + fmt(answer.total) + '</span></p>' +
      '<p><strong>Backtrack</strong> &nbsp; ' + [state(last.to), ...answer.trace.map(e => state(e.from))].join(' → ') +
      '</p><p>Reading backwards gives ' + answer.trace.map(e => e.to.word).join(', then ') +
      '. Reverse the words to get <strong>' + answer.tokens.join(' ') + '</strong>. Its cost is ' +
      answer.trace.slice().reverse().map(e => fmt(e.local)).join(' + ') + ' = ' + fmt(answer.total) + '.</p>' +
      '<p>' + compare + '</p></div>';
  }

  function practiceUI() {
    const p = practice;
    const current = incoming()[p.cursor];
    const choose = p.phase === 'draw';
    const sources = () => '<div class="btn-row">' + earlier().map(s => {
      const checked = choose ? p.drawn.has(s.word) : p.previous === s.word;
      return '<button type="button" class="btn-uga-outline vt-source" data-state="' + s.word +
        '" aria-pressed="' + checked + '">Gap ' + s.gap + ' / ' + s.word +
        (choose ? ' → ' + p.gap : ' = ' + fmt(s.cost)) + '</button>';
    }).join('') + '</div>';
    let title, task, content;
    if (choose) {
      title = 'Draw arcs to gap ' + p.gap;
      task = 'Which earlier gaps let you cross one word to gap ' + p.gap +
        '? Check the letters and the cost table. Select every possible starting state below. Select it again to remove an arc.';
      content = '<h4>Choose the starting states</h4>' + sources() +
        '<p id="vt-drawn" role="status"></p>' + btn('check-arcs', 'Check arcs');
    } else if (p.phase === 'add') {
      title = 'Score ' + pair(current);
      task = 'Find the previous total D for ' + state(current.from) + ' below. Select cost C in row ' +
        current.from.word + ', column ' + current.to.word + ' or choose its arc. Add the two numbers and check your sum.';
      content = '<h4>Previous totals</h4>' + sources() +
        '<form id="sum-form" novalidate><p id="vt-equation" role="status"></p><div class="field">' +
        '<label for="vt-sum">Your sum for ' + pair(current) + '</label>' +
        '<input type="number" id="vt-sum" inputmode="decimal" min="0" step="any" aria-describedby="vt-error" required>' +
        '</div><button type="submit" class="btn-uga">Check sum</button></form>';
    } else if (p.phase === 'minimum') {
      title = 'Choose the lower total';
      task = 'Both paths now end at the same gap with the same word. Which previous state (predecessor) gives the smaller total?';
      content = '<div class="btn-row">' + incoming().map(e =>
        btn('keep-' + e.index, 'Keep ' + pair(e) + ' at ' + fmt(e.total), 'btn-uga-outline')).join('') + '</div>';
    } else if (p.phase === 'review') {
      title = 'Gap ' + p.gap + ' complete';
      task = p.gap === 1 ? 'You now have the total for s. Start is still available for longer jumps.' :
        'Keep both states. They have different last words, so the next arc may have different costs.';
      content = btn('next-gap', 'Go to gap ' + (p.gap + 1));
    } else {
      title = 'Trace your split';
      task = 'Check the saved totals below. Which predecessor would win if the last two local costs changed?';
      content = btn('try-again', 'Try the exercise again', 'btn-uga-outline');
    }
    el('vt-step').textContent = 'Exercise / Gap ' + p.gap + ' of 3';
    el('vt-title').textContent = title;
    el('vt-task').textContent = task;
    el('vt-controls').innerHTML = content;
    if (choose) updateDrawing();
    if (p.phase === 'add') {
      el('vt-sum').value = p.entry;
      updateChoices();
    }
  }

  function updateDrawing() {
    const selected = earlier().filter(s => practice.drawn.has(s.word));
    el('vt-drawn').textContent = !selected.length ? 'No arcs selected yet.' : selected.map(s => {
      const word = model.text.slice(s.gap, practice.gap);
      return s.word + ' → ' + word + (incoming().some(e => e.from === s) ? '' : ' (unavailable)');
    }).join(', ');
    const chosen = incoming().filter(e => practice.drawn.has(e.from.word));
    active = chosen.at(-1)?.index ?? -1;
  }

  function updateChoices() {
    const prev = earlier().find(s => s.word === practice.previous);
    const local = practice.local === null ? null : edgeById(practice.local);
    el('vt-equation').textContent = 'Previous total ' + (prev ? fmt(prev.cost) + ' at ' + state(prev) : '?') +
      ' + local cost ' + (local ? fmt(local.local) + ' for ' + pair(local) : '?');
    workspace.querySelectorAll('[data-cell], [data-arc]').forEach(n =>
      n.setAttribute('aria-pressed', Number(n.dataset.cell ?? n.dataset.arc) === practice.local));
  }

  function checkArcs() {
    const expect = incoming().map(e => e.from.word);
    const extra = earlier().find(s => practice.drawn.has(s.word) && !expect.includes(s.word));
    if (extra) {
      const jump = model.text.slice(extra.gap, practice.gap);
      return warn('There is no ' + jump + ' in the vocabulary. Remove the arc from ' + state(extra) + '.',
        document.querySelector('[data-state="' + extra.word + '"]'));
    }
    if (expect.some(w => !practice.drawn.has(w))) return warn('At least one arc is missing. Check all the earlier states, including different last words at the same gap.', document.querySelector('[data-state]'));
    practice.phase = 'add';
    render(true);
    el('vt-status').textContent = 'All incoming arcs are correct.';
  }

  function checkSum() {
    const p = practice, e = incoming()[p.cursor], input = el('vt-sum');
    clearFeedback();
    if (p.previous !== e.from.word) {
      return warn('Choose the saved total at gap ' + e.from.gap + ' ending in ' + e.from.word + '.',
        document.querySelector('[data-state="' + e.from.word + '"]'));
    }
    if (p.local !== e.index) return warn('Select the cell in row ' + e.from.word + ', column ' + e.to.word + '.',
      document.querySelector('[data-cell="' + e.index + '"]'));
    if (input.value === '' || input.valueAsNumber !== e.total) {
      input.setAttribute('aria-invalid', 'true');
      return warn('Add ' + fmt(e.from.cost) + ' and ' + fmt(e.local) + '. Enter the total and check again.', input);
    }
    p.cursor++;
    p.entry = '';
    p.previous = p.local = null;
    if (p.cursor === incoming().length) p.phase = p.gap === 3 ? 'minimum' : 'review';
    render(true);
    el('vt-status').textContent = 'Correct. ' + pair(e) + ' gives ' + cost(e) + '.';
  }

  function showEditor() {
    const e = edgeById(experiment.index);
    el('vt-controls').innerHTML = '<div class="vt-edit"><div class="field">' +
      '<label id="vt-cost-label" for="vt-input">Cost for ' + pair(e) + '</label>' +
      '<input id="vt-input" type="number" min="0" max="99" step="0.1" inputmode="decimal" aria-describedby="vt-cost-help vt-error" required></div>' +
      '<label class="vt-toggle"><input type="checkbox" id="vt-block">Block this pair (∞)</label>' +
      btn('restore-costs', 'Restore costs', 'btn-uga-outline') + '</div>' +
      '<p id="vt-cost-help" class="field-hint">Enter 0–99 in tenths. Blocking sets probability to zero. Edited values are path costs only. We do not renormalise the rows.</p>';
    el('vt-input').value = experiment.input.pairs[experiment.index][2];
    el('vt-input').disabled = el('vt-block').checked = experiment.disabled.has(experiment.index);
  }

  function compute() {
    model = mode === 'exploration' ? {
      text: experiment.input.text,
      pairs: experiment.input.pairs.map(([u, v, c], i) => [u, v, experiment.disabled.has(i) ? Infinity : c])
    } : example(isExercise());
    answer = solve(model);
  }

  function redraw() {
    drawGraph();
    drawTable();
    showResult();
    showHistory();
    inspect(active);
  }

  function editCost() {
    clearFeedback();
    const field = el('vt-input');
    const index = experiment.index;
    // Blocking an arc suspends its last valid cost. Discard any unfinished
    // edit so unblocking can immediately restore the same cost and path.
    const blocked = el('vt-block').checked;
    if (blocked) field.value = experiment.input.pairs[index][2];
    field.disabled = blocked;
    const valid = blocked || (field.validity.valid && validEdit(field.valueAsNumber));
    field.setAttribute('aria-invalid', !valid);
    for (const id of ['vt-result','vt-history','vt-selected']) el(id).hidden = !valid;
    if (!valid) {
      warn('Enter a number from 0 to 99 in tenths. The diagram and table still show the last valid costs.');
      return;
    }
    if (blocked) experiment.disabled.add(index);
    else {
      experiment.disabled.delete(index);
      experiment.input.pairs[index][2] = field.valueAsNumber;
    }
    compute();
    active = index;
    redraw();
    el('vt-status').textContent = answer.trace.length ? 'Current split ' + answer.tokens.join(' ') + ', total ' + fmt(answer.total) + '.' : 'No feasible path.';
  }

  function render(focus = false) {
    clearFeedback();
    ['vt-result','vt-history','vt-selected'].forEach(id => el(id).hidden = false);
    modes.forEach(name => el(name).setAttribute('aria-pressed', mode === name));
    el('vt-nav').innerHTML = '';
    el('vt-controls').innerHTML = '';
    compute();
    if (isExercise()) {
      active = finished() ? answer.trace[0].index : (incoming()[practice.cursor] || incoming()[0]).index;
      practiceUI();
    } else if (mode === 'tutorial') {
      active = [0, 2, 4, 3][step - 1];
      el('vt-step').textContent = 'Tutorial / Step ' + step + ' of 4';
      el('vt-title').textContent = steps[step - 1][0];
      el('vt-task').textContent = steps[step - 1][1]();
      el('vt-nav').innerHTML = (step > 1 ? btn('previous', 'Previous', 'btn-uga-outline') : '') +
        (step === 4 ? btn('open-practice', 'Go to exercise') : btn('next', step === 3 ? 'Backtrack' : 'Next'));
    } else {
      active = experiment.index;
      el('vt-step').textContent = 'Exploration';
      el('vt-title').textContent = 'Change a cost';
      el('vt-task').textContent = 'Which split will win if b → c drops from 5 to 1? Change the cost below, then check Best split. Select another arc or table value to edit it. Try blocking both ways into c.';
      showEditor();
    }
    redraw();
    if (focus) el('vt-title').focus();
  }

  const workspace = el('workspace');
  const targetId = node => node.closest('[data-arc]')?.dataset.arc ??
    node.closest('[data-route]')?.dataset.route ?? node.closest('[data-cell]')?.dataset.cell;
  function preview(event) {
    const id = targetId(event.target);
    if (id !== undefined && (!isExercise() || finished())) inspect(Number(id));
  }
  workspace.addEventListener('focusin', preview);
  workspace.addEventListener('pointerover', preview);
  workspace.addEventListener('pointerout', event => {
    if (targetId(event.target) !== undefined && (!isExercise() || finished())) {
      inspect(Number(targetId(document.activeElement) ?? active));
    }
  });
  workspace.addEventListener('focusout', () => { if (!isExercise() || finished()) inspect(active); });
  el('vt-hints').addEventListener('change', () => inspect(active));

  workspace.addEventListener('input', event => {
    if (event.target.id === 'vt-sum') {
      practice.entry = event.target.value;
      event.target.removeAttribute('aria-invalid');
      clearFeedback();
    }
    if (event.target.id === 'vt-input' || event.target.id === 'vt-block') editCost();
  });
  workspace.addEventListener('submit', event => {
    event.preventDefault();
    if (event.target.id === 'sum-form') checkSum();
  });
  workspace.addEventListener('click', event => {
    const node = event.target.closest('button,[data-route]');
    if (!node) return;
    const p = practice, id = targetId(node);
    if (node.type !== 'submit') clearFeedback();
    if (id !== undefined) {
      if (isExercise() && p.phase === 'add') {
        p.local = Number(id);
        updateChoices();
        return;
      }
      active = Number(id);
      if (mode === 'exploration') {
        experiment.index = active;
        showEditor();
        ['vt-result','vt-history','vt-selected'].forEach(name => el(name).hidden = false);
      }
      inspect(active);
    }
    if (node.dataset.state) {
      const word = node.dataset.state;
      if (p.phase === 'draw') {
        if (p.drawn.has(word)) p.drawn.delete(word);
        else p.drawn.add(word);
        node.setAttribute('aria-pressed', p.drawn.has(word));
        updateDrawing();
        drawGraph();
        drawTable();
        inspect(active);
      } else {
        p.previous = word;
        workspace.querySelectorAll('[data-state]').forEach(n => n.setAttribute('aria-pressed', n === node));
        updateChoices();
      }
    }
    if (node.id === 'next' || node.id === 'previous') {
      step += node.id === 'next' ? 1 : -1;
      render(true);
    }
    if (node.id === 'open-practice') switchMode('exercise', true);
    if (node.id === 'check-arcs') checkArcs();
    if (node.id === 'next-gap') {
      const gap = practice.gap;
      resetPractice();
      practice.gap = gap + 1;
      render(true);
    }
    if (node.id.startsWith('keep-')) {
      const choice = edgeById(node.id.slice(5));
      if (choice !== choice.to.best) return warn('That total is higher. Compare the full sums, including the previous costs.', node);
      p.phase = 'done';
      render(true);
    }
    if (node.id === 'try-again') { resetPractice(); render(true); }
    if (node.id === 'restore-costs') { resetExperiment(); render(true); }
  });

  function switchMode(next, focus) {
    mode = next;
    render(focus);
  }
  modes.forEach(name => el(name).addEventListener('click', () => switchMode(name, false)));
  window.addEventListener('hashchange', () => {
    const next = location.hash.slice(1);
    if (modes.includes(next)) switchMode(next, true);
  });
  document.querySelectorAll('.lesson-container .activity-link').forEach(link =>
    link.addEventListener('click', () => switchMode(link.hash.slice(1), false)));

  const quiz = el('quiz-1');
  const group = el('quiz-1-group');
  function clearQuizError() {
    group.setAttribute('aria-invalid', 'false');
    el('quiz-1-feedback').textContent = '';
  }
  function resetQuiz() {
    group.disabled = false;
    quiz.reset();
    clearQuizError();
    el('quiz-1-check').hidden = false;
    el('quiz-1-retry').hidden = true;
  }
  quiz.addEventListener('change', clearQuizError);
  quiz.addEventListener('submit', event => {
    event.preventDefault();
    const selected = quiz.querySelector(':checked');
    if (!selected) {
      group.setAttribute('aria-invalid', 'true');
      el('quiz-1-feedback').textContent = 'Choose an answer before checking.';
      el('q1-gap').focus();
      return;
    }
    el('quiz-1-feedback').textContent = (selected.value === 'both' ? 'Correct. ' : 'Not quite. ') +
      'The same gap leaves the same letters to cover. The same last word makes every possible continuation cost the same for both prefixes.';
    group.disabled = true;
    el('quiz-1-check').hidden = true;
    el('quiz-1-retry').hidden = false;
    el('quiz-1-retry').focus();
  });
  el('quiz-1-retry').addEventListener('click', () => { resetQuiz(); el('q1-gap').focus(); });
  function reset() {
    step = 1;
    el('vt-hints').checked = true;
    resetPractice();
    resetExperiment();
    resetQuiz();
  }
  el('reset').addEventListener('click', () => {
    reset();
    switchMode('tutorial', true);
    el('reset-status').textContent = 'Activity reset. Reflection notes preserved.';
  });
  reset();
  const hash = location.hash.slice(1);
  switchMode(modes.includes(hash) ? hash : 'tutorial', false);
})();
