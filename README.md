<div align="center">
  <img src="docs/callsprig.svg" width="64" height="64" alt="">
  <h1>CallSprig</h1>

  **Turn Chinese sales calls into follow-up notes you can check against the transcript.**

  把中文销售通话整理成回访卡，对照原话核实报价、联系时间和客户要求。

  [English](README.md) · [简体中文](README.zh-CN.md) · [MIT License](LICENSE)

</div>

[Download v3.3.0-rc.3 (pre-release)](https://github.com/ztm8018/huifang-ai/releases/tag/v3.3.0-rc.3) · [Quick start](#quick-start) · [Example](#example) · [Live calls](#live-calls-on-windows) · [Privacy](#privacy-and-storage) · [Evaluation](#evaluation) · [Contributing](CONTRIBUTING.md)

A customer asks for a WeChat message tomorrow at 3 PM and says not to call. CallSprig puts the request, the time, and the original wording on one editable card. You decide what to save and when to follow up.

![CallSprig home screen with fictional customer records, a transcript box and the live call button](docs/home.png)

## Quick start

**Have the offline HTML?** Open `CallSprig-v*.html` in Edge or Chrome. Choose **试试示例** (load example), then **整理回访** (draft follow-up). This path runs entirely in your browser, without an API key.

**Running from source?** Install [Node.js](https://nodejs.org/) 22.13 or newer. In the folder containing `package.json`, run

```sh
npm start
```

Open [the local app](http://127.0.0.1:4173/) or [explore fictional records](http://127.0.0.1:4173/#preview). The text app uses Node's built-in modules. On Windows, you can also double-click `Start-CallSprig.cmd`. Keep the terminal open while you work.

The interface and speech models are designed for Mandarin Chinese. The English guide includes the button labels you'll see in the app.

| What you want to do | Where to start |
| --- | --- |
| Paste a transcript or write notes | Use the home input and press **Ctrl + Enter**. Identify the customer if prompted. Personal recollections start with reminders paused. |
| Check an amount | Open **设置与更多 → 通话分析 → 试试错价核对** to try the example below. |
| Find a past conversation | Press **Ctrl + K** to search saved cards, or open **客户档案** for a customer timeline. |
| Plan the next contact | Review the time, channel and restrictions before saving. Open **待回访** for pending items or **今日工作台** for the calendar. |
| Export records and reminders | Open **设置与更多 → 数据与提醒** to back up cards as JSON or export future reminders as an ICS file. |

## Example

The built-in price check uses this fictional call.

```text
销售：一年49000元，优惠到39800元要销售总监签字。
客户：我们预留了五万，没签字的价别写进去。明天下午三点给我发微信。
```

| Follow-up card | What the caller actually said |
| --- | --- |
| Annual quote | ¥49,000 |
| Proposed discount | ¥39,800, subject to approval by the sales director |
| Customer's reserve | ¥50,000 |
| Next step | Message the customer on WeChat tomorrow at 15:00. Leave the unapproved price out. |

The demo deliberately puts **¥49,800** in a task. CallSprig flags the unsupported figure and shows the source lines. Select **定位并修改** to review the task before saving.

![An editable follow-up card flags 49,800 against a 49,000 quote and shows both original lines](docs/quote-check.png)

## Live calls on Windows

1. On Windows 11 x64, install 64-bit Python 3.11–3.13 and run `Setup-Speech.cmd`. Initial setup downloads roughly 954 MB of model files plus dependencies.
2. Start CallSprig, choose **开始通话**, then **试转模拟通话** to try synthetic speech without opening the microphone.
3. For a real desktop WeChat call, obtain consent first. Connect the call, confirm permission and select **开始转写**. The app displays microphone and WeChat playback separately. The microphone icon on the home page opens personal dictation.
4. CallSprig drafts a card when WeChat releases the microphone. If the session stays open, select **结束并生成总结**. Check names, amounts, negations and dates before saving.

Live captions are provisional. The local speech model checks each phrase again after a pause. Conflicting figures or contact instructions can pause reminders for review. [Speech test notes and limitations](speech/README.md) are available in Chinese.

## Privacy and storage

- **Local by default.** The app listens on loopback. Audio is processed in memory. Draft text and saved cards stay in the current browser profile and site storage. Export a backup before clearing data or changing browsers or ports.
- **Optional cloud analysis.** In **设置与更多 → 模型设置**, choose DeepSeek or OpenAI. Submitting a transcript sends its text and customer label to that provider and may incur charges. The optional DeepSeek summary for live calls requires a separate selection. Share only authorized, redacted content.
- **You control contact.** The app never sends customer messages or places calls. Browser notifications require an open page. Calendar exports are snapshots. Review amounts, deadlines and contact permission yourself.

## Evaluation

```sh
npm test
npm run demo
npm run evaluation
```

- `npm test` runs local checks without a cloud API. Hardware-specific checks can be skipped when components are missing.
- `npm run demo` repeats the checks and builds two standalone HTML files in `dist/`.
- `npm run evaluation` starts a [separate evaluation app](http://127.0.0.1:4174/). Its [HF-HARD-1 benchmark](eval/README.md) contains 60 fixed cases, with 180 additional cases available separately. Replaying saved outputs and running a fresh paid model evaluation are separate operations.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| No microphone button | The offline HTML supports text only. Start the Windows app for speech. |
| Blank live captions | Try the synthetic call, then check the selected input device and its level meter. |
| Missing records | Leave preview mode. Use the browser profile and port where you saved the cards. |
| Port already in use | Try `npm start -- --port 4180` and open the address printed by the server. |

## Contributing and license

Read the [contribution guide](CONTRIBUTING.md) and [security policy](SECURITY.md). Please use fictional transcripts when reporting issues.

Copyright (c) 2026 [ztm8018](https://github.com/ztm8018). Released under the [MIT License](LICENSE). Third-party speech models and dependencies retain their own licenses.
