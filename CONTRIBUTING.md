# Contributing to Grapheme Patch

This fork focuses on JavaScript. Please include a minimal pair of synthetic strings, your runtime version and the method that produced the unexpected result. For historical patches, redact all personal data and preserve the original UTF-16 boundaries in the example.

Edit the uncompressed source, add a regression test under `test/`, then run `npm ci --ignore-scripts`, `npm run build` and `npm test`. Include the rebuilt browser file and standalone demo when changing the engine. Preserve the upstream license and attribution.

This guide describes contributions to this independent fork. The [original Google contribution guide](https://github.com/google/diff-match-patch/blob/62f2e689f498f9c92dbc588c58750addec9b1654/CONTRIBUTING.md) documents the upstream CLA process.
