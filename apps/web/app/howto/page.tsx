import type { Metadata } from "next";
import { HowtoScreen } from "./HowtoScreen";
import "./howto.css";

export const metadata: Metadata = {
  title: "Làm theo Annie · ProAnnie",
  description: "Cho ba mẹ: xem cách làm một việc ngoài đời, từng bước bằng hình động.",
};

export default function HowtoPage() {
  return <HowtoScreen />;
}
