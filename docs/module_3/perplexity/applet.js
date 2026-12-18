(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {fromLogs} = window.TestScore;
  const {test: words, comparison, samples, fmt, practice} = window.WordLab;
  const modes = document.querySelectorAll('.pp [aria-controls]');
  function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function showMode(id, focus = false, updateLink = true) {
    for (const b of modes) {
      const key = b.getAttribute('aria-controls');
      b.setAttribute('aria-pressed', String(key === id));
      $(key).hidden = key !== id;
    }
    if (updateLink && location.hash && location.hash !== '#' + id) {
      history.replaceState(history.state, '', '#' + id);
    }
    if (focus) $(id).querySelector('h3').focus();
  }
  for (const b of modes) {
    const id = b.getAttribute('aria-controls');
    b.onclick = () => showMode(id);
    document.querySelector(`.lesson-container a[href="#${id}"]`).onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      showMode(id, true, false);
    };
  }
  const logs = [-1.2, -.8, -2, -1];
  const worked = fromLogs(logs);
  const labels = [
    ['Find the hardest prediction', 'A bigram model uses the previous word. Select “study” and read P(study | we) as the chance of “study” after “we”. A longer bar means a higher chance. Which word was least likely?'],
    ['Add the log probabilities', 'The natural log (ln) turns multiplication into addition. Instead of multiplying tiny probabilities, add their logs to get the log-likelihood (LL). The symbol Σ means “add them up”.'],
    ['Measure loss per prediction', 'A less likely word has a more negative log. Flip the sign of LL to get the total loss. Divide by M, the number of predictions, to get the loss per word. Here M = 4 because each word counts once.'],
    ['Read the perplexity', 'On a calculator, eˣ undoes ln. We write this as exp(x). Use the mean loss as x to get perplexity (PP).']
  ];
  let step = 0, selected = 0;
  function trace(i) {
    selected = i;
    const h = i ? words[i-1] : '<s>';
    for (const [j,b] of [...$('predictions').children].entries())
      b.setAttribute('aria-pressed',String(j === i));
    const p = Math.exp(logs[i]);
    const start = i === 0 ? '<s> marks the start of the sentence. ' : '';
    $('trace').textContent = `${start}P(${words[i]} | ${h}) ≈ ${fmt(p)} (${(100 * p).toFixed(2)}%). Its natural log is ln p = ${fmt(logs[i])}. The loss is −ln p = ${fmt(-logs[i])}.`;
  }
  words.forEach((word,i) => {
    const b = element('button'), bar = element('span', '', 'pp-bar');
    bar.style.setProperty('--share', Math.exp(logs[i])*100 + '%');
    b.append(element('strong',word), bar, element('span',`ln p = ${logs[i].toFixed(1).replace('-', '−')}`));
    b.onclick = () => trace(i);
    $('predictions').append(b);
  });
  function teach(index, focus = true) {
    step = index;
    $('phase').textContent = `Step ${index+1} of 4 (Module 3.3)`;
    $('t-heading').textContent = labels[index][0];
    $('explain').textContent = labels[index][1];
    const stages = [
      'Log-likelihood  LL = Σ ln pᵢ = −1.2 − 0.8 − 2.0 − 1.0 = '+fmt(worked.ll),
      `Mean loss = −LL / M = ${fmt(-worked.ll)} / ${worked.m} = ${fmt(worked.loss)}`,
      `Perplexity  PP = exp(−LL / M) = exp(${fmt(worked.loss)}) ≈ ${fmt(worked.pp)}`
    ];
    $('derivation').replaceChildren(...stages.slice(0,index).map((s,i)=>element('p',s,i === index-1?'pp-current':'')));
    if (index === 3) $('derivation').append(element('p',
      'A PP of about 3.49 is like choosing among three to four equally likely words at each step, on average. A perfect predictor scores 1. Compare models on exactly the same words.'));
    $('back').disabled = !index;
    $('next').textContent = index === 3 ? 'Try the exercise' : 'Next step';
    if (focus) $('t-heading').focus();
  }
  $('back').onclick = () => teach(step-1);
  $('next').onclick = () => step < 3 ? teach(step+1) : showMode('exercise',true);

  const problems = [[.5,.25,.125],[.4,.2,.5,.25],[.25,.25,.25,.25]];
  const prompts = ['1. Add the logs. What is LL?', '2. How many predictions count toward M?', '3. What is the mean loss?', '4. What is the perplexity?'];
  const hints = [
    'For log-likelihood (LL), add one natural log per prediction. The second row shows the logs.',
    'M counts predictions. Count every probability in the first row, even if it repeats.',
    'Mean loss = −LL / M. Change the sign of your total, then divide by the number of predictions.',
    'PP = exp(mean loss). Enter the mean loss as x and use the eˣ key.'
  ];
  const retries = [
    'Check the signs. Each log is negative, so their sum is more negative than any single log.',
    'Both rows describe the same predictions. Count the entries in just one row.',
    'Your mean loss should be positive and smaller than the total loss. Use the M you just found.',
    'Use the positive mean loss as the exponent. Check that you used the eˣ key.'
  ];
  let task, part, solution;
  function ask() {
    $('answer').value = '';
    $('answer').setAttribute('aria-invalid','false');
    // The first answer needs a minus sign, which some decimal keypads omit.
    $('answer').inputMode = part === 0 ? 'text' : part === 1 ? 'numeric' : 'decimal';
    $('prompt').textContent = prompts[part];
    $('guidance').textContent = hints[part];
  }
  function setTask(i) {
    task = i; part = 0;
    const ps = problems[i];
    solution = practice(ps);
    $('problem').textContent = `Probabilities   ${ps.join(', ')}\nNatural logs   ${ps.map(p=>fmt(Math.log(p))).join(', ')}  (rounded)`;
    $('practice').hidden = false;
    $('answers').replaceChildren();
    $('feedback').textContent = '';
    ask();
  }
  $('change').onclick = () => {
    setTask((task+1)%problems.length);
    $('e-heading').focus();
  };
  $('answer').oninput = () => {
    $('answer').setAttribute('aria-invalid','false');
    $('feedback').textContent = '';
  };
  $('practice').onsubmit = event => {
    event.preventDefault();
    if (part === 4) return;
    const raw = $('answer').value.trim().replace('−','-');
    const valid = /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw);
    const nonInteger = part === 1 && !/^\+?\d+(?:\.0*)?$/.test(raw);
    if (!valid || nonInteger || Math.abs(Number(raw)-solution[part].answer) > (part === 1 ? 0 : .005+1e-12)) {
      $('answer').setAttribute('aria-invalid','true');
      $('feedback').textContent = !valid ? 'Enter a single number. Calculate any sums or powers first.' :
        nonInteger ? 'Enter the exact count as a whole number.' : retries[part];
      $('answer').focus();
      return;
    }
    const {line} = solution[part];
    $('answers').append(element('li',line));
    $('feedback').textContent = 'Correct. '+line;
    if (++part < 4) { ask(); $('answer').focus(); }
    else {
      $('practice').hidden = true;
      $('feedback').textContent += '. You have scored every word. Try the next example or compare models in Exploration.';
      $('change').focus();
    }
  };

  function inspect(rows,idx) {
    const model = rows[idx];
    // The hidden selector holds the selected row when that axis is varied.
    $('order').value = String(model.n);
    $('size').value = String(model.size);
    Array.from($('comparison').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)));
    $('result').textContent = model.missing.length ? 'The model never saw this history, so it cannot assign a probability. Try a positive α.' :
      model.zeros.length ? `Zero probability for ${model.zeros.map(i=>words[i]).join(' and ')} makes LL = −∞ and PP = ∞. Even one zero rules out the whole sentence. Try more data or a positive α.` :
      `For n = ${model.n}, mean loss = −LL / M ≈ −(${fmt(model.ll)}) / ${model.m} ≈ ${fmt(model.loss)}. PP ≈ exp(${fmt(model.loss)}) ≈ ${fmt(model.pp)}. The arrow below points from the history to the predicted word. We use unrounded probabilities.`;
    $('event-list').replaceChildren(...model.rows.map(r=>{
      const li = element('div');
      const desc = r.context ? `${r.context} → ${r.word}` : `Any position → ${r.word}`;
      const logp = r.p === null ? null : Math.log(r.p);
      li.append(element('strong',desc),element('span',`(${r.count} + ${model.alpha}) / (${r.total} + ${model.alpha} × 8)`),
        element('span',`p ≈ ${fmt(r.p)}, ln p ≈ ${fmt(logp)}`));
      return li;
    }));
  }
  function compare() {
    const byOrder = $('vary').value === 'order';
    $('fixed-order').hidden = byOrder;
    $('fixed-size').hidden = !byOrder;
    const {rows, index} = comparison($('vary').value, +$('order').value, +$('size').value, +$('alpha').value);
    const max = Math.max(1,...rows.map(m=>Number.isFinite(m.pp)?m.pp:0));
    $('comparison').replaceChildren(...rows.map((m,i)=>{
      const b = element('button');
      const bar = Number.isFinite(m.pp) ? element('span', '', 'pp-bar') :
        element('span', m.pp === Infinity ? 'Off scale' : 'No score', 'pp-offscale');
      if (Number.isFinite(m.pp)) bar.style.setProperty('--share', 100*m.pp/max+'%');
      b.append(element('strong',`n = ${m.n}, ${m.tokens} training words`), element('span',`M = ${m.m}, LL ≈ ${fmt(m.ll)}`),bar,element('strong','PP '+fmt(m.pp)));
      b.onclick=()=>inspect(rows,i);
      return b;
    }));
    inspect(rows,index);
  }
  for (const s of document.querySelectorAll('.pp select')) s.onchange=compare;
  $('training').replaceChildren(...samples.map(s=>element('li',s)));

  const quick = $('quick');
  const choices = quick.querySelector('fieldset');
  function clearQuickError() {
    choices.setAttribute('aria-invalid','false');
    $('quick-message').textContent = '';
  }
  choices.onchange = clearQuickError;
  function resetCheck() {
    choices.disabled = false;
    quick.reset();
    clearQuickError();
    $('retry').hidden = true;
    $('check').hidden = false;
  }
  quick.onsubmit = event => {
    event.preventDefault();
    const value = new FormData(quick).get('repeat');
    if (!value) {
      choices.setAttribute('aria-invalid','true');
      $('quick-message').textContent = 'Choose an answer before checking.';
      quick.querySelector('input').focus();
      return;
    }
    $('quick-message').textContent = (value==='same' ? 'Correct. ' : 'Not quite. ') +
      'Both LL and M double, so their ratio and the perplexity stay the same.';
    choices.disabled = true;
    $('check').hidden = true;
    $('retry').hidden = false;
    $('retry').focus();
  };
  $('retry').onclick=()=>{resetCheck();quick.querySelector('input').focus();};
  function reset(focus) {
    teach(0,false);
    trace(0);
    setTask(0);
    for (const s of document.querySelectorAll('.pp select'))
      s.value = [...s.options].find(o=>o.defaultSelected)?.value ?? s.options[0].value;
    $('corpus').open = false;
    compare();
    resetCheck();
    showMode('tutorial', focus, focus);
    if (focus) $('reset-message').textContent = 'Activity reset. Your reflection notes are unchanged.';
  }
  $('reset').onclick=()=>reset(true);
  document.querySelector('main').addEventListener('click', () => {
    $('reset-message').textContent = '';
  }, true);
  reset(false);
  function followHash() {
    const id = location.hash.slice(1);
    if ([...modes].some(b=>b.getAttribute('aria-controls')===id)) showMode(id,true);
  }
  followHash();
  window.addEventListener('hashchange',followHash);
})();
