// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

const successPayload = {
  episode: {
    eid: "6a2950e34b98e40f2579c0bd",
    title: "旋子：AI时代如何引流获客？",
    podcastTitle: "搞钱女孩",
    durationSeconds: 3424
  },
  transcript: {
    text: "[00:09] 搜索永远是一个最快捷、最方便的一个形式。",
    srt: "1\n00:00:09,000 --> 00:00:12,000\n搜索永远是一个最快捷、最方便的一个形式。\n",
    segmentCount: 1
  }
};

describe("App", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockResolvedValue(""),
        writeText: vi.fn().mockResolvedValue(undefined)
      }
    });
  });

  it("submits an episode link and shows timestamped transcript", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => successPayload
      })
    );
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText("Episode link"), "https://www.xiaoyuzhoufm.com/episode/6a2950e34b98e40f2579c0bd");
    await user.click(screen.getByRole("button", { name: /extract transcript/i }));

    expect(await screen.findByText("旋子：AI时代如何引流获客？")).toBeInTheDocument();
    expect(screen.getByText("[00:09] 搜索永远是一个最快捷、最方便的一个形式。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copy/i })).toBeEnabled();
  });

  it("shows actionable API errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { code: "AUTH_FAILED", message: "小宇宙凭证无效或已过期。" } })
      })
    );
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText("Episode link"), "6a2950e34b98e40f2579c0bd");
    await user.click(screen.getByRole("button", { name: /extract transcript/i }));

    expect(await screen.findByText("小宇宙凭证无效或已过期。")).toBeInTheDocument();
  });
});
