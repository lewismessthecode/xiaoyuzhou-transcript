# Xiaoyuzhou Transcript

Local web app for extracting official timestamped transcripts from Xiaoyuzhou episode links.

Paste a single episode URL, and the app returns copyable plain text plus downloadable `.txt` and `.srt` files.

## What It Does

- Reads public episode metadata from `https://www.xiaoyuzhoufm.com/episode/...`.
- Uses your own Xiaoyuzhou credentials locally to call the official transcript endpoint.
- Formats transcript lines like:

```text
[00:09] 搜索永远是一个最快捷、最方便的一个形式。
[01:02] 我们做 GEO 其实就是去干预 AI 的一个检索分析过程。
```

This version does not run ASR. If Xiaoyuzhou does not have an official transcript for an episode, the app reports that clearly.

## Quick Start

Requirements:

- Node.js 22 or newer
- Xiaoyuzhou account credentials from your own logged-in session

Install and run:

```bash
npm install
cp .env.example .env
npm run dev
```

Open:

```text
http://127.0.0.1:5173
```

## Credentials

The app supports either `.env` variables or the OpenCLI-compatible credential file at:

```text
~/.opencli/xiaoyuzhou.json
```

Environment variables:

```bash
XIAOYUZHOU_ACCESS_TOKEN=
XIAOYUZHOU_REFRESH_TOKEN=
XIAOYUZHOU_EXPIRES_AT=
XIAOYUZHOU_DEVICE_ID=
XIAOYUZHOU_DEVICE_PROPERTIES=
```

OpenCLI-compatible JSON:

```json
{
  "access_token": "...",
  "refresh_token": "...",
  "expires_at": 1782100000000,
  "device_id": "...",
  "device_properties": ""
}
```

`refresh_token` is recommended. Xiaoyuzhou access tokens can expire quickly, and the app refreshes them when possible.

## Privacy

- The server binds to `127.0.0.1` by default.
- Tokens stay server-side and are never returned to the browser.
- Transcript output is not written to disk by default.
- `.env`, credential files, transcript exports, logs, and build output are ignored by git.

Do not expose this server on a public network unless you add authentication and understand the risks.

## Troubleshooting

- `Credentials are missing`: fill `.env` or create `~/.opencli/xiaoyuzhou.json`.
- `小宇宙凭证无效或已过期`: refresh your Xiaoyuzhou credentials.
- `该单集没有可用官方字幕`: the episode may not have Xiaoyuzhou official captions.
- `无法读取小宇宙页面里的 episode metadata`: the pasted URL may be invalid, private, removed, or Xiaoyuzhou changed its page shape.

## Scripts

```bash
npm run dev      # local app at 127.0.0.1:5173
npm test         # unit/API/UI tests
npm run build    # TypeScript check and production build
npm start        # serve production build after npm run build
```

## Notes

This relies on Xiaoyuzhou internal mobile-style endpoints. It is intended as a local self-use tool and may break if Xiaoyuzhou changes its API or access policy.
