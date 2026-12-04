import type { Metadata, Viewport } from "next";
import "./market-fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "ANZ MARKET | Mua sắm, tích điểm và ưu đãi",
  description: "Đặt hàng tại ANZ MARKET, theo dõi điểm tích lũy và xem ưu đãi dành cho thành viên.",
  manifest: "/site.webmanifest",
  appleWebApp: { capable: true, title: "ANZ MARKET", statusBarStyle: "default" },
  icons: { icon: "/market-icon.svg", apple: { url: "/market/app-icon-180.png", sizes: "180x180" } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbfdff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
