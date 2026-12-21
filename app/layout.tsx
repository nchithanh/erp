import type { Metadata, Viewport } from "next";
import { Noto_Sans } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Đại Á Âu ERP | Powered by Dolphin",
  description: "Hệ thống điều hành nhà máy bao bì nhựa Đại Á Âu — bản quyền phần mềm Dolphin, dữ liệu minh họa",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className={noto.className}>{children}</body>
    </html>
  );
}
