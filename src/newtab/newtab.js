'use strict';

const settingsApi = globalThis.HomepageSettings;
const rulesApi = globalThis.HomepageRules;
const DEFAULT_HOMEPAGE = rulesApi?.DEFAULT_HOMEPAGE || settingsApi?.DEFAULT_HOMEPAGE || 'https://kagi.com/';
let homepage = DEFAULT_HOMEPAGE;
let recoveryTimer;

const msg = (key) => chrome.i18n.getMessage(key) || '';

function updateHomepage(value) {
  homepage = value;
  const target = document.getElementById('target');
  if (target) target.href = homepage;
}

function showRecovery(text) {
  clearTimeout(recoveryTimer);
  if (!document.getElementById('recovery')) {
    document.documentElement.lang = chrome.i18n.getUILanguage();
    const main = document.createElement('main');
    main.id = 'recovery';
    main.innerHTML = [
      '<h1>' + msg('recoveryHeading') + '</h1>',
      '<p id="message" role="status"></p>',
      '<a id="target">' + msg('recoveryManual') + '</a>',
      '<a id="settings" href="' + chrome.runtime.getURL('src/options/options.html') + '">' + msg('recoverySettings') + '</a>',
      '<button type="button" id="retry">' + msg('recoveryRetry') + '</button>',
      '<button type="button" id="resumePause" hidden>' + msg('resumePause') + '</button>',
    ].join('');
    document.body.appendChild(main);
    document.getElementById('retry').addEventListener('click', () => location.reload());
    document.getElementById('resumePause').addEventListener('click', async () => {
      try {
        if (!globalThis.HomepageSettings) {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '../shared/settings.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('settings'));
            document.head.append(script);
          });
        }
        await globalThis.HomepageSettings.clearPause();
        location.reload();
      } catch {
        showRecovery(msg('recoveryLoadFail'));
      }
    });
  }
  updateHomepage(homepage);
  document.getElementById('message').textContent = text;
}

async function redirect() {
  const openedAt = new Date();
  const useConfig = (config) => {
    const resolved = rulesApi.resolveHomepage(config, openedAt);
    if (resolved.source === 'pause') {
      homepage = DEFAULT_HOMEPAGE;
      showRecovery(msg('recoveryPaused'));
      document.getElementById('resumePause').hidden = false;
      document.getElementById('target').hidden = true;
      return false;
    }
    updateHomepage(resolved.homepage);
    return true;
  };
  let navigated = false;
  const go = () => {
    if (navigated) return;
    try {
      location.replace(homepage);
      navigated = true;
    } catch {
      showRecovery(msg('recoveryRedirectFail'));
    }
  };

  // 先设置恢复计时器，确保快速跳转失败时手动链接仍可用。
  recoveryTimer = setTimeout(() => showRecovery(msg('recoverySlow')), 3000);
  const cachedConfig = settingsApi?.readHomepageMirror?.() || rulesApi?.readHomepageMirror?.();
  if (cachedConfig) {
    if (useConfig(cachedConfig)) go();
    return;
  }
  try {
    // 镜像在 loadSettings 返回前写好，跳转不会打断这次写入。
    if (useConfig(await settingsApi.loadSettings())) go();
  } catch {
    // 等待本机读取期间，另一个标签页可能已重建缓存。
    const availableConfig = settingsApi?.readHomepageMirror?.() || rulesApi?.readHomepageMirror?.();
    if (availableConfig) {
      if (useConfig(availableConfig)) {
        showRecovery(msg('recoveryLoadFail'));
        go();
      }
      return;
    }
    showRecovery(msg('recoveryLoadFail'));
  }
}

if (globalThis.__ntpPaused) {
  showRecovery(msg('recoveryPaused'));
  document.getElementById('resumePause').hidden = false;
  document.getElementById('target').hidden = true;
} else if (globalThis.__ntpNavigating) {
  homepage = globalThis.__ntpNavigating;
  recoveryTimer = setTimeout(() => showRecovery(msg('recoverySlow')), 3000);
} else {
  redirect();
}
