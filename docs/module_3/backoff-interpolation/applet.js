(function (C, L) {
  'use strict';
  const $ = id => document.getElementById(id);
  const key = 'ling6571e.3c.backoff';
  const modes = {tutorial: 'Tutorial', exercise: 'Exercise', exploration: 'Exploration', compare: 'Compare methods'};
  const methods = Object.keys(C.methods);
  const quizzes = [
    'Linear interpolation combines the weighted orders even when the trigram is present. Both backoff rules take their seen branch.',
    'The continuation weight counts distinct predecessors. Ten repetitions after the same word still give one predecessor type.'
  ];
  const vocab = id => {
    const ex = C.examples[id];
    return C.observe(C.corpora[ex.corpus], ex.history).rows.map(r => r.word);
  };
  const emptyAttempt = () => ({choice: null, shown: 0, step: 0, draft: ''});
  const fresh = () => ({
    version: 1, context: 'chocolate', method: 'score', mode: 'tutorial', target: 'sweet',
    settings: Object.fromEntries(Object.entries(C.examples).map(([id, ex]) => [id, C.defaults(ex)])),
    attempts: {}, quizzes: quizzes.map(() => ({value: '', checked: false}))
  });
  const validText = x => typeof x === 'string' && x.length <= 40;
  const validKey = (list, x) => typeof x === 'string' && Object.hasOwn(list, x);
  function valid(s) {
    if (!s || s.version !== 1 || !validKey(C.examples, s.context) || !validKey(modes, s.mode) ||
        !validKey(C.methods, s.method) || !vocab(s.context).includes(s.target) ||
        !s.settings || !s.attempts || typeof s.attempts !== 'object' || Array.isArray(s.attempts)) return false;
    for (const [id, ex] of Object.entries(C.examples)) {
      const conf = s.settings[id];
      if (!conf || !validText(conf.delta) || !validText(conf.copies) || !Array.isArray(conf.weights) ||
        conf.weights.length !== C.order(ex) || !conf.weights.every(validText)) return false;
    }
    if (s.tutorialTarget !== undefined && !vocab(s.context).includes(s.tutorialTarget)) return false;
    for (const [name, a] of Object.entries(s.attempts)) {
      const [id, target, method] = name.split(':');
      if (!validKey(C.examples, id) || !vocab(id).includes(target) || !validKey(C.methods, method) ||
        name !== [id, target, method].join(':') || !a || !validText(a.draft) ||
        (a.shown !== undefined && (!Number.isInteger(a.shown) || a.shown < 0 || a.shown > 4)) ||
        !Number.isInteger(a.step) || a.step < 0 || a.step > 4 ||
        !(a.choice === null || (Number.isInteger(a.choice) && a.choice >= 0 && a.choice <= 2))) return false;
    }
    return Array.isArray(s.quizzes) && s.quizzes.length === quizzes.length && s.quizzes.every((q, i) =>
      q && typeof q.checked === 'boolean' && ((!q.value && q.value === '' && !q.checked) ||
      Array.from($(`quiz-${i + 1}`).querySelectorAll('input')).some(el => el.value === q.value)));
  }

  const storageError = 'Browser storage is unavailable. You can continue on this page, but progress may be lost when you leave.';
  const storageHint = 'Progress saves in this browser. Download reflection notes separately.';
  function load() {
    let source;
    try { source = localStorage.getItem(key); }
    catch { $('storage').textContent = storageError; return fresh(); }
    if (source === null) {
      $('storage').textContent = storageHint;
      return fresh();
    }
    try {
      const s = JSON.parse(source);
      if (valid(s)) {
        $('storage').textContent = 'Resumed your saved progress. ' + storageHint;
        return s;
      }
    } catch { /* Corrupt or obsolete progress is recoverable. */ }
    $('storage').textContent = 'Saved progress was damaged or from a different version. A fresh activity is ready. Your next change will save it.';
    return fresh();
  }
  let state = load();
  let current;
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      $('storage').textContent = storageHint;
    } catch { $('storage').textContent = storageError; }
  }
  const attemptId = () => [state.context, state.target, state.method].join(':');
  const settings = () => state.settings[state.context];
  function forgetContext() {
    for (const id of Object.keys(state.attempts)) {
      if (id.startsWith(state.context + ':')) delete state.attempts[id];
    }
  }

  function parameters(ex) {
    const fields = [['copies', 'Copies of sentence 1'], ['delta', 'Discount δ']];
    for (let i = C.order(ex) - 1; i >= 0; i--) fields.push(['w' + i, `λ${i + 1} (${L.orders[i]})`]);
    $('params').innerHTML = fields.map(([id, label]) =>
      `<div class="field"><label for="${id}">${label}</label><input type="text" id="${id}" inputmode="${id === 'copies' ? 'numeric' : 'decimal'}" maxlength="40" aria-describedby="param-hint parameter-error"></div>`).join('');
    for (const [id] of fields) {
      $(id).value = id.startsWith('w') ? settings().weights[+id[1]] : settings()[id];
    }
  }

  function sample(ex, copies) {
    const corpus = C.corpora[ex.corpus];
    const note = ex.corpus === 'boy' ? 'Course example from 3.6.' : 'Teaching sample built around the 3.5 phrase “chocolate is sweet.”';
    const change = ex.corpus === 'boy' ?
      ['chocolate', 'sweet', 'Try chocolate is → sweet'] : ['boy', 'dog', 'Try boy → dog'];
    const target = ex.corpus === 'chocolate' ? (state.target === 'bitter' ? 'tea' : 'bitter') : (state.target === 'saw' ? 'dog' : 'saw');
    return `<div class="bo-sample">
      <h4>${L.caption(ex.history, state.target)}</h4>
      <ol>${corpus.map((line, i) => `<li>${line}${i === 0 && copies !== 1 ? ` <strong>× ${copies}</strong>` : ''}</li>`).join('')}</ol>
      <p class="field-hint">${note} Count the end of each sentence (&lt;/s&gt;) as a possible next word. The start marker (&lt;s&gt;) only appears before the first word.</p>
      <div class="btn-row"><button type="button" class="btn-uga-outline" data-example="${change[0]}" data-word="${change[1]}">${change[2]}</button>
      <button type="button" class="btn-uga-outline" data-example="${state.context}" data-word="${target}">Try ${target}</button></div>
      </div>`;
  }

  function tutorial(unit, a, m, row) {
    const answered = a.choice !== null;
    const result = answered ? (a.choice === unit.correct ? 'Correct.' : 'Not quite.') : '';
    const correct = unit.choices[unit.correct];
    const n = a.shown;
    const done = n === unit.steps.length;
    const workings = unit.steps.slice(0, n).map(step =>
      `<li><p>${step.prompt}</p><div class="bo-formula">${step.working}</div></li>`).join('');
    const guide = answered ? `${result} ${correct[0].toUpperCase() + correct.slice(1)}.` : '';
    return `<div class="discussion-box">
      <h4>Predict first (optional)</h4>${unit.question}
      <div class="btn-row" role="group" aria-label="Prediction">${unit.choices.map((label, i) =>
        `<button type="button" class="btn-uga-outline" data-choice="${i}" aria-pressed="${a.choice === i}">${label}</button>`).join('')}</div></div>` +
      (n ? `<h4 id="worked" tabindex="-1">${guide} Step ${n} of ${unit.steps.length}</h4>
        <ol class="bo-checked">${workings}</ol>` : '') +
      `<div class="btn-row">
        ${n ? '<button class="btn-uga-outline" type="button" data-reveal="-1">Previous step</button>' : ''}
        ${done ? '<button class="btn-uga-outline" type="button" data-reveal="0">Restart tutorial</button>' :
        '<button class="btn-uga" type="button" data-reveal="1">Next step</button>'}
      </div>` + (done ? unit.trace + L.distribution(m, row, state.method) : '');
  }

  function unfinished(unit, a) {
    return unit && a.step < unit.steps.length && (a.step > 0 || a.draft !== '');
  }

  function exercise(unit, a) {
    const i = a.step, done = i === unit.steps.length;
    const checked = unit.steps.slice(0, i).map(s => `<li>${s.working}</li>`).join('');
    return `<h4 id="step" tabindex="-1">${done ? 'Exercise complete' : `Step ${i + 1} of ${unit.steps.length}`}</h4>` +
      (checked ? `<ol class="bo-checked">${checked}</ol>` : '') +
      (done ? `<div class="btn-row"><button type="button" class="btn-uga-outline" data-retry>Retry exercise</button></div>
        ${unit.trace}${L.distribution(current.m, current.row, state.method)}` :
        `<form id="exercise" novalidate>
          <div class="field">
            <label for="answer">${unit.steps[i].prompt}</label>
            <input type="text" id="answer" required maxlength="40" autocomplete="off" aria-describedby="answer-help answer-error">
            <p class="field-hint" id="answer-help">${unit.steps[i].whole ? 'Enter a whole number or an equivalent fraction.' :
              'Enter a fraction or round to six decimal places. For positive values below 0.00001, use ten decimal places. Enter 0 only for an exact zero.'}</p>
          </div>
          <p id="answer-error" class="error-text" role="alert"></p>
          <div class="btn-row"><button class="btn-uga" type="submit">Check step ${i + 1}</button>
          <button type="button" class="btn-uga-outline" id="hint" aria-controls="hint-text" aria-expanded="false">Show hint</button></div>
          <p id="hint-text" hidden>${unit.steps[i].hint}</p>
        </form>`);
  }

  function renderBody() {
    const {context, method, mode} = state;
    const ex = C.examples[context], conf = C.validate(settings());
    const open = $('evidence')?.open;
    $('update').textContent = '';
    $('sample').innerHTML = sample(ex, conf.errors.copies ? '?' : conf.copies);
    $('parameter-error').textContent = Object.values(conf.errors).join(' ');
    for (const input of $('params').querySelectorAll('input')) {
      const field = input.id.startsWith('w') ? 'weights' : input.id;
      input.setAttribute('aria-invalid', String(!!conf.errors[field]));
    }
    current = null;
    if (Object.keys(conf.errors).length) {
      $('controls').hidden = false;
      $('work').replaceChildren();
      return;
    }
    $('controls').hidden = mode !== 'exploration' && !$('controls').contains(document.activeElement);
    const counts = C.observe(C.corpora[ex.corpus], ex.history, conf.copies);
    const m = C.evaluate(counts, conf.delta, conf.weights);
    const row = m.rows.find(r => r.word === state.target);
    const a = state.attempts[attemptId()] ??= emptyAttempt();
    const unit = L.lesson(m, row, method);
    current = {unit, a, m, row};
    const evidence = `<details class="glossary-box" id="evidence"${open ? ' open' : ''}><summary class="summary--sentence-case">Inspect all counts and preceding words</summary>${L.evidence(m, row)}</details>`;
    const next = methods[methods.indexOf(method) + 1];
    const nav = `<div class="btn-row">${mode === 'tutorial' ? `<button type="button" class="btn-uga" data-go="exercise">${unfinished(unit, a) ? 'Resume exercise' : 'Try the exercise'}</button>` : ''}
      ${mode === 'exercise' ? '<button type="button" class="btn-uga" data-go="exploration">Explore changes</button>' : ''}
      ${next ? `<button type="button" class="btn-uga-outline" data-next="${next}">Next lesson — ${C.methods[next]}</button>` : ''}
      <button type="button" class="btn-uga-outline" data-go="compare">Compare methods</button></div>`;
    let block;
    if (mode === 'compare') {
      block = evidence + L.compare(m, row, ex.history) +
        '<div class="btn-row"><button type="button" class="btn-uga-outline" data-go="exploration">Change parameters</button></div>';
    } else if (!unit) {
      block = `<p class="bo-insight">${m.errors[method]}</p>${evidence}${nav}`;
    } else {
      // Progress from the original one-screen tutorial had no separate step counter.
      a.shown ??= a.choice === null ? 0 : unit.steps.length;
      if (a.shown > unit.steps.length || a.step > unit.steps.length || a.choice >= unit.choices.length) Object.assign(a, emptyAttempt());
      const phrase = [...ex.history.split(' '), row.word];
      const numbers = row.counts.map((count, i) => {
        const words = L.esc(phrase.slice(-i - 1).join(' '));
        const fraction = m.totals[i] ? `${count}/${m.totals[i]}` : 'no history';
        return L.badge(i, `${L.orders[i]} &nbsp; ${fraction}<br>“${words}”`);
      }).reverse();
      const orderSummary = `<p class="field-hint">Read each fraction as matches / chances. For one word alone, count every position including sentence ends.</p>
        <div class="bo-evidence">${numbers.join(' ')}</div>`;
      const preview = mode === 'tutorial' ? tutorial(unit, a, m, row) :
        mode === 'exercise' ? (state.tutorialTarget && state.tutorialTarget !== state.target ?
          `<p>Keep the same history. The tutorial used <strong>${L.esc(state.tutorialTarget)}</strong>. Now calculate the result for <strong>${L.esc(state.target)}</strong>.</p>` : '') + exercise(unit, a) : unit.trace + L.distribution(m, row, method);
      block = `<p>${unit.intro}</p>${orderSummary}${evidence}${preview}${nav}`;
    }
    $('work').innerHTML = block;
    if ($('answer')) $('answer').value = a.draft;
  }

  function render() {
    const {context, method, mode, target} = state;
    const ex = C.examples[context];
    $('method').value = method;
    $('context').value = context;
    $('target').replaceChildren(...vocab(context).map(word => new Option(word, word)));
    $('target').value = target;
    document.querySelectorAll('[data-mode]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode)));
    const i = methods.indexOf(method);
    $('chapter').textContent = mode === 'compare' ? '3.5 and 3.6 / Synthesis' :
      `${i < 2 ? '3.5' : '3.6'} / Lesson ${i + 1} of ${methods.length} / ${modes[mode]}`;
    $('lesson-title').textContent = mode === 'compare' ? 'Compare methods' : C.methods[method];
    parameters(ex);
    renderBody();
  }

  function navigate(changes, jump = true) {
    // Only the transition from a worked example to practice changes the word.
    // Students can switch methods, compare or explore their current word unchanged.
    if (changes.context || changes.target || changes.method) delete state.tutorialTarget;
    else if (changes.mode === 'exercise' && state.mode === 'tutorial' && current?.unit &&
        !unfinished(current.unit, current.a) && (current.a.shown || jump)) {
      state.tutorialTarget = state.target;
      changes.target = C.practiceTarget(state.context, state.target);
    } else if (changes.mode === 'tutorial' && state.tutorialTarget) {
      changes.target = state.tutorialTarget;
      delete state.tutorialTarget;
    }
    Object.assign(state, changes);
    render();
    save();
    if (jump) {
      $('lesson-title').focus({preventScroll: true});
      $('lesson').scrollIntoView({block: 'start'});
    } else {
      const method = state.mode === 'compare' ? '' : $('lesson-title').textContent + '. ';
      $('update').textContent = `${modes[state.mode]}. ${method}${C.examples[state.context].history} followed by ${state.target}.`;
    }
  }
  $('method').addEventListener('change', e => navigate({
    method: e.target.value, mode: state.mode === 'compare' ? 'tutorial' : state.mode
  }, false));
  $('context').addEventListener('change', e => navigate({context: e.target.value, target: C.examples[e.target.value].target}, false));
  $('target').addEventListener('change', e => navigate({target: e.target.value}, false));
  document.querySelectorAll('[data-open]').forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    navigate({mode: link.dataset.open}, false);
    document.querySelector(`[data-mode="${state.mode}"]`).focus({preventScroll: true});
    $('lab').scrollIntoView();
  }));
  $('lab').addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    const d = btn.dataset;
    if (d.mode) navigate({mode: d.mode}, false);
    if (d.go) navigate({mode: d.go});
    if (d.example) navigate({context: d.example, target: d.word});
    if (d.next) navigate({method: d.next, mode: 'tutorial'});
    if (d.trace) navigate({method: d.trace, mode: 'exploration'});
    if (d.choice !== undefined || d.reveal !== undefined) {
      const a = current.a;
      if (d.choice !== undefined) {
        a.choice = +d.choice;
        a.shown = 1;
      } else {
        a.shown = +d.reveal ? a.shown + Number(d.reveal) : 0;
        if (a.shown === 0) a.choice = null;
      }
      renderBody();
      save();
      ($('worked') || $('work').querySelector('[data-choice]')).focus();
    }
    if (d.retry !== undefined) {
      Object.assign(current.a, {step: 0, draft: ''});
      renderBody();
      save();
      $('answer').focus();
    }
    if (btn.id === 'hint') {
      $('hint-text').hidden = !$('hint-text').hidden;
      btn.setAttribute('aria-expanded', String(!$('hint-text').hidden));
      btn.textContent = $('hint-text').hidden ? 'Show hint' : 'Hide hint';
    }
    if (btn.id === 'defaults') {
      state.settings[state.context] = C.defaults(C.examples[state.context]);
      forgetContext();
      navigate({});
    }
  });
  $('params').addEventListener('input', e => {
    const {id, value} = e.target;
    if (id.startsWith('w')) settings().weights[+id[1]] = value;
    else settings()[id] = value;
    forgetContext();
    renderBody();
    save();
    if (current) $('update').textContent = 'Recalculated for the new parameters. Exercises for this history have restarted.';
  });
  $('work').addEventListener('input', e => {
    if (e.target.id !== 'answer') return;
    current.a.draft = e.target.value;
    $('answer-error').textContent = '';
    $('answer').removeAttribute('aria-invalid');
    save();
  });
  $('work').addEventListener('submit', e => {
    e.preventDefault();
    const {unit, a} = current, step = unit.steps[a.step];
    const ans = C.answer($('answer').value);
    if (!C.matchesAnswer(ans, step.answer, step.whole)) {
      $('answer-error').textContent = ans === null ? 'Enter a nonnegative number or a fraction with a positive denominator.' :
        'Not quite. ' + step.hint;
      $('answer').setAttribute('aria-invalid', 'true');
      $('answer').focus();
      return;
    }
    a.step++;
    a.draft = '';
    renderBody();
    save();
    $('update').textContent = 'Correct. ' + step.working;
    ($('answer') || $('step')).focus();
  });

  function showQuiz(i, focus = false) {
    const q = state.quizzes[i], prefix = `quiz-${i + 1}`;
    const group = $(prefix + '-group'), inputs = group.querySelectorAll('input');
    group.setAttribute('aria-invalid', 'false');
    for (const input of inputs) {
      input.checked = q.value === input.value;
      input.disabled = q.checked;
    }
    $(prefix + '-check').hidden = q.checked;
    $(prefix + '-retry').hidden = !q.checked;
    $(prefix + '-feedback').textContent = q.checked ? (q.value === 'correct' ? 'Correct. ' : 'Not quite. ') + quizzes[i] : '';
    if (focus) (q.checked ? $(prefix + '-retry') : inputs[0]).focus();
  }
  quizzes.forEach((_, i) => {
    const prefix = `quiz-${i + 1}`;
    showQuiz(i);
    $(prefix).addEventListener('change', e => {
      state.quizzes[i].value = e.target.value;
      showQuiz(i);
      save();
    });
    $(prefix).addEventListener('submit', e => {
      e.preventDefault();
      if (!state.quizzes[i].value) {
        $(prefix + '-group').setAttribute('aria-invalid', 'true');
        $(prefix + '-feedback').textContent = 'Choose an answer before checking.';
        $(prefix).querySelector('input').focus();
        return;
      }
      state.quizzes[i].checked = true;
      showQuiz(i, true);
      save();
    });
    $(prefix + '-retry').addEventListener('click', () => {
      state.quizzes[i] = {value: '', checked: false};
      showQuiz(i, true);
      save();
    });
  });
  $('reset').addEventListener('click', () => {
    state = fresh();
    if ($('evidence')) $('evidence').open = false;
    render();
    quizzes.forEach((_, i) => showQuiz(i));
    try {
      localStorage.removeItem(key);
      $('storage').textContent = 'Activity reset. ' + storageHint;
    } catch { $('storage').textContent = 'Reset on this page only. ' + storageError; }
    $('method').focus();
  });
  render();
})(window.BackoffCore, window.BackoffLessons);
