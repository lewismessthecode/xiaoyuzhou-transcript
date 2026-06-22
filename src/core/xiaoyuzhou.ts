import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { AppError } from "./errors";
import type { EpisodeMetadata, FormattedTranscript, TranscriptSegment, XiaoyuzhouCredentials } from "./types";

const EPISODE_ID_RE = /^[a-zA-Z0-9]{16,64}$/;
const API_BASE_URL = "https://api.xiaoyuzhoufm.com";
const DEFAULT_DEVICE_ID = "81ADBFD6-6921-482B-9AB9-A29E7CC7BB55";
const DEFAULT_USER_AGENT = "Xiaoyuzhou/2.98.0 (build:2908; iOS 26.2.1)";
const TOKEN_REFRESH_SKEW_MS = 60_000;
const TOKEN_TTL_MS = 20 * 60 * 1000;

type FetchLike = typeof fetch;

export function extractEpisodeId(input: string): string {
  const value = input.trim();
  if (EPISODE_ID_RE.test(value)) {
    return value;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError("INVALID_INPUT", "请输入小宇宙单集链接或 episode id。", 400);
  }

  if (url.hostname !== "www.xiaoyuzhoufm.com" && url.hostname !== "xiaoyuzhoufm.com") {
    throw new AppError("INVALID_INPUT", "这看起来不是 Xiaoyuzhou 单集链接。", 400);
  }

  const match = url.pathname.match(/\/episode\/([a-zA-Z0-9]+)/);
  if (!match?.[1] || !EPISODE_ID_RE.test(match[1])) {
    throw new AppError("INVALID_INPUT", "无法从链接中识别 Xiaoyuzhou episode id。", 400);
  }

  return match[1];
}

export function extractEpisodeMetadataFromHtml(html: string): EpisodeMetadata {
  const match = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/);
  if (!match?.[1]) {
    throw new AppError("EPISODE_METADATA_UNAVAILABLE", "无法读取小宇宙页面里的 episode metadata。", 502);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(match[1]);
  } catch {
    throw new AppError("PARSE_ERROR", "小宇宙页面 metadata 不是有效 JSON。", 502);
  }

  const episode = getNestedRecord(parsed, ["props", "pageProps", "episode"]);
  if (!episode) {
    throw new AppError("EPISODE_METADATA_UNAVAILABLE", "小宇宙页面里没有 episode metadata。", 502);
  }

  const eid = stringValue(episode.eid);
  const title = stringValue(episode.title) || "Untitled Episode";
  const podcastTitle = stringValue(recordValue(episode.podcast)?.title);
  const durationSeconds = numberValue(episode.duration);
  const media = recordValue(episode.media);
  const enclosure = recordValue(episode.enclosure);
  const mediaSource = recordValue(media?.source);
  const mediaId =
    stringValue(recordValue(episode.transcript)?.mediaId) ||
    stringValue(episode.transcriptMediaId) ||
    stringValue(media?.id);
  const audioUrl = stringValue(enclosure?.url) || stringValue(mediaSource?.url);

  if (!eid || !mediaId) {
    throw new AppError("EPISODE_METADATA_UNAVAILABLE", "小宇宙页面缺少 transcript 所需的 mediaId。", 502);
  }

  return {
    eid,
    title,
    ...(podcastTitle ? { podcastTitle } : {}),
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
    mediaId,
    ...(audioUrl ? { audioUrl } : {})
  };
}

