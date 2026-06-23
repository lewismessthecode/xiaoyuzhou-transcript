# 小宇宙 Transcript

一个本地网页工具：粘贴小宇宙单集链接，读取小宇宙官方字幕，并导出带时间戳的完整 transcript。

[English README](./README.en.md)

输入：

```text
https://www.xiaoyuzhoufm.com/episode/...
```

输出：

```text
[00:09] 搜索永远是一个最快捷、最方便的一个形式。
[01:02] 我们做 GEO 其实就是去干预 AI 的一个检索分析过程。
```

网页里可以直接复制 transcript，也可以下载 `.txt` 或 `.srt`。

## 功能

- 从小宇宙公开单集页读取 episode metadata。
- 使用你自己的小宇宙登录凭证，在本机调用小宇宙官方字幕接口。
- 输出纯文本+时间戳 transcript。
- 不做 ASR。某个节目如果没有小宇宙官方字幕，工具会明确提示。

## 快速开始

要求：

- Node.js 22 或更新版本
- 一份来自你自己小宇宙 iOS App 登录状态的 API 凭证

安装：

```bash
npm install
cp .env.example .env
```

启动：

```bash
npm run dev
```

打开：

```text
http://127.0.0.1:5173
```

## 配置 `.env`

先复制示例文件：

```bash
cp .env.example .env
```

然后把 `.env` 填成这样：

```bash
XIAOYUZHOU_ACCESS_TOKEN=<access-token>
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_EXPIRES_AT=
XIAOYUZHOU_DEVICE_ID=<device-id>
XIAOYUZHOU_DEVICE_PROPERTIES=
PORT=5173
HOST=127.0.0.1
```

字段说明：

| 字段 | 是否建议填写 | 说明 |
| --- | --- | --- |
| `XIAOYUZHOU_ACCESS_TOKEN` | 建议 | 来自请求 header `x-jike-access-token`。可能很快过期。 |
| `XIAOYUZHOU_REFRESH_TOKEN` | 强烈建议 | 来自请求 header `x-jike-refresh-token`。有它才能自动刷新 access token。 |
| `XIAOYUZHOU_EXPIRES_AT` | 可空 | token 过期时间，毫秒时间戳。不知道就留空。 |
| `XIAOYUZHOU_DEVICE_ID` | 建议 | 来自请求 header `x-jike-device-id`。 |
| `XIAOYUZHOU_DEVICE_PROPERTIES` | 可空 | 来自请求 header `x-jike-device-properties`。没有就留空。 |
| `PORT` | 可空 | 本地端口，默认 `5173`。 |
| `HOST` | 建议保留 | 默认 `127.0.0.1`，只允许本机访问。 |

最小可用配置：

```bash
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_DEVICE_ID=<device-id>
HOST=127.0.0.1
PORT=5173
```

最佳配置：

```bash
XIAOYUZHOU_ACCESS_TOKEN=<access-token>
XIAOYUZHOU_REFRESH_TOKEN=<refresh-token>
XIAOYUZHOU_DEVICE_ID=<device-id>
XIAOYUZHOU_DEVICE_PROPERTIES=
HOST=127.0.0.1
PORT=5173
```

填完后检查：

```bash
npm run check:credentials
```

这个命令只会显示字段是否存在和长度，不会打印 token 原文。

## 用 Proxyman 从 iOS 获取小宇宙凭证

小宇宙网页端没有完整登录能力，所以凭证要从手机 App 的 API 请求里拿。推荐用 macOS 上的 Proxyman 抓 iPhone 请求。Charles 或 mitmproxy 也可以，但 Proxyman 对 iOS 最省心。

开始前确认：

- Mac 和 iPhone 连接同一个 Wi-Fi。
- iPhone 上的小宇宙已经登录。
- 如果 iPhone 开了 VPN 或 iCloud Private Relay，先临时关闭。
- 这些 token 是你自己的账号凭证，不要发给别人，不要提交到 Git。

### 1. 在 Mac 上准备 Proxyman

1. 安装并打开 Proxyman。
2. 确认 Proxyman 正在监听代理端口，默认通常是 `9090`。
3. 找到 Mac 的 Wi-Fi IP。Proxyman 的 iOS setup 页面通常会显示，也可以运行：

```bash
ipconfig getifaddr en0
```

如果输出：

```text
192.168.31.20
```

后面 iPhone 代理里的 Server 就填这个。

### 2. 在 iPhone 上设置 Wi-Fi 代理

1. 打开 `设置 -> Wi-Fi`。
2. 点当前 Wi-Fi 右边的信息按钮。
3. 滚到最下面，点 `配置代理`。
4. 选择 `手动`。
5. 填：

```text
服务器: 你的 Mac Wi-Fi IP，例如 192.168.31.20
端口:   Proxyman 代理端口，通常是 9090
```

6. 点保存。

这一步正确的话，Proxyman 里应该开始出现来自 iPhone 的请求。

### 3. 在 iPhone 上安装并信任 Proxyman 证书

