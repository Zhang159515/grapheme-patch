'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DMP = require('..');
const dmp = new DMP();

function check(a, b, graphemes = false) {
  const diffs = graphemes ? dmp.diff_graphemes(a, b) : dmp.diff_main(a, b);
  assert.equal(dmp.diff_text1(diffs), a);
  assert.equal(dmp.diff_text2(diffs), b);
  for (const [, text] of diffs) assert.doesNotMatch(text, /[\uD800-\uDFFF]/u);
  assert.deepEqual(dmp.diff_fromDelta(a, dmp.diff_toDelta(diffs)), diffs);
  const patches = graphemes ? dmp.patch_make(a, diffs) : dmp.patch_make(a, b);
  const wire = dmp.patch_toText(patches);
  const restored = dmp.patch_fromText(wire);
  const [value, flags] = dmp.patch_apply(restored, a);
  assert.equal(value, b);
  assert.ok(flags.every(Boolean));
  assert.deepEqual(dmp.patch_applyExact(restored, a), {ok: true, text: b});
  assert.equal(dmp.patch_toText(restored), wire);
  return diffs;
}

test('npm constructor and numeric operation constants', () => {
  assert.equal(DMP, DMP.diff_match_patch);
  assert.deepEqual([DMP.DIFF_DELETE, DMP.DIFF_EQUAL, DMP.DIFF_INSERT], [-1, 0, 1]);
});
test('issue 149: context may cut either side of a pair', () => {
  for (const [a,b] of [['🧮 **a', '🧮 **'], ['a** 🧮','** 🧮'], ['𠮷123a456𠮷', '𠮷123b456𠮷']]) {
    check(a, b);
    check(b, a);
  }
});
test('issues 59 and 68: shared high and shared low halves', () => {
  for (const [a,b] of [['🅱','🅰'], ['😄','😃'], ['𐀀','𐐀'], ['🥦A𠮷','👀A𠮸']]) {
    check(a, b);
    for (const method of ['diff_cleanupMerge', 'diff_cleanupSemantic',
                          'diff_cleanupSemanticLossless', 'diff_cleanupEfficiency']) {
      const diff = dmp.diff_main(a, b);
      dmp[method](diff);
      assert.equal(dmp.diff_text1(diff), a);
      assert.equal(dmp.diff_text2(diff), b);
      for (const [,text] of diff) assert.doesNotMatch(text, /[\uD800-\uDFFF]/u);
    }
  }
});
test('precomputed legacy diff with a split pair is not mutated', () => {
  const split = [[0, '\ud83d'], [-1, '\ude04'], [1, '\ude03']];
  const copy = JSON.stringify(split);
  const patches = dmp.patch_make(split);
  assert.equal(dmp.patch_applyExact(patches, '😄').text, '😃');
  assert.ok(dmp.patch_toText(patches));
  assert.ok(dmp.diff_toDelta(split));
  assert.equal(JSON.stringify(split), copy);
});
test('grapheme comparisons preserve complete visible clusters', () => {
  for (const [a, b] of [['👨‍👧','👨‍👦'], ['👍🏻','👍🏿'], ['🇨🇳','🇨🇦'], ['e\u0301','e'], ['\r\n','\n']]) {
    assert.deepEqual(check('X' + a, 'X' + b, true), [[0,'X'],[-1,a],[1,b]]);
  }
});
test('long repeated lines, escapes and large patches', () => {
  const lines = '🧑🏽‍💻 𠮷\n'.repeat(95);
  check(lines + '😄', lines + '😃\n');
  check('a'.repeat(60) + '🧶'.repeat(30), 'b'.repeat(63) + '💡'.repeat(32));
  check('甲#\t?% +\r\n', '乙?%2B\u0000');
  const patches = dmp.patch_make('a' + '💡'.repeat(29) + 'b', 'abc');
  dmp.patch_addPadding(patches);
  dmp.patch_splitMax(patches);
  assert.ok(dmp.patch_toText(patches));
});
test('exact replay rolls back the first successful hunk on later conflict', () => {
  const a = 'aa X ' + '.'.repeat(35) + ' Y bb';
  const b = a.replace('X', '💡x').replace('Y', '🚀');
  const patches = dmp.patch_make(a,b);
  assert.equal(patches.length, 2);
  const changed = a.replace('Y', 'Z');
  const conflict = dmp.patch_applyExact(patches, changed);
  assert.deepEqual(conflict, {ok:false, text: changed, index:1, offset:patches[1].start2, reason:'context'});
  assert.deepEqual(dmp.patch_applyExact(patches, a), {ok:true, text:b});
});
test('exact replay rejects invalid lengths, operations and broken pair boundaries', () => {
  for (const [key, value, reason] of [['length1',-1,'length'], ['start2',-1,'offset'], ['diffs',[[7,'x']],'operation']]) {
    const patches = dmp.patch_make('x','y');
    patches[0][key] = value;
    assert.equal(dmp.patch_applyExact(patches, 'x')[ 'reason' ], reason);
  }
  const insert = dmp.patch_make('', 'x');
  insert[0].start2 = 1;
  assert.equal(dmp.patch_applyExact(insert, '🧭').reason, 'unicode');
});
test('2,000 deterministic randomized delta and patch round trips', () => {
  let seed = 314159;
  function pick(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) % n;
  }
  const pool = ['a', 'b', ' ', '\n', '\r', '%','𐀀','𐐀','💡','🧭','🤔','🇨🇳','👩🏽‍💻','汉','\u0301'];
  const sample = n => Array.from({length: pick(n)}, () => pool[pick(pool.length)]).join('');
  for (let i=0; i < 2000; i++) {
    const prefix = sample(12), suffix = sample(12), inner = sample(22);
    const a = prefix + sample(19) + inner + sample(14) + suffix;
    const b = prefix + sample(19) + inner + sample(14) + suffix;
    try { check(a, b, i % 3 === 0); }
    catch (error) { throw new Error(JSON.stringify({i, a, b}), {cause:error}); }
  }
});

test('strict replay always requires an array and a receiving string', () => {
  assert.throws(() => dmp.patch_applyExact(null, 'doc'), /patch array/);
  for (const value of [undefined, null, 42, {}]) {
    assert.throws(() => dmp.patch_applyExact([], value), /receiving string/);
  }
});
test('malformed or sparse late hunks cannot leave a partial edit', () => {
  const head = dmp.patch_make('a', 'b')[0];
  for (const diffs of [new Array(1), [{0: 1, 1: 'c'}], [[1,'c','extra']]]) {
    const bad = {start1:0, start2:0, length1:0, length2:1, diffs};
    assert.throws(() => dmp.patch_fromJSON([bad]), /Invalid patch/);
    assert.deepEqual(dmp.patch_applyExact([head,bad], 'a'),
      {ok:false, text:'a', index:1, offset:0, reason:'operation'});
  }
  assert.deepEqual(dmp.patch_applyExact([head, null], 'a'),
    {ok:false, text:'a', index:1, offset:null, reason:'operation'});
});
