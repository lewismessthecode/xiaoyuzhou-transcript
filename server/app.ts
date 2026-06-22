import express, { type Express } from "express";
import { AppError } from "../src/core/errors";
import { getTranscriptFromEpisodeInput, redactSecret } from "../src/core/xiaoyuzhou";
import type { TranscriptResult } from "../src/core/types";

type TranscriptService = (input: string) => Promise<TranscriptResult>;

type CreateAppOptions = {
  transcriptService?: TranscriptService;
};

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const transcriptService = options.transcriptService ?? getTranscriptFromEpisodeInput;

  app.disable("x-powered-by");
  app.use(express.json({ limit: "12kb" }));

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });

  app.post("/api/transcript", async (request, response) => {
    const input = typeof request.body?.input === "string" ? request.body.input.trim() : "";
    if (!input) {
      response.status(400).json({
        error: {
          code: "INVALID_INPUT",
          message: "请输入小宇宙单集链接或 episode id。"
        }
      });
      return;
    }

    try {
      const result = await transcriptService(input);
      response.json({
        episode: result.episode,
        transcript: result.formatted,
        rawTranscript: result.rawTranscript
      });
    } catch (error) {
      const appError = toAppError(error);
      response.status(appError.status).json({
        error: {
          code: appError.code,
          message: redactSecret(appError.message)
        }
      });
    }
  });

  return app;
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  return new AppError("UPSTREAM_ERROR", "处理 transcript 时发生未知错误。", 500);
}
