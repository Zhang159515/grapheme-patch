'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dmp = new (require('..'))();

test('a JSON archive of revisions can safely be exported as wire text', () => {
  const versions = ['草稿','草稿 📎','草稿 📃','终稿 📃',''];
  let value = versions[0];
  for (const next of versions.slice(1)) {
    const saved = JSON.stringify(dmp.patch_make(value, next));
    const wire = dmp.patch_toText(JSON.parse(saved));
    assert.ok(wire.startsWith('@@'));
    const restored = dmp.patch_fromText(wire);
    assert.deepEqual(dmp.patch_applyExact(restored, value), {ok:true, text:next});
    value = next;
  }
});

test('old 1.0.5 patches with half an emoji inside an equality are recoverable', () => {
  const saved = [{diffs:[[0,'\ud83c'],[-1,'\udd71'],[1,'\udd70']], start1:0, start2:0, length1:2, length2:2}];
  const wire = dmp.patch_toText(saved);
  assert.deepEqual(dmp.patch_applyExact(dmp.patch_fromText(wire), '🅱'), {ok:true, text:'🅰'});
  assert.equal(saved[0].diffs[0][1], '\ud83c');
});

test('recover a clipped context on either side only with the source revision', () => {
  for (const [before, after, hunk] of [
    ['🧮 **a', '🧮 **', {diffs:[[0,'\uddee **'],[-1,'a']],start1:1,start2:1,length1:5,length2:4}],
    ['a** 🧮', '** 🧮', {diffs:[[-1,'a'],[0,'** \ud83e']],start1:0,start2:0,length1:5,length2:4}]
  ]) {
    const json = JSON.stringify([hunk]);
    assert.throws(() => dmp.patch_fromJSON(json), /Incomplete Unicode/);
    assert.throws(() => dmp.patch_fromJSON(json, 'unrelated'), /conflict/);
    const repaired = dmp.patch_fromJSON(json, before);
    const restored = dmp.patch_fromText(dmp.patch_toText(repaired));
    assert.deepEqual(dmp.patch_applyExact(restored, before), {ok:true, text:after});
  }
});

test('malformed input fails before exporting invalid patch text', () => {
  assert.throws(() => dmp.patch_fromJSON('{}'), TypeError);
  assert.throws(() => dmp.patch_fromJSON([{}]), TypeError);
  const p = dmp.patch_make('x','y');
  p[0].length1++;
  assert.throws(() => dmp.patch_fromJSON(p), /lengths/);
});
