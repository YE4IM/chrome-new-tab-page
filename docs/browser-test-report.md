# Homepage New Tab · browser test report

English | [中文](./实机测试报告.md)

## 2.3.1

Tested the unpacked extension on 2026-11-26 on macOS with a separate temporary profile of Google Chrome 158.0.8127.88. Redirects started from `chrome://newtab/`. The browser returned a fixed page for each test destination.

| Scenario | Result |
| --- | --- |
| Fresh install and English and Simplified Chinese Options | The switch starts off, and a new tab opens Kagi. A custom address and restoring the default both take effect. After turning the switch on with the space bar, focus stays on the switch and advanced settings are available. |
| Options layout | At 1280 px in advanced mode, the current homepage lines up with the switch, the base homepage with the temporary homepage, and the weekly schedule with the time preview. At 390 px in dark mode and 320 px in light mode, the page is a single column and the forms do not overflow horizontally. The base homepage and the weekly schedule can both be saved with Enter. |
| Upgrade from 2.2.2 | Stays in basic mode. The first new tab keeps the original path, query, and fragment. |
| Upgrade from 2.3.0 | Stays off when there is no advanced configuration, or only an expired temporary homepage. Turns on automatically when a still-valid temporary homepage or a weekly rule was saved on its own. The first new tab opens that destination. |
| Turn off and back on while a temporary homepage is active | The next new tab after turning off opens the base homepage. Turning it back on before expiry still opens the temporary homepage, and the original expiry is kept. |
| Two Options pages open | The switch stays in sync. After turning it off, the base homepage can still be saved. After turning it back on, the existing invalid rule draft and temporary homepage draft can still be edited. |
| Expiry while off, and restart | After a restart while the switch is off, the first new tab opens the base homepage. After turning it back on once the temporary homepage has expired, and after another restart, the first new tab opens the matching weekly schedule destination. |

[Basic mode, Simplified Chinese](./screenshots/options-2.3.1-basic-zh-CN.png) · [Advanced mode, Simplified Chinese](./screenshots/options-2.3.1-advanced-zh-CN.png) · [Basic mode, English](./screenshots/options-2.3.1-basic-en.png) · [Advanced mode, English](./screenshots/options-2.3.1-advanced-en.png)

## 2.3.0

Tested the unpacked extension on 2026-11-25 on macOS with a separate temporary profile of Google Chrome 158. Test links used a local response from the browser. Redirects started from Chrome’s new-tab entry.

| Case | Result |
| --- | --- |
| Upgrade a 2.2.2 install with a saved custom address to 2.3.0 | The first new tab and later ones keep the full path, query, and fragment. |
| Edit the weekly schedule, preview it, then save | Before saving, new tabs keep using the base homepage. After saving, they open the rule destination. Submitting overlapping rules shows the overlap error. |
| Enable, preview, and end a temporary homepage early | The current homepage shows the temporary address and the destination after expiry. Enabling it and ending it early both keep the schedule draft. |
| Temporary homepage expires, then the browser restarts | Options updates on its own. At expiry, a matching rule opens that destination; otherwise the base homepage opens. After the temporary homepage expires, restarting Chrome sends the first new tab to the correct destination. |
| Cancel automatic navigation to open the recovery page | Only one redirect is started. The manual link points at the temporary address resolved for this attempt, and the settings link points at Options. |
| Two Options pages edited at once | The first save wins. The other page keeps its draft and shows the saved schedule for review. |
| Keyboard Tab and custom date validation | Tab reaches the duration control. Submitting a past date shows an error and moves focus to the date field. |
| Extension permissions | The manifest requests only `storage`. |

Overnight rules, week boundaries, time-zone changes, daylight saving time, and storage failures are covered by `node --test`. Sleep and wake on a physical device were not run.

[Options screenshot, Simplified Chinese](./screenshots/options-2.3.0-zh-CN.png) · [Options screenshot, English](./screenshots/options-2.3.0-en.png)

## Earlier V8 testing

Date: 2026-11-11. Environment: ego lite 0.6.2.9 (macOS arm64, profile “YESI”).
Method: loaded the unpacked directory in developer mode from chrome://extensions (extension ID `mdnphjgpjifdinhofcmepakgghamkcpj`). Checked the UI, the DOM, and chrome.storage throughout.

## Conclusion

Storage, validation, and Options all passed. One P0 bug was found and fixed: after a custom homepage saved successfully, a new tab still opened kagi.com. After the fix, the redirect was correct. See “Fix verification”.

