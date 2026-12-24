/** Đọc luồng SSE phía client. */

/** Tách bộ đệm SSE thành các event đã đủ; trả phần dư chưa trọn. */
export function parseSSEChunk<T>(buffer: string): { events: T[]; rest: string } {
  const events: T[] = [];
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as T);
    } catch {
      /* event hỏng → bỏ qua */
    }
  }
  return { events, rest };
}