export async function fetchEpisodeMetadataFromWeb(eid: string, fetchImpl: FetchLike = fetch): Promise<EpisodeMetadata> {
  const response = await fetchImpl(`https://www.xiaoyuzhoufm.com/episode/${encodeURIComponent(eid)}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(20_000)
  });

  const html = await response.text();
  if (!response.ok) {
    throw new AppError("EPISODE_METADATA_UNAVAILABLE", `小宇宙页面请求失败：HTTP ${response.status}`, 502);
  }

  return extractEpisodeMetadataFromHtml(html);
}

export function getDefaultCredentialFile(): string {
  return join(homedir(), ".opencli", "xiaoyuzhou.json");
}

export async function loadCredentials(filePath = getDefaultCredentialFile()): Promise<XiaoyuzhouCredentials> {
  const envCredentials = normalizeCredentials({
    access_token: process.env.XIAOYUZHOU_ACCESS_TOKEN,
    refresh_token: process.env.XIAOYUZHOU_REFRESH_TOKEN,
    expires_at: process.env.XIAOYUZHOU_EXPIRES_AT,
    device_id: process.env.XIAOYUZHOU_DEVICE_ID,
    device_properties: process.env.XIAOYUZHOU_DEVICE_PROPERTIES
  });

  if (envCredentials.accessToken || envCredentials.refreshToken) {
    if (!envCredentials.accessToken && !envCredentials.refreshToken) {
      throw new AppError("CREDENTIALS_MISSING", "Xiaoyuzhou credentials are incomplete.", 401);
    }
    return envCredentials;
  }

  if (!existsSync(filePath)) {
    throw new AppError("CREDENTIALS_MISSING", `缺少小宇宙凭证。请配置 .env 或 ${filePath}。`, 401);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(filePath, "utf-8"));
  } catch {
    throw new AppError("CREDENTIALS_MISSING", "小宇宙凭证文件不是有效 JSON。", 401);
  }

  const credentials = normalizeCredentials(raw);
  if (!credentials.accessToken && !credentials.refreshToken) {
    throw new AppError("CREDENTIALS_MISSING", "小宇宙凭证缺少 access_token 或 refresh_token。", 401);
  }

  return credentials;
}

export async function saveCredentials(credentials: XiaoyuzhouCredentials, filePath = getDefaultCredentialFile()): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(
    filePath,
    `${JSON.stringify(
      {
        access_token: credentials.accessToken,
        refresh_token: credentials.refreshToken,
        expires_at: credentials.expiresAt,
        device_id: credentials.deviceId,
        device_properties: credentials.deviceProperties ?? ""
      },
      null,
      2
    )}\n`,
    "utf-8"
  );
}

export function normalizeCredentials(raw: unknown): XiaoyuzhouCredentials {
  const record = recordValue(raw) ?? {};
  const expiresAtRaw = record.expires_at ?? record.expiresAt;
  const expiresAtNumber = numberValue(expiresAtRaw);
  const expiresAt = expiresAtNumber && expiresAtNumber < 10_000_000_000 ? expiresAtNumber * 1000 : expiresAtNumber;
  const lastUpdated = numberValue(record.last_updated_ts ?? record.lastUpdatedTs);

  return {
    accessToken: stringValue(record.access_token ?? record.accessToken),
    refreshToken: stringValue(record.refresh_token ?? record.refreshToken) || undefined,
    expiresAt: expiresAt ?? (lastUpdated ? lastUpdated * 1000 + TOKEN_TTL_MS : undefined),
    deviceId: stringValue(record.device_id ?? record.deviceId) || DEFAULT_DEVICE_ID,
    deviceProperties: stringValue(record.device_properties ?? record.deviceProperties)
  };
}

export function shouldRefreshCredentials(credentials: XiaoyuzhouCredentials, now = Date.now()): boolean {
  if (!credentials.refreshToken) return false;
  if (!credentials.accessToken) return true;
  return Boolean(credentials.expiresAt && now >= credentials.expiresAt - TOKEN_REFRESH_SKEW_MS);
}

export async function refreshCredentials(
  credentials: XiaoyuzhouCredentials,
  fetchImpl: FetchLike = fetch
): Promise<XiaoyuzhouCredentials> {
  if (!credentials.refreshToken) {
    throw new AppError("AUTH_FAILED", "小宇宙 refresh token 不存在。", 401);
  }

  const response = await fetchImpl(`${API_BASE_URL}/app_auth_tokens.refresh`, {
    method: "POST",
    headers: buildHeaders(credentials, {
      contentType: "application/x-www-form-urlencoded; charset=utf-8",
      includeRefreshToken: true
    }),
    signal: AbortSignal.timeout(20_000)
  });
  const text = await response.text();
  if (!response.ok) {
    throw new AppError("AUTH_FAILED", `小宇宙凭证刷新失败：HTTP ${response.status}`, 401);
  }

  const parsed = parseJson(text, "小宇宙 refresh API 返回了无效 JSON。");
  const parsedRecord = recordValue(parsed);
  const next = normalizeCredentials({
    ...credentials,
    access_token: stringValue(parsedRecord?.["x-jike-access-token"]),
    refresh_token: stringValue(parsedRecord?.["x-jike-refresh-token"]),
    expires_at: Date.now() + TOKEN_TTL_MS
  });

  if (!next.accessToken || !next.refreshToken) {
    throw new AppError("AUTH_FAILED", "小宇宙 refresh API 没有返回有效 token。", 401);
  }

  return next;
}

export async function requestTranscriptUrl(
  metadata: EpisodeMetadata,
  credentials: XiaoyuzhouCredentials,
  fetchImpl: FetchLike = fetch
): Promise<string> {
  const response = await fetchImpl(`${API_BASE_URL}/v1/episode-transcript/get`, {
    method: "POST",
    headers: buildHeaders(credentials),
    body: JSON.stringify({ eid: metadata.eid, mediaId: metadata.mediaId }),
    signal: AbortSignal.timeout(20_000)
  });
  const text = await response.text();

  if (response.status === 401) {
    throw new AppError("AUTH_FAILED", "小宇宙凭证无效或已过期。", 401);
  }
  if (response.status === 429) {
    throw new AppError("RATE_LIMITED", "小宇宙请求过于频繁，请稍后重试。", 429);
  }
  if (!response.ok) {
    throw new AppError("UPSTREAM_ERROR", `小宇宙字幕接口请求失败：HTTP ${response.status}`, 502);
  }

  const parsed = recordValue(parseJson(text, "小宇宙字幕接口返回了无效 JSON。"));
  if (parsed?.success === false) {
    throw new AppError("TRANSCRIPT_UNAVAILABLE", "该单集没有可用官方字幕。", 404);
  }
  const data = recordValue(parsed?.data);
  const url = stringValue(data?.transcriptUrl) || stringValue(data?.url);
  if (!url) {
    throw new AppError("TRANSCRIPT_UNAVAILABLE", "该单集没有可用官方字幕。", 404);
  }
  return url;
}

export async function fetchTranscriptBody(transcriptUrl: string, fetchImpl: FetchLike = fetch): Promise<unknown> {
  const response = await fetchImpl(transcriptUrl, {
    headers: {
      "User-Agent": DEFAULT_USER_AGENT,
      Accept: "*/*",
      Market: "AppStore"
    },
    signal: AbortSignal.timeout(20_000)
  });
  const text = await response.text();
  if (!response.ok) {
    throw new AppError("UPSTREAM_ERROR", `小宇宙字幕文件下载失败：HTTP ${response.status}`, 502);
  }
  return parseJson(text, "小宇宙字幕文件不是有效 JSON。");
}

export function normalizeTranscript(payload: unknown): TranscriptSegment[] {
  const items = getTranscriptItems(payload);
  return items.flatMap((item) => {
    const text = stringValue(item.text).trim();
    if (!text) return [];

    const startMs = timestampToMs(
      item.startMs ?? item.startAt ?? item.startTime ?? item.start ?? item.beginTime ?? item.from ?? item.offset
    );
    if (startMs === undefined) return [];

    const endValue = item.endMs ?? item.endAt ?? item.endTime ?? item.end ?? item.finishTime ?? item.to;
    const endMs = timestampToMs(endValue);
    const durationMs = timestampToMs(item.duration);
    const speaker = stringValue(item.speaker ?? item.speakerName ?? item.roleName);

    return [
      {
        startMs,
        ...(endMs !== undefined ? { endMs } : durationMs !== undefined ? { endMs: startMs + durationMs } : {}),
        text,
        ...(speaker ? { speaker } : {})
      }
    ];
  });
}

export function formatTranscript(segments: TranscriptSegment[]): FormattedTranscript {
  const text = segments.map((segment) => `[${formatTimestamp(segment.startMs)}] ${segment.text}`).join("\n");
  const srt = segments
    .map((segment, index) => {
      const endMs = segment.endMs ?? inferEndMs(segments, index);
      return `${index + 1}\n${formatSrtTimestamp(segment.startMs)} --> ${formatSrtTimestamp(endMs)}\n${segment.text}\n`;
    })
    .join("\n");

  return { text, srt, segmentCount: segments.length };
}

export function formatTimestamp(ms: number): string {
  const totalSeconds = Math.round(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function redactSecret(text: string): string {
  return text.replace(/[A-Za-z0-9_-]{12,}/g, "[redacted]");
}

export async function getTranscriptFromEpisodeInput(
  input: string,
  options: { credentials?: XiaoyuzhouCredentials; fetchImpl?: FetchLike; credentialFile?: string } = {}
) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const eid = extractEpisodeId(input);
  const metadata = await fetchEpisodeMetadataFromWeb(eid, fetchImpl);
  let credentials = options.credentials ?? (await loadCredentials(options.credentialFile));
  if (shouldRefreshCredentials(credentials)) {
    credentials = await refreshCredentials(credentials, fetchImpl);
    if (!options.credentials && options.credentialFile !== null) {
      await saveCredentials(credentials, options.credentialFile);
    }
  }

  let transcriptUrl: string;
  try {
    transcriptUrl = await requestTranscriptUrl(metadata, credentials, fetchImpl);
  } catch (error) {
    if (error instanceof AppError && error.code === "AUTH_FAILED" && credentials.refreshToken) {
      credentials = await refreshCredentials(credentials, fetchImpl);
      if (!options.credentials && options.credentialFile !== null) {
        await saveCredentials(credentials, options.credentialFile);
      }
      transcriptUrl = await requestTranscriptUrl(metadata, credentials, fetchImpl);
    } else {
      throw error;
    }
  }

  const rawTranscript = await fetchTranscriptBody(transcriptUrl, fetchImpl);
  const segments = normalizeTranscript(rawTranscript);
  if (segments.length === 0) {
    throw new AppError("TRANSCRIPT_UNAVAILABLE", "官方字幕为空或格式暂不支持。", 404);
  }

  return {
    episode: metadata,
    segments,
    formatted: formatTranscript(segments),
    rawTranscript
  };
}

function buildHeaders(
  credentials: XiaoyuzhouCredentials,
  options: { contentType?: string; includeRefreshToken?: boolean } = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": options.contentType ?? "application/json",
    Host: "api.xiaoyuzhoufm.com",
    "User-Agent": DEFAULT_USER_AGENT,
    Market: "AppStore",
    "App-BuildNo": "2908",
    OS: "ios",
    BundleID: "app.podcast.cosmos",
    Accept: "*/*",
    "App-Version": "2.98.0",
    "x-jike-device-id": credentials.deviceId || DEFAULT_DEVICE_ID,
    "x-jike-device-properties": credentials.deviceProperties ?? "",
    "Local-Time": new Date().toISOString(),
    Timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  };

  if (credentials.accessToken) headers["x-jike-access-token"] = credentials.accessToken;
  if (options.includeRefreshToken && credentials.refreshToken) headers["x-jike-refresh-token"] = credentials.refreshToken;

  return headers;
}

function getTranscriptItems(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  const record = recordValue(payload);
  if (!record) return [];

  for (const key of ["segments", "data", "transcript", "items"]) {
    const value = record[key];
    if (Array.isArray(value)) return value.filter(isRecord);
  }

  const text = stringValue(record.text).trim();
  return text ? [{ text, startAt: 0 }] : [];
}

function timestampToMs(value: unknown): number | undefined {
  const numeric = numberValue(value);
  if (numeric === undefined || numeric < 0) return undefined;
  if (numeric > 0 && numeric < 1000) return Math.round(numeric * 1000);
  return Math.round(numeric);
}

function inferEndMs(segments: TranscriptSegment[], index: number): number {
  const current = segments[index];
  const next = segments[index + 1];
  if (next && next.startMs > current.startMs) return next.startMs;
  return current.startMs + 3000;
}

function formatSrtTimestamp(ms: number): string {
  const safeMs = Math.max(0, Math.round(ms));
  const hours = Math.floor(safeMs / 3_600_000);
  const minutes = Math.floor((safeMs % 3_600_000) / 60_000);
  const seconds = Math.floor((safeMs % 60_000) / 1000);
  const millis = safeMs % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(millis).padStart(3, "0")}`;
}

function parseJson(text: string, errorMessage: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("PARSE_ERROR", errorMessage, 502);
  }
}

function getNestedRecord(value: unknown, path: string[]): Record<string, unknown> | undefined {
  let current = value;
  for (const key of path) {
    current = recordValue(current)?.[key];
  }
  return recordValue(current);
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return isRecord(value) ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}
