'use strict';

importScripts('shared/homepage.js', 'shared/settings.js');

const ALARM = 'temporary-expiry-warning';
const settingsApi = globalThis.HomepageSettings;
const rulesApi = globalThis.HomepageRules;

let alarmChain = Promise.resolve();
let mirrorChain = Promise.resolve();
let offscreenDocument = null;
let mirroredRecord = null;
let mirrorInFlight = null;

function syncTemporaryAlarm() {
  const run = alarmChain.then(applyTemporaryAlarm, applyTemporaryAlarm);
  alarmChain = run.then(() => {}, () => {});
  return run;
}

async function applyTemporaryAlarm(existing) {
  const settings = existing || await settingsApi.loadSettings();
  const plan = !settings.advancedEnabled
    ? { badge: '', when: null }
    : rulesApi.temporaryAlarmPlan(settings.temporaryHomepage, Date.now(), settings.pause);
  await chrome.alarms.clear(ALARM);
  if (plan.when) await chrome.alarms.create(ALARM, { when: plan.when });
  await chrome.action.setBadgeText({ text: plan.badge });
  if (plan.badge) await chrome.action.setBadgeBackgroundColor({ color: '#26604b' });
  await publishHomepageMirror(settingsApi.mirrorRecord(settings));
}

function publishHomepageMirror(record) {
  if (!record || record === mirroredRecord || record === mirrorInFlight) return Promise.resolve();
  const run = mirrorChain.then(() => writeHomepageMirror(record), () => writeHomepageMirror(record));
  mirrorChain = run.then(() => {}, () => {});
  return run;
}

async function writeHomepageMirror(record) {
  mirrorInFlight = record;
  try {
    try {
      if (globalThis.localStorage && settingsApi.applyMirrorRecord(record)) {
        mirroredRecord = record;
        return;
      }
    } catch {
      // 扩展 Service Worker 没有 localStorage，改由离屏页写入。
    }
    if (!chrome.offscreen) return;
    if (!(await chrome.offscreen.hasDocument())) {
      offscreenDocument ??= chrome.offscreen.createDocument({
        url: 'src/offscreen/mirror.html',
        reasons: ['LOCAL_STORAGE'],
        justification: 'Update the local homepage mirror after a background settings change so new tabs do not keep a stale redirect.',
      }).finally(() => { offscreenDocument = null; });
      await offscreenDocument;
    }
    const response = await chrome.runtime.sendMessage({ type: 'refresh-homepage-mirror', mirror: record });
    if (response?.ok) mirroredRecord = record;
  } catch {
    // 镜像刷新失败时，新标签页会改读扩展存储。
  } finally {
    if (mirrorInFlight === record) mirrorInFlight = null;
  }
}

chrome.runtime.onInstalled.addListener(() => { syncTemporaryAlarm(); });
chrome.runtime.onStartup.addListener(() => { syncTemporaryAlarm(); });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) syncTemporaryAlarm();
});
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'sync-temporary-alarm') return;
  syncTemporaryAlarm().then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-options') {
    chrome.runtime.openOptionsPage();
    return;
  }
  if (command === 'clear-temporary') {
    try {
      await applyTemporaryAlarm(await settingsApi.clearTemporaryHomepage());
    } catch {
      await syncTemporaryAlarm();
    }
    return;
  }
  if (command === 'pause-hour') {
    try { await applyTemporaryAlarm(await settingsApi.savePause({ durationMs: 60 * 60 * 1000 })); } catch { /* 未开启高级功能时不暂停。 */ }
  }
});
