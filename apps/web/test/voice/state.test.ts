// @vitest-environment node
import { describe, expect, it } from "vitest";
import { initialMachine, reduceVoice, type VoiceSignal } from "@/voice/state";

function run(signals: VoiceSignal[]) {
  let m = initialMachine;
  const out: string[] = [];
  for (const s of signals) {
    m = reduceVoice(m, s);
    out.push(m.state);
  }
  return out;
}

describe("voice state machine", () => {
  it("một lượt bình thường", () => {
    expect(run(["start", "connected", "childSpoke", "audioStart", "turnComplete", "audioDrained"])).toEqual([
      "connecting", "listening", "thinking", "speaking", "speaking", "listening",
    ]);
  });
  it("audio hết trước turnComplete → vẫn speaking tới khi turnComplete", () => {
    expect(run(["start", "connected", "audioStart", "audioDrained", "turnComplete"]).slice(-2)).toEqual([
      "speaking", "listening",
    ]);
  });
  it("barge-in → listening; error dính tới khi start/stop", () => {
    expect(run(["start", "connected", "audioStart", "interrupted"]).at(-1)).toBe("listening");
    expect(run(["start", "error", "connected", "audioStart"]).at(-1)).toBe("error");
    expect(run(["start", "error", "stop"]).at(-1)).toBe("idle");
  });
});
