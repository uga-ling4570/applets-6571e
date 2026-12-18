(() => {
  'use strict';

  function element(tagName, text, className) {
    const node = document.createElement(tagName);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  const count = value => value === null ? 'Undefined' : String(Number(value.toFixed(4)));
  function percent(value) {
    if (value === null) return 'Undefined';
    const rounded = (value * 100).toFixed(2);
    if (value > 0 && rounded === '0.00') return '<0.005%';
    if (value < 1 && rounded === '100.00') return '≥99.995%';
    return rounded + '%';
  }

  function changeLabel(delta) {
    if (delta === null) return 'Change undefined';
    if (delta === 0) return 'Unchanged';
    const points = Math.abs(delta) * 100;
    const direction = delta > 0 ? 'Increase' : 'Decrease';
    if (points < 0.005) return `${direction} of less than 0.01 percentage point`;
    const sign = delta > 0 ? '+' : '−';
    return `${direction} (${sign}${points.toFixed(2)} percentage points)`;
  }

  function bar(label, probability, className) {
    const line = element('div', undefined, 'comparison-line');
    const track = element('span', undefined, 'comparison-track');
    track.setAttribute('aria-hidden', 'true');
    if (probability !== null) {
      const fill = element('span', undefined, `comparison-fill ${className}`);
      fill.style.width = `${probability * 100}%`;
      track.append(fill);
    }
    line.append(element('span', label), track, element('span', percent(probability), 'comparison-value'));
    return line;
  }

  function comparison(distribution) {
    const figure = element('figure', undefined, 'word-comparison');
    figure.append(element('figcaption', 'Original and smoothed probabilities on a 0–100% scale'));
    const words = element('ul', undefined, 'comparison-words');
    for (const row of distribution.rows) {
      const item = element('li');
      const heading = element('div', undefined, 'comparison-heading');
      heading.append(element('strong', row.word), element('span', changeLabel(row.delta), 'comparison-change'));
      item.append(heading, bar('Original', row.mle, 'original'), bar('Smoothed', row.smoothed, 'smoothed'));
      words.append(item);
    }
    figure.append(words);
    return figure;
  }

  function tableRow(label, values) {
    const row = element('tr');
    const heading = element('th', label);
    heading.scope = 'row';
    row.append(heading);
    for (const value of values) row.append(element('td', value));
    return row;
  }

  function summary(distribution, caption = 'Calculation summary by word') {
    const block = element('div', undefined, 'smoothing-summary');
    const hint = element('p', 'On a narrow screen, scroll the table sideways to read all columns.', 'smoothing-table-hint smoothing-copy');
    const scroll = element('div', undefined, 'smoothing-table-scroll');
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', `${caption}. Scroll horizontally to view all columns.`);
    scroll.tabIndex = 0;
    const table = element('table', undefined, 'smoothing-table');
    table.createCaption().append(element('span', caption));
    const header = table.createTHead().insertRow();
    for (const label of ['Word', 'Observed count', 'Count + α', 'Original (MLE)', 'Smoothed', 'Reconstituted count (N × Pα)']) {
      const cell = element('th', label);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const row of distribution.rows) {
      body.append(tableRow(row.word, [count(row.count), count(row.pseudoCount), percent(row.mle),
        percent(row.smoothed), count(row.reconstitutedCount)]));
    }
    const {total, denominator, mleDefined} = distribution;
    table.createTFoot().append(tableRow('Total', [
      count(total), count(denominator), percent(mleDefined ? 1 : null),
      percent(denominator > 0 ? 1 : null), count(denominator > 0 ? total : null),
    ]));
    scroll.append(table);
    block.append(hint, scroll, element('p', 'Values are rounded for display. Calculations use full precision.', 'summary-note'));
    return block;
  }

  const views = {comparison, summary, percent};
  if (typeof module === 'object' && module.exports) module.exports = views;
  else window.SmoothingViews = views;
})();
