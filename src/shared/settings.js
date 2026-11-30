/* 设置页和新标签页共用的本机设置及缓存。 */
(function (root) {
  'use strict';

  const rulesApi = typeof module !== 'undefined' && module.exports ? require('./homepage.js') : root.HomepageRules;
  if (!rulesApi) return;
  const {
    DEFAULT_HOMEPAGE, normalizeHomepage, normalizeTemporaryHomepage, normalizePause, sanitizeSchedule, validateSchedule,
    sanitizeExceptions, validateExceptions, readHomepageMirror, BACKUP_FORMAT,
  } = rulesApi;
  const SCHEDULE_VERSION = 1;
  const PROFILE_VERSION = 1;
  const DEFAULT_PROFILE_ID = 'default';
  const MIRROR_VERSION = rulesApi.MIRROR_VERSION;
  const HOMEPAGE_MIRROR_KEY = 'localHomepageConfigV1';
  const STORAGE_KEYS = ['homepage', 'homepageSchedule', 'temporaryHomepage', 'advancedEnabled', 'pause', 'exceptions', 'profiles'];

  function mirrorRecord({ homepage, rules, temporaryHomepage, advancedEnabled, pause, exceptions }) {
    return JSON.stringify({
      version: MIRROR_VERSION, homepage, rules, temporaryHomepage, advancedEnabled,
      pause: pause || null, exceptions: exceptions || [],
    });
  }

  function applyMirrorRecord(value) {
    if (typeof value !== 'string' || !value) return false;
    try {
      if (localStorage.getItem(HOMEPAGE_MIRROR_KEY) !== value) localStorage.setItem(HOMEPAGE_MIRROR_KEY, value);
      return true;
    } catch {
      return false;
    }
  }

  function refreshHomepageMirror(settings) {
    applyMirrorRecord(mirrorRecord(settings));
  }

  function invalidateHomepageMirror() {
    // 新标签页可在锁外读缓存。写权威设置前同步作废，避免新标签使用旧配置跳转。
    try {
      localStorage.removeItem(HOMEPAGE_MIRROR_KEY);
      return;
    } catch { /* 仍可尝试覆盖缓存。 */ }
    try {
      localStorage.setItem(HOMEPAGE_MIRROR_KEY, '');
    } catch (error) {
      if (readHomepageMirror()) throw error;
    }
  }

  // 包装回调 API，以便在回调作用域内读取 runtime.lastError。
  function storageCall(area, method, value) {
    return new Promise((resolve, reject) => {
      try {
        chrome.storage[area][method](value, (result) => {
          const error = chrome.runtime.lastError;
          if (error) reject(new Error(error.message || 'Storage operation failed'));
          else resolve(result);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function localSettings(raw) {
    const homepage = normalizeHomepage(raw.homepage);
    const needsRepair = raw.homepage !== undefined && !homepage;
    const schedule = raw.homepageSchedule;
    const knownSchedule = schedule?.version === SCHEDULE_VERSION;
    const hasRevision = knownSchedule && Number.isSafeInteger(schedule.revision) && schedule.revision > 0;
    const { rules, needsRepair: rulesNeedRepair } = sanitizeSchedule(knownSchedule ? schedule.rules : []);
    const temporaryHomepage = normalizeTemporaryHomepage(raw.temporaryHomepage);
    const pause = raw.pause == null ? null : normalizePause(raw.pause);
    const { exceptions, needsRepair: exceptionsNeedRepair } = sanitizeExceptions(raw.exceptions);
    const now = Date.now();
    const hasActiveTemporary = temporaryHomepage && temporaryHomepage.startsAt <= now && now < temporaryHomepage.expiresAt;
    const advancedEnabled = typeof raw.advancedEnabled === 'boolean'
      ? raw.advancedEnabled
      : rules.length > 0 || Boolean(hasActiveTemporary) || exceptions.length > 0 || Boolean(pause);
    const homepageValue = homepage || DEFAULT_HOMEPAGE;
    const profiles = normalizeProfiles(raw.profiles, { homepage: homepageValue, rules, exceptions });
    return {
      homepage: homepageValue,
      rules,
      temporaryHomepage,
      pause,
      exceptions,
      profiles: profiles.value,
      advancedEnabled,
      revision: hasRevision ? schedule.revision : 0,
      needsRepair,
      warning: needsRepair ? 'warnInvalidSaved' : '',
      scheduleNeedsRepair: schedule !== undefined && (!hasRevision || rulesNeedRepair),
      temporaryNeedsRepair: raw.temporaryHomepage != null && !temporaryHomepage,
      pauseNeedsRepair: raw.pause != null && !pause,
      exceptionsNeedsRepair: raw.exceptions !== undefined && exceptionsNeedRepair,
      profilesNeedsRepair: profiles.needsRepair,
    };
  }

  function sameRules(left, right) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  function profileItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '';
    const homepage = normalizeHomepage(raw.homepage);
    const schedule = validateSchedule(Array.isArray(raw.rules) ? raw.rules : null);
    const exceptions = validateExceptions(Array.isArray(raw.exceptions) ? raw.exceptions : null);
    if (!id || !homepage || schedule.errors.length || exceptions.errors.length) return null;
    return { id, name, homepage, rules: schedule.rules, exceptions: exceptions.exceptions };
  }

  function fallbackProfiles(fallback) {
    return {
      version: PROFILE_VERSION,
      revision: 0,
      activeId: DEFAULT_PROFILE_ID,
      items: [{ id: DEFAULT_PROFILE_ID, name: '', ...fallback }],
    };
  }

  function normalizeProfiles(raw, fallback) {
    if (raw == null) return { value: fallbackProfiles(fallback), needsRepair: false };
    if (!raw || raw.version !== PROFILE_VERSION || !Array.isArray(raw.items) ||
        !Number.isSafeInteger(raw.revision) || raw.revision < 0) {
      return { value: fallbackProfiles(fallback), needsRepair: true };
    }
    const items = [];
    const ids = new Set();
    for (const rawItem of raw.items) {
      const item = profileItem(rawItem);
      if (!item || ids.has(item.id)) return { value: fallbackProfiles(fallback), needsRepair: true };
      ids.add(item.id);
      items.push(item);
    }
    if (!items.length || typeof raw.activeId !== 'string' || !ids.has(raw.activeId)) {
      return { value: fallbackProfiles(fallback), needsRepair: true };
    }
    return { value: { version: PROFILE_VERSION, revision: raw.revision, activeId: raw.activeId, items }, needsRepair: false };
  }

  function profilesWithActive(settings, patch) {
    const profiles = settings.profiles;
    const items = profiles.items.map((item) => item.id === profiles.activeId ? { ...item, ...patch } : item);
    const revision = profiles.revision === Number.MAX_SAFE_INTEGER ? 1 : profiles.revision + 1;
    return { ...profiles, revision, items };
  }

  async function writeLocal(update) {
    invalidateHomepageMirror();
    await storageCall('local', 'set', update);
  }

  async function loadSettings() {
    // 扩展页面共享同一把锁，防止并发保存互相覆盖，也防止旧读取重新填充缓存。
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      // 记录升级时启用的模式，临时主页到期时无需再改变开关。
      if (settings.advancedEnabled && local.advancedEnabled !== true) {
        try {
          await writeLocal({ advancedEnabled: true });
          local.advancedEnabled = true;
        } catch {
          // 不缓存临时推断的模式，下次读取可以重试。
        }
      }
      const canCache = !settings.advancedEnabled || local.advancedEnabled === true;
      if (canCache) refreshHomepageMirror(settings);
      return settings;
    });
  }

  function settingsConflict(code) {
    const error = new Error(code);
    error.code = code;
    return error;
  }

  async function saveSettings({ homepage, rules, expectedRevision, expectedHomepage }) {
    const normalized = normalizeHomepage(homepage);
    if (!normalized) throw new Error('Invalid HTTP or HTTPS URL');
    const validation = rules === undefined ? null : validateSchedule(rules);
    if (validation?.errors.length) throw new Error('Invalid homepage schedule');
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      if (validation && !settings.advancedEnabled) throw settingsConflict('ADVANCED_DISABLED');
      if ((validation && expectedRevision !== undefined && expectedRevision !== settings.revision) ||
          (expectedHomepage !== undefined && expectedHomepage !== settings.homepage)) {
        throw settingsConflict('SCHEDULE_CONFLICT');
      }
      const update = { homepage: normalized };
      const profilePatch = { homepage: normalized };
      if (settings.advancedEnabled) update.advancedEnabled = true;
      if (validation) {
        update.homepageSchedule = {
          version: SCHEDULE_VERSION,
          revision: settings.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.revision + 1,
          rules: validation.rules,
        };
        profilePatch.rules = validation.rules;
      }
      update.profiles = profilesWithActive(settings, profilePatch);
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      return saved;
    });
  }

  async function saveSchedule({ rules, expectedRevision }) {
    const validation = validateSchedule(rules);
    if (validation.errors.length) throw new Error('Invalid homepage schedule');
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      if (!settings.advancedEnabled) throw settingsConflict('ADVANCED_DISABLED');
      if (expectedRevision !== undefined && expectedRevision !== settings.revision) {
        throw settingsConflict('SCHEDULE_CONFLICT');
      }
      const update = {
        homepageSchedule: {
          version: SCHEDULE_VERSION,
          revision: settings.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.revision + 1,
          rules: validation.rules,
        },
        advancedEnabled: true,
        profiles: profilesWithActive(settings, { rules: validation.rules }),
      };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      return saved;
    });
  }

  async function saveAdvancedEnabled(advancedEnabled) {
    if (typeof advancedEnabled !== 'boolean') throw new TypeError('Expected a boolean');
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      await writeLocal({ advancedEnabled });
      const saved = localSettings({ ...local, advancedEnabled });
      refreshHomepageMirror(saved);
      requestAlarmSync();
      return saved;
    });
  }

  async function saveTemporaryHomepage({ homepage, durationMs, expiresAt }) {
    const startsAt = Date.now();
    const temporaryHomepage = normalizeTemporaryHomepage({
      homepage,
      startsAt,
      expiresAt: durationMs === undefined ? expiresAt : startsAt + durationMs,
    });
    if (!temporaryHomepage) throw settingsConflict('INVALID_TEMPORARY_EXPIRY');
    return updateTemporaryHomepage(temporaryHomepage);
  }

  async function clearTemporaryHomepage(expectedTemporaryHomepage) {
    return updateTemporaryHomepage(null, expectedTemporaryHomepage);
  }

  function updateTemporaryHomepage(temporaryHomepage, expected) {
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      if (!localSettings(local).advancedEnabled) throw settingsConflict('ADVANCED_DISABLED');
      const current = normalizeTemporaryHomepage(local.temporaryHomepage);
      if (expected && (!current || current.homepage !== expected.homepage ||
          current.startsAt !== expected.startsAt || current.expiresAt !== expected.expiresAt)) {
        throw settingsConflict('TEMPORARY_CONFLICT');
      }
      if (temporaryHomepage && temporaryHomepage.expiresAt <= Date.now()) {
        throw settingsConflict('INVALID_TEMPORARY_EXPIRY');
      }
      const update = { temporaryHomepage, advancedEnabled: true };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      requestAlarmSync();
      return saved;
    });
  }

  async function savePause({ durationMs, until } = {}) {
    const now = Date.now();
    const pause = until === null || durationMs === null
      ? { until: null }
      : normalizePause({ until: now + durationMs });
    if (!pause || (pause.until !== null && pause.until <= now)) throw settingsConflict('INVALID_PAUSE');
    return updatePause(pause);
  }

  function clearPause() {
    return updatePause(null);
  }

  function updatePause(pause) {
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      if (!localSettings(local).advancedEnabled) throw settingsConflict('ADVANCED_DISABLED');
      const update = { pause, advancedEnabled: true };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      requestAlarmSync();
      return saved;
    });
  }

  async function saveExceptions({ exceptions, expectedRevision }) {
    const validation = validateExceptions(exceptions);
    if (validation.errors.length) throw new Error('Invalid homepage exceptions');
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      if (!settings.advancedEnabled) throw settingsConflict('ADVANCED_DISABLED');
      if (expectedRevision !== undefined && expectedRevision !== settings.revision) {
        throw settingsConflict('SCHEDULE_CONFLICT');
      }
      const update = {
        exceptions: validation.exceptions,
        advancedEnabled: true,
        profiles: profilesWithActive(settings, { exceptions: validation.exceptions }),
        homepageSchedule: {
          version: SCHEDULE_VERSION,
          revision: settings.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.revision + 1,
          rules: settings.rules,
        },
      };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      return saved;
    });
  }

  async function switchProfile(profileId, expectedRevision) {
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      if (expectedRevision !== undefined && expectedRevision !== settings.profiles.revision) {
        throw settingsConflict('PROFILE_CONFLICT');
      }
      const item = settings.profiles.items.find((entry) => entry.id === profileId);
      if (!item) throw settingsConflict('PROFILE_MISSING');
      const update = {
        homepage: item.homepage,
        exceptions: item.exceptions,
        homepageSchedule: {
          version: SCHEDULE_VERSION,
          revision: settings.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.revision + 1,
          rules: item.rules,
        },
        profiles: {
          ...settings.profiles,
          activeId: profileId,
          revision: settings.profiles.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.profiles.revision + 1,
        },
      };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      return saved;
    });
  }

  async function saveProfiles(profiles, expectedRevision) {
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const settings = localSettings(local);
      const normalized = normalizeProfiles({ ...profiles, version: PROFILE_VERSION }, null);
      if (normalized.needsRepair) throw new Error('Invalid profiles');
      if (expectedRevision !== undefined && expectedRevision !== settings.profiles.revision) {
        throw settingsConflict('PROFILE_CONFLICT');
      }
      const active = normalized.value.items.find((item) => item.id === normalized.value.activeId);
      if (!active || active.homepage !== settings.homepage ||
          !sameRules(active.rules, settings.rules) || !sameRules(active.exceptions, settings.exceptions)) {
        throw settingsConflict('PROFILE_CONFLICT');
      }
      const update = {
        profiles: { ...normalized.value, revision: settings.profiles.revision === Number.MAX_SAFE_INTEGER ? 1 : settings.profiles.revision + 1 },
      };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      return saved;
    });
  }

  function buildBackup(settings) {
    return {
      format: BACKUP_FORMAT,
      version: 1,
      homepage: settings.homepage,
      rules: settings.rules,
      exceptions: settings.exceptions,
      temporaryHomepage: settings.temporaryHomepage,
      pause: settings.pause,
      advancedEnabled: settings.advancedEnabled === true,
      profiles: settings.profiles,
    };
  }

  function parseBackup(raw) {
    if (!raw || raw.format !== BACKUP_FORMAT || raw.version !== 1) return { ok: false, error: 'INVALID_BACKUP' };
    const homepage = normalizeHomepage(raw.homepage);
    if (!homepage) return { ok: false, error: 'INVALID_BACKUP' };
    const schedule = validateSchedule(raw.rules);
    const exceptions = validateExceptions(raw.exceptions);
    if (schedule.errors.length || exceptions.errors.length || typeof raw.advancedEnabled !== 'boolean') {
      return { ok: false, error: 'INVALID_BACKUP' };
    }
    const temporaryHomepage = raw.temporaryHomepage == null ? null : normalizeTemporaryHomepage(raw.temporaryHomepage);
    if (raw.temporaryHomepage != null && !temporaryHomepage) return { ok: false, error: 'INVALID_BACKUP' };
    const pause = raw.pause == null ? null : normalizePause(raw.pause);
    if (raw.pause != null && !pause) return { ok: false, error: 'INVALID_BACKUP' };
    const profiles = normalizeProfiles(raw.profiles, { homepage, rules: schedule.rules, exceptions: exceptions.exceptions });
    if (profiles.needsRepair) return { ok: false, error: 'INVALID_BACKUP' };
    const active = profiles.value.items.find((item) => item.id === profiles.value.activeId);
    if (!active || active.homepage !== homepage || !sameRules(active.rules, schedule.rules) ||
        !sameRules(active.exceptions, exceptions.exceptions)) {
      return { ok: false, error: 'INVALID_BACKUP' };
    }
    return {
      ok: true,
      backup: {
        homepage, rules: schedule.rules, exceptions: exceptions.exceptions, temporaryHomepage, pause,
        advancedEnabled: raw.advancedEnabled, profiles: profiles.value,
      },
    };
  }

  async function importSettings(raw) {
    const parsed = parseBackup(raw);
    if (!parsed.ok) throw settingsConflict(parsed.error);
    return navigator.locks.request('homepage-settings', async () => {
      const local = await storageCall('local', 'get', STORAGE_KEYS);
      const { backup } = parsed;
      const update = {
        homepage: backup.homepage,
        homepageSchedule: {
          version: SCHEDULE_VERSION,
          revision: 1,
          rules: backup.rules,
        },
        exceptions: backup.exceptions,
        temporaryHomepage: backup.temporaryHomepage,
        pause: backup.pause,
        advancedEnabled: backup.advancedEnabled,
        profiles: backup.profiles,
      };
      await writeLocal(update);
      const saved = localSettings({ ...local, ...update });
      refreshHomepageMirror(saved);
      requestAlarmSync();
      return saved;
    });
  }

  function requestAlarmSync() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.id && chrome.runtime.sendMessage) {
        const pending = chrome.runtime.sendMessage({ type: 'sync-temporary-alarm' });
        if (pending?.catch) pending.catch(() => {});
      }
    } catch {
      // 选项页测试没有消息端口。
    }
  }

  const api = {
    DEFAULT_HOMEPAGE,
    normalizeHomepage,
    loadSettings,
    saveSettings,
    saveSchedule,
    saveAdvancedEnabled,
    saveTemporaryHomepage,
    clearTemporaryHomepage,
    savePause,
    clearPause,
    saveExceptions,
    switchProfile,
    saveProfiles,
    buildBackup,
    parseBackup,
    importSettings,
    readHomepageMirror,
    mirrorRecord,
    applyMirrorRecord,
  };
  root.HomepageSettings = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
