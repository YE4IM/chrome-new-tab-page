'use strict';

// 阻塞在 head 里：只解析规则和本机镜像。命中后立刻跳转，不再加载存储层。
(function () {
  const rules = globalThis.HomepageRules;
  try {
    const cached = rules.readHomepageMirror();
    if (cached) {
      const homepage = rules.resolveHomepage(cached, new Date()).homepage;
      location.replace(homepage);
      globalThis.__ntpNavigating = homepage;
    }
  } catch {
    // 镜像不可读时改走本机存储。
  }
  if (!globalThis.__ntpNavigating) {
    document.write('<script src="../shared/settings.js"></script>');
  }
})();
