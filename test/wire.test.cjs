'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const file of ['diff_match_patch_uncompressed.js', 'diff_match_patch.js']) {
  const DMP = require('../javascript/' + file).diff_match_patch;
  const dmp = new DMP();

  test(file + ' / CRLF and a file BOM preserve encoded document line breaks', () => {
    const before = 'A\r\n' + '.'.repeat(40) + '🧮 old';
    const after = 'B\n' + '.'.repeat(40) + '🧮 new\r\n\uFEFF';
    const patches = dmp.patch_make(before, after);
    assert.equal(patches.length, 2);
    const wire = dmp.patch_toText(patches);
    assert.ok(wire.includes('%0D%0A'));
    assert.ok(wire.includes('%EF%BB%BF'));
    for (const text of [
      wire,
      wire.replaceAll('\n', '\r\n'),
      '\uFEFF' + wire.replaceAll('\n', '\r\n'),
      '\uFEFF' + wire.trimEnd().replace('\n', '\r\n')
    ]) {
      const parsed = dmp.patch_fromText(text);
      assert.equal(dmp.patch_toText(parsed), wire);
      assert.deepEqual(dmp.patch_applyExact(parsed, before), {ok:true, text:after});
    }
  });

  test(file + ' / whitespace in the edit itself is significant', () => {
    const wire = '@@ -1 +1,3 @@\r\n-x\r\n+ y \r\n';
    const edits = dmp.patch_fromText(wire);
    assert.deepEqual(dmp.patch_applyExact(edits, 'x'), {ok:true, text:' y '});
    assert.equal(dmp.patch_toText(edits), '@@ -1 +1,3 @@\n-x\n+ y \n');
  });

  test(file + ' / syntax errors locate the bad line without disclosing either line', () => {
    for (const [text, line, kind] of [
      ['private-header', 1, 'Invalid patch string'],
      ['@@ -1 +1 @@\r\n-private-old\r\n+%zz-private-new', 3, 'Illegal escape'],
      ['@@ -1 +1 @@\n-private-old\n!private-mode', 3, 'Invalid patch mode'],
      ['@@ -1 +1 @@\n-a\n+b\n@@ private-header', 4, 'Invalid patch string']
    ]) {
      assert.throws(() => dmp.patch_fromText(text), error => {
        assert.equal(error.lineNumber, line);
        assert.ok(error.message.startsWith(kind));
        assert.ok(error.message.endsWith('line ' + line));
        assert.doesNotMatch(error.message, /private/);
        return true;
      });
    }
  });
}