## Results

| # | Case | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Extension load: enabled, no load error (no error entry on chrome://extensions) | Pass | Extension list DOM |
| 2 | New-tab redirect with the default homepage kagi.com: chrome://newtab → https://kagi.com/ | Pass | screenshots/01-newtab-redirect-kagi.png |
| 3 | Invalid address: submit `not a valid url:://` → error shown, aria-invalid=true, storage unchanged | Pass | screenshots/02-invalid-url-rejected.png |
| 4 | Change the homepage to example.com and save → status “Saved”, `chrome.storage.local = {homepage:"https://example.com/", syncEnabled:false}`, sync area not written | Pass | screenshots/03-saved-example.png |
| 5 | New tab after saving example.com → before the fix, still opened kagi.com (reproduced 3 times); after the fix, opened https://example.com/ | Pass after the fix | screenshots/evidence-A-newtab-example.png |
| 6 | Save with cross-device sync on → local and sync both store `{homepage:"https://example.com/"}` | Pass | screenshots/04-sync-enabled-saved.png |
| 7 | Save with sync off → syncEnabled=false, and the old sync value remains (turning sync off affects only this device) | Pass | Same DOM and storage check |
| 8 | Preset chip: Google fills `https://www.google.com/`, switches the brand icon, and shows the active state | Pass | screenshots/05-preset-google.png |
| 9 | Restore the default address → storage returns to kagi.com, and new tabs redirect again | Pass | screenshots/06-final-default.png |

Reloading Options read storage back correctly. That stands in for a restart check: a direct storage read and a page reload both returned the saved value.

## Bug: a custom homepage did not take effect (fixed)

### First reading, then the correction

The first version of this report said an inline script in the head always redirected to kagi.com before newtab.js finished its async check.
After adding a temporary debug write through chrome.storage, two causes were confirmed:

1. **MV3 CSP blocks inline scripts.** The manifest CSP `script-src 'self'` (the MV3 baseline for extension pages) meant the inline head script never ran (the debug key `_dbgInline` never appeared). The redirect was never started by that inline script.
2. **newtab.js called a global that does not exist.** `redirect()` called `loadSettings()` directly, but that function lives inside the settings.js IIFE. The page global is `HomepageSettings`. The debug key `_dbgJs` showed `loadError: "loadSettings is not defined"`, so every attempt went to the catch path and redirected to the default kagi.com. A custom homepage never took effect.

### Fix (shipped)

- **Added `newtab-redirect.js`** as a blocking file in the head, which satisfies CSP. During parsing it reads the localStorage mirror that settings.js writes on save. When the mirror is a valid http or https address, it calls `location.replace` before any paint. **If the mirror is missing or dirty, it deliberately does not redirect**, and newtab.js reads the stored value, redirects to the correct address, and writes the mirror back. This file never falls back to the default homepage. Redirecting to the default would unload the document before the async check could correct it, and a stale mirror could lock the user on an old address.
- **`newtab.js`** calls `HomepageSettings.loadSettings()`. The mirror write happens only after chrome.storage is read successfully. Writing the default on failure would pollute the mirror. A missing or stale mirror is repaired by this path.
- **`settings.js`** mirrors the normalized address into localStorage after `local.set` succeeds. Failure is silent. The mirror is only a cache.
- Tests: `test/homepageMirror.test.js` runs the extracted newtab-redirect.js in `vm` and checks that it matches `readHomepageMirror`, does not redirect on dirty data or a missing mirror, and does not reference the global settings module. The full suite was 30/30 at the time.

### Fix verification (ego lite)

| Scenario | Result | Evidence |
| --- | --- | --- |
| A Save example.com, then open a new tab | Lands on https://example.com/ | screenshots/evidence-A-newtab-example.png |
| B Delete the mirror, then open a new tab | Lands on example.com, and the mirror is rewritten as example.com | screenshots/evidence-B-mirror-selfheal.png |
| C Save the default kagi.com, then open a new tab | Lands on https://kagi.com/ | URL check |
| D Save the invalid address `javascript:alert(1)` | Inline error for an invalid HTTP or HTTPS URL, inputWrap.invalid, storage and mirror unchanged | DOM and storage checks |

## Left as found

- The extension was still loaded unpacked in the ego lite profile “YESI”. Remove it from chrome://extensions if it should not stay there.
- Before the session ended, the saved homepage was example.com, which is not the default, so the fixed user path stayed in place.
- Page console errors were not collected separately. The load-error check passed.
