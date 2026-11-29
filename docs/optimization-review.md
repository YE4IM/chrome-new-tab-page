# Optimization review (Homepage New Tab)

English | [中文](./优化空间报告.md)

> Reviewed on 2026-11-12 from a full read of the source, a baseline of 32 passing unit tests, and a three-way check of i18n keys (references in JS, HTML, and the manifest against `_locales`; 40 keys each in en and zh, symmetric).
> The previous review (2026-11-11, first look at v2.2.0) is in git history at commit 8d3abce. This version checks which of those suggestions landed, then lists what was still open.
> Scope: manifest.json, newtab.html/js, newtab-redirect.js, settings.js, options.html/js, i18n.js, `_locales`, icons, and test/. Implementation only (performance, robustness, maintainability). No new features.
>
> This is a historical review. Later releases changed storage, scheduling, and the message catalog. It is not a list of open work for the current version.

## 1. What happened to the 11 earlier suggestions

| # | Earlier suggestion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Read local and sync in parallel in `loadSettings` | Landed | Commit 27e7b43; settings.js used `Promise.all` for local and sync |
| 2 | Add 16/32/48 icons to the manifest | Landed | Commit 27e7b43; four sizes in the manifest, 16/32/48 at 835/1687/2438 bytes |
| 3 | Put the project under git | Landed | 7 commits, history available |
| 4 | Unit tests for settings.js | Landed | Commit db037ad; 4 files, 32 cases, all green (normalizeHomepage edges, write order, mirror consistency, loadSettings states) |
| 5 | `saveSettings` writes local first | Landed | Local first, sync failure rolls `syncEnabled` back; write-order tests covered 5 branches |
| 6 | Slim newtab.html and neutralize the title | Landed | Title “…”; recovery DOM injected on demand. An inline redirect was rejected by the MV3 CSP. A blocking newtab-redirect.js in the head (commit 433c615) has the same effect |
| 7 | i18n migration | Landed, with a gap | Commit 13f8996: 40 keys × 2 locales, chrome.i18n throughout. Three warnings in settings.js were not migrated. That was finding #1 below |
| 8 | Save-failure text hides the real error | Still open then | options.js `catch`. Finding #5 below |
| 9 | Show the recovery page immediately when newtab.js cannot read settings | Landed | The catch calls `showRecovery(msg('recoveryLoadFail'))` and does not wait 3 seconds |
| 10 | Manifest metadata: author, homepage_url, version_name | Still open then | Finding #6 below |
| 11 | Refactor to ES modules | Still rejected | See section 4 |

## 2. Assessment at the time

The hot path (every new tab) was close to the right shape for this kind of extension: a blocking head script reads the localStorage mirror during parse and calls `location.replace` before paint, without flashing the recovery page or a default. On a mirror miss, the deferred script uses chrome.storage and writes the mirror back. The security surface was unchanged: only the storage permission, a strict CSP (`connect-src 'none'` and the rest), and 25 URL-validation cases. Races, accessibility, and both languages were in place.

**Little room was left.** The open items were one visible i18n miss, one Options robustness gap, and three small cleanups.

## 3. Remaining items, by payoff

### P1 · High payoff, low cost

**1. Three warning strings in settings.js were not internationalized (visible)**

- Then: settings.js returned hardcoded Chinese (“已保存的地址无效…”, “同步的地址无效…”, “暂时无法读取同步设置…”), and options.js passed `settings.warning` straight to `showStatus`. English UI showed Chinese on those three error paths, which missed the bilingual goal of commit 13f8996.
- Suggested change: `loadSettings` returns a `warningKey` (`warnInvalidSaved`, `warnInvalidSync`, `warnSyncReadFail`, none with substitutions). Add the three keys to en and zh. options.js calls `showStatus(t(key), 'error')`. Point the loadSettings tests at the key names.
- newtab.js does not read the warning. It only redirects, so the hot path is unchanged.
- About 30 lines across settings.js, the locales, and the tests.

### P2 · Medium payoff

**2. options.js had no fallback when HomepageSettings failed to load (unlike newtab.js)**

- Then: the top of options.js destructured `HomepageSettings`. If settings.js failed to load, the script threw `ReferenceError`. The fieldset stayed disabled from the HTML, the retry button stayed hidden, and the page had no way forward.
- newtab.js already had that guard (commit c6aed12). Options did not.
- Suggested change: wrap the top-level code in an IIFE, check `typeof HomepageSettings === 'undefined'` before destructuring, then `showStatus(t('statusLoadFail'), 'error')`, show the retry button, and return. `t()` only needs chrome.i18n.
- About 10 lines.

**3. Recorded conclusion: the parallel sync read was the right tradeoff. Do not change it.**

- Even with sync off, a parallel `sync.get` hits Chrome’s local cache and is cheap. Users with sync on pay `max(local, sync)` instead of `local + sync`. Reading local first and sync only when needed saves a small IPC for users without sync and makes sync users wait twice. Keep the parallel read.

### P3 · Small or optional

**4. Dead file kagi-128.png (6691 bytes)**

- The 128 icon in the manifest was kagi.png. Nothing in the repo referenced kagi-128.png (it arrived with the icon commit 27e7b43). Delete it.

**5. Save-failure text hides the real error (earlier #8, still open)**

- The `catch` in options.js. Suggested text: `showStatus(t('statusSaveFail') + (e?.message ? ' · ' + e.message : ''), 'error')`, so a sync quota, rate limit, or network failure is not collapsed into one message.

**6. Manifest metadata (earlier #10, still open)**

- Add `author`, `homepage_url`, and `version_name` before store listing.
- i18n, the mirror redirect, and the Options fallback had landed while the version was still 2.2.0. Bump it on the next release. That is a release step, not a code change.

## 4. Explicitly not recommended (same conclusion as before)

- **ES modules** (earlier #11). The hot path would parse another module. The IIFE and the fixed script order are locked by tests and comments. The change would cost more than it returns.
- **Deduplicating the mirror checks in newtab-redirect.js and settings.js.** The duplication is intentional because the redirect must run before the deferred scripts and cannot import a module. homepageMirror.test.js locks the two rules together.
- **A background service worker for pre-redirect, live site favicons, or a build toolchain.** Rejected in the earlier review: more permissions, a step back on privacy, and tooling on a dependency-free codebase of about 25 KB is a net loss.

## 5. Suggested order at the time

1. Internationalize the warning strings (#1). That was the only user-visible defect.
2. Options load-failure fallback (#2).
3. Delete the dead asset (#4), then the small items #5 and #6.
4. Check in a real browser load, especially the three warning paths in English and the Options fallback.
