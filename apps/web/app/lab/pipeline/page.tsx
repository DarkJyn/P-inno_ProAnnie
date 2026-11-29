import { notFound } from "next/navigation";
import { PipelineLab } from "./PipelineLab";
import "./lab.css";

export const metadata = { title: "Lab · Hiệu ứng luồng Annie", robots: { index: false } };

/** Trang thử nghiệm hiệu ứng (không dùng trong sản phẩm). Production chỉ mở khi NEXT_PUBLIC_ENABLE_LAB=1. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ENABLE_LAB !== "1") notFound();
  return <PipelineLab />;
}
