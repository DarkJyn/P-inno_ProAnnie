/** Phiên theo lượt (/api/turn) thay Gemini Live: bật khi build với NEXT_PUBLIC_TURN=1, hoặc khi dev mở /talk?turn=1. */
export function turnEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_TURN === "1") return true;
  return process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("turn") === "1";
}
