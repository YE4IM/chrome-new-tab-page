'use strict';

// 阻塞在 head 里：只解析规则和本机镜像。命中后立刻跳转，不再加载存储层。
(function () {
  const rules = globalThis.HomepageRules;
  try {
    const cached = rules.readHomepageMirror();
    if (cached) {
      const resolved = rules.resolveHomepage(cached, new Date());
      if (resolved.source === 'pause') {
        globalThis.__ntpPaused = true;
      } else {
        location.replace(resolved.homepage);
        globalThis.__ntpNavigating = resolved.homepage;
      }
    }
  } catch {
    // 镜像不可读时改走本机存储。
  }
  // 暂停只显示恢复页。存储层留到用户点继续时再加载。
  if (!globalThis.__ntpNavigating && !globalThis.__ntpPaused) {
    document.write('<script src="../shared/settings.js"></script>');
  }
})();
