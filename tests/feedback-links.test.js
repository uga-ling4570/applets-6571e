'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../docs', file), 'utf8');
const published = 'https://uga-ling4570.github.io/applets-6571e/';

test('listed 6571E activities prefill the correct GitHub issue and published page', () => {
  // The helpers and the two embedded decoder demonstrations have no feedback card.
  const mini = new Set(['module_8/8A_RNN_decoder.html', 'module_9/9B_Transformer_decoder.html']);
  const pages = [...read('index.html').matchAll(/\bhref=["']((?:module_\d+|template)\/[^"'?#]+\.html)["']/gi)];
  assert.ok(pages.length > mini.size, 'Expected local activity links in the directory');
  for (const [, file] of pages) {
    if (mini.has(file)) continue;
    const html = read(file);
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1].trim().replaceAll('&amp;', '&');
    assert.ok(title, file);
    const links = [...html.matchAll(/<a\b[^>]*\bapplet-feedback-card__button\b[^>]*>/gi)];
    assert.equal(links.length, 1, file);
    const href = links[0][0].match(/\bhref=["']([^"']+)["']/i)?.[1];
    assert.ok(href, file);
    const url = new URL(href.replaceAll('&amp;', '&'));
    assert.equal(url.origin + url.pathname, 'https://github.com/uga-ling4570/applets-6571e/issues/new', file);
    assert.equal(url.searchParams.get('template'), 'applet-feedback.yml', file);
    assert.equal(url.searchParams.get('title'), '[Applet feedback] ' + title, file);
    assert.equal(url.searchParams.get('applet'), title, file);
    assert.equal(url.searchParams.get('source-url'), published + file, file);
  }
});
