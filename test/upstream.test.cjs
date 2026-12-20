'use strict';
// Run the archived browser assertions unmodified in an isolated global scope.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { join } = require('node:path');

for (const build of ['diff_match_patch_uncompressed.js', 'diff_match_patch.js']) {
  const context = vm.createContext({
    assertEquals(...args) {
      const [actual, expected, message] = args.reverse();
      assert.equal(actual, expected, message);
    },
    assertTrue(value) { assert.ok(value); }
  });
  for (const file of [build, 'tests/diff_match_patch_test.js']) {
    const src = fs.readFileSync(join(__dirname, '../javascript', file), 'utf8');
    vm.runInContext(src, context, { filename: file });
  }
  const cases = Object.keys(context).filter(name => /^test[A-Z]/.test(name));
  assert.ok(cases.length >= 25);
  for (const name of cases) test(build + ' / ' + name, () => context[name]());
}
