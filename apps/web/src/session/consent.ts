/** Đồng ý của phụ huynh (v1: lưu cờ trên máy, không gửi đi đâu). localStorage có thể bị chặn → try/catch. */
export const CONSENT_KEY = "proannie.parentConsent.v1";

export function hasConsent(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

/** Trả false nếu không lưu được (vẫn cho vào trang trong phiên này). */
export function saveConsent(): boolean {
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
