<p align="center">
  <img src="docs/replay.svg" width="900" alt="Grapheme Patch. If the second edit conflicts, strict replay keeps the original text.">
</p>

# Grapheme Patch

Compare visible characters, export old revision histories and apply text edits atomically in JavaScript.

[**See a conflict**](https://zhang159515.github.io/grapheme-patch/#conflict) · [Compare emoji](https://zhang159515.github.io/grapheme-patch/) · [Offline demo](#try-it) · [Recover saved patches](#recover-saved-patches) · [Regression tests](test) · [中文说明](README.zh-CN.md) · [Report a problem](https://github.com/Zhang159515/grapheme-patch/issues/new)

A maintenance fork of [Google’s archived diff-match-patch](https://github.com/google/diff-match-patch/tree/62f2e689f498f9c92dbc588c58750addec9b1654). The algorithm changes cover JavaScript only. The original ports and [reference notes](UPSTREAM.md) remain available.

## What changes

| Input | Original JavaScript | This fork |
| --- | --- | --- |
| Replace 🅱 with 🅰 | Patch export throws `URIError` | A patch that round-trips |
| Remove the last `a` in `🧮 **a` | The context starts inside the emoji | Context includes the full pair |
| Change 👩🏻‍💻 to 👩🏽‍💻 | A code-unit diff may split the visible character | `diff_graphemes` returns a complete deletion and insertion |
| A collaborator changed the second hunk | Fuzzy replay can apply individual hunks | `patch_applyExact` returns the original on any conflict |
| A patch file was saved with Windows line endings | The header fails to parse | Import LF or CRLF, preserving line breaks inside edits |

See [upstream #59](https://github.com/google/diff-match-patch/issues/59), [#68](https://github.com/google/diff-match-patch/issues/68) and [#149](https://github.com/google/diff-match-patch/issues/149).

## Try it

[Simulate a conflict](https://zhang159515.github.io/grapheme-patch/#conflict). The second edit collides with a collaborator’s change. Compare their edits with the original below the conflict message.

Change the name in **Receiving text**, switch to **Skin tones**, then return to **Editing conflict**. Your three fields are still there. Each example keeps a separate draft in memory until you reload the page. **Restore original** makes **Receiving text** follow **Before** again for just that example. All text stays in your browser.

Save the [single HTML file](docs/index.html) with GitHub’s **Download raw file** button and open it in a browser. You can also open `demos/grapheme.html` in a local checkout. The offline file uses the same engine.

For Node.js, run this inside the checkout. There are no runtime dependencies.

```js
const DiffMatchPatch = require('.');
const dmp = new DiffMatchPatch();
const before = 'Review 👩🏻‍💻';
const after = 'Review 👩🏽‍💻';
const diff = dmp.diff_graphemes(before, after);
const wire = dmp.patch_toText(dmp.patch_make(before, diff));
const result = dmp.patch_applyExact(dmp.patch_fromText(wire), before);
console.log(result); // { ok: true, text: 'Review 👩🏽‍💻' }
```

In a sibling project, run `npm install --install-links --ignore-scripts ../grapheme-patch` and import `@zhang159515/grapheme-patch`. The package is distributed from source.

## Fix `URIError: URI malformed` when exporting a patch

Deleting the final letter in `🧮 **a` can make the original JavaScript library start a patch halfway through the emoji. Calling `patch_toText` then fails in `encodeURI` ([upstream #149](https://github.com/google/diff-match-patch/issues/149)). Run this example from the repository root to check the full export and import cycle.

```js
const Patch = require('.');
const editor = new Patch();
const original = '🧮 **a';
const encoded = editor.patch_toText(editor.patch_make(original, '🧮 **'));
const importedPatch = editor.patch_fromText(encoded);
console.log(editor.patch_applyExact(importedPatch, original)); // { ok: true, text: '🧮 **' }
```

## Import a patch file

`patch_fromText` accepts LF, CRLF, mixed record separators and an optional leading BOM. Encoded line breaks such as `%0D%0A` still belong to the document. Exports use LF. Header, operation and URI syntax errors include a one-based `error.lineNumber` without echoing the patch contents.

```js
const windowsFile = wire.replaceAll('\n', '\r\n');
const edits = dmp.patch_fromText(windowsFile);
console.log(dmp.patch_applyExact(edits, before).text === after); // true
```

## Recover saved patches

Persisting patch objects in JSON loses their methods. An old patch can also store just half an emoji at the boundary of a hunk. Both appear in real revision workflows. See [Joplin’s revision model](https://github.com/laurent22/joplin/blob/dev/packages/lib/models/Revision.ts) for an example of text and JSON storage.

```js
const saved = JSON.stringify(dmp.patch_make(before, after));
const restored = dmp.patch_fromJSON(saved, before);
console.log(dmp.patch_toText(restored));
```

`patch_fromJSON` accepts a JSON string or parsed array. It restores patch methods, checks lengths and joins split surrogate pairs. Supply the original revision for clipped outer context. Missing context or conflicting source text raises an error. See [fixtures from the legacy format](test/revisions.test.cjs).

## Choose an API

- `diff_main` keeps the classic interface. On well-formed strings, it repairs boundaries between the two code units of a surrogate pair.
- `diff_graphemes` uses `Intl.Segmenter` and supports up to 63,488 distinct clusters per comparison. Text remains unnormalized. Pass the resulting tuples directly into `patch_make(before, diff)`.
- `patch_applyExact` checks each hunk at its rolling `start2` offset. A conflict returns `{ok:false, text, index, offset, reason}`. The index and UTF-16 offset start at zero. A successful result means the recorded contexts matched. Uncovered text can still differ, and pure insertions can have no source context. Use a revision ID when the whole document must match. Pass an array and a receiving string or the call throws a TypeError. A malformed hunk returns a conflict, with a null offset if the hunk is missing.
- `patch_apply` retains the original fuzzy behavior and returns per-hunk flags. Check them before using the result.

Patch offsets and delta lengths use JavaScript UTF-16 units. Other language ports may count bytes or code points. Malformed strings containing isolated surrogate halves cannot always be serialized. Grapheme-aware comparisons require a runtime with `Intl.Segmenter`.

## Verify

```sh
npm ci --ignore-scripts
npm run build
npm test
```

The tests run the original JavaScript harness against both builds, plus Unicode, conflict and revision cases. A deterministic round-trip test generates 2,000 input pairs. Edit [the uncompressed source](javascript/diff_match_patch_uncompressed.js), then rebuild the browser file.

[Apache 2.0](LICENSE) · [Original authors](AUTHORS) · [Contribution notes](CONTRIBUTING.md)
