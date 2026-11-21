/**
 * GET /api/live-token → LiveTokenResponse.
 * Có GEMINI_API_KEY → ephemeral token dùng 1 lần, khoá model + toàn bộ cấu hình phiên
 * (system instruction, tools, giọng, VAD...) để trình duyệt không thể đổi.
 * Không có key → { mock: true }.
 * Không log transcript / audio (route này không thấy audio).
 */
import { GoogleGenAI } from "@google/genai";
import type { LiveTokenResponse } from "@proannie/contracts";
import { LIVE_API_VERSION, buildLiveConnectConfig, liveModelFromEnv } from "@/voice/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Thời gian được phép MỞ phiên mới bằng token (client lấy token sớm lúc mount trang). */
const NEW_SESSION_WINDOW_MS = 3 * 60 * 1000;
/** Thời gian phiên được gửi tin (kể cả nối lại bằng resumption). Tối đa < 20 giờ. */
const SESSION_WINDOW_MS = 30 * 60 * 1000;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json({ mock: true } satisfies LiveTokenResponse, { headers: NO_STORE });
  }

  const model = liveModelFromEnv();
  const now = Date.now();
  const newSessionExpireTime = new Date(now + NEW_SESSION_WINDOW_MS).toISOString();
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: LIVE_API_VERSION } });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + SESSION_WINDOW_MS).toISOString(),
        newSessionExpireTime,
        liveConnectConstraints: { model, config: buildLiveConnectConfig({ forToken: true }) },
        // [] = khoá đúng các trường có trong liveConnectConstraints.config.
        lockAdditionalFields: [],
      },
    });
    if (!token.name) throw new Error("empty token");
    const body: LiveTokenResponse = { mock: false, token: token.name, model, expiresAt: newSessionExpireTime };
    return Response.json(body, { headers: NO_STORE });
  } catch (err) {
    console.error("[live-token] create failed:", (err as Error)?.message ?? err);
    return Response.json({ error: "token_create_failed" }, { status: 502, headers: NO_STORE });
  }
}
