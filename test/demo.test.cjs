'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Run the demo's own input and button handlers with the real patch engine.
// Only model the form controls here. Rendering is independent of draft state.
const html = readFileSync(join(__dirname, '../demos/grapheme.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
function openDemo(hash = '#conflict') {
  const elements = new Map();
  function element() {
    return Object.assign(new EventTarget(), {
      value: '', textContent: '', append() {}, replaceChildren() {},
      setAttribute(key, value) { this[key] = value; }
    });
  }
  function select(key) {
    if (!elements.has(key)) elements.set(key, element());
    return elements.get(key);
  }
  const buttons = Array.from(html.matchAll(/<button data-i="(\d+)"/g), ([,i]) => {
    const button = select('[data-i="' + i + '"]');
    button.dataset = {i};
    return button;
  });
  const document = {
    documentElement: element(), createElement: element, createDocumentFragment: element,
    getElementById: id => select('#' + id), querySelector: select,
    querySelectorAll: selector => {
      assert.equal(selector, 'nav button');
      return buttons;
    }
  };
  select('#cluster').checked = true;
  vm.runInNewContext(script, {
    document, location: {hash}, navigator: {language: 'en'}, TextEncoder,
    diff_match_patch: require('..')
  }, {filename: 'grapheme.html'});
  return {
    edit(id, value) {
      const field = select('#' + id);
      field.value = value;
      field.dispatchEvent(new Event('input'));
      field.oninput();
    },
    click: id => select('#' + id).onclick(),
    choose: i => buttons[i].onclick(),
    values: () => ['before','after','current'].map(id => select('#' + id).value),
    status: () => select('#status').textContent
  };
}

test('reselecting the active example leaves a pending edit alone', () => {
  const page = openDemo();
  page.edit('current', 'My draft 👩🏾‍💻');
  const pending = page.status();
  page.choose(3);
  assert.equal(page.values()[2], 'My draft 👩🏾‍💻');
  assert.equal(page.status(), pending);
});

test('each example keeps all three fields, including an empty receiving draft', () => {
  const page = openDemo('');
  for (const i of [0, 1, 2, 3]) {
    page.choose(i);
    page.edit('before', 'Old ' + i);
    page.edit('after', 'New ' + i);
    page.edit('current', i ? 'Mine ' + i : '');
  }
  for (const i of [2, 1, 3, 0]) {
    page.choose(i);
    assert.deepEqual(page.values(), ['Old ' + i, 'New ' + i, i ? 'Mine ' + i : '']);
  }
});

test('an independent draft can equal Before until the user explicitly restores it', () => {
  const page = openDemo('');
  page.edit('before', 'Same');
  page.edit('current', 'Same');
  page.choose(1);
  page.choose(0);
  page.edit('before', 'Different');
  assert.equal(page.values()[2], 'Same');
  page.click('reset');
  page.choose(3);
  page.choose(0);
  page.edit('before', 'Following again');
  assert.equal(page.values()[2], 'Following again');
});

test('language switches translate untouched samples and preserve edited ones', () => {
  const page = openDemo();
  page.edit('after', 'New text 🚀');
  const edited = page.values();
  page.choose(0);
  page.click('lang');
  assert.match(page.values()[0], /早班交接/);
  page.choose(3);
  assert.deepEqual(page.values(), edited);
  page.click('lang');
  assert.deepEqual(page.values(), edited);
  assert.notDeepEqual(openDemo().values(), edited);
});

test('restoring the unedited conflict sample keeps it in sync across languages', () => {
  const page = openDemo();
  assert.match(page.status(), /Conflict in hunk 2/);
  page.click('reset');
  page.choose(0);
  page.click('lang');
  page.choose(3);
  const [before, after, current] = page.values();
  assert.match(before, /周一/);
  assert.equal(current, before);
  assert.ok(page.status().includes(after));
});

test('returning to a draft recomputes its own conflict and leaves other drafts alone', () => {
  const page = openDemo();
  page.edit('before', 'Draft 👩🏻‍💻');
  page.edit('after', 'Draft 👩🏽‍💻');
  page.edit('current', 'Draft 👩🏾‍💻');
  page.click('apply');
  const conflict = page.status();
  assert.match(conflict, /Conflict in hunk 1/);
  page.choose(1);
  page.edit('before', 'Local draft');
  page.choose(3);
  assert.equal(page.status(), conflict);
  page.click('reset');
  assert.ok(page.status().includes('Draft 👩🏽‍💻'));
  page.choose(1);
  assert.equal(page.values()[2], 'Local draft');
});
