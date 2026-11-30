# Changelog

[**English**](./CHANGELOG.md) | [中文](./CHANGELOG-zh-CN.md)

## [2.4.1] - 2026-11-30

Options opens the browser shortcut page so the three suggested shortcuts can be changed there.

### Added

- Under Shortcuts, **Open the browser shortcut page** opens `chrome://extensions/shortcuts`. The suggested shortcuts are Alt+Shift+O for settings, Alt+Shift+Y to end the temporary homepage, and Alt+Shift+H to pause redirects for one hour.

## 2.4.0 - 2026-11-30

Pause redirects, cover a single date, keep named profiles, and move settings with a JSON file.

### Added

- Pause redirects for 15 minutes, 1 hour, or until you resume. While paused, a new tab stays on the recovery page.
- Date exceptions override the weekly schedule for one date, including overnight, and a week view shows the saved schedule.
- Named profiles store a base homepage, weekly schedule, and date exceptions. Pause and the temporary homepage stay on the device when you switch.
- Export and import settings as JSON. An invalid file is rejected.
- Use the current tab’s address to fill the base homepage. The extension adds the `activeTab` permission for that button.
- Shortcuts open settings, end the temporary homepage, or pause redirects for one hour.
- A few minutes before a temporary homepage ends, the toolbar icon shows the remaining minutes. The extension adds the `alarms` permission for that reminder.

### Changed

- With advanced features on, a new tab checks pause, then the temporary homepage, then a date exception, then the weekly schedule, then the base homepage.
- Settings saved before 2.4.0 become the default profile.

## [2.3.2] - 2026-11-30

New tabs that already have a saved homepage redirect from the page head, and advanced settings are grouped into tabs. A homepage left in Chrome sync is no longer imported.

### Changed

- The current homepage sits with the extension name at the top of Options. With advanced features on, temporary homepage, weekly schedule, and time preview open as separate tabs.
- When a local homepage mirror is available, the new tab navigates before the settings script loads. If that navigation is already underway, the recovery page waits instead of starting another redirect.
- If saved settings cannot be read and no local mirror is available, the recovery page asks you to open the homepage manually.
- The one-time import of a homepage left in Chrome sync is removed. A homepage already saved on this device stays as it is. If this device never opened the extension after 2.2.2, set the homepage again in Options.
- Simplified Chinese labels for the weekly schedule now say「每周安排」.

### Maintenance & Dependencies

- Added English copies of the browser test report and the optimization review. The English introduction links to the English report.

## [2.3.1] - 2026-11-29

Choose whether new tabs follow a schedule or always open your base homepage, with independent saving for base and schedule forms, custom date/time and dropdown controls, and a refreshed extension icon and interface.

### Added

- **Enable advanced features** controls temporary homepages, weekly schedules, and time previews. Fresh installations start with it off. Upgrading from 2.3.0 turns it on if you have a saved weekly rule or an active temporary homepage.
- Custom date/time pickers and dropdown selects in Options with keyboard navigation and locale-aware calendar and time controls, along with a dedicated extension icon.

### Changed

- Turning advanced features off applies to the next new tab while keeping saved weekly rules and the temporary homepage’s original expiry. Turning it back on skips any temporary homepage that has already expired.
- Base homepage, weekly schedule, and temporary homepage now save independently and preserve each other’s unsaved drafts. Multiple options tabs share the advanced toggle state and handle homepage and schedule conflicts separately.
- **Current homepage** is now always visible in both basic and advanced modes and updates when settings save or the mode changes. **Time preview** has been renamed to **Preview by time**.
- Refreshed the Options layout and new-tab recovery page styling, including single-column support on narrow screens and separate repair notices for invalid weekly rules and temporary homepages.

## [2.3.0] - 2026-11-25

Open a different homepage during scheduled hours or switch to a temporary destination. Options shows which site opens now and at a time you choose.

### Added

- Set a temporary homepage for 30 minutes, one hour, or a specified local date and time. End it early from Options or let the current schedule take over on expiry.
- Add weekly rules in the device’s local time. Rules can span midnight, and Options identifies overlaps between enabled rules before saving.
- Preview a selected time or the temporary homepage’s expiry with the current draft. Actual new tabs use saved settings.

### Changed

- Resolve the destination when each new tab opens, including the first new tab after Chrome restarts. Existing homepage addresses now serve as the base homepage. Pending migrations from legacy sync can still retry.
- When another options tab saves a schedule, keep the unsaved draft and show the saved schedule for review.

## [2.2.2] - 2026-11-25

Homepage changes now apply only to the device where you save them, with fixes for cross-tab options updates and the recovery page's manual link.

> [!IMPORTANT]
> If you previously enabled homepage sync, follow the migration steps on each device after upgrading.

### Breaking Changes

- **Homepage sync**: Cross-device homepage sync has been removed. Homepage settings are now stored only on the current device.

**Migration:**

1. After reloading the updated extension, open a new tab on each device that previously used sync. The extension imports the last synced homepage that Chrome can read and saves it locally.
2. If Chrome temporarily cannot read the synced address, the extension opens the local homepage and retries on a later settings read. To choose an address immediately, open Options on that device and save the address you want.

### Fixed

- The recovery page’s manual link opens the configured homepage when it is available.

### Maintenance & Dependencies

- Updated the installation instructions to use the current repository URL and renamed the Simplified Chinese introduction to `README-zh-CN.md`.
- Moved the browser test report and its screenshots under `docs/`.

## [2.2.1] - 2026-11-12

The options page offers a retry when the settings script fails to load. Storage warnings follow the browser language.

### Changed

- Failed saves now show the underlying error message when one is available.
- Warnings for invalid local or synced homepage URLs and failed sync reads are available in English and Simplified Chinese.

### Fixed

- If `settings.js` fails to load, the options page keeps the form disabled, shows an error, and offers a button to reload the page.

### Maintenance & Dependencies

- Split the project introduction into linked English and Simplified Chinese pages and added a bilingual changelog.

## [2.2.0] - 2026-11-12

The first release lets Chrome open a homepage of your choice in every new tab. The default is Kagi.

### Added

- Choose a preset or enter a custom HTTP or HTTPS homepage. The extension validates the URL before saving and uses a local copy of the address to start the redirect as the new tab loads.
- Keep the homepage on the current device by default, or opt in to syncing the address through Chrome.
- Use the recovery page to open the homepage manually, return to the options page, or retry when a redirect stalls or fails.
- Use the options and recovery pages in English or Simplified Chinese. The extension follows the browser language and falls back to English.
- The extension requests only the `storage` permission and loads site icons locally.

[2.4.1]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.3.2...v2.4.1
[2.3.2]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.3.1...v2.3.2
[2.3.1]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.2.2...v2.3.0
[2.2.2]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/YE4IM/chrome-new-tab-page/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/YE4IM/chrome-new-tab-page/releases/tag/v2.2.0
