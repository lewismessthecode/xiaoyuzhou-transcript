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

Xiaoyuzhou's web app is very limited and does not expose a normal web login. In practice, these credentials come from the Xiaoyuzhou mobile app's API requests.

The app supports two credential sources:

1. `.env` in this project
2. OpenCLI-compatible credential file at:

```text
~/.opencli/xiaoyuzhou.json
```

Use `.env` first if you are setting this up manually.

### `.env` Setup

Create `.env` from the example:

```bash
cp .env.example .env
```

Then fill it like this:

```bash
XIAOYUZHOU_ACCESS_TOKEN=<access-token>
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_EXPIRES_AT=
XIAOYUZHOU_DEVICE_ID=<device-id>
XIAOYUZHOU_DEVICE_PROPERTIES=
PORT=5173
HOST=127.0.0.1
```

How to get the values from iOS:

The easiest path on iPhone is Proxyman on macOS. Charles or mitmproxy also work, but Proxyman has the least setup friction.

1. Install and open Proxyman on your Mac.
2. In Proxyman, enable HTTPS response/request inspection for `api.xiaoyuzhoufm.com`.
3. Find your Mac's Wi-Fi IP address. In Proxyman this is usually shown in the iOS setup guide, or you can run:

```bash
ipconfig getifaddr en0
```

4. On iPhone, connect to the same Wi-Fi as your Mac.
5. On iPhone, open `Settings -> Wi-Fi -> your current Wi-Fi -> Configure Proxy`.
6. Choose `Manual`.
7. Set:

```text
Server: your Mac Wi-Fi IP, for example 192.168.31.20
Port:   Proxyman's proxy port, usually 9090
```

8. On iPhone Safari, open the Proxyman certificate install page shown by Proxyman, usually:

```text
http://proxy.man/ssl
```

9. Install the downloaded profile:

```text
Settings -> General -> VPN & Device Management
```

10. Trust the certificate:

```text
Settings -> General -> About -> Certificate Trust Settings
```

Turn on full trust for the Proxyman certificate.

11. Open Xiaoyuzhou on your iPhone and make sure you are logged in.
12. Open any episode page, play an episode, or open the transcript panel.
13. In Proxyman, filter requests by:

```text
api.xiaoyuzhoufm.com
```

14. Click one request to `https://api.xiaoyuzhoufm.com/...`, then inspect request headers.
15. Copy these request headers into `.env`:

```text
x-jike-access-token      -> XIAOYUZHOU_ACCESS_TOKEN
x-jike-refresh-token     -> XIAOYUZHOU_REFRESH_TOKEN
x-jike-device-id         -> XIAOYUZHOU_DEVICE_ID
x-jike-device-properties -> XIAOYUZHOU_DEVICE_PROPERTIES
```

If you can see the domain but HTTPS bodies/headers are unreadable, the iPhone certificate trust step is usually missing. If the app stops loading while proxying, turn the proxy off after copying the headers.

Field guide:

| Field | Required | What to put |
| --- | --- | --- |
| `XIAOYUZHOU_ACCESS_TOKEN` | Recommended | The current `x-jike-access-token` from your own Xiaoyuzhou session. It may expire quickly. |
| `XIAOYUZHOU_REFRESH_TOKEN` | Recommended | The `x-jike-refresh-token`. If this is present, the app can refresh expired access tokens. |
| `XIAOYUZHOU_EXPIRES_AT` | Optional | Token expiry timestamp in milliseconds. Leave empty if unsure. |
| `XIAOYUZHOU_DEVICE_ID` | Recommended | The `x-jike-device-id` associated with the session. |
| `XIAOYUZHOU_DEVICE_PROPERTIES` | Optional | The `x-jike-device-properties` header value. Leave empty if you do not have it. |
| `PORT` | Optional | Local server port. Default is `5173`. |
| `HOST` | Optional | Keep `127.0.0.1` for local-only access. |

Minimum practical setup:

```bash
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_DEVICE_ID=<device-id>
HOST=127.0.0.1
PORT=5173
```

Best setup:

```bash
XIAOYUZHOU_ACCESS_TOKEN=<access-token>
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_DEVICE_ID=<device-id>
XIAOYUZHOU_DEVICE_PROPERTIES=
HOST=127.0.0.1
PORT=5173
```

Check whether the app can read your local configuration:

```bash
npm run check:credentials
```

This command only prints whether fields are present and their lengths. It does not print token values.

After editing `.env`, restart the dev server:

```bash
npm run dev
```

Then open:

```text
http://127.0.0.1:5173
```

Important: do not commit `.env`. It is already ignored by git.

`npm run dev` loads `.env` automatically.

### OpenCLI-Compatible File

If you already use OpenCLI, this app can read the same file:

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
