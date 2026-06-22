import { describe, expect, it } from "vitest";
import {
  extractEpisodeId,
  extractEpisodeMetadataFromHtml,
  formatTimestamp,
  formatTranscript,
  loadCredentials,
  normalizeTranscript,
  redactSecret
} from "./xiaoyuzhou";

const validHtml = String.raw`<!doctype html><html><body>
<script id="__NEXT_DATA__" type="application/json">
{"props":{"pageProps":{"episode":{"eid":"6a2950e34b98e40f2579c0bd","title":"The Case for Strategic Laziness","duration":564,"podcast":{"title":"The Productivity Show"},"media":{"id":"/redirect.mp3/source.mp3","source":{"url":"https://media.xyzcdn.net/audio.mp3"}},"enclosure":{"url":"https://media.xyzcdn.net/audio.mp3"},"transcriptMediaId":"pid/file.mp3"}}}}
</script></body></html>`;

describe("extractEpisodeId", () => {
  it("accepts Xiaoyuzhou episode URLs with query and hash", () => {
    expect(extractEpisodeId("https://www.xiaoyuzhoufm.com/episode/6a2950e34b98e40f2579c0bd?utm=share#comments")).toBe(
      "6a2950e34b98e40f2579c0bd"
    );
  });

  it("accepts bare episode ids", () => {
    expect(extractEpisodeId("6a2950e34b98e40f2579c0bd")).toBe("6a2950e34b98e40f2579c0bd");
  });

  it("rejects unrelated URLs", () => {
    expect(() => extractEpisodeId("https://example.com/episode/6a2950e34b98e40f2579c0bd")).toThrow(/Xiaoyuzhou/);
  });
});

describe("extractEpisodeMetadataFromHtml", () => {
  it("extracts episode metadata from Next.js page data", () => {
    expect(extractEpisodeMetadataFromHtml(validHtml)).toEqual({
      eid: "6a2950e34b98e40f2579c0bd",
      title: "The Case for Strategic Laziness",
      durationSeconds: 564,
      podcastTitle: "The Productivity Show",
      mediaId: "pid/file.mp3",
      audioUrl: "https://media.xyzcdn.net/audio.mp3"
    });
  });

  it("falls back to media.id when transcriptMediaId is missing", () => {
    const html = validHtml.replace('"transcriptMediaId":"pid/file.mp3"', '"transcriptMediaId":""');
    expect(extractEpisodeMetadataFromHtml(html).mediaId).toBe("/redirect.mp3/source.mp3");
  });

  it("throws a typed error when metadata is unavailable", () => {
    expect(() => extractEpisodeMetadataFromHtml("<html></html>")).toThrow(/episode metadata/);
  });
});

describe("normalizeTranscript", () => {
  it("normalizes official segment-like arrays and preserves Chinese text", () => {
    const segments = normalizeTranscript({
      segments: [
        { startAt: 9000, endAt: 12345, text: "搜索永远是一个最快捷、最方便的一个形式。" },
        { startTime: 12.4, endTime: 18.2, speaker: "旋子", text: "AI 喜欢的内容投喂到 AI 喜欢的渠道上面。" }
      ]
    });

    expect(segments).toEqual([
      {
        startMs: 9000,
        endMs: 12345,
        text: "搜索永远是一个最快捷、最方便的一个形式。"
      },
      {
        startMs: 12400,
        endMs: 18200,
        speaker: "旋子",
        text: "AI 喜欢的内容投喂到 AI 喜欢的渠道上面。"
      }
    ]);
  });

  it("normalizes transcript arrays that use startMs and endMs", () => {
    expect(
      normalizeTranscript([
        { startMs: 0, endMs: 1200, text: "嗯。" },
        { startMs: 9000, text: "搜索永远是一个最快捷、最方便的一个形式。" }
      ])
    ).toEqual([
      { startMs: 0, endMs: 1200, text: "嗯。" },
      { startMs: 9000, text: "搜索永远是一个最快捷、最方便的一个形式。" }
    ]);
  });

  it("skips malformed or empty text segments", () => {
    expect(normalizeTranscript({ data: [{ startAt: 0, text: "  " }, { startAt: 1000 }, { startAt: 2000, text: "有效" }] })).toHaveLength(1);
  });
});

describe("formatTranscript", () => {
  it("formats text with timestamps and SRT", () => {
    const formatted = formatTranscript([
      { startMs: 9000, endMs: 12345, text: "第一句" },
      { startMs: 3723400, text: "一小时后" }
    ]);

    expect(formatted.text).toBe("[00:09] 第一句\n[01:02:03] 一小时后");
    expect(formatted.srt).toContain("00:00:09,000 --> 00:00:12,345");
    expect(formatted.segmentCount).toBe(2);
  });
});

describe("formatTimestamp", () => {
  it("handles minute and hour timestamps", () => {
    expect(formatTimestamp(0)).toBe("00:00");
    expect(formatTimestamp(59999)).toBe("01:00");
    expect(formatTimestamp(3_723_400)).toBe("01:02:03");
  });
});

describe("redactSecret", () => {
  it("removes secrets from diagnostic text", () => {
    expect(redactSecret("token abcdefghijklmnopqrstuvwxyz refresh zzzzzzzzzzzz")).not.toContain("abcdefghijklmnopqrstuvwxyz");
  });
});

describe("loadCredentials", () => {
  it("loads credentials from environment variables", async () => {
    const previous = {
      access: process.env.XIAOYUZHOU_ACCESS_TOKEN,
      refresh: process.env.XIAOYUZHOU_REFRESH_TOKEN,
      device: process.env.XIAOYUZHOU_DEVICE_ID
    };
    process.env.XIAOYUZHOU_ACCESS_TOKEN = "access-from-env";
    process.env.XIAOYUZHOU_REFRESH_TOKEN = "refresh-from-env";
    process.env.XIAOYUZHOU_DEVICE_ID = "device-from-env";

    await expect(loadCredentials("/path/that/does/not/exist.json")).resolves.toMatchObject({
      accessToken: "access-from-env",
      refreshToken: "refresh-from-env",
      deviceId: "device-from-env"
    });

    restoreEnv("XIAOYUZHOU_ACCESS_TOKEN", previous.access);
    restoreEnv("XIAOYUZHOU_REFRESH_TOKEN", previous.refresh);
    restoreEnv("XIAOYUZHOU_DEVICE_ID", previous.device);
  });
});

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}
