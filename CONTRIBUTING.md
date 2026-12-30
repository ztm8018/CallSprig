# Contributing to CallSprig · 贡献指南

[English README](README.md) · [中文说明](README.zh-CN.md) · [Security](SECURITY.md)

## Reproduce the issue

Use Node.js 22.13 or newer. Run `npm start` from the repository root and open [the local preview](http://127.0.0.1:4173/#preview). Preview mode uses fictional customers and keeps edits in the page.

Share a short invented conversation, the expected card and the result you saw. Include the app version, operating system, browser and input mode. Remove keys, account details, file paths and real customer information from screenshots and logs.

## Make and check a change

1. Keep changes focused. For UI work, check both wide and narrow windows and include a screenshot with fictional data.
2. Add a regression case to `test/` for behavior changes. Keep the fixed HF-HARD-1 cases, labels and order intact for comparisons. Propose new cases separately.
3. Run `npm run demo`. It runs the local tests and builds both offline pages. Open each file, check the relevant flow, and mention skipped checks in the pull request.
4. For speech work, check the synthetic demo first. Optional Windows speech tests are documented in [speech/README.md](speech/README.md). No paid provider call is required to contribute.

## 中文速览

- 从根目录运行 `npm start`，在[演示模式](http://127.0.0.1:4173/#preview)复现问题。请说明版本、浏览器、输入方式、预期和实际结果。
- 只使用虚构通话。提交前移除真实客户资料、音频、密钥、账号、个人路径和本地导出文件。
- 保持 HF-HARD-1 的题面、标签与顺序不变。新增案例放在独立测试里，便于与旧版对照。
- 提交前运行 `npm run demo`，检查两份离线 HTML。界面改动请附宽屏和窄屏截图，说明未测项目。无需调用付费模型。

Contributions are distributed under the project's [MIT License](LICENSE).
