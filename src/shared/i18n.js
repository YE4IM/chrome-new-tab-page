'use strict';
// 静态文案注入：data-i18n → textContent，data-i18n-attr="attr:key;…" → 任意属性。
// 放在 body 末尾的同步脚本：DOM 已解析完、首帧绘制前执行，无闪变。
// 动态文案（状态栏、恢复页）由 options.js / newtab.js 直接调 chrome.i18n.getMessage，不经过本文件。
(function () {
  const msg = (key) => chrome.i18n.getMessage(key) || '';
  const token = /__MSG_([A-Za-z0-9_]+)__/g;
  const fill = (value) => value.replace(token, (_, key) => msg(key));
  // Chrome 只在扩展页面里替换 HTML 中的 __MSG_*__。预览或未替换时，占位符会原样显示。
  const applyTokens = (root) => {
    if (!root.querySelectorAll) return;
    root.querySelectorAll('*').forEach((el) => {
      for (const attr of el.attributes) {
        if (attr.value.includes('__MSG_')) attr.value = fill(attr.value);
      }
    });
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (node.nodeValue.includes('__MSG_')) node.nodeValue = fill(node.nodeValue);
    }
  };
  applyTokens(document);
  document.querySelectorAll('template').forEach((template) => applyTokens(template.content));
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = msg(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const idx = pair.indexOf(':');
      if (idx < 1) continue;
      const attr = pair.slice(0, idx).trim();
      const key = pair.slice(idx + 1).trim();
      if (attr && key) el.setAttribute(attr, msg(key));
    }
  });
  document.documentElement.lang = chrome.i18n.getUILanguage();
})();
