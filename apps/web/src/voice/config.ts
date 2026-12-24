/**
 * Cấu hình Gemini Live dùng chung cho server (route /api/live-token khoá cấu hình vào token)
 * và client (live session). File này KHÔNG được import code chỉ chạy trên trình duyệt
 * và chỉ import *type* từ @google/genai để route không kéo theo gì thừa.
 *
 * Nguồn & lý do chọn mặc định: docs/research/gemini-live-notes.md
 */
import type { FunctionDeclaration, LiveConnectConfig } from "@google/genai";
import { TOOL_FOCUS_STEP, liveFunctionDeclarations } from "@proannie/contracts";
import { ANNIE_SYSTEM_INSTRUCTION } from "./persona";

/** Model Live mặc định (docs 2026-11: "default Live API model ... low-latency voice agent"). */
export const DEFAULT_LIVE_MODEL = "gemini-3.8-live";

/**
 * Phiên bản API cho ephemeral token. Docs nói v1beta, SDK 3.6.1 yêu cầu v1alpha (in warning nếu khác).
 * Kiểm chứng với API thật 2026-11-21: token + Live kết nối được ở cả hai; chọn v1alpha để khớp SDK, hết warning.
 */
export const LIVE_API_VERSION = "v1alpha";

/** Giọng dựng sẵn (bộ 30 giọng TTS). "Leda" = Youthful; dự phòng: "Sulafat" (Warm), "Achird" (Friendly). */
export const LIVE_VOICE_NAME = "Leda";

/** Định dạng audio của Live API. */
export const INPUT_SAMPLE_RATE = 16000;
export const OUTPUT_SAMPLE_RATE = 24000;
export const INPUT_MIME_TYPE = `audio/pcm;rate=${INPUT_SAMPLE_RATE}`;
/** Docs best practices: gửi chunk 20–40 ms, không đệm. */
export const CAPTURE_CHUNK_MS = 20;

/**
 * Hội thoại THEO LƯỢT: VAD tự động của Gemini TẮT. Bé bấm mic để bắt đầu nói (activityStart) và bấm
 * lần nữa để gửi (activityEnd). Ngoài lượt của bé, mic không gửi gì → tiếng ồn / tiếng vọng của loa
 * không thể ngắt lời Annie. Bé nói xong rồi im CHILD_SILENCE_END_MS → tự gửi (không cần bấm lần hai);
 * bấm mà không nói gì → tự kết thúc sau CHILD_NO_SPEECH_MS; dài nhất CHILD_TURN_MAX_MS.
 * Phát hiện im lặng chạy ở client (silence.ts), không bật VAD của server.
 */
export const CHILD_TURN_MAX_MS = 20_000;
/** Trẻ hay ngập ngừng: 1 s im lặng sau khi đã nói mới coi là nói xong. Giảm = nhanh hơn nhưng dễ cắt lời bé. */
export const CHILD_SILENCE_END_MS = 1000;
export const CHILD_NO_SPEECH_MS = 8000;

/**
 * Tool của Annie, đánh dấu NON_BLOCKING để model vừa gọi tool vừa nói tiếp (không chờ).
 * Không đưa focus_step: ứng dụng tự cầm nhịp từng bước (story.ts), model gọi thì lúc sớm lúc muộn.
 */
export function annieFunctionDeclarations(): FunctionDeclaration[] {
  return liveFunctionDeclarations.filter((d) => d.name !== TOOL_FOCUS_STEP).map(
    (d) => ({ ...d, behavior: "NON_BLOCKING" }) as unknown as FunctionDeclaration,
  );
}

/**
 * Cấu hình phiên Live. Route khoá toàn bộ cấu hình này vào token (liveConnectConstraints);
 * client gửi lại y hệt khi connect (vô hại nếu đã khoá, và vẫn đúng nếu server bỏ qua khoá).
 */
export function buildLiveConnectConfig(
  opts: { resumeHandle?: string; forToken?: boolean } = {},
): LiveConnectConfig {
  const config: LiveConnectConfig = {
    responseModalities: ["AUDIO"] as unknown as LiveConnectConfig["responseModalities"],
    systemInstruction: ANNIE_SYSTEM_INSTRUCTION,
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: LIVE_VOICE_NAME } } },
    tools: [{ functionDeclarations: annieFunctionDeclarations() }],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    // Theo lượt: client tự báo activityStart/activityEnd (xem CHILD_TURN_MAX_MS).
    realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
    // Phiên audio-only không nén bị cắt ở 15 phút; nén cửa sổ trượt để chạy lâu hơn.
    contextWindowCompression: { slidingWindow: {} },
  };
  // Kết nối WS sống ~10 phút → bật resumption để nối lại (dùng chung token cũ).
  // KHÔNG đưa vào token: trường bị khoá sẽ đè `handle` client gửi khi nối lại.
  if (!opts.forToken) config.sessionResumption = opts.resumeHandle ? { handle: opts.resumeHandle } : {};
  return config;
}

export function liveModelFromEnv(env: Record<string, string | undefined> = process.env): string {
  return env.GEMINI_LIVE_MODEL?.trim() || DEFAULT_LIVE_MODEL;
}


/**
 * [DEMO rảnh tay] `NEXT_PUBLIC_VOICE_MODE=handsfree`: chạm "Bật Annie" một lần → Annie ngủ, gọi "Annie ơi"
 * để đánh thức, tự nhận lượt, gọi "Annie ơi" để chen ngang. Mặc định `tap` (bấm mic như cũ).
 * Spec: docs/superpowers/specs/2026-11-29-handsfree-voice-design.md
 */
export type VoiceMode = "tap" | "handsfree";
export const VOICE_MODE: VoiceMode = process.env.NEXT_PUBLIC_VOICE_MODE === "handsfree" ? "handsfree" : "tap";
/** Không ai nói bấy lâu (sau khi Annie nói xong) → Annie đi ngủ, đóng phiên Live. */
export const IDLE_SLEEP_MS = 45_000;
/** Có câu đố đang chờ bé trả lời → chờ lâu hơn trước khi ngủ. */
export const IDLE_SLEEP_QUIZ_MS = 90_000;
/** Bé chỉ gọi "Annie ơi" rồi im → sau bấy lâu Annie chào trước. */
export const GREET_AFTER_WAKE_MS = 1500;
/** Bỏ qua wakeword nếu chính Annie vừa nói chữ "Annie" trong khoảng này (tiếng vọng). */
export const SELF_MENTION_WINDOW_MS = 2000;
/** Tin nhắn điều khiển khi bé gọi Annie mà chưa hỏi gì (persona biết cách chào). */
/** Gemini trả về lượt trống sau khi bé nói: nhờ Annie xin bé nói lại (persona biết cách nói). */
export const NOT_HEARD_MESSAGE = "[Chưa nghe rõ]";
/** Gemini cho rằng bé chưa nói hết: đợi bé nói nốt bấy lâu rồi mới xin nói lại. */
export const NOT_HEARD_WAIT_MS = 3000;
export const WAKE_GREETING_MESSAGE = "[Bé gọi Annie]";
