export type EpisodeMetadata = {
  eid: string;
  title: string;
  podcastTitle?: string;
  durationSeconds?: number;
  mediaId: string;
  audioUrl?: string;
};

export type XiaoyuzhouCredentials = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  deviceId: string;
  deviceProperties?: string;
};

export type TranscriptSegment = {
  startMs: number;
  endMs?: number;
  text: string;
  speaker?: string;
};

export type FormattedTranscript = {
  text: string;
  srt: string;
  segmentCount: number;
};

export type TranscriptResult = {
  episode: EpisodeMetadata;
  segments: TranscriptSegment[];
  formatted: FormattedTranscript;
  rawTranscript: unknown;
};
