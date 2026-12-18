/* Shared displays: word chips, clipping tables, formula lines and the full working. */
(() => {
  'use strict';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  const format = (value, digits = 3) => value === null ? '0' : String(Number(value.toFixed(digits)));
  let chipCount = 0;
  const unit = n => n === 1 ? 'words' : 'word pairs';

  /** A row of word (or word-pair) chips. With marks, credited items are shaded and
      underlined; the rest are dashed and struck through, with the same in hidden text. */
  function tokens(list, label, marks) {
    const wrap = element('div', undefined, 'bleu-tokens');
    const caption = element('p', label, 'bleu-tokens__label');
    caption.id = 'bleu-chips-' + (++chipCount);
    const items = element('ol', undefined, 'bleu-token-list');
    items.setAttribute('aria-labelledby', caption.id);
    list.forEach((token, i) => {
      const item = element('li', undefined, 'bleu-token');
      item.append(element('span', token));
      if (marks) {
        item.classList.add(marks[i] ? 'is-match' : 'is-miss');
        item.append(element('span', marks[i] ? ' (earns credit)' : ' (no credit)', 'visually-hidden'));
      }
      items.append(item);
    });
    if (!list.length) items.append(element('li', 'none', 'bleu-token is-empty'));
    wrap.append(caption, items);
    return wrap;
  }

  function legend() {
    const list = element('ul', undefined, 'bleu-legend');
    const credit = element('li');
    credit.append(element('span', 'reefs', 'bleu-token is-match'), ' earns credit');
    const none = element('li');
    none.append(element('span', 'reef', 'bleu-token is-miss'), ' no credit');
    list.append(credit, none);
    list.setAttribute('aria-hidden', 'true');
    return list;
  }

  function scrollTable(table, caption) {
    const scroll = element('div', undefined, 'bleu-table-scroll');
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', caption + '. Scroll sideways if columns are hidden.');
    scroll.tabIndex = 0;
    scroll.append(table);
    return scroll;
  }

  /** One row per distinct n-gram: times in summary, times in reference, credited (clipped). */
  function clipTable(result, caption) {
    const table = element('table', undefined, 'bleu-table');
    table.createCaption().textContent = caption;
    const head = table.createTHead().insertRow();
    for (const label of [result.n === 1 ? 'Word' : 'Word pair', 'Times in summary', 'Times in reference', 'Credited (clipped)']) {
      const cell = element('th', label);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    for (const row of result.rows) {
      const tr = body.insertRow();
      const th = element('th', row.gram);
      th.scope = 'row';
      const clipped = row.referenceCount > 0 && row.clipped < row.candidateCount;
      if (clipped) tr.className = 'is-clipped';
      tr.append(th, element('td', String(row.candidateCount)), element('td', String(row.referenceCount)),
        element('td', clipped ? `${row.clipped} (clipped from ${row.candidateCount})` : String(row.clipped)));
    }
    if (!result.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 4;
      cell.textContent = `The summary has no ${unit(result.n)}.`;
    }
    const foot = table.createTFoot().insertRow();
    const total = element('th', 'Total');
    total.scope = 'row';
    foot.append(total, element('td', String(result.total)), element('td', ''), element('td', String(result.matched)));
    return scrollTable(table, caption);
  }

  function precisionLine(result) {
    const name = 'p' + result.n;
    if (!result.total) {
      return `${name} = 0. The summary has no ${unit(result.n)}, so there is nothing to match and ${name} counts as 0.`;
    }
    return `${name} = credited ${unit(result.n)} ÷ ${unit(result.n)} in the summary = ${result.matched}/${result.total} = ${format(result.value)}`;
  }

  function brevityLine(score) {
    const {c, r, bp} = score;
    if (c === 0) return 'The summary is empty, so BP = 0.';
    if (c > r) return `The summary (c = ${c}) is longer than the reference (r = ${r}), so there is no penalty: BP = 1.`;
    return `The summary (c = ${c}) is not longer than the reference (r = ${r}), so BP = e^(1 − r/c) = e^(1 − ${r}/${c}) = ${format(bp)}`;
  }

  function bleuLine(score) {
    return `BLEU-2 = BP × √(p1 × p2) = ${format(score.bp)} × √(${format(score.p1.value)} × ${format(score.p2.value)}) = ${format(score.bleu)}`;
  }

  function scoreBadge(score) {
    const badge = element('p', undefined, 'bleu-score');
    badge.append(element('span', 'BLEU-2 score:', 'bleu-score__label'), element('strong', format(score.bleu)));
    return badge;
  }

  /** The complete calculation, in the same five steps the tutorial uses. */
  function breakdown(score) {
    const block = element('div', undefined, 'bleu-breakdown');
    const section = (title, ...children) => {
      const part = element('section', undefined, 'bleu-part');
      part.append(element('h5', title), ...children);
      block.append(part);
    };
    section('1. Split both sentences into words',
      tokens(score.reference, `Reference (r = ${score.r} words)`),
      tokens(score.candidate, `Summary (c = ${score.c} words)`));
    section('2. Unigram precision (single words)',
      tokens(score.p1.grams, 'Summary words', score.p1.marks), legend(),
      clipTable(score.p1, 'Unigram matches with clipping'),
      element('p', precisionLine(score.p1), 'bleu-formula'));
    section('3. Bigram precision (word pairs)',
      tokens(score.p2.grams, 'Summary word pairs', score.p2.marks),
      clipTable(score.p2, 'Bigram matches with clipping'),
      element('p', precisionLine(score.p2), 'bleu-formula'));
    section('4. Brevity penalty', element('p', brevityLine(score), 'bleu-formula'));
    section('5. Combine into BLEU-2', element('p', bleuLine(score), 'bleu-formula'), scoreBadge(score));
    return block;
  }

  window.BleuViews = {element, format, tokens, legend, clipTable, precisionLine, brevityLine, bleuLine, scoreBadge, breakdown};
})();
