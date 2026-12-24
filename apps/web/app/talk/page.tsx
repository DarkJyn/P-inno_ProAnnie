import type { Metadata } from "next";
import { TalkScreen } from "./TalkScreen";

export const metadata: Metadata = { title: "Trò chuyện với Annie · ProAnnie" };

/** `/talk?typing=1` → ba mẹ chọn không dùng mic (bé chạm món trên bàn); `?mock=1` → kịch bản mẫu, không gọi Gemini. */
export default async function TalkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <TalkScreen forceMock={sp.mock === "1"} noMic={sp.typing === "1"} />;
}
