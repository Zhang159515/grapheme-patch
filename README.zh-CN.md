# Grapheme Patch · 文字补丁

[English](README.md) · [在线试用](https://zhang159515.github.io/grapheme-patch/) · [直接模拟多人冲突](https://zhang159515.github.io/grapheme-patch/#conflict) · [回归测试](test) · [试用反馈](https://github.com/Zhang159515/grapheme-patch/issues/new)

这是 Google 已归档项目 [diff-match-patch](https://github.com/google/diff-match-patch) 的 JavaScript 维护分支。原始语言版本和许可信息均保留。

## 什么时候有用

编辑器记录修订时，把 🅱 改成 🅰，原版可能在导出补丁时抛出 `URIError`。把 `🧮 **a` 最后的字母删掉，也可能因为补丁向左截取上下文时只截到半个字符而失败。这个版本修复了这两条路径。

在浏览器里打开下载文件中的 `demos/grapheme.html` 即可试用。选“多人编辑冲突”，第二处修改会遇到别人已经改过的联系人。严格模式会保留接收方整份原文，点“恢复为修改前”即可验证成功路径。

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

- `diff_graphemes` 以完整字素比较，支持带肤色的表情、旗帜、组合重音。依赖 `Intl.Segmenter`，每次比较最多 63,488 个不同字素。
- `patch_fromJSON(历史记录, 原文)` 能恢复经 JSON 保存后丢失的方法。遇到旧版本截断的字符时，会用给出的原文核对并补足缺失的上下文。原文不匹配会报错。
- `patch_applyExact` 逐段核对补丁覆盖的内容，遇到冲突返回未修改的文本、段序号和 UTF-16 偏移量，均从零开始。未覆盖的文本仍可能不同。若要核对整份文档，请同时核对修订版本号。参数应为补丁数组和接收方字符串，类型错误会抛出 TypeError。

执行 `npm ci --ignore-scripts`、`npm run build` 和 `npm test` 可复测源码、压缩版、历史修订和 2,000 组可复现的随机输入。
