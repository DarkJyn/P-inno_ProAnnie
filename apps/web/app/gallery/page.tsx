import type { Metadata } from "next";
import { GalleryScreen } from "./GalleryScreen";

export const metadata: Metadata = { title: "Thư viện hình · ProAnnie" };

export default function GalleryPage() {
  return <GalleryScreen />;
}
