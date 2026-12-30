# CallSprig v3.3.0-rc.3 · Review sales calls and plan the next follow-up

**Pre-release · 预发布版**　[English guide](../README.md) · [中文指南](../README.zh-CN.md)

CallSprig turns Chinese sales calls into editable follow-up cards. On Windows, it transcribes desktop WeChat calls locally. You can also paste a transcript or dictate a note.

CallSprig 将中文销售通话整理成可核对的回访卡，支持 Windows 微信通话本机转写、报价核对和回访提醒。

## Release notes

CallSprig is the new name for Huifang AI. Paste a transcript, dictate a note or start a WeChat transcription from the new home screen. Review prices, customer wording and contact restrictions before saving. Press Ctrl + K to find a saved card.

Use the standalone evaluation page to explore 60 fixed HF-HARD-1 cases and 180 additional cases. Live model evaluation requires separate configuration and may incur charges.

The current code and documentation use the [MIT License](../LICENSE). Existing browser storage keys, backup formats and local speech component paths are unchanged. Use the same browser profile and local port to keep access to your records.

## 本版说明

回访簿更名为 **CallSprig**。首页支持粘贴通话、口述笔记和进入电脑版微信转写。保存前核对报价、客户原话和联系限制，保存后用 Ctrl + K 搜索。当前版本改用英文 MIT 许可证，新增中英文指南、贡献说明和问题模板。

独立评测页保留 HF-HARD-1 固定 60 题及 180 道补充题。离线回放无需密钥，云端实测需另行配置。请在获得授权后才开始转写，核对原话、金额和联系权限后再保存。

本次保留原有浏览器存储标识、备份格式和语音组件路径。升级时请沿用原浏览器配置和端口。离线 HTML 文件地址发生变化时，请先在旧版导出备份，再到新版导入。

## Files · 文件

| File | Purpose |
| --- | --- |
| `CallSprig-Windows-v3.3.0-rc.3.zip` | Windows source bundle and launchers · 完整版，语音组件另装 |
| `CallSprig-v3.3.0-rc.3.html` | Offline text demo · 离线文字版 |
| `CallSprig-Evaluation-v3.3.0-rc.3.html` | Offline benchmark explorer · 独立离线评测页 |

Live speech requires Windows 11 x64 and separate setup. The HTML files work without an API key. 云端分析需要单独配置，可能产生费用。

## Quick start · 快速上手

Open the text demo in Edge or Chrome and choose **试试示例 → 整理回访**. For the full app, extract the ZIP, install Node.js 22.13 or newer and run `Start-CallSprig.cmd`.

离线体验请直接打开文字版 HTML。完整版需先解压 ZIP，安装 Node.js 22.13 或更高版本，再双击 `Start-CallSprig.cmd`。语音转写另需 64 位 Python 3.11–3.13，首次使用请运行 `Setup-Speech.cmd`，再用“试转模拟通话”检查环境。
