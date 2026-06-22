import { Clipboard, Download, FileText, RotateCcw, Sparkles } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type TranscriptResponse = {
  episode: {
    eid: string;
    title: string;
    podcastTitle?: string;
    durationSeconds?: number;
  };
  transcript: {
    text: string;
    srt: string;
    segmentCount: number;
  };
};

type ApiError = {
  error?: {
    code?: string;
    message?: string;
  };
};

const loadingSteps = ["Checking episode link", "Reading official transcript", "Formatting timestamps"];

export function App() {
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TranscriptResponse | null>(null);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [stepIndex, setStepIndex] = useState(0);

  const canSubmit = input.trim().length > 0 && !isLoading;
  const loadingCopy = loadingSteps[stepIndex % loadingSteps.length];
  const filenameBase = useMemo(() => sanitizeFilename(result ? `${result.episode.podcastTitle ?? "xiaoyuzhou"}_${result.episode.title}` : "xiaoyuzhou-transcript"), [result]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setIsLoading(true);
    setError("");
    setCopyStatus("");
    setResult(null);
    setStepIndex(0);
    const timer = window.setInterval(() => setStepIndex((index) => index + 1), 900);

    try {
      const response = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: input.trim() })
      });
      const payload = (await response.json()) as TranscriptResponse & ApiError;
      if (!response.ok) {
        throw new Error(payload.error?.message || "Request failed. Check your network or local API.");
      }
      setResult(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Request failed. Check your network or local API.");
    } finally {
      window.clearInterval(timer);
      setIsLoading(false);
    }
  }

  async function pasteFromClipboard() {
    const text = await navigator.clipboard.readText();
    setInput(text);
  }

  async function copyTranscript() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.transcript.text);
      setCopyStatus("Copied");
      window.setTimeout(() => setCopyStatus(""), 1500);
    } catch {
      setCopyStatus("Copy failed");
    }
  }

  function downloadTranscript(kind: "txt" | "srt") {
    if (!result) return;
    const content = kind === "txt" ? result.transcript.text : result.transcript.srt;
    const mime = kind === "txt" ? "text/plain;charset=utf-8" : "application/x-subrip;charset=utf-8";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filenameBase}_transcript.${kind}`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Local extraction</p>
          <h1>Xiaoyuzhou Transcript</h1>
        </div>
        <span className="status-pill">
          <Sparkles size={15} aria-hidden="true" />
          Official captions
        </span>
      </header>

      <section className="workspace" aria-label="Transcript extractor">
        <form className="input-panel" onSubmit={handleSubmit}>
          <div className="field-row">
            <label htmlFor="episode-link">Episode link</label>
            <div className="input-actions">
              <input
                id="episode-link"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="https://www.xiaoyuzhoufm.com/episode/..."
                disabled={isLoading}
                aria-describedby={error ? "form-error" : "credential-note"}
                autoFocus
              />
              <button className="ghost-button" type="button" onClick={pasteFromClipboard} disabled={isLoading}>
                Paste
              </button>
            </div>
          </div>

          <div className="form-footer">
            <p id="credential-note">Uses your Xiaoyuzhou credentials locally. Tokens never go to browser responses.</p>
            <button className="primary-button" type="submit" disabled={!canSubmit}>
              {isLoading ? "Extracting..." : "Extract transcript"}
            </button>
          </div>
        </form>

        {isLoading ? (
          <div className="progress-panel" aria-live="polite">
            <div className="progress-line" />
            <span>{loadingCopy}</span>
          </div>
        ) : null}

        {error ? (
          <div className="error-panel" id="form-error" role="alert">
            <strong>{error}</strong>
            <button type="button" onClick={() => setError("")}>
              <RotateCcw size={16} aria-hidden="true" />
              Clear
            </button>
          </div>
        ) : null}

        {result ? (
          <section className="result-panel" aria-label="Transcript result">
            <div className="result-header">
              <div>
                <p className="podcast-name">{result.episode.podcastTitle ?? "Xiaoyuzhou"}</p>
                <h2>{result.episode.title}</h2>
                <p className="meta-line">
                  {result.transcript.segmentCount} lines
                  {result.episode.durationSeconds ? ` · ${formatDuration(result.episode.durationSeconds)}` : ""}
                </p>
              </div>
              <div className="toolbar" aria-live="polite">
                <button type="button" onClick={copyTranscript}>
                  <Clipboard size={16} aria-hidden="true" />
                  {copyStatus || "Copy"}
                </button>
                <button type="button" onClick={() => downloadTranscript("txt")}>
                  <FileText size={16} aria-hidden="true" />
                  TXT
                </button>
                <button type="button" onClick={() => downloadTranscript("srt")}>
                  <Download size={16} aria-hidden="true" />
                  SRT
                </button>
              </div>
            </div>
            <pre className="transcript-body">{result.transcript.text}</pre>
          </section>
        ) : null}
      </section>
    </main>
  );
}

function formatDuration(seconds: number): string {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function sanitizeFilename(value: string): string {
  const cleaned = value.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 120) || "xiaoyuzhou-transcript";
}
