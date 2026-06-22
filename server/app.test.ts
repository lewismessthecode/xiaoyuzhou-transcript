import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../src/core/errors";
import { createApp } from "./app";

const transcriptResult = {
  episode: {
    eid: "6a2950e34b98e40f2579c0bd",
    title: "旋子：AI时代如何引流获客？",
    podcastTitle: "搞钱女孩",
    durationSeconds: 3424,
    mediaId: "pid/audio.mp3"
  },
  segments: [{ startMs: 9000, text: "搜索永远是一个最快捷、最方便的一个形式。" }],
  formatted: {
    text: "[00:09] 搜索永远是一个最快捷、最方便的一个形式。",
    srt: "1\n00:00:09,000 --> 00:00:12,000\n搜索永远是一个最快捷、最方便的一个形式。\n",
    segmentCount: 1
  },
  rawTranscript: { segments: [{ startAt: 9000, text: "搜索永远是一个最快捷、最方便的一个形式。" }] }
};

describe("createApp", () => {
  it("extracts transcript from posted input", async () => {
    const transcriptService = vi.fn().mockResolvedValue(transcriptResult);
    const app = createApp({ transcriptService });

    const response = await request(app)
      .post("/api/transcript")
      .send({ input: "https://www.xiaoyuzhoufm.com/episode/6a2950e34b98e40f2579c0bd" })
      .expect(200);

    expect(transcriptService).toHaveBeenCalledWith("https://www.xiaoyuzhoufm.com/episode/6a2950e34b98e40f2579c0bd");
    expect(response.body).toMatchObject({
      episode: {
        title: "旋子：AI时代如何引流获客？",
        podcastTitle: "搞钱女孩"
      },
      transcript: transcriptResult.formatted
    });
    expect(response.body.rawTranscript).toBeUndefined();
  });

  it("returns an actionable validation error for missing input", async () => {
    const app = createApp({ transcriptService: vi.fn() });
    const response = await request(app).post("/api/transcript").send({ input: "" }).expect(400);

    expect(response.body.error).toEqual({
      code: "INVALID_INPUT",
      message: "请输入小宇宙单集链接或 episode id。"
    });
  });

  it("maps application errors without leaking token-shaped text", async () => {
    const transcriptService = vi.fn().mockRejectedValue(
      new AppError("AUTH_FAILED", "bad token abcdefghijklmnopqrstuvwxyz", 401)
    );
    const app = createApp({ transcriptService });

    const response = await request(app).post("/api/transcript").send({ input: "6a2950e34b98e40f2579c0bd" }).expect(401);

    expect(response.body.error.code).toBe("AUTH_FAILED");
    expect(JSON.stringify(response.body)).not.toContain("abcdefghijklmnopqrstuvwxyz");
  });
});
