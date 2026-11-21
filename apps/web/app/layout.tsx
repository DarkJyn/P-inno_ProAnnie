import type { ReactNode } from "react";

export const metadata = { title: "ProAnnie", description: "Annie — bạn học vui của bé" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
