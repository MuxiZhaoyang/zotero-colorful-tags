# Zotero Colorful Tags · 多彩标签

**Zotero 10 · Windows / macOS · English / 简体中文**

[English](#english) · [简体中文](#简体中文)

## English

Color as many tags as you need. Choose a color with the picker, HEX or RGB, reuse it across tags, and organize tags into groups. The item list keeps Zotero’s stacked dots. The nine number keys still work as usual.

### Install and use

1. Download the **.xpi** file from the latest GitHub Release. Drag it into **Tools → Plugins** in Zotero. Install newer versions the same way.
2. Right-click a tag in the lower-left pane and choose **Assign Color**, or open **Tools → Colorful Tags**.
3. Pick a color, optionally enter a group, then click **Save** (Ctrl+S / ⌘S).

Colors and groups are local to each library on this device. Groups are filters in the editor. Changing colors does not modify item tags. Changing the shortcut list or order requires confirmation and replaces the library’s native color settings, which Zotero can sync.

The interface follows Zotero’s language and defaults to English. Tested on Windows with Zotero 10.0.11. macOS has not been tested on hardware.

## 简体中文

为任意数量的标签配色。可用取色器、HEX 或 RGB 指定颜色，多个标签可以同色，也可以按组管理。文献列表沿用 Zotero 原生圆点堆叠，数字键 1–9 继续可用。

### 安装与使用

1. 从 GitHub 最新正式版的 **Assets** 下载 **.xpi** 文件，拖入 Zotero 的 **工具 → 插件** 窗口。更新时可直接覆盖安装。
2. 右键左下角的标签，选择 **分配颜色**，或打开 **工具 → 多彩标签**。
3. 选择颜色，按需填写分组，点击 **保存**（Ctrl+S / ⌘S）。

配色和分组按文献库保存在本机。分组用于在插件窗口内筛选标签。单独改色不会修改文献标签。调整快捷键名单或顺序并确认后，会替换该库的原生颜色设置，Zotero 可将此变更同步到其他设备。

界面跟随 Zotero 的语言，中文以外默认显示英文。已在 Windows 的 Zotero 10.0.11 上测试，macOS 尚未实机验证。

## Build · 构建

- Windows (PowerShell 7) — `./build.ps1`
- macOS — `zip -r -X Zotero-Colorful-Tags.xpi manifest.json bootstrap.js _locales`
