<p align="center">
<a href="https://opc.fish" title="OPC.FISH Project."><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature-dark.svg"><img src="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature.svg" alt="OPC.FISH Project" width="720"></picture></a>
</p>

# Homepage New Tab

[**English**](./README.md) | [中文](./README-zh-CN.md)

A Chrome extension that opens a website of your choice whenever you open a new tab.

[![License: MIT](https://img.shields.io/badge/License-MIT-2563EB?style=flat&labelColor=1F2A37)](./LICENSE) [![Version: 2.4.1](https://img.shields.io/badge/Version-2.4.1-D9381E?style=flat&labelColor=1F2A37)](./manifest.json) [![Language: JavaScript](https://img.shields.io/badge/Language-JavaScript-0E8274?style=flat&labelColor=1F2A37)](./src) [![Platform: Browser Extension](https://img.shields.io/badge/Platform-Browser%20Extension-C6286B?style=flat&labelColor=1F2A37)](./manifest.json)

[Go to installation](#installation)

![Options page with the base homepage set to https://kagi.com/](./assets/options-en.png)

## Contents

[Overview](#overview) · [Requirements](#requirements) · [Installation](#installation) · [Quick Start](#quick-start) · [Usage](#usage) · [Troubleshooting](#troubleshooting) · [Changelog](#changelog) · [License](#license)

## Overview

Start new tabs at your search engine, work dashboard, or local service. Set weekly hours for a different destination, cover one date, switch to a meeting page temporarily, or pause redirects.

## Requirements

- Google Chrome with support for Manifest V3 and loading unpacked extensions.

## Installation

1. Use a copy of this repository that contains `manifest.json`. For a version already published on GitHub, open that release, download **Source code (zip)** from **Assets**, and extract it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the folder containing `manifest.json`.

To update an existing unpacked installation, copy the extracted extension files into the existing extension directory. Then open `chrome://extensions` and click **Reload** on the extension. A homepage already saved on this device stays as it is and becomes the base homepage.

> [!NOTE]
> Homepage sync was removed in 2.2.2. This version no longer imports an address left in Chrome sync. If this device has not opened the extension since before that release, set the homepage again in Options.

## Quick Start

Open a new tab. With the default settings, Chrome opens `https://kagi.com/`. To use another site, open the extension’s **Options**, enter its address under **Base homepage URL**, and click **Save homepage**. With advanced features off, every new tab opens the base homepage.

## Usage

Turn on **Enable advanced features** to use a temporary homepage, a pause, a weekly schedule, date exceptions, and time previews. Temporary homepage, weekly schedule, time preview, and backup open as separate tabs. Profiles sit with the base homepage. **Current homepage** stays at the top, next to the extension name, in both modes. New installations start with the switch off. An upgrade from 2.3.0 turns it on if you have a saved weekly rule or a temporary homepage that is still active. An upgrade from 2.3.2 keeps the saved homepage as the default profile.

| To | In Options |
| --- | --- |
| Set a base homepage | Choose Kagi, Google, Bing, or DuckDuckGo, or enter an HTTP or HTTPS address. The extension assumes HTTPS if you omit the scheme. Enter the full address for a local HTTP service, such as `http://localhost:3000/`. |
| Schedule a different homepage | Open the **Weekly schedule** tab and add a name, starting days, hours, and a destination. The start is inclusive and the end is exclusive. A Friday rule from 22:00 to 02:00 runs into Saturday. Adjust overlapping enabled rules before saving. Save the weekly schedule independently of the base homepage. |
| Switch temporarily | Open the **Temporary homepage** tab, enter a destination, and enable it for 30 minutes, one hour, or until a date and time you choose. Select **End early** to apply the current schedule to the next new tab. |
| Check a destination | **Current homepage** is always shown and reflects what opens now. With advanced features on, open **Preview by time** to check a local date and time or jump to the temporary homepage’s expiry. The preview includes your draft and saved date exceptions. New tabs use the saved schedule. |
| Pause redirects | Choose **Pause 15 minutes**, **Pause 1 hour**, or **Pause until I resume**. New tabs stay on the recovery page until you resume or the timer ends. |
| Cover one date | On **Weekly schedule**, add a date exception. It overrides the weekly rules for that date, can run past midnight, and does not repeat the next week. **This week** draws the saved rules and exceptions. |
| Keep named setups | Add profiles such as Work and Home. Each one stores a base homepage, weekly schedule, and date exceptions. Switching profiles leaves the pause and temporary homepage as they are. |
| Move settings | Open **Backup** to export JSON or import a file. An invalid file is rejected and does not change this device. |
| Fill the address from a tab | **Use the current tab’s address** reads the active tab and fills the base homepage field. It does not save until you click **Save homepage**. |
| Use a shortcut | Alt+Shift+O opens settings, Alt+Shift+Y ends the temporary homepage, and Alt+Shift+H pauses redirects for one hour. Under **Shortcuts**, **Open the browser shortcut page** opens `chrome://extensions/shortcuts`, where those shortcuts can be changed. |

With advanced features on, a new tab checks pause, then the temporary homepage, then a date exception, then the weekly schedule, then the base homepage. Weekly rules and exceptions follow the device’s local time. A few minutes before a temporary homepage ends, the extension icon shows the remaining minutes. Switching off takes effect on the next new tab and keeps your saved rules and the temporary homepage’s original expiry. When you switch back on, an expired temporary homepage is skipped.

Homepage settings are stored on this device. The extension requests `storage`, `activeTab`, `alarms`, `tabs`, and `offscreen`. Options and recovery are available in English and Simplified Chinese, with English as the fallback.

## Troubleshooting

If an automatic redirect stalls, use the recovery page to open the homepage manually, open Options, or retry.

## Changelog

See the [changelog](./CHANGELOG.md) for version history.

## License

[MIT](./LICENSE)