1. 在 iPhone Safari 打开 Proxyman 提示的证书安装地址，通常是：

```text
http://proxy.man/ssl
```

2. 下载描述文件。
3. 安装描述文件：

```text
设置 -> 通用 -> VPN与设备管理
```

4. 信任证书：

```text
设置 -> 通用 -> 关于本机 -> 证书信任设置
```

5. 打开 Proxyman 证书的完整信任。

只安装描述文件还不够，一定要做“证书信任设置”这一步。否则 Proxyman 只能看到加密的 `CONNECT`，看不到 headers。

### 4. 为小宇宙域名开启 SSL Proxying

1. 在 Proxyman 里筛选：

```text
api.xiaoyuzhoufm.com
```

2. 如果只看到一行 `CONNECT https://api.xiaoyuzhoufm.com`，点中它。
3. 在右侧响应面板里点类似 `Enable only this domain` / `仅启用此域` 的按钮。
4. 回到 iPhone 重新操作小宇宙。

开启 SSL Proxying 并信任证书后，Proxyman 里应该能看到真实的 `GET` / `POST` 请求，而不只是 `CONNECT`。

### 5. 触发小宇宙请求并复制 headers

在 iPhone 上：

1. 必要时先强制退出并重新打开小宇宙。
2. 打开任意节目单集。
3. 播放几秒。
4. 如果这个节目有字幕，打开字幕面板。

回到 Proxyman，找新的请求：

```text
https://api.xiaoyuzhoufm.com/...
```

点开后进入：

```text
Request -> Headers
```

复制这些 header 到 `.env`：

```text
x-jike-access-token      -> XIAOYUZHOU_ACCESS_TOKEN
x-jike-refresh-token     -> XIAOYUZHOU_REFRESH_TOKEN
x-jike-device-id         -> XIAOYUZHOU_DEVICE_ID
x-jike-device-properties -> XIAOYUZHOU_DEVICE_PROPERTIES
```

有些请求可能没有所有 headers，换一个 `api.xiaoyuzhoufm.com` 请求看。`x-jike-device-properties` 如果没有，可以先让 `.env` 里保持空。

### 6. 复制完后关闭 iPhone 代理

复制完 token 后，建议立刻关闭 iPhone Wi-Fi 代理：

```text
设置 -> Wi-Fi -> 当前 Wi-Fi -> 配置代理 -> 关闭
```

这样后续 iPhone 正常流量就不会继续经过 Mac。

## 验证配置

填好 `.env` 后运行：

```bash
npm run check:credentials
```

你应该看到类似：

```text
.env access token: set (...)
.env refresh token: set (...)
.env device id: set (...)
```

然后重启服务：

```bash
npm run dev
```

打开：

```text
http://127.0.0.1:5173
```

粘贴小宇宙单集链接，点击 `Extract transcript`。

## Proxyman 常见问题

- 只看到 `CONNECT`：通常是 iPhone 没有完整信任 Proxyman 证书，或者没有给 `api.xiaoyuzhoufm.com` 开 SSL Proxying。
- Proxyman 看不到 iPhone 请求：确认 Mac 和 iPhone 在同一个 Wi-Fi，iPhone 代理服务器填的是 Mac Wi-Fi IP，端口是 Proxyman 端口。
- 小宇宙加载失败：临时关闭 iPhone VPN / iCloud Private Relay，复制完 headers 后关闭 Wi-Fi 代理。
- 某个请求里没有 token：换另一个 `api.xiaoyuzhoufm.com` 请求，Auth headers 不一定每个请求都有。
- `小宇宙凭证无效或已过期`：重新抓一次 headers，尤其是 refresh token。
- `官方字幕为空或格式暂不支持`：请先更新到最新代码；当前版本已支持真实字幕里的 `startMs/endMs` 字段。

## OpenCLI 兼容凭证文件

如果你已经用 OpenCLI 保存过小宇宙凭证，本工具也会读取：

```text
~/.opencli/xiaoyuzhou.json
```

格式：

```json
{
  "access_token": "...",
  "refresh_token": "...",
  "expires_at": 1782100000000,
  "device_id": "...",
  "device_properties": ""
}
```

## 隐私和安全

- 服务默认绑定 `127.0.0.1`，只允许本机访问。
- token 只在本地 server 使用，不会返回到浏览器响应里。
- transcript 默认不写入磁盘，除非你手动点击下载。
- `.env` 已被 `.gitignore` 忽略，不要手动提交它。
- 不建议把服务暴露到公网或局域网，除非你自己加鉴权。

## 常用命令

```bash
npm run dev               # 启动本地网页
npm run check:credentials # 检查凭证是否被读取，不打印 token
npm test                  # 跑测试
npm run build             # TypeScript 检查 + 生产构建
npm start                 # serve 生产构建
npm run scan:secrets      # 扫描明显误提交的 token
```

## 说明

这个工具依赖小宇宙内部 mobile-style API，不是公开稳定 API。它适合本地自用。如果小宇宙修改接口、headers 或访问策略，工具可能需要更新。
