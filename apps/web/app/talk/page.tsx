import type { Metadata } from "next";
import { TalkScreen } from "./TalkScreen";

export const metadata: Metadata = { title: "Trò chuyện với Annie · ProAnnie" };

/** `/talk?typing=1` → chế độ thử nghiệm không mic (bé chạm thẻ hình). */
export default async function TalkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const typing = sp.typing === "1" || sp.mock === "1";
  return <TalkScreen forceMock={typing} />;
}
