/* Tutorial: a pair activity on the coral reef source. Partner A writes a hidden reference,
   Partner B writes a summary, then the applet walks through every part of the BLEU-2 score. */
(() => {
  'use strict';

  const host = document.getElementById('tutorial-body');
  const {score, tokenize} = window.BleuCore;
  const views = window.BleuViews;
  const {element, format} = views;
  const LIMIT = 40;
  const SOURCE = 'Coral reefs are diverse underwater ecosystems held together by calcium carbonate structures. They provide a home for at least 25% of all marine species. However, rising ocean temperatures caused by climate change are now threatening their survival.';
  const BUILT_IN = 'Climate change threatens coral reefs.';
  const state = {reference: '', builtIn: false, candidate: '', draftReference: '', draftCandidate: ''};

  function source() {
    const figure = element('figure', undefined, 'bleu-source');
    const quote = element('blockquote', SOURCE);
    figure.append(element('figcaption', 'Source text'), quote);
    return figure;
  }

  function insight(text) { return element('p', text, 'bleu-insight'); }

  function textField(id, label, value, onInput) {
    const group = element('div', undefined, 'field');
    const labelNode = element('label', label);
    labelNode.htmlFor = id;
    const input = element('input');
    input.id = id;
    input.type = 'text';
    input.maxLength = LIMIT;
    input.autocomplete = 'off';
    input.value = value;
    const counter = element('p', '', 'field-hint bleu-counter');
    counter.id = id + '-count';
    const error = element('p', '', 'error-text');
    error.id = id + '-error';
    error.setAttribute('role', 'alert');
    input.setAttribute('aria-describedby', `${counter.id} ${error.id}`);
    const update = () => { counter.textContent = `${input.value.length} of ${LIMIT} characters`; };
    input.addEventListener('input', () => {
      update();
      error.textContent = '';
      input.removeAttribute('aria-invalid');
      onInput(input.value);
    });
    update();
    group.append(labelNode, input, counter, error);
    return {group, input, error};
  }

  function requireWords(field, message) {
    if (tokenize(field.input.value).length) return true;
    field.error.textContent = message;
    field.input.setAttribute('aria-invalid', 'true');
    field.input.focus();
    return false;
  }

  const result = () => score(state.candidate, state.reference);

  const steps = [
    {
      title: 'Choose roles and read the source',
      content: () => [
        element('p', 'In this activity, two people play two parts of an evaluation.'),
        (() => {
          const list = element('ul', undefined, 'bleu-roles');
          const a = element('li');
          a.append(element('strong', 'Partner A, the reference writer,'), ' plays the human expert. Partner A writes the “correct” summary that BLEU will compare against.');
          const b = element('li');
          b.append(element('strong', 'Partner B, the summarizer,'), ' plays the summarization system. Partner B writes a summary without seeing Partner A’s.');
          list.append(a, b);
          return list;
        })(),
        insight('Working alone? You are Partner B. In Step 2, select “Use the built-in reference” and the applet plays Partner A.'),
        element('p', 'Both partners: read the source text below. Then select Next.'),
        source(),
      ],
    },
    {
      title: 'Partner A: write the reference (Partner B looks away)',
      content: () => {
        if (state.builtIn) {
          const change = element('button', 'Write my own reference instead', 'btn-uga-outline');
          change.type = 'button';
          change.addEventListener('click', () => { state.builtIn = false; show(1); });
          return [
            insight('The built-in reference is set. It stays hidden until Step 4, so you can write your summary without seeing it.'),
            element('div', undefined, 'btn-row').appendChild(change).parentNode,
            source(),
          ];
        }
        const field = textField('tutorial-reference', 'Reference summary (Partner A)', state.draftReference, value => { state.draftReference = value; });
        steps[1].field = field;
        const builtIn = element('button', 'Working alone? Use the built-in reference', 'btn-uga-outline');
        builtIn.type = 'button';
        builtIn.addEventListener('click', () => { state.builtIn = true; show(1); });
        return [
          element('p', 'Partner B: look away from the screen now.'),
          element('p', `Partner A: read the source and write the one-sentence summary you would want a good system to produce. Use at most ${LIMIT} characters. When you select Next, your reference is hidden.`),
          source(),
          field.group,
          element('div', undefined, 'btn-row').appendChild(builtIn).parentNode,
        ];
      },
      leave() {
        if (state.builtIn) { state.reference = BUILT_IN; return true; }
        if (!requireWords(this.field, 'Write a reference with at least one word, or use the built-in reference.')) return false;
        state.reference = this.field.input.value;
        return true;
      },
    },
    {
      title: 'Partner B: write your summary',
      content: () => {
        const field = textField('tutorial-candidate', 'Your summary (Partner B)', state.draftCandidate, value => { state.draftCandidate = value; });
        steps[2].field = field;
        return [
          element('p', 'The reference is now hidden. Partner B, you can look again.'),
          element('p', `Partner B: you are the summarization system. Read the source and summarize it in one sentence of at most ${LIMIT} characters. Try to write a summary that is as close as possible to the reference, without seeing it.`),
          source(),
          field.group,
        ];
      },
      leave() {
        if (!requireWords(this.field, 'Write a summary with at least one word.')) return false;
        state.candidate = this.field.input.value;
        return true;
      },
    },
    {
      title: 'Reveal both summaries and split them into words',
      content: () => {
        const s = result();
        const pair = element('dl', undefined, 'bleu-pair');
        pair.append(element('dt', state.builtIn ? 'Reference (built in)' : 'Reference (Partner A)'), element('dd', state.reference),
          element('dt', 'Summary (Partner B)'), element('dd', state.candidate));
        return [
          pair,
          element('p', 'BLEU compares words, not meanings. Before counting, both sentences are lowercased and punctuation is removed, so “Reefs.” and “reefs” count as the same word. Different word forms do not match: “threaten” and “threatens” are two different words.'),
          views.tokens(s.reference, `Reference: ${s.r} words`),
          views.tokens(s.candidate, `Summary: ${s.c} words`),
          insight(`Note the two lengths. The summary has c = ${s.c} words and the reference has r = ${s.r} words. You need both in Step 7.`),
        ];
      },
    },
    {
      title: 'Count the matching words (unigram precision)',
      content: () => {
        const s = result();
        const clipped = s.p1.rows.find(row => row.referenceCount > 0 && row.clipped < row.candidateCount);
        return [
          element('p', 'Go through the summary one word at a time. A word earns credit if it also appears in the reference.'),
          element('p', 'Clipping: a word can earn credit at most as many times as it appears in the reference. Without clipping, a summary could score perfectly by repeating one correct word.'),
          views.tokens(s.p1.grams, 'Summary words', s.p1.marks), views.legend(),
          views.clipTable(s.p1, 'Unigram matches with clipping'),
          element('p', views.precisionLine(s.p1), 'bleu-formula'),
          insight(clipped
            ? `Clipping mattered here: “${clipped.gram}” appears ${clipped.candidateCount} times in the summary but only ${clipped.referenceCount} in the reference, so it earns ${clipped.clipped}.`
            : 'No word was clipped in this summary. If Partner B had written “reefs reefs reefs reefs”, every word would be in the built-in reference, but “reefs” appears there once, so p1 would be 1/4, not 4/4.'),
        ];
      },
    },
    {
      title: 'Count the matching word pairs (bigram precision)',
      content: () => {
        const s = result();
        return [
          element('p', `A bigram is a pair of neighbouring words. A summary of c words has c − 1 bigrams, so this one has ${Math.max(0, s.c - 1)}. Each bigram earns credit if the same pair, in the same order, appears in the reference. Clipping works the same way.`),
          views.tokens(s.p2.grams, 'Summary word pairs', s.p2.marks),
          views.clipTable(s.p2, 'Bigram matches with clipping'),
          element('p', views.precisionLine(s.p2), 'bleu-formula'),
          insight('Unigrams reward choosing the right words. Bigrams reward putting them in the right order: “coral reefs” matches, but “reefs coral” does not.'),
        ];
      },
    },
    {
      title: 'Apply the brevity penalty',
      content: () => {
        const s = result();
        return [
          element('p', 'Precision only looks at the words the summary contains. A very short summary such as “coral reefs” has p1 = p2 = 1 because it says almost nothing wrong, but it also says almost nothing.'),
          element('p', 'The brevity penalty (BP) lowers the score of a summary that is shorter than the reference. It uses the two lengths from Step 4: BP = 1 if c > r; otherwise BP = e^(1 − r/c).'),
          element('p', views.brevityLine(s), 'bleu-formula'),
          insight(s.bp === 1 ? 'No penalty this time.' : `The shorter the summary is compared with the reference, the smaller BP gets. Here it multiplies the score by ${format(s.bp)}.`),
        ];
      },
    },
    {
      title: 'Combine the parts into the BLEU score',
      content: () => {
        const s = result();
        const parts = [
          element('p', 'BLEU-2 takes the geometric mean of p1 and p2 (the square root of their product), then multiplies it by BP. The score runs from 0 (nothing in common) to 1 (identical to the reference).'),
          element('p', views.bleuLine(s), 'bleu-formula'),
          views.scoreBadge(s),
        ];
        if (!s.p2.value && s.p1.value) parts.push(insight('Because p2 = 0, the product p1 × p2 is 0, and so is the whole score, however many single words matched.'));
        const talk = element('div', undefined, 'discussion-box');
        talk.append(element('strong', 'Talk with your partner'));
        const list = element('ol');
        for (const q of [
          'Partner A: would you accept Partner B’s summary as a good summary of the source? Does the score agree with you?',
          'Which words of Partner B’s lost credit even though they meant the same as a word in the reference?',
          'Now swap roles and play again. Does the score change because the summaries got better, or because a different person wrote the reference?',
        ]) list.append(element('li', q));
        talk.append(list);
        parts.push(talk);
        return parts;
      },
    },
  ];

  function button(label, className, action) {
    const control = element('button', label, className);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function restart() {
    Object.assign(state, {reference: '', builtIn: false, candidate: '', draftReference: '', draftCandidate: ''});
  }

  function show(index, moveFocus = true) {
    const step = steps[index];
    const counter = element('p', `Step ${index + 1} of ${steps.length}`, 'step-counter');
    counter.id = 'tutorial-step-counter';
    const heading = element('h4', step.title, 'step-heading');
    heading.tabIndex = -1;
    heading.setAttribute('aria-describedby', counter.id);
    const body = element('div', undefined, 'stage-content');
    body.append(...step.content());
    const controls = element('div', undefined, 'btn-row');
    const back = button('Back', 'btn-uga-outline', () => show(index - 1));
    back.disabled = index === 0;
    controls.append(back);
    if (index + 1 < steps.length) {
      controls.append(button('Next', 'btn-uga', () => {
        if (step.leave && !step.leave()) return;
        show(index + 1);
      }));
    } else {
      controls.append(
        button('Swap roles and play again', 'btn-uga', () => { restart(); show(1); }),
        button('Try the exercise', 'btn-uga-outline', () => views.openMode('exercise', true)));
    }
    host.replaceChildren(counter, heading, body, controls);
    if (moveFocus) heading.focus();
  }

  document.addEventListener('bleu:reset', () => { restart(); show(0, false); });
  show(0, false);
})();
