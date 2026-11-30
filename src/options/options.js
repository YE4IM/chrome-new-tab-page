'use strict';

(function () {
  const byId = (id) => document.getElementById(id);
  const t = (key, subs) => chrome.i18n.getMessage(key, subs) || '';
  const statusEl = byId('status');
  const retryBtn = byId('retry');

  if (typeof HomepageSettings === 'undefined' || typeof HomepageRules === 'undefined') {
    statusEl.textContent = t('statusLoadFail');
    statusEl.className = 'status error';
    retryBtn.hidden = false;
    retryBtn.addEventListener('click', () => location.reload());
    return;
  }

  const {
    DEFAULT_HOMEPAGE, normalizeHomepage, loadSettings, saveSettings,
    saveSchedule, saveAdvancedEnabled, saveTemporaryHomepage, clearTemporaryHomepage,
    savePause, clearPause, saveExceptions, switchProfile, saveProfiles, buildBackup, importSettings,
  } = HomepageSettings;
  const { resolveHomepage, validateSchedule, reviseSchedule } = HomepageRules;
  const form = byId('settingsForm');
  const homepageFieldsets = ['settingsFields', 'settingsActions'].map(byId);
  const scheduleForm = byId('scheduleForm');
  const scheduleFieldsets = ['scheduleFields', 'scheduleActions'].map(byId);
  const input = byId('hp');
  const saveBtn = byId('save');
  const saveScheduleBtn = byId('saveSchedule');
  const advancedToggle = byId('advancedEnabled');
  const advancedStatus = byId('advancedStatus');
  const logoImg = byId('siteLogo');
  const customChip = byId('customChip');
  const presetChips = Array.from(document.querySelectorAll('.chip[data-url]'));
  const scheduleDetails = byId('scheduleDetails');
  const rulesContainer = byId('rules');
  const ruleErrors = byId('ruleErrors');
  const scheduleStatus = byId('scheduleStatus');
  const homepageConflict = byId('homepageConflict');
  const scheduleConflict = byId('scheduleConflict');
  const temporaryForm = byId('temporaryForm');
  const temporaryFields = byId('temporaryFields');
  const temporaryUrl = byId('temporaryUrl');
  const temporaryDuration = byId('temporaryDuration');
  const temporaryDate = byId('temporaryDate');
  const startTemporary = byId('startTemporary');
  const endTemporary = byId('endTemporary');
  const temporaryStatus = byId('temporaryStatus');
  const previewDate = byId('previewDate');
  const language = chrome.i18n.getUILanguage();
  const timeOnlyFormat = new Intl.DateTimeFormat(language, {
    hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
  });
  const dateTimeFormat = new Intl.DateTimeFormat(language, {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const zoneFormat = new Intl.DateTimeFormat(language, { timeZoneName: 'shortOffset' });
  const zoneName = zoneFormat.resolvedOptions().timeZone;
  const weekdayLabels = new Map();
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];
  const minute = 60_000;
  const settingsKeys = ['homepage', 'homepageSchedule', 'temporaryHomepage', 'advancedEnabled', 'pause', 'exceptions', 'profiles'];

  let savedSettings = null;
  let draftRevision;
  let draftHomepage;
  let draftHomepageNeedsRepair = false;
  let homepageConflicting = false;
  let scheduleConflicting = false;
  let draftUrl;
  let draftRules;
  let draftRuleSigs = [];
  let showRuleErrors = false;
  let activeChip;
  let logoKey;
  let savingHomepage = false;
  let savingSchedule = false;
  let changingTemporary = false;
  let changingMode = false;
  let savingExtras = false;
  let refreshPending = false;
  let refreshing = false;
  let writesStarted = 0;
  let homepageBtnRevertTimer;
  let scheduleBtnRevertTimer;
  let clockTimer;
  let previewMode = 'now';
  let exceptionDraft = [];
  let exceptionBaseKey = '';
  let exceptionDirty = false;
  let exceptionConflictNoted = false;
  let exceptionsPaintKey = '';
  let exceptionForcePaint = false;
  let weekPaintKey = '';
  let advancedPanel = 'temporary';
  let homepageConflictKey = '';
  let scheduleConflictKey = '';
  const rows = [];
  const advancedPanels = {
    temporary: 'temporaryForm',
    schedule: 'scheduleForm',
    preview: 'previewSection',
    backup: 'backupSection',
  };
  const advancedTabs = {
    temporary: 'segTemporary',
    schedule: 'segSchedule',
    preview: 'segPreview',
    backup: 'segBackup',
  };
  const advancedEnabled = () => savedSettings?.advancedEnabled === true;
  const writing = () => savingHomepage || savingSchedule || changingTemporary || changingMode || savingExtras;

  function writeText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function showStatus(element, message, kind = '') {
    writeText(element, message);
    element.className = kind ? `status ${kind}` : 'status';
  }

  function showAdvancedState(enabled = advancedEnabled()) {
    showStatus(advancedStatus, t(enabled ? 'advancedOn' : 'advancedOff'), enabled ? 'success' : '');
  }

  function failureText(error) {
    const detail = typeof error?.message === 'string' ? error.message.trim() : '';
    const base = t('statusSaveFail');
    return detail ? `${base} · ${detail}` : base;
  }

  function fieldError(field, error, message = '') {
    field.setAttribute('aria-invalid', String(Boolean(message)));
    error.hidden = !message;
    if (message) writeText(error, message);
  }

  function settingsStatus(settings) {
    const warning = settings.warning;
    showStatus(statusEl, warning ? t(warning) : '', warning ? 'error' : '');
  }

  function updateWarnings(settings) {
    const scheduleWarning = byId('scheduleWarning');
    scheduleWarning.hidden = !settings.scheduleNeedsRepair;
    writeText(scheduleWarning, settings.scheduleNeedsRepair ? t('warnInvalidSchedule') : '');
    const temporaryWarning = byId('temporaryWarning');
    temporaryWarning.hidden = !settings.temporaryNeedsRepair;
    writeText(temporaryWarning, settings.temporaryNeedsRepair ? t('warnInvalidTemporary') : '');
  }

  function weekday(day, length = 'long') {
    const key = `${length}:${day}`;
    let label = weekdayLabels.get(key);
    if (!label) {
      label = new Intl.DateTimeFormat(language, { weekday: length, timeZone: 'UTC' })
        .format(Date.UTC(2024, 0, 7 + day));
      weekdayLabels.set(key, label);
    }
    return label;
  }

  function formatTime(value) {
    const minutes = typeof value === 'number'
      ? value
      : Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
    if (minutes === 1440) return '24:00';
    return timeOnlyFormat.format(minutes * minute);
  }

  function formatDate(instant) {
    return dateTimeFormat.format(instant);
  }

  function formatDateInput(instant) {
    const date = new Date(instant);
    const pad = (value) => String(value).padStart(2, '0');
    const year = String(date.getFullYear()).padStart(4, '0');
    return `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function parseDateInput(value) {
    const match = /^(\d{4,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) return NaN;
    const [, year, month, day, hour, minutes] = match.map(Number);
    const date = new Date(0);
    // Date uses the earlier occurrence when a wall time repeats.
    date.setFullYear(year, month - 1, day);
    date.setHours(hour, minutes, 0, 0);
    const instant = date.getTime();
    return Number.isFinite(instant) && formatDateInput(instant) === value ? instant : NaN;
  }

  function repeatsLocalTime(instant) {
    const tomorrow = new Date(instant);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const shift = tomorrow.getTime() - instant - 24 * 60 * minute;
    return shift > 0 && formatDateInput(instant + shift) === formatDateInput(instant);
  }

  function describedTime(start, end) {
    return t('timeRange', [formatTime(start), formatTime(end)]);
  }

  function ruleName(row, index) {
    return row?.controls.name.value.trim() || t('unnamedRule', [String(index + 1)]);
  }

  function addRuleRow(rule) {
    const template = byId('ruleTemplate');
    const node = template.content.firstElementChild.cloneNode(true);
    const controls = {};
    node.querySelectorAll('[data-label]').forEach((label) => {
      label.textContent = t(label.dataset.label);
    });
    node.querySelectorAll('[data-field]').forEach((control) => {
      controls[control.dataset.field] = control;
    });
    const { name, days, start, end, homepage, enabled } = controls;
    name.value = rule.name;
    start.value = rule.start;
    end.value = rule.end;
    homepage.value = rule.homepage;
    enabled.checked = rule.enabled;
    const dayInputs = dayOrder.map((day) => {
      const label = document.createElement('label');
      label.className = 'day';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = String(day);
      checkbox.checked = rule.days.includes(day);
      checkbox.setAttribute('aria-label', weekday(day));
      const text = document.createElement('span');
      text.textContent = weekday(day, 'short');
      text.setAttribute('aria-hidden', 'true');
      label.append(checkbox, text);
      days.append(label);
      return checkbox;
    });
    const remove = node.querySelector('[data-remove]');
    const row = { id: rule.id, node, controls, dayInputs, remove };
    rows.push(row);
    node.addEventListener('input', editRules);
    remove.addEventListener('click', () => {
      const index = rows.indexOf(row);
      rows.splice(index, 1);
      node.remove();
      editRules();
      (rows[index]?.controls.name || rows[index - 1]?.controls.name || byId('addRule')).focus();
    });
    rulesContainer.append(node);
    return row;
  }

  function readRules() {
    return rows.map(({ id, controls, dayInputs }) => ({
      id,
      name: controls.name.value,
      days: dayInputs.filter((day) => day.checked).map((day) => Number(day.value)),
      start: controls.start.value,
      end: controls.end.value,
      homepage: controls.homepage.value,
      enabled: controls.enabled.checked,
    }));
  }

  function rulesSignature(rules) {
    return JSON.stringify(rules.map(({ id, name, days, start, end, homepage, enabled }) => [
      id, name, [...days].sort(), start, end, homepage, enabled,
    ]));
  }

  function getDraftState() {
    const value = input.value;
    if (draftUrl?.value !== value) {
      const homepage = normalizeHomepage(value);
      draftUrl = { value, homepage, comparisonValue: homepage || value.trim() };
    }
    if (!draftRules) rememberDraftRules(validateSchedule(readRules()));
    const { rules, errors } = draftRules;
    const homepageEdited = Boolean(savedSettings && draftUrl.comparisonValue !== savedSettings.homepage);
    const rulesEdited = Boolean(savedSettings && (
      errors.length || rulesSignature(rules) !== rulesSignature(savedSettings.rules)
    ));
    const advanced = advancedEnabled();
    return {
      homepage: draftUrl.homepage,
      rules,
      errors,
      homepageEdited,
      rulesEdited,
      canSaveHomepage: homepageEdited || Boolean(savedSettings?.needsRepair),
      canSaveSchedule: advanced && (rulesEdited || Boolean(savedSettings?.scheduleNeedsRepair)),
    };
  }

  function updateRuleLabels() {
    rows.forEach((row, index) => {
      const label = ruleName(row, index);
      row.node.setAttribute('aria-label', label);
      row.remove.setAttribute('aria-label', t('removeNamedRule', [label]));
    });
  }

  function renderRuleErrors(errors) {
    ruleErrors.replaceChildren();
    for (const row of rows) {
      for (const control of Object.values(row.controls)) {
        control.removeAttribute('aria-invalid');
        control.removeAttribute('aria-describedby');
      }
    }
    let first;
    const fields = {
      name: 'ruleNameError', days: 'ruleDaysError', start: 'ruleTimeError',
      end: 'ruleTimeError', homepage: 'errMsg',
    };
    errors.forEach((error, index) => {
      const row = rows[error.index];
      if (!row) return;
      const name = ruleName(row, error.index);
      const item = document.createElement('li');
      item.id = `ruleError-${index}`;
      const mark = (target, keys) => {
        for (const key of keys) {
          const element = target.controls[key];
          element.setAttribute('aria-invalid', 'true');
          const existing = element.getAttribute('aria-describedby');
          element.setAttribute('aria-describedby', [existing, item.id].filter(Boolean).join(' '));
          first ||= key === 'days' ? target.dayInputs[0] : element;
        }
      };
      if (error.code === 'overlap') {
        const other = rows[error.otherIndex];
        item.textContent = t('ruleOverlap', [
          name, ruleName(other, error.otherIndex), weekday(error.day), describedTime(error.start, error.end),
        ]);
        mark(row, ['start', 'end']);
        mark(other, ['start', 'end']);
      } else {
        const key = error.code === 'equalTimes' ? 'ruleEqualTimes' : fields[error.field] || 'ruleGenericError';
        item.textContent = t('ruleFieldError', [name, t(key)]);
        mark(row, [row.controls[error.field] ? error.field : 'name']);
      }
      ruleErrors.append(item);
    });
    ruleErrors.hidden = errors.length === 0;
    return first;
  }

  function letterIcon(host) {
    const letter = (host[0] || '?').toUpperCase().replace(/[&<>"']/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><style>rect{fill:#26604b}text{fill:#fff}@media(prefers-color-scheme:dark){rect{fill:#a6d7b7}text{fill:#112b20}}</style><rect width="64" height="64" rx="14"/><text x="32" y="43" font-family="system-ui,sans-serif" font-size="32" font-weight="600" text-anchor="middle">${letter}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  // Preset and custom icons are available locally.
  function updateLogo(url, preset) {
    const host = !preset && url ? new URL(url).hostname.replace(/^www\./, '') : '';
    const key = preset || host;
    if (key === logoKey) return;
    logoKey = key;
    if (preset) {
      logoImg.src = preset.dataset.icon;
      logoImg.alt = t('logoPresetAlt', [preset.textContent.trim()]);
      return;
    }
    logoImg.src = letterIcon(host);
    logoImg.alt = host ? t('logoHostAlt', [host]) : t('logoCustomAlt');
  }

  function renderDraft() {
    const state = getDraftState();
    const matched = presetChips.find((chip) => chip.dataset.url === state.homepage);
    const nextChip = matched || customChip;
    if (nextChip !== activeChip) {
      activeChip?.classList.remove('active');
      activeChip?.setAttribute('aria-pressed', 'false');
      nextChip.classList.add('active');
      nextChip.setAttribute('aria-pressed', 'true');
      activeChip = nextChip;
    }
    const nextHomepageConflicting = Boolean(
      savedSettings && state.homepageEdited && (
        draftHomepage !== savedSettings.homepage ||
        draftHomepageNeedsRepair !== Boolean(savedSettings.needsRepair)
      ),
    );
    const nextScheduleConflicting = Boolean(
      savedSettings && advancedEnabled() && state.rulesEdited && draftRevision !== savedSettings.revision,
    );
    const scheduleNewlyConflicted = nextScheduleConflicting && !scheduleConflicting;
    homepageConflicting = nextHomepageConflicting;
    scheduleConflicting = nextScheduleConflicting;
    renderHomepageConflict();
    renderScheduleConflict();
    if (scheduleNewlyConflicted) scheduleDetails.open = true;
    saveBtn.disabled = savingHomepage || changingMode || homepageConflicting || !state.canSaveHomepage;
    saveScheduleBtn.disabled = savingSchedule || savingExtras || changingMode || scheduleConflicting || !state.canSaveSchedule;
    updateLogo(state.homepage, matched);
    renderPreview(Date.now(), state);
    paintWeek();
    return state;
  }

  function clearHomepageSavedFeedback() {
    clearTimeout(homepageBtnRevertTimer);
    writeText(saveBtn, t('saveHomepage'));
    saveBtn.classList.remove('saved');
  }

  function clearScheduleSavedFeedback() {
    clearTimeout(scheduleBtnRevertTimer);
    writeText(saveScheduleBtn, t('saveBtn'));
    saveScheduleBtn.classList.remove('saved');
  }

  function homepageDraftEdited() {
    clearHomepageSavedFeedback();
    const { homepageEdited } = getDraftState();
    if (!homepageEdited) {
      draftHomepage = savedSettings.homepage;
      draftHomepageNeedsRepair = Boolean(savedSettings.needsRepair);
    }
    renderDraft();
    if (homepageConflicting) showStatus(statusEl, t('statusOtherPageUpdate'));
    else if (homepageEdited) showStatus(statusEl, t('statusDirty'));
    else settingsStatus(savedSettings);
  }

  function scheduleDraftEdited() {
    clearScheduleSavedFeedback();
    const { rulesEdited } = getDraftState();
    if (!rulesEdited) draftRevision = savedSettings.revision;
    renderDraft();
    if (scheduleConflicting) showStatus(scheduleStatus, t('statusOtherPageUpdate'));
    else if (rulesEdited) showStatus(scheduleStatus, t('statusDirty'));
    else showStatus(scheduleStatus, '');
  }

  function editDraft() {
    byId('inputWrap').classList.remove('invalid');
    fieldError(input, byId('errMsg'));
    homepageDraftEdited();
  }

  function rememberDraftRules(result, raw = readRules()) {
    draftRules = result;
    draftRuleSigs = raw.map((rule) => rulesSignature([rule]));
    return result;
  }

  function editRules() {
    const raw = readRules();
    const sigs = raw.map((rule) => rulesSignature([rule]));
    const sameLength = Boolean(draftRules) && sigs.length === draftRuleSigs.length;
    if (!sameLength) {
      rememberDraftRules(validateSchedule(raw), raw);
    } else {
      const changed = [];
      sigs.forEach((sig, index) => {
        if (sig !== draftRuleSigs[index]) changed.push(index);
      });
      if (changed.length === 1) rememberDraftRules(reviseSchedule(raw, changed[0], draftRules), raw);
      else if (changed.length > 1) rememberDraftRules(validateSchedule(raw), raw);
    }
    updateRuleLabels();
    if (showRuleErrors) renderRuleErrors(getDraftState().errors);
    scheduleDraftEdited();
  }

  function applyHomepageDraft(settings) {
    draftHomepage = settings.homepage;
    draftHomepageNeedsRepair = Boolean(settings.needsRepair);
    input.value = settings.homepage;
    byId('inputWrap').classList.remove('invalid');
    fieldError(input, byId('errMsg'));
  }

  function applyRulesDraft(settings) {
    draftRevision = settings.revision;
    rows.length = 0;
    rulesContainer.replaceChildren();
    for (const rule of settings.rules) addRuleRow(rule);
    draftRules = undefined;
    draftRuleSigs = [];
    showRuleErrors = false;
    renderRuleErrors([]);
    updateRuleLabels();
  }

  function renderHomepageConflict() {
    homepageConflict.hidden = !homepageConflicting;
    if (!homepageConflicting) {
      homepageConflictKey = '';
      return;
    }
    const key = `${savedSettings.homepage}:${savedSettings.needsRepair}`;
    if (key === homepageConflictKey) return;
    homepageConflictKey = key;
    writeText(byId('homepageConflictMessage'), t('homepageConflict'));
    writeText(byId('homepageConflictSummary'), t('savedHomepage'));
    writeText(byId('useSavedHomepage'), t('useSavedHomepage'));
    byId('conflictHomepage').textContent = savedSettings.homepage;
  }

  function renderScheduleConflict() {
    scheduleConflict.hidden = !scheduleConflicting;
    if (!scheduleConflicting) {
      scheduleConflictKey = '';
      return;
    }
    const key = `${savedSettings.revision}:${rulesSignature(savedSettings.rules)}`;
    if (key === scheduleConflictKey) return;
    scheduleConflictKey = key;
    writeText(byId('conflictMessage'), t('scheduleConflict'));
    writeText(byId('conflictSummary'), t('savedSchedule'));
    writeText(byId('useSavedSchedule'), t('useSavedSchedule'));
    const list = byId('conflictRules');
    list.replaceChildren();
    if (!savedSettings.rules.length) {
      const item = document.createElement('li');
      item.textContent = t('noSavedRules');
      list.append(item);
    }
    for (const rule of savedSettings.rules) {
      const item = document.createElement('li');
      const days = dayOrder.filter((day) => rule.days.includes(day)).map((day) => weekday(day, 'short'));
      const dayList = new Intl.ListFormat(language).format(days);
      item.textContent = t('savedRuleSummary', [
        rule.name, dayList, describedTime(rule.start, rule.end), rule.homepage,
        t(rule.enabled ? 'ruleEnabled' : 'ruleDisabled'),
      ]);
      list.append(item);
    }
  }

  function applySaved(settings, replaceDraft = false) {
    const previous = savedSettings;
    const { homepageEdited, rulesEdited } = previous ? getDraftState() : {};
    const homepageChanged = settings.homepage !== previous?.homepage;
    const rulesChanged = settings.revision !== previous?.revision;
    const modeChanged = settings.advancedEnabled !== previous?.advancedEnabled;
    savedSettings = settings;
    const current = getDraftState();
    if (replaceDraft || (homepageChanged && !homepageEdited)) applyHomepageDraft(settings);
    else if (!current.homepageEdited) {
      draftHomepage = settings.homepage;
      draftHomepageNeedsRepair = Boolean(settings.needsRepair);
    }
    const preserveRules = rulesEdited && current.rulesEdited;
    if (replaceDraft || (rulesChanged && !preserveRules)) applyRulesDraft(settings);
    else if (!current.rulesEdited) draftRevision = settings.revision;
    if (replaceDraft) clearHomepageSavedFeedback();
    if (replaceDraft || modeChanged) clearScheduleSavedFeedback();
    if ((replaceDraft || modeChanged) && !changingMode) showAdvancedState();
    renderMode();
    updateWarnings(settings);
    const { homepageEdited: nextHomepageEdited, rulesEdited: nextRulesEdited } = renderDraft();
    if (replaceDraft || homepageChanged || settings.warning !== previous?.warning) {
      if (homepageConflicting) showStatus(statusEl, t('statusOtherPageUpdate'));
      else if (nextHomepageEdited) showStatus(statusEl, t('statusDirty'));
      else settingsStatus(settings);
    }
    if (replaceDraft || rulesChanged || modeChanged) {
      if (scheduleConflicting) showStatus(scheduleStatus, t('statusOtherPageUpdate'));
      else if (nextRulesEdited) showStatus(scheduleStatus, t('statusDirty'));
      else showStatus(scheduleStatus, '');
    }
    updateClock();
  }

  function renderMode() {
    const advanced = advancedEnabled();
    advancedToggle.checked = advanced;
    advancedToggle.disabled = !savedSettings;
    advancedToggle.setAttribute('aria-disabled', String(writing()));
    byId('advancedSegments').hidden = !advanced;
    for (const [key, id] of Object.entries(advancedPanels)) {
      const selected = advanced && advancedPanel === key;
      byId(id).hidden = !selected;
      const tab = byId(advancedTabs[key]);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    const pauseActions = byId('pauseActions');
    pauseActions.hidden = !advanced;
    const pause = savedSettings?.pause;
    const paused = advanced && pause && (pause.until === null || pause.until > Date.now());
    byId('resumePause').hidden = !paused;
    if (advanced && advancedPanel === 'schedule') scheduleDetails.open = true;
    renderExtras();
  }

  function renderResult(id, result, reason) {
    const element = byId(id);
    if (!result) {
      if (element.firstChild) element.replaceChildren();
      return;
    }
    if (!element.firstChild) element.append(document.createElement('strong'), document.createElement('p'));
    const shown = result.source === 'pause' ? t('pauseRecovery') : result.homepage;
    writeText(element.firstElementChild, shown);
    element.firstElementChild.title = shown;
    writeText(element.lastElementChild, reason);
    element.lastElementChild.hidden = !reason;
  }

  function describeResult(result, settings) {
    if (result.source === 'pause') return t('sourcePause');
    if (result.source === 'exception') {
      const exception = (settings.exceptions || []).find(({ id }) => id === result.ruleId);
      return t('sourceException', [exception?.name || exception?.date || '']);
    }
    if (result.source === 'schedule') {
      const rule = settings.rules.find(({ id }) => id === result.ruleId);
      if (!rule) return t('sourceScheduleMissing');
      return t('sourceSchedule', [rule.name, describedTime(rule.start, rule.end)]);
    }
    if (result.source === 'temporary') return t('sourceTemporary');
    return '';
  }

  function previewExceptions() {
    return exceptionDirty ? exceptionDraft : (savedSettings?.exceptions || []);
  }

  function renderPreview(now = Date.now(), draftState) {
    if (!advancedEnabled()) return;
    const { temporaryHomepage } = savedSettings;
    if (previewMode === 'expiry' && !temporaryHomepage) previewMode = 'now';
    let instant = now;
    if (previewMode === 'expiry' && temporaryHomepage) instant = temporaryHomepage.expiresAt;
    if (previewMode === 'custom') instant = parseDateInput(previewDate.value);
    else {
      const value = formatDateInput(instant);
      if (previewDate.value !== value) previewDate.value = value;
    }
    const dateError = !Number.isFinite(instant);
    const zoneInstant = dateError ? now : instant;
    const offset = zoneFormat.formatToParts(zoneInstant).find(({ type }) => type === 'timeZoneName')?.value;
    const notes = [t('previewZone', [zoneName, offset || ''])];
    if (previewMode === 'custom' && !dateError && repeatsLocalTime(instant)) notes.push(t('repeatedLocalTime'));
    writeText(byId('previewZone'), notes.join(' '));
    byId('previewExpiry').hidden = !temporaryHomepage;

    const { homepage, rules, errors, homepageEdited, rulesEdited } = draftState || getDraftState();
    const exceptions = previewExceptions();
    const exceptionErrors = HomepageRules.validateExceptions(exceptions).errors;
    byId('previewDraft').hidden = !(homepageEdited || rulesEdited || exceptionDirty);
    const error = byId('previewError');
    const message = dateError ? t('invalidDate') : !homepage || errors.length || exceptionErrors.length ? t('previewInvalidDraft') : '';
    fieldError(previewDate, error, dateError ? message : '');
    error.hidden = !message;
    if (message) {
      writeText(error, message);
      renderResult('previewResult');
      return;
    }
    const config = {
      homepage, rules, temporaryHomepage, advancedEnabled: true,
      pause: savedSettings.pause || null,
      exceptions,
    };
    const result = resolveHomepage(config, instant);
    const reason = result.source === 'base' ? '' : describeResult(result, config);
    renderResult('previewResult', result, reason);
  }

  function proposedExpiry(now) {
    return temporaryDuration.value === 'custom' ? parseDateInput(temporaryDate.value) : now + Number(temporaryDuration.value);
  }

  function renderTemporaryControls(now, active) {
    const custom = temporaryDuration.value === 'custom';
    byId('temporaryDateField').hidden = !custom;
    endTemporary.hidden = !active;
    endTemporary.disabled = changingTemporary || changingMode;
    writeText(startTemporary, t(active ? 'replaceTemporary' : 'startTemporary'));
    const expiry = proposedExpiry(now);
    const hint = byId('temporaryEndHint');
    hint.hidden = !(temporaryUrl.value.trim() && Number.isFinite(expiry) && expiry > now);
    if (!hint.hidden) {
      const notes = [t('temporaryEndHint', [formatDate(expiry)])];
      if (custom && repeatsLocalTime(expiry)) notes.push(t('repeatedLocalTime'));
      writeText(hint, notes.join(' '));
    }
  }

  function updateClock() {
    clearTimeout(clockTimer);
    if (!savedSettings) return;
    const now = Date.now();
    const advanced = advancedEnabled();
    let delay = minute - (now % minute);
    try {
      const { temporaryHomepage } = savedSettings;
      const result = resolveHomepage(savedSettings, now);
      const active = advanced && result.source === 'temporary';
      renderResult('currentResult', result, '');
      endTemporary.hidden = !active;
      if (!advanced) return;
      renderTemporaryControls(now, active);
      renderPreview(now, getDraftState());
      const boundaries = [delay];
      if (temporaryHomepage?.startsAt > now) boundaries.push(temporaryHomepage.startsAt - now);
      if (temporaryHomepage?.expiresAt > now) boundaries.push(temporaryHomepage.expiresAt - now);
      delay = Math.min(...boundaries);
    } catch {
      // 说明文案失败时仍按下一分钟刷新。
    }
    if (advanced) clockTimer = setTimeout(updateClock, delay);
  }

  async function refreshSavedSettings() {
    refreshPending = true;
    if (writing() || refreshing || !savedSettings) return;
    refreshing = true;
    try {
      do {
        refreshPending = false;
        const writeCount = writesStarted;
        const settings = await loadSettings();
        if (writing()) {
          refreshPending = true;
          break;
        }
        if (writeCount !== writesStarted) refreshPending = true;
        // If an event arrived while reading, load again before applying the snapshot.
        if (!refreshPending) applySaved(settings);
      } while (refreshPending);
    } catch {
      showStatus(statusEl, t('statusRefreshFail'), 'error');
    } finally {
      refreshing = false;
    }
  }

  function setHomepageDisabled(disabled) {
    for (const fieldset of homepageFieldsets) fieldset.disabled = disabled;
  }

  function setScheduleDisabled(disabled) {
    for (const fieldset of scheduleFieldsets) fieldset.disabled = disabled;
  }

  byId('openShortcutPage').addEventListener('click', () => {
    if (chrome.tabs?.create) void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });

  async function initialize() {
    setHomepageDisabled(true);
    setScheduleDisabled(true);
    temporaryFields.disabled = true;
    byId('previewFields').disabled = true;
    retryBtn.hidden = true;
    showStatus(statusEl, t('statusLoading'));
    try {
      applySaved(await loadSettings(), true);
      setHomepageDisabled(false);
      setScheduleDisabled(false);
      temporaryFields.disabled = false;
      byId('previewFields').disabled = false;
      if (refreshPending) void refreshSavedSettings();
    } catch {
      showStatus(statusEl, t('statusLoadFail'), 'error');
      retryBtn.hidden = false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (savingHomepage || changingMode || !savedSettings || homepageConflicting) return;
    const { homepage, canSaveHomepage } = getDraftState();
    if (!canSaveHomepage) return;
    if (!homepage) {
      byId('inputWrap').classList.add('invalid');
      fieldError(input, byId('errMsg'), t('errMsg'));
      input.focus();
      return;
    }

    savingHomepage = true;
    renderMode();
    const writeId = ++writesStarted;
    setHomepageDisabled(true);
    form.setAttribute('aria-busy', 'true');
    clearHomepageSavedFeedback();
    writeText(saveBtn, t('saveBtnSaving'));
    showStatus(statusEl, t('statusSaving'));
    try {
      const saved = await saveSettings({
        homepage, expectedHomepage: draftHomepage,
      });
      applyHomepageDraft(saved);
      if (writesStarted === writeId) applySaved(saved);
      else refreshPending = true;
      showStatus(statusEl, t('statusSaved'), 'success');
      writeText(saveBtn, t('saveBtnSaved'));
      saveBtn.classList.add('saved');
      homepageBtnRevertTimer = setTimeout(clearHomepageSavedFeedback, 2000);
    } catch (error) {
      clearHomepageSavedFeedback();
      if (error?.code === 'SCHEDULE_CONFLICT') {
        showStatus(statusEl, t('statusOtherPageUpdate'), 'error');
        refreshPending = true;
      } else {
        showStatus(statusEl, failureText(error), 'error');
      }
    } finally {
      savingHomepage = false;
      setHomepageDisabled(false);
      form.setAttribute('aria-busy', 'false');
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });

  byId('advancedSegments').addEventListener('click', (event) => {
    const tab = event.target.closest('[data-panel]');
    if (!tab || !advancedEnabled()) return;
    advancedPanel = tab.dataset.panel;
    renderMode();
    if (advancedPanel === 'preview') renderPreview();
  });

  scheduleForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (savingSchedule || savingExtras || changingMode || !savedSettings || !advancedEnabled() || scheduleConflicting) return;
    const { rules, errors, canSaveSchedule } = getDraftState();
    if (!canSaveSchedule) return;
    if (errors.length) {
      showRuleErrors = true;
      scheduleDetails.open = true;
    }
    const firstRuleError = renderRuleErrors(errors);
    if (firstRuleError) {
      firstRuleError.focus();
      return;
    }

    savingSchedule = true;
    renderMode();
    const writeId = ++writesStarted;
    setScheduleDisabled(true);
    scheduleForm.setAttribute('aria-busy', 'true');
    clearScheduleSavedFeedback();
    writeText(saveScheduleBtn, t('saveBtnSaving'));
    showStatus(scheduleStatus, t('statusSaving'));
    try {
      const saved = await saveSchedule({
        rules, expectedRevision: draftRevision,
      });
      applyRulesDraft(saved);
      if (writesStarted === writeId) applySaved(saved);
      else refreshPending = true;
      showStatus(scheduleStatus, t('statusSaved'), 'success');
      writeText(saveScheduleBtn, t('saveBtnSaved'));
      saveScheduleBtn.classList.add('saved');
      scheduleBtnRevertTimer = setTimeout(clearScheduleSavedFeedback, 2000);
    } catch (error) {
      clearScheduleSavedFeedback();
      if (error?.code === 'SCHEDULE_CONFLICT' || error?.code === 'ADVANCED_DISABLED') {
        showStatus(scheduleStatus, t('statusOtherPageUpdate'), 'error');
        refreshPending = true;
      } else {
        showStatus(scheduleStatus, failureText(error), 'error');
      }
    } finally {
      savingSchedule = false;
      setScheduleDisabled(false);
      scheduleForm.setAttribute('aria-busy', 'false');
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });

  advancedToggle.addEventListener('change', async () => {
    if (writing() || !savedSettings) {
      advancedToggle.checked = advancedEnabled();
      return;
    }
    const enabled = advancedToggle.checked;
    changingMode = true;
    writesStarted += 1;
    renderMode();
    renderDraft();
    showStatus(advancedStatus, t('statusSaving'));
    try {
      applySaved(await saveAdvancedEnabled(enabled));
      showAdvancedState(enabled);
    } catch (error) {
      showStatus(advancedStatus, failureText(error), 'error');
    } finally {
      changingMode = false;
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });

  async function changeTemporary(operation, success) {
    if (changingTemporary || changingMode || !advancedEnabled()) return;
    changingTemporary = true;
    renderMode();
    renderDraft();
    const writeId = ++writesStarted;
    temporaryFields.disabled = true;
    endTemporary.disabled = true;
    temporaryForm.setAttribute('aria-busy', 'true');
    showStatus(temporaryStatus, t('statusSaving'));
    try {
      const settings = await operation();
      if (writesStarted === writeId) applySaved(settings);
      else refreshPending = true;
      showStatus(temporaryStatus, t(success), 'success');
      return true;
    } catch (error) {
      const message = {
        TEMPORARY_CONFLICT: 'temporaryChanged',
        INVALID_TEMPORARY_EXPIRY: 'invalidTemporaryDate',
      }[error?.code];
      showStatus(temporaryStatus, message ? t(message) : failureText(error), 'error');
      refreshPending = true;
      return false;
    } finally {
      changingTemporary = false;
      temporaryFields.disabled = false;
      endTemporary.disabled = false;
      temporaryForm.setAttribute('aria-busy', 'false');
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  }

  temporaryForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (changingTemporary || changingMode || !advancedEnabled()) return;
    const homepage = normalizeHomepage(temporaryUrl.value);
    fieldError(temporaryUrl, byId('temporaryUrlError'), homepage ? '' : t('errMsg'));
    const now = Date.now();
    const custom = temporaryDuration.value === 'custom';
    const expiresAt = proposedExpiry(now);
    const expiryValid = !custom || expiresAt > now;
    fieldError(temporaryDate, byId('temporaryDateError'), expiryValid ? '' : t('invalidTemporaryDate'));
    if (!homepage || !expiryValid) {
      (homepage ? temporaryDate : temporaryUrl).focus();
      return;
    }
    const options = custom ? { homepage, expiresAt } : { homepage, durationMs: Number(temporaryDuration.value) };
    if (await changeTemporary(() => saveTemporaryHomepage(options), 'temporaryStarted')) {
      temporaryUrl.value = '';
      temporaryDate.value = '';
      updateClock();
    }
  });

  endTemporary.addEventListener('click', async () => {
    const temporaryHomepage = savedSettings?.temporaryHomepage;
    if (!temporaryHomepage) return;
    if (await changeTemporary(() => clearTemporaryHomepage(temporaryHomepage), 'temporaryEnded')) {
      startTemporary.focus();
    }
  });

  for (const element of [temporaryUrl, temporaryDuration, temporaryDate]) {
    element.addEventListener('input', () => {
      fieldError(temporaryUrl, byId('temporaryUrlError'));
      fieldError(temporaryDate, byId('temporaryDateError'));
      updateClock();
    });
  }

  input.addEventListener('input', editDraft);
  byId('reset').addEventListener('click', () => {
    input.value = DEFAULT_HOMEPAGE;
    editDraft();
  });
  presetChips.forEach((chip) => chip.addEventListener('click', () => {
    input.value = chip.dataset.url;
    editDraft();
  }));
  customChip.addEventListener('click', () => {
    input.focus();
    input.select();
  });
  byId('addRule').addEventListener('click', () => {
    const row = addRuleRow({
      id: crypto.randomUUID(), name: '', days: [], start: '09:00', end: '18:00', homepage: '', enabled: true,
    });
    editRules();
    row.controls.name.focus();
  });
  byId('useSavedHomepage').addEventListener('click', () => {
    applyHomepageDraft(savedSettings);
    homepageDraftEdited();
    input.focus();
  });
  byId('keepHomepageDraft').addEventListener('click', () => {
    draftHomepage = savedSettings.homepage;
    draftHomepageNeedsRepair = Boolean(savedSettings.needsRepair);
    homepageDraftEdited();
    saveBtn.focus();
  });
  byId('useSavedSchedule').addEventListener('click', () => {
    applyRulesDraft(savedSettings);
    scheduleDraftEdited();
    byId('addRule').focus();
  });
  byId('keepScheduleDraft').addEventListener('click', () => {
    draftRevision = savedSettings.revision;
    scheduleDraftEdited();
    saveScheduleBtn.focus();
  });
  previewDate.addEventListener('input', () => {
    previewMode = 'custom';
    renderPreview();
  });
  byId('previewNow').addEventListener('click', () => {
    previewMode = 'now';
    renderPreview();
  });
  byId('previewExpiry').addEventListener('click', () => {
    previewMode = 'expiry';
    renderPreview();
  });
  function profileItems() {
    return savedSettings?.profiles?.items || [];
  }

  function renderProfiles() {
    const select = byId('profileSelect');
    const profiles = savedSettings?.profiles;
    if (!profiles || !select.replaceChildren) return;
    select.replaceChildren();
    for (const item of profiles.items) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.name || t('profileDefault');
      select.append(option);
    }
    select.value = profiles.activeId;
    const active = profiles.items.find((item) => item.id === profiles.activeId);
    const name = byId('profileName');
    if (!document.activeElement || document.activeElement !== name) name.value = active?.name || '';
  }

  function exceptionKey(list) {
    return JSON.stringify((list || []).map(({ id, name, date, start, end, homepage }) => [
      id, name, date, start, end, homepage,
    ]));
  }

  function paintExceptions({ force = false } = {}) {
    const root = byId('exceptions');
    if (!root.replaceChildren) return;
    const key = exceptionKey(exceptionDraft);
    const replace = force || exceptionForcePaint;
    exceptionForcePaint = false;
    const editing = typeof root.contains === 'function' && root.contains(document.activeElement);
    if (!replace && (editing || (key === exceptionsPaintKey && root.children.length === exceptionDraft.length))) return;
    exceptionsPaintKey = key;
    root.replaceChildren();
    exceptionDraft.forEach((exception, index) => {
      const row = document.createElement('div');
      row.className = 'rule';
      const name = document.createElement('input');
      name.value = exception.name || '';
      name.setAttribute('aria-label', t('ruleName', [String(index + 1)]));
      const date = document.createElement('input');
      date.type = 'date';
      date.value = exception.date || '';
      const start = document.createElement('input');
      start.type = 'time';
      start.value = exception.start || '';
      const end = document.createElement('input');
      end.type = 'time';
      end.value = exception.end || '';
      const homepage = document.createElement('input');
      homepage.value = exception.homepage || '';
      homepage.placeholder = t('urlPlaceholder');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-reset small';
      remove.textContent = t('removeRule');
      remove.addEventListener('click', () => {
        if (savingExtras) return;
        exceptionDirty = true;
        exceptionDraft.splice(index, 1);
        exceptionsPaintKey = '';
        weekPaintKey = '';
        paintExceptions({ force: true });
        paintWeek();
      });
      const read = () => {
        if (savingExtras) return;
        exceptionDirty = true;
        exceptionDraft[index] = {
          id: exception.id,
          name: name.value.trim(),
          date: date.value,
          start: start.value,
          end: end.value,
          homepage: homepage.value,
        };
        renderExceptionErrors();
        weekPaintKey = '';
        paintWeek();
        if (advancedPanel === 'preview') renderPreview(Date.now(), getDraftState());
      };
      for (const field of [name, date, start, end, homepage]) field.addEventListener('input', read);
      row.append(name, date, start, end, homepage, remove);
      root.append(row);
    });
    renderExceptionErrors();
  }

  function renderExceptionErrors() {
    const errors = HomepageRules.validateExceptions(exceptionDraft).errors;
    const list = byId('exceptionErrors');
    list.hidden = !errors.length;
    if (list.replaceChildren) {
      list.replaceChildren();
      for (const error of errors) {
        const item = document.createElement('li');
        item.textContent = error.code === 'overlap' ? t('exceptionOverlap') : t('exceptionInvalid');
        list.append(item);
      }
    }
  }

  function renderExtras() {
    if (!savedSettings) return;
    const savedExceptions = savedSettings.exceptions || [];
    const savedKey = exceptionKey(savedExceptions);
    if (!exceptionDirty && exceptionBaseKey !== savedKey) {
      exceptionDraft = savedExceptions.map((item) => ({ ...item }));
      exceptionBaseKey = savedKey;
      exceptionConflictNoted = false;
    } else if (exceptionDirty && exceptionBaseKey !== savedKey) {
      if (!exceptionConflictNoted) {
        exceptionConflictNoted = true;
        showStatus(scheduleStatus, t('exceptionConflict'), 'error');
      }
    } else {
      exceptionConflictNoted = false;
    }
    renderProfiles();
    paintExceptions();
    paintWeek();
  }

  function paintWeek() {
    const view = byId('weekView');
    if (!savedSettings || !view.replaceChildren) return;
    const today = new Date();
    const shownRules = getDraftState().rules;
    const shownExceptions = HomepageRules.sanitizeExceptions(previewExceptions()).exceptions;
    const weekKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}:${rulesSignature(shownRules)}:${exceptionKey(shownExceptions)}`;
    if (weekKey === weekPaintKey && view.children.length) return;
    weekPaintKey = weekKey;
    const days = HomepageRules.describeWeek({
      rules: shownRules,
      exceptions: shownExceptions,
    }, today.getTime());
    view.replaceChildren();
    for (const day of days) {
      const row = document.createElement('div');
      row.className = 'week-row';
      const label = document.createElement('span');
      label.className = 'week-label';
      label.textContent = weekday(day.day, 'short');
      const track = document.createElement('div');
      track.className = 'week-track';
      for (const segment of day.segments) {
        const bar = document.createElement('span');
        bar.className = 'week-bar ' + segment.kind;
        if (bar.style) {
          bar.style.left = `${(segment.start / 1440) * 100}%`;
          bar.style.width = `${((segment.end - segment.start) / 1440) * 100}%`;
        }
        bar.title = t('weekSegmentTitle', [segment.label, segment.homepage]);
        track.append(bar);
      }
      row.append(label, track);
      view.append(row);
    }
  }

  function syncExceptionDraft() {
    exceptionDraft = (savedSettings?.exceptions || []).map((item) => ({ ...item }));
    exceptionBaseKey = exceptionKey(exceptionDraft);
    exceptionDirty = false;
    exceptionConflictNoted = false;
    exceptionsPaintKey = '';
  }

  byId('addException').addEventListener('click', () => {
    if (writing()) return;
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    exceptionDirty = true;
    exceptionDraft.push({
      id: crypto.randomUUID(),
      name: '',
      date: `${today.getFullYear()}-${month}-${day}`,
      start: '09:00',
      end: '17:00',
      homepage: savedSettings?.homepage || DEFAULT_HOMEPAGE,
    });
    exceptionsPaintKey = '';
    weekPaintKey = '';
    paintExceptions({ force: true });
    paintWeek();
  });
  byId('saveExceptions').addEventListener('click', async () => {
    if (writing() || !savedSettings || !advancedEnabled() || typeof saveExceptions !== 'function') return;
    savingExtras = true;
    const writeId = ++writesStarted;
    renderMode();
    try {
      const saved = await saveExceptions({ exceptions: exceptionDraft, expectedRevision: savedSettings.revision });
      exceptionDraft = saved.exceptions.map((item) => ({ ...item }));
      exceptionBaseKey = exceptionKey(exceptionDraft);
      exceptionDirty = false;
      exceptionConflictNoted = false;
      exceptionsPaintKey = '';
      exceptionForcePaint = true;
      weekPaintKey = '';
      if (writesStarted === writeId) applySaved(saved, true);
      else refreshPending = true;
      showStatus(scheduleStatus, t('statusSaved'), 'success');
    } catch (error) {
      showStatus(scheduleStatus, error?.code === 'SCHEDULE_CONFLICT' ? t('scheduleConflict') : t('exceptionInvalid'), 'error');
      refreshPending = true;
    } finally {
      savingExtras = false;
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });
  byId('pause15').addEventListener('click', () => changePause({ durationMs: 15 * 60 * 1000 }));
  byId('pause60').addEventListener('click', () => changePause({ durationMs: 60 * 60 * 1000 }));
  byId('pauseManual').addEventListener('click', () => changePause({ until: null }));
  byId('resumePause').addEventListener('click', () => changePause(null));
  async function changePause(request) {
    if (writing() || !advancedEnabled()) return;
    savingExtras = true;
    const writeId = ++writesStarted;
    renderMode();
    try {
      const saved = request ? await savePause(request) : await clearPause();
      if (writesStarted === writeId) applySaved(saved);
      else refreshPending = true;
      showStatus(advancedStatus, t(request ? 'pauseSaved' : 'pauseCleared'), 'success');
    } catch (error) {
      showStatus(advancedStatus, failureText(error), 'error');
      refreshPending = true;
    } finally {
      savingExtras = false;
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  }
  byId('useCurrentTab').addEventListener('click', async () => {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const ownPrefix = chrome.runtime.getURL('');
      const active = tabs.find((tab) => tab.active);
      const source = tabs
        .filter((tab) => tab !== active && tab.url && !tab.url.startsWith(ownPrefix))
        .sort((left, right) => (right.lastAccessed || 0) - (left.lastAccessed || 0))[0];
      const homepage = normalizeHomepage(source?.url || '');
      if (!homepage) {
        showStatus(statusEl, t('currentTabRejected'), 'error');
        return;
      }
      input.value = homepage;
      editDraft();
      input.dispatchEvent?.(new Event('input'));
      showStatus(statusEl, t('statusDirty'));
    } catch {
      showStatus(statusEl, t('currentTabRejected'), 'error');
    }
  });
  async function saveProfileChange(operation) {
    if (writing() || !savedSettings) return;
    savingExtras = true;
    const writeId = ++writesStarted;
    renderMode();
    try {
      const saved = await operation();
      if (writesStarted === writeId) applySaved(saved);
      else refreshPending = true;
      showStatus(byId('profileStatus'), t('statusSaved'), 'success');
    } catch {
      showStatus(byId('profileStatus'), t('profileConflict'), 'error');
      refreshPending = true;
    } finally {
      savingExtras = false;
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  }

  byId('switchProfile').addEventListener('click', async () => {
    if (writing() || !savedSettings || typeof switchProfile !== 'function') return;
    savingExtras = true;
    const writeId = ++writesStarted;
    renderMode();
    try {
      const saved = await switchProfile(byId('profileSelect').value, savedSettings.profiles.revision);
      syncExceptionDraft();
      exceptionForcePaint = true;
      weekPaintKey = '';
      if (writesStarted === writeId) applySaved(saved, true);
      else refreshPending = true;
      showStatus(byId('profileStatus'), t('profileSwitched'), 'success');
    } catch {
      showStatus(byId('profileStatus'), t('profileConflict'), 'error');
      refreshPending = true;
    } finally {
      savingExtras = false;
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });
  byId('renameProfile').addEventListener('click', () => {
    if (!savedSettings || typeof saveProfiles !== 'function') return;
    const profiles = savedSettings.profiles;
    const name = byId('profileName').value.trim();
    const items = profiles.items.map((item) => item.id === profiles.activeId ? { ...item, name } : item);
    return saveProfileChange(() => saveProfiles({ ...profiles, items }, profiles.revision));
  });
  byId('addProfile').addEventListener('click', () => {
    if (!savedSettings || typeof saveProfiles !== 'function') return;
    const profiles = savedSettings.profiles;
    const items = [...profiles.items, {
      id: crypto.randomUUID(),
      name: byId('profileName').value.trim(),
      homepage: savedSettings.homepage,
      rules: savedSettings.rules,
      exceptions: savedSettings.exceptions || [],
    }];
    return saveProfileChange(() => saveProfiles({ ...profiles, items }, profiles.revision));
  });
  byId('deleteProfile').addEventListener('click', async () => {
    if (writing() || !savedSettings || typeof saveProfiles !== 'function') return;
    const profiles = savedSettings.profiles;
    if (profiles.items.length < 2) {
      showStatus(byId('profileStatus'), t('profileKeepOne'), 'error');
      return;
    }
    const selected = byId('profileSelect').value;
    if (selected === profiles.activeId) {
      showStatus(byId('profileStatus'), t('profileDeleteActive'), 'error');
      return;
    }
    return saveProfileChange(() => saveProfiles({
      ...profiles,
      items: profiles.items.filter((item) => item.id !== selected),
    }, profiles.revision));
  });
  byId('exportSettings').addEventListener('click', () => {
    if (!savedSettings || typeof buildBackup !== 'function') return;
    const file = new Blob([JSON.stringify(buildBackup(savedSettings), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'homepage-new-tab.json';
    link.click?.();
    setTimeout(() => URL.revokeObjectURL?.(url), 1500);
    showStatus(byId('backupStatus'), t('exportDone'), 'success');
  });
  byId('importFile').addEventListener('change', async (event) => {
    const file = event.target?.files?.[0];
    if (!file || typeof importSettings !== 'function' || writing() || !savedSettings) {
      if (event.target) event.target.value = '';
      return;
    }
    savingExtras = true;
    const writeId = ++writesStarted;
    renderMode();
    try {
      const parsed = JSON.parse(await file.text());
      const saved = await importSettings(parsed);
      exceptionDraft = (saved.exceptions || []).map((item) => ({ ...item }));
      exceptionBaseKey = exceptionKey(exceptionDraft);
      exceptionDirty = false;
      exceptionConflictNoted = false;
      exceptionsPaintKey = '';
      exceptionForcePaint = true;
      weekPaintKey = '';
      if (writesStarted === writeId) applySaved(saved, true);
      else refreshPending = true;
      showStatus(byId('backupStatus'), t('importDone'), 'success');
    } catch {
      showStatus(byId('backupStatus'), t('importRejected'), 'error');
      refreshPending = true;
    } finally {
      savingExtras = false;
      if (event.target) event.target.value = '';
      renderMode();
      renderDraft();
      if (refreshPending) void refreshSavedSettings();
    }
  });

  retryBtn.addEventListener('click', initialize);
  let returnRefreshTimer = 0;
  function refreshOnReturn() {
    updateClock();
    if (!savedSettings) return;
    clearTimeout(returnRefreshTimer);
    returnRefreshTimer = setTimeout(() => {
      returnRefreshTimer = 0;
      void refreshSavedSettings();
    }, 50);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshOnReturn();
  });
  addEventListener('focus', refreshOnReturn);
  addEventListener('pageshow', refreshOnReturn);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && settingsKeys.some((key) => Object.hasOwn(changes, key))) {
      void refreshSavedSettings();
    }
  });

  initialize();
})();
