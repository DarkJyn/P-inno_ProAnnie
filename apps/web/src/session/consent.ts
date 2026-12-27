/** Đồng ý của phụ huynh (v1: lưu cờ trên máy, không gửi đi đâu). localStorage có thể bị chặn → try/catch. */
/** v3: lời bé còn được gửi dạng chữ tới Google để soạn câu trả lời, nên hỏi lại. v2: bản thử chỉ dành cho người lớn (điều khoản Gemini), nên ai đã đồng ý bản v1 được hỏi lại. */
export const CONSENT_KEY = "proannie.parentConsent.v3";

export const TRIAL_NOTICE = "Bản thử nghiệm chỉ dành cho người lớn, trẻ em chưa được dùng";

export function hasConsent(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

/** Điều khoản của Google cho dữ liệu gửi qua Gemini API. */
export const GOOGLE_TERMS = "https://ai.google.dev/gemini-api/terms";

/** Ba mẹ tắt mic: nhớ cùng bản đồng ý, mọi lần mở sau đều không xin mic dù URL thế nào. */
export const MIC_KEY = "proannie.parentMic";

export function micAllowed(): boolean {
  try {
    return window.localStorage.getItem(MIC_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setMicAllowed(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(MIC_KEY);
    else window.localStorage.setItem(MIC_KEY, "off");
  } catch {
    /* ignore */
  }
}

/** Trả false nếu không lưu được (vẫn cho vào trang trong phiên này). */
export function saveConsent(mic = true): boolean {
  setMicAllowed(mic);
  try {
    window.localStorage.setItem(CONSENT_KEY, new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

export function clearConsent(): void {
  try {
    window.localStorage.removeItem(CONSENT_KEY);
    window.localStorage.removeItem(MIC_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Đã đồng ý? localStorage bị chặn (trình duyệt riêng tư…) → trang đồng ý chuyển sang /talk?consent=1
 * để không bị vòng lặp chuyển hướng; cờ đó chỉ sống theo URL của tab.
 */
export function consentGiven(): boolean {
  if (hasConsent()) return true;
  try {
    return new URLSearchParams(window.location.search).get("consent") === "1";
  } catch {
    return false;
  }
}
