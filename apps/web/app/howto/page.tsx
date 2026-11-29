import type { Metadata } from "next";
import { HowtoScreen } from "./HowtoScreen";
import "./howto.css";

export const metadata: Metadata = {
  title: "Hướng dẫn từng bước · ProAnnie",
  description: "Hỏi cách làm một việc ngoài đời, xem nó được dựng lên từng bước bằng hình động.",
};

export default function HowtoPage() {
  return <HowtoScreen />;
}
