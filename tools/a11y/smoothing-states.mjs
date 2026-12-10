import assert from 'node:assert/strict';

const observed = {language: '6', speech: '3', syntax: '1', meaning: '0'};
const modeNames = ['tutorial', 'exercise', 'exploration'];

async function checkMode(page, selected) {
  for (const name of modeNames) {
    const control = page.locator(`.mode-switch button[data-mode="${name}"]`);
    assert.equal(await control.isEnabled(), true, `The ${name} mode must remain available.`);
    assert.equal(await control.getAttribute('aria-pressed'), String(name === selected));
    assert.equal(await page.locator(`#mode-${name}`).isVisible(), name === selected);
  }
}

async function openMode(page, name) {
  await page.locator(`.mode-switch button[data-mode="${name}"]`).click();
  await checkMode(page, name);
}

export async function checkSmoothingStart(page) {
  await checkMode(page, 'tutorial');
  const tutorial = page.locator('#tutorial-body');
  assert.equal(await tutorial.locator('.step-counter').innerText(), 'Step 1 of 6');
  assert.equal(await tutorial.getByRole('button', {name: 'Back'}).isDisabled(), true);
  assert.equal(await tutorial.locator('input,table,figure').count(), 0);
  for (const [word, count] of Object.entries(observed)) {
    assert.equal(await page.locator('#count-' + word).inputValue(), count);
    const row = tutorial.locator('.calculation-list li').filter({hasText: word});
    assert.match(await row.innerText(), new RegExp('\\b' + count + '\\b'));
  }
  assert.equal(await page.locator('#exercise-0-answer-0').inputValue(), '');
}

export async function checkSmoothingReset(page) {
  await checkSmoothingStart(page);
  assert.equal(await page.locator('#exercise-body input[aria-invalid="true"]').count(), 0);
  assert.equal(await page.locator('#exercise-body table').count(), 0);
  assert.equal(await page.locator('#error').textContent(), '');
}

async function fillAnswers(page, stage, values) {
  for (const [index, text] of values.entries()) {
    await page.locator(`#exercise-${stage}-answer-${index}`).fill(text);
  }
}

