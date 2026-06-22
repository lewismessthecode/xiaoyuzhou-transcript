export type AppErrorCode =
  | "INVALID_INPUT"
  | "EPISODE_METADATA_UNAVAILABLE"
  | "CREDENTIALS_MISSING"
  | "AUTH_FAILED"
  | "TRANSCRIPT_UNAVAILABLE"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "PARSE_ERROR";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;

  constructor(code: AppErrorCode, message: string, status = 500) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}
