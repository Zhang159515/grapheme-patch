# Grapheme Patch · 文字补丁

[English](README.md) · [在线试用](https://zhang159515.github.io/grapheme-patch/) · [直接模拟多人冲突](https://zhang159515.github.io/grapheme-patch/#conflict) · [回归测试](test) · [试用反馈](https://github.com/Zhang159515/grapheme-patch/issues/new)

这是 Google 已归档项目 [diff-match-patch](https://github.com/google/diff-match-patch) 的 JavaScript 维护分支。原始语言版本和许可信息均保留。

## 什么时候有用

编辑器记录修订时，把 🅱 改成 🅰，原版可能在导出补丁时抛出 `URIError`。这个版本会保留完整字符。

打开[多人编辑冲突](https://zhang159515.github.io/grapheme-patch/#conflict)，或在下载的仓库中打开 `docs/index.html`，选择“多人编辑冲突”。第二处修改会遇到别人已经改过的联系人。冲突提示下方显示接收方改过的内容。

在“接收方当前文本”里改一下联系人，切到“表情与肤色”，再回到“多人编辑冲突”。三栏内容都会保留。每个示例的草稿只存在当前页面的内存中，刷新页面后清空。点击“恢复为修改前”，只有当前示例的接收方文本会重新跟随“修改前”。

## 最小示例

在仓库目录下用 Node.js 运行，不需要安装运行时依赖。

```js
const DMP = require('.');
const dmp = new DMP();
const oldText = '交接 👩🏻‍💻';
const changes = dmp.diff_graphemes(oldText, '交接 👩🏽‍💻');
const patches = dmp.patch_make(oldText, changes);
console.log(dmp.patch_applyExact(patches, oldText));
```

在与本仓库同级的应用目录中，可以通过 `npm install --install-links --ignore-scripts ../grapheme-patch` 安装，再导入 `@zhang159515/grapheme-patch`。

## 导出补丁时遇到 `URIError: URI malformed`

删除 `🧮 **a` 末尾的字母时，原版 JavaScript 库可能从表情字符中间截取补丁上下文，导致 `patch_toText` 在调用 `encodeURI` 时失败。见[上游问题 #149](https://github.com/google/diff-match-patch/issues/149)。在本仓库根目录运行以下代码，即可检查导出、导入和应用后的文本。

```js
const Patch = require('.');
const editor = new Patch();
const original = '🧮 **a';
const encoded = editor.patch_toText(editor.patch_make(original, '🧮 **'));
const importedPatch = editor.patch_fromText(encoded);
console.log(editor.patch_applyExact(importedPatch, original)); // { ok: true, text: '🧮 **' }
```

## 跨系统导入补丁

`patch_fromText` 支持用 LF、CRLF 或两者混合分行的补丁文件，也接受开头的 BOM。正文中编码为 `%0D%0A` 的换行会原样保留。导出仍用 LF。遇到文件头、操作符或转义语法错误时，`error.lineNumber` 会返回从 1 开始的行号，错误消息不回显补丁正文。

```js
const wire = dmp.patch_toText(patches);
const edits = dmp.patch_fromText(wire.replaceAll('\n', '\r\n'));
console.log(dmp.patch_applyExact(edits, oldText).text); // 交接 👩🏽‍💻
```

## 接口说明

- `diff_graphemes` 以完整字素比较，支持带肤色的表情、旗帜、组合重音。依赖 `Intl.Segmenter`，每次比较最多 63,488 个不同字素。
- `patch_fromJSON(历史记录, 原文)` 能恢复经 JSON 保存后丢失的方法。遇到旧版本截断的字符时，会用给出的原文核对并补足缺失的上下文。原文不匹配会报错。
- `patch_applyExact` 逐段核对补丁覆盖的内容，遇到冲突返回未修改的文本、段序号和 UTF-16 偏移量，均从零开始。未覆盖的文本仍可能不同。若要核对整份文档，请同时核对修订版本号。参数应为补丁数组和接收方字符串，类型错误会抛出 TypeError。

执行 `npm ci --ignore-scripts`、`npm run build` 和 `npm test` 可复测源码、压缩版、历史修订和 2,000 组可复现的随机输入。