export function lessonStates(page) {
  const tutorial = page.locator('#tutorial-body');
  const exercise = page.locator('#exercise-body');
  const next = tutorial.getByRole('button', {name: 'Next', exact: true});
  const check = exercise.getByRole('button', {name: 'Check this step'});
  const states = [
    ['free-mode-switching', async () => {
      await openMode(page, 'exercise');
      await page.locator('#exercise-0-answer-0').fill('5');
      await openMode(page, 'exploration');
      await openMode(page, 'exercise');
      assert.equal(await page.locator('#exercise-0-answer-0').inputValue(), '5');
      await openMode(page, 'tutorial');
    }]
  ];

  for (let step = 2; step <= 6; step++) {
    states.push(['tutorial-step-' + step, async () => {
      await next.click();
      assert.equal(await tutorial.locator('.step-counter').innerText(), `Step ${step} of 6`);
      assert.equal(await tutorial.locator('.step-heading').evaluate(node => node === document.activeElement), true);
      assert.equal(await tutorial.locator('input').count(), 0);
      assert.equal(await tutorial.locator('figure .comparison-words li').count(), step === 4 ? 4 : 0);
      assert.equal(await tutorial.locator('table tbody tr').count(), step === 6 ? 4 : 0);
      if (step === 3) {
        await tutorial.getByRole('button', {name: 'Back'}).click();
        assert.equal(await tutorial.locator('.step-counter').innerText(), 'Step 2 of 6');
        await next.click();
        assert.match(await tutorial.locator('.stage-content').innerText(), /10 \+ 1 × 4 = 14/);
      }
      if (step === 5) assert.match(await tutorial.locator('.stage-content').innerText(), /10 × \(1\/14\) ≈ 0\.71/);
    }]);
  }

  states.push(
    ['calculation-retry', async () => {
      await tutorial.getByRole('button', {name: 'Try the exercise'}).click();
      await checkMode(page, 'exercise');
      const first = page.locator('#exercise-0-answer-0');
      assert.equal(await first.inputValue(), '5');
      await fillAnswers(page, 0, ['5', '1.5', '0.5', '7.5']);
      await check.click();
      assert.equal(await first.getAttribute('aria-invalid'), 'true');
      assert.equal(await first.evaluate(node => node === document.activeElement), true);
      const hint = await page.locator('#exercise-0-answer-0-feedback').innerText();
      const format = await page.locator('#exercise-answer-format').innerText();
      assert.ok(hint);
      assert.equal(await first.getAttribute('aria-describedby'), 'exercise-0-answer-0-feedback exercise-answer-format');
      await first.press('Enter');
      assert.ok((await exercise.getByRole('status').innerText()).startsWith(hint + ' ' + format));
      assert.equal(await page.locator('#exercise-0-answer-1').getAttribute('aria-invalid'), 'false');
      assert.equal(await exercise.locator('table').count(), 0);
      await openMode(page, 'exploration');
      await openMode(page, 'exercise');
      assert.equal(await first.inputValue(), '5');
      assert.equal(await first.getAttribute('aria-invalid'), 'true');
    }],
    ['calculation-counts', async () => {
      await page.locator('#exercise-0-answer-0').fill('11/2');
      await check.click();
      assert.ok(await exercise.getByRole('button', {name: 'Continue to percentages'}).isVisible());
      assert.equal(await exercise.locator('table').count(), 0);
    }],
    ['calculation-percentages', async () => {
      await exercise.getByRole('button', {name: 'Continue to percentages'}).click();
      assert.equal(await exercise.locator('figure,table').count(), 0);
      await fillAnswers(page, 1, ['83.33%', '11/15', '1/6', '20', '0%', '6.67']);
      await check.click();
      assert.equal(await exercise.locator('figure .comparison-words li').count(), 3);
      assert.equal(await exercise.locator('table').count(), 0);
    }],
    ['calculation-reconstituted', async () => {
      await exercise.getByRole('button', {name: 'Continue to reconstituted counts'}).click();
      await fillAnswers(page, 2, ['4.4', '1.2', '0.4']);
      await check.click();
      assert.ok(await exercise.getByRole('button', {name: 'See the full calculation'}).isVisible());
      assert.equal(await exercise.locator('table').count(), 0);
    }],
    ['calculation-summary', async () => {
      await exercise.getByRole('button', {name: 'See the full calculation'}).click();
      const counts = await exercise.locator('tbody tr td:last-child').allTextContents();
      assert.deepEqual(counts, ['4.4', '1.2', '0.4']);
    }],
    ['exploration-counts', async () => {
      await openMode(page, 'exploration');
      assert.equal(await page.locator('#edit-counts').evaluate(node => node.open), false);
      await page.locator('#edit-counts summary').click();
      await page.locator('#count-language').fill('3');
      await page.locator('[data-alpha="1"]').click();
      const chart = page.locator('#probability-charts .comparison-words li');
      assert.equal(await chart.count(), 4);
      for (const [index, word] of Object.keys(observed).entries()) {
        const row = chart.nth(index);
        assert.equal(await row.locator('strong').innerText(), word);
        assert.equal(await row.locator('.comparison-line').count(), 2);
        assert.match(await row.innerText(), /Original/);
        assert.match(await row.innerText(), /Smoothed/);
      }
      const values = row => row.locator('.comparison-value').allTextContents();
      assert.deepEqual(await values(chart.first()), ['42.86%', '36.36%']);
      assert.match(await chart.first().locator('.comparison-change').innerText(), /Decrease/);
      assert.deepEqual(await values(chart.last()), ['0.00%', '9.09%']);
      assert.match(await chart.last().locator('.comparison-change').innerText(), /Increase/);
      await page.locator('#word-selection').selectOption('meaning');
      await openMode(page, 'exercise');
      assert.equal(await exercise.locator('table tbody tr').count(), 3);
      await openMode(page, 'exploration');
      assert.equal(await page.locator('#count-language').inputValue(), '3');
      assert.equal(await page.locator('#word-selection').inputValue(), 'meaning');
    }]
  );
  return states;
}
