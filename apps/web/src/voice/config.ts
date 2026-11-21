/**
 * Cấu hình Gemini Live dùng chung cho server (route /api/live-token khoá cấu hình vào token)
 * và client (live session). File này KHÔNG được import code chỉ chạy trên trình duyệt
 * và chỉ import *type* từ @google/genai để route không kéo theo gì thừa.
 *
 * Nguồn & lý do chọn mặc định: docs/research/gemini-live-notes.md
 */
import type { FunctionDeclaration, LiveConnectConfig } from "@google/genai";
import { liveFunctionDeclarations } from "@proannie/contracts";
import { ANNIE_SYSTEM_INSTRUCTION } from "./persona";

/** Model Live mặc định (docs 2026-11: "default Live API model ... low-latency voice agent"). */
export const DEFAULT_LIVE_MODEL = "gemini-3.8-live";

/**
 * Phiên bản API cho ephemeral token. Docs hiện hành (aistudio.google.com/docs/live-api/ephemeral-tokens)
 * nói "only with the v1beta version"; SDK 3.6.1 vẫn in cảnh báo cũ về v1alpha (chỉ là warning).
 * Token tạo ở version nào thì client phải kết nối cùng version đó.
 */
export const LIVE_API_VERSION = "v1beta";

/** Giọng dựng sẵn (bộ 30 giọng TTS). "Leda" = Youthful; dự phòng: "Sulafat" (Warm), "Achird" (Friendly). */
export const LIVE_VOICE_NAME = "Leda";

/** Định dạng audio của Live API. */
export const INPUT_SAMPLE_RATE = 16000;
export const OUTPUT_SAMPLE_RATE = 24000;
export const INPUT_MIME_TYPE = `audio/pcm;rate=${INPUT_SAMPLE_RATE}`;
/** Docs best practices: gửi chunk 20–40 ms, không đệm. */
export const CAPTURE_CHUNK_MS = 20;

/**
 * VAD tự động (server) — tinh chỉnh cho trẻ em:
 * - start HIGH: trẻ nói nhỏ vẫn bắt được (cũng là mặc định của Gemini Live).
 * - end LOW + 700 ms im lặng: trẻ hay ngập ngừng giữa câu; 700 ms nằm trong khoảng docs
 *   khuyên (500–800 ms, mặc định server ~800 ms). Giảm số này = nhanh hơn nhưng dễ cắt lời bé.
 * - prefixPadding 60 ms: đủ để lọc tiếng "cạch" ngắn mà không làm chậm barge-in.
 */
export const VAD_SILENCE_DURATION_MS = 700;
export const VAD_PREFIX_PADDING_MS = 60;

/** Hai tool của Annie, đánh dấu NON_BLOCKING để model vừa gọi tool vừa nói tiếp (không chờ). */
export function annieFunctionDeclarations(): FunctionDeclaration[] {
  return liveFunctionDeclarations.map(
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
    realtimeInputConfig: {
      automaticActivityDetection: {
        disabled: false,
        startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
        endOfSpeechSensitivity: "END_SENSITIVITY_LOW",
        prefixPaddingMs: VAD_PREFIX_PADDING_MS,
        silenceDurationMs: VAD_SILENCE_DURATION_MS,
      },
    } as unknown as LiveConnectConfig["realtimeInputConfig"],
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
 * Chế độ ngắt lời (barge-in):
 * - "tap" (mặc định): trong lúc Annie đang nói, KHÔNG gửi mic lên Live (tránh tiếng Annie từ loa
 *   lọt vào mic và tự ngắt lời — khử vọng của trình duyệt chưa chắc hiệu quả với Web Audio).
 *   Bé chạm Annie hoặc nút mic để ngắt: xoá audio đang phát, rồi mic gửi lại bình thường.
 * - "voice": gửi mic liên tục, để VAD của server tự phát hiện bé nói chen (cần khử vọng tốt / tai nghe).
 * Cấu hình qua env NEXT_PUBLIC_BARGE_IN_MODE (Next inline lúc build).
 */
export type BargeInMode = "tap" | "voice";

export function parseBargeInMode(v: string | undefined): BargeInMode {
  return v?.trim().toLowerCase() === "voice" ? "voice" : "tap";
}

export const BARGE_IN_MODE: BargeInMode = parseBargeInMode(process.env.NEXT_PUBLIC_BARGE_IN_MODE);
