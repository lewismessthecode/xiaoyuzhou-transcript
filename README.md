# Xiaoyuzhou Transcript

Local web app for extracting official timestamped transcripts from Xiaoyuzhou episode links.

[中文说明](./README.zh-CN.md)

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

### Get Credentials From iOS With Proxyman

Xiaoyuzhou's useful API credentials live in the iOS app requests. The easiest way to read them is Proxyman on macOS. Charles and mitmproxy can also work, but Proxyman has the least setup friction for iPhone.

Before you start:

- Your Mac and iPhone must be on the same Wi-Fi.
- Temporarily turn off iCloud Private Relay or VPN on the iPhone if traffic does not appear.
- Keep Xiaoyuzhou logged in on the iPhone.
- Only copy your own account headers. Do not share the values.

#### 1. Configure Proxyman On Mac

1. Install and open Proxyman on your Mac.
2. Keep the Proxyman proxy running. The default proxy port is usually `9090`.
3. Find your Mac's Wi-Fi IP address. Proxyman often shows this in its iOS setup screen. You can also run:

```bash
ipconfig getifaddr en0
```

Example output:

```text
192.168.31.20
```

#### 2. Configure iPhone Wi-Fi Proxy

1. On the iPhone, open `Settings -> Wi-Fi`.
2. Tap the info icon next to your current Wi-Fi.
3. Scroll to `Configure Proxy`.
4. Choose `Manual`.
5. Set:

```text
Server: your Mac Wi-Fi IP, for example 192.168.31.20
Port:   Proxyman's proxy port, usually 9090
```

6. Tap `Save`.

If this is correct, Proxyman should start showing requests from the iPhone.

#### 3. Install And Trust The Proxyman Certificate

1. On iPhone Safari, open the Proxyman certificate install page shown by Proxyman, usually:

```text
http://proxy.man/ssl
```

2. Download the certificate profile.
3. Install it:

```text
Settings -> General -> VPN & Device Management
```

4. Trust it:

```text
Settings -> General -> About -> Certificate Trust Settings
```

5. Turn on full trust for the Proxyman certificate.

Installing the profile is not enough. The second trust step is required, otherwise Proxyman will only show encrypted `CONNECT` rows.

#### 4. Enable SSL Proxying For Xiaoyuzhou

1. In Proxyman, filter requests by:

```text
api.xiaoyuzhoufm.com
```

2. If you only see an encrypted `CONNECT https://api.xiaoyuzhoufm.com` row, click it.
3. In the right response panel, click the button like `Enable only this domain`.
4. Trigger Xiaoyuzhou again on the iPhone.

After SSL proxying is enabled and the iPhone certificate is trusted, you should see real `GET` or `POST` requests instead of only `CONNECT`.

#### 5. Trigger Xiaoyuzhou Requests

On the iPhone:

1. Force close and reopen Xiaoyuzhou if needed.
2. Open any episode page.
3. Play the episode for a few seconds.
4. Open the transcript/caption panel if the episode has one.

Back in Proxyman, select a fresh request to:

```text
https://api.xiaoyuzhoufm.com/...
```

Open `Request -> Headers`, then copy these headers into `.env`:

```text
x-jike-access-token      -> XIAOYUZHOU_ACCESS_TOKEN
x-jike-refresh-token     -> XIAOYUZHOU_REFRESH_TOKEN
x-jike-device-id         -> XIAOYUZHOU_DEVICE_ID
x-jike-device-properties -> XIAOYUZHOU_DEVICE_PROPERTIES
```

`x-jike-device-properties` may be empty or absent in some requests. Fill it if you see it; otherwise leave `XIAOYUZHOU_DEVICE_PROPERTIES=` empty.

#### 6. Turn Off iPhone Proxy After Copying

After you have copied the values:

```text
Settings -> Wi-Fi -> current Wi-Fi -> Configure Proxy -> Off
```

This avoids accidentally routing normal iPhone traffic through your Mac later.

#### Proxyman Troubleshooting

- Only `CONNECT` rows appear: trust the certificate under `Certificate Trust Settings`, then enable SSL proxying for `api.xiaoyuzhoufm.com`.
- No iPhone traffic appears: confirm Mac and iPhone are on the same Wi-Fi, the iPhone proxy server is the Mac Wi-Fi IP, and the port is Proxyman's proxy port.
- Xiaoyuzhou cannot load: turn off VPN/iCloud Private Relay, then retry. After copying headers, turn the Wi-Fi proxy off.
- Headers are missing on one request: click another `api.xiaoyuzhoufm.com` request. Auth headers may not be present on every request.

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
