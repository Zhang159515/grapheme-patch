const fs = require('node:fs');
const shell = fs.readFileSync('demos/grapheme.html', 'utf8');
const engine = fs.readFileSync('javascript/diff_match_patch.js', 'utf8');
const ref = '<script src="../javascript/diff_match_patch.js"></script>';
if (!shell.includes(ref) || /<\/script/i.test(engine)) throw new Error('Cannot inline browser build');
fs.writeFileSync('docs/index.html', shell.replace(ref, () => '<script>' + engine + '</script>'));
