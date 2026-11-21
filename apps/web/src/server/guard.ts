/** Shared request guards for the API routes: Origin check and size-capped JSON body reading. */

function normOrigin(o: string): string | null {
  try {
    const u = new URL(o.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/**
 * Browser requests carry `Origin` on cross-origin fetches (and on same-origin POSTs). If present,
 * it must be same-origin — its host equals the request's `Host` (or the URL host when absent) —
 * or listed in `NEXT_PUBLIC_APP_ORIGIN` (comma-separated). No Origin header → allowed (same-origin
 * GET, server-to-server, curl; those are covered by rate limiting, not by this check).
 */
export function isAllowedOrigin(req: Request): boolean {
  const raw = req.headers.get("origin");
  if (raw === null) return true;
  const origin = normOrigin(raw);
  if (!origin) return false; // "null", garbage, non-http
  const allowed = (process.env.NEXT_PUBLIC_APP_ORIGIN ?? "")
    .split(",")
    .map((s) => (s.trim() ? normOrigin(s) : null))
    .filter((s): s is string => !!s);
  if (allowed.includes(origin)) return true;
  let host = req.headers.get("host")?.trim().toLowerCase();
  if (!host) {
    try {
      host = new URL(req.url).host.toLowerCase();
    } catch {
      return false;
    }
  }
  return new URL(origin).host.toLowerCase() === host;
}

export function forbiddenOrigin(): Response {
  return Response.json({ error: "forbidden_origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
}

export type CappedJson =
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413; error: "invalid_json" | "payload_too_large" };

/**
 * Read the request body as UTF-8 text with a hard byte cap (Content-Length is checked first,
 * but the stream is also counted, since the header can be missing or wrong), then JSON.parse.
 */
export async function readJsonCapped(req: Request, maxBytes: number): Promise<CappedJson> {
  const tooLarge = { ok: false, status: 413, error: "payload_too_large" } as const;
  const invalid = { ok: false, status: 400, error: "invalid_json" } as const;
  const len = req.headers.get("content-length");
  if (len !== null && (!/^\d+$/.test(len.trim()) || Number(len) > maxBytes)) return tooLarge;
  if (!req.body) return invalid;

  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void reader.cancel().catch(() => {});
        return tooLarge;
      }
      parts.push(value);
    }
  } catch {
    return invalid;
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    buf.set(p, off);
    off += p.byteLength;
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(buf)) };
  } catch {
    return invalid;
  }
}
