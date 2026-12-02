import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import "./app.css";
import "./app-v3.css";
import "./app-v4.css";

export const metadata: Metadata = { title: "ProAnnie", description: "Annie — bạn học vui của bé" };

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#5FBAFF",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
