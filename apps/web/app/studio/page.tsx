import type { Metadata } from "next";
import { StudioScreen } from "./StudioScreen";
import "./studio.css";

export const metadata: Metadata = {
  title: "Annie Studio · OpenUI cho giáo dục",
  description: "Hỏi bằng chữ, xem Annie vẽ lời giải thành giao diện học tập sống bằng OpenUI Lang.",
};

export default function StudioPage() {
  return <StudioScreen />;
}
