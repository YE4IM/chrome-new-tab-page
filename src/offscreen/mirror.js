'use strict';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'refresh-homepage-mirror') return;
  if (typeof message.mirror === 'string') {
    sendResponse({ ok: globalThis.HomepageSettings.applyMirrorRecord(message.mirror) });
    return;
  }
  globalThis.HomepageSettings.loadSettings()
    .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
  return true;
});
