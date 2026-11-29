<p align="center">
<a href="https://opc.fish" title="OPC.FISH Project."><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature-dark.svg"><img src="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature.svg" alt="OPC.FISH Project" width="720"></picture></a>
</p>

# Homepage New Tab

[**English**](./README.md) | [中文](./README-zh-CN.md)

A Chrome extension that opens a website of your choice whenever you open a new tab.

[![License: MIT](https://img.shields.io/badge/License-MIT-2563EB?style=flat&labelColor=1F2A37)](./LICENSE) [![Version: 2.3.2](https://img.shields.io/badge/Version-2.3.2-D9381E?style=flat&labelColor=1F2A37)](./manifest.json) [![Language: JavaScript](https://img.shields.io/badge/Language-JavaScript-0E8274?style=flat&labelColor=1F2A37)](./src) [![Platform: Browser Extension](https://img.shields.io/badge/Platform-Browser%20Extension-C6286B?style=flat&labelColor=1F2A37)](./manifest.json)

[Go to installation](#installation)

## Contents

[Overview](#overview) · [Requirements](#requirements) · [Installation](#installation) · [Quick Start](#quick-start) · [Usage](#usage) · [Troubleshooting](#troubleshooting) · [Testing](#testing) · [Changelog](#changelog) · [License](#license)

## Overview

Start new tabs at your search engine, work dashboard, or local service. Set weekly hours for a different destination or switch to a meeting page temporarily.

## Requirements

- Google Chrome with support for Manifest V3 and loading unpacked extensions.
- Node.js to run the tests.

## Installation

1. Open the [latest GitHub Release](https://github.com/YE4IM/chrome-new-tab-page/releases/latest), download **Source code (zip)** from **Assets**, and extract it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.

To update an existing unpacked installation, copy the extracted extension files into the existing extension directory. Then open `chrome://extensions` and click **Reload** on the extension. A homepage already saved on this device stays as it is and becomes the base homepage.

> [!NOTE]
> Homepage sync was removed in 2.2.2. This version no longer imports an address left in Chrome sync. If this device has not opened the extension since before that release, set the homepage again in Options.

## Quick Start

Open a new tab. With the default settings, Chrome opens `https://kagi.com/`. To use another site, open the extension’s **Options**, enter its address under **Base homepage URL**, and click **Save homepage**. With advanced features off, every new tab opens the base homepage.

## Usage

Turn on **Enable advanced features** to use a temporary homepage, a weekly schedule, and time previews. Those three settings open as separate tabs. **Current homepage** stays at the top, next to the extension name, in both modes. New installations start with the switch off. An upgrade from 2.3.0 turns it on if you have a saved weekly rule or a temporary homepage that is still active.

| To | In Options |
| --- | --- |
| Set a base homepage | Choose Kagi, Google, Bing, or DuckDuckGo, or enter an HTTP or HTTPS address. The extension assumes HTTPS if you omit the scheme. Enter the full address for a local HTTP service, such as `http://localhost:3000/`. |
| Schedule a different homepage | Open the **Weekly schedule** tab and add a name, starting days, hours, and a destination. The start is inclusive and the end is exclusive. A Friday rule from 22:00 to 02:00 runs into Saturday. Adjust overlapping enabled rules before saving. Save the weekly schedule independently of the base homepage. |
| Switch temporarily | Open the **Temporary homepage** tab, enter a destination, and enable it for 30 minutes, one hour, or until a date and time you choose. Select **End early** to apply the current schedule to the next new tab. |
| Check a destination | **Current homepage** is always shown and reflects what opens now. With advanced features on, open **Preview by time** to check a local date and time or jump to the temporary homepage’s expiry. The preview includes your draft. New tabs use the saved schedule. |

With advanced features on, a new tab checks the temporary homepage first, then the weekly schedule, then the base homepage. Weekly rules follow the device’s local time. Switching off takes effect on the next new tab and keeps your saved rules and the temporary homepage’s original expiry. When you switch back on, an expired temporary homepage is skipped.

Homepage settings are stored on this device. The extension requests only the `storage` permission. Options and recovery are available in English and Simplified Chinese, with English as the fallback.

## Troubleshooting

If an automatic redirect stalls, use the recovery page to open the homepage manually, open Options, or retry.

## Testing

Run the tests from the repository root.

```bash
node --test
```

See the [browser test report](./docs/browser-test-report.md) for the Chrome upgrade and restart checks.

## Changelog

See the [changelog](./CHANGELOG.md) for version history.

## License

[MIT](./LICENSE)
