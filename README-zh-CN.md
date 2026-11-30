<p align="center">
<a href="https://opc.fish" title="OPC.FISH Project."><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature-dark.svg"><img src="https://raw.githubusercontent.com/YE4IM/readme/main/project/assets/opc-fish-project-signature.svg" alt="OPC.FISH 项目署名" width="720"></picture></a>
</p>

# 主页新标签页

[English](./README.md) | [**中文**](./README-zh-CN.md)

一款 Chrome 扩展，让每个新标签页自动打开你选定的网站。

[![License: MIT](https://img.shields.io/badge/License-MIT-2563EB?style=flat&labelColor=1F2A37)](./LICENSE) [![Version: 2.4.1](https://img.shields.io/badge/Version-2.4.1-D9381E?style=flat&labelColor=1F2A37)](./manifest.json) [![Language: JavaScript](https://img.shields.io/badge/Language-JavaScript-0E8274?style=flat&labelColor=1F2A37)](./src) [![Platform: Browser Extension](https://img.shields.io/badge/Platform-Browser%20Extension-C6286B?style=flat&labelColor=1F2A37)](./manifest.json)

[查看安装步骤](#安装)

![选项页，基础主页为 https://kagi.com/](./assets/options-zh-CN.png)

## 目录

[概述](#概述) · [环境要求](#环境要求) · [安装](#安装) · [快速开始](#快速开始) · [用法](#用法) · [故障排除](#故障排除) · [变更日志](#变更日志) · [许可证](#许可证)

## 概述

新标签页可以打开常用搜索引擎、工作看板或本地服务。你可以设置每周安排，也可以在开会时临时切换到会议页面。

## 环境要求

- 支持 Manifest V3 和加载已解压扩展程序的 Google Chrome。

## 安装

1. 使用包含 `manifest.json` 的本仓库副本。若该版本已在 GitHub 发布，打开对应的 Release，从 **Assets** 下载 **Source code (zip)** 并解压。
2. 打开 `chrome://extensions`，开启**开发者模式**。
3. 点击**加载已解压的扩展程序**，选择包含 `manifest.json` 的目录。

要更新已解压安装的扩展，将解压后的扩展文件复制到原扩展目录，再到 `chrome://extensions` 点击该扩展的**重新加载**。本机已经保存的主页保持不变，并作为基础主页。

> [!NOTE]
> 主页同步已在 2.2.2 移除。本版本不再导入留在 Chrome 同步区的地址。如果这台设备在该版本之后还没有打开过扩展，请在选项页重新设置主页。

## 快速开始

打开一个新标签页。默认情况下，Chrome 会打开 `https://kagi.com/`。如需更换，打开扩展的**选项**，在**基础主页地址**中填入网址，再点击**保存主页**。高级功能关闭时，每个新标签页都会打开基础主页。

## 用法

打开**启用高级功能**开关后，即可使用临时主页、暂停跳转、每周安排、指定日期例外和按时间预览。临时主页、每周安排、按时间预览和备份分别在独立页签中打开。方案与基础主页放在一起。**当前主页**在两种模式下都留在顶部，并与扩展名称显示在一起。全新安装默认关闭。从 2.3.0 升级时，如果有已保存的每周规则或仍有效的临时主页，开关会自动打开。从 2.3.2 升级时，已保存的主页成为默认方案。

| 目标 | 选项中的操作 |
| --- | --- |
| 设置基础主页 | 选择 Kagi、Google、Bing 或 DuckDuckGo，也可输入 HTTP 或 HTTPS 网址。省略协议时使用 HTTPS。访问本地 HTTP 服务时填写完整地址，例如 `http://localhost:3000/`。 |
| 按每周安排切换 | 打开**每周安排**页签，填写名称、开始星期、起止时间和目标网址。规则在开始时刻生效，在结束时刻失效。周五 22:00 至 02:00 会持续到周六凌晨。启用的时段若有重叠，需先调整再保存。每周安排与基础主页分开保存。 |
| 临时切换主页 | 打开**临时主页**页签，输入网址，选择启用 30 分钟、1 小时或持续至指定时间。点击**提前结束**后，下一个新标签页按当前排程跳转。 |
| 查看跳转目标 | **当前主页**始终显示现在会打开的地址。启用高级功能后，打开**按时间预览**页签，可指定本地日期和时间，或查看临时主页到期时的结果。预览包含草稿和已保存的日期例外。新标签页使用已保存的排程。 |
| 暂停跳转 | 选择暂停 15 分钟、1 小时，或直到手动恢复。暂停期间新标签页停在恢复页。 |
| 指定某一天 | 在**每周安排**中添加日期例外。它只覆盖那一天，可以跨午夜，下周不再重复。**本周**时间条显示已保存的安排和例外。 |
| 保存几套方案 | 可以添加「上班」「在家」等方案。每套包含基础主页、每周安排和日期例外。切换方案时，暂停和临时主页保持不变。 |
| 换设备 | 打开**备份**导出 JSON 或导入文件。文件不合法时整份拒绝，不会改动当前设置。 |
| 用当前标签填地址 | **使用当前标签的地址**只读取当前窗口的活动标签，并填入基础主页输入框，不会直接保存。 |
| 使用快捷键 | Alt+Shift+O 打开设置，Alt+Shift+Y 提前结束临时主页，Alt+Shift+H 暂停跳转 1 小时。在**快捷键**中点击**打开浏览器的快捷键页面**，会打开 `chrome://extensions/shortcuts`，可在那里修改这三条快捷键。 |

启用高级功能后，新标签页依次检查暂停、临时主页、指定日期例外、每周安排和基础主页。每周安排和例外跟随设备当地时间。临时主页到期前几分钟，扩展图标会标出剩余时间。关闭开关后，下一个新标签页会打开基础主页，已保存的规则和临时主页的原到期时间都会保留。重新开启时，已到期的临时主页会被跳过。

主页设置仅保存在当前设备。扩展申请 `storage`、`activeTab`、`alarms`、`tabs` 和 `offscreen` 权限。选项页和恢复页支持英文与简体中文，其他语言使用英文。

## 故障排除

如果自动跳转迟迟未完成，可以在恢复页手动打开主页、进入选项页或重试。

## 变更日志

版本历史见[变更日志](./CHANGELOG-zh-CN.md)。

## 许可证

[MIT](./LICENSE)
