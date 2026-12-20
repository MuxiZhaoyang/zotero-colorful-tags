# Zotero Colorful Tags · 多彩标签

**v1.2.4 · Zotero 10 · Windows / macOS · English / 简体中文**

[English](#english) · [简体中文](#简体中文) · [Release notes · 更新说明](CHANGELOG.md)

## English

Color as many tags as you need. Choose a color with the picker, HEX or RGB, reuse it across tags, and organize tags into groups. Zotero shows colored tags in bold above uncolored tags, with shortcuts 1–9 first. The item list keeps Zotero’s stacked dots.

**Tag management** — Deleted tags no longer linger as gray entries. Renaming a tag preserves its color and group. Use **Remove color and group** to clear local styling, or **Delete tag from library…** to remove the tag from every item in the library after confirmation. Splitting a tag clears the original tag’s settings.

### Install and use

1. Download the **.xpi** file from the latest GitHub Release. Drag it into **Tools → Plugins** in Zotero. Install newer versions the same way.
2. Right-click a tag in the lower-left pane and choose **Assign Color**, or open **Tools → Colorful Tags**.
3. Pick a color, optionally enter a group, then click **Save** (Ctrl+S / ⌘S).

### Data isolation

When you first open a library, the plugin copies its native tag colors once, keeping any existing plugin colors. Changes and resets stay local. Clearing the palette does not trigger another import. The editor lists uncolored tags first and includes an **Uncolored** filter. Number keys 1–9 follow Zotero until you set a local mapping. Choose **Use Zotero shortcuts** and save to switch back. Pressing a mapped key adds or removes the tag on selected items.

Disabling or uninstalling the plugin removes its display changes. It does not undo intentional item edits or reset existing native colors, including colors saved by earlier builds. Local preferences are kept for reinstallation.

The interface follows Zotero’s language and defaults to English. Tested on Windows with Zotero 10.0.11. macOS has not been tested on hardware.

## 简体中文

为任意数量的标签配色。可用取色器、HEX 或 RGB 指定颜色，多个标签可以同色，也可以按组管理。左下角的彩色标签以粗体显示在普通标签上方，快捷标签按数字键 1–9 的顺序排在最前。文献列表沿用 Zotero 原生圆点堆叠。

**标签管理** — 删除标签后不再残留灰色条目，重命名会保留配色和分组。**移除自定义颜色与分组** 只清除本地设置，**从库中删除标签…** 则会在确认后从该库所有条目中移除标签。拆分后清除原标签的设置。

### 安装与使用

1. 从 GitHub 最新正式版的 **Assets** 下载 **.xpi** 文件，拖入 Zotero 的 **工具 → 插件** 窗口。更新时可直接覆盖安装。
2. 右键左下角的标签，选择 **分配颜色**，或打开 **工具 → 多彩标签**。
3. 选择颜色，按需填写分组，点击 **保存**（Ctrl+S / ⌘S）。

### 数据隔离

首次打开每个文献库时，插件自动复制一次原生标签配色，保留已有的插件配色。此后配色、分组和自定义快捷键只保存在本机插件设置中。清空配色后不会再次导入。配置窗口优先列出未配色标签，也可选择 **未配色** 单独筛选。数字键 1–9 默认沿用原生设置，自定义后只在插件启用期间生效。点击 **沿用原生快捷键** 并保存即可切回。按下已映射的数字键会给选中文献添加或移除标签。

停用或卸载会移除插件显示效果，保留本地偏好供重装使用。已执行的文献标签操作不会撤销，已存在的原生颜色（包括旧版曾写入的设置）不会自动清空。

界面跟随 Zotero 的语言，中文以外默认显示英文。已在 Windows 的 Zotero 10.0.11 上测试，macOS 尚未实机验证。

## Build · 构建

- Windows (PowerShell 7) — `./build.ps1`
- macOS — `zip -r -X Zotero-Colorful-Tags-1.2.4.xpi manifest.json bootstrap.js _locales`
