<div align="center">

<img src="icons/icon128.png" width="96" alt="">

# Small GPT

**A tiny Gemini chat in your toolbar. Select text, tap an action, copy the answer.**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-6c58c9)
![Gemini](https://img.shields.io/badge/Powered%20by-Gemini-4285f4)
![No build step](https://img.shields.io/badge/Build-none-1db954)
![License: MIT](https://img.shields.io/badge/License-MIT-ffd166)

</div>

## What problem does it solve?
A quick question often means opening a chat site, switching tabs and reading a long reply. Small GPT puts a small Gemini chat in your toolbar, using your own API key, in Chromium-based browsers such as Chrome, Edge, Brave, Opera and Vivaldi.

### How do I use Gemini in my browser with my own API key?
Get a key from [Google AI Studio](https://aistudio.google.com/apikey), install Small GPT, paste the key in **Settings** and click **Save**.

### Is there a simple alternative to the built-in browser AI assistant?
Small GPT is a popup that opens only when you want it (**Alt+G**), with short, direct replies by default.

### How can I summarize or explain selected text on a web page?
Select the text, open Small GPT and tap **Summarize** or **Explain**.

### Can I fix grammar or rewrite a message without opening a chat site?
Yes. Select or paste the text, tap **Fix grammar** or **Rewrite**, then copy the result.

## Features
- **Quick actions:** Summarize, Rewrite, Fix grammar, Reply, Explain, Translate (English, or Hindi if the text is already English)
- **Page selection:** pull in the text you highlighted on a page
- **Images:** attach, paste or drag and drop, up to 6 at a time
- **Streaming replies** with Stop, Retry and one-click copy
- **Chat history** saved in your browser, with multi-select delete
- **Your choice of model** and reply style
- Opens with **Alt+G**

## Install
1. Click **Code → Download ZIP** and unzip it.
2. Open `chrome://extensions` (or `brave://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder.

## Set up
1. Get an API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Open Small GPT, paste the key in **Settings** and click **Save**.

Usage limits and any charges depend on your Google account.

## Privacy
- Your messages and images go directly to Google's Gemini API. There is no other server.
- Your key and history are stored in this browser's extension storage, **not encrypted**. Don't use it on a shared computer.
- Page text is read only for **Page selection** and quick actions.

## Good to know
- Keep the popup open until the reply finishes; closing it stops the request.
- Page selection doesn't work on browser pages such as `chrome://`.

## License
[MIT](LICENSE) © Tanmay Verma
